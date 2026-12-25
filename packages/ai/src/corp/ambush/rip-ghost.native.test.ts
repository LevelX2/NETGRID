import { applyAction, hashState, replayEvents } from "@netgrid/engine";
import { expect, it } from "vitest";
import {
  ghostCorpDeck,
  ghostSetup,
  reachGhost,
} from "../../../../../tests/cards/ghost/fixture";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import { buildAiDecisionInput } from "../../runtime/ai-decision-input";
import { projectKnownCorpCardAccessEffect } from "../../runtime/known-corp-card-access-effect-projection";

it.each([false, true])(
  "uses only the marked programs when Ghost has multiple candidates: %s",
  (multiple) => {
    const f = ghostSetup({
      marks: multiple ? [2, 1, 0] : [0, 0, 1],
      caseId: `ai-${multiple}`,
    });
    const state = reachGhost(f.before);
    const input = buildAiDecisionInput(state, "corp", {
      difficulty: "hard",
      ownDeckSnapshot: {
        deckSnapshotId: "rip-ghost-corp",
        side: "corp",
        cards: ghostCorpDeck,
      },
    });
    const sourceCard = input.playerView.servers.find((s) => s.id === "r1")!
      .root[0]!;
    const projection = projectKnownCorpCardAccessEffect({
      input,
      sourceCard,
      sourceDefinitionId: 1171,
    });
    const targets = multiple ? [f.primary, f.secondary] : [f.utility];
    expect(projection).toMatchObject({
      status: "complete",
      installedProgramTrash: 1,
      relevantVisibleTargetCount: targets.length,
    });
    expect([...projection.counterQualifiedProgramTargetIds!].sort()).toEqual(
      [...targets].sort(),
    );
    const decision = chooseAiAction(input);
    expect(decision).toMatchObject({ fallbackUsed: false, timeoutUsed: false });
    const trace = decision.decisionDebug?.planFirstDecision;
    expect(trace?.selectedPlan?.moduleId).toBe("corp.ambush_and_bluff");
    expect(trace?.route).toMatchObject({
      actionId: decision.actionId,
      stateVersion: state.stateVersion,
    });
    const choice = state.pendingChoice!;
    const action = input.legalActions.find(
      (a) => a.actionId === decision.actionId,
    );
    expect(action?.type).toBe("resolve_choice");
    const target = multiple ? f.primary : f.utility;
    const selectedOption = choice.options.find((o) => o.value === target)!;
    expect(decision.selectedChoices).toMatchObject({
      choiceId: choice.choiceId,
      selectedOptionIds: [selectedOption.id],
    });
    const transition = (selectedOptionIds: string[]) => {
      const result = applyAction(state, {
        matchId: state.matchId,
        side: "corp",
        actionId: action!.actionId,
        clientKnownStateVersion: state.stateVersion,
        idempotencyKey: "rip-ghost-ai-choice",
        selectedChoices: { choiceId: choice.choiceId, selectedOptionIds },
      });
      if (!result.ok) throw Error(result.error.message);
      return result.state;
    };
    const selectedOptionIds = decision.selectedChoices?.selectedOptionIds;
    if (
      !Array.isArray(selectedOptionIds) ||
      !selectedOptionIds.every((id): id is string => typeof id === "string")
    )
      throw Error("missing the native selected target IDs");
    const applied = transition(selectedOptionIds);
    expect(applied.runner.heap.filter((id) => !state.runner.heap.includes(id))).toEqual([target]);
    expect(applied.corp.credits).toBe(state.corp.credits);
    expect(applied.run?.accessedCardId).toBe(f.source);
    expect([...applied.runner.rig.programs].sort()).toEqual(
      state.runner.rig.programs.filter((id) => id !== target).sort(),
    );
    if (multiple) {
      const alternativeOption = choice.options.find((o) => o.value === f.secondary)!;
      const alternative = transition([alternativeOption.id]);
      expect(alternative.runner.heap.filter((id) => !state.runner.heap.includes(id))).toEqual([f.secondary]);
      expect(alternative.runner.rig.programs).toContain(f.primary);
      expect(applied.runner.rig.programs).toContain(f.secondary);
      expect(alternative.runner.credits).toBe(applied.runner.credits);
    }
    expect(
      replayEvents(f.before, applied.eventLog.slice(f.before.eventLog.length))
        .actualFinalStateHash,
    ).toBe(hashState(applied));
  },
);
