// Registered by the native @netgrid/ai package entry point.
import { afterEach, expect, it, vi } from "vitest";
import * as engineCards from "../../../../cards/src/engine/index";
import * as implementations from "../../../../engine/src/card-implementations/registry";
import * as planningCards from "../../../../cards/src/planning/index";
import {
  getLegalActions,
  getPlayerView,
  hashState,
} from "../../../../engine/src/index";
import { moveRunnerCardToGrip } from "../../../../engine/src/test-fixtures/mechanic-smoke-fixtures";
import { mockOnPlayEffects } from "../../../../engine/src/test-fixtures/mock-on-play-effects";
import { visibleCorpCard } from "../../../../engine/src/game/view/card-view";
import { visibleEffectiveIceRunQuote } from "../../../../engine/src/game/view/visible-run-quote";
import {
  projectRunEncounterIce,
  validateRunEncounterProjectionQuote,
} from "../../actions/run-encounter-projection-facts";
import { nativeInput } from "../../../../../tests/maintenance-window/final-support/fixture";
import {
  fortFixture,
  apply,
  offered,
  assertReplay,
} from "../../../../../tests/maintenance-window/fort-strength-relay/fixture";

afterEach(() => vi.restoreAllMocks());
function fixture() {
  const f = fortFixture([], 12, [], [680]);
  f.state.cardInstances[f.ice]!.rezzed = true;
  f.state.cardInstances[f.ice]!.faceup = true;
  const event = moveRunnerCardToGrip(f.state, 680);
  return { ...f, event };
}
it("keeps a known unrezzed branch conditional and quotes the actual rez encounter", () => {
  const f = fixture();
  f.state.cardInstances[f.ice]!.rezzed = false;
  const before = structuredClone(f.state),
    input = nativeInput(f.state, "runner");
  const a = input.legalActions.find(
    (a) => a.source === f.event && a.payload?.serverId === "hq",
  )!;
  const ice = input.playerView.servers.find((s) => s.id === "hq")!.ice[0]!;
  const projected = projectRunEncounterIce(input, a, ice);
  expect(projected.rezzed).toBe(false);
  expect(projected).toMatchObject({
    instanceId: ice.instanceId,
    known: ice.known,
    definitionId: ice.definitionId,
  });
  expect(projected.effectiveRunQuote).toEqual(ice.effectiveRunQuote);
  expect(a.runEncounterProjectionQuote!.ice).toEqual([]);
  let state = apply(f.state, a);
  state = apply(
    state,
    offered(state, "corp", (a) => a.type === "rez_ice" && a.source === f.ice),
  );
  expect(
    getPlayerView(state, "runner").run?.encounteredIce?.effectiveRunQuote
      ?.encounterStrength,
  ).toBe(-1);
  assertReplay(before, state);
});
it("applies the declared wear minimum after all encounter contributions", () => {
  const f = fixture();
  f.state.cardInstances[f.ice]!.counters = { strain: 1 };
  const before = structuredClone(f.state);
  const a = offered(
    f.state,
    "runner",
    (a) => a.source === f.event && a.payload?.serverId === "hq",
  );
  expect(
    a.runEncounterProjectionQuote!.ice[0]!.effectiveRunQuote?.encounterStrength,
  ).toBe(0);
  const next = apply(f.state, a);
  expect(
    getPlayerView(next, "runner").run?.encounteredIce?.effectiveRunQuote
      ?.encounterStrength,
  ).toBe(0);
  assertReplay(before, next);
});
it.each([-1, -2])(
  "quotes the actual signed encounter through the common Engine owner (delta %s)",
  (delta) => {
    mockOnPlayEffects(680, (effects) =>
      effects.map((effect) =>
        effect.kind === "make_run"
          ? { ...effect, encounterIceStrengthDelta: delta }
          : effect,
      ),
    );
    const originalEngine = engineCards.engineCardByDefinitionId,
      originalPlanning = planningCards.planningCardByDefinitionId;
    const withDelta = <
      T extends
        | NonNullable<ReturnType<typeof originalEngine>>
        | NonNullable<ReturnType<typeof originalPlanning>>,
    >(
      card: T,
    ): T => ({
      ...card,
      engine: {
        ...card.engine,
        abilities: card.engine.abilities!.map((a) =>
          a.kind === "on_play"
            ? {
                ...a,
                effects: a.effects.map((e) =>
                  e.kind === "make_run"
                    ? { ...e, encounterIceStrengthDelta: delta }
                    : e,
                ),
              }
            : a,
        ),
      },
    });
    const e = withDelta(originalEngine(680)!),
      p = withDelta(originalPlanning(680)!);
    const originalImplementation =
      implementations.cardImplementationForDefinitionId;
    const original = originalImplementation(680)!;
    const implementation = {
      ...original,
      abilities: original.abilities!.map((a) =>
        a.kind === "on_play"
          ? {
              ...a,
              effects: a.effects.map((e) =>
                e.kind === "make_run"
                  ? { ...e, encounterIceStrengthDelta: delta }
                  : e,
              ),
            }
          : a,
      ),
    };
    vi.spyOn(
      implementations,
      "cardImplementationForDefinitionId",
    ).mockImplementation((id) =>
      id === 680 ? implementation : originalImplementation(id),
    );
    vi.spyOn(engineCards, "engineCardByDefinitionId").mockImplementation(
      (id) => (id === 680 ? e : originalEngine(id)),
    );
    vi.spyOn(planningCards, "planningCardByDefinitionId").mockImplementation(
      (id) => (id === 680 ? p : originalPlanning(id)),
    );
    const f = fixture(),
      before = structuredClone(f.state),
      h = hashState(f.state);
    const input = nativeInput(f.state, "runner"),
      action = input.legalActions.find(
        (a) =>
          a.type === "play_event" &&
          a.source === f.event &&
          a.payload?.serverId === "hq",
      )!;
    const ice = input.playerView.servers.find((s) => s.id === "hq")!.ice[0]!;
    const projected = projectRunEncounterIce(input, action, ice);
    expect(projected.effectiveRunQuote?.encounterStrength).toBe(delta);
    expect(hashState(f.state)).toBe(h);
    const next = apply(
      f.state,
      offered(f.state, "runner", (a) => a.actionId === action.actionId),
    );
    expect(
      getPlayerView(next, "runner").run?.encounteredIce?.effectiveRunQuote
        ?.encounterStrength,
    ).toBe(delta);
    expect(next.run?.encounterIceStrengthDelta).toBe(delta);
    assertReplay(before, next);
  },
);
it("keeps independent strength contributions and the shared minimum/protection semantics", () => {
  const f = fixture();
  f.state.cardInstances[f.ice]!.strengthModifier = 3;
  const a = getLegalActions(f.state, "runner").find(
    (a) => a.source === f.event && a.payload?.serverId === "hq",
  )!;
  const q = a.runEncounterProjectionQuote!;
  expect(q.ice[0]!.effectiveRunQuote?.encounterStrength).toBe(2);
  let state = apply(f.state, a);
  const effect = {
    encounterIceStrengthDelta: -2,
    successfulRunSourceCardId: f.event,
    successfulRunSourceDefinitionId: 680,
  };
  const current = visibleCorpCard(state, f.ice, "runner", "ice");
  expect(
    visibleEffectiveIceRunQuote(state, f.ice, current, 2, effect)
      ?.encounterStrength,
  ).toBe(3);
  state.run!.encounterIceRunnerReductionProtection = {
    runId: state.run!.runId,
    targetIceId: f.ice,
    sourceCardInstanceId: f.event,
    sourceDefinitionId: 680,
    activationStateVersion: state.stateVersion,
    expires: "encounter_end",
  };
  expect(
    visibleEffectiveIceRunQuote(state, f.ice, current, undefined, effect),
  ).toMatchObject({
    runnerStrengthReductionsIgnored: true,
    encounterStrength: 3,
  });
  expect(
    visibleEffectiveIceRunQuote(state, f.ice, current, 2, effect)
      ?.encounterStrength,
  ).toBe(5);
});
it("keeps hidden ICE absent from the quote and fails closed on stale source/capability/fort bindings", () => {
  const f = fixture();
  f.state.cardInstances[f.ice]!.rezzed = false;
  f.state.cardInstances[f.ice]!.faceup = false;
  const i = nativeInput(f.state, "runner"),
    a = i.legalActions.find(
      (a) => a.source === f.event && a.payload?.serverId === "hq",
    )!;
  const hidden = i.playerView.servers.find((s) => s.id === "hq")!.ice[0]!;
  expect(hidden.known).toBe(false);
  expect(a.runEncounterProjectionQuote!.ice).toEqual([]);
  expect(projectRunEncounterIce(i, a, hidden)).toEqual(hidden);
  expect(JSON.stringify(a.runEncounterProjectionQuote)).not.toContain(f.ice);
  for (const field of ["version", "source", "capability", "fort"] as const) {
    const altered = structuredClone(a),
      q = altered.runEncounterProjectionQuote!;
    if (field === "version") q.stateVersion++;
    if (field === "source") q.sourceCardInstanceId = "other";
    if (field === "capability") q.sourceAbilityId = 99999999;
    if (field === "fort") q.targetServerId = "rd";
    expect(() => validateRunEncounterProjectionQuote(altered)).toThrow();
  }
});
