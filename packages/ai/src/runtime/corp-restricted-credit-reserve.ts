import { corpGeneralCredits } from "../plans/corp-credit-obligation";
import { planningCardByDefinitionId } from "@netgrid/cards/planning";
import { basicCorpPoolGain, corpBasicCreditOffers } from "./corp-basic-credit-facts";
import { decisionDerivedValue } from "../decision-derived-cache";
import { visibleInstalledRoot } from "./visible-server-cards";
import type {
  AiDecisionInput,
  LegalAction,
  VisibleCorpRezCostQuote,
  CorpRestrictedCreditBankQuote,
} from "@netgrid/shared";
import { readCorpIceRezPools } from "../actions/corp-ice-rez-pools";
import { actionMatchesCurrentDecision } from "../actions/current-legal-action";
import type { ActionSemanticCandidate } from "../action-semantic-candidate-types";

export type CorpRestrictedRezPreparation = {
  actionId: string;
  bank: CorpRestrictedCreditBankQuote;
  targetIceInstanceId: string;
  targetServerId: string;
  requiredRezCredits: number;
  creditCost: number;
  clickCost: number;
  capacityGain: number;
  generalCreditsAfterPreparation: number;
  remainingGeneralCreditGap: number;
  horizon: "next_runner_turn_rez_window";
  setupRoute?: NonNullable<
    CorpRestrictedCreditBankQuote["setupRoutes"]
  >[number];
};

function currentCorpRestrictedCreditBanks(input: AiDecisionInput) {
  // Existing preparation and reserve calculations require a general-only balance.
  return input.playerView.own.installRezOnlyCredits ? [] : activeRestrictedCreditBanks(input);
}

function activeRestrictedCreditBanks(
  input: AiDecisionInput,
): readonly CorpRestrictedCreditBankQuote[] {
  return decisionDerivedValue(input, activeRestrictedCreditBanks, () => {
    if (input.side !== "corp") return [];
    return input.playerView.servers.flatMap((server) =>
      visibleInstalledRoot(server).flatMap((card) => {
        const quote = card.restrictedCreditBankQuote;
        return card.known &&
          card.rezzed === true &&
          quote &&
          quote.sourceCardInstanceId === card.instanceId &&
          quote.serverId === server.id &&
          quote.expiresAtStateVersion === input.playerView.stateVersion &&
          quote.advancementCounters === card.advancementCounters &&
          quote.generalCreditsAvailable ===
            corpGeneralCredits(input.playerView.own)
          ? [quote]
          : [];
      }),
    );
  });
}

// Conditional capacity for one rez from one source, never liquid credits.
// The source must still be installed and active at the paid window.
export function storedCorpRestrictedRezCredits(input: AiDecisionInput): number {
  return input.playerView.own.installRezOnlyCredits ? 0 : largestStoredRezSource(input);
}

function largestStoredRezSource(input: AiDecisionInput): number {
  return decisionDerivedValue(input, largestStoredRezSource, () =>
    Math.max(
      0,
      ...activeRestrictedCreditBanks(input)
        .filter((bank) => bank.advancementCounters > 0)
        .map((bank) => bank.creditsPerCounter * bank.advancementCounters),
    ),
  );
}

// A fixed price does not exclude other activation actions. Only flag
// visible alternatives here. Their prices and legality belong to the Engine.
function hasVisibleRezAlternative(
  input: AiDecisionInput,
  quote: Extract<VisibleCorpRezCostQuote, { complete: true }>,
): boolean {
  const servers = input.playerView.servers;
  if (quote.costKind === "fixed" && servers.some((server) =>
    server.id === quote.targetServerId &&
    server.statuses?.some((status) => status.kind === "during_run_ice_rez_support"),
  )) return true;

  return servers.some((server) =>
    visibleInstalledRoot(server).some((card) =>
      card.known && card.definitionId !== undefined && card.rezzed && !card.maintenance &&
      planningCardByDefinitionId(card.definitionId)?.engine.fortRunWindows?.some(
        (window) => window.kind === "derez_other_fort_ice_for_rez_discount",
      ),
    ),
  ) && servers.some((server) =>
    server.id !== quote.targetServerId &&
    server.ice.some((ice) =>
      ice.known && ice.rezzed && !ice.maintenance && ice.rezCost !== undefined && ice.rezCost > 0,
    ),
  );
}

/** The current payout contract binds the first affordable prefix to one
 * unambiguous rez. A second affordable mode needs a separate binding. */
