import { once } from "node:events";
import { hashState, isHiddenInfoBarrierEvent, redactPublicEventForSide } from "@netgrid/engine";
import {
  applyMatchChronicleDelta,
  applyMatchViewDeltaV1,
  projectChronicleSequences,
  samePublicEvent,
  SIDE_PAYLOAD_EVENT_TAIL_LIMIT,
  type ApiServerWireMessage,
  type ApiSidePayload,
  type GameState,
} from "@netgrid/shared";
import { expect, it } from "vitest";
import { WebSocket } from "ws";
import * as anika from "../../../tests/maintenance-window/anika-pell/fixture";
import * as cycles from "../../../tests/maintenance-window/cycles-for-lease/fixture";
import { angelGibsonFixture } from "../../../tests/cards/discard-price-hq-inspection/fixture";
import { apply, applyChoices } from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import * as catalogue from "../../../tests/maintenance-window/spare-parts-catalogue/fixture";
import { InMemoryMatchStorage, MultiplayerService, type SidePayload } from "./multiplayer";
import { visibleEventTail } from "./multiplayer-payload";
import { projectEngineEventToServerRecord } from "./event-projection";
import { fixture } from "./match-join-contract.test-support";

type Connection = Awaited<ReturnType<typeof fixture>>;

// Only the starting position is prepared. All subsequent actions, snapshots,
// history revisions and messages go through the ordinary service and socket.
async function open(f: Connection, start: GameState) {
  const matchId = f.created.matchId;
  const record = (await f.storage.load(matchId))!;
  record.gameState = { ...start, matchId };
  record.match.baseline = start.baseline;
  record.eventLog = start.eventLog.map((event) =>
    projectEngineEventToServerRecord(
      matchId,
      event,
      isHiddenInfoBarrierEvent(event),
      0,
    ),
  );
  record.stateSnapshots = [];
  record.actionReceipts = [];
  await f.storage.save(record);
  const joined = f.next("match_joined", "error");
  f.join();
  expect((await joined).type).toBe("match_joined");
  const base = f.offer();
  expect(base.playerView.stateVersion).toBe(start.stateVersion);
  return base;
}

async function full(f: Connection, request: object) {
  const response = f.next(
    "state_update",
    "error",
    "state_update_delta",
    "state_update_view_delta_v1",
  );
  f.socket.send(JSON.stringify(request));
  const message = await response;
  if (message.type !== "state_update")
    throw Error(
      "Expected full update, received " +
        message.type +
        (message.type === "error" ? message.payload.code : ""),
    );
  return message.payload;
}

async function advance(
  f: Connection,
  base: ApiSidePayload,
  viewDelta: boolean,
  amount?: number,
) {
  const view = base.playerView;
  const action = view.legalActions.find(
    (a) => a.type === (amount === undefined ? "end_turn" : "resolve_choice"),
  )!;
  const choice = view.pendingChoice;
  const option = choice?.options.find((o) => o.metadata?.amount === amount);
  const receipt = f.next("action_receipt", "error");
  const update = f.next(
    "state_update",
    "state_update_delta",
    "state_update_view_delta_v1",
    "error",
  );
  f.socket.send(
    JSON.stringify({
      type: "submit_action",
      payload: {
        matchId: base.matchId,
        side: base.side,
        actionId: action.actionId,
        clientKnownStateVersion: view.stateVersion,
        clientKnownMatchVersion: base.matchVersion,
        idempotencyKey: "chronicle-" + base.matchVersion,
        ...(amount === undefined
          ? {}
          : {
              selectedChoices: {
                choiceId: choice!.choiceId,
                selectedOptionIds: [option!.id],
              },
            }),
      },
    }),
  );
  expect(await receipt).toMatchObject({
    type: "action_receipt",
    payload: { accepted: true },
  });
  const delta = await update;
  expect(delta.type).toBe(
    viewDelta ? "state_update_view_delta_v1" : "state_update_delta",
  );
  if (
    delta.type !== "state_update_delta" &&
    delta.type !== "state_update_view_delta_v1"
  )
    throw Error("Missing incremental update");
  const applyDelta = (previous: ApiSidePayload) =>
    delta.type === "state_update_delta"
      ? applyMatchChronicleDelta(previous, delta)
      : applyMatchViewDeltaV1(previous, delta);
  const stale = structuredClone(base);
  const anchor = stale.playerView.publicEvents.at(-1)!;
  anchor.historyRevision = (anchor.historyRevision ?? 0) + 1;
  expect(applyDelta(stale)).toBeUndefined();
  const restored = applyDelta(base);
  const synced = await full(f, { type: "request_state_update", payload: {} });
  expect(restored).toEqual(synced);
  if (view.publicEvents.length === SIDE_PAYLOAD_EVENT_TAIL_LIMIT) {
    expect(synced.playerView.publicEvents).toEqual([
      ...view.publicEvents.slice(1),
      delta.chronicle.event,
    ]);
  }
  return synced;
}

