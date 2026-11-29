import "./adapter";
import { afterEach, expect, it } from "vitest";
import { chooseCorpAction } from "../../../packages/ai/src/index";
import { buildAiDecisionInput } from "../../../packages/ai/src/runtime/ai-decision-input";
import { buildAiDecisionInputDto } from "../../../packages/ai/src/input-dto";
import { buildActionSemanticCandidates } from "../../../packages/ai/src/action-semantic-candidate";
import { buildActionCardSemanticProfilesByDefinitionId } from "../../../packages/ai/src/actions/action-card-semantic-profiles";
import { visibleSourceDefinitionsByInstanceId } from "../../../packages/ai/src/runtime/visible-source-definitions";
import { resetResidentPlanPortfolioMemory } from "../../../packages/ai/src/plans/resident-plan-portfolio-memory";
import { AI_HINTS_BY_CARD } from "../../../packages/ai/src/ai-hints";
import { getLegalActions, hashState } from "../../../packages/engine/src/index";
import type { GameState } from "../../../packages/shared/src/index";
import {
  approach,
  apply,
  corpDeck,
  corpMain,
  encounter,
  installExchange,
  offer,
} from "./fixture";

afterEach(resetResidentPlanPortfolioMemory);
function input(state: GameState) {
  return buildAiDecisionInput(state, "corp", {
    difficulty: "hard",
    ownDeckSnapshot: {
      deckSnapshotId: corpDeck.id,
      side: "corp",
      cards: corpDeck.cards.map((card) => ({
        cardId: card.id,
        quantity: card.quantity,
      })),
    },
  });
}
function candidates(i: ReturnType<typeof input>) {
  return buildActionSemanticCandidates({
    legalActions: i.legalActions,
    observerSide: "corp",
    stateVersion: i.playerView.stateVersion,
    visibleSourceDefinitionsByInstanceId: visibleSourceDefinitionsByInstanceId(
      i.playerView,
    ),
    cardSemanticProfilesByDefinitionId:
      buildActionCardSemanticProfilesByDefinitionId(),
  });
}

it.each([635, 636] as const)(
  "consumes the true current ICE rez quote under the defense owner for %s",
  (id) => {
    const { state } = approach(id),
      i = input(state),
      action = offer(state, "corp", "rez_ice", id);
    const before = hashState(state),
      candidate = candidates(i).find(
        (candidate) => candidate.actionId === action.actionId,
      )!;
    expect(candidate.costProfile.creditCost).toBe(id === 635 ? 5 : 1);
    const decision = chooseCorpAction(i);
    const effects = AI_HINTS_BY_CARD.get(id)?.effects!;
    expect(effects).toHaveLength(2);
    for (const effect of effects)
      expect(effect).toMatchObject(
        id === 635
          ? { kind: "etr", timing: "encounter_resolution" }
          : {
              kind: "run_tax",
              resource: "credits",
              amount: 1,
              timing: "encounter_resolution",
            },
      );
    expect(hashState(state)).toBe(before);
    expect(
      decision.decisionDebug?.planFirstDecision?.selectedPlan?.moduleId,
    ).toBe("corp.defend_servers");
    expect(
      decision.decisionDebug?.planFirstDecision?.selectedStep,
    ).toBeDefined();
    expect(decision.decisionDebug?.planFirstDecision?.route).toMatchObject({
      actionId: decision.actionId,
      stateVersion: state.stateVersion,
    });
    expect(
      decision.decisionDebug?.planFirstDecision?.selectedStep?.planInstanceId,
    ).toBe(decision.decisionDebug?.planFirstDecision?.leafExecutorInstanceId);
    expect(
      i.legalActions.some((legal) => legal.actionId === decision.actionId),
    ).toBe(true);
    expect(decision.fallbackUsed).toBe(false);
    expect(decision.timeoutUsed).toBe(false);
    const chosen = i.legalActions.find(
      (legal) => legal.actionId === decision.actionId,
    )!;
    expect(apply(state, chosen, decision.selectedChoices).stateVersion).toBe(
      state.stateVersion + 1,
    );
  },
);

it.each([635, 636] as const)(
  "keeps the native ETR/remaining-subroutine continuation quote for %s",
  (id) => {
    const state = encounter(id),
      action = offer(state, "runner", "continue_run");
    expect(action.payload).toMatchObject({
      encounterRemainingSubroutineCount: 2,
      encounterWillEndRun: id === 635,
    });
    expect(
      getLegalActions(state, "runner").some(
        (legal) => legal.type === "resolve_choice",
      ),
    ).toBe(false);
  },
);

it("distinguishes Bandwidth Exchange's future income from immediate install/rez payout", () => {
  for (const state of [corpMain(), installExchange(corpMain())]) {
    const i = input(state),
      type = state.corp.hq.length ? "install_card" : "rez_card",
      action = offer(state, "corp", type, 637),
      candidate = candidates(i).find(
        (candidate) => candidate.actionId === action.actionId,
      )!;
    const decision = chooseCorpAction(i),
      debug = decision.decisionDebug?.planFirstDecision;
    expect(
      i.legalActions.some((legal) => legal.actionId === decision.actionId),
    ).toBe(true);
    expect(decision.fallbackUsed).toBe(false);
    expect(decision.timeoutUsed).toBe(false);
    expect(candidate.costProfile).toMatchObject({
      creditCost: type === "install_card" ? 0 : 4,
      clickCost: type === "install_card" ? 1 : 0,
    });
    expect(AI_HINTS_BY_CARD.get(637)?.requiredMechanics).toContain("lifecycle");
    expect(AI_HINTS_BY_CARD.get(637)?.requiredMechanics).toContain(
      "gain_credits",
    );
    expect(debug?.selectedStep).toBeDefined();
    expect(debug?.route).toMatchObject({
      actionId: decision.actionId,
      stateVersion: state.stateVersion,
    });
    const actual = apply(state, action);
    expect(actual.corp.credits).toBe(
      state.corp.credits - (type === "rez_card" ? 4 : 0),
    );
  }
});

it("keeps exact side-safe offers in the actor DTO and omits the opposing hand", () => {
  const i = input(corpMain()),
    dto = buildAiDecisionInputDto(i);
  expect(dto.legalActions).toEqual(i.legalActions);
  expect(dto.playerView.opponent).not.toHaveProperty("gripOrHq");
  expect(dto).not.toHaveProperty("cardInstances");
  expect(dto).not.toHaveProperty("fullGameState");
});
