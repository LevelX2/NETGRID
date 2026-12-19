import { visibleInstalledRoot } from "../../runtime/visible-server-cards";
import type { AiDecisionInput, VisibleCard } from "@netgrid/shared";
import { pureSingleUseBreaker } from "../../run-analysis/single-use-stop";
import {
  assessKnownRezzedIcePath,
  runnerRunPathCreditBudgetWithVisiblePools,
} from "../../visible-run-analysis";
import { serverBlocksStealthBitPayments } from "../../runtime/server-target";
import { projectRunnerRigForKnownPath } from "./projected-rig-path";
import { rolesForDeckDoctrineCard } from "../../deck-doctrine-card-roles";
import {
  runnerVisibleSearchCoverageNeed,
  visibleCardCoversRequiredCoverage,
} from "./runner-search-coverage-need";

/** Conditional demand only. Paying for setup must not create the very
 * shortfall that makes the spare appear valuable. */
function opensSingleStop(
  input: AiDecisionInput,
  card: VisibleCard,
  budget: number,
) {
  const rig = input.playerView.own.rig;
  if (!rig || budget < 0) return false;
  const projected = projectRunnerRigForKnownPath(input, [...rig, card]);
  if (projected.status !== "complete") return false;
  for (const server of input.playerView.servers) {
    const ice = server.ice[0];
    if (
      server.ice.length !== 1 ||
      !ice?.known ||
      !ice.rezzed ||
      ice.effectiveRunQuote?.subroutines.length !== 1 ||
      ice.effectiveRunQuote.subroutines[0]?.type !== "end_the_run" ||
      (server.id !== "hq" && server.id !== "rd" && !server.root.length)
    )
      continue;
    const assess = (i: AiDecisionInput, credits: number) => {
      const s = i.playerView.servers.find((s) => s.id === server.id)!;
      const cards = i.playerView.own.rig!;
      return assessKnownRezzedIcePath(
        s.ice,
        cards,
        runnerRunPathCreditBudgetWithVisiblePools(credits, cards, {
          excludeStealthCredits: serverBlocksStealthBitPayments(s),
        }),
        visibleInstalledRoot(s),
        i.playerView.opponent.credits,
        { singleStopFromRig: true, targetServerId: s.id },
      );
    };
    if (assess(input, input.playerView.own.credits).canReachAccess) continue;
    const after = assess(projected.input, budget);
    if (after.canReachAccess && after.consumedBreakerId === card.instanceId)
      return true;
  }
  return false;
}

/** Rig owner's recovery assessment: current missing coverage, then a new rig function.
 * A spare is preparation only; this deliberately makes no future access/cost claim. */
export function assessProgramReserveTargets(
  input: AiDecisionInput,
  targets: readonly VisibleCard[],
  setupCredits = 0,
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
      if (pureSingleUseBreaker(card)) {
        if (
          !opensSingleStop(
            input,
            card,
            input.playerView.own.credits - setupCredits,
          )
        )
          return [];
        return [{ card, value: 101, reason: "visible_single_stop" }];
      }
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