async function rewind(
  f: Connection,
  base: ApiSidePayload,
  after: ApiSidePayload,
) {
  const restored = await full(f, {
    type: "request_undo",
    payload: {
      targetEventId: after.playerView.publicEvents.at(-1)!.eventId,
      clientKnownMatchVersion: after.matchVersion,
    },
  });
  expect(restored.playerView.publicEvents).toEqual(
    base.playerView.publicEvents,
  );
  expect(restored.playerView.stateVersion).toBe(base.playerView.stateVersion);
  expect(restored.matchVersion).toBeGreaterThan(after.matchVersion);
  return restored;
}

function safe(messages: unknown) {
  expect(JSON.stringify(messages)).not.toMatch(
    /stateHash|privatePayload|ownerBindings|randomDraw|randomCounter|"seed"|"cardInstances"/i,
  );
}

async function rejoin(f: Connection, expected: ApiSidePayload) {
  safe(f.frames);
  const socket = new WebSocket(f.socket.url, { origin: f.origin });
  try {
    await once(socket, "open");
    const received = once(socket, "message");
    socket.send(
      JSON.stringify({
        type: "join_match",
        payload: {
          matchId: expected.matchId,
          side: expected.side,
          sessionToken: f.created.hostSessionToken,
        },
      }),
    );
    const [raw] = await received;
    const frame = JSON.parse(raw.toString()) as ApiServerWireMessage;
    safe(frame);
    if (frame.type !== "state_update") throw Error("Expected full bootstrap");
    expect(frame.payload.playerView).toEqual(expected.playerView);
  } finally {
    socket.terminate();
  }
}

it.each([false, true])(
  "replaces a redirected payment after undo across a real connection (view delta %s)",
  async (viewDelta) => {
    const { state, sources, bank } = anika.fixture(2, true, true);
    const start = anika.run(state);
    const f = await fixture(viewDelta, "corp");
    try {
      const base = await open(f, start);
      const opening = base.playerView.publicEvents.at(-1)!;
      expect(opening.publicPayload.chronicleParts).toMatchObject([
        { step: 0, sourceDefinitionId: anika.CARD },
      ]);
      const paid = await advance(f, base, viewDelta, 1);
      const old = paid.playerView.publicEvents.at(-1)!;
      expect(old.publicPayload.creditGainReplacement?.resolved).toMatchObject({
        targetCardInstanceId: state.cardInstances[bank!]!.publicInstallation,
        poolCredits: 1,
        redirectedCredits: 1,
        hostedCredits: 2,
      });
      const undone = await rewind(f, base, paid);
      const next = await advance(f, undone, viewDelta, 0);
      const events = next.playerView.publicEvents;
      const replacement = events.at(-1)!;
      expect(replacement.eventId).toBe(old.eventId);
      expect(samePublicEvent(old, replacement)).toBe(false);
      expect(replacement.historyRevision).toBe(1);
      expect(events.at(-2)).toEqual(opening);
      const window = replacement.publicPayload.creditGainReplacement!;
      expect(window.resolved).toMatchObject({
        poolCredits: 2,
        redirectedCredits: 0,
        hostedCredits: 0,
      });
      expect(window.resolved).not.toHaveProperty("targetCardInstanceId");
      expect(
        [
          window.resolved!.sourceCardInstanceId,
          window.opened!.sourceCardInstanceId,
        ].sort(),
      ).toEqual(
        sources.map((id) => state.cardInstances[id]!.publicInstallation).sort(),
      );
      expect(
        replacement.publicPayload.chronicleParts?.map((p) => p.step),
      ).toEqual([1, 0]);
      const plan = projectChronicleSequences(events);
      expect(plan.diagnostics).toEqual([]);
      expect(plan.sequences).toHaveLength(2);
      await rejoin(f, next);
    } finally {
      await f.close();
    }
  },
);

