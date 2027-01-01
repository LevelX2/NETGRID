// No live card combines avoidance and a draw now. Exercise the generic
// ordering contract on an isolated avoidance source. The live tag removal
// is covered independently in maintenance-repair-bundle.native.test.ts.
import { vi } from "vitest";
vi.mock(
  "../../../../cards/src/specs/originalset-v1/onr_v1_170_nomad-allies.card-spec",
  async (importOriginal) => {
    const { cardSpec } =
      await importOriginal<
        typeof import("../../../../cards/src/specs/originalset-v1/onr_v1_170_nomad-allies.card-spec")
      >();
    return {
      cardSpec: {
        ...cardSpec,
        engine: {
          ...cardSpec.engine,
          tagPreventionSources: cardSpec.engine.tagPreventionSources.map(
            (s) => ({
              ...s,
              activeOnlyDuring: "own_run",
              onAvoid: { kind: "draw_cards", recipient: "runner", amount: 2 },
            }),
          ),
        },
      },
    };
  },
);
import { afterEach, expect, it } from "vitest";
import { chooseRunnerAction } from "../../index";
import { releaseAiMatchRuntime } from "../../runtime/match-runtime-memory";
import { resetResidentPlanPortfolioMemory } from "../../plans/resident-plan-portfolio-memory";
import {
  apply,
  assertReplay,
  choose,
  chooseValue,
  encounter,
  fire,
  fixture,
  offer,
} from "../../../../../tests/maintenance-window/repair-reactive-group/fixture";
import { input } from "../../../../../tests/maintenance-window/repair-reactive-group/ai-fixture";
import type { GameState } from "@netgrid/shared";
import {
  getPlayerView,
  hashState,
  buildMatchPlayerOffer,
  validateGameState,
} from "@netgrid/engine";
import { varyCardRule } from "../../../../engine/src/test-fixtures/card-rule-variant";
import { sanitizeRunnerPreventionOptionQuote } from "../../actions/runner-prevention-option-quote";

afterEach(() => {
  resetResidentPlanPortfolioMemory();
  vi.restoreAllMocks();
});

function decide(state: GameState) {
  const d = chooseRunnerAction(input(state));
  const p = d.decisionDebug!.planFirstDecision!;
  expect(d.fallbackUsed).toBe(false);
  expect(d.timeoutUsed).toBe(false);
  expect(p.selectedPlan?.moduleId).toBe("runner.convert_run_window");
  expect(p.selectedStep?.stepId).toBeTruthy();
  expect(p.route?.actionId).toBe(d.actionId);
  return apply(
    state,
    offer(state, "runner", (a) => a.actionId === d.actionId),
    d.selectedChoices,
  );
}

function finishEncounter(state: GameState) {
  for (let n = 0; n < 10 && state.run && state.run.phase !== "movement"; n++) {
    state = state.pendingChoice
      ? chooseValue(state, 0)
      : apply(
          state,
          offer(
            state,
            "runner",
            (a) =>
              a.type === "continue_run" &&
              a.payload?.encounterContinue === true,
          ),
        );
  }
  return state;
}

it.each([
  { credits: 1, damage: 2 },
  { credits: 2, damage: 0 },
])(
  "compares prevention against the remaining ETR break at $credits credits",
  ({ credits, damage }) => {
    const f = fixture([676, 660], 9);
    f.state.runner.credits = credits;
    const initial = structuredClone(f.state);
    let state = decide(fire(encounter(f)));
    expect(state.runner.grip).toHaveLength(4 - damage);
    expect(state.runner.credits).toBe(1);
    expect(
      state.cardInstances[f.installed[676]![0]!]!.maintenance === true,
    ).toBe(credits === 2);
    const breaker = f.installed[660]![0]!;
    state = apply(
      state,
      offer(
        state,
        "runner",
        (a) =>
          a.type === "break_subroutine" &&
          a.source === breaker &&
          a.subroutineIndexes?.includes(2) === true,
      ),
    );
    state = finishEncounter(state);
    expect(state.run?.phase).toBe("movement");
    assertReplay(initial, state);
  },
);

it("compares an ordinary source with the overload rather than filtering it out of the Run owner", () => {
  const f = fixture([676, 144, 660], 9);
  f.state.runner.credits = 2;
  const initial = structuredClone(f.state);
  const state = decide(fire(encounter(f)));
  expect(state.runner.grip).toHaveLength(initial.runner.grip.length);
  expect(state.runner.credits).toBe(1);
  expect(state.cardInstances[f.installed[676]![0]!]!.maintenance).not.toBe(
    true,
  );
  assertReplay(initial, state);
});