export function hasSingleStoredRezPayment(
  input: AiDecisionInput,
  credits: number,
  quote: Extract<VisibleCorpRezCostQuote, { complete: true }>,
): boolean {
  const gap = quote.finalCredits - credits;
  if (gap <= 0 || gap > largestStoredRezSource(input)) return false;
  // A hosted contribution changes payment even when the price is fixed.
  // The payout quote cannot certify a third source.
  if (
    credits < 0 ||
    hasVisibleRezAlternative(input, quote) ||
    readCorpIceRezPools(
      input.playerView.own.scoreArea,
      input.playerView.servers.flatMap(visibleInstalledRoot),
    )?.size !== 0
  ) return false;
  if (quote.costKind === "fixed") return true;
  const mode = quote.variableParameter;
  if (mode.kind !== "alternate_subtype" || mode.baseSubtypesFinalCredits !== quote.finalCredits)
    return false;
  return activeRestrictedCreditBanks(input).some((bank) => {
    const count = Math.ceil(gap / bank.creditsPerCounter);
    return count <= bank.advancementCounters &&
      credits + count * bank.creditsPerCounter < mode.alternateSubtypesFinalCredits;
  });
}

/** A missing funding quote alone cannot rule out a consumer. */
export function corpPayoutExpiresUnused(input: AiDecisionInput, action: LegalAction): boolean {
  const end = input.legalActions.find((a) => a.type === "end_turn" && a.source === "game_rule");
  const exit = end?.corpTurnCompletionQuote;
  const payout = exit?.payoutOnly;
  return !!(
    input.legalActions.length === 2 &&
    input.playerView.own.clicks === 0 &&
    input.playerView.timingPoint === "corp_action.main" &&
    actionMatchesCurrentDecision(input, end) &&
    actionMatchesCurrentDecision(input, action) &&
    exit?.transition === "runner_turn_start" &&
    exit.actionId === end.actionId &&
    exit.stateVersion === input.playerView.stateVersion &&
    payout && payout.actionId === action.actionId &&
    payout.source === action.source &&
    payout.ability === action.abilityRef?.sourceAbilityId &&
    payout.creditsPerCounter === action.payload?.restrictedCreditGainAmount &&
    action.payload?.cardImplementationAdvancementCounterCost === 1 &&
    activeRestrictedCreditBanks(input).some((bank) =>
      bank.sourceCardInstanceId === payout.source &&
      bank.advancementCounters === payout.counters &&
      bank.creditsPerCounter === payout.creditsPerCounter,
    )
  );
}

