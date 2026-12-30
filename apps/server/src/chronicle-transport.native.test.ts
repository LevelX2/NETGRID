import { once } from "node:events";
import { isHiddenInfoBarrierEvent } from "@netgrid/engine";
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
