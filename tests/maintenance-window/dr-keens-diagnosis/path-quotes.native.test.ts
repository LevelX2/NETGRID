import { afterEach, expect, it, vi } from "vitest";
import {
  getLegalActions,
  getPlayerView,
  hashState,
} from "../../../packages/engine/src/index";
import { addRezzedCorpIceForTest } from "../../../packages/engine/src/test-fixtures/index-test-helpers";
import { encounterIce } from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import * as registry from "../../../packages/engine/src/card-implementations/registry";
import { buildAiDecisionInput } from "../../../packages/ai/src/runtime/ai-decision-input";
import { buildAiDecisionInputDto } from "../../../packages/ai/src/input-dto";
import { chooseAiAction } from "../../../packages/ai/src/index";
import { resetResidentPlanPortfolioMemory } from "../../../packages/ai/src/plans/resident-plan-portfolio-memory";
import { assessKnownRezzedIcePath } from "../../../packages/ai/src/visible-run-analysis";
import { currentRunFuturePathAssessment } from "../../../packages/ai/src/runtime/runner-future-path-assessment";
import { runnerRigAfterEncounter } from "../../../packages/ai/src/runtime/runner-rig-after-encounter";
import { assessCorpScoreProtection } from "../../../packages/ai/src/runtime/corp-score-protection-assessment";
import { fixture, apply, offer, runnerDeck, assertReplay } from "./fixture";

afterEach(() => {
  resetResidentPlanPortfolioMemory();
  vi.restoreAllMocks();
});
const input = (state: ReturnType<typeof fixture>["state"]) =>
  buildAiDecisionInput(state, "runner", {
    difficulty: "hard",
    ownDeckSnapshot: {
      deckSnapshotId: "conditional-path",
      side: "runner",
      cards: runnerDeck.cards.map((c) => ({
        cardId: c.id,
        quantity: c.quantity,
      })),
    },
  });

it.each([0, 1, 3])(
  "quotes the actual one-ICE payment before and during the run (wear=%s)",
  (wear) => {
    const f = fixture({ strain: wear });
    const before = structuredClone(f.before);
    Object.assign(before.cardInstances[f.ice]!, { rezzed: true, faceup: true });
    const view = getPlayerView(before, "runner");
    const expected = wear ? 1 : 7;
    const path = assessKnownRezzedIcePath(
      view.servers.find((s) => s.id === "rd")!.ice,
      view.own.rig!,
      expected,
    );
    expect(path.canReachAccess).toBe(true);
    expect(path.visibleBreakCost).toBe(expected);
    expect(
      view.own.rig!.find((c) => c.instanceId === f.breaker)
        ?.conditionalEncounterStrength,
    ).toBe(0);
    let state = f.state;
    if (!wear)
      for (let i = 0; i < 3; i++)
        state = apply(state, offer(state, "runner", "pump_breaker"));
    const broken = apply(
      state,
      offer(
        state,
        "runner",
        "break_subroutine",
        (a) => a.subroutineIndexes?.length === 2,
      ),
    );
    expect(f.state.runner.credits - broken.runner.credits).toBe(expected);
    const boundary = runnerRigAfterEncounter(
      getPlayerView(broken, "runner").own.rig!,
    );
    const passed = apply(broken, offer(broken, "runner", "continue_run"));
    expect(boundary.find((c) => c.instanceId === f.breaker)?.strength).toBe(2);
    expect(
      getPlayerView(passed, "runner").own.rig!.find(
        (c) => c.instanceId === f.breaker,
      )?.strength,
    ).toBe(2);
    expect(
      boundary.find((c) => c.instanceId === f.breaker)
        ?.conditionalEncounterStrength,
    ).toBe(0);
    assertReplay(f.before, passed);
  },
);

