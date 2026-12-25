import { createGameAfterSetup, validateGameState } from "@netgrid/engine";
import type { DeckDefinition } from "@netgrid/shared";
import { beforeEach, expect, it } from "vitest";
import { toRunnerTurn } from "../../../../engine/src/test-fixtures/mechanic-smoke-fixtures";
import { RealEngineFixtureBuilder } from "../../evaluation/real-engine-fixture-builder";
import { buildAiDecisionInput } from "../../runtime/ai-decision-input";
import { buildActionSemanticCandidates } from "../../action-semantic-candidate";
import { buildActionCardSemanticProfilesByDefinitionId } from "../../actions/action-card-semantic-profiles";
import { visibleSourceDefinitionsByInstanceId } from "../../runtime/visible-source-definitions";
import { AI_HINTS_BY_CARD } from "../../ai-hints";
import { runnerDefenseSupportSignals } from "../defense-recovery/defense-signals";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import { resetResidentPlanPortfolioMemory } from "../../plans/resident-plan-portfolio-memory";
import { evaluateRunnerHandDevelopment } from "./hand-development-evaluation";
import fixture from "./fixtures/wartungsfenster-test-decks.json";

beforeEach(resetResidentPlanPortfolioMemory);

/** Real card functions, current native actions and the ordinary fact consumer.
 * No role or income/draw effect is injected into the generated hints. */
function nativeEvaluation(definitionId: number, tagThreat = false) {
  const additionalCards = [44, 342, 352, 661];
  const runnerDeck: DeckDefinition = {
    ...fixture.decks.runner,
    id: "native-reactive-defense-role-runner",
    side: "runner",
    cards: [
      ...fixture.decks.runner.cards.filter(
        (card) => !additionalCards.includes(card.id),
      ),
      ...additionalCards.map((id) => ({ id, quantity: 1 })),
    ],
  };
  const state = toRunnerTurn(
    createGameAfterSetup({
      seed: `native-reactive-role-${definitionId}-${tagThreat}`,
      runnerDeck,
      corpDeck: { ...fixture.decks.corp, side: "corp" },
    }),
  );
  const board = RealEngineFixtureBuilder.forState(state)
    .withRunnerGripSize(0)
    .withRunnerCardInGrip(definitionId)
    .withRunnerCredits(15)
    .withRunnerClicks(4)
    .withCorpHqSize(0);
  if (tagThreat) board.withRezzedCorpIceOnServer("rd", 658);
  expect(validateGameState(state)).toEqual({ ok: true, errors: [] });
  const input = buildAiDecisionInput(state, "runner", {
    difficulty: "hard",
    ownDeckSnapshot: {
      deckSnapshotId: runnerDeck.id,
      side: "runner",
      cards: runnerDeck.cards.map(({ id, quantity }) => ({
        cardId: id,
        quantity,
      })),
    },
  });
  const candidates = buildActionSemanticCandidates({
    legalActions: input.legalActions,
    observerSide: "runner",
    stateVersion: input.playerView.stateVersion,
    visibleSourceDefinitionsByInstanceId: visibleSourceDefinitionsByInstanceId(
      input.playerView,
    ),
    cardSemanticProfilesByDefinitionId:
      buildActionCardSemanticProfilesByDefinitionId(),
  });
  if (!input.ownDeckCapabilities)
    throw Error("Missing native own-deck capabilities");
  const evaluations = evaluateRunnerHandDevelopment({
    input,
    deckCapabilities: input.ownDeckCapabilities,
    actionCandidates: candidates,
  });
  const evaluation = evaluations.find(
    (card) => card.definitionId === definitionId,
  );
  if (!evaluation) throw Error("Missing actual native hand evaluation");
  return { input, candidates, evaluations, evaluation };
}

it("keeps paid damage prevention out of freely usable economy", () => {
  const hint = AI_HINTS_BY_CARD.get(676)!;
  expect(hint.effects).toContainEqual(
    expect.objectContaining({ kind: "damage_prevention" }),
  );
  expect(hint.effects?.some((effect) => effect.kind === "economy")).toBe(false);
  const { evaluation } = nativeEvaluation(676);
  expect(evaluation.developmentRole).toBe("defense_support");
  expect(evaluation.liquidityTiming).toBe("none");
  expect(evaluation.persistentInstallEvaluation).toBeDefined();
  expect(
    evaluation.persistentInstallEvaluation!.newFunctionalCoverage,
  ).not.toContain("economy_engine");
  expect(
    evaluation.persistentInstallEvaluation!.newFunctionalCoverage,
  ).not.toContain("action_economy");
  expect(evaluation.currentNeed).toBe("none");
});

