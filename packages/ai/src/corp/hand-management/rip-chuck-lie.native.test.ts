import { applyAction, getPlayerView, getLegalActions } from "@netgrid/engine";
import { expect, it } from "vitest";
import { buildAiDecisionInput } from "../../runtime/ai-decision-input";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import {
  apply,
  applyChoices,
} from "../../../../engine/src/test-fixtures/mechanic-smoke-fixtures";
import {
  chuckCorpDeck,
  chuckFixture,
  chuckRunnerDeck,
} from "../../../../../tests/cards/chuck-lie/fixture";
it("keeps an agenda private and runs both the chosen disclosure and an agenda-revealing alternative", () => {
  const f = chuckFixture();
  f.state.corp.clicks = 0;
  const next = apply(f.state, "corp", (a) => a.type === "end_turn");
  const input = buildAiDecisionInput(next, "corp", {
    difficulty: "hard",
    ownDeckSnapshot: {
      deckSnapshotId: "chuck-native",
      side: "corp",
      cards: chuckCorpDeck,
    },
  });
  const d = chooseAiAction(input);
  expect(d).toMatchObject({ fallbackUsed: false, timeoutUsed: false });
  const selections = d.selectedChoices?.selectedOptionIds;
  if (
    !Array.isArray(selections) ||
    !selections.every((id): id is string => typeof id === "string")
  )
    throw Error("Chuck AI selection missing");
  expect(selections).toHaveLength(2);
  const hiddenOption = next.pendingChoice!.options.find(
    (o) => o.value === f.hiddenAgenda,
  )!;
  expect(selections).not.toContain(hiddenOption.id);
  expect(d.selectedChoices?.choiceId).toBe(next.pendingChoice!.choiceId);
  expect(getLegalActions(next, "corp").find((a) => a.actionId === d.actionId)?.type)
    .toBe("resolve_choice");
  const result = applyAction(next, {
    matchId: next.matchId,
    side: "corp",
    actionId: d.actionId!,
    clientKnownStateVersion: next.stateVersion,
    selectedChoices: d.selectedChoices!,
  });
  if (!result.ok) throw Error(result.error.message);
  const selected = result.state;
  const alt = applyChoices(next, "corp", [
    hiddenOption.id,
    selections[0]!,
  ]);
  const agenda = next.cardInstances[f.hiddenAgenda]!.definitionId;
  const shown = (state: typeof selected) => getPlayerView(state, "runner").pendingChoice!.options.map(o => o.card?.definitionId);
  expect(shown(selected)).not.toContain(agenda);
  expect(shown(alt)).toContain(agenda);
  expect(JSON.stringify(getPlayerView(alt, "runner"))).not.toContain(f.hiddenAgenda);
  const runner = chooseAiAction(
    buildAiDecisionInput(selected, "runner", {
      difficulty: "hard",
      ownDeckSnapshot: {
        deckSnapshotId: "chuck-runner-native",
        side: "runner",
        cards: chuckRunnerDeck,
      },
    }),
  );
  expect(runner).toMatchObject({
    fallbackUsed: false,
    timeoutUsed: false,
    selectedChoices: { selectedOptionIds: ["done"] },
  });
  expect(
    getLegalActions(selected, "runner").find(
      (a) => a.actionId === runner.actionId,
    )?.type,
  ).toBe("resolve_choice");
  expect(runner.selectedChoices?.choiceId).toBe(selected.pendingChoice!.choiceId);
  const finished = applyAction(selected, {
    matchId: selected.matchId,
    side: "runner",
    actionId: runner.actionId!,
    clientKnownStateVersion: selected.stateVersion,
    selectedChoices: runner.selectedChoices!,
  });
  if (!finished.ok) throw Error(finished.error.message);
  expect(finished.state.pendingChoice).toBeUndefined();
});
