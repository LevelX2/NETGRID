import { type AiDecisionInput } from "@netgrid/shared";
import type { ActionSemanticCandidate } from "../../action-semantic-candidate-types";
import { rolesForDeckDoctrineCard } from "../../deck-doctrine-card-roles";
import {
  runnerCoverageInstallOffers,
  runnerCoverageAcquisitionPhase,
  runnerCoverageAcquisitionActionIds,
} from "./coverage-plan-module";
import { type RunnerCoverageGapSignal } from "../../plans/runner-coverage-contracts";
import { runnerAffordableCoverageSearchActionIds } from "./coverage-search-alternatives";
export function runnerCoverageOwnedActionIds(
  input: AiDecisionInput,
  candidates: readonly ActionSemanticCandidate[],
  coverageGaps: readonly RunnerCoverageGapSignal[],
): Set<string> {
  return new Set(
    coverageGaps.flatMap((gap) => {
      const preparationActionIds = gap.preparationActionIds ?? [];
      if (preparationActionIds.length > 0) {
        return preparationActionIds;
      }
      if (!gap.answerInHand) {
        return runnerCoverageAcquisitionActionIds(
          gap,
          runnerCoverageAcquisitionPhase(gap),
        );
      }
      return [
        ...runnerAffordableCoverageSearchActionIds(input, candidates, gap),
        ...runnerCoverageInstallOffers(
          input,
          candidates,
          gap,
          rolesForDeckDoctrineCard,
        ).map(({ candidate }) => candidate.actionId),
      ];
    }),
  );
}

export function runnerDrawActionHasCurrentCoveragePurpose(
  candidate: ActionSemanticCandidate,
  domain: { coverageGaps: readonly RunnerCoverageGapSignal[] },
): boolean {
  return domain.coverageGaps.some(
    (gap) =>
      !gap.answerInHand &&
      gap.deckHasAnswer &&
      (gap.preparationActionIds?.length ?? 0) === 0 &&
      runnerCoverageAcquisitionPhase(gap) === "draw_for_answer" &&
      gap.drawForAnswerActionIds.includes(candidate.actionId),
  );
}
