import {
  applyAction,
  getLegalActions,
  hashState,
  replayEvents,
} from "@netgrid/engine";
import type { GameState, Side } from "@netgrid/shared";
import { expect, it } from "vitest";
import {
  corpDeck,
  runnerDeck,
  waxEncounter,
} from "../../../../../tests/cards/house-of-wax/fixture";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import { buildAiDecisionInput } from "../../runtime/ai-decision-input";
it.each([2, 8])(
  "copies visible strength only when it denies the affordable break, Runner credits %i",
  (credits) => {
    const f = waxEncounter({
      runnerCredits: credits,
      caseId: `native-${credits}`,
    });
    const decide = (s: GameState, side: Side, branch = "original") => {
      const input = buildAiDecisionInput(s, side, {
        difficulty: "hard",
        profileId: `wax-${side}-${branch}`,
        ownDeckSnapshot: {
          deckSnapshotId: `wax-${side}`,
          side,
          cards: side === "corp" ? corpDeck : runnerDeck,
        },
      });
      const d = chooseAiAction(input);
      expect(d).toMatchObject({ fallbackUsed: false, timeoutUsed: false });
      if (!d.actionId) throw Error("missing exact native encounter action");
      return { input, d, actionId: d.actionId };
    };
    const execute = (
      s: GameState,
      side: Side,
      actionId: string,
      selectedChoices?: NonNullable<
        ReturnType<typeof decide>["d"]["selectedChoices"]
      >,
    ) => {
      const result = applyAction(s, {
        matchId: s.matchId,
        side,
        actionId,
        clientKnownStateVersion: s.stateVersion,
        idempotencyKey: `${actionId}-${JSON.stringify(selectedChoices ?? null)}`,
        ...(selectedChoices ? { selectedChoices } : {}),
      });
      if (!result.ok) throw Error(result.error.message);
      return result.state;
    };
    let encounter = f.encounter;
    if (credits === 2) {
      const first = decide(f.approach, "corp");
      expect(
        first.input.legalActions.find((a) => a.actionId === first.actionId),
      ).toMatchObject({
        type: "rez_ice",
        source: f.ice,
      });
      encounter = execute(
        f.approach,
        "corp",
        first.actionId,
        first.d.selectedChoices,
      );
      expect(encounter.pendingChoice?.source).toBe(
        "ice_encounter.copy_rezzed_strength",
      );
    }
    const choice = encounter.pendingChoice!;
    const corp = decide(encounter, "corp");
    const q =
      corp.input.playerView.run?.encounteredIce?.currentEncounterDefenseQuotes?.find(
        (q) =>
          "choiceOptionId" in q &&
          q.choiceOptionId === `copy_ice_${f.copyTarget}`,
      );
    expect(q).toMatchObject({
      creditCost: 2,
      complete: true,
      corpCreditsAfter: 0,
    });
    const selected = credits === 2 ? `copy_ice_${f.copyTarget}` : "decline";
    expect(corp.d.selectedChoices?.selectedOptionIds).toEqual([selected]);
    expect(
      corp.d.decisionDebug?.planFirstDecision?.selectedPlan?.moduleId,
    ).toBe("corp.defend_servers");
    const explore = (id: string) => {
      let current = execute(encounter, "corp", corp.actionId, {
        choiceId: choice.choiceId,
        selectedOptionIds: [id],
      });
      expect(current.corp.credits).toBe(id === "decline" ? 2 : 0);
      for (let count = 0; count < 12 && current.run; count++) {
        const side = current.activeSide;
        expect(getLegalActions(current, side).length).toBeGreaterThan(0);
        const next = decide(current, side, id);
        current = execute(current, side, next.actionId, next.d.selectedChoices);
      }
      expect(current.run).toBeUndefined();
      expect(
        replayEvents(
          encounter,
          current.eventLog.slice(encounter.eventLog.length),
        ).actualFinalStateHash,
      ).toBe(hashState(current));
      return current;
    };
    const used = explore(selected);
    const alternative = explore(
      credits === 2 ? "decline" : `copy_ice_${f.copyTarget}`,
    );
    if (credits === 2) {
      expect(used.winner).toBeNull();
      expect(alternative.winner).toBe("runner");
    } else {
      // Both legal branches expose the agenda to an adequately funded Runner.
      // Declining saves the Corp credits without conceding additional access.
      expect(used.winner).toBe("runner");
      expect(alternative.winner).toBe("runner");
    }
  },
);
