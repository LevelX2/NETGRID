import { sanitizeRunnerAccessAgendaImpactQuote } from "../actions/runner-access-agenda-impact-facts";
import { isCorpRunRezSurchargeDefinition } from "@netgrid/cards/planning";
import { conditionalBreakerStrengthsForIce } from "../actions/conditional-icebreaker-strength-quote";
import {
  type AiPlayerView,
  isRunId,
  isCardDefinitionId,
  RUNNER_FORT_ICE_TRASH_QUOTE_SCHEMA_VERSION,
  type CorpRunRezSurcharge,
  type PlayerView,
} from "@netgrid/shared";
import { isNonNegativeSafeInteger } from "./values";
import {
  sanitizeVisibleCard,
  sanitizeVisibleCardWithOptions,
} from "./visible-card";
import { sanitizeRunnerRunContinuationBoard } from "./continuation-board";

function publicCorpRunRezSurcharge(
  surcharge: CorpRunRezSurcharge,
): CorpRunRezSurcharge {
  const sourceDefinitionId = surcharge.sourceDefinitionId;
  if (surcharge.kind === "fixed")
    return { kind: "fixed", amount: surcharge.amount, sourceDefinitionId };
  if (surcharge.kind === "per_other_fort_with_rezzed_ice")
    return {
      kind: "per_other_fort_with_rezzed_ice",
      amountPerFort: surcharge.amountPerFort,
      sourceDefinitionId,
    };
  return { kind: "matching_printed_rez_cost", sourceDefinitionId };
}

