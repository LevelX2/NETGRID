import { currentStoredAiInputs } from "./stored-ai-input.test-support";
import { currentOffer } from "../../test-fixtures/current-offer.test-support";
import { planInstanceIdForProposal } from "../../plans/plan-instance";
import { describe, expect, it } from "vitest";
import searchJson from "../../../../../data/scenarios/ai-decision-checkpoints/cp-pairing-430-search-d80.json";
import choiceJson from "../../../../../data/scenarios/ai-decision-checkpoints/cp-pairing-430-search-d81.json";
import sentrySearchJson from "../../../../../data/scenarios/ai-decision-checkpoints/cp-pairing-430-search-d91.json";
import sentryChoiceJson from "../../../../../data/scenarios/ai-decision-checkpoints/cp-pairing-430-search-d92.json";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import { bindPublicBoardStealQuoteCompanion } from "../../public-board-steal-quotes.test-support";
import {
  resetResidentPlanPortfolioMemory,
  residentPlanPortfolioSnapshot,
} from "../../plans/resident-plan-portfolio-memory";
import type { AiDecisionInputWithDeckCapabilities } from "../../runtime/ai-decision-input";
import {
  restoreAiRuntimeCheckpoint,
  type AiRuntimeCheckpointV1,
} from "./runtime-checkpoint";

type Capture = {
  input: AiDecisionInputWithDeckCapabilities;
  runtime: AiRuntimeCheckpointV1;
};

describe("pairing 430 coverage search answers the actual ICE category", () => {
  it.each([
    {
      searchJson,
      choiceJson,
      role: "code_gate",
      answerDefinitionId: 226,
    },
    {
      searchJson: sentrySearchJson,
      choiceJson: sentryChoiceJson,
      role: "sentry",
      answerDefinitionId: 252,
    },
  ])(
    "binds the actual $role need and unchanged Engine choice to its answer",
    ({ searchJson, choiceJson, role, answerDefinitionId }) => {
      const search = currentStoredAiInputs<unknown>(searchJson) as Capture;
      bindPublicBoardStealQuoteCompanion(search.input);
      // The native sentry state now has a ready P4 R&D run. Isolate the P5
      // search route here; the native precedence is checked separately below.
      if (role === "sentry") {
        const run = currentOffer(search.input, "start_run", "rd");
        search.input.legalActions = search.input.legalActions.filter(
          (action) => action.actionId !== run.actionId,
        );
        search.input.playerView.legalActions = search.input.legalActions;
      }
      const choice = currentStoredAiInputs<unknown>(choiceJson) as Capture;
      resetResidentPlanPortfolioMemory();
      restoreAiRuntimeCheckpoint(
        search.input,
        search.input.ownDeckSnapshot!.deckSnapshotId,
        search.runtime,
      );
      const decision = chooseAiAction(search.input);
      const pending = choice.input.playerView.pendingChoice!;
      const offer = search.input.legalActions.find(action =>
        action.type === "activated_card_ability" && action.source === pending.sourceCardInstanceId &&
        action.payload?.cardImplementationEffectKind === "search_stack_to_grip",
      )!;
      expect(decision.actionId).toBe(offer.actionId);
      expect(decision.fallbackUsed).toBe(false);
      expect(
        decision.decisionDebug?.planFirstDecision?.route?.capabilityId,
      ).toBe(`search_answer_breaker_${role}`);
      expect(
        residentPlanPortfolioSnapshot(search.input)?.executorInstanceId,
      ).toBe(planInstanceIdForProposal({ moduleId: "runner.rig_and_coverage", dedupeKey: `coverage:breaker_${role}` }));
      // The selected search action is unchanged, so its historical Engine choice is exact.
      const resolved = chooseAiAction(choice.input);
      expect(resolved.actionId).toBe(currentOffer(choice.input, "resolve_choice").actionId);
      expect(resolved.fallbackUsed).toBe(false);
      const answer = pending.options.find(option => option.card?.definitionId === answerDefinitionId);
      expect(answer).toBeDefined();
      expect(resolved.selectedChoices).toMatchObject({
        choiceId: pending.choiceId,
        selectedOptionIds: [answer!.id],
      });
    },
  );
});

it("preserves the native ready R&D run ahead of optional sentry coverage search", () => {
  const search = currentStoredAiInputs<unknown>(sentrySearchJson) as Capture;
  bindPublicBoardStealQuoteCompanion(search.input);
  resetResidentPlanPortfolioMemory();
  restoreAiRuntimeCheckpoint(
    search.input,
    search.input.ownDeckSnapshot!.deckSnapshotId,
    search.runtime,
  );
  const decision = chooseAiAction(search.input);
  expect(decision.actionId).toBe(currentOffer(search.input, "start_run", "rd").actionId);
  expect(decision.fallbackUsed).toBe(false);
  expect(
    decision.decisionDebug?.planFirstDecision?.priority?.effectiveClass,
  ).toBe("P4");
});
