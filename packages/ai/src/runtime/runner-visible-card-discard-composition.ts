import { visibleInstalledRoot } from "./visible-server-cards";
import type { CardDefinitionId } from "@netgrid/shared";
import { visibleRunnerPathTraceContext } from "../run-analysis/trace-rules-profile-planning";
import type { AiDecisionInput, VisibleCard } from "@netgrid/shared";

import type { assessKnownRezzedIcePath } from "../visible-run-analysis";
import { runnerCoveragePlanHandDisposition } from "../runner/rig-coverage/coverage-plan-module";
import { residentPlanPortfolioSnapshot } from "../plans/resident-plan-portfolio-memory";
import { createDiscardKeepScore } from "./discard-keep-score";
import { createRunnerVisibleCardContext } from "./runner-visible-card-context";
import type { VisibleCardHeuristicDefinition } from "./visible-card-heuristics";

export type RunnerVisibleCardDiscardCompositionDependencies = {
  visibleCardDefinition: (
    card: VisibleCard,
  ) => VisibleCardHeuristicDefinition | undefined;
  isVisibleIcebreakerProgram: (card: VisibleCard) => boolean;
  assessKnownRezzedIcePath: typeof assessKnownRezzedIcePath;
  visibleBreakerRolesForAi: (card: VisibleCard) => readonly string[];
  rolesForCardId: (cardId: CardDefinitionId | undefined) => readonly string[];
  cardDefinitionTypeForAi: (cardId: CardDefinitionId | undefined) => string | undefined;
  isRunnerEconomyRole: (role: string) => boolean;
};

export function createRunnerVisibleCardDiscardComposition(
  dependencies: RunnerVisibleCardDiscardCompositionDependencies,
) {
  const {
    visibleCardPlayOrInstallCostForAi,
    runnerCardLooksLikeCreditPayout,
    runnerBadPublicityOrTraceTechCard,
    runnerCardAddressesVisibleBreakerNeed,
    visibleBreakerCardCanAddressIce,
  } = createRunnerVisibleCardContext({
    visibleCardDefinition: dependencies.visibleCardDefinition,
    isVisibleIcebreakerProgram: dependencies.isVisibleIcebreakerProgram,
    knownPathAssessment: (runtimeInput: AiDecisionInput, server) =>
      dependencies.assessKnownRezzedIcePath(
        server.ice,
        runtimeInput.playerView.own.rig ?? [],
        runtimeInput.playerView.own.credits,
        visibleInstalledRoot(server),
        runtimeInput.playerView.opponent.credits,
        visibleRunnerPathTraceContext(runtimeInput),
      ),
    visibleBreakerRoles: dependencies.visibleBreakerRolesForAi,
  });

  const discardKeepScore = createDiscardKeepScore({
    rolesForCardId: dependencies.rolesForCardId,
    definitionTypeForCardId: dependencies.cardDefinitionTypeForAi,
    visibleCardPlayOrInstallCost: visibleCardPlayOrInstallCostForAi,
    runnerCardAddressesVisibleBreakerNeed,
    runnerBadPublicityOrTraceTechCard,
    isRunnerEconomyRole: dependencies.isRunnerEconomyRole,
    runnerCardLooksLikeCreditPayout,
    runnerPlanHandDisposition: (input, card) =>
      runnerCoveragePlanHandDisposition(input, card, {
        portfolio: residentPlanPortfolioSnapshot(input),
        visibleBreakerRoles: dependencies.visibleBreakerRolesForAi,
      }),
  });

  return {
    visibleCardPlayOrInstallCostForAi,
    runnerCardLooksLikeCreditPayout,
    runnerBadPublicityOrTraceTechCard,
    runnerCardAddressesVisibleBreakerNeed,
    visibleBreakerCardCanAddressIce,
    discardKeepScore,
  };
}
