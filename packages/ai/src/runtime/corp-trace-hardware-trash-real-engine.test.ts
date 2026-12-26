import { currentOffer } from "../test-fixtures/current-offer.test-support";
import { readFileSync } from "node:fs";
import { applyAction, hashGameState, validateGameState } from "@netgrid/engine";
import type { GameState, PlayerAction } from "@netgrid/shared";
import { expect, it } from "vitest";
import { deckSnapshotCardCountsForTest } from "../deck-snapshot.test-support";
import { buildAiDecisionInput, chooseAiAction } from "../index";
import { simulationEngineRuntimeOptions } from "../simulation/engine-selection";

it("resolves the native Cinderella hardware choice from its numeric definition", () => {
  const fixture = JSON.parse(
    readFileSync(
      new URL(
        "../../../engine/src/game/run/test-fixtures/meta592-r2-g39-trace-run-end.json",
        import.meta.url,
      ),
      "utf8",
    ),
  ) as { state: GameState; action: PlayerAction; stateHash: string };
  expect(hashGameState(fixture.state)).toBe(fixture.stateHash);

  const bid = applyAction(fixture.state, fixture.action);
  if (!bid.ok) throw new Error(bid.error.message);
  const { state } = bid;
  const choice = state.pendingChoice;
  if (!choice?.source.startsWith("trace_success.hardware_wrecker:")) {
    throw new Error("Native Corp hardware choice missing");
  }
  const input = buildAiDecisionInput(state, "corp", {
    difficulty: "hard",
    ownDeckSnapshot: {
      deckSnapshotId: "native-cinderella-hardware-test",
      side: "corp",
      cards: deckSnapshotCardCountsForTest(state, "corp"),
    },
  });

  const decision = chooseAiAction(input, simulationEngineRuntimeOptions(state, "corp"));
  const selected = decision.selectedChoices;
  if (
    decision.actionId !== currentOffer(input, "resolve_choice").actionId ||
    selected?.choiceId !== choice.choiceId ||
    !Array.isArray(selected.selectedOptionIds) ||
    selected.selectedOptionIds.length !== 1
  ) {
    throw new Error("Defense must resolve the active hardware choice");
  }
  const [selectedOptionId] = selected.selectedOptionIds;
  const visibleChoice = input.playerView.pendingChoice;
  expect(visibleChoice?.stateVersion).toBe(state.stateVersion);
  expect(visibleChoice?.choiceId).toBe(choice.choiceId);
  const visible = visibleChoice?.options.find((candidate) => candidate.id === selectedOptionId);
  const native = choice.options.filter((candidate) =>
    typeof candidate.value === "string" &&
    state.runner.rig.hardware.includes(candidate.value) &&
    state.cardInstances[candidate.value]!.publicInstallation === visible?.value,
  );
  expect(native).toHaveLength(1);
  const option = native[0]!;
  if (typeof option.value !== "string" || !visible?.card)
    throw new Error("Defense must choose one installed hardware");
  expect(visible.card).toMatchObject({
    instanceId: state.cardInstances[option.value]!.publicInstallation,
    definitionId: state.cardInstances[option.value]!.definitionId,
    known: true,
  });
  expect(visible.id).toBe(`hardware_${visible.card.instanceId}`);
  expect(visible.id).not.toBe(option.id);

  const resolved = applyAction(state, {
    matchId: state.matchId,
    side: "corp",
    actionId: decision.actionId,
    clientKnownStateVersion: state.stateVersion,
    selectedChoices: {
      choiceId: choice.choiceId,
      selectedOptionIds: [selectedOptionId],
    },
  });
  if (!resolved.ok) throw new Error(resolved.error.message);
  expect(validateGameState(resolved.state).ok).toBe(true);
  expect(resolved.state.runner.rig.hardware).not.toContain(option.value);
  expect(resolved.state.runner.heap).toContain(option.value);
});
