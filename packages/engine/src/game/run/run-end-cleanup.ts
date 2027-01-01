import { bindChoiceSource, isRunId } from "@netgrid/shared";
import { releaseRunDestinationLockOnSuccess } from "./run-destination-lock";
import { recordRunnerEndRunPairResult } from "./runner-end-run-pair";
import { addRunnerCausedBadPublicity } from "../../mechanics/runner-bad-publicity";
import { settleRunnerRunCreditRepayments } from "./run-end-credit-repayment";
import { recordRunEndOutcome } from "./run-end-damage";
import { queueHackCounterDecayForRunEnd } from "./hack-counter-run-end";
import { markUsedIcebreakersAfterEncounter } from "../../mechanics/encounter-icebreaker-counter";
import { ripCounterSinkRunEndThreshold } from "../../mechanics/runner-program-rip-counter-sink";
import { expireNextApproachRezDiscounts } from "../../mechanics/next-approach-rez-discount";
import { expirePreparedIceEncounters } from "../../ability-engine/prepared-ice-encounters";
import type {
  CardInstanceId,
  GameState,
  LegalAction,
  PlayerAction,
} from "@netgrid/shared";
import { recordSuccessfulRunnerTurnRun } from "../../mechanics/runner-turn-run-history";
import { icebreakerAbilitiesForDefinition } from "../../ability-engine/icebreaker-abilities";
import { executeHostedCreditAddition } from "../../ability-engine/hosted-credit-addition";
import { addHostedCreditsForEffect } from "../../ability-engine/card-implementation-effect-adapters";
import {
  addBrokenIceVirusCounterWithPrevention,
  publicBrokenIceDefinitionId,
  applyV181SuccessfulRunCounterTriggers,
  compactPurgeableRunnerVirusCounters,
  purgeableRunnerVirusCounterAmount,
  setPurgeableRunnerVirusCounterAmount,
  captureUnsuccessfulRunCreditRewards,
} from "./run-end-counter-triggers";
import type {
  ActiveRun,
  PostRunBridgeResult,
  RunDurationCleanupResult,
  RunEndDamageSummary,
  RunEndCleanupHost,
  RunEndCleanupResult,
  RunEndTagContinuation,
  RunnerTurnFlags,
  RunTemporaryCreditCleanupResult,
} from "./run-end-cleanup-contracts";
import {
  successfulRunEffectTargetMatches,
  successfulRunServerId,
} from "./run-server-identities";
import { validatedEncounterTemporaryTraceCreditRemainder } from "../trace/encounter-temporary-trace-credits";
import { finishCounterReserveEncounter } from "../../mechanics/ice-counter-reserve";
import { cleanupEncounterIceStrength } from "./encounter-ice-strength-cleanup";

import { settleDamagePreventionRunEndBreakerPenalties } from "./run-end-breaker-prevention-penalties";
import { resolveRunEndBreakerCreditAwards } from "./run-end-breaker-credit-awards";
import { recordRunSpendLimitSettlement } from "./run-spend-limit-receipt";
import { recordFortSequenceResult } from "./fort-sequence-result";
import { returnRunScopedHostedCredits } from "../payment/run-scoped-hosted-credits";
import { cleanupCurrentAccessProtection } from "../state/maintenance-state";
import { clearRunTrashCostModifiers } from "../../ability-engine/trash-cost-lifecycle";
import { discardRunAtGameEnd } from "../../mechanics/discard-run-at-game-end";

export function clearEncounterTemporaryTraceCredits(
  run: ActiveRun,
  legalAction?: LegalAction,
): void {
  const credits = run.encounterTemporaryTraceCredits;
  if (!credits) return;
  const returned = validatedEncounterTemporaryTraceCreditRemainder(credits);
  delete run.encounterTemporaryTraceCredits;
  if (legalAction) {
    legalAction.payload = {
      ...(legalAction.payload ?? {}),
      temporaryCreditsReturned: returned,
      temporaryTraceCreditsSourceDefinitionId: credits.sourceDefinitionId,
    };
  }
}

