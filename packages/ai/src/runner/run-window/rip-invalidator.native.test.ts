import { applyAction, hashState, replayEvents } from "@netgrid/engine";
import { expect, it } from "vitest";
import type { GameState, LegalAction } from "@netgrid/shared";
import { runnerDeck } from "../../../../../tests/cards/brazen-ai/fixture";
import {
  invalidator,
  invalidatorFixture,
  openInvalidatorAccess,
} from "../../../../../tests/cards/invalidator/fixture";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import { buildAiDecisionInput } from "../../runtime/ai-decision-input";

it.each([7, 8])(
  "prefers the actual zero-cost trash only below the exact five-credit steal at initial %i",
  (credits) => {
    const f = invalidatorFixture({ credits });
    f.state.agendaPointsToWin = 2;
    const access = openInvalidatorAccess(f);
    const input = buildAiDecisionInput(access, "runner", {
      difficulty: "hard",
      ownDeckSnapshot: {
        side: "runner",
        deckSnapshotId: "invalidator-ai-runner",
        cards: [...runnerDeck.cards, { id: invalidator, quantity: 1 }].map(
          ({ id, quantity }) => ({
            cardId: id,
            quantity,
          }),
        ),
      },
    });
    const decision = chooseAiAction(input);
    expect(decision).toMatchObject({ fallbackUsed: false, timeoutUsed: false });
    const selected = input.legalActions.find(
      (action) => action.actionId === decision.actionId,
    )!;
    function play(action: LegalAction, branch: string): GameState {
      const next = applyAction(access, {
        matchId: access.matchId,
        side: "runner",
        actionId: action.actionId,
        clientKnownStateVersion: access.stateVersion,
        idempotencyKey: `invalidator-${branch}:${access.stateVersion}`,
      });
      if (!next.ok) throw Error(next.error.message);
      expect(
        replayEvents(
          f.state,
          next.state.eventLog.slice(f.state.eventLog.length),
        ).actualFinalStateHash,
      ).toBe(hashState(next.state));
      return next.state;
    }
    const other = decision.decisionDebug?.actionAlternatives?.find(
      (entry) => !entry.selected && !entry.excluded,
    );
    const alternative = input.legalActions.find(
      (a) => a.actionId === other?.actionId,
    )!;
    expect(alternative?.type).toBe("decline_trash");
    const declined = play(alternative, "alternative");
    expect(
      declined.corp.servers.find((s) => s.id === f.serverId)?.root,
    ).toContain(f.agenda);
    expect(declined.runner.credits).toBe(credits + 2);
    expect(declined.winner).toBeNull();
    if (credits === 7) {
      expect(selected).toMatchObject({
        type: "trash_accessed_card",
        payload: { agendaTrashProgramDefinitionId: invalidator },
      });
      const trashed = play(selected, "chosen-trash");
      expect(trashed.corp.archives).toContain(f.agenda);
      expect(trashed.runner.credits).toBe(declined.runner.credits);
      expect(trashed.runner.scoreArea).not.toContain(f.agenda);
    } else {
      expect(selected.type).toBe("steal_agenda");
      const stolen = play(selected, "chosen-steal");
      expect(stolen.winner).toBe("runner");
      expect(stolen.runner.credits).toBe(0);
    }
  },
);