it("keeps a paid self-trash search out of independent credit and action income", () => {
  const { evaluation } = nativeEvaluation(661);
  expect(evaluation.developmentRole).toBe("draw_or_search_engine");
  expect(evaluation.liquidityTiming).toBe("none");
  expect(
    evaluation.persistentInstallEvaluation?.newFunctionalCoverage,
  ).not.toContain("economy_engine");
  expect(
    evaluation.persistentInstallEvaluation?.newFunctionalCoverage,
  ).not.toContain("action_economy");
  expect(
    evaluation.persistentInstallEvaluation?.newFunctionalCoverage,
  ).toContain("search_support");
});

it("keeps a reactive tag reward out of freely usable draw", () => {
  const hint = AI_HINTS_BY_CARD.get(678)!;
  expect(hint.effects).toContainEqual(
    expect.objectContaining({ kind: "tag_prevention" }),
  );
  expect(hint.effects?.some((effect) => effect.kind === "draw")).toBe(false);
  const { evaluation } = nativeEvaluation(678);
  expect(evaluation.developmentRole).toBe("defense_support");
  expect(evaluation.persistentInstallEvaluation).toBeDefined();
  expect(
    evaluation.persistentInstallEvaluation!.newFunctionalCoverage,
  ).not.toContain("search_support");
  expect(evaluation.currentNeed).toBe("none");
});

it.each([625, 651])("retains genuine own income on card %i", (id) => {
  expect(nativeEvaluation(id).evaluation.developmentRole).toBe(
    "economy_engine",
  );
});

it("retains real breaker-credit economy alongside damage prevention", () => {
  const evaluation = nativeEvaluation(352).evaluation;
  expect(evaluation.developmentRole).toBe("economy_engine");
  expect(
    evaluation.persistentInstallEvaluation?.newFunctionalCoverage,
  ).toContain("breaker_recurring_economy");
  expect(
    evaluation.persistentInstallEvaluation?.newFunctionalCoverage,
  ).toContain("damage_prevention");
});

it("retains an ordinary repeatable draw engine", () => {
  expect(nativeEvaluation(634).evaluation.developmentRole).toBe(
    "draw_or_search_engine",
  );
});

it.each([44, 342])(
  "retains independent actual draw alongside defense on card %i",
  (id) => {
    const hint = AI_HINTS_BY_CARD.get(id)!;
    expect(hint.effects).toContainEqual(
      expect.objectContaining({
        kind: "draw",
        timing: "action",
        scope: "runner",
      }),
    );
    expect(nativeEvaluation(id).evaluation.developmentRole).toBe(
      "draw_or_search_engine",
    );
  },
);

it("hands the actual reactive source to Defense only for its visible tag need", () => {
  const current = nativeEvaluation(678, true);
  expect(current.evaluation).toMatchObject({
    developmentRole: "defense_support",
    currentNeed: "setup",
    deferReason: "none",
  });
  const support = runnerDefenseSupportSignals(
    current.input,
    current.candidates,
    current.evaluations,
  );
  expect(support.defenseSupportInstallActionIds).toContain(
    current.evaluation.legalActionId,
  );

  const held = nativeEvaluation(678);
  const heldSupport = runnerDefenseSupportSignals(
    held.input,
    held.candidates,
    held.evaluations,
  );
  expect(heldSupport.defenseSupportInstallActionIds).not.toContain(
    held.evaluation.legalActionId,
  );
  const heldDecision = chooseAiAction(held.input);
  expect(heldDecision).toMatchObject({
    fallbackUsed: false,
    timeoutUsed: false,
  });
  expect(
    heldDecision.decisionDebug?.planFirstDecision?.dispositions,
  ).toContainEqual(expect.objectContaining({
    actionId: held.evaluation.legalActionId,
    ownerModuleId: "runner.defense_and_recovery",
    disposition: "explicitly_nonproductive",
    evidenceCode:
      "runner_defense_support_install_deferred_no_current_need_or_constraint",
  }));
});