export function handleRunEndCleanup(
  host: RunEndCleanupHost,
  successful: boolean,
  legalAction?: LegalAction,
  tagContinuation?: RunEndTagContinuation,
): RunEndCleanupResult {
  // Ordering is part of the run-end contract: run markers and temporary
  // values must remain available while triggers and costs inspect them.
  const resumeAfterTag = tagContinuation !== undefined;
  const run = host.state.run;
  // A terminal action may already have discarded the run. Never start a
  // second mechanical completion; only clear a still-attached terminal run.
  if (host.state.winner) {
    if (run) discardRunAtGameEnd(host.state);
    return {
      handled: true,
      runWasSuccessful: successful,
      ...(run ? { serverId: run.attackedServerId, stateChanged: true } : {}),
    };
  }
  // Some printed effects succeed without opening a normal breach.
  if (!resumeAfterTag && run && successful)
    releaseRunDestinationLockOnSuccess(host.state, run, legalAction);
  if (!resumeAfterTag)
    markUsedIcebreakersAfterEncounter(host.state, legalAction);
  if (!resumeAfterTag && run)
    expirePreparedIceEncounters(host.state, legalAction);
  if (!resumeAfterTag && run)
    expireNextApproachRezDiscounts(host.state, undefined, legalAction);
  if (!resumeAfterTag) cleanupCurrentAccessProtection(host.state);
  if (!resumeAfterTag) clearRunTrashCostModifiers(host.state, legalAction);
  if (!resumeAfterTag && run)
    clearEncounterTemporaryTraceCredits(run, legalAction);
  if (!resumeAfterTag && run)
    cleanupEncounterIceStrength(
      host.state,
      legalAction,
      host.cleanup.trashEncounteredCorpIceForCountertrace,
    );
  if (!resumeAfterTag && run)
    finishCounterReserveEncounter(
      host.state,
      legalAction,
      host.trashInstalledIceByRule,
      host.trashTemporaryIceByRule,
    );
  if (!resumeAfterTag && run) {
    returnRunScopedHostedCredits(host.state, legalAction);
    resolveRunEndBreakerCreditAwards(host.state, legalAction);
    settleDamagePreventionRunEndBreakerPenalties(host.state, legalAction);
  }
  const fortBoundBreakerCounterAward =
    !resumeAfterTag && run
      ? applyFortBoundBreakerRunEndCounters(host, run, legalAction)
      : { handled: false };
  const temporaryDiscountedDerez =
    !resumeAfterTag && run
      ? derezTemporaryDiscountedRunIce(host, run, legalAction)
      : { handled: false };
  if (!resumeAfterTag && run && successful)
    applyV181SuccessfulRunCounterTriggers(host, run, legalAction);
  if (!resumeAfterTag && run && successful)
    host.followups.applySuccessfulRunEndCreditTriggers(legalAction);
  if (
    !resumeAfterTag &&
    run &&
    successful &&
    !host.state.runnerTurnFlags?.runnerEndRunPair
  )
    host.followups.applySuccessfulRunExtraRunFollowup(legalAction);
  if (!resumeAfterTag && run)
    applyRunEndVirusAccessTrashCounterRemoval(host, run, legalAction);
  if (!resumeAfterTag && run && successful) {
    const serverId = successfulRunServerId(run);
    recordSuccessfulRunnerTurnRun(host.state, serverId);
    const flags = host.runner.ensureTurnFlags();
    flags.successfulRunThisTurn = true;
    flags.lastSuccessfulRunServerId = serverId;
    if (serverId === "hq") flags.successfulHqRunThisTurn = true;
    if (serverId === "rd") flags.successfulRdRunThisTurn = true;
    if (
      (serverId === "hq" || serverId === "rd") &&
      (Math.max(0, Math.floor(run.liberatedBlackOpsAgendaCount ?? 0)) > 0 ||
        Math.max(0, Math.floor(run.trashedBlackOpsCount ?? 0)) > 0)
    ) {
      flags.blackOpsLiberatedOrTrashedDuringSuccessfulHqOrRdRunThisTurn = true;
    }
  }
  if (
    run &&
    applyBadPublicityRunAftermath(
      host,
      run,
      successful,
      legalAction,
      tagContinuation,
    )
  ) {
    return {
      handled: true,
      runWasSuccessful: successful,
      serverId: run.attackedServerId,
      ...(legalAction?.payload ? { resolvedPayload: legalAction.payload } : {}),
      stateChanged: true,
    };
  }
  const endTurnRunPair = run
    ? recordRunnerEndRunPairResult(host.state, run, successful, legalAction)
    : false;
  const sequenceRun = run
    ? applyMultiServerSuccessSequenceRunResult(
        host,
        run,
        successful,
        legalAction,
      )
    : { handled: false };
  const bonusRunOnFinish = run?.grantBonusRunOnFinish === true;
  const bonus =
    successful && run && successfulRunEffectTargetMatches(run)
      ? (run.pendingSuccessBonusCredits ?? 0)
      : 0;
  captureUnsuccessfulRunCreditRewards(host, run, successful);
  host.followups.cleanupDelayedSuccessfulRunTemporaryIce(run, legalAction);
  if (run) host.followups.resolveTestSpinRunEnd(run, legalAction);
  host.credits.gainRunner(bonus);
  let postRunBridge: PostRunBridgeResult = { handled: false };
  if (bonusRunOnFinish && !host.state.winner) {
    const flags = host.runner.ensureTurnFlags();
    // An installed success follow-up takes the sole decision, also when
    // the event that initiated this run would grant one on any finish.
    if (!flags.successfulRunExtraRunPending) {
      const source = run.successfulRunSourceDefinitionId;
      if (source === undefined) throw Error("run_end_bonus_source_missing");
      flags.runEndBonusRun = { sourceDefinitionId: source };
    }
    flags.bonusRunPending = true;
    postRunBridge = { handled: true, followupRunChoiceStarted: true };
  }
  const temporary = applyRunnerRunTemporaryCreditCleanupAndDamage(
    host,
    run,
    legalAction,
  );
  let spendCapShortfall;
  if (run && !host.state.winner) {
    spendCapShortfall = applyRunCreditSpendCapShortfall(host, run, legalAction);
    settleRunnerRunCreditRepayments(host, run, legalAction);
  }

  // Core damage or a repayment can have ended the game. Keep the actual
  // receipts and stop before opening another effect or consuming action debt.
  if (host.state.winner) {
    if (host.state.run) discardRunAtGameEnd(host.state);
  } else {
    const deferDebt = endTurnRunPair || sequenceRun.deferActionDebtConsumption === true;
    if (run) queueHackCounterDecayForRunEnd(host.state);
    if (!run || !applyRunEndTrashUsedBreakers(host, run, legalAction, deferDebt).handled)
      finalizeRunEndCleanup(host, deferDebt, legalAction);
  }
  return {
    handled: true,
    runWasSuccessful: successful,
    ...(run ? { serverId: run.attackedServerId } : {}),
    ...(temporary.returnedTemporaryCredits !== undefined
      ? { returnedTemporaryCredits: temporary.returnedTemporaryCredits }
      : {}),
    ...(temporary.damageAmount !== undefined
      ? { damageAmount: temporary.damageAmount }
      : {}),
    ...(temporary.damageType !== undefined
      ? { damageType: temporary.damageType }
      : {}),
    ...(temporary.unpreventableDamage !== undefined
      ? { unpreventableDamage: temporary.unpreventableDamage }
      : {}),
    ...(spendCapShortfall?.handled
      ? {
          runCreditSpendCapShortfall: spendCapShortfall.shortfall,
          lostCredits: spendCapShortfall.lostCredits,
        }
      : {}),
    ...(postRunBridge.followupRunChoiceStarted !== undefined
      ? { followupRunChoiceStarted: postRunBridge.followupRunChoiceStarted }
      : {}),
    ...(temporaryDiscountedDerez.derezCardIds
      ? { derezCardIds: temporaryDiscountedDerez.derezCardIds }
      : {}),
    ...(fortBoundBreakerCounterAward.placedCounters !== undefined
      ? { placedCounters: fortBoundBreakerCounterAward.placedCounters }
      : {}),

    ...(legalAction?.payload ? { resolvedPayload: legalAction.payload } : {}),
    stateChanged: true,
  };
}

