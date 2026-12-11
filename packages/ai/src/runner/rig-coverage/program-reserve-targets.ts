import type { AiDecisionInput, VisibleCard } from "@netgrid/shared";
import { rolesForDeckDoctrineCard } from "../../deck-doctrine-card-roles";
import {
  runnerVisibleSearchCoverageNeed,
  visibleCardCoversRequiredCoverage,
} from "./runner-search-coverage-need";

/** Rig owner's recovery assessment: current missing coverage, then a new rig function.
 * A spare is preparation only; this deliberately makes no future access/cost claim. */
export function assessProgramReserveTargets(
  input: AiDecisionInput,
  targets: readonly VisibleCard[],
) {
  const rig = input.playerView.own.rig ?? [];
  const available = [
    ...rig,
    ...input.playerView.own.gripOrHq,
    ...(input.playerView.specialZones?.setAside ?? []).filter(
      (c) => c.controller === "runner",
    ),
  ];
  const need = runnerVisibleSearchCoverageNeed(input);
  const knownRoles = new Set(
    available.flatMap((c) => rolesForDeckDoctrineCard(c.definitionId)),
  );
  return targets
    .flatMap((card) => {
      if (!card.known || card.type !== "program" || !card.definitionId)
        return [];
      if (available.some((c) => c.definitionId === card.definitionId))
        return [];
      const roles = rolesForDeckDoctrineCard(card.definitionId);
      const coverage =
        !!need &&
        visibleCardCoversRequiredCoverage(
          card,
          need.requiredCoverage,
          rolesForDeckDoctrineCard,
        );
      const newCoverage = roles.filter(
        (r) => r.startsWith("breaker_") && !knownRoles.has(r),
      ).length;
      return [
        {
          card,
          value: (coverage ? 100 : 0) + newCoverage * 10 + 1,
          reason: coverage
            ? "missing_visible_coverage"
            : newCoverage
              ? "new_breaker_coverage"
              : "new_program_function",
        },
      ];
    })
    .sort(
      (a, b) =>
        b.value - a.value || a.card.instanceId.localeCompare(b.card.instanceId),
    );
}