export function validateRunContext(view: AiPlayerView) {
  const conditionalRig =
    view.side === "runner" ? view.own.rig : view.opponent.rig;
  for (const ice of [
    ...view.servers.flatMap((s) => s.ice),
    ...(view.run?.encounteredIce ? [view.run.encounteredIce] : []),
  ]) {
    const preparation = ice.effectiveRunQuote?.preparedIceEncounter;
    if (
      preparation &&
      (preparation.stateVersion !== view.stateVersion ||
        preparation.boundRunId !== (view.run?.runId ?? null) ||
        preparation.sources.some(
          (source) =>
            !(conditionalRig ?? []).some(
              (card) =>
                card.known &&
                card.instanceId === source.sourceCardInstanceId &&
                card.definitionId === source.sourceDefinitionId,
            ),
        ))
    )
      throw Error("prepared_ice_encounter_quote_frame_invalid");
    const q = ice.effectiveRunQuote?.conditionalIcebreakerStrength;
    if (!q) continue;
    if (!conditionalRig || q.stateVersion !== view.stateVersion)
      throw Error("conditional_icebreaker_strength_quote_frame_invalid");
    conditionalBreakerStrengthsForIce(ice, conditionalRig);
  }
  if (view.run?.runId !== undefined && !isRunId(view.run.runId))
    throw new Error("invalid_current_run_id");
  const surcharge = view.run?.corpRezCostSurcharge;
  if (
    surcharge &&
    (!isCorpRunRezSurchargeDefinition(surcharge) ||
      !isCardDefinitionId(surcharge.sourceDefinitionId))
  )
    throw Error("run_view_rez_surcharge_rule_invalid");
  const agendaImpactQuote = sanitizeRunnerAccessAgendaImpactQuote(view);
  const fortTrash = view.run?.successfulRunFortIceTrashQuote;
  const fortTrashServer = fortTrash &&
    view.servers.find((server) => server.id === fortTrash.serverId);
  const knownAgendaStealCredits = view.run?.corpKnownAgendaStealCreditCeiling;
  if (
    fortTrash &&
    (view.side !== "runner" ||
      fortTrash.schemaVersion !== RUNNER_FORT_ICE_TRASH_QUOTE_SCHEMA_VERSION ||
      !fortTrash.runId ||
      fortTrash.runId !== view.run?.runId ||
      fortTrash.stateVersion !== view.stateVersion ||
      fortTrash.serverId !== view.run.attackedServerId ||
      typeof fortTrash.sourceCardInstanceId !== "string" ||
      !fortTrash.sourceCardInstanceId ||
      !Number.isSafeInteger(fortTrash.tagsAdded) ||
      fortTrash.tagsAdded <= 0 ||
      !isNonNegativeSafeInteger(fortTrash.rezzedIceCount) ||
      !fortTrashServer ||
      fortTrash.rezzedIceCount >
        fortTrashServer.ice.filter((ice) => ice.rezzed === true).length)
  )
    throw new Error("Invalid Engine active successful-run ICE-trash quote.");
  const runEndTrashUsed = view.run?.runEndTrashUsedBreakerIdsThisRun;
  const breakSources = view.run?.brokenSubroutineBreakerByIndex;
  if (
    breakSources !== undefined &&
    (view.run?.phase !== "encounter_ice" ||
      !breakSources ||
      typeof breakSources !== "object" ||
      Array.isArray(breakSources) ||
      Object.entries(breakSources).some(
        ([index, id]) =>
          !isNonNegativeSafeInteger(Number(index)) ||
          String(Number(index)) !== index ||
          !conditionalRig?.some((c) => c.known && c.instanceId === id),
      ))
  )
    throw Error("invalid_visible_encounter_break_sources");
  const postPassTrashCheckUsed =
    view.run?.postPassTrashCheckUsedBreakerIdsThisEncounter;
  if (
    postPassTrashCheckUsed !== undefined &&
    (!Array.isArray(postPassTrashCheckUsed) ||
      view.run?.phase !== "encounter_ice" ||
      postPassTrashCheckUsed.some(
        (id) => typeof id !== "string" || id.length === 0,
      ) ||
      new Set(postPassTrashCheckUsed).size !== postPassTrashCheckUsed.length)
  )
    throw new Error("Invalid Engine public post-pass breaker usage.");
  if (
    runEndTrashUsed !== undefined &&
    (!Array.isArray(runEndTrashUsed) ||
      runEndTrashUsed.some((id) => typeof id !== "string" || id.length === 0) ||
      new Set(runEndTrashUsed).size !== runEndTrashUsed.length)
  )
    throw new Error("Invalid Engine public run-end breaker usage.");
  if (
    view.run?.accessServerOverride !== undefined &&
    !view.servers.some((server) => server.id === view.run!.accessServerOverride)
  ) {
    throw new Error("Invalid Engine public run access destination.");
  }
  if (
    (view.run?.pendingSequenceRunCount !== undefined &&
      (!Number.isSafeInteger(view.run.pendingSequenceRunCount) ||
        view.run.pendingSequenceRunCount < 0)) ||
    (view.run?.followupRunOpportunity !== undefined &&
      view.run.followupRunOpportunity !== "after_run" &&
      view.run.followupRunOpportunity !== "after_successful_run")
  )
    throw new Error("Invalid Engine public follow-up run opportunity.");
  return {
    agendaImpactQuote,
    fortTrash,
    knownAgendaStealCredits,
    runEndTrashUsed,
    postPassTrashCheckUsed,
  };
}

export function validateDeflection(view: AiPlayerView) {
  const classicDeflection = view.run?.classicDeflectionQuote;
  if (classicDeflection) {
    const continuation = view.legalActions.find(
      (action) =>
        action.actionId === classicDeflection.actionId &&
        action.type === "continue_run" &&
        action.expiresAtStateVersion === view.stateVersion &&
        action.payload?.encounterContinue === true &&
        (action.encounterRemainingSubroutineIds === undefined ||
          action.encounterRemainingSubroutineIds.includes(
            classicDeflection.subroutineId,
          )) &&
        action.encounterSubroutineIds?.[
          classicDeflection.prefix?.subroutineIds.length ?? 0
        ] === classicDeflection.subroutineId,
    );
    if (
      view.side !== "runner" ||
      classicDeflection.stateVersion !== view.stateVersion ||
      classicDeflection.sourceIceInstanceId !==
        view.run?.encounteredIce?.instanceId ||
      !continuation ||
      (classicDeflection.prefix !== undefined &&
        (classicDeflection.prefix.subroutineIds.length === 0 ||
          classicDeflection.prefix.subroutineIds.some(
            (id, index) => continuation.encounterSubroutineIds?.[index] !== id,
          ) ||
          !isNonNegativeSafeInteger(classicDeflection.prefix.runnerCredits) ||
          classicDeflection.prefix.runnerCredits > view.own.credits ||
          !isNonNegativeSafeInteger(classicDeflection.prefix.corpCredits))) ||
      !Number.isSafeInteger(classicDeflection.costCredits) ||
      classicDeflection.costCredits < 0 ||
      classicDeflection.destinations.length === 0 ||
      new Set(classicDeflection.destinations.map(({ serverId }) => serverId))
        .size !== classicDeflection.destinations.length ||
      classicDeflection.destinations.some(
        ({ serverId, entryIndex, board }) =>
          !view.servers.some(({ id }) => id === serverId) ||
          board.servers.length !== 1 ||
          board.servers[0]?.id !== serverId ||
          board.corpCredits !==
            (classicDeflection.prefix?.corpCredits ?? view.opponent.credits) -
              classicDeflection.costCredits ||
          board.own.credits !==
            (classicDeflection.prefix?.runnerCredits ?? view.own.credits) ||
          (entryIndex !== undefined &&
            (!Number.isSafeInteger(entryIndex) ||
              entryIndex < 0 ||
              board.servers[0]?.ice[entryIndex]?.rezzed !== true)),
      )
    )
      throw new Error("Invalid Engine current deflection continuation quote.");
  }
  return classicDeflection;
}