export function applyRunEndVirusAccessTrashCounterRemoval(
  host: RunEndCleanupHost,
  run: ActiveRun,
  legalAction?: LegalAction,
): void {
  const uses = run.virusAccessTrashCounterUses ?? [];
  if (uses.length === 0) return;
  const corpCounters = host.state.purgeableRunnerVirusCounters?.corp;
  if (!corpCounters)
    throw new Error("Run-end virus access-trash counters are missing.");
  for (const use of uses) {
    const before = purgeableRunnerVirusCounterAmount(
      corpCounters,
      use.counterType,
    );
    const removed = Math.min(before, use.removeAtRunEnd);
    setPurgeableRunnerVirusCounterAmount(
      corpCounters,
      use.counterType,
      before - removed,
    );
    if (legalAction) {
      legalAction.payload = {
        ...(legalAction.payload ?? {}),
        proteusRunnerVirusFreeTrashCounterType: use.counterType,
        garbageCountersSpent: removed,
        garbageCountersAfter: before - removed,
        garbageCounterRemovalSourceDefinitionId: use.sourceDefinitionId,
      };
    }
  }
  compactPurgeableRunnerVirusCounters(host.state);
}

export function recordRunEndTrashBreakerUsage(
  host: RunEndCleanupHost,
  breakerId: CardInstanceId,
): void {
  const run = host.state.run;
  if (!run || !host.state.runner.rig.programs.includes(breakerId)) return;
  if (!host.ice.icebreakerHasSpecial(breakerId, "run_end_trash_source_if_used"))
    return;
  const usedBreakerIds = run.runEndTrashUsedBreakerIdsThisRun ?? [];
  run.runEndTrashUsedBreakerIdsThisRun = [...usedBreakerIds, breakerId];
}

export function applyRunEndTrashUsedBreakers(
  host: RunEndCleanupHost,
  run: ActiveRun,
  legalAction?: LegalAction,
  deferActionDebtConsumption = false,
): RunDurationCleanupResult {
  const usedBreakerIds = run.runEndTrashUsedBreakerIdsThisRun ?? [];
  const ripThresholdIds = host.state.runner.rig.programs.filter(
    (source) =>
      !usedBreakerIds.includes(source) &&
      ripCounterSinkRunEndThreshold(host.state, source) !== undefined,
  );
  if (usedBreakerIds.length + ripThresholdIds.length === 0)
    return { handled: false };
  if (!legalAction)
    throw new Error(
      "Run-End-Programmtrash benötigt eine LegalAction für Prevention und Replay.",
    );
  host.state.pendingRunEndTrashContinuation ??= {
    runId: run.runId,
    deferActionDebtConsumption,
    remainingSourceCardIds: [...usedBreakerIds, ...ripThresholdIds],
    effectCount: usedBreakerIds.length,
    preventedOrReplacedCount: 0,
    trashedDefinitionIds: [],
  };
  return continueRunEndTrashUsedBreakers(host, legalAction);
}

export function resumeRunEndTrashUsedBreakers(
  host: RunEndCleanupHost,
  legalAction: LegalAction,
): RunDurationCleanupResult {
  if (host.state.pendingChoice || host.state.eventModificationWindow)
    throw new Error("Das Run-End-Programmtrash-Fenster ist noch offen.");
  const result = continueRunEndTrashUsedBreakers(host, legalAction);
  if (!result.suspended) {
    const continuation = host.state.pendingRunEndTrashContinuation;
    if (continuation)
      throw new Error("Run-End-Programmtrash-Fortsetzung wurde nicht beendet.");
  }
  return result;
}

function continueRunEndTrashUsedBreakers(
  host: RunEndCleanupHost,
  legalAction: LegalAction,
): RunDurationCleanupResult {
  const continuation = host.state.pendingRunEndTrashContinuation;
  const run = host.state.run;
  if (!continuation || !run || continuation.runId !== run.runId)
    throw new Error("Run-End-Programmtrash-Fortsetzung passt nicht zum Run.");

  recordCompletedRunEndTrashEffect(host, continuation, legalAction);
  while (continuation.remainingSourceCardIds.length > 0) {
    const breakerId = continuation.remainingSourceCardIds.shift();
    if (!breakerId) break;
    if (!host.state.runner.rig.programs.includes(breakerId)) continue;
    const ripThresholdCount = ripCounterSinkRunEndThreshold(
      host.state,
      breakerId,
    );
    if (
      ripThresholdCount === undefined &&
      !host.ice.icebreakerHasSpecial(breakerId, "run_end_trash_source_if_used")
    )
      continue;
    const definitionId = host.cards.definitionFor(breakerId).id;
    continuation.activeSourceCardId = breakerId;
    continuation.activeSourceDefinitionId = definitionId;
    if (ripThresholdCount !== undefined)
      continuation.activeRipThresholdCount = ripThresholdCount;
    const resolution = host.cleanup.resolveRunnerInstalledProgramTrash(
      breakerId,
      ripThresholdCount === undefined
        ? `run_end_trash_source_if_used:${breakerId}`
        : `run_end_rip_counter_threshold:${breakerId}`,
      legalAction,
    );
    if (resolution.suspended) {
      if (ripThresholdCount === undefined)
        legalAction.payload = {
          ...(legalAction.payload ?? {}),
          v1922RunnerProgramAbility: "run_end_trash_used_breaker",
          runEndTrashEffectCount: continuation.effectCount,
          runEndTrashEffectsRemaining:
            continuation.remainingSourceCardIds.filter((id) =>
              (run.runEndTrashUsedBreakerIdsThisRun ?? []).includes(id),
            ).length + 1,
        };
      return { handled: true, suspended: true };
    }
    recordCompletedRunEndTrashEffect(host, continuation, legalAction);
  }

  const trashedDefinitionIds = continuation.trashedDefinitionIds;
  if (continuation.effectCount > 0)
    legalAction.payload = {
      ...(legalAction.payload ?? {}),
      v1922RunnerProgramAbility: "run_end_trash_used_breaker",
      runEndTrashEffectCount: continuation.effectCount,
      runEndTrashPreventedOrReplacedCount:
        continuation.preventedOrReplacedCount,
      trashedCount: trashedDefinitionIds.length,
      trashedCardDefinitionId: trashedDefinitionIds[0] ?? "",
      publicRevealDefinitionIds: trashedDefinitionIds.join(","),
    };
  const deferred = continuation.deferActionDebtConsumption;
  delete host.state.pendingRunEndTrashContinuation;
  finalizeRunEndCleanup(host, deferred, legalAction);
  return { handled: true };
}

