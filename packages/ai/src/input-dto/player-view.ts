import { sanitizeRunnerTraceExitQuote } from "../actions/runner-trace-exit-facts";
import { sanitizeRunnerAccessAgendaImpactQuote } from "../actions/runner-access-agenda-impact-facts";
import { conditionalBreakerStrengthsForIce } from "../actions/conditional-icebreaker-strength-quote";
import { validPostPassCounterPreparation } from "../actions/post-pass-counter-preparation";
import { sanitizeRunnerTraceSupportQuote } from "../actions/runner-trace-support-quote";
import { sanitizeRunnerTagReceiptDamageQuote } from "../actions/runner-tag-receipt-quote";
import { deferredNormalAdvanceActions } from "../actions/normal-advance-actions";
import {
  type VisibleTraceStartReactionQuote,
  isRunId,
  RUNNER_FORT_ICE_TRASH_QUOTE_SCHEMA_VERSION,
  type CorpPunishRouteQuoteSet,
  type LegalAction,
  type PlayerView,
  type PublicGameEvent,
} from "@netgrid/shared";
import { validCorpInstalledDrawQuote } from "../actions/corp-installed-draw-quote";
import { validCorpScoreCreditGainQuote } from "../actions/corp-score-credit-gain";
import { sanitizeCurrentCorpPunishQuoteSet } from "../corp/punish/punish-route-quote-sanitizer";
import { isNonNegativeSafeInteger } from "./values";
import {
  sanitizeVisibleCard,
  sanitizeVisibleCardWithOptions,
} from "./visible-card";
import { sanitizeVisibleChoiceRequest } from "./choice";
import { sanitizeRunnerRunContinuationBoard } from "./continuation-board";
import { sanitizeAction } from "./legal-action";
import { sanitizeServers } from "./servers";

