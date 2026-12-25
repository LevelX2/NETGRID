import { applyAction, hashState, replayEvents } from "@netgrid/engine";
import { expect, it } from "vitest";
import { apply } from "../../../../engine/src/test-fixtures/mechanic-smoke-fixtures";
import {
  firestormCorpDeck,
  firestormEncounter,
} from "../../../../../tests/cards/virtual-firestorm/fixture";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import { buildAiDecisionInput } from "../../runtime/ai-decision-input";

it.each([false, true])(
  "binds two public targets and gives priority to the installed breakers (Dreff %s)",
  (temporary) => {
    const f = firestormEncounter({ temporary, amount: 2 });
    const state = apply(
      f.encounter,
      "runner",
      (a) => a.type === "continue_run",
    );
    const input = buildAiDecisionInput(state, "corp", {
      difficulty: "hard",
      ownDeckSnapshot: {
        deckSnapshotId: "virtual-firestorm-targets",
        side: "corp",
        cards: firestormCorpDeck,
      },
    });
    const decision = chooseAiAction(input);
    expect(decision).toMatchObject({ fallbackUsed: false, timeoutUsed: false });
    expect(
      decision.decisionDebug?.planFirstDecision?.selectedPlan?.moduleId,
    ).toBe("corp.defend_servers");
    const choice = state.pendingChoice!;
    const selected = decision.selectedChoices?.selectedOptionIds;
    if (
      !Array.isArray(selected) ||
      !selected.every((id): id is string => typeof id === "string")
    )
      throw Error("missing the exact native grouped selection");
    expect([...selected].sort()).toEqual(
      [f.breaker, f.secondBreaker].map((id) => "card_" + id).sort(),
    );
    const otherOption = choice.options.find(
      (o) => o.value !== f.breaker && o.value !== f.secondBreaker,
    )!;
    const resolve = (optionIds: string[]) => {
      const result = applyAction(state, {
        matchId: state.matchId,
        side: "corp",
        actionId: decision.actionId!,
        clientKnownStateVersion: state.stateVersion,
        idempotencyKey: "firestorm-ai-" + optionIds.join("."),
        selectedChoices: {
          choiceId: choice.choiceId,
          selectedOptionIds: optionIds,
        },
      });
      if (!result.ok) throw Error(result.error.message);
      return apply(result.state, "runner", (a) => a.type === "continue_run");
    };
    const actual = resolve(selected);
    const alternative = resolve([selected[0]!, otherOption.id]);
    expect(actual.runner.rig.programs).toEqual([otherOption.value]);
    for (const id of [f.breaker, f.secondBreaker])
      expect(actual.runner.heap).toContain(id);
    const first = choice.options.find((o) => o.id === selected[0])!.value;
    const retained = [f.breaker, f.secondBreaker].find((id) => id !== first)!;
    expect(alternative.runner.rig.programs).toEqual([retained]);
    expect(alternative.runner.heap).toContain(first);
    expect(alternative.runner.heap).toContain(otherOption.value);
    for (const result of [actual, alternative]) {
      expect(result.run).toBeUndefined();
      const replay = replayEvents(
        f.before,
        result.eventLog.slice(f.before.eventLog.length),
      );
      expect(replay.ok).toBe(true);
      expect(replay.actualFinalStateHash).toBe(hashState(result));
    }
  },
);
