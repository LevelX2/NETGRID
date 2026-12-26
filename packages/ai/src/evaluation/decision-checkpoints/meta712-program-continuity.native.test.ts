import { currentOffer } from "../../test-fixtures/current-offer.test-support";
import { expectedPlanId } from "../../test-fixtures/expected-plan-id.test-support";
import { afterEach, expect, it } from "vitest";
import { assertReplayFacts } from "../../test-fixtures/compact-input.test-support";
import checkpoint from "./fixtures/meta712-d245-program-continuity.json";
import {
  aiLiveRuntimeDependencies,
  chooseAiAction,
} from "../../ai-runtime-public-entrypoints";
import { AI_HINTS_BY_CARD } from "../../ai-hints";
import { cardRolesForId } from "../../runtime/card-role-lookup";
import { createRunnerProgramInstallTrashContext } from "../../runtime/runner-program-install-trash-context";
import type { AiDecisionInputWithDeckCapabilities } from "../../runtime/ai-decision-input";
import {
  restoreAiRuntimeCheckpoint,
  type AiRuntimeCheckpointV1,
} from "./runtime-checkpoint";
import {
  resetResidentPlanPortfolioMemory,
  restoreResidentPlanPortfolioMemorySnapshot,
} from "../../plans/resident-plan-portfolio-memory";

afterEach(resetResidentPlanPortfolioMemory);
const services = createRunnerProgramInstallTrashContext({
  ...aiLiveRuntimeDependencies,
  rolesForCardId: (id) => cardRolesForId(id, AI_HINTS_BY_CARD),
});

function trashOption(input: AiDecisionInputWithDeckCapabilities, definitionId: number) {
  const sources = input.playerView.own.rig!.filter(c=>c.definitionId===definitionId);
  expect(sources).toHaveLength(1);
  const options=input.playerView.pendingChoice!.options.filter(o=>o.value===sources[0]!.instanceId && o.selectable!==false);
  expect(options).toHaveLength(1);
  return options[0]!.id;
}

it("does not declare the only stable breaker redundant to an incoming random-loss breaker", () => {
  assertReplayFacts(checkpoint.validation);
  const input = structuredClone<unknown>(
    checkpoint.input,
  ) as AiDecisionInputWithDeckCapabilities;
  const choice = input.playerView.pendingChoice!;
  const assessment = services.runnerProgramInstallTrashAssessment(
    input,
    choice,
    choice.options,
  );
  const stableBreaker = input.playerView.own.rig!.find(
    (card) => card.definitionId === 251,
  )!;
  expect(
    assessment.candidates.find((c) => c.card?.instanceId === stableBreaker.instanceId),
  ).toMatchObject({ protectedRole: true });
  expect(
    services.selectedRunnerProgramInstallTrashOptionIds(
      input,
      choice,
      choice.options,
    ),
  ).toEqual([trashOption(input,271)]);
});

it("preserves the previously bound historical choice and its plan owner", () => {
  const input = structuredClone<unknown>(
    checkpoint.input,
  ) as AiDecisionInputWithDeckCapabilities;
  restoreAiRuntimeCheckpoint(
    input,
    input.ownDeckSnapshot!.deckSnapshotId,
    structuredClone(checkpoint.runtime) as AiRuntimeCheckpointV1,
  );
  restoreResidentPlanPortfolioMemorySnapshot(
    input,
    structuredClone(checkpoint.runtime.residentPlanPortfolio) as Parameters<
      typeof restoreResidentPlanPortfolioMemorySnapshot
    >[1],
  );
  const owners=checkpoint.runtime.residentPlanPortfolio.instances.filter(i=>i.moduleId==="runner.rig_and_coverage");
  expect(owners).toHaveLength(1);
  const owner=owners[0]!;
  expect(owner).toMatchObject({target:{kind:"capability",id:"breaker_universal"},moduleState:{gap:{targetServerId:"rd",requiredRole:"breaker_universal"}}});
  const coverageId=expectedPlanId("runner.rig_and_coverage",owner.dedupeKey);
  expect(owner.instanceId).toBe(coverageId);
  const before = JSON.stringify(input.playerView);
  const result = chooseAiAction(input);
  expect(JSON.stringify(input.playerView)).toBe(before);
  expect(result).toMatchObject({
    actionId: currentOffer(input, "resolve_choice").actionId,
    selectedChoices: {
      choiceId: input.playerView.pendingChoice!.choiceId,
      selectedOptionIds: [trashOption(input,251)],
    },
    fallbackUsed: false,
    timeoutUsed: false,
    decisionDebug: {
      planFirstDecision: {
        rootPlanInstanceId:
          coverageId,
        leafExecutorInstanceId:
          coverageId,
      },
    },
  });
});
