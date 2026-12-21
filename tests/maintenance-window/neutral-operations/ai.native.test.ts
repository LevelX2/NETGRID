import { afterEach, describe, expect, it } from "vitest";
import { cardSpec as backup } from "../../../packages/cards/src/specs/maintenance-window/mw_c27_supply-requisition.card-spec";
import { chooseCorpAction } from "../../../packages/ai/src/index";
import { buildAiDecisionInput } from "../../../packages/ai/src/runtime/ai-decision-input";
import { buildAiDecisionInputDto } from "../../../packages/ai/src/input-dto";
import { buildActionSemanticCandidates } from "../../../packages/ai/src/action-semantic-candidate";
import { buildActionCardSemanticProfilesByDefinitionId } from "../../../packages/ai/src/actions/action-card-semantic-profiles";
import { visibleSourceDefinitionsByInstanceId } from "../../../packages/ai/src/runtime/visible-source-definitions";
import { exactCurrentCorpDrawAdmissionProjection } from "../../../packages/ai/src/runtime/corp-draw-action-facts";
import { resetResidentPlanPortfolioMemory } from "../../../packages/ai/src/plans/resident-plan-portfolio-memory";
import { AI_HINTS_BY_CARD } from "../../../packages/ai/src/ai-hints";
import type { GameState } from "../../../packages/shared/src/index";
import { apply, fixture, operation, prototypeCorpDeck } from "./fixture";

const baseDraw = backup.engine.abilities[0]!.effects[0]!.amount;
const playCost = backup.engine.characteristics.playCost.credits;
afterEach(resetResidentPlanPortfolioMemory);