function recordCompletedRunEndTrashEffect(
  host: RunEndCleanupHost,
  continuation: NonNullable<GameState["pendingRunEndTrashContinuation"]>,
  legalAction: LegalAction,
): void {
  const sourceCardId = continuation.activeSourceCardId;
  const sourceDefinitionId = continuation.activeSourceDefinitionId;
  if (!sourceCardId || !sourceDefinitionId) return;
  const trashed = (host.state.runner.heap ?? []).includes(sourceCardId);
  const ripThresholdCount = continuation.activeRipThresholdCount;
  if (ripThresholdCount !== undefined) {
    const sourceTitle = host.cards.definitionFor(sourceCardId).title;
    legalAction.resolvedEffects = [
      ...(legalAction.resolvedEffects ?? []),
      {
        effectId: `run_end_rip_counter_threshold:${sourceCardId}`,
        kind: "trash_card",
        visibility: "public",
        side: "runner",
        reason: "run_end_rip_counter_threshold",
        sourceDefinitionId,
        sourceTitle,
        cardDefinitionId: sourceDefinitionId,
        cardTitle: sourceTitle,
        sourceTrashed: trashed,
        cardsTrashed: trashed ? 1 : 0,
        amount: ripThresholdCount,
      },
    ];
    delete continuation.activeRipThresholdCount;
  } else if (trashed) {
    continuation.trashedDefinitionIds.push(sourceDefinitionId);
  } else {
    continuation.preventedOrReplacedCount += 1;
  }
  delete continuation.activeSourceCardId;
  delete continuation.activeSourceDefinitionId;
}

function finalizeRunEndCleanup(
  host: RunEndCleanupHost,
  deferActionDebtConsumption: boolean,
  legalAction?: LegalAction,
): void {
  resetBreakerStrength(host.state);
  delete host.state.run;
  host.state.phase = "runner_action_phase";
  host.state.timingPoint = "runner_action.main";
  host.state.activeSide = "runner";
  if (!deferActionDebtConsumption)
    host.runner.consumeFutureActionDebt(legalAction);
  host.cleanup.cleanupEmptyRemotes();
}

export function applyRunCreditSpendCapShortfall(
  host: RunEndCleanupHost,
  run: ActiveRun,
  legalAction?: LegalAction,
): { handled: boolean; shortfall: number; lostCredits: number } {
  const cap = run.runCreditSpendCap;
  if (!cap) return { handled: false, shortfall: 0, lostCredits: 0 };
  const announced = Math.max(0, Math.floor(cap.announcedSpendCap ?? 0));
  const spent = Math.max(0, Math.floor(cap.spentDuringRun ?? 0));
  const shortfall = Math.max(0, announced - spent);
  const lostCredits = Math.min(
    shortfall,
    Math.max(0, host.state.runner.credits),
  );
  if (lostCredits > 0) host.state.runner.credits -= lostCredits;
  recordRunSpendLimitSettlement(host.state, {
    runId: run.runId, serverId: run.attackedServerId, sourceDefinitionId: cap.sourceDefinitionId,
    announced, spent, shortfall, lostCredits,
  });
  if (legalAction)
    legalAction.payload = { ...legalAction.payload, runnerCreditsAfter: host.state.runner.credits };
  return { handled: true, shortfall, lostCredits };
}