it.each([false, true])(
  "keeps turn-start income on the correct revision after undo (view delta %s)",
  async (viewDelta) => {
    const { state, sources } = cycles.fixture([cycles.CARD, cycles.CARD]);
    let start = cycles.runnerTurn(state);
    // Controlled setup budget, one native action per event up to the exact boundary.
    start.runner.clicks = SIDE_PAYLOAD_EVENT_TAIL_LIMIT - start.eventLog.length;
    while (start.runner.clicks > 0)
      start = cycles.apply(
        start,
        cycles.offer(start, "runner", (a) => a.type === "gain_credit"),
      );
    const f = await fixture(viewDelta);
    try {
      const base = await open(f, start);
      expect(start.eventLog).toHaveLength(SIDE_PAYLOAD_EVENT_TAIL_LIMIT);
      expect(base.playerView.publicEvents).toHaveLength(
        SIDE_PAYLOAD_EVENT_TAIL_LIMIT,
      );
      const first = await advance(f, base, viewDelta);
      const undone = await rewind(f, base, first);
      const next = await advance(f, undone, viewDelta);
      const event = next.playerView.publicEvents.at(-1)!;
      expect(event).toEqual({
        ...first.playerView.publicEvents.at(-1),
        historyRevision: 1,
      });
      expect(event.publicPayload.nextTurnSide).toBe("corp");
      const effects = event.publicPayload.resolvedEffects!.filter(
        (e) => e.sourceDefinitionId === cycles.CARD,
      );
      expect(effects.map((e) => e.atTurnStart)).toEqual([true, true]);
      expect(effects.map((e) => e.sourceCardInstanceId).sort()).toEqual(
        sources.map((id) => state.cardInstances[id]!.publicInstallation).sort(),
      );
      await rejoin(f, next);
    } finally {
      await f.close();
    }
  },
);

// The fixture only prepares the native prefix; the last choice and both undo
// outcomes are executed by the real in-memory service, not by a client reducer.
function privateUndoPrefix(pilot: "HQ" | "Pico") {
  if (pilot === "HQ") {
    const f = angelGibsonFixture({ targetCards: [493, 432, 102, 493, 493, 493] });
    const choosing = apply(f.before, "runner", a =>
      a.payload?.runnerDiscardPriceInspectionTarget === f.hand[1]!.id,
    );
    const options = choosing.pendingChoice!.options.filter((_, i) => i !== 1);
    const start = applyChoices(choosing, "corp", options.map(o => o.id));
    return { start, privateIds: f.targetIds, privateDefinitions: [493, 432, 102], kind: "discardPriceHq" as const };
  }
  const initial = catalogue.fixture(2);
  catalogue.add(initial, 1236, "pico", "stack");
  for (const id of initial.runner.stack.slice()) {
    if (id === "found" || id === "pico") continue;
    initial.runner.stack = initial.runner.stack.filter(card => card !== id);
    initial.runner.heap.push(id);
    Object.assign(initial.cardInstances[id]!, { faceup: true, rezzed: true, zone: { side: "runner", zone: "heap" } });
  }
  const privateIds = [668, 733, 668, 733].map((definition, i) =>
    catalogue.add(initial, definition, `pico-candidate-${i}`, "stack"),
  );
  const opened = catalogue.play(initial);
  const offered = catalogue.choose(opened, ["card_pico", "card_found"]);
  const installed = catalogue.choose(offered, [catalogue.installOption(offered, "pico")]);
  const selected = installed.pendingChoice!.options.find(o =>
    o.selectable !== false && typeof o.value === "string" && installed.runner.stack.includes(o.value),
  )!;
  const start = catalogue.choose(installed, [selected.id]);
  expect(start.pendingChoice!.options).toHaveLength(3);
  return { start, privateIds, privateDefinitions: [], kind: "stackInspection" as const };
}

