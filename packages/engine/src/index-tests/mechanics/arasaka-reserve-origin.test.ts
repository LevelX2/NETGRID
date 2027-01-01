import { expect, it } from "vitest";
import {
  applyAction,
  applyMatchActionOffer,
  getLegalActions,
  getPlayerView,
  hashState,
  replayEvents,
} from "../../index";
import { buildMatchPlayerOffer } from "../../game/player-offer";
import {
  apply,
  agendaPoints,
} from "../../test-fixtures/mechanic-smoke-fixtures";
import {
  arasakaInstall,
  arasakaReserveFixture,
  arasakaHeapFixture,
} from "../../test-fixtures/arasaka-reserve-origin";
import type { GameState, LegalAction } from "@netgrid/shared";

function expectHardwareScope(action: LegalAction, id: string, zone: string) {
  expect(action.source).toBe(id);
  expect(action.payload?.cardId).toBe(id);
  expect(
    action.targetRequirements.find((x) => x.id === "hardwareCard"),
  ).toEqual({
    id: "hardwareCard",
    kind: "card",
    side: "runner",
    zoneScope: [zone],
    visibility: "known_to_actor",
  });
}
function replay(initial: GameState, state: GameState) {
  const r = replayEvents(
    initial,
    state.eventLog.slice(initial.eventLog.length),
  );
  expect(r.ok).toBe(true);
  expect(r.actualFinalStateHash).toBe(hashState(state));
  expect(r.state.randomDrawRecords).toEqual(state.randomDrawRecords);
  const restored: GameState = JSON.parse(JSON.stringify(state));
  for (const side of ["corp", "runner"] as const) {
    const { publicEvents: a, ...av } = getPlayerView(r.state, side),
      { publicEvents: b, ...bv } = getPlayerView(state, side);
    expect(av).toEqual(bv);
    expect(a.filter((e) => e.stateVersionAfter > initial.stateVersion)).toEqual(
      b.filter((e) => e.stateVersionAfter > initial.stateVersion),
    );
    expect(JSON.parse(JSON.stringify(getPlayerView(restored, side)))).toEqual(
      JSON.parse(JSON.stringify(getPlayerView(state, side))),
    );
  }
}
function assertInstalled(
  before: GameState,
  after: GameState,
  id: string,
  credits: number,
  clicks: number,
  points: number,
) {
  expect(after.runner.rig.hardware).toContain(id);
  expect(after.runner.grip).not.toContain(id);
  expect(after.runner.heap).not.toContain(id);
  expect(after.specialZones?.setAside ?? []).not.toContain(id);
  expect(agendaPoints(after, "runner")).toBe(
    agendaPoints(before, "runner") - points,
  );
  expect(after.runner.credits).toBe(before.runner.credits - credits);
  expect(after.runner.clicks).toBe(before.runner.clicks - clicks);
  for (const side of ["corp", "runner"] as const) {
    const event = getPlayerView(after, side).publicEvents.at(-1)!.publicPayload;
    expect(event.installCostPaid).toBe(credits);
    if (points) expect(event.agendaPointCostPaid).toBe(points);
    else expect(event.agendaPointCostPaid).toBeUndefined();
  }
}
it("native Hand and Graumarkt action identify their actual bound Arasaka source", () => {
  const f = arasakaReserveFixture(true);
  const { initial, scored, hand, prepared, choice, option, installed, target } =
    f;
  expect(getLegalActions(initial, "runner").some(arasakaInstall(target))).toBe(
    false,
  );
  expect(agendaPoints(scored, "runner")).toBeGreaterThan(0); // the actual stolen Agenda funds the additional point
  expect(scored.runner.grip).toContain(target);
  expectHardwareScope(hand!, target, "runner.grip");
  expectHardwareScope(
    getPlayerView(scored, "runner").legalActions.find(arasakaInstall(target))!,
    target,
    "runner.grip",
  );
  expect(hand!.payload?.installAgendaPointCost).toBe(1);
  expect(hand!.costs).toEqual([{ clicks: 1, credits: 11 }]);
  const direct = apply(scored, "runner", arasakaInstall(target));
  assertInstalled(scored, direct, target, 11, 1, 1);
  expect(direct.cardInstances[target]!.counters?.bit).toBe(3);
  replay(initial, direct);
  expect(prepared.cardInstances[target]!.zone).toEqual({
    side: "special",
    zone: "set_aside",
    visibility: "public",
  });
  expect(prepared.specialZones!.setAside).toContain(target);
  expect(choice.pendingChoice?.source).toBe("runner_start.reserve_trade");
  expect(choice.pendingRunnerReserveTrade?.targetCardId).toBe(target);
  const native = option!.runnerInstallAction!;
  expectHardwareScope(native, target, "special.set_aside");
  expect(native.costs).toEqual([{ clicks: 0, credits: 9 }]);
  expect(native.payload?.installAgendaPointCost).toBe(1);
  const runner = getPlayerView(choice, "runner");
  const visible = runner.pendingChoice!.options.find(
    (o) => !!o.runnerInstallAction,
  )!;
  const numbered = buildMatchPlayerOffer(runner);
  const n = numbered.pendingChoice!.options.find(
    (o) => !!o.runnerInstallAction,
  )!;
  expectHardwareScope(
    visible.runnerInstallAction!,
    target,
    "special.set_aside",
  );
  expectHardwareScope(n.runnerInstallAction!, target, "special.set_aside");
  expect(n.runnerInstallAction!.costs).toEqual(native.costs);
  expect(n.runnerInstallAction!.actionId).toBe(native.actionId);
  const paidAgenda = String(native.payload?.spentAgendaCardId);
  expect(choice.runner.scoreArea).toContain(paidAgenda);
  // Public score-area references are positional, also inside an actor's
  // numbered choice; the native action still executes its physical binding.
  const projectedAgenda = `runner-score-${choice.runner.scoreArea.indexOf(paidAgenda) + 1}`;
  for (const offer of [visible.runnerInstallAction!, n.runnerInstallAction!]) {
    expect(offer.payload).toMatchObject({
      cardId: target,
      installAgendaPointCost: 1,
      spentAgendaCardId: projectedAgenda,
      programReserveSourceId: f.source,
      programReserveSourceDefinitionId: 1238,
      programReserveInstallDiscount: 2,
      reserveTradeOriginActionId: native.payload?.reserveTradeOriginActionId,
    });
  }
  const corp = getPlayerView(choice, "corp");
  expect(corp.pendingChoice).toBeUndefined();
  expect(buildMatchPlayerOffer(corp).pendingChoice).toBeUndefined();
  expect(JSON.stringify(corp)).not.toContain(JSON.stringify(target));
  expect(JSON.stringify(corp)).not.toContain(JSON.stringify(native.actionId));
  const resolve = numbered.legalActions.find(
    (a) => a.type === "resolve_choice",
  )!;
  const numberedResult = applyMatchActionOffer(choice, {
    matchId: choice.matchId,
    side: "runner",
    actionId: resolve.actionId,
    clientKnownStateVersion: choice.stateVersion,
    clientKnownMatchVersion: choice.stateVersion,
    idempotencyKey: "u59-numbered-native",
    selectedChoices: {
      choiceId: numbered.pendingChoice!.choiceId,
      selectedOptionIds: [n.id],
    },
  });
  expect(numberedResult.ok).toBe(true);
  expect(hashState(numberedResult.state)).toBe(hashState(installed!));
  assertInstalled(choice, installed!, target, 9, 0, 1);
  assertInstalled(choice, numberedResult.state, target, 9, 0, 1);
  expect(installed!.cardInstances[target]!.counters?.bit).toBe(3);
  for (const side of ["corp", "runner"] as const) {
    const event = getPlayerView(installed!, side).publicEvents.at(
      -1,
    )!.publicPayload;
    expect(event.programReserveChanges).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          status: "installed",
          sourceDefinitionId: 1238,
          targetDefinitionId: 331,
          credits: 9,
        }),
      ]),
    );
  }
  replay(initial, choice);
  replay(initial, installed!);
  replay(initial, numberedResult.state);
  expect(f.sold.specialZones!.removedFromGame).toContain(target);
  expect(f.sold.runner.credits).toBe(choice.runner.credits + 4);
  expect(f.sold.runner.clicks).toBe(choice.runner.clicks);
  expect(agendaPoints(f.sold, "runner")).toBe(agendaPoints(choice, "runner"));
  expect(f.sold.eventLog.at(-1)!.publicPayload.programReserveChanges).toEqual(
    expect.arrayContaining([
      expect.objectContaining({
        status: "sold",
        sourceDefinitionId: 1238,
        targetDefinitionId: 331,
        credits: 4,
      }),
    ]),
  );
  replay(initial, f.sold);
});