export function validateEncounter(view: AiPlayerView): void {
  if (
    view.run?.nextApproachBypassIceIds !== undefined &&
    (!Array.isArray(view.run.nextApproachBypassIceIds) ||
      new Set(view.run.nextApproachBypassIceIds).size !==
        view.run.nextApproachBypassIceIds.length ||
      view.run.nextApproachBypassIceIds.some(
        (id) =>
          typeof id !== "string" ||
          !view.servers
            .find((s) => s.id === view.run!.attackedServerId)
            ?.ice.some((ice) => ice.instanceId === id),
      ))
  )
    throw Error("Invalid Engine next-approach bypass binding.");
  if (
    view.run?.bypassFirstIceRemaining !== undefined &&
    typeof view.run.bypassFirstIceRemaining !== "boolean"
  )
    throw new Error("Invalid Engine first-encounter bypass state.");
  if (
    view.side === "runner" &&
    view.run?.pendingAutoPassIceId !== undefined &&
    (typeof view.run.pendingAutoPassIceId !== "string" ||
      !view.servers.some((server) =>
        server.ice.some(
          (ice) => ice.instanceId === view.run!.pendingAutoPassIceId,
        ),
      ))
  )
    throw new Error("Invalid Engine pending auto-pass ICE binding.");
  if (
    view.run?.encounterTaxForFutureIce !== undefined &&
    !isNonNegativeSafeInteger(view.run.encounterTaxForFutureIce)
  ) {
    throw new Error("Invalid Engine run encounter-entry tax quote.");
  }
}