export function applyBadPublicityRunAftermath(
  host: RunEndCleanupHost,
  run: ActiveRun,
  successful: boolean,
  legalAction?: LegalAction,
  tagContinuation?: RunEndTagContinuation,
): boolean {
  const resumeAfterTag = tagContinuation !== undefined;
  const aftermath = run.badPublicityRunAftermath;
  if (!aftermath) return false;
  let badPublicityAdded = 0;
  if (aftermath.kind === "successful_run_counted_subtypes") {
    if (!successful) return false;
    if (tagContinuation && tagContinuation.receivedTags === undefined)
      throw Error("run_end_tag_receipt_missing");
    let tagsAdded = tagContinuation ? tagContinuation.receivedTags! : aftermath.runnerTagsOnSuccess;
    if (!resumeAfterTag) {
      if (!legalAction)
        throw new Error("Run-end Add-Tag braucht eine LegalAction.");
      host.state.pendingAddTagContinuation = {
        kind: "run_end_cleanup",
        runId: run.runId,
        successful,
        runnerTagsBefore: host.state.runner.tags,
      };
      if (
        host.tags.addRunnerTagsWithPrevention(
          legalAction,
          tagsAdded,
          String(aftermath.sourceDefinitionId),
        )
      ) {
        legalAction.payload = {
          ...(legalAction.payload ?? {}),
          liveNewsFeedEncounteredBlackIceCount: Math.max(
            0,
            Math.floor(run.encounteredBlackIceCount ?? 0),
          ),
          liveNewsFeedRezzedBlackOpsCount: Math.max(
            0,
            Math.floor(run.rezzedBlackOpsCount ?? 0),
          ),
          liveNewsFeedLiberatedBlackOpsAgendaCount: Math.max(
            0,
            Math.floor(run.liberatedBlackOpsAgendaCount ?? 0),
          ),
        };
        return true;
      }
      const runnerTagsBefore =
        host.state.pendingAddTagContinuation.runnerTagsBefore;
      delete host.state.pendingAddTagContinuation;
      tagsAdded = Math.max(0, host.state.runner.tags - runnerTagsBefore);
    }
    badPublicityAdded =
      Math.max(0, Math.floor(run.encounteredBlackIceCount ?? 0)) *
        aftermath.badPublicityPerEncounteredIceSubtype.amount +
      Math.max(0, Math.floor(run.rezzedBlackOpsCount ?? 0)) *
        aftermath.badPublicityPerRezzedCardSubtype.amount +
      Math.max(0, Math.floor(run.liberatedBlackOpsAgendaCount ?? 0)) *
        aftermath.badPublicityPerLiberatedAgendaSubtype.amount;
    if (legalAction) {
      if (tagsAdded > 0) recordRunEndOutcome(host.state, legalAction, {
        runEndTagSourceDefinitionId: aftermath.sourceDefinitionId,
      });
      legalAction.payload = {
        ...(legalAction.payload ?? {}),
        tagsAdded,
        runnerTagsAfter: host.state.runner.tags,
        liveNewsFeedEncounteredBlackIceCount: Math.max(
          0,
          Math.floor(run.encounteredBlackIceCount ?? 0),
        ),
        liveNewsFeedRezzedBlackOpsCount: Math.max(
          0,
          Math.floor(run.rezzedBlackOpsCount ?? 0),
        ),
        liveNewsFeedLiberatedBlackOpsAgendaCount: Math.max(
          0,
          Math.floor(run.liberatedBlackOpsAgendaCount ?? 0),
        ),
      };
    }
  } else {
    badPublicityAdded =
      Math.max(0, Math.floor(run.trashedAdvertisementCount ?? 0)) *
      aftermath.badPublicityPerTrashedCardSubtype.amount;
    if (legalAction) {
      legalAction.payload = {
        ...(legalAction.payload ?? {}),
        subliminalCorruptionTrashedAdvertisementCount: badPublicityAdded,
      };
    }
  }
  if (badPublicityAdded <= 0) return false;
  const before = host.state.corp.badPublicity;
  badPublicityAdded = addRunnerCausedBadPublicity(
    host.state,
    badPublicityAdded,
    aftermath.sourceDefinitionId,
  );
  if (badPublicityAdded === 0) return false;
  if (legalAction) {
    legalAction.payload = {
      ...(legalAction.payload ?? {}),
      // Keep the action's own source. The run aftermath identifies its source on the effect.
      ...(legalAction.payload?.sourceDefinitionId === undefined
        ? { sourceDefinitionId: aftermath.sourceDefinitionId } : {}),
      badPublicityAdded:
        Math.max(
          0,
          Math.floor(Number(legalAction.payload?.badPublicityAdded ?? 0)),
        ) + badPublicityAdded,
      corpBadPublicityBefore:
        typeof legalAction.payload?.corpBadPublicityBefore === "number"
          ? legalAction.payload.corpBadPublicityBefore
          : before,
      corpBadPublicityAfter: host.state.corp.badPublicity,
    };
    legalAction.resolvedEffects = [
      ...(legalAction.resolvedEffects ?? []),
      {
        effectId: `${run.runId}.${aftermath.sourceCardId}.bad_publicity_after_run`,
        kind: "add_bad_publicity",
        visibility: "public",
        side: "corp",
        amount: badPublicityAdded,
        reason: aftermath.kind,
        sourceDefinitionId: aftermath.sourceDefinitionId,
        sourceTitle: aftermath.sourceTitle,
      },
    ];
  }
  return false;
}

export function resumeRunEndCleanupAfterTagPrevention(
  host: RunEndCleanupHost,
  legalAction: LegalAction,
): RunEndCleanupResult {
  const continuation = host.state.pendingAddTagContinuation;
  const run = host.state.run;
  if (
    !continuation ||
    continuation.kind !== "run_end_cleanup" ||
    !run ||
    run.runId !== continuation.runId
  )
    throw new Error("Die Run-end-Tag-Fortsetzung ist veraltet.");
  if (host.state.pendingChoice || host.state.eventModificationWindow)
    throw new Error("Das Add-Tag-Fenster ist noch nicht abgeschlossen.");
  delete host.state.pendingAddTagContinuation;
  return handleRunEndCleanup(
    host,
    continuation.successful,
    legalAction,
    continuation,
  );
}

