import { describe, it, expect } from "vitest";
import {
  getLegalActions,
  getPlayerView,
  hashState,
  replayEvents,
  visibleBreakerEncounterQuote,
} from "../../index";
import {
  trioFixture,
  enterTrioEncounter,
  useTrioAction,
  applyOfferedTrioAction,
} from "../../../../../tests/cards/breaker-trio/fixture";
import { CARD_DEFINITIONS } from "../../card-definitions";
import { buildMatchPlayerOffer } from "../../game/player-offer";
import { runnerHasTrodeSet, trodeSetIgnoresSubroutine } from "../../game/run/trode-set";
import { createLookupRuntimeServices } from "../../game/engine-runtime-internal/lookup-runtime-services";

function replay(f: ReturnType<typeof trioFixture>, state: typeof f.state) {
  const result = replayEvents(
    f.initial,
    state.eventLog.slice(f.initial.eventLog.length),
  );
  expect(result.ok).toBe(true);
  expect(result.actualFinalStateHash).toBe(hashState(state));
}
describe("normal Deep Bore, Master Key and Faultline mechanics", () => {
  it("quotes actual self-trash without mutating the source and keeps the certificate actor-private", () => {
    const f = trioFixture([666, 665], "Cortical Scanner"),
      before = hashState(f.state);
    const action = getLegalActions(f.state, "runner").find(
      (a) => a.source === f.ids[0],
    )!;
    expect(action.runnerEncounterIceStrengthQuote).toMatchObject({
      sourceTrashed: true,
      creditCost: 0,
      targetIceId: f.state.run!.encounteredIceId,
    });
    expect(hashState(f.state)).toBe(before);
    expect(f.state.runner.rig.programs).toContain(f.ids[0]);
    const offer = buildMatchPlayerOffer(getPlayerView(f.state, "runner"));
    expect(
      offer.legalActions.some((a) =>
        Reflect.has(a, "runnerEncounterIceStrengthQuote"),
      ),
    ).toBe(false);
  });
  it("pays real install prices and MU, then counts current outer ICE and expires pumps between encounters", () => {
    const f = trioFixture([664], "Wall of Static", 3),
      breaker = f.ids[0]!;
    expect(f.installedState.runner.credits).toBe(24);
    expect(f.installedState.runner.memoryUsed).toBe(2);
    let state = f.state;
    for (const outside of [0, 1, 2]) {
      const encounteredId = state.run!.encounteredIceId!;
      const iceRef = state.cardInstances[encounteredId]!.publicInstallation;
      expect(iceRef).toMatch(/^installed-position-v2:\d+$/);
      const view = getPlayerView(state, "runner"),
        ice = view.servers
          .find((s) => s.id === "hq")!
          .ice.find((c) => c.instanceId === iceRef)!,
        program = view.own.rig!.find((c) => c.instanceId === breaker)!;
      expect(view.run?.encounteredIce?.instanceId).toBe(iceRef);
      expect(ice).toMatchObject({ known: true, definitionId: 491 });
      expect(ice.effectiveRunQuote?.iceInstanceId).toBe(iceRef);
      expect(JSON.stringify(view)).not.toContain(JSON.stringify(encounteredId));
      expect(ice.effectiveRunQuote?.iceGeometry).toEqual({
        kind: "installed",
        outerIceCount: outside,
      });
      expect(
        visibleBreakerEncounterQuote({
          breakerDefinitionId: 664,
          breakerInstanceId: breaker,
          breakerStrength: program.strength!,
          iceDefinitionId: ice.definitionId!,
          iceInstanceId: ice.instanceId,
          iceSubtypes: ice.subtypes!,
          iceGeometry: ice.effectiveRunQuote!.iceGeometry,
        })?.effectiveStrength,
      ).toBe(2 + outside);
      if (outside < 2)
        state = useTrioAction(
          state,
          (a) => a.type === "pump_breaker" && a.source === breaker,
        );
      state = useTrioAction(
        state,
        (a) => a.type === "break_subroutine" && a.source === breaker,
      );
      state = useTrioAction(state, (a) => a.type === "continue_run");
      if (outside < 2) state = enterTrioEncounter(state);
    }
    replay(f, state);
  });
  it("requires actual position facts for the positional family and grants no wall bonus against a gate", () => {
    const common = {
      breakerDefinitionId: 664,
      breakerInstanceId: "deep",
      breakerStrength: 1,
      iceDefinitionId: 491,
      iceInstanceId: "ice",
      iceSubtypes: ["wall"],
    };
    expect(visibleBreakerEncounterQuote(common)).toBeUndefined();
    expect(
      visibleBreakerEncounterQuote({
        ...common,
        iceGeometry: { kind: "installed", outerIceCount: -1 },
      }),
    ).toBeUndefined();
    expect(
      visibleBreakerEncounterQuote({
        ...common,
        iceSubtypes: ["code_gate"],
        iceGeometry: { kind: "installed", outerIceCount: 3 },
      })?.effectiveStrength,
    ).toBe(1);
  });
  it("distinguishes known temporary geometry from missing installed facts", () => {
    const common = {
      breakerDefinitionId: 664,
      breakerInstanceId: "deep",
      breakerStrength: 1,
      iceDefinitionId: 491,
      iceInstanceId: "ice",
      iceSubtypes: ["wall"],
    };
    expect(
      visibleBreakerEncounterQuote({
        ...common,
        iceGeometry: { kind: "temporary" },
      })?.effectiveStrength,
    ).toBe(1);
    expect(visibleBreakerEncounterQuote(common)).toBeUndefined();
  });
  it("offers every nonempty actual ID subset and pays a single normal Master Key price", () => {
    const f = trioFixture([665], "Cortical Scanner"),
      breaker = f.ids[0]!;
    let state = useTrioAction(f.state, (a) => a.type === "pump_breaker");
    const choices = getLegalActions(state, "runner").filter(
      (a) => a.type === "break_subroutine" && a.source === breaker,
    );
    expect(new Set(choices.map((a) => a.subroutineIndexes!.join(",")))).toEqual(
      new Set(["0", "1", "2", "0,1", "0,2", "1,2", "0,1,2"]),
    );
    expect(choices.every((a) => a.costs[0]?.credits === 2)).toBe(true);
    const chosen = choices.find(
        (a) => a.subroutineIndexes?.join(",") === "0,2",
      )!,
      cash = state.runner.credits,
      result = applyOfferedTrioAction(state, chosen.actionId);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    state = result.state;
    expect(state.runner.credits).toBe(cash - 2);
    expect(state.run!.brokenSubroutineIndexes).toEqual([0, 2]);
    expect(
      getLegalActions(state, "runner")
        .filter((a) => a.type === "break_subroutine")
        .map((a) => a.subroutineIndexes),
    ).toEqual([[1]]);
    expect(applyOfferedTrioAction(state, chosen.actionId).ok).toBe(false);
    replay(f, state);
  });
  it("keeps per-subroutine surcharges separate from Master Key's per-use price", () => {
    const f = trioFixture([665], "Cortical Scanner");
    let state = useTrioAction(f.state, (a) => a.type === "pump_breaker");
    // Synthetic resolved source for this isolated pricing fixture.
    const source = state.run!.encounteredIceId!;
    state.run!.runBreakSubroutineCostModifiers = [
      {
        sourceCardInstanceId: source,
        sourceDefinitionId: state.cardInstances[source]!.definitionId,
        amount: 2,
      },
    ];
    for (const action of getLegalActions(state, "runner").filter(
      (a) => a.type === "break_subroutine",
    ))
      expect(action.costs[0]?.credits).toBe(
        2 + 2 * action.subroutineIndexes!.length,
      );
  });
  it.each([false, true])("pays actual native AP encounter break cost with Trode Set installed=%s", (installed) => {
    const trode = CARD_DEFINITIONS.find((c) => c.id === 344)!;
    const f = trioFixture(installed ? [665, trode.id] : [665], "Cortical Scanner");
    expect(runnerHasTrodeSet(f.state)).toBe(installed);
    expect(createLookupRuntimeServices().hasInstalledRunnerApDamageReducerHardware(f.state)).toBe(installed);
    const chosen = getLegalActions(f.state, "runner").find(
      (a) => a.type === "break_subroutine" && a.subroutineIndexes?.length === 3,
    )!;
    const expectedCost = installed ? 5 : 2;
    expect(chosen.costs[0]?.credits).toBe(expectedCost);
    const paid = applyOfferedTrioAction(f.state, chosen.actionId);
    expect(paid.ok).toBe(true);
    if (!paid.ok) return;
    expect(paid.state.runner.credits).toBe(f.state.runner.credits - expectedCost);
    expect(paid.state.run!.brokenSubroutineIndexes).toEqual(chosen.subroutineIndexes);
    replay(f, paid.state);
    if (!installed) {
      // Controlled active-run protection fact, not a played activation. Presence
      // and the independent already-active protection must not be conflated.
      const active = structuredClone(f.state);
      active.run!.ignoreApSubroutinesAndNetCoreDamage = true;
      const ap = CARD_DEFINITIONS.find(c => c.id === 480)!;
      expect(runnerHasTrodeSet(active)).toBe(false);
      expect(createLookupRuntimeServices().hasInstalledRunnerApDamageReducerHardware(active)).toBe(false);
      expect(trodeSetIgnoresSubroutine(active, ap, ap.subroutines![0]!)).toBe(true);
    }
    const runner = getPlayerView(paid.state, "runner");
    const corp = getPlayerView(paid.state, "corp");
    expect(runner.own.credits).toBe(paid.state.runner.credits);
    expect(corp.opponent.credits).toBe(paid.state.runner.credits);
    for (const view of [runner, corp]) {
      expect(view.publicEvents.at(-1)?.type).toBe("break_subroutine");
      expect(Object.keys(view.run!.brokenSubroutineBreakerByIndex ?? {}).map(Number))
        .toEqual(chosen.subroutineIndexes);
    }
  });
  it.each([1, 3])("charges the existing single Trode Set surcharge for %i grouped routines with two installed copies", (count) => {
    const f = trioFixture([665, 344, 344], "Cortical Scanner");
    expect(f.state.runner.rig.hardware).toEqual(f.ids.slice(1));
    const chosen = getLegalActions(f.state, "runner").find(
      (a) => a.type === "break_subroutine" && a.source === f.ids[0] && a.subroutineIndexes?.length === count,
    )!;
    const expectedCost = 2 + count;
    expect(chosen.costs[0]?.credits).toBe(expectedCost);
    const result = applyOfferedTrioAction(f.state, chosen.actionId);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.state.runner.credits).toBe(f.state.runner.credits - expectedCost);
    expect(result.state.run!.brokenSubroutineIndexes).toEqual(chosen.subroutineIndexes);
    for (const side of ["runner", "corp"] as const) {
      expect(getPlayerView(result.state, side).publicEvents.at(-1)?.publicPayload.breakCostReceipt).toEqual({
        runId: f.state.run!.runId, serverId: "hq",
        iceDefinitionId: f.iceDef.id, subroutineCount: count, baseCredits: 2,
        sources: [{ sourceDefinitionId: 344, scope: "perSubroutine", credits: count }],
      });
    }
    replay(f, result.state);
  });
  it("pays Faultline's actual self-trash, stacks signed ICE strength and clears it at encounter end", () => {
    const wildcard = CARD_DEFINITIONS.find((c) => c.title === "Wild Card")!,
      f = trioFixture([666, 666, wildcard.id], "Cortical Scrub");
    let state = f.state;
    // Two reductions must cross zero during this encounter.
    expect(
      getPlayerView(state, "runner").servers.find((s) => s.id === "hq")!.ice[0]!
        .strength,
    ).toBe(3);
    for (const source of f.ids.slice(0, 2)) {
      const cash = state.runner.credits;
      state = useTrioAction(
        state,
        (a) => a.type === "activated_card_ability" && a.source === source,
      );
      expect(state.runner.heap).toContain(source);
      expect(state.runner.credits).toBe(cash);
    }
    const ice = getPlayerView(state, "runner").servers.find(
      (s) => s.id === "hq",
    )!.ice[0]!;
    expect(ice.strength).toBe(-1);
    expect(ice.effectiveRunQuote?.effectiveStrength).toBe(-1);
    expect(ice.effectiveRunQuote?.encounterStrength).toBe(-1);
    expect(
      getLegalActions(state, "runner").filter(
        (a) => a.type === "break_subroutine",
      ).length,
    ).toBe(2);
    for (let i = 0; i < 2; i++)
      state = useTrioAction(state, (a) => a.type === "break_subroutine");
    state = useTrioAction(state, (a) => a.type === "continue_run");
    expect(state.run?.encounterIceStrengthBonuses).toBeUndefined();
    replay(f, state);
  });
  it("never offers Faultline outside an encounter or while its source is inactive", () => {
    const f = trioFixture([666]);
    expect(
      getLegalActions(f.installedState, "runner").some(
        (a) => a.type === "activated_card_ability" && a.source === f.ids[0],
      ),
    ).toBe(false);
    f.state.cardInstances[f.ids[0]!]!.maintenance = true;
    expect(
      getLegalActions(f.state, "runner").some(
        (a) => a.type === "activated_card_ability" && a.source === f.ids[0],
      ),
    ).toBe(false);
  });
  it("revalidates the current target and version before paying self-trash", () => {
    const f = trioFixture([666], "Wall of Static", 2);
    const action = getLegalActions(f.state, "runner").find(
      (a) => a.source === f.ids[0],
    )!;
    const drift = structuredClone(f.state);
    drift.run!.encounteredIceId = f.iceIds.find(
      (id) => id !== drift.run!.encounteredIceId,
    )!;
    expect(applyOfferedTrioAction(drift, action.actionId).ok).toBe(false);
    expect(drift.runner.rig.programs).toContain(f.ids[0]);
  });
});
