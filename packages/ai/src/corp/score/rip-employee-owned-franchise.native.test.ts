import {
  applyAction,
  getLegalActions,
  hashState,
  replayEvents,
} from "@netgrid/engine";
import { expect, it } from "vitest";
import {
  corpDeck,
  franchisePosition,
} from "../../../../../tests/cards/employee-owned-franchise/fixture";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import { buildAiDecisionInput } from "../../runtime/ai-decision-input";

it.each([true, false])(
  "uses the Hand owner and its actual draw horizon when R&D is empty=%s",
  (emptyRd) => {
    const f = franchisePosition({ emptyRd });
    const input = buildAiDecisionInput(f.offered, "corp", {
      difficulty: "hard",
      ownDeckSnapshot: {
        deckSnapshotId: "franchise-corp",
        side: "corp",
        cards: corpDeck.cards.map(({ id, quantity }) => ({
          cardId: id,
          quantity,
        })),
      },
    });
    const decision = chooseAiAction(input);
    if (!decision.actionId)
      throw Error("missing the native franchise choice offer");
    expect(decision).toMatchObject({ fallbackUsed: false, timeoutUsed: false });
    const trace = decision.decisionDebug?.planFirstDecision;
    expect(trace?.selectedPlan?.moduleId).toBe(
      "corp.hand_and_agenda_management",
    );
    expect(trace?.route).toMatchObject({
      actionId: decision.actionId,
      stateVersion: f.offered.stateVersion,
    });
    const choice = f.offered.pendingChoice!;
    const expectedOption = emptyRd ? "skip" : "draw";
    expect(choice).toMatchObject({
      side: "corp",
      sourceCardInstanceId: f.id,
      sourceCardDefinitionId: 1104,
    });
    expect(decision.selectedChoices).toMatchObject({
      choiceId: choice.choiceId,
      selectedOptionIds: [expectedOption],
    });
    const outcomes = new Map<
      string,
      ReturnType<typeof franchisePosition>["offered"]
    >();
    for (const optionId of ["draw", "skip"]) {
      const r = applyAction(f.offered, {
        matchId: f.offered.matchId,
        side: "corp",
        actionId: decision.actionId,
        clientKnownStateVersion: f.offered.stateVersion,
        idempotencyKey: `franchise-${optionId}`,
        // Apply the actual AI choice, not a reconstructed equivalent.
        selectedChoices: optionId === expectedOption
          ? decision.selectedChoices!
          : { choiceId: choice.choiceId, selectedOptionIds: [optionId] },
      });
      if (!r.ok) throw Error(r.error.message);
      let next = r.state;
      const mandatory = getLegalActions(next, "corp").find(
        (a) => a.type === "mandatory_draw",
      );
      if (mandatory) {
        const nextInput = buildAiDecisionInput(next, "corp", {
          difficulty: "hard",
          ownDeckSnapshot: {
            deckSnapshotId: "franchise-corp",
            side: "corp",
            cards: corpDeck.cards.map(({ id, quantity }) => ({
              cardId: id,
              quantity,
            })),
          },
        });
        const follow = chooseAiAction(nextInput);
        if (!follow.actionId)
          throw Error("missing the native mandatory draw offer");
        expect(follow).toMatchObject({
          actionId: mandatory.actionId,
          fallbackUsed: false,
          timeoutUsed: false,
        });
        const completed = applyAction(next, {
          matchId: next.matchId,
          side: "corp",
          actionId: follow.actionId,
          clientKnownStateVersion: next.stateVersion,
          idempotencyKey: "franchise-followup-draw",
        });
        if (!completed.ok) throw Error(completed.error.message);
        next = completed.state;
      }
      expect(
        replayEvents(f.offered, next.eventLog.slice(f.offered.eventLog.length))
          .actualFinalStateHash,
      ).toBe(hashState(next));
      outcomes.set(optionId, next);
    }
    const normal = outcomes.get("draw")!;
    const skipped = outcomes.get("skip")!;
    expect(skipped.corp.rd).toEqual(f.offered.corp.rd);
    expect(skipped.corp.hq).toEqual(f.offered.corp.hq);
    expect(skipped.phase).toBe("corp_action_phase");
    expect(skipped.cardInstances[f.id]!.counters!.franchise).toBe(5);
    expect(skipped.winner).toBeNull();
    expect(normal.cardInstances[f.id]!.counters!.franchise).toBe(6);
    if (emptyRd) {
      expect(normal).toMatchObject({ winner: "runner", gameEndReason: "corp_deck_empty" });
    } else {
      expect(normal.winner).toBeNull();
      expect(normal.corp.rd).toHaveLength(f.offered.corp.rd.length - 1);
      expect(normal.corp.hq).toContain(f.offered.corp.rd[0]);
      expect(normal.corp.rd).not.toContain(f.offered.corp.rd[0]);
      expect(normal.phase).toBe("corp_action_phase");
    }
  },
);
