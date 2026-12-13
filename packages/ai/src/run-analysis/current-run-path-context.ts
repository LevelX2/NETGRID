import { currentRunBypassesIce } from "./current-run-bypass";
import type { AiDecisionInput } from "@netgrid/shared";
import { PlanResolutionFailure } from "../plans/plan-resolution-failure";
import { serverBlocksStealthBitPayments } from "../runtime/server-target";
import { visibleIcePathTraceContext } from "./trace-rules-profile-planning";
import type { VisibleDeflectorContext } from "./visible-run-analysis-contracts";

/** Facts of the active run, for quotes of its current encounter and remaining ICE. */
export function currentRunPathContext(
  input: AiDecisionInput,
): VisibleDeflectorContext {
  const run = input.playerView.run;
  if (!run) return {};
  const prohibitBreakingIceInstanceIds: string[] = [];
  if (run.position?.kind === "ice") {
    const ice = input.playerView.servers.find(
      (server) => server.id === run.position?.serverId,
    )?.ice;
    const currentIndex = run.position.iceIndex;
    if (run.phase === "encounter_ice" && run.noBreakSubroutinesActive) {
      const current = ice?.[currentIndex];
      if (!current) throw missingBreakRestrictionBinding(input, "current");
      prohibitBreakingIceInstanceIds.push(current.instanceId);
    }
    if (run.nextEncounterNoBreakSubroutines) {
      let nextIndex = currentIndex - (run.phase === "encounter_ice" ? 1 : 0);
      while (currentRunBypassesIce(run, ice?.[nextIndex]?.instanceId))
        nextIndex -= 1;
      for (; nextIndex >= 0; nextIndex -= 1) {
        const next = ice?.[nextIndex];
        if (!next) throw missingBreakRestrictionBinding(input, "next");
        if (currentRunBypassesIce(run, next.instanceId)) continue;
        prohibitBreakingIceInstanceIds.push(next.instanceId);
        // An unrezzed layer may be passed without beginning an encounter.
        // Keep every possible next target until a public guaranteed encounter.
        if (
          next.known &&
          next.rezzed === true &&
          next.effectiveRunQuote &&
          !next.effectiveRunQuote.conditionalEncounterEffects?.some(
            (effect) => effect.kind === "random_strength_or_derez_auto_pass",
          )
        )
          break;
      }
    }
  }
  return {
    ...visibleIcePathTraceContext(input),
    // The current encounter can spend only a real offered action. Every
    // check of the remaining route shares the same unused source budget.
    ...(run.runId !== undefined &&
    (run.phase !== "encounter_ice" || run.encounteredIce)
      ? {
          futureStrengthFrame: {
            stateVersion: input.playerView.stateVersion,
            runId: run.runId,
            ...(run.phase === "encounter_ice" && run.encounteredIce
              ? { currentIceId: run.encounteredIce.instanceId }
              : {}),
          },
        }
      : {}),
    excludeStealthTraceCredits: serverBlocksStealthBitPayments(
      input.playerView.servers.find(({ id }) => id === run.attackedServerId),
    ),
    ...(run.runTraceLinkBonus !== undefined
      ? { runTraceLinkBonus: run.runTraceLinkBonus }
      : {}),
    ...(input.playerView.own.runnerTraceSupportQuote
      ? {
          runnerTraceSupportQuote: input.playerView.own.runnerTraceSupportQuote,
        }
      : {}),
    ...(run.encounterTaxForFutureIce
      ? {
          encounterEntryTax: {
            amount: run.encounterTaxForFutureIce,
            ...(run.encounteredIce?.instanceId
              ? { paidIceInstanceId: run.encounteredIce.instanceId }
              : {}),
          },
        }
      : {}),
    ...(prohibitBreakingIceInstanceIds.length
      ? { prohibitBreakingIceInstanceIds }
      : {}),
  };
}

function missingBreakRestrictionBinding(
  input: AiDecisionInput,
  encounter: string,
) {
  return new PlanResolutionFailure("invalid_player_view_card_projection", {
    side: input.side,
    stateVersion: input.playerView.stateVersion,
    timingPoint: input.playerView.timingPoint,
    legalActionTypes: input.legalActions.map((action) => action.type),
    owner: "rules_contract",
    removalCondition: `Public break restriction requires the ${encounter} actual encounter ICE binding.`,
  });
}

/** Remaining encounters respect the first auto-pass on each quoted branch.
 * An unrezzed outer layer leaves that bypass for the next rezzed ICE. */
export function currentRunEncounterPath<
  T extends { instanceId: string; rezzed?: boolean },
>(
  input: AiDecisionInput,
  serverId: string,
  ice: readonly T[],
  projectedOuterIndex?: number,
): T[] {
  const run = input.playerView.run;
  if (run?.attackedServerId !== serverId) return [...ice];
  const currentIceIndex =
    projectedOuterIndex ??
    (run.position?.kind === "ice" ? run.position.iceIndex : undefined);
  if (currentIceIndex === undefined) return [...ice];
  let bypassedIndex = -1;
  if (run.bypassFirstIceRemaining === true) {
    for (let index = currentIceIndex; index >= 0; index--) {
      if (
        ice[index]?.rezzed === true &&
        !currentRunBypassesIce(run, ice[index]!.instanceId)
      ) {
        bypassedIndex = index;
        break;
      }
    }
  }
  return ice.filter(
    (card, index) =>
      index <= currentIceIndex &&
      index !== bypassedIndex &&
      !currentRunBypassesIce(run, card.instanceId),
  );
}
