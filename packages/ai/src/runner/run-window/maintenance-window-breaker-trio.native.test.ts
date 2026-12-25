import { printedInstall } from "../../test-fixtures/printed-card.test-support";
import { afterEach, describe, it, expect } from "vitest";
import { applyAction, getLegalActions, hashState, replayEvents } from "@netgrid/engine";
import type { GameState } from "@netgrid/shared";
import { trioFixture } from "../../../../../tests/cards/breaker-trio/fixture";
import { CARD_DEFINITIONS } from "../../../../engine/src/card-definitions";
import { buildAiDecisionInput } from "../../runtime/ai-decision-input";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import { resetResidentPlanPortfolioMemory } from "../../plans/resident-plan-portfolio-memory";
import {
  currentRunnerEncounterIceStrengthFacts,
  validateRunnerEncounterIceStrengthQuote,
} from "../../actions/runner-encounter-ice-strength-facts";
import { canBreakerDefinitionBreakIce } from "../../run-analysis/visible-run-breaker-path";
import { assessRunStrengthStock } from "../hand-development/run-strength-stock";
import { evaluateRunnerHandDevelopment } from "../hand-development/hand-development-evaluation";
import {
  buildRunnerEconomyPosture,
  evaluateRunnerRunTargets,
} from "../../runner-run-target-evaluation";
import { currentEncounteredIceCard } from "../../runtime/current-encounter";
import { useTrioAction } from "../../../../../tests/cards/breaker-trio/fixture";