export function applyMultiServerSuccessSequenceRunResult(
  host: RunEndCleanupHost,
  run: ActiveRun,
  successful: boolean,
  legalAction?: LegalAction,
): { handled: boolean; deferActionDebtConsumption?: boolean } {
  const sequence = run.activeSequence;
  if (!sequence) return { handled: false };
  // Pirate Broadcast carries one attempt per fort, not a successful access
  // at whichever fort a redirect leaves. Keep the two identities separate.
  const attemptedServerId =
    run.activeSequenceRedirectedFromServerId ?? run.attackedServerId;
  const result = {
    sourceDefinitionId: sequence.sourceDefinitionId,
    attemptedServerId,
    attackedServerId: run.attackedServerId,
    runId: run.runId,
    runSuccessful: successful,
  };
  const attemptedFortSucceeded =
    successful && attemptedServerId === run.attackedServerId;
  const successfulServerIds = attemptedFortSucceeded
    ? [...sequence.successfulServerIds, attemptedServerId]
    : sequence.successfulServerIds;
  const anyUnsuccessful = sequence.anyUnsuccessful || !attemptedFortSucceeded;
  const remainingPendingServerIds = sequence.pendingServerIds.filter(
    (serverId) => serverId !== attemptedServerId,
  );
  if (remainingPendingServerIds.length > 0) {
    replacePendingSequence(host.runner.ensureTurnFlags(), {
      ...sequence,
      pendingServerIds: remainingPendingServerIds,
      successfulServerIds,
      anyUnsuccessful,
    });
    recordFortSequenceResult(host.state, {
      ...result,
      stage: "pending",
      remaining: remainingPendingServerIds.length,
      nextServerId: remainingPendingServerIds[0]!,
      anyUnsuccessful,
    });
    if (legalAction) {
      legalAction.payload = {
        ...(legalAction.payload ?? {}),
        multiServerSuccessSequenceRunSuccessful: attemptedFortSucceeded,
        multiServerSuccessSequenceAnyUnsuccessful: anyUnsuccessful,
        multiServerSuccessSequencePendingServerCount:
          remainingPendingServerIds.length,
      };
    }
    return { handled: true, deferActionDebtConsumption: true };
  }
  removePendingSequence(host.runner.ensureTurnFlags(), sequence);
  if (anyUnsuccessful) {
    if (host.runner.addFutureActionDebt) {
      host.runner.addFutureActionDebt(1);
    } else {
      const flags = host.runner.ensureTurnFlags();
      flags.forgoNextActionsPending =
        Math.max(0, Math.floor(flags.forgoNextActionsPending ?? 0)) + 1;
    }
    recordFortSequenceResult(host.state, { ...result, stage: "failed", actionDebtAdded: 1 });
    if (legalAction) {
      legalAction.payload = {
        ...(legalAction.payload ?? {}),
        multiServerSuccessSequenceComplete: true,
        multiServerSuccessSequenceFailed: true,
        multiServerSuccessSequenceAnyUnsuccessful: true,
        actionDebtAdded: 1,
      };
    }
    return { handled: true, deferActionDebtConsumption: true };
  }
  if (!host.runner.awardEventAgendaPoint)
    throw new Error("Runner-Agenda-Punkt-Callback fehlt.");
  host.runner.awardEventAgendaPoint(
    sequence.sourceCardId,
    sequence.sourceDefinitionId,
    legalAction,
  );
  recordFortSequenceResult(host.state, { ...result, stage: "scored", agendaPoints: 1 });
  if (legalAction) {
    legalAction.payload = {
      ...(legalAction.payload ?? {}),
      multiServerSuccessSequenceComplete: true,
      multiServerSuccessSequenceSuccessfulServerCount:
        successfulServerIds.length,
    };
  }
  return { handled: true };
}

export function replacePendingSequence(
  flags: RunnerTurnFlags,
  nextSequence: NonNullable<ActiveRun["activeSequence"]>,
): void {
  flags.pendingSequences = [
    ...(flags.pendingSequences ?? []).filter(
      (sequence) => !samePendingSequenceSource(sequence, nextSequence),
    ),
    nextSequence,
  ];
}

export function removePendingSequence(
  flags: RunnerTurnFlags,
  sequenceToRemove: NonNullable<ActiveRun["activeSequence"]>,
): void {
  flags.pendingSequences = (flags.pendingSequences ?? []).filter(
    (sequence) => !samePendingSequenceSource(sequence, sequenceToRemove),
  );
  if (flags.pendingSequences.length === 0) delete flags.pendingSequences;
}

export function samePendingSequenceSource(
  left: NonNullable<RunnerTurnFlags["pendingSequences"]>[number],
  right: NonNullable<ActiveRun["activeSequence"]>,
): boolean {
  return (
    left.kind === right.kind &&
    left.sourceCardId === right.sourceCardId &&
    left.sourceDefinitionId === right.sourceDefinitionId
  );
}

export function recordFortBoundBreakerUsage(
  host: RunEndCleanupHost,
  breakerId: CardInstanceId,
  awardsRunEndCounter: boolean,
): void {
  const run = host.state.run;
  if (!run) return;
  const instance = host.cards.cardInstanceFor(breakerId);
  const resetsOnFortChange = icebreakerAbilitiesForDefinition(
    host.cards.definitionFor(breakerId),
  ).some((ability) =>
    ability.onUseEffects?.some(
      (effect) => effect.kind === "reset_source_counter_on_fort_change",
    ),
  );
  if (resetsOnFortChange) {
    if (
      instance.selectedServerId &&
      instance.selectedServerId !== run.attackedServerId
    )
      host.counters.setCardCounter(breakerId, "power", 0);
    host.state.cardInstances[breakerId] = {
      ...host.cards.cardInstanceFor(breakerId),
      selectedServerId: run.attackedServerId,
    };
  }
  if (!awardsRunEndCounter) return;
  const usedBreakerIds = run.runEndCounterAwardBreakerIds ?? [];
  if (!usedBreakerIds.includes(breakerId)) usedBreakerIds.push(breakerId);
  run.runEndCounterAwardBreakerIds = usedBreakerIds;
}

