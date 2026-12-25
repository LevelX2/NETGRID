import { applyAction, hashState, replayEvents } from "@netgrid/engine";
import { expect, it } from "vitest";
import {
  apply,
  cardCounterAmount,
} from "../../../../engine/src/test-fixtures/mechanic-smoke-fixtures";
import {
  vortexCorpDeck,
  vortexEncounter,
} from "../../../../../tests/cards/possibility-vortex/fixture";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import { buildAiDecisionInput } from "../../runtime/ai-decision-input";

it.each([false, true])(
  "spreads RIP pressure to the other same-title breaker (Dreff %s)",
  (temporary) => {
    const f = vortexEncounter({ temporary, amount: 1 });
    const state = apply(
      f.encounter,
      "runner",
      (a) => a.type === "continue_run",
    );
    const input = buildAiDecisionInput(state, "corp", {
      difficulty: "hard",
      ownDeckSnapshot: {
        deckSnapshotId: "possibility-vortex-counter",
        side: "corp",
        cards: vortexCorpDeck,
      },
    });
    const decision = chooseAiAction(input);
    expect(decision).toMatchObject({ fallbackUsed: false, timeoutUsed: false });
    expect(
      decision.decisionDebug?.planFirstDecision?.selectedPlan?.moduleId,
    ).toBe("corp.defend_servers");
    const choice = state.pendingChoice!;
    const publicOptionFor = (physicalId: string) => {
      expect(choice.options.some((option) => option.value === physicalId)).toBe(true);
      const ref = state.cardInstances[physicalId]!.publicInstallation;
      expect(ref).toBeDefined();
      expect(ref).not.toBe(physicalId);
      const optionId = `card_${ref}`;
      expect(input.playerView.pendingChoice?.options.find((o) => o.id === optionId))
        .toMatchObject({ value: ref });
      return optionId;
    };
    const targetOption = publicOptionFor(f.breaker);
    const alternativeOption = publicOptionFor(f.secondBreaker);
    expect(targetOption).not.toBe(alternativeOption);
    expect(decision.selectedChoices).toMatchObject({
      choiceId: choice.choiceId,
      selectedOptionIds: [targetOption],
    });
    const id = decision.actionId!;
    const actual = (option: string) => {
      const resolved = applyAction(state, {
        matchId: state.matchId,
        side: "corp",
        actionId: id,
        clientKnownStateVersion: state.stateVersion,
        idempotencyKey: "vortex-ai-" + option,
        selectedChoices: {
          choiceId: choice.choiceId,
          selectedOptionIds: [option],
        },
      });
      if (!resolved.ok) throw Error(resolved.error.message);
      return apply(resolved.state, "runner", (a) => a.type === "continue_run");
    };
    const chosen = actual(targetOption);
    const other = actual(alternativeOption);
    expect(cardCounterAmount(chosen, f.breaker, "rip")).toBe(1);
    expect(cardCounterAmount(chosen, f.secondBreaker, "rip")).toBe(1);
    expect(cardCounterAmount(other, f.breaker, "rip")).toBe(0);
    expect(cardCounterAmount(other, f.secondBreaker, "rip")).toBe(2);
    for (const result of [chosen, other]) {
      expect(result.run).toBeUndefined();
      expect(
        replayEvents(f.before, result.eventLog.slice(f.before.eventLog.length))
          .actualFinalStateHash,
      ).toBe(hashState(result));
    }
  },
);