it.each([
  [1, 1, 0],
  [1, 1, 1],
  [3, 1, 1],
  [3, 2, 1],
  [5, 2, 2],
])(
  "preserves the independent modifier amount %s, threshold %s and actual counters %s",
  (amount, minimum, counters) => {
    const original = registry.cardImplementationForDefinitionId;
    vi.spyOn(registry, "cardImplementationForDefinitionId").mockImplementation(
      (id) => {
        const card = original(id);
        return id !== 713 || !card
          ? card
          : {
              ...card,
              modifiers: card.modifiers?.map((m) =>
                m.kind === "icebreaker_strength"
                  ? { ...m, amount, condition: { ...m.condition, minimum } }
                  : m,
              ),
            };
      },
    );
    const f = fixture({ strain: counters });
    const view = getPlayerView(f.state, "runner");
    const ice = view.run!.encounteredIce!;
    const actual = counters >= minimum ? amount : 0;
    expect(
      view.own.rig!.find((c) => c.instanceId === f.breaker)
        ?.conditionalEncounterStrength,
    ).toBe(actual);
    expect(
      ice.effectiveRunQuote!.conditionalIcebreakerStrength!.contributions.reduce(
        (n, c) => n + c.amount,
        0,
      ),
    ).toBe(actual);
    const path = assessKnownRezzedIcePath([ice], view.own.rig!, 30);
    const gap = Math.max(0, ice.strength! - (2 + actual));
    expect(path.visibleBreakCost).toBe(1 + gap * 2);
  },
);

it("keeps stacking and source/receiver shutdown tied to fresh Engine facts", () => {
  const f = fixture({ strain: 1, copies: 2 });
  const quote = () =>
    getPlayerView(f.state, "runner").run!.encounteredIce!.effectiveRunQuote!
      .conditionalIcebreakerStrength!;
  const contributingSources = () =>
    quote().contributions.map((c) => c.sourceCardInstanceId).sort();
  expect(contributingSources()).toEqual([...f.sources].sort());
  f.state.cardInstances[f.sources[0]!]!.maintenance = true;
  expect(contributingSources()).toEqual([f.sources[1]]);
  f.state.cardInstances[f.breaker]!.maintenance = true;
  expect(contributingSources()).toEqual([]);
});

it("uses the same target quote for Corp protection instead of overstating a known lock", () => {
  const f = fixture({ strain: 1 });
  const state = structuredClone(f.before);
  Object.assign(state.cardInstances[f.ice]!, { rezzed: true, faceup: true });
  const view = getPlayerView(state, "corp");
  const assessment = assessCorpScoreProtection({
    serverIce: view.servers.find((s) => s.id === "rd")!.ice,
    serverRoot: [],
    runnerRig: view.opponent.rig!,
    runnerCredits: 1,
    runnerPreparationCreditClicks: 0,
    maximumRunnerAccessSuccessProbability: { numerator: 0, denominator: 1 },
  });
  expect(assessment.knowledge).toBe("known");
  if (assessment.knowledge === "known")
    expect(assessment.runnerAccessSuccessProbability).toEqual({
      numerator: 1,
      denominator: 1,
    });
});

it.each([0, 1])(
  "requotes the inner encounter independently (inner wear=%s)",
  (wear) => {
    const f = fixture({ strain: 1 });
    const before = structuredClone(f.before);
    const inner = addRezzedCorpIceForTest(
      before,
      17,
      "rd",
      "conditional-inner",
    );
    before.cardInstances[inner]!.strengthModifier = -1;
    if (wear) before.cardInstances[inner]!.counters = { strain: wear };
    before.corp.servers.find((s) => s.id === "rd")!.ice = [inner, f.ice];
    before.runner.credits = 2;
    before.runner.clicks = 2;
    let state = encounterIce(before, "rd", 17);
    const actor = input(state);
    expect(currentRunFuturePathAssessment(actor).blocked).toBe(!wear);
    const saved = hashState(state);
    const decision = chooseAiAction(actor);
    expect(hashState(state)).toBe(saved);
    expect(decision).toMatchObject({ fallbackUsed: false, timeoutUsed: false });
    const plan = decision.decisionDebug!.planFirstDecision!;
    expect(plan.selectedPlan?.moduleId).toBe("runner.convert_run_window");
    expect(plan.route).toMatchObject({
      actionId: decision.actionId,
      stateVersion: state.stateVersion,
      planInstanceId: plan.selectedStep!.planInstanceId,
      stepId: plan.selectedStep!.stepId,
    });
    const chosen = actor.legalActions.find(
      (a) => a.actionId === decision.actionId,
    )!;
    expect(chosen.type).toBe(wear ? "break_subroutine" : "continue_run");
    state = apply(state, chosen, decision.selectedChoices);
    if (!wear) expect(state.runner.credits).toBe(2);
    else {
      while (state.run?.encounteredIceId !== inner)
        state = apply(
          state,
          getLegalActions(state, state.activeSide).find(
            (a) => a.type === "continue_run",
          )!,
        );
      state = apply(
        state,
        offer(
          state,
          "runner",
          "break_subroutine",
          (a) => a.subroutineIndexes?.length === 2,
        ),
      );
      expect(state.runner.credits).toBe(0);
    }
    assertReplay(before, state);
  },
);