export function resolveBrokenIceVirusCounterChoice(
  host: RunEndCleanupHost,
  legalAction: LegalAction,
  playerAction: PlayerAction,
): void {
  const choice = host.state.pendingChoice;
  const pending = host.state.pendingBrokenIceVirusCounterChoice;
  if (
    !choice ||
    !pending ||
    choice.source !==
      bindChoiceSource("broken_ice.virus_counter", {
        stateVersion: choice.stateVersion,
      })
  )
    throw new Error("Es ist keine Broken-ICE-Virus-Counter-Choice offen.");
  if (pending.counterType !== "pattel")
    throw new Error("Der Broken-ICE-Virus-Counter-Typ ist ungueltig.");
  if (!isRunId(pending.runId))
    throw Error("installed_ice_virus_counter_run_binding_invalid");
  const selectedIds = host.choices.selectedChoiceIds(
    playerAction.selectedChoices,
  );
  if (selectedIds.length !== pending.sources.length)
    throw new Error("Für jede Pattel's-Virus-Quelle fehlt genau ein Ziel.");
  const optionsById = new Map(
    choice.options.map((candidate) => [candidate.id, candidate]),
  );
  const amountBySource = new Map(
    pending.sources.map((source) => [source.sourceCardId, source.amount]),
  );
  const assignments = selectedIds.map((selectedId) => {
    const option = optionsById.get(selectedId);
    const sourceCardId = option?.metadata?.sourceCardInstanceId;
    const targetIceId = option?.metadata?.targetCardInstanceId;
    if (
      typeof sourceCardId !== "string" ||
      typeof targetIceId !== "string" ||
      option?.value !== targetIceId ||
      !amountBySource.has(sourceCardId as CardInstanceId) ||
      !pending.targetIceIds.includes(targetIceId as CardInstanceId) ||
      !host.state.cardInstances[targetIceId]
    )
      throw new Error("Die Broken-ICE-Virus-Counter-Auswahl ist ungueltig.");
    return {
      sourceCardId: sourceCardId as CardInstanceId,
      targetIceId: targetIceId as CardInstanceId,
      amount: amountBySource.get(sourceCardId as CardInstanceId)!,
    };
  });
  if (
    new Set(assignments.map((entry) => entry.sourceCardId)).size !==
    pending.sources.length
  )
    throw new Error("Eine Pattel's-Virus-Quelle wurde mehrfach zugewiesen.");
  delete host.state.pendingChoice;
  delete host.state.pendingBrokenIceVirusCounterChoice;
  let added = 0;
  for (const assignment of assignments)
    added += addBrokenIceVirusCounterWithPrevention(
      host, pending.runId, assignment.sourceCardId, assignment.targetIceId,
      assignment.amount, legalAction,
    );
  const targetDefinitionIds = assignments.map(
    (assignment) => publicBrokenIceDefinitionId(host.state, assignment.targetIceId),
  );
  legalAction.payload = {
    ...(legalAction.payload ?? {}),
    abilityId: "broken_ice_virus_counter",
    brokenIceVirusCounterAdded: added,
    ...(targetDefinitionIds[0] === undefined ? {} : { targetCardDefinitionId: targetDefinitionIds[0] }),
    ...(targetDefinitionIds.every(id => id !== undefined) ? { targetCardDefinitionIds: targetDefinitionIds.join(",") } : {}),
    brokenIceVirusCounterAssignmentCount: assignments.length,
    remainingCounters: [
      ...new Set(assignments.map((entry) => entry.targetIceId)),
    ].reduce(
      (sum, targetIceId) =>
        sum + host.counters.cardCounter(targetIceId, "pattel"),
      0,
    ),
    choiceVisibility: "public",
  };
}

export function resetBreakerStrength(state: GameState): void {
  if (state.run?.breakerState) {
    for (const [id, modifiers] of Object.entries(
      state.run.breakerState.strengthModifiersByBreakerInstanceId,
    )) {
      state.run.breakerState.strengthModifiersByBreakerInstanceId[id] =
        modifiers?.filter((m) => m.duration !== "current_encounter");
    }
  }
  for (const id of state.runner.rig.programs) {
    const instance = state.cardInstances[id];
    if (!instance) throw new Error(`CardInstance fehlt: ${id}`);
    state.cardInstances[id] = { ...instance, strengthModifier: 0 };
  }
}

export function applyRunnerRunTemporaryCreditCleanupAndDamage(
  host: RunEndCleanupHost,
  run: ActiveRun | undefined,
  legalAction?: LegalAction,
): RunTemporaryCreditCleanupResult {
  if (!run) return { handled: false };
  const runTemporaryCredits = run.runnerRunTemporaryCredits;
  const corpRunTemporaryCredits = run.corpRunTemporaryCredits;
  const unpreventableCoreDamage = run.unpreventableCoreDamageAtRunEnd;
  if (
    !runTemporaryCredits &&
    !corpRunTemporaryCredits &&
    !unpreventableCoreDamage
  )
    return { handled: false };
  const unusedTemporaryCredits = runTemporaryCredits?.remaining ?? 0;
  const unusedCorpTemporaryCredits = Math.max(
    0,
    Math.floor(corpRunTemporaryCredits?.remaining ?? 0),
  );
  if (unusedCorpTemporaryCredits > 0)
    host.state.corp.credits = Math.max(
      0,
      host.state.corp.credits - unusedCorpTemporaryCredits,
    );
  let damageSummary: RunEndDamageSummary | undefined;
  if (unpreventableCoreDamage && unpreventableCoreDamage.amount > 0) {
    damageSummary = host.damage.dealUnpreventableCoreDamage(
      run,
      unpreventableCoreDamage.sourceDefinitionId,
      unpreventableCoreDamage.amount,
    );
    const { sourceDefinitionId } = unpreventableCoreDamage;
    const { amount, cardsTrashed, flatline, runnerGripBefore, runnerGripAfter,
      coreDamageAfter, runnerMaxHandSizeAfter } = damageSummary;
    recordRunEndOutcome(host.state, legalAction, {
      runEndCoreDamage: {
        runId: run.runId,
        serverId: run.attackedServerId,
        sourceDefinitionId, amount, cardsTrashed, flatline,
        ...(runnerGripBefore !== undefined ? { runnerGripBefore } : {}),
        ...(runnerGripAfter !== undefined ? { runnerGripAfter } : {}),
        ...(coreDamageAfter !== undefined ? { coreDamageAfter } : {}),
        ...(runnerMaxHandSizeAfter !== undefined ? { runnerMaxHandSizeAfter } : {}),
        ...(runTemporaryCredits?.sourceDefinitionId === sourceDefinitionId
          ? { returnedCredits: unusedTemporaryCredits } : {}),
      },
    });
  }
  if (legalAction) {
    legalAction.payload = {
      ...(legalAction.payload ?? {}),
      ...(runTemporaryCredits
        ? {
            temporaryRunCreditsReturned: unusedTemporaryCredits,
            temporaryRunCreditsRemaining: 0,
          }
        : {}),
      ...(corpRunTemporaryCredits
        ? {
            corpTemporaryRunCreditsReturned: unusedCorpTemporaryCredits,
            corpTemporaryRunCreditsRemaining: 0,
            corpCreditsAfter: host.state.corp.credits,
          }
        : {}),
    };
  }
  return {
    handled: true,
    ...(runTemporaryCredits
      ? { returnedTemporaryCredits: unusedTemporaryCredits }
      : {}),
    ...(damageSummary
      ? {
          damageAmount: damageSummary.amount,
          damageType: damageSummary.damageType,
          unpreventableDamage: true,
        }
      : {}),
    ...(legalAction?.payload ? { resolvedPayload: legalAction.payload } : {}),
  };
}