it.each([true, false])(
  "real Sev top-Heap offer preserves native source and point prerequisite (%s)",
  (withPoint) => {
    const f = arasakaHeapFixture(withPoint);
    expect(f.before.runner.heap.at(-1)).toBe(f.target);
    expect(f.before.cardInstances[f.target]!.zone).toEqual({
      side: "runner",
      zone: "heap",
    });
    if (!withPoint) {
      expect(f.offer).toBeUndefined();
      expect(f.installed).toBeUndefined();
      replay(f.initial, f.before);
      return;
    }
    const offer = f.offer!;
    expectHardwareScope(offer, f.target, "runner.heap");
    expect(offer.payload?.runnerHeapTopPlayGrantSourceId).toBe(f.sev);
    expect(offer.costs).toEqual([{ clicks: 1, credits: 11 }]);
    expect(offer.payload?.installAgendaPointCost).toBe(1);
    expectHardwareScope(
      getPlayerView(f.before, "runner").legalActions.find(
        arasakaInstall(f.target),
      )!,
      f.target,
      "runner.heap",
    );
    expect(
      getPlayerView(f.before, "corp").legalActions.some(
        (a) => a.source === f.target,
      ),
    ).toBe(false);
    assertInstalled(f.before, f.installed!, f.target, 11, 1, 1);
    expect(f.installed!.cardInstances[f.target]!.counters?.bit).toBe(3);
    const before = structuredClone(f.installed!);
    const stale = applyAction(f.installed!, {
      matchId: f.installed!.matchId,
      side: "runner",
      actionId: offer.actionId,
      clientKnownStateVersion: f.before.stateVersion,
    });
    expect(stale.ok).toBe(false);
    expect(stale.state).toEqual(before);
    expect(f.installed).toEqual(before);
    replay(f.initial, f.installed!);
  },
);

