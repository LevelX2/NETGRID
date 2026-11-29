import "./ai-adapter";
import { afterEach, expect, it } from "vitest";
import { chooseCorpAction } from "../../../packages/ai/src/index";
import { AI_HINTS_BY_CARD } from "../../../packages/ai/src/ai-hints";
import { buildAiDecisionInput } from "../../../packages/ai/src/runtime/ai-decision-input";
import { resetResidentPlanPortfolioMemory } from "../../../packages/ai/src/plans/resident-plan-portfolio-memory";
import { buildActionSemanticCandidates } from "../../../packages/ai/src/action-semantic-candidate";
import { buildActionCardSemanticProfilesByDefinitionId } from "../../../packages/ai/src/actions/action-card-semantic-profiles";
import { visibleSourceDefinitionsByInstanceId } from "../../../packages/ai/src/runtime/visible-source-definitions";
import { corpDeck, corpStart, apply, actionFor } from "./fixture";
import { hashState } from "../../../packages/engine/src/index";

afterEach(resetResidentPlanPortfolioMemory);
it.each([638, 639, 640, 641])(
  "compiles native hints for actual experimental definition %s",
  (id) => {
    expect(AI_HINTS_BY_CARD.get(id)).toBeDefined();
  },
);
it("exposes the true paid economy projection of Expansion Financing to the current actor", () => {
  const state = corpStart(639, 12),
    input = buildAiDecisionInput(state, "corp", {
      difficulty: "hard",
      ownDeckSnapshot: {
        deckSnapshotId: corpDeck.id,
        side: "corp",
        cards: corpDeck.cards.map((c) => ({
          cardId: c.id,
          quantity: c.quantity,
        })),
      },
    });
  const offer = actionFor(state, "corp", "play_operation", 639);
  const candidate = buildActionSemanticCandidates({
    legalActions: input.legalActions,
    observerSide: "corp",
    stateVersion: state.stateVersion,
    cardSemanticProfilesByDefinitionId:
      buildActionCardSemanticProfilesByDefinitionId(),
    visibleSourceDefinitionsByInstanceId: visibleSourceDefinitionsByInstanceId(
      input.playerView,
    ),
  }).find((c) => c.actionId === offer.actionId)!;
  expect(candidate.economyProjection).toMatchObject({
    source: "legal_action_payload",
    reliability: "guaranteed",
    grossLiquidCreditGain: 18,
  });
});
it("selects the actual ready agenda through a bound native plan and unchanged legal action", () => {
  let state = corpStart(638);
  state.corp.clicks = 5;
  state = apply(state, actionFor(state, "corp", "install_card", 638));
  for (let n = 0; n < 4; n++)
    state = apply(state, actionFor(state, "corp", "advance_card", 638));
  const before = hashState(state),
    input = buildAiDecisionInput(state, "corp", {
      difficulty: "hard",
      ownDeckSnapshot: {
        deckSnapshotId: corpDeck.id,
        side: "corp",
        cards: corpDeck.cards.map((c) => ({
          cardId: c.id,
          quantity: c.quantity,
        })),
      },
    });
  const decision = chooseCorpAction(input),
    action = input.legalActions.find((a) => a.actionId === decision.actionId)!;
  expect(action.type).toBe("score_agenda");
  expect(state.cardInstances[action.source]!.definitionId).toBe(638);
  expect(decision.fallbackUsed).toBe(false);
  expect(decision.timeoutUsed).toBe(false);
  expect(hashState(state)).toBe(before);
  const pf = decision.decisionDebug!.planFirstDecision!;
  expect(pf.selectedPlan).toBeDefined();
  expect(pf.route).toMatchObject({
    actionId: action.actionId,
    stateVersion: state.stateVersion,
    planInstanceId: pf.selectedStep!.planInstanceId,
    stepId: pf.selectedStep!.stepId,
  });
  const after = apply(state, action);
  expect(after.corp.credits).toBe(state.corp.credits + 3);
});