export function derezTemporaryDiscountedRunIce(
  host: RunEndCleanupHost,
  run: ActiveRun,
  legalAction?: LegalAction,
): RunDurationCleanupResult {
  const iceIds = [...new Set(run.temporaryDiscountedRezzedIceIds ?? [])].sort();
  const derezCardIds: CardInstanceId[] = [];
  for (const iceId of iceIds) {
    const instance = host.state.cardInstances[iceId];
    if (!instance?.rezzed) continue;
    if (
      instance.zone.side !== "corp" ||
      instance.zone.zone !== "serverIce" ||
      instance.zone.serverId !== run.attackedServerId
    )
      continue;
    host.state.cardInstances[iceId] = {
      ...host.cards.withoutVariableIceState(instance),
      faceup: false,
      rezzed: false,
    };
    derezCardIds.push(iceId);
  }
  if (derezCardIds.length > 0 && legalAction) {
    legalAction.payload = {
      ...(legalAction.payload ?? {}),
      temporaryDiscountedRunEndDerez: true,
      derezzedCount: derezCardIds.length,
    };
  }
  return {
    handled: derezCardIds.length > 0,
    ...(derezCardIds.length > 0 ? { derezCardIds } : {}),
  };
}

export function applyFortBoundBreakerRunEndCounters(
  host: RunEndCleanupHost,
  run: ActiveRun,
  legalAction?: LegalAction,
): RunDurationCleanupResult {
  const usedBreakerIds = run.runEndCounterAwardBreakerIds?.slice().sort() ?? [];
  let placedCounters = 0;
  for (const breakerId of usedBreakerIds) {
    const instance = host.state.cardInstances[breakerId];
    if (!instance || !host.state.runner.rig.programs.includes(breakerId))
      continue;
    const definition = host.cards.definitionFor(breakerId);
    const abilities = icebreakerAbilitiesForDefinition(definition);
    const awards = abilities.flatMap(
      (ability) => ability.onSuccessfulBreakEffects ?? [],
    );
    const award = awards[0];
    if (!award) continue;
    if (
      !Number.isSafeInteger(award.amount) ||
      award.amount <= 0 ||
      awards.some(
        (entry) =>
          entry.counterType !== award.counterType ||
          entry.amount !== award.amount,
      )
    )
      throw new Error("run_end_source_counter_award_invalid");
    if (
      abilities.some((ability) =>
        ability.onUseEffects?.some(
          (effect) => effect.kind === "reset_source_counter_on_fort_change",
        ),
      )
    )
      host.state.cardInstances[breakerId] = {
        ...host.cards.cardInstanceFor(breakerId),
        selectedServerId: run.attackedServerId,
      };
    if (award.counterType === "bit") {
      const result = executeHostedCreditAddition(
        host.state,
        {
          sourceCardId: breakerId,
          sourceDefinitionId: definition.id,
          sourceTitle: definition.title,
          controller: "runner",
          reason: "run_end",
          addHostedCredits: (id, amount) =>
            addHostedCreditsForEffect(
              {
                addCardCounter: (_state, cardId, type, count) =>
                  host.counters.addCardCounter(cardId, type, count),
                cardCounter: (_state, cardId, type) =>
                  host.counters.cardCounter(cardId, type),
              },
              host.state,
              id,
              amount,
            ),
        },
        {
          kind: "add_hosted_credits",
          target: "source",
          amount: award.amount,
          visibility: "public",
        },
        0,
      );
      if (legalAction)
        legalAction.resolvedEffects = [
          ...(legalAction.resolvedEffects ?? []),
          ...result.resolvedEffects,
        ];
    } else {
      host.counters.addCardCounter(breakerId, award.counterType, award.amount);
    }
    placedCounters += award.amount;
  }
  return {
    handled: placedCounters > 0,
    ...(placedCounters > 0 ? { placedCounters } : {}),
  };
}

export type {
  PostRunBridgeResult,
  RunDurationCleanupResult,
  RunEndAftermathResult,
  RunEndCleanupHost,
  RunEndCleanupResult,
  RunTemporaryCreditCleanupResult,
} from "./run-end-cleanup-contracts";
