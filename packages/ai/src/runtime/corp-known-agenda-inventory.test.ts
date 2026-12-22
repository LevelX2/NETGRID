import type { CardDefinitionId, VisibleCard } from "@netgrid/shared";
import { describe, expect, it } from "vitest";

import type { AiDecisionInputWithDeckCapabilities } from "./ai-decision-input";
import { corpKnownAgendaInventory } from "./corp-known-agenda-inventory";

describe("corpKnownAgendaInventory", () => {
  it("derives zero stealable points from own deck and public score areas", () => {
    const input = corpInput();

    expect(corpKnownAgendaInventory(input)).toMatchObject({
      totalAgendaPoints: 9,
      corpScoredAgendaPoints: 3,
      runnerScoredAgendaPoints: 6,
      remainingStealableAgendaPoints: 0,
    });
  });

  it("reopens matchpoint defense when a Corp-scored agenda returns to HQ", () => {
    const input = corpInput();
    const returnedAgenda = input.playerView.own.scoreArea.pop();
    if (!returnedAgenda) throw new Error("Missing agenda counterprobe");
    input.playerView.own.gripOrHq.push(returnedAgenda);

    expect(corpKnownAgendaInventory(input)).toMatchObject({
      corpScoredAgendaPoints: 0,
      runnerScoredAgendaPoints: 6,
      remainingStealableAgendaPoints: 3,
    });
  });
});

function corpInput(): AiDecisionInputWithDeckCapabilities {
  return {
    side: "corp",
    difficulty: "hard",
    profileId: "agenda-inventory-test",
    variationKey: "agenda-inventory-test",
    decisionId: "agenda-inventory-test",
    actionNumber: 1,
    legalActions: [],
    eventTail: [],
    ownDeckSnapshot: {
      deckSnapshotId: "agenda-inventory-test",
      side: "corp",
      cards: [
        { cardId: 408, quantity: 3 },
        { cardId: 464, quantity: 36 },
      ],
    },
    playerView: {
      rulesFormatId: "unlimited",
      rulesFormatRevision: "classic-2026-12-06",
      side: "corp",
      stateVersion: 1,
      timingPoint: "corp_action.main",
      activeSide: "corp",
      phase: "corp_action_phase",
      own: {
        identity: card("corp-identity", 3, "identity"),
        credits: 5,
        clicks: 3,
        agendaPoints: 3,
        gripOrHq: [],
        stackOrRdCount: 20,
        heapOrArchives: [],
        scoreArea: [agenda("corp-scored")],
        maxHandSize: 5,
        tags: 0,
      },
      opponent: {
        identity: card("runner-identity", 587, "identity"),
        credits: 5,
        clicks: 3,
        agendaPoints: 6,
        tags: 0,
        handCount: 5,
        maxHandSize: 5,
        deckCount: 20,
        discardCount: 0,
        scoreArea: [agenda("runner-scored-1"), agenda("runner-scored-2")],
      },
      servers: [],
      publicEvents: [],
      legalActions: [],
      winner: null,
      agendaPointsToWin: 7,
    },
  };
}

function agenda(instanceId: string): VisibleCard {
  return card(instanceId, 408, "agenda", 3);
}

function card(
  instanceId: string,
  definitionId: CardDefinitionId,
  type: NonNullable<VisibleCard["type"]>,
  agendaPoints?: number,
): VisibleCard {
  return {
    instanceId,
    definitionId,
    title: instanceId,
    type,
    known: true,
    owner: "corp",
    controller: "corp",
    ...(agendaPoints !== undefined ? { agendaPoints } : {}),
  };
}
