import { afterEach, expect, it } from "vitest";
import { createGame, applyAction, getLegalActions } from "@netgrid/engine";
import { CARD_DEFINITIONS } from "../../../../engine/src/card-definitions";
import { cardImplementationForDefinitionId } from "../../../../engine/src/card-implementations/registry";
import type { GameState } from "@netgrid/shared";
import { buildAiDecisionInput } from "../../runtime/ai-decision-input";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import {
  residentPlanPortfolioSnapshot,
  resetResidentPlanPortfolioMemory,
} from "../../plans/resident-plan-portfolio-memory";
import { selectedCorpUniqueCleanup } from "./unique-cleanup";

afterEach(resetResidentPlanPortfolioMemory);
it.each([true, false])(
  "keeps the rezzed Unique copy through the current Hand executor (old rezzed: %s)",
  (oldRezzed) => {
    const definition = CARD_DEFINITIONS.find(
      (card) =>
        card.side === "corp" &&
        card.type === "asset" &&
        cardImplementationForDefinitionId(card.id)?.unique?.controller ===
          "corp",
    )!;
    expect(definition).toBeDefined();
    const corpDeck = {
      id: "unique-corp-ai",
      name: "Unique Corp",
      side: "corp" as const,
      identity: 3,
      cards: [{ id: definition.id, quantity: 2 }],
    };
    let state: GameState = createGame({
      corpDeck,
      setupMode: "completed",
      seed: "corp-unique",
    });
    state.activeSide = "corp";
    state.phase = "corp_action_phase";
    state.timingPoint = "corp_action.main";
    state.corp.credits = 100;
    const ids = state.corp.hq.slice();
    for (const id of ids) {
      const action = getLegalActions(state, "corp").find(
        (action) =>
          action.type === "install_card" &&
          action.payload?.cardId === id &&
          action.payload.serverId === "new_remote",
      )!;
      expect(action).toBeDefined();
      const result = applyAction(state, {
        matchId: state.matchId,
        side: "corp",
        actionId: action.actionId,
        clientKnownStateVersion: state.stateVersion,
      });
      if (!result.ok) throw Error(result.error.message);
      state = result.state;
    }
    const keepId = ids[oldRezzed ? 0 : 1]!;
    state.cardInstances[keepId]!.rezzed = true;
    state.cardInstances[keepId]!.faceup = true;
    const input = buildAiDecisionInput(state, "corp", {
      difficulty: "hard",
      ownDeckSnapshot: {
        deckSnapshotId: corpDeck.id,
        side: "corp",
        cards: corpDeck.cards.map((entry) => ({
          cardId: entry.id,
          quantity: entry.quantity,
        })),
      },
    });
    const decision = chooseAiAction(input);
    if (!decision.actionId) throw Error(JSON.stringify(decision));
    const keepOption = state.pendingChoice!.options.find((o) => o.value === keepId)!;
    expect(decision.selectedChoices).toMatchObject({
      choiceId: state.pendingChoice!.choiceId,
      selectedOptionIds: [keepOption.id],
    });
    const portfolio = residentPlanPortfolioSnapshot(input)!;
    expect(
      portfolio.instances.find(
        (entry) => entry.instanceId === portfolio.executorInstanceId,
      )?.moduleId,
    ).toBe("corp.hand_and_agenda_management");
    const action = getLegalActions(state, "corp").find(
      (entry) => entry.actionId === decision.actionId,
    )!;
    expect(() =>
      selectedCorpUniqueCleanup(
        input,
        { ...action, actionId: "stale" },
        portfolio,
      ),
    ).toThrow();
    const result = applyAction(state, {
      matchId: state.matchId,
      side: "corp",
      actionId: decision.actionId,
      clientKnownStateVersion: state.stateVersion,
      selectedChoices: decision.selectedChoices!,
    });
    if (!result.ok) throw Error(result.error.message);
    expect(result.state.corp.servers.flatMap((server) => server.root)).toEqual([
      keepId,
    ]);
    expect(result.state.cardInstances[keepId]!.rezzed).toBe(true);
    expect(result.state.corp.archives).toContain(ids.find((id) => id !== keepId)!);
  },
);