it.each(["state", "target", "source", "amount", "missing"])(
  "rejects drift in conditional facts (%s)",
  (drift) => {
    const f = fixture({ strain: 1 });
    const actor = input(f.state);
    const ice = actor.playerView.servers.find((s) => s.id === "rd")!.ice[0]!;
    const q = ice.effectiveRunQuote!.conditionalIcebreakerStrength!;
    if (drift === "state") q.stateVersion++;
    if (drift === "target") q.iceInstanceId = "foreign";
    if (drift === "source") q.sourceCardInstanceIds = ["foreign"];
    if (drift === "amount") q.contributions[0]!.amount = NaN;
    if (drift === "missing")
      Reflect.deleteProperty(
        ice.effectiveRunQuote!,
        "conditionalIcebreakerStrength",
      );
    expect(() =>
      drift === "missing"
        ? assessKnownRezzedIcePath([ice], actor.playerView.own.rig!, 30)
        : buildAiDecisionInputDto(actor),
    ).toThrow(/conditional.*strength/);
  },
);

it("adds the inner conditional contribution after an unworn outer encounter", () => {
  const f = fixture();
  const before = structuredClone(f.before);
  const inner = addRezzedCorpIceForTest(before, 17, "rd", "reverse-inner");
  before.cardInstances[inner]!.counters = { strain: 1 };
  before.corp.servers.find((s) => s.id === "rd")!.ice = [inner, f.ice];
  before.runner.credits = 8;
  const knownBefore = structuredClone(before);
  Object.assign(knownBefore.cardInstances[f.ice]!, {
    rezzed: true,
    faceup: true,
  });
  const view = getPlayerView(knownBefore, "runner");
  expect(
    assessKnownRezzedIcePath(
      view.servers.find((s) => s.id === "rd")!.ice,
      view.own.rig!,
      8,
    ).visibleBreakCost,
  ).toBe(8);
  let state = encounterIce(before, "rd", 17);
  for (let i = 0; i < 3; i++)
    state = apply(state, offer(state, "runner", "pump_breaker"));
  state = apply(
    state,
    offer(
      state,
      "runner",
      "break_subroutine",
      (a) => a.subroutineIndexes?.length === 2,
    ),
  );
  while (state.run?.encounteredIceId !== inner)
    state = apply(
      state,
      getLegalActions(state, state.activeSide).find(
        (a) => a.type === "continue_run",
      )!,
    );
  const innerView = getPlayerView(state, "runner");
  expect(
    innerView.own.rig!.find((c) => c.instanceId === f.breaker)?.strength,
  ).toBe(4);
  expect(currentRunFuturePathAssessment(input(state)).blocked).toBe(false);
  state = apply(
    state,
    offer(
      state,
      "runner",
      "break_subroutine",
      (a) => a.subroutineIndexes?.length === 2,
    ),
  );
  expect(state.runner.credits).toBe(0);
  assertReplay(before, state);
});

it("preserves a hosted receiver's independent penalty at the encounter boundary", () => {
  const f = fixture({ strain: 1, hosted: true });
  const rig = getPlayerView(f.state, "runner").own.rig!;
  expect(rig.find((c) => c.instanceId === f.breaker)?.strength).toBe(3);
  expect(
    runnerRigAfterEncounter(rig).find((c) => c.instanceId === f.breaker),
  ).toMatchObject({ strength: 1, conditionalEncounterStrength: 0 });
  const boundary = apply(f.state, offer(f.state, "runner", "continue_run"));
  expect(
    getPlayerView(boundary, "runner").own.rig!.find(
      (c) => c.instanceId === f.breaker,
    )?.strength,
  ).toBe(1);
  assertReplay(f.before, boundary);
});

it("does not reveal an unrezzed ICE through conditional target facts", () => {
  const f = fixture({ strain: 1 });
  const runner = getPlayerView(f.before, "runner");
  const ice = runner.servers.find((s) => s.id === "rd")!.ice[0]!;
  expect(ice.known).toBe(false);
  expect(ice.effectiveRunQuote).toBeUndefined();
  expect(
    runner.own.rig!.find((c) => c.instanceId === f.breaker),
  ).not.toHaveProperty("conditionalIcebreakerStrength");
});