export function corpRestrictedRezPreparationCandidates(
  input: AiDecisionInput,
  candidates: readonly ActionSemanticCandidate[],
  target: {
    targetIceInstanceId: string;
    targetServerId: string;
    requiredRezCredits: number;
  },
): CorpRestrictedRezPreparation[] {
  if (
    input.side !== "corp" ||
    input.playerView.timingPoint !== "corp_action.main" ||
    !Number.isSafeInteger(target.requiredRezCredits) ||
    target.requiredRezCredits < 0 ||
    input.playerView.run
  )
    return [];
  const debt = input.playerView.own.corpCreditGainDebt ?? 0;
  function basicGain(clicks: number): number | undefined {
    for (const { action, gain } of corpBasicCreditOffers(input)) {
      if (gain !== 1 || !actionMatchesCurrentDecision(input, action)) continue;
      const entry = candidates.find((candidate) => candidate.actionId === action.actionId);
      if (
        entry?.economyProjection?.reliability === "guaranteed" &&
        entry.economyProjection.netLiquidCreditGain === gain &&
        entry.costProfile.costKnownStatus === "known" &&
        entry.costProfile.additionalCosts.length === 0 &&
        entry.costProfile.clickCost === 1 &&
        entry.costProfile.creditCost === 0
      )
        return basicCorpPoolGain({ clicks: 1, gain }, clicks, debt);
    }
    return undefined;
  }

  function improvesOverBasic(capacityGain: number, clicks: number) {
    // One credit per click is an upper bound. Only a current offer can
    // show that debt lowers it enough to break a nominal tie.
    if (capacityGain > clicks) return true;
    if (capacityGain <= 0 || !debt) return false;
    const gain = basicGain(clicks);
    return gain !== undefined && capacityGain > gain;
  }

  const existingBankPreparations = currentCorpRestrictedCreditBanks(
    input,
  ).flatMap((bank) => {
    // One prepared payout for this one consumer. Do not keep stockpiling counters.
    if (bank.advancementCounters !== 0) return [];
    return candidates.flatMap((candidate) => {
      const action = input.legalActions.find(
        (action) => action.actionId === candidate.actionId,
      );
      if (
        action?.type !== "advance_card" ||
        action.source !== bank.sourceCardInstanceId ||
        !actionMatchesCurrentDecision(input, action) ||
        action.targetRequirements.length > 0 ||
        (action.choiceRequirements?.length ?? 0) > 0 ||
        candidate.costProfile.costKnownStatus !== "known" ||
        candidate.costProfile.additionalCosts.length > 0
      )
        return [];
      const creditCost = candidate.costProfile.creditCost;
      const clickCost = candidate.costProfile.clickCost;
      if (
        typeof creditCost !== "number" ||
        !Number.isSafeInteger(creditCost) ||
        creditCost < 0 ||
        typeof clickCost !== "number" ||
        !Number.isSafeInteger(clickCost) ||
        clickCost <= 0 ||
        creditCost > bank.generalCreditsAvailable ||
        clickCost > input.playerView.own.clicks
      )
        return [];
      const afterGeneral = bank.generalCreditsAvailable - creditCost;
      const afterCapacity = afterGeneral + bank.creditsPerCounter;
      const capacityGain =
        Math.min(target.requiredRezCredits, afterCapacity) -
        Math.min(target.requiredRezCredits, bank.generalCreditsAvailable);
      const remainingGeneralCreditGap = Math.max(
        0,
        target.requiredRezCredits - afterCapacity,
      );
      if (remainingGeneralCreditGap > 0) {
        const gain = basicGain(input.playerView.own.clicks - clickCost);
        if (gain === undefined || gain < remainingGeneralCreditGap) return [];
      }
      // Compare one preparation to the same clicks spent gaining general credits.
      // The remaining finite gap may use the remaining normal clicks. This is
      // conditional capacity, never a bound future invocation or liquid payout.
      if (
        !Number.isSafeInteger(afterCapacity) ||
        !Number.isSafeInteger(capacityGain) ||
        !improvesOverBasic(capacityGain, clickCost)
      )
        return [];
      return [
        {
          actionId: action.actionId,
          bank,
          ...target,
          creditCost,
          clickCost,
          capacityGain,
          generalCreditsAfterPreparation: afterGeneral,
          remainingGeneralCreditGap,
          horizon: "next_runner_turn_rez_window" as const,
        },
      ];
    });
  });
  const initialPreparations = input.playerView.servers.flatMap((server) =>
    visibleInstalledRoot(server).flatMap((card) => {
      const bank = card.restrictedCreditBankQuote;
      if (
        !card.known ||
        card.rezzed ||
        !bank ||
        bank.sourceCardInstanceId !== card.instanceId ||
        bank.serverId !== server.id ||
        bank.expiresAtStateVersion !== input.playerView.stateVersion ||
        bank.advancementCounters !== card.advancementCounters ||
        bank.generalCreditsAvailable !== input.playerView.own.credits
      )
        return [];
      return (bank.setupRoutes ?? [])
        .flatMap((setupRoute) => {
          const action = input.legalActions.find(
            (action) => action.actionId === setupRoute.headActionId,
          );
          const candidate = candidates.find(
            (candidate) => candidate.actionId === action?.actionId,
          );
          if (
            !action ||
            !candidate ||
            action.type !== setupRoute.headKind ||
            action.source !== card.instanceId ||
            !actionMatchesCurrentDecision(input, action) ||
            action.targetRequirements.length > 0 ||
            (action.choiceRequirements?.length ?? 0) > 0 ||
            candidate.costProfile.costKnownStatus !== "known" ||
            candidate.costProfile.additionalCosts.length > 0
          )
            return [];
          const creditCost = candidate.costProfile.creditCost;
          const clickCost = candidate.costProfile.clickCost;
          if (
            typeof creditCost !== "number" ||
            !Number.isSafeInteger(creditCost) ||
            creditCost < 0 ||
            typeof clickCost !== "number" ||
            !Number.isSafeInteger(clickCost) ||
            clickCost < 0 ||
            setupRoute.setupCredits > bank.generalCreditsAvailable ||
            setupRoute.setupClicks > input.playerView.own.clicks
          )
            return [];
          const afterCapacity =
            setupRoute.remainingGeneralCredits +
            setupRoute.targetCounters * bank.creditsPerCounter;
          const capacityGain =
            Math.min(target.requiredRezCredits, afterCapacity) -
            Math.min(target.requiredRezCredits, bank.generalCreditsAvailable);
          // A complete affordable prefix must fund this exact Defense consumer and
          // outperform the same clicks spent gaining credits. Stored counters are
          // conditional future capacity; no payout or future action is bound here.
          if (
            !Number.isSafeInteger(afterCapacity) ||
            afterCapacity < target.requiredRezCredits ||
            !improvesOverBasic(capacityGain, setupRoute.setupClicks)
          )
            return [];
          return [
            {
              actionId: action.actionId,
              bank,
              ...target,
              creditCost,
              clickCost,
              capacityGain,
              generalCreditsAfterPreparation:
                setupRoute.remainingGeneralCredits,
              remainingGeneralCreditGap: 0,
              horizon: "next_runner_turn_rez_window" as const,
              setupRoute,
            },
          ];
        })
        .sort(
          (a, b) =>
            a.setupRoute.setupClicks - b.setupRoute.setupClicks ||
            a.setupRoute.setupCredits - b.setupRoute.setupCredits,
        )
        .slice(0, 1);
    }),
  );
  return [...existingBankPreparations, ...initialPreparations];
}