it("keeps hypothetical source payment and count-only draw facts private and bound to the exact option/version", () => {
  const f = fixture([382], 461, true);
  const state = chooseValue(chooseValue(fire(encounter(f)), 0), 0);
  const before = hashState(state),
    view = getPlayerView(state, "runner"),
    choice = view.pendingChoice!;
  const option = choice.options.find(
    (o) => o.runnerPreventionQuote?.sourceDefinitionId === 382,
  )!;
  expect(option.runnerPreventionQuote).toMatchObject({
    complete: true,
    baseDrawCount: 2,
    grossDrawCount: 2,
    visibleDrawTaxSourceCount: 1,
  });
  if (option.runnerPreventionQuote?.complete) {
    const archives = option.runnerPreventionQuote.servers.find((server) => server.id === "archives")!;
    expect(archives.root).toEqual([]);
    expect(archives.archivesInstalledRoot).toEqual([]);
  }
  expect(hashState(state)).toBe(before);
  expect(state.runner.rig.resources).toContain(f.installed[382]![0]!);
  expect(getPlayerView(state, "corp").pendingChoice).toBeUndefined();
  expect(JSON.stringify(buildMatchPlayerOffer(view))).not.toContain(
    '"runnerPreventionQuote"',
  );
  const encoded = JSON.stringify(option.runnerPreventionQuote);
  for (const id of [...state.corp.hq, ...state.corp.rd, ...state.runner.stack])
    expect(encoded).not.toContain(JSON.stringify(id));
  const binding = {
    side: "runner",
    stateVersion: view.stateVersion,
    choice,
    optionId: option.id,
  };
  expect(sanitizeRunnerPreventionOptionQuote(option.runnerPreventionQuote, binding, (c) => c)).toEqual(option.runnerPreventionQuote);
  expect(() =>
    sanitizeRunnerPreventionOptionQuote(
      { ...option.runnerPreventionQuote, stateVersion: view.stateVersion - 1 },
      binding,
      (c) => c,
    ),
  ).toThrow("invalid_runner_prevention_option_quote");
  expect(() =>
    sanitizeRunnerPreventionOptionQuote(
      { ...option.runnerPreventionQuote, optionId: "pass" },
      binding,
      (c) => c,
    ),
  ).toThrow("invalid_runner_prevention_option_quote");
  const broken = structuredClone(input(state));
  delete broken.playerView.pendingChoice!.options.find((o) => o.id === "pass")!
    .runnerPreventionQuote;
  expect(() => chooseRunnerAction(broken)).toThrow("window_origin_missing");
});

it("still prevents lethal damage even when payment gives up the run", () => {
  const f = fixture([676, 660], 9);
  f.state.runner.credits = 1;
  while (f.state.runner.grip.length > 1) {
    const id = f.state.runner.grip.pop()!;
    f.state.runner.heap.push(id);
    Object.assign(f.state.cardInstances[id]!, {
      zone: { side: "runner", zone: "heap" },
      faceup: true,
    });
  }
  const initial = structuredClone(f.state);
  const state = decide(fire(encounter(f)));
  expect(state.runner.grip).toHaveLength(1);
  expect(state.runner.credits).toBe(0);
  expect(state.winner).toBeNull();
  expect(state.cardInstances[f.installed[676]![0]!]!.maintenance).toBe(true);
  assertReplay(initial, state);
});

it.each([false, true])(
  "compares tag avoidance's ordered draw taxes with pass (tax=%s)",
  (tax) => {
    const f = fixture([382], 461, tax);
    f.state.runner.credits = 0;
    f.state.runner.clicks = 1;
    const initial = structuredClone(f.state);
    let pending = fire(encounter(f));
    pending = chooseValue(chooseValue(pending, 0), 0);
    releaseAiMatchRuntime(pending.matchId);
    const alternative = choose(pending, "pass");
    let state = decide(pending);
    for (let n = 0; n < 6 && state.pendingChoice; n++) {
      const d = chooseRunnerAction(input(state));
      state = apply(
        state,
        offer(state, "runner", (a) => a.actionId === d.actionId),
        d.selectedChoices,
      );
    }
    expect(state.runner.tags).toBe(tax ? 1 : 0);
    expect(state.runner.grip).toHaveLength(
      initial.runner.grip.length + (tax ? 0 : 2),
    );
    expect(state.runner.heap.includes(f.installed[382]![0]!)).toBe(!tax);
    expect(alternative.runner.tags).toBe(1);
    assertReplay(initial, state);
    assertReplay(initial, alternative);
  },
);