export function sanitizePlayerView(
  view: PlayerView,
  publicEvents: PublicGameEvent[],
  startReactionQuote?: VisibleTraceStartReactionQuote,
  startBoostQuote?: import("@netgrid/shared").VisibleTraceState["startBoostQuote"],
): PlayerView {
  for (const card of [...(view.own.rig ?? []), ...(view.opponent.rig ?? [])]) {
    for (const display of card.counterDisplays ?? []) {
      const pool = display.creditPool;
      const quote = pool?.runStartQuote;
      if (!quote) continue;
      if (
        view.run ||
        !card.known ||
        card.maintenance ||
        pool.reserved ||
        quote.stateVersion !== view.stateVersion ||
        quote.sourceCardInstanceId !== card.instanceId ||
        quote.sourceDefinitionId !== card.definitionId ||
        pool.refresh?.timing !== "run_start" ||
        pool.refresh.behavior !== "reset_to_capacity" ||
        pool.expires !== "run_end" ||
        quote.amount !== pool.capacity
      )
        throw new Error("runner_run_start_credit_quote_binding_invalid");
    }
  }
  const traceExitBidQuote = sanitizeRunnerTraceExitQuote(view);
  const traceWithoutBoost = view.trace
    ? (({ startBoostQuote: _boost, runnerExitBidQuote: _exit, ...trace }) =>
        trace)(view.trace)
    : undefined;
  const tagReceiptDamage = sanitizeRunnerTagReceiptDamageQuote(view);
  const conditionalRig =
    view.side === "runner" ? view.own.rig : view.opponent.rig;
  for (const ice of [
    ...view.servers.flatMap((s) => s.ice),
    ...(view.run?.encounteredIce ? [view.run.encounteredIce] : []),
  ]) {
    const q = ice.effectiveRunQuote?.conditionalIcebreakerStrength;
    if (!q) continue;
    if (!conditionalRig || q.stateVersion !== view.stateVersion)
      throw Error("conditional_icebreaker_strength_quote_frame_invalid");
    conditionalBreakerStrengthsForIce(ice, conditionalRig);
  }
  if (view.run?.runId !== undefined && !isRunId(view.run.runId))
    throw new Error("invalid_current_run_id");
  const agendaImpactQuote = sanitizeRunnerAccessAgendaImpactQuote(view);
  const fortTrash = view.run?.successfulRunFortIceTrashQuote;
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
      !Number.isSafeInteger(fortTrash.rezzedIceCount) ||
      fortTrash.rezzedIceCount !==
        view.servers
          .find((server) => server.id === fortTrash.serverId)
          ?.ice.filter((ice) => ice.rezzed === true).length)
  )
    throw new Error("Invalid Engine active successful-run ICE-trash quote.");
  const runEndTrashUsed = view.run?.runEndTrashUsedBreakerIdsThisRun;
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
  if (
    view.own.installRezOnlyCredits !== undefined &&
    (view.side !== "corp" ||
      !Number.isSafeInteger(view.own.installRezOnlyCredits) ||
      view.own.installRezOnlyCredits < 0 ||
      view.own.installRezOnlyCredits > view.own.credits)
  )
    throw new Error("Invalid Engine Corp install/rez-only credit pool.");
  if (
    view.opponent.installRezOnlyCredits !== undefined &&
    (view.side !== "runner" ||
      !Number.isSafeInteger(view.opponent.installRezOnlyCredits) ||
      view.opponent.installRezOnlyCredits < 0 ||
      view.opponent.installRezOnlyCredits > view.opponent.credits)
  )
    throw new Error(
      "Invalid Engine visible Corp install/rez-only credit pool.",
    );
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
  const corpPunishRouteQuoteSet = sanitizeCorpPunishRouteQuoteSet(view);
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
  if (
    view.runnerNextTurnBasicClicks !== undefined &&
    !isNonNegativeSafeInteger(view.runnerNextTurnBasicClicks)
  )
    throw new Error("Invalid Engine Runner next-turn base click forecast.");
  if (
    view.runnerNextTurnCreditClicks !== undefined &&
    (!Number.isSafeInteger(view.runnerNextTurnCreditClicks) ||
      view.runnerNextTurnCreditClicks < 0)
  )
    throw new Error("Invalid Engine Runner next-turn credit-click forecast.");
  const mandatoryDraw = view.corpMandatoryBaseDrawQuote;
  const mandatoryGrossDraw = view.corpMandatoryGrossDrawCount;
  const installedDraws = view.corpInstalledDrawQuotes;
  const scoreGains = view.corpScoreCreditGainQuotes;
  const postPassPreparations = view.runnerPostPassCounterPreparations;
  if (
    postPassPreparations !== undefined &&
    (view.side !== "runner" ||
      !Array.isArray(postPassPreparations) ||
      new Set(postPassPreparations.map((q) => q?.sourceCardInstanceId)).size !==
        postPassPreparations.length ||
      postPassPreparations.some(
        (q) =>
          !validPostPassCounterPreparation(q, view.stateVersion) ||
          !view.own.gripOrHq.some(
            (c) =>
              c.known &&
              c.owner === "runner" &&
              c.controller === "runner" &&
              c.instanceId === q.sourceCardInstanceId &&
              c.definitionId === q.sourceDefinitionId,
          ) ||
          q.targets.some(
            (target) =>
              !view.servers.some(
                (server) =>
                  server.id === target.serverId &&
                  server.ice.some(
                    (ice) =>
                      ice.instanceId === target.targetIceId &&
                      ice.known &&
                      ice.rezzed &&
                      ice.definitionId === target.after.definitionId,
                  ),
              ),
          ),
      ))
  )
    throw new Error("Invalid Engine post-pass counter preparation quote.");
  if (scoreGains !== undefined) {
    const sources = [
      ...view.own.gripOrHq,
      ...view.servers.flatMap((s) => s.root),
    ];
    if (
      view.side !== "corp" ||
      !Array.isArray(scoreGains) ||
      new Set(scoreGains.map((q) => q?.sourceCardInstanceId)).size !==
        scoreGains.length ||
      scoreGains.some(
        (q) =>
          !validCorpScoreCreditGainQuote(q, view.stateVersion) ||
          !sources.some(
            (c) =>
              c.known &&
              c.type === "agenda" &&
              c.owner === "corp" &&
              c.controller === "corp" &&
              c.instanceId === q.sourceCardInstanceId &&
              c.definitionId === q.sourceDefinitionId,
          ),
      )
    )
      throw new Error("Invalid Engine Corp score credit gain quote.");
  }
  if (
    installedDraws !== undefined &&
    (view.side !== "corp" ||
      !Array.isArray(installedDraws) ||
      installedDraws.some(
        (q) => !q || !validCorpInstalledDrawQuote(q, view.stateVersion),
      ))
  )
    throw new Error("Invalid Engine Corp installed draw horizon quote.");
  if (
    mandatoryDraw !== undefined &&
    (view.side !== "corp" ||
      !isNonNegativeSafeInteger(mandatoryDraw.virusDrawCount) ||
      !isNonNegativeSafeInteger(mandatoryDraw.baseCount) ||
      mandatoryDraw.baseCount <= mandatoryDraw.virusDrawCount)
  ) {
    throw new Error("Invalid Engine Corp mandatory base draw quote.");
  }
  if (
    mandatoryGrossDraw !== undefined &&
    (view.side !== "corp" ||
      !mandatoryDraw ||
      !isNonNegativeSafeInteger(mandatoryGrossDraw) ||
      mandatoryGrossDraw < mandatoryDraw.baseCount)
  ) {
    throw new Error("Invalid Engine Corp mandatory gross draw count.");
  }
  const futureCorpClicks = view.own.corpFutureFlexibleClicks;
  if (
    futureCorpClicks !== undefined &&
    (view.side !== "corp" ||
      !Array.isArray(futureCorpClicks) ||
      futureCorpClicks.length !== 2 ||
      !futureCorpClicks.every(isNonNegativeSafeInteger))
  ) {
    throw new Error("Invalid Engine Corp future flexible-click forecast.");
  }
  const creditGainDebt = view.own.corpCreditGainDebt;
  if (
    creditGainDebt !== undefined &&
    (view.side !== "corp" ||
      !Number.isSafeInteger(creditGainDebt) ||
      creditGainDebt <= 0)
  ) {
    throw new Error("Invalid Engine Corp credit-gain debt.");
  }
  const obligation = view.own.corpEndTurnCreditObligation;
  if (
    obligation !== undefined &&
    (view.side !== "corp" ||
      !Number.isSafeInteger(obligation.creditsDue) ||
      obligation.creditsDue <= 0 ||
      obligation.expiresAtStateVersion !== view.stateVersion ||
      obligation.deadline !== "end_of_corp_turn" ||
      obligation.consequence !== "lose_game")
  ) {
    throw new Error("Invalid current Corp end-turn credit obligation quote.");
  }
  return {
    side: view.side,
    stateVersion: view.stateVersion,
    ...(tagReceiptDamage
      ? { runnerTagReceiptDamageQuote: tagReceiptDamage }
      : {}),

    rulesFormatId: view.rulesFormatId,
    rulesFormatRevision: view.rulesFormatRevision,
    ...(postPassPreparations
      ? {
          runnerPostPassCounterPreparations: postPassPreparations.map((q) => ({
            sourceCardInstanceId: q.sourceCardInstanceId,
            sourceDefinitionId: q.sourceDefinitionId,
            capabilityKey: q.capabilityKey,
            capabilityId: q.capabilityId,
            stateVersion: q.stateVersion,
            condition: q.condition,
            price: q.price,
            amount: q.amount,
            counterType: q.counterType,
            targets: q.targets.map((t) => ({
              serverId: t.serverId,
              targetIceId: t.targetIceId,
              after: sanitizeVisibleCardWithOptions(t.after, {
                allowEncounteredIceRunQuote: true,
              }),
            })),
          })),
        }
      : {}),
    ...(scoreGains
      ? {
          corpScoreCreditGainQuotes: scoreGains.map((q) => ({
            sourceCardInstanceId: q.sourceCardInstanceId,
            sourceDefinitionId: q.sourceDefinitionId,
            stateVersion: q.stateVersion,
            assumption: q.assumption,
            ...(q.complete
              ? { complete: true as const, amount: q.amount }
              : { complete: false as const, reason: q.reason }),
          })),
        }
      : {}),
    ...(installedDraws
      ? {
          corpInstalledDrawQuotes: installedDraws.map((q) => ({
            sourceCardInstanceId: q.sourceCardInstanceId,
            sourceDefinitionId: q.sourceDefinitionId,
            capabilityKey: q.capabilityKey,
            stateVersion: q.stateVersion,
            assumption: q.assumption,
            baseDrawCount: q.baseDrawCount,
            grossDrawCount: q.grossDrawCount,
            rdCardsReturnedAfterDrawCount: q.rdCardsReturnedAfterDrawCount,
            netRdConsumption: q.netRdConsumption,
            nextMandatoryBaseDrawCount: q.nextMandatoryBaseDrawCount,
            nextMandatoryGrossDrawCount: q.nextMandatoryGrossDrawCount,
            requiredRdCount: q.requiredRdCount,
          })),
        }
      : {}),
    ...(mandatoryDraw
      ? {
          corpMandatoryBaseDrawQuote: {
            baseCount: mandatoryDraw.baseCount,
            virusDrawCount: mandatoryDraw.virusDrawCount,
          },
        }
      : {}),
    ...(mandatoryGrossDraw === undefined
      ? {}
      : { corpMandatoryGrossDrawCount: mandatoryGrossDraw }),
    ...(view.runnerNextTurnBasicClicks !== undefined
      ? { runnerNextTurnBasicClicks: view.runnerNextTurnBasicClicks }
      : {}),
    ...(view.runnerNextTurnCreditClicks !== undefined
      ? { runnerNextTurnCreditClicks: view.runnerNextTurnCreditClicks }
      : {}),
    ...(view.runnerNextRunBadPublicityCredits !== undefined
      ? {
          runnerNextRunBadPublicityCredits:
            view.runnerNextRunBadPublicityCredits,
        }
      : {}),
    traceRulesProfile: view.traceRulesProfile ?? "modern_open",
    ...(view.turnSerial !== undefined ? { turnSerial: view.turnSerial } : {}),
    timingPoint: view.timingPoint,
    activeSide: view.activeSide,
    phase: view.phase,
    ...(traceWithoutBoost
      ? {
          trace: {
            ...traceWithoutBoost,
            ...(traceExitBidQuote
              ? { runnerExitBidQuote: traceExitBidQuote }
              : {}),
            ...(startBoostQuote ? { startBoostQuote } : {}),
            ...(startReactionQuote
              ? {
                  startReactionQuote: {
                    ...startReactionQuote,
                    linkPayments: startReactionQuote.linkPayments.complete
                      ? {
                          complete: true,
                          options: startReactionQuote.linkPayments.options.map(
                            (p) => ({
                              optionIds: p.optionIds.slice(),
                              linkBonus: p.linkBonus,
                              after: sanitizeRunnerRunContinuationBoard(
                                p.after,
                                startReactionQuote.stateVersion,
                              ),
                            }),
                          ),
                        }
                      : startReactionQuote.linkPayments,
                  },
                }
              : {}),
          },
        }
      : {}),
    own: {
      identity: sanitizeVisibleCard(view.own.identity),
      credits: view.own.credits,
      ...(view.side === "corp" && view.own.installRezOnlyCredits !== undefined
        ? { installRezOnlyCredits: view.own.installRezOnlyCredits }
        : {}),
      ...(futureCorpClicks
        ? {
            corpFutureFlexibleClicks: [...futureCorpClicks] as [number, number],
          }
        : {}),
      ...(creditGainDebt !== undefined
        ? { corpCreditGainDebt: creditGainDebt }
        : {}),
      ...(obligation
        ? {
            corpEndTurnCreditObligation: {
              creditsDue: obligation.creditsDue,
              expiresAtStateVersion: obligation.expiresAtStateVersion,
              deadline: obligation.deadline,
              consequence: obligation.consequence,
            },
          }
        : {}),
      clicks: view.own.clicks,
      agendaPoints: view.own.agendaPoints,
      gripOrHq: view.own.gripOrHq.map((card) =>
        sanitizeVisibleCardWithOptions(card, {
          allowCorpCounterBankPreparationQuote:
            view.side === "corp" &&
            card.known &&
            card.owner === "corp" &&
            card.controller === "corp",
          expectedCorpCounterBankLocation: "corp_hq",
          expectedCorpCounterBankStateVersion: view.stateVersion,
        }),
      ),
      stackOrRdCount: view.own.stackOrRdCount,
      heapOrArchives: view.own.heapOrArchives.map(sanitizeVisibleCard),
      scoreArea: view.own.scoreArea.map(sanitizeVisibleCard),
      ...(view.own.rig
        ? {
            rig: view.own.rig.map((card) =>
              sanitizeVisibleCardWithOptions(card, {
                allowRunnerPaymentSupport: view.side === "runner",
              }),
            ),
          }
        : {}),
      ...(view.own.memoryUsed !== undefined
        ? { memoryUsed: view.own.memoryUsed }
        : {}),
      ...(view.own.memoryLimit !== undefined
        ? { memoryLimit: view.own.memoryLimit }
        : {}),
      maxHandSize: view.own.maxHandSize,
      ...(view.own.coreDamage !== undefined
        ? { coreDamage: view.own.coreDamage }
        : {}),
      tags: view.own.tags,
      ...(view.own.freeNetOrCoreDamagePreventionRemaining !== undefined
        ? {
            freeNetOrCoreDamagePreventionRemaining:
              view.own.freeNetOrCoreDamagePreventionRemaining,
          }
        : {}),
      ...(view.own.runnerTraceSupportQuote
        ? {
            runnerTraceSupportQuote: sanitizeRunnerTraceSupportQuote(
              view.own.runnerTraceSupportQuote,
            ),
          }
        : {}),
      ...(view.side === "runner" &&
      typeof view.own.runnerHqAccessBonus === "number" &&
      Number.isSafeInteger(view.own.runnerHqAccessBonus) &&
      view.own.runnerHqAccessBonus >= 0
        ? { runnerHqAccessBonus: view.own.runnerHqAccessBonus }
        : {}),
      ...(view.own.availableBadPublicityRunCredits !== undefined
        ? {
            availableBadPublicityRunCredits:
              view.own.availableBadPublicityRunCredits,
          }
        : {}),
    },
    opponent: {
      identity: sanitizeVisibleCard(view.opponent.identity),
      credits: view.opponent.credits,
      ...(view.side === "runner" &&
      view.opponent.installRezOnlyCredits !== undefined
        ? { installRezOnlyCredits: view.opponent.installRezOnlyCredits }
        : {}),
      clicks: view.opponent.clicks,
      agendaPoints: view.opponent.agendaPoints,
      tags: view.opponent.tags,
      handCount: view.opponent.handCount,
      maxHandSize: view.opponent.maxHandSize,
      ...(view.opponent.coreDamage !== undefined
        ? { coreDamage: view.opponent.coreDamage }
        : {}),
      deckCount: view.opponent.deckCount,
      discardCount: view.opponent.discardCount,
      ...(view.side === "corp" && view.opponent.discardCards !== undefined
        ? { discardCards: view.opponent.discardCards.map(sanitizeVisibleCard) }
        : {}),
      scoreArea: view.opponent.scoreArea.map(sanitizeVisibleCard),
      ...(view.opponent.rig
        ? { rig: view.opponent.rig.map(sanitizeVisibleCard) }
        : {}),
      ...(view.opponent.memoryUsed !== undefined
        ? { memoryUsed: view.opponent.memoryUsed }
        : {}),
      ...(view.opponent.memoryLimit !== undefined
        ? { memoryLimit: view.opponent.memoryLimit }
        : {}),
    },
    servers: sanitizeServers(view),

    ...(view.specialZones
      ? {
          specialZones: {
            setAside: view.specialZones.setAside.map(sanitizeVisibleCard),
            removedFromGame:
              view.specialZones.removedFromGame.map(sanitizeVisibleCard),
            setAsideCount: view.specialZones.setAsideCount,
            removedFromGameCount: view.specialZones.removedFromGameCount,
          },
        }
      : {}),
    ...(view.side === "corp" && view.corpCentralAccessQuotes
      ? {
          corpCentralAccessQuotes: view.corpCentralAccessQuotes.map(
            (quote) => ({
              serverId: quote.serverId,
              stateVersion: quote.stateVersion,
              complete: quote.complete,
              effectiveAccessCount: quote.effectiveAccessCount,
              isMultiaccess: quote.isMultiaccess,
              sourceDefinitionIds: quote.sourceDefinitionIds.slice(),
              serverBoundEffects: quote.serverBoundEffects.map((effect) => ({
                id: effect.id,
                kind: effect.kind,
                serverId: effect.serverId,
                counterKind: effect.counterKind,
                formula: effect.formula,
                sourceDefinitionId: effect.sourceDefinitionId,
                counterCount: effect.counterCount,
                additionalAccessCount: effect.additionalAccessCount,
              })),
            }),
          ),
        }
      : {}),
    ...(view.side === "corp" && view.corpCurrentCentralAccessQuote
      ? {
          corpCurrentCentralAccessQuote: {
            stateVersion: view.corpCurrentCentralAccessQuote.stateVersion,
            runId: view.corpCurrentCentralAccessQuote.runId,
            serverId: view.corpCurrentCentralAccessQuote.serverId,
            accessCount: view.corpCurrentCentralAccessQuote.accessCount,
          },
        }
      : {}),
    ...(corpPunishRouteQuoteSet ? { corpPunishRouteQuoteSet } : {}),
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
                    ...view.run.corpRezCostSurcharge,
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
    ...(view.deckMetadata
      ? {
          deckMetadata: {
            own: { ...view.deckMetadata.own },
            opponent: { ...view.deckMetadata.opponent },
          },
        }
      : {}),
    ...(view.pendingChoice
      ? {
          pendingChoice: sanitizeVisibleChoiceRequest(
            {
              choice: view.pendingChoice,
              playerViewStateVersion: view.stateVersion,
              playerViewSide: view.side,
              ownCredits: view.own.credits,
              ownAgendaPoints: view.own.agendaPoints,
              ownScoreArea: view.own.scoreArea,
              ownGrip: view.own.gripOrHq,
              ownRig: view.own.rig ?? [],
              servers: view.servers,
            },
            view.run,
            sanitizeLegalAction,
          ),
        }
      : {}),
    publicEvents,
    legalActions: deferredNormalAdvanceActions(view.legalActions).map(
      sanitizeLegalAction,
    ),
    winner: view.winner,
    agendaPointsToWin: view.agendaPointsToWin,
    ...(view.gameEndReason ? { gameEndReason: view.gameEndReason } : {}),
  };
}

export function sanitizeCorpPunishRouteQuoteSet(
  view: PlayerView,
): CorpPunishRouteQuoteSet | undefined {
  return sanitizeCurrentCorpPunishQuoteSet(view, sanitizeLegalAction);
}

// A projected position carries neither a second action tree nor event history.
function sanitizeProjectedView(
  view: Omit<PlayerView, "legalActions" | "publicEvents">,
) {
  const {
    legalActions: _actions,
    publicEvents: _events,
    ...projectedView
  } = sanitizePlayerView({ ...view, legalActions: [], publicEvents: [] }, []);
  return projectedView;
}

export function sanitizeLegalAction(action: LegalAction): LegalAction {
  return sanitizeAction(action, sanitizeProjectedView);
}
