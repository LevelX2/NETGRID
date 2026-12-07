import { describe, expect, it } from "vitest";
import { applyAction, createGameAfterSetup } from "@netgrid/engine";
import { DEMO_DECKS } from "@netgrid/shared";
import { RealEngineFixtureBuilder } from "../evaluation/real-engine-fixture-builder";
import { buildAiDecisionInput } from "../runtime/ai-decision-input";
import { chooseAiAction } from "../ai-runtime-public-entrypoints";
import { resetResidentPlanPortfolioMemory } from "../plans/resident-plan-portfolio-memory";
import { removeFromAllZones } from "../../../engine/src/game/state/zone-mutation";
import { beginCorpDevelopmentTurn } from "../../../engine/src/mechanics/corp-development";

describe("independent Corp operation ownership", () => {
  it("keeps Night Shift's income conversion executable when a full HQ rejects ordinary draw", () => {
    const corpDeck = { ...DEMO_DECKS.demo_corp_001, cards: [
      ...DEMO_DECKS.demo_corp_001.cards.filter(c => ![496, 507].includes(c.id)),
      { id: 496, quantity: 4 }, { id: 507, quantity: 1 },
    ] };
    const state = createGameAfterSetup({ seed: "night-shift-full-hq", corpDeck });
    RealEngineFixtureBuilder.forState(state).withCorpHqSize(0);
    for (const card of Object.values(state.cardInstances).filter(c => c.owner === "corp" && [496, 507].includes(c.definitionId))) {
      removeFromAllZones(state, card.instanceId);
      state.corp.hq.push(card.instanceId);
      card.zone = { side: "corp", zone: "hq" };
      card.faceup = false;
    }
    state.activeSide = "corp";
    state.phase = "corp_action_phase";
    state.timingPoint = "corp_action.main";
    state.corp.credits = 10;
    state.corp.clicks = 3;
    beginCorpDevelopmentTurn(state);
    resetResidentPlanPortfolioMemory();
    const input = buildAiDecisionInput(state, "corp", {
      ownDeckSnapshot: { deckSnapshotId: "night-shift-full-hq", side: "corp",
        cards: corpDeck.cards.map(c => ({ cardId: c.id, quantity: c.quantity })) },
    });
    expect(input.playerView.own.gripOrHq).toHaveLength(input.playerView.own.maxHandSize);
    const decision = chooseAiAction(input);
    const action = input.legalActions.find(a => a.actionId === decision.actionId)!;
    expect(action.type).toBe("play_operation");
    expect(state.cardInstances[action.source]!.definitionId).toBe(507);
    expect(decision.decisionDebug?.planFirstDecision?.selectedPlan?.moduleId).toBe("corp.economy");
    expect(decision.fallbackUsed || decision.timeoutUsed).toBe(false);
    const result = applyAction(state, { matchId: state.matchId, side: "corp",
      actionId: action.actionId, clientKnownStateVersion: state.stateVersion });
    if (!result.ok) throw Error(result.error.message);
    expect(result.state.corp.credits).toBe(12);
    expect(result.state.corp.hq).toHaveLength(state.corp.hq.length);
  });
});