it("pays known draw taxes when avoidance and the draw remain beneficial and funded", () => {
  const f = fixture([382], 461, true);
  f.state.runner.credits = 2;
  f.state.runner.clicks = 1;
  const initial = structuredClone(f.state);
  let state = chooseValue(chooseValue(fire(encounter(f)), 0), 0);
  state = decide(state);
  for (let n = 0; n < 6 && state.pendingChoice; n++) {
    const d = chooseRunnerAction(input(state));
    state = apply(
      state,
      offer(state, "runner", (a) => a.actionId === d.actionId),
      d.selectedChoices,
    );
  }
  expect(state.runner.tags).toBe(0);
  expect(state.runner.credits).toBe(0);
  expect(state.runner.grip).toHaveLength(initial.runner.grip.length + 2);
  assertReplay(initial, state);
});

it("counts the actual replacement draw before avoidance's private return and draw taxes", () => {
  const f = fixture([382, 369], 461, true);
  f.state.runner.credits = 0;
  const initial = structuredClone(f.state);
  const pending = chooseValue(chooseValue(fire(encounter(f)), 0), 0);
  const i = input(pending),
    source = i.playerView.pendingChoice!.options.find(
      (o) => o.runnerPreventionQuote?.sourceDefinitionId === 382,
    )!;
  expect(source.runnerPreventionQuote).toMatchObject({
    baseDrawCount: 2,
    grossDrawCount: 3,
    netDrawHandDelta: 2,
    visibleDrawTaxSourceCount: 1,
  });
  const state = decide(pending);
  expect(state.runner.tags).toBe(1);
  expect(state.runner.rig.resources).toContain(f.installed[382]![0]!);
  assertReplay(initial, state);
});

it("keeps each interrupted avoidance draw's exact progress and emits one normal public draw result", () => {
  const f = fixture([382], 461, true);
  f.state.runner.credits = 2;
  const initial = structuredClone(f.state);
  const pending = chooseValue(chooseValue(fire(encounter(f)), 0), 0);
  const first = decide(pending),
    before = hashState(first);
  expect(first.tagAvoidanceDrawFrames?.at(-1)?.drawing.drawnCount).toBe(1);
  const d = chooseRunnerAction(input(first));
  let state = apply(
    first,
    offer(first, "runner", (a) => a.actionId === d.actionId),
    d.selectedChoices,
  );
  expect(hashState(first)).toBe(before);
  expect(state.tagAvoidanceDrawFrames?.at(-1)?.drawing.drawnCount).toBe(2);
  const corrupt = structuredClone(state);
  corrupt.tagAvoidanceDrawFrames!.at(-1)!.drawing.drawnCount = 999;
  expect(validateGameState(corrupt).ok).toBe(false);
  expect(JSON.stringify(validateGameState(corrupt))).toContain(
    "Tag-avoidance draw progress",
  );
  const final = chooseRunnerAction(input(state));
  state = apply(
    state,
    offer(state, "runner", (a) => a.actionId === final.actionId),
    final.selectedChoices,
  );
  expect(state.tagAvoidanceDrawFrames).toBeUndefined();
  expect(
    getPlayerView(state, "corp").publicEvents.at(-1)?.publicPayload
      .resolvedEffects,
  ).toContainEqual(
    expect.objectContaining({
      kind: "draw_cards",
      sourceDefinitionId: 382,
      amount: 2,
    }),
  );
  assertReplay(initial, state);
});

it.each([0, 1, 2])(
  "uses the printed tax price %s in the native prevention comparison",
  (price) => {
    varyCardRule(525, "remainingReplacementLongtail", { avoidTagCost: price });
    const f = fixture([382], 461, true);
    f.state.runner.credits = 2;
    f.state.runner.clicks = 1;
    const initial = structuredClone(f.state);
    const pending = chooseValue(chooseValue(fire(encounter(f)), 0), 0);
    const pass = choose(pending, "pass");
    let state = decide(pending);
    for (let n = 0; n < 8 && state.pendingChoice; n++) {
      const decision = chooseRunnerAction(input(state));
      state = apply(
        state,
        offer(
          state,
          "runner",
          (action) => action.actionId === decision.actionId,
        ),
        decision.selectedChoices,
      );
    }
    expect(state.runner.heap.includes(f.installed[382]![0]!)).toBe(price < 2);
    expect(state.runner.tags).toBe(price === 2 ? 1 : 0);
    expect(state.runner.credits).toBe(price === 1 ? 0 : 2);
    expect(state.runner.grip).toHaveLength(
      initial.runner.grip.length + (price < 2 ? 2 : 0),
    );
    expect(pass.runner.tags).toBe(1);
    assertReplay(initial, state);
    assertReplay(initial, pass);
  },
);