export function projectRun(
  view: AiPlayerView,
  {
    agendaImpactQuote,
    fortTrash,
    knownAgendaStealCredits,
    runEndTrashUsed,
    postPassTrashCheckUsed,
  }: ReturnType<typeof validateRunContext>,
  classicDeflection: ReturnType<typeof validateDeflection>,
): Pick<PlayerView, "run"> {
  return {
    ...(view.run
      ? {
          run: {
            ...(view.run.runId ? { runId: view.run.runId } : {}),
            ...(agendaImpactQuote ? { agendaImpactQuote } : {}),
            ...(view.side === "corp" &&
            knownAgendaStealCredits !== undefined &&
            knownAgendaStealCredits.runId === view.run.runId &&
            knownAgendaStealCredits.stateVersion === view.stateVersion &&
            knownAgendaStealCredits.serverId ===
              (view.run.breach?.serverId ??
                view.run.accessServerOverride ??
                view.run.attackedServerId) &&
            Number.isSafeInteger(knownAgendaStealCredits.credits) &&
            knownAgendaStealCredits.credits >= 0
              ? {
                  corpKnownAgendaStealCreditCeiling: {
                    runId: knownAgendaStealCredits.runId,
                    stateVersion: knownAgendaStealCredits.stateVersion,
                    serverId: knownAgendaStealCredits.serverId,
                    credits: knownAgendaStealCredits.credits,
                  },
                }
              : {}),
            ...(view.run.pendingSequenceRunCount !== undefined
              ? { pendingSequenceRunCount: view.run.pendingSequenceRunCount! }
              : {}),
            ...(view.run.followupRunOpportunity === "after_run" ||
            view.run.followupRunOpportunity === "after_successful_run"
              ? { followupRunOpportunity: view.run.followupRunOpportunity }
              : {}),
            attackedServerId: view.run.attackedServerId,
            ...(view.run.successfulServerId
              ? { successfulServerId: view.run.successfulServerId }
              : {}),
            ...(classicDeflection
              ? {
                  classicDeflectionQuote: {
                    stateVersion: classicDeflection.stateVersion,
                    actionId: classicDeflection.actionId,
                    sourceIceInstanceId: classicDeflection.sourceIceInstanceId,
                    subroutineId: classicDeflection.subroutineId,
                    ...(classicDeflection.prefix
                      ? {
                          prefix: {
                            subroutineIds: [
                              ...classicDeflection.prefix.subroutineIds,
                            ],
                            runnerCredits:
                              classicDeflection.prefix.runnerCredits,
                            corpCredits: classicDeflection.prefix.corpCredits,
                          },
                        }
                      : {}),
                    costCredits: classicDeflection.costCredits,
                    destinations: classicDeflection.destinations.map(
                      ({ serverId, entryIndex, board }) => ({
                        serverId,
                        ...(entryIndex !== undefined ? { entryIndex } : {}),
                        board: sanitizeRunnerRunContinuationBoard(
                          board,
                          view.stateVersion,
                        ),
                      }),
                    ),
                  },
                }
              : {}),
            ...(view.side === "runner" &&
            view.run.successfulRunSpendCreditsToDeny === true
              ? { successfulRunSpendCreditsToDeny: true as const }
              : {}),
            ...(fortTrash
              ? {
                  successfulRunFortIceTrashQuote: {
                    schemaVersion: fortTrash.schemaVersion,
                    runId: fortTrash.runId,
                    stateVersion: fortTrash.stateVersion,
                    serverId: fortTrash.serverId,
                    sourceCardInstanceId: fortTrash.sourceCardInstanceId,
                    rezzedIceCount: fortTrash.rezzedIceCount,
                    tagsAdded: fortTrash.tagsAdded,
                  },
                }
              : {}),
            ...(view.run.pendingAutoPassIceId
              ? { pendingAutoPassIceId: view.run.pendingAutoPassIceId }
              : {}),
            ...(view.run.nextApproachBypassIceIds !== undefined
              ? {
                  nextApproachBypassIceIds: [
                    ...view.run.nextApproachBypassIceIds,
                  ],
                }
              : {}),
            ...(typeof view.run.rezLockedVisibleIceId === "string" &&
            view.servers.some((server) =>
              server.ice.some(
                (ice) => ice.instanceId === view.run?.rezLockedVisibleIceId,
              ),
            )
              ? { rezLockedVisibleIceId: view.run.rezLockedVisibleIceId }
              : {}),
            ...(view.run.bypassFirstIceRemaining !== undefined
              ? { bypassFirstIceRemaining: view.run.bypassFirstIceRemaining }
              : {}),
            ...(view.run.hasPassedIce === true
              ? { hasPassedIce: true as const }
              : {}),
            ...(view.run.accessServerOverride !== undefined
              ? { accessServerOverride: view.run.accessServerOverride }
              : {}),
            ...(runEndTrashUsed !== undefined
              ? { runEndTrashUsedBreakerIdsThisRun: runEndTrashUsed.slice() }
              : {}),
            ...(view.run.brokenSubroutineBreakerByIndex !== undefined
              ? {
                  brokenSubroutineBreakerByIndex: {
                    ...view.run.brokenSubroutineBreakerByIndex,
                  },
                }
              : {}),
            ...(postPassTrashCheckUsed !== undefined
              ? {
                  postPassTrashCheckUsedBreakerIdsThisEncounter:
                    postPassTrashCheckUsed.slice(),
                }
              : {}),
            phase: view.run.phase,
            ...(view.run.position
              ? { position: structuredClone(view.run.position) }
              : {}),
            ...(view.run.approachedIce &&
            view.side === "runner" &&
            view.run.phase === "approach_ice" &&
            view.timingPoint === "run.approach_ice" &&
            view.run.position?.kind === "ice" &&
            view.run.approachedIce.known === true &&
            view.servers.find((s) => s.id === view.run!.attackedServerId)?.ice[
              view.run.position.iceIndex
            ]?.instanceId === view.run.approachedIce.instanceId &&
            view.legalActions.some(
              (a) =>
                a.payload?.approachIceExposeViewDecision === "finish" &&
                a.payload.iceId === view.run!.approachedIce!.instanceId &&
                a.expiresAtStateVersion === view.stateVersion,
            )
              ? {
                  approachedIce: sanitizeVisibleCardWithOptions(
                    view.run.approachedIce,
                    {
                      allowCorpRezCostQuote: true,
                      allowCorpPostRezRunQuote: true,
                      expectedCorpRezServerId: view.run.attackedServerId,
                      expectedCorpRezStateVersion: view.stateVersion,
                    },
                  ),
                }
              : {}),
            ...(view.run.encounteredIce
              ? {
                  encounteredIce: sanitizeVisibleCardWithOptions(
                    view.run.encounteredIce,
                    {
                      allowEncounteredIceRunQuote: true,
                      allowCorpRezCostQuote: view.side === "corp",
                      expectedCorpRezServerId: view.run.attackedServerId,
                      expectedCorpRezStateVersion: view.stateVersion,
                    },
                  ),
                }
              : {}),
            ...(view.run.accessedCard
              ? { accessedCard: sanitizeVisibleCard(view.run.accessedCard) }
              : {}),
            ...(view.run.breach
              ? {
                  breach: {
                    breachId: view.run.breach.breachId,
                    serverId: view.run.breach.serverId,
                    ...(view.run.breach.pileServerId === "hq" || view.run.breach.pileServerId === "rd"
                      ? { pileServerId: view.run.breach.pileServerId } : {}),
                    currentIndex: view.run.breach.currentIndex,
                    remainingCount: view.run.breach.remainingCount,
                    completed: view.run.breach.completed,
                  },
                }
              : {}),
            ...(view.run.badPublicityCredits !== undefined
              ? { badPublicityCredits: view.run.badPublicityCredits }
              : {}),
            ...(view.run.runnerRunTemporaryCredits
              ? {
                  runnerRunTemporaryCredits: {
                    ...view.run.runnerRunTemporaryCredits,
                  },
                }
              : {}),
            ...(view.run.unpreventableCoreDamageAtRunEnd
              ? {
                  unpreventableCoreDamageAtRunEnd: {
                    ...view.run.unpreventableCoreDamageAtRunEnd,
                  },
                }
              : {}),
            ...(view.run.runTraceLinkBonus !== undefined
              ? { runTraceLinkBonus: view.run.runTraceLinkBonus }
              : {}),
            ...(view.run.corpRezCostSurcharge
              ? {
                  corpRezCostSurcharge: {
                    ...publicCorpRunRezSurcharge(view.run.corpRezCostSurcharge),
                  },
                }
              : {}),
            ...(view.run.eventApproachIceExposeBeforeRez
              ? { eventApproachIceExposeBeforeRez: true }
              : {}),
            ...(view.run.prohibitNoisyIcebreakers
              ? { prohibitNoisyIcebreakers: true }
              : {}),
            ...(view.run.nextEncounterNoBreakSubroutines === true
              ? { nextEncounterNoBreakSubroutines: true }
              : {}),
            ...(view.run.encounterTaxForFutureIce !== undefined
              ? { encounterTaxForFutureIce: view.run.encounterTaxForFutureIce }
              : {}),
            ...(view.run.noBreakSubroutinesActive === true
              ? { noBreakSubroutinesActive: true }
              : {}),
            ...(view.run.afterEncounterJackOut
              ? { afterEncounterJackOut: { ...view.run.afterEncounterJackOut } }
              : {}),
            ...(view.run.runnerCreditGainOnCorpRez !== undefined
              ? {
                  runnerCreditGainOnCorpRez: view.run.runnerCreditGainOnCorpRez,
                }
              : {}),
            ...(view.run.damagePreventionPool
              ? { damagePreventionPool: { ...view.run.damagePreventionPool } }
              : {}),
            successful: view.run.successful,
          },
        }
      : {}),
  };
}
