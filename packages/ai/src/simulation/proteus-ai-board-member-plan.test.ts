import {
  createGameAfterSetup,
  applyAction,
  getLegalActions,
} from "@netgrid/engine";
import type { DeckDefinition, GameState } from "@netgrid/shared";
import { boardMemberStart } from "../../../engine/src/test-fixtures/turn-start-continuations";
import { describe, expect, it } from "vitest";

import proteusDecksJson from "../../../../data/decks/proteus-playtest-decks-2026-05-25.json";
import type { AiDeckStrategyDeckSnapshot } from "../deck-strategy-snapshot";
import { chooseAiAction } from "../index";
import { resetResidentPlanPortfolioMemory } from "../plans/resident-plan-portfolio-memory";
import { buildAiDecisionInput } from "../runtime/ai-decision-input";

const AI_BOARD_MEMBER = 59;

describe("Proteus AI Board Member offer plan", () => {
  it("resolves both actual turn-start decisions before mandatory draw with the existing plan", () => {
    const { sources, start, corpDeck } = boardMemberStart(
      2,
      "board-sequence-5",
    );
    let state = start;
    resetResidentPlanPortfolioMemory();
    for (const source of sources) {
      const input = buildAiDecisionInput(state, "corp", {
        ownDeckSnapshot: deckSnapshot(corpDeck),
        decisionId: `${state.matchId}:board-native:${state.stateVersion}`,
        profileId: "proteus-ai-board-member-plan",
      });
      expect(input.legalActions.map((a) => a.source)).toEqual([source, source]);
      expect(input.legalActions.some((a) => a.type === "mandatory_draw")).toBe(
        false,
      );
      const decision = chooseAiAction(input);
      const offered = input.legalActions.find(
        (a) => a.actionId === decision.actionId,
      );
      expect(offered?.payload?.actionEconomyAbility).toMatch(
        /^(accept|decline)_extra_action_offer$/,
      );
      expect(decision.fallbackUsed).toBe(false);
      if (!offered) throw Error("AI decision is not a current offer");
      const response = applyAction(state, {
        matchId: state.matchId,
        side: "corp",
        actionId: offered.actionId,
        clientKnownStateVersion: state.stateVersion,
      });
      expect(response.ok).toBe(true);
      state = response.state;
      expect(state.corp.hq).toEqual(start.corp.hq);
    }
    expect(state.actionEconomy?.pendingOffer).toBeUndefined();
    expect(
      getLegalActions(state, "corp").some((a) => a.type === "mandatory_draw"),
    ).toBe(true);
  });
  it("accepts guaranteed Basic Credit capacity through corp.economy", () => {
    const { input } = offerInput("gain_credit");
    input.legalActions.forEach((action, index) => {
      action.actionId = String(index + 1);
    });
    const decision = chooseAiAction(input);

    expect(decision).toMatchObject({
      reasonCode: "plan_first.corp.economy",
      fallbackUsed: false,
      decisionDebug: { planKind: "corp.economy" },
    });
    expect(
      input.legalActions.find((action) => action.actionId === decision.actionId)
        ?.payload?.actionEconomyAbility,
    ).toBe("accept_extra_action_offer");
  });

  it("declines draw-only capacity when the draw has no admitted safe route", () => {
    const { state, input } = offerInput("draw_card");
    state.corp.rd = state.corp.rd.slice(0, 2);
    state.corp.hq = state.corp.hq.slice(0, state.corp.maxHandSize);
    const constrainedInput = buildAiDecisionInput(state, "corp", {
      ownDeckSnapshot: deckSnapshot(
        deck("proteus_corp_region_fast_score_2026_05_25"),
      ),
      decisionId: `${state.matchId}:decline-draw-offer`,
      profileId: "proteus-ai-board-member-plan",
    });
    resetResidentPlanPortfolioMemory();
    const decision = chooseAiAction(constrainedInput);

    expect(input.legalActions).toHaveLength(2);
    expect(decision).toMatchObject({
      reasonCode: "plan_first.corp.economy",
      fallbackUsed: false,
      decisionDebug: { planKind: "corp.economy" },
    });
    expect(
      constrainedInput.legalActions.find(
        (action) => action.actionId === decision.actionId,
      )?.payload?.actionEconomyAbility,
    ).toBe("decline_extra_action_offer");
  });
});

function offerInput(restriction: "gain_credit" | "draw_card") {
  const corpDeck = deck("proteus_corp_region_fast_score_2026_05_25");
  const state = createGameAfterSetup({
    matchId: `proteus-ai-board-member-${restriction}`,
    seed: `proteus-ai-board-member-${restriction}`,
    agendaPointsToWin: 7,
    runnerDeck: deck("proteus_runner_hq_virus_derez_2026_05_25"),
    corpDeck,
  });
  const source = corpCard(state, AI_BOARD_MEMBER);
  state.activeSide = "corp";
  state.phase = "corp_draw_phase";
  state.timingPoint = "corp_draw.mandatory_draw";
  state.corp.clicks = 3;
  state.actionEconomy = {
    pendingOffer: {
      side: "corp",
      sourceCardInstanceId: source.instanceId,
      sourceDefinitionId: source.definitionId,
      restriction,
      optional: true,
      createdAtStateVersion: state.stateVersion,
    },
  };
  resetResidentPlanPortfolioMemory();
  return {
    state,
    input: buildAiDecisionInput(state, "corp", {
      ownDeckSnapshot: deckSnapshot(corpDeck),
      decisionId: `${state.matchId}:resolve-offer`,
      profileId: "proteus-ai-board-member-plan",
    }),
  };
}

function corpCard(state: GameState, definitionId: number) {
  const card = Object.values(state.cardInstances).find(
    (candidate) =>
      candidate.owner === "corp" && candidate.definitionId === definitionId,
  );
  if (!card) throw new Error(`Missing Corp card ${definitionId}`);
  return card;
}

function deckSnapshot(
  deckDefinition: DeckDefinition,
): AiDeckStrategyDeckSnapshot {
  return {
    deckSnapshotId: `${deckDefinition.id}-board-member-offer`,
    sourceDeckId: deckDefinition.id,
    side: deckDefinition.side,
    cards: deckDefinition.cards.map((card) => ({
      cardId: card.id,
      quantity: card.quantity,
    })),
  };
}

function deck(deckId: string): DeckDefinition {
  const result = (proteusDecksJson as { decks: DeckDefinition[] }).decks.find(
    (candidate) => candidate.id === deckId,
  );
  if (!result) throw new Error(`Missing Proteus pilot deck ${deckId}`);
  return structuredClone(result);
}