function input(state: GameState) {
  return buildAiDecisionInput(state, "corp", {
    difficulty: "hard",
    ownDeckSnapshot: {
      deckSnapshotId: prototypeCorpDeck.id,
      side: "corp",
      cards: prototypeCorpDeck.cards.map((card) => ({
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
    cardSemanticProfilesByDefinitionId:
      buildActionCardSemanticProfilesByDefinitionId(),
    visibleSourceDefinitionsByInstanceId: visibleSourceDefinitionsByInstanceId(
      i.playerView,
    ),
  });
}

describe("native prototype AI through current offers", () => {
  it.each([0, 1])(
    "uses Head Office Steps In through the ordinary economy owner at %s credits",
    (credits) => {
      const state = fixture(627, credits),
        i = input(state),
        action = operation(state, 627)!;
      const candidate = candidates(i).find(
        (entry) => entry.actionId === action.actionId,
      )!;
      expect(candidate.economyProjection).toMatchObject({
        source: "legal_action_payload",
        reliability: "guaranteed",
        grossLiquidCreditGain: 4,
        netLiquidCreditGain: 4,
      });
      const decision = chooseCorpAction(i);
      expect(decision.actionId).toBe(action.actionId);
      const plan = decision.decisionDebug?.planFirstDecision;
      expect(plan?.selectedPlan?.moduleId).toBe("corp.economy");
      expect(plan?.selectedStep).toBeDefined();
      expect(plan?.route).toMatchObject({
        actionId: action.actionId,
        stateVersion: state.stateVersion,
      });
      expect(decision.fallbackUsed).toBe(false);
      expect(decision.timeoutUsed).toBe(false);
      expect(apply(state, action, decision.selectedChoices).corp.credits).toBe(
        credits + 4,
      );
    },
  );
  it("does not invent a funding route for an unoffered copy at two credits", () => {
    const state = fixture(627, 2),
      i = input(state),
      source = state.corp.hq[0]!;
    expect(
      i.legalActions.some(
        (action) =>
          action.source === source && action.type === "play_operation",
      ),
    ).toBe(false);
    const decision = chooseCorpAction(i);
    expect(
      i.legalActions.some((action) => action.actionId === decision.actionId),
    ).toBe(true);
    expect(decision.fallbackUsed).toBe(false);
    expect(
      candidates(i).some(
        (candidate) =>
          candidate.sourceCardInstanceId === source &&
          candidate.economyProjection?.grossLiquidCreditGain === 4,
      ),
    ).toBe(false);
  });
  it("retains the unconditional draw, net HQ gain and actual credit/click cost in native semantics", () => {
    const state = fixture(628, 4),
      i = input(state),
      action = operation(state, 628)!;
    const candidate = candidates(i).find(
      (entry) => entry.actionId === action.actionId,
    )!;
    expect(candidate.economyProjection).toMatchObject({
      source: "legal_action_payload",
      cardsDrawn: baseDraw,
      netHandDelta: baseDraw - 1,
      netDrawPileDelta: -baseDraw,
      creditCost: playCost,
    });
    expect(candidate.costProfile).toMatchObject({
      creditCost: playCost,
      clickCost: 1,
    });
    expect(exactCurrentCorpDrawAdmissionProjection(i, candidate)).toMatchObject(
      {
        cardsDrawn: baseDraw,
        netDeckConsumption: baseDraw,
        netHandDelta: baseDraw - 1,
        clickCost: 1,
      },
    );
    expect(AI_HINTS_BY_CARD.get(628)?.effects).toContainEqual(
      expect.objectContaining({ kind: "draw", amount: baseDraw }),
    );
    const decision = chooseCorpAction(i);
    expect(decision.actionId).toBe(action.actionId);
    const plan = decision.decisionDebug?.planFirstDecision;
    expect(plan?.selectedPlan?.moduleId).toBe("corp.defend_servers");
    expect(plan?.selectedStep).toBeDefined();
    expect(decision.decisionDebug?.planFirstDecision?.route).toMatchObject({
      actionId: action.actionId,
      stateVersion: state.stateVersion,
    });
    const line = plan?.turnPlanning?.consideredLines?.find(
      (line) => line.firstActionId === action.actionId,
    );
    expect(line?.stopReason).toBe("observation_boundary");
    expect(line?.projectedEndState).toMatchObject({
      pendingBoundaryKind: "private_observation",
      handMinimum: baseDraw,
      handMaximum: baseDraw,
      creditMinimum: state.corp.credits - playCost,
      creditMaximum: state.corp.credits - playCost,
    });
    expect(decision.fallbackUsed).toBe(false);
    expect(apply(state, action, decision.selectedChoices).corp.hq).toHaveLength(
      baseDraw,
    );
  });
  it("refuses a voluntary draw that leaves no next mandatory draw", () => {
    const state = fixture(628, 4);
    const removed = state.corp.rd.splice(baseDraw);
    for (const id of removed) {
      state.cardInstances[id]!.zone = { side: "corp", zone: "archives" };
      state.corp.archives.push(id);
    }
    const i = input(state),
      action = operation(state, 628)!;
    const decision = chooseCorpAction(i);
    expect(decision.actionId).not.toBe(action.actionId);
    expect(
      i.legalActions.some((legal) => legal.actionId === decision.actionId),
    ).toBe(true);
    expect(decision.fallbackUsed).toBe(false);
  });
  it("carries only side-safe views through the DTO and never exposes the opposing hand", () => {
    const i = input(fixture(628, 4)),
      dto = buildAiDecisionInputDto(i);
    expect(dto.playerView.opponent).not.toHaveProperty("gripOrHq");
    expect(dto).not.toHaveProperty("cardInstances");
    expect(dto).not.toHaveProperty("fullGameState");
    expect(dto.legalActions).toEqual(i.legalActions);
  });
  it("quotes general income independently of an existing restricted reserve", () => {
    const state = fixture(627, 6);
    state.corpTemporaryInstallRezCredits = {
      sourceCardInstanceId: state.corp.hq[0]!,
      sourceDefinitionId: 627,
      remaining: 5,
      usableFor: "corp_install_or_rez",
      returnUnusedAtTurnEnd: true,
    };
    const i = input(state),
      action = operation(state, 627)!;
    const candidate = candidates(i).find(
      (entry) => entry.actionId === action.actionId,
    )!;
    expect(candidate.economyProjection).toMatchObject({
      grossLiquidCreditGain: 4,
      netLiquidCreditGain: 4,
      creditRestriction: "general",
      creditCost: 0,
    });
    expect(candidate.economyProjection?.restrictedCreditPayout).toBeUndefined();
    const after = apply(state, action);
    expect(
      after.corp.credits - after.corpTemporaryInstallRezCredits!.remaining,
    ).toBe(5);
    expect(after.corpTemporaryInstallRezCredits!.remaining).toBe(5);
  });
});
