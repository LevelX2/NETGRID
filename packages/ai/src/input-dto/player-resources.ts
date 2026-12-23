import { sanitizeRunnerTraceSupportQuote } from "../actions/runner-trace-support-quote";
import {
  type AiPlayerView,
  isCardDefinitionId,
  type PlayerView,
  type VisibleRunnerRunQuota,
} from "@netgrid/shared";
import { encounterStrengthStock } from "../actions/encounter-strength-stock";
import { isNonNegativeSafeInteger, isPositiveSafeInteger } from "./values";
import {
  sanitizeVisibleCard,
  sanitizeVisibleCardWithOptions,
} from "./visible-card";

function publicRunnerRunQuota(quota: VisibleRunnerRunQuota | undefined): {
  runnerRunQuota?: VisibleRunnerRunQuota;
} {
  if (
    !quota ||
    !isCardDefinitionId(quota.sourceDefinitionId) ||
    !isPositiveSafeInteger(quota.markers) ||
    !isNonNegativeSafeInteger(quota.runsThisTurn)
  )
    return {};
  return {
    runnerRunQuota: {
      sourceDefinitionId: quota.sourceDefinitionId,
      markers: quota.markers,
      runsThisTurn: quota.runsThisTurn,
    },
  };
}

function publicCyberPsychosis(status: PlayerView["own"]["runnerCyberPsychosis"]) {
  return status && isCardDefinitionId(status.sourceDefinitionId) && isPositiveSafeInteger(status.markers)
    ? { runnerCyberPsychosis: { sourceDefinitionId: status.sourceDefinitionId, markers: status.markers } }
    : {};
}

export function validateRunStartCreditPools(view: AiPlayerView): void {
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
        (quote.assumption === "next_run_starts_with_accumulating_source_active"
          ? pool.refresh !== undefined ||
            pool.expires !== undefined ||
            pool.capacity !== undefined ||
            !isNonNegativeSafeInteger(quote.creditGain) ||
            quote.amount !== display.amount + quote.creditGain
          : pool.refresh?.timing !== "run_start" ||
            pool.refresh.behavior !== "reset_to_capacity" ||
            pool.expires !== "run_end" ||
            quote.amount !== pool.capacity)
      )
        throw new Error("runner_run_start_credit_quote_binding_invalid");
    }
  }
}

export function validateInstallRezCredits(view: AiPlayerView): void {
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
}

export function validateCorpResources(view: AiPlayerView) {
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
  return { futureCorpClicks, creditGainDebt, obligation };
}

export function projectPlayers(
  view: AiPlayerView,
  {
    futureCorpClicks,
    creditGainDebt,
    obligation,
  }: ReturnType<typeof validateCorpResources>,
): Pick<PlayerView, "own" | "opponent"> {
  return {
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
            rig: view.own.rig.map((card, _, rig) => ({
              ...sanitizeVisibleCardWithOptions(card, {
                allowRunnerPaymentSupport: view.side === "runner",
              }),
              ...(view.side === "runner"
                ? encounterStrengthStock(
                    card,
                    rig,
                    view.stateVersion,
                    view.run?.runId ?? null,
                  )
                : {}),
            })),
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
      ...(view.side === "runner"
        ? { ...publicRunnerRunQuota(view.own.runnerRunQuota), ...publicCyberPsychosis(view.own.runnerCyberPsychosis) }
        : {}),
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
      ...(view.side === "runner" &&
      typeof view.own.runnerRdAccessBonus === "number" &&
      Number.isSafeInteger(view.own.runnerRdAccessBonus) &&
      view.own.runnerRdAccessBonus >= 0
        ? { runnerRdAccessBonus: view.own.runnerRdAccessBonus }
        : {}),
      ...(view.side === "runner" && view.own.runnerRdPreview
        ? { runnerRdPreview: view.own.runnerRdPreview.map(sanitizeVisibleCard) }
        : {}),
      ...(view.side === "runner" && view.own.runnerStackPreview
        ? {
            runnerStackPreview:
              view.own.runnerStackPreview.map(sanitizeVisibleCard),
          }
        : {}),
      ...(view.side === "runner" &&
      view.own.runnerRunAdvanceQuote &&
      view.own.runnerRunAdvanceQuote.stateVersion === view.stateVersion &&
      isPositiveSafeInteger(view.own.runnerRunAdvanceQuote.runNumber) &&
      Array.isArray(view.own.runnerRunAdvanceQuote.sourceDefinitionIds) &&
      view.own.runnerRunAdvanceQuote.sourceDefinitionIds.length > 0 &&
      view.own.runnerRunAdvanceQuote.sourceDefinitionIds.every(
        isCardDefinitionId,
      ) &&
      isPositiveSafeInteger(view.own.runnerRunAdvanceQuote.advance) &&
      isPositiveSafeInteger(view.own.runnerRunAdvanceQuote.due) &&
      isNonNegativeSafeInteger(view.own.runnerRunAdvanceQuote.meatDamage)
        ? {
            runnerRunAdvanceQuote: {
              stateVersion: view.stateVersion,
              runNumber: view.own.runnerRunAdvanceQuote.runNumber,
              sourceDefinitionIds:
                view.own.runnerRunAdvanceQuote.sourceDefinitionIds.slice(),
              advance: view.own.runnerRunAdvanceQuote.advance,
              due: view.own.runnerRunAdvanceQuote.due,
              meatDamage: view.own.runnerRunAdvanceQuote.meatDamage,
            },
          }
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
      ...(view.side === "corp"
        ? { ...publicRunnerRunQuota(view.opponent.runnerRunQuota), ...publicCyberPsychosis(view.opponent.runnerCyberPsychosis) }
        : {}),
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
  };
}