it("missing point permits only sale of Arasaka, while ordinary hardware keeps its existing bound offer", () => {
  const f = arasakaReserveFixture(false);
  expect(agendaPoints(f.choice, "runner")).toBe(0);
  expect(f.hand).toBeUndefined();
  expect(f.choice.pendingChoice!.options.map((o) => o.id)).toEqual(["sell"]);
  expect(f.installed).toBeUndefined();
  expect(f.sold.specialZones!.removedFromGame).toContain(f.target);
  expect(f.sold.runner.credits).toBe(f.choice.runner.credits + 4);
  expect(f.sold.runner.clicks).toBe(f.choice.runner.clicks);
  replay(f.initial, f.sold);
  const other = arasakaReserveFixture(false, 351);
  expect(other.hand?.targetRequirements).toEqual([]);
  expect(other.hand?.costs).toEqual([{ clicks: 1, credits: 4 }]);
  expect(other.choice.cardInstances[other.target]!.zone.zone).toBe("set_aside");
  expect(other.choice.pendingRunnerReserveTrade?.targetCardId).toBe(
    other.target,
  );
  expect(other.option?.runnerInstallAction?.source).toBe(other.target);
  expect(other.option?.runnerInstallAction?.payload?.cardId).toBe(other.target);
  expect(other.option?.runnerInstallAction?.targetRequirements).toEqual([]);
  expect(
    other.option?.runnerInstallAction?.payload?.installAgendaPointCost,
  ).toBeUndefined();
  expect(other.option?.runnerInstallAction?.costs).toEqual([
    { clicks: 0, credits: 2 },
  ]);
  assertInstalled(other.choice, other.installed!, other.target, 2, 0, 0);
  replay(other.initial, other.installed!);
});

it("rejects a wrong physical Arasaka twin or stale reservation choice atomically", () => {
  const f = arasakaReserveFixture(true, 331, [{ id: 331, quantity: 1 }]);
  const { choice, option, installed, target } = f;
  const twin = Object.values(choice.cardInstances).find(
    (c) => c.definitionId === 331 && c.instanceId !== target,
  )!;
  expect(twin).toBeDefined();
  expect(twin.zone.zone).not.toBe("set_aside");
  const resolve = getLegalActions(choice, "runner").find(
    (a) => a.type === "resolve_choice",
  )!;
  const wrongId = option!.id.replaceAll(target, twin.instanceId);
  expect(wrongId).not.toBe(option!.id);
  expect(choice.pendingChoice!.options.some((o) => o.id === wrongId)).toBe(
    false,
  );
  const before = structuredClone(choice);
  const rejected = applyAction(choice, {
    matchId: choice.matchId,
    side: "runner",
    actionId: resolve.actionId,
    clientKnownStateVersion: choice.stateVersion,
    selectedChoices: {
      choiceId: choice.pendingChoice!.choiceId,
      selectedOptionIds: [wrongId],
    },
  });
  expect(rejected.ok).toBe(false);
  expect(rejected.state).toEqual(before);
  expect(choice).toEqual(before);
  const corpReject = applyAction(choice, {
    matchId: choice.matchId,
    side: "corp",
    actionId: resolve.actionId,
    clientKnownStateVersion: choice.stateVersion,
    selectedChoices: {
      choiceId: choice.pendingChoice!.choiceId,
      selectedOptionIds: [option!.id],
    },
  });
  expect(corpReject.ok).toBe(false);
  expect(corpReject.state).toEqual(before);
  expect(choice).toEqual(before);
  expect(installed!.runner.rig.hardware).toContain(target);
  expect(installed!.runner.rig.hardware).not.toContain(twin.instanceId);
  const after = structuredClone(installed!);
  for (const version of [choice.stateVersion, installed!.stateVersion]) {
    const stale = applyAction(installed!, {
      matchId: installed!.matchId,
      side: "runner",
      actionId: resolve.actionId,
      clientKnownStateVersion: version,
      selectedChoices: {
        choiceId: choice.pendingChoice!.choiceId,
        selectedOptionIds: [option!.id],
      },
    });
    expect(stale.ok).toBe(false);
    expect(stale.state).toEqual(after);
    expect(installed).toEqual(after);
  }
  replay(f.initial, installed!);
});