it.each([
  ["HQ", "standard"], ["HQ", "local"],
  ["Pico", "standard"], ["Pico", "local"],
] as const)("checks private chronicle undo for %s in %s", async (pilot, profile) => {
  const { start, privateIds, privateDefinitions, kind } = privateUndoPrefix(pilot);
  const storage = new InMemoryMatchStorage();
  const service = new MultiplayerService(storage, {
    tokenSalt: "isolated-private-undo-test",
    now: () => "2026-10-18T10:00:00.000Z",
    ...(profile === "local" ? { allowHiddenInfoUndo: true } : {}),
  });
  const created = await service.createMatch({
    hostSide: "runner", mode: "human_runner_vs_corp_ai",
    aiPacingMode: "manual", seed: "private-undo-pilot", isPublic: true,
  });
  const matchId = created.matchId;
  const stored = (await storage.load(matchId))!;
  stored.gameState = { ...start, matchId };
  stored.match.baseline = start.baseline;
  stored.eventLog = start.eventLog.map(event =>
    projectEngineEventToServerRecord(matchId, event, isHiddenInfoBarrierEvent(event), 0),
  );
  stored.stateSnapshots = [];
  stored.actionReceipts = [];
  await storage.save(stored);

  const base = await service.bootstrap(matchId, "runner", created.hostSessionToken);
  if ("error" in base) throw Error(base.error.code);
  expect(base.playerView.stateVersion).toBe(start.stateVersion);
  const before = (await storage.load(matchId))!;
  const choice = base.playerView.pendingChoice!;
  expect(choice).toBeDefined();
  const oldOrder = choice.options.filter(o => o.selectable !== false).map(o => o.id);
  expect(oldOrder).toHaveLength(pilot === "HQ" ? 1 : 3);
  if (pilot === "HQ") {
    expect(oldOrder).toEqual(["done"]);
    expect(choice.options.filter(o => o.selectable === false).flatMap(o => o.card ? [o.card.definitionId] : [])).toEqual([493, 102, 493, 493, 493]);
  }

  const complete = async (payload: SidePayload, changeOrder: boolean, key: string) => {
    const view = payload.playerView;
    const pending = view.pendingChoice!;
    const legal = view.legalActions.find(a => a.type === "resolve_choice")!;
    expect(legal).toBeDefined();
    const options = pending.options.filter(o => o.selectable !== false);
    if (changeOrder) {
      // Rotate the distinct physical candidates, not just two equal card types.
      options.push(options.shift()!);
    }
    const result = await service.submitAction({
      matchId, side: "runner", sessionToken: created.hostSessionToken,
      actionId: legal.actionId, clientKnownStateVersion: view.stateVersion,
      clientKnownMatchVersion: payload.matchVersion, idempotencyKey: key,
      selectedChoices: { choiceId: pending.choiceId, selectedOptionIds: options.map(o => o.id) },
    });
    if (!result.ok) throw Error(result.error.code);
    expect(result.receipt.accepted).toBe(true);
    expect(result.actorPayload.playerView.pendingChoice).toBeUndefined();
    expect(result.opponentPayload.playerView.pendingChoice).toBeUndefined();
    return result;
  };
  const observer = async () => {
    const result = await service.loadPublicSpectatorView(matchId);
    if (!result.ok || result.status !== "active") throw Error("Missing observer projection");
    expect(result.view.openHands).toBe(false);
    return result.view;
  };
  const noPrivateInstances = (value: unknown) =>
    expect(privateIds.every(id => !JSON.stringify(value).includes(id))).toBe(true);
  const publicSafe = (events: ApiSidePayload["playerView"]["publicEvents"]) => {
    noPrivateInstances(events);
    const values = (v: unknown): unknown[] => v !== null && typeof v === "object"
      ? Object.values(v).flatMap(values) : [v];
    expect(privateDefinitions.every(id => !values(events.map(e => e.publicPayload)).includes(id))).toBe(true);
    safe(events);
  };

  const first = await complete(base, false, "private-undo-first");
  const after = (await storage.load(matchId))!;
  const old = first.actorPayload.playerView.publicEvents.at(-1)!;
  const firstObserver = await observer();
  expect(after.eventLog).toHaveLength(before.eventLog.length + 1);
  expect(after.eventLog.at(-1)).toMatchObject({ eventId: old.eventId, hiddenInfoBarrier: true });
  const snap = after.stateSnapshots.find(s => s.stateVersion === before.gameState.stateVersion);
  expect(snap).toMatchObject({ matchVersion: base.matchVersion, hiddenInfoBarrier: true, stateHash: hashState(before.gameState) });
  expect(snap?.gameState.pendingChoice).toEqual(before.gameState.pendingChoice);
  const expectedOrder = before.gameState.pendingChoice!.options.map(o => String(o.value));
  if (pilot === "Pico") {
    expect(after.gameState.runner.stack.slice(-3)).toEqual(expectedOrder);
    expect(expectedOrder.every(id => !JSON.stringify(first.actorPayload.playerView).includes(id))).toBe(true);
    noPrivateInstances(first.opponentPayload.playerView);
  }
  noPrivateInstances(firstObserver);
  if (pilot === "HQ") noPrivateInstances(first.actorPayload.playerView);
  const firstInternalOrder = after.gameState.runner.stack.slice(-3);
  const firstViews = [first.actorPayload.playerView.publicEvents, first.opponentPayload.playerView.publicEvents, firstObserver.publicEvents];
  const expectedPhases = pilot === "HQ" ? ["choose", "shown", "done"] : ["opened", "selected", "ordered"];
  const groupFor = (events: ApiSidePayload["playerView"]["publicEvents"]) => {
    const plan = projectChronicleSequences(events);
    expect(plan.diagnostics).toEqual([]);
    const groups = plan.sequences.filter(g => g.steps[0]!.part.receipt.kind === kind);
    expect(groups).toHaveLength(1);
    return groups[0]!;
  };
  const fullGroup = (events: ApiSidePayload["playerView"]["publicEvents"]) => {
    publicSafe(events);
    const group = groupFor(events);
    expect(group.condition).toBe("continuous");
    expect(group.steps.map(s => s.part.step)).toEqual([0, 1, 2]);
    expect(group.steps.map(s => s.part.status)).toEqual(["open", "open", "completed"]);
    expect(group.steps.map(s => "phase" in s.part.receipt ? s.part.receipt.phase : undefined)).toEqual(expectedPhases);
    expect(group.anchor).toEqual(group.steps[0]!.event);
    expect(samePublicEvent(group.steps.at(-1)!.event, events.at(-1)!)).toBe(true);
    return group;
  };
  const firstGroups = firstViews.map(fullGroup);
  const requested = await service.requestUndo({
    matchId, side: "runner", sessionToken: created.hostSessionToken,
    clientKnownMatchVersion: first.actorPayload.matchVersion, targetEventId: old.eventId,
  });
  const restored = (await storage.load(matchId))!;
  if (profile === "standard") {
    expect(requested.ok).toBe(false);
    if (requested.ok) throw Error("Unexpected standard undo acceptance");
    expect(requested.error.code).toBe("undo_blocked");
    expect(restored.undoSnapshots.at(-1)).toMatchObject({ status: "blocked", hiddenInfoSafe: false, snapshotId: null, targetEventId: old.eventId });
    expect(restored.match.matchVersion).toBe(after.match.matchVersion);
    expect(restored.gameState).toEqual(after.gameState);
    expect(restored.eventLog).toEqual(after.eventLog);
    expect(restored.stateSnapshots).toEqual(after.stateSnapshots);
    expect(requested.payload?.playerView).toEqual(first.actorPayload.playerView);
    expect(requested.payload?.playerView.pendingChoice).toBeUndefined();
    expect(visibleEventTail(restored, e => redactPublicEventForSide(e, "corp"))).toEqual(firstViews[1]);
    expect(await observer()).toEqual(firstObserver);
    return;
  }
  if (!requested.ok) throw Error(requested.error.code);
  expect(restored.undoSnapshots.at(-1)).toMatchObject({ status: "accepted", hiddenInfoSafe: false, snapshotId: snap!.snapshotId, targetEventId: old.eventId });
  expect(restored.match.matchVersion).toBeGreaterThan(after.match.matchVersion);
  expect(restored.gameState.pendingChoice).toEqual(before.gameState.pendingChoice);
  expect(restored.eventLog).toEqual(after.eventLog.slice(0, -1));
  expect(restored.gameState.eventLog).toEqual(before.gameState.eventLog);
  expect(hashState(restored.gameState)).toBe(hashState(before.gameState));
  expect(requested.requesterPayload.playerView.pendingChoice).toEqual(choice);
  expect(requested.opponentPayload.playerView.pendingChoice).toBeUndefined();
  const restoredObserver = await observer();
  noPrivateInstances(restoredObserver);
  if (pilot === "Pico") noPrivateInstances(requested.opponentPayload.playerView);
  const restoredViews = [requested.requesterPayload.playerView.publicEvents, requested.opponentPayload.playerView.publicEvents, restoredObserver.publicEvents];
  for (let i = 0; i < restoredViews.length; i++) {
    expect(restoredViews[i]).toEqual(firstViews[i]!.slice(0, -1));
    publicSafe(restoredViews[i]!);
    const open = groupFor(restoredViews[i]!);
    expect(open.steps).toEqual(firstGroups[i]!.steps.slice(0, -1));
  }
  const next = await complete(requested.requesterPayload, pilot === "Pico", "private-undo-replacement");
  const final = (await storage.load(matchId))!;
  const finalObserver = await observer();
  noPrivateInstances(finalObserver);
  if (pilot === "Pico") {
    noPrivateInstances(next.opponentPayload.playerView);
    expect(expectedOrder.every(id => !JSON.stringify(next.actorPayload.playerView).includes(id))).toBe(true);
  } else noPrivateInstances(next.actorPayload.playerView);
  const nextViews = [next.actorPayload.playerView.publicEvents, next.opponentPayload.playerView.publicEvents, finalObserver.publicEvents];
  expect(final.match.matchVersion).toBeGreaterThan(restored.match.matchVersion);
  expect(final.eventLog).toHaveLength(after.eventLog.length);
  expect(final.eventLog.slice(0, -1)).toEqual(restored.eventLog);
  if (pilot === "Pico") {
    const renewedOrder = [...firstInternalOrder.slice(1), firstInternalOrder[0]!];
    expect(final.gameState.runner.stack.slice(-3)).toEqual(renewedOrder);
    expect(renewedOrder.map(id => final.gameState.cardInstances[id]!.definitionId))
      .not.toEqual(firstInternalOrder.map(id => final.gameState.cardInstances[id]!.definitionId));
  }
  for (let i = 0; i < nextViews.length; i++) {
    const events = nextViews[i]!;
    const replacement = events.at(-1)!;
    expect(replacement.eventId).toBe(old.eventId);
    expect(replacement.historyRevision).toBeGreaterThan(old.historyRevision ?? 0);
    expect(samePublicEvent(old, replacement)).toBe(false);
    // The private order may change, but the public result must not encode it.
    expect(replacement.publicPayload).toEqual(firstViews[i]!.at(-1)!.publicPayload);
    if (pilot === "Pico")
      expect(replacement.publicPayload.stackInspectionResults?.map(r => r.facts))
        .toEqual([{ phase: "ordered", remainderCount: 3 }]);
    expect(events.filter(e => e.eventId === old.eventId)).toHaveLength(1);
    expect(events.some(e => samePublicEvent(e, old))).toBe(false);
    expect(events.slice(0, -1)).toEqual(restoredViews[i]);
    const sequence = fullGroup(events);
    expect(sequence.steps.slice(0, -1)).toEqual(firstGroups[i]!.steps.slice(0, -1));
    expect(sequence.steps.slice(0, -1).every(s => restoredViews[i]!.some(e => samePublicEvent(e, s.event)))).toBe(true);
  }
  expect(finalObserver.historyRevision).toBeGreaterThan(firstObserver.historyRevision);
});
