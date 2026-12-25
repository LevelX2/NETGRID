import { currentOffer } from "../../test-fixtures/current-offer.test-support";
import { assertReplayFacts } from "../../test-fixtures/compact-input.test-support";
import { readFileSync } from "node:fs";
import { afterEach, expect, it } from "vitest";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import { buildAiDecisionInputDto } from "../../input-dto";
import { restoreAiRuntimeCheckpoint } from "../../evaluation/decision-checkpoints/runtime-checkpoint";
import { resetResidentPlanPortfolioMemory } from "../../plans/resident-plan-portfolio-memory";
import type { AiDecisionInputWithDeckCapabilities } from "../../runtime/ai-decision-input";

afterEach(resetResidentPlanPortfolioMemory);

it("retains counter creation ahead of a transfer operation without an installed counter source", () => {
  const cp = JSON.parse(
    readFileSync(
      new URL(
        "../../runtime/test-fixtures/meta586-g11-d65-advancement-retention.json",
        import.meta.url,
      ),
      "utf8",
    ),
  );
  assertReplayFacts(cp.validation);
  const input = {
    ...cp.input,
    ...buildAiDecisionInputDto(cp.input),
  } as AiDecisionInputWithDeckCapabilities;
  restoreAiRuntimeCheckpoint(
    input,
    input.ownDeckSnapshot!.deckSnapshotId,
    cp.runtime,
  );
  const decision = chooseAiAction(input);
  const choice = input.playerView.pendingChoice!;
  const discard = currentOffer(input, "resolve_choice");
  const optionFor = (definitionId: number) => {
    const cards = input.playerView.own.gripOrHq.filter(
      (card) => card.definitionId === definitionId,
    );
    expect(cards).toHaveLength(1);
    const options = choice.options.filter(
      (option) => option.value === cards[0]!.instanceId && option.selectable !== false,
    );
    expect(options).toHaveLength(1);
    return options[0]!.id;
  };
  expect(
    input.playerView.servers
      .filter((server) => server.id !== "archives")
      .flatMap((server) => [...server.ice, ...server.root])
      .every((card) => card.advancementCounters === 0),
  ).toBe(true);
  const transfer = optionFor(503);
  const creation = optionFor(516);
  expect(transfer).not.toBe(creation);
  expect(decision.actionId).toBe(discard.actionId);
  expect(decision.selectedChoices).toMatchObject({
    choiceId: choice.choiceId,
    selectedOptionIds: [transfer],
  });
  expect(
    decision.decisionDebug?.planFirstDecision?.selectedPlan?.moduleId,
  ).toBe("corp.hand_and_agenda_management");
  expect(decision.fallbackUsed || decision.timeoutUsed).toBe(false);
});