afterEach(() => resetResidentPlanPortfolioMemory());
function actorFor(f: ReturnType<typeof trioFixture>, state: GameState) {
  return buildAiDecisionInput(state, "runner", {
    difficulty: "hard",
    profileId: "runner-ai-v1.4.2-normal",
    decisionId: `trio-${state.stateVersion}`,
    actionNumber: state.stateVersion,
    ownDeckSnapshot: {
      deckSnapshotId: "native-trio",
      side: "runner",
      cards: f.runnerDeck.cards.map((c) => ({
        cardId: c.id,
        quantity: c.quantity,
      })),
    },
  });
}
function decide(
  f: ReturnType<typeof trioFixture>,
  state: GameState,
  expected: string,
) {
  const actor = actorFor(f, state);
  const decision = chooseAiAction(actor),
    plan = decision.decisionDebug!.planFirstDecision!,
    chosen = actor.legalActions.find((a) => a.actionId === decision.actionId)!;
  expect(decision.fallbackUsed).toBe(false);
  expect(decision.timeoutUsed).toBe(false);
  expect(plan.selectedPlan?.moduleId).toBe("runner.convert_run_window");
  expect(chosen.type).toBe(expected);
  expect(plan.route).toMatchObject({
    actionId: chosen.actionId,
    stateVersion: state.stateVersion,
    planInstanceId: plan.selectedStep!.planInstanceId,
    stepId: plan.selectedStep!.stepId,
  });
  const result = applyAction(state, {
    matchId: state.matchId,
    side: "runner",
    actionId: chosen.actionId,
    clientKnownStateVersion: state.stateVersion,
    ...(decision.selectedChoices
      ? { selectedChoices: decision.selectedChoices }
      : {}),
  });
  if (!result.ok) throw Error(result.error.message);
  const replay = replayEvents(
    f.initial,
    result.state.eventLog.slice(f.initial.eventLog.length),
  );
  expect(replay.ok).toBe(true);
  expect(replay.actualFinalStateHash).toBe(hashState(result.state));
  return { state: result.state, chosen, plan };
}
describe("actual Run-Window routes for the normal breaker trio", () => {
  it("prepares the canonical self-consuming reduction in the existing finite stock owner", () => {
    const corrosion = CARD_DEFINITIONS.find((c) => c.title === "Corrosion")!;
    const f = trioFixture([666, corrosion.id]);
    const state = useTrioAction(
      f.initial,
      (a) => a.type === "install_card" && a.source === f.ids[1],
    );
    const actor = actorFor(f, state);
    const evaluation = evaluateRunnerHandDevelopment({ input: actor }).find(
      (e) => e.definitionId === 666,
    )!;
    const stock = assessRunStrengthStock(
      actor,
      evaluation,
      evaluateRunnerRunTargets({ input: actor }),
      buildRunnerEconomyPosture({ input: actor }),
    );
    expect(stock?.admitted).toBe(true);
    const installed = useTrioAction(state, (a) => a.type === "install_card" && a.source === f.ids[0]);
    expect(installed.runner.rig.programs).toContain(f.ids[0]);
    expect(installed.runner.credits).toBe(state.runner.credits - printedInstall(666));
    expect(installed.runner.clicks).toBe(state.runner.clicks - 1);
    expect(stock?.evidenceCodes).toContain(
      "runner_run_strength_stock_horizon:one_conditional_future_encounter",
    );
    expect(stock?.evidenceCodes).toContain(
      "runner_run_strength_stock_future_savings_not_spendable",
    );
  });
  it("keeps structural wall coverage distinct from unknown current position strength", () => {
    expect(
      canBreakerDefinitionBreakIce(
        664,
        CARD_DEFINITIONS.find((c) => c.title === "Wall of Static")!.id,
      ),
    ).toBe(true);
    expect(
      canBreakerDefinitionBreakIce(
        664,
        CARD_DEFINITIONS.find((c) => c.title === "Cortical Scanner")!.id,
      ),
    ).toBe(false);
  });
  it("breaks without pumping with Deep Bore using the actual current position quote", () => {
    const f = trioFixture([664]);
    const direct = decide(f, f.state, "break_subroutine");
    expect(direct.chosen.source).toBe(f.ids[0]);
    expect(direct.chosen.costs[0]?.credits).toBe(1);
    expect(direct.state.runner.credits).toBe(f.state.runner.credits - 1);
    expect(currentEncounteredIceCard(actorFor(f, f.state))?.effectiveRunQuote?.subroutines).toHaveLength(1);
    expect(direct.state.run!.brokenSubroutineIndexes).toEqual([0]);
  });
  it("uses Master Key's actual grouped break for one normal payment", () => {
    const f = trioFixture([665], "Cortical Scanner"),
      result = decide(f, f.state, "break_subroutine");
    expect(result.chosen.subroutineIndexes).toEqual([0, 1, 2]);
    expect(result.chosen.costs[0]?.credits).toBe(2);
    expect(result.state.run!.brokenSubroutineIndexes).toEqual([0, 1, 2]);
    expect(result.chosen.source).toBe(f.ids[0]);
    expect(result.state.runner.credits).toBe(f.state.runner.credits - 2);
    // All three routines are consumed by a single grouped payment; the
    // same physical breaker cannot receive a second already-broken target.
    expect(getLegalActions(result.state, "runner").some((a) =>
      a.type === "break_subroutine" && a.source === f.ids[0],
    )).toBe(false);
  });
  it("uses actual self-trash to reduce the current ICE before taking the newly affordable break", () => {
    const corrosion = CARD_DEFINITIONS.find((c) => c.title === "Corrosion")!,
      f = trioFixture([666, corrosion.id]),
      result = decide(f, f.state, "activated_card_ability");
    expect(result.chosen.source).toBe(f.ids[0]);
    expect(result.state.runner.heap).toContain(f.ids[0]);
    const beforeActor = actorFor(f, f.state);
    const beforeIce = currentEncounteredIceCard(beforeActor)!;
    const offer = beforeActor.legalActions.find((a) => a.actionId === result.chosen.actionId)!;
    const quote = currentRunnerEncounterIceStrengthFacts(beforeActor, offer)!;
    const afterIce = currentEncounteredIceCard(actorFor(f, result.state))!;
    expect(quote.sourceCardInstanceId).toBe(f.ids[0]);
    expect(quote.targetIceId).toBe(beforeIce.instanceId);
    expect(afterIce.instanceId).toBe(beforeIce.instanceId);
    expect(afterIce.effectiveRunQuote!.effectiveStrength).toBe(beforeIce.effectiveRunQuote!.effectiveStrength - 2);
    expect(quote.projectedIce.effectiveRunQuote!.effectiveStrength).toBe(afterIce.effectiveRunQuote!.effectiveStrength);
    expect(result.state.runner.credits).toBe(f.state.runner.credits);
    expect(getLegalActions(result.state, "runner").some((a) => a.source === f.ids[0])).toBe(false);
    const broken = decide(f, result.state, "break_subroutine");
    expect(broken.chosen.source).toBe(f.ids[1]);
    expect(broken.state.runner.credits).toBe(result.state.runner.credits);
    expect(broken.state.run!.brokenSubroutineIndexes).toContain(0);
  });
  it("keeps the source when reduction cannot improve the current complete payment", () => {
    const f = trioFixture([666, 665], "Cortical Scanner");
    const result = decide(f, f.state, "break_subroutine");
    expect(result.state.runner.rig.programs).toContain(f.ids[0]);
  });
  it("uses the actual preparation when no ordinary pump is currently affordable", () => {
    const corrosion = CARD_DEFINITIONS.find((c) => c.title === "Corrosion")!;
    const f = trioFixture(
      [666, corrosion.id],
      "Wall of Static",
      1,
      printedInstall(666) + printedInstall(corrosion.id),
    );
    expect(f.state.runner.credits).toBe(0);
    const result = decide(f, f.state, "activated_card_ability");
    decide(f, result.state, "break_subroutine");
  });
  it.each(["missing", "state", "target", "run", "source", "rig"])(
    "rejects drift in the current strength certificate: %s",
    (kind) => {
      const f = trioFixture([666, 665], "Cortical Scanner");
      const actor = actorFor(f, f.state);
      const action = actor.legalActions.find(
        (a) => a.runnerEncounterIceStrengthQuote,
      )!;
      // Presentation-only changes must not invalidate an otherwise exact certificate.
      expect(validateRunnerEncounterIceStrengthQuote({ ...action, label: "changed display label" })).toBeDefined();
      const changed = structuredClone(action),
        q = changed.runnerEncounterIceStrengthQuote!;
      if (kind === "missing")
        Reflect.deleteProperty(changed, "runnerEncounterIceStrengthQuote");
      if (kind === "state") q.stateVersion++;
      if (kind === "target") q.targetIceId = f.ids[1]!;
      if (kind === "run") Reflect.set(q, "runId", q.runId + 1);
      if (kind === "source") q.sourceCardInstanceId = f.ids[1]!;
      if (kind === "rig") q.projectedRig.push(actor.playerView.own.rig![0]!);
      expect(() => validateRunnerEncounterIceStrengthQuote(changed)).toThrow(
        /engine_quote_contract_failed/,
      );
      expect(
        currentRunnerEncounterIceStrengthFacts(
          {
            ...actor,
            playerView: {
              ...actor.playerView,
              stateVersion: actor.playerView.stateVersion + 1,
            },
          },
          action,
        ),
      ).toBeUndefined();
    },
  );
});
