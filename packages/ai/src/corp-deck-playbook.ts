import { isRemoteServerId, type AiDecisionInput } from "@netgrid/shared";
import { corpScoredActionIncomeProfile } from "./corp/economy/repeatable-income-profile";
import { decisionDerivedValue } from "./decision-derived-cache";
import {
  planningCardByDefinitionId,
  planningCardFactsByDefinitionId,
} from "@netgrid/cards/planning";
import type { AiDeckStrategyDeckSnapshot } from "./deck-strategy-snapshot";
import type { AiDecisionInputWithDeckCapabilities } from "./runtime/ai-decision-input-types";
import { quoteCorpTermPayment } from "@netgrid/engine";

import { computeStandardDeckGuideSourceHash } from "@netgrid/decks";
import type { AiDeckStrategyProfile } from "./deck-doctrine-strategy";
// A reviewed list can set preferences, never provide missing card abilities.
// The source id AND the validated immutable deck fingerprint must match.
type Preferences = {
  version: string;
  sourceHash: string;
  opening: "protected_score" | "balanced";
  economyAgendaFirst: boolean;
  exposedBankLimit: number;
  avoidUnfundedDiscard: boolean;
  preferFourAdvanceWindow?: true;
  raceAfterFreePass?: true;
  reuseFinancedFort?: true;
  preferBankedTransfer?: true;
};
const reviewed: Readonly<Record<string, Preferences>> = {
  standard_corp_geplanter_verschleiss: {
    version: "0.2.0",
    sourceHash: "standard-deck:d18a309b",
    opening: "balanced",
    economyAgendaFirst: false,
    exposedBankLimit: 0,
    avoidUnfundedDiscard: false,
    preferFourAdvanceWindow: true,
  },
  standard_corp_trq16_a6_1: {
    version: "1.0.0",
    sourceHash: "standard-deck:bc253f75",
    opening: "protected_score",
    raceAfterFreePass: true,
    preferBankedTransfer: true,
    reuseFinancedFort: true,
    economyAgendaFirst: true,
    exposedBankLimit: 2,
    avoidUnfundedDiscard: true,
  },
};
export function installmentOperation(definitionId: number) {
  const card = planningCardByDefinitionId(definitionId);
  const a = card?.engine.abilities;
  if (card?.cardType !== "operation" || a?.length !== 1) return false;
  const ability = a[0];
  if (
    ability?.kind !== "on_play" ||
    ability.costs !== "printed" ||
    ability.condition !== undefined ||
    ability.effects.length !== 1
  )
    return false;
  const effect = ability.effects[0];
  return (
    effect?.kind === "free_rez_installed_ice_with_counters" &&
    effect.counterType === "term" &&
    effect.amount.kind === "target_rez_cost" &&
    effect.lifecycle === "rent_to_own_start_corp_turn"
  );
}
export function hasInstallmentOperation(
  input: AiDecisionInput,
  instanceId?: string,
) {
  return input.playerView.own.gripOrHq.some(
    (card) =>
      card.known &&
      card.definitionId &&
      card.type === "operation" &&
      (instanceId === undefined || card.instanceId === instanceId) &&
      card.playCost?.kind === "fixed" &&
      card.playCost.credits === 0 &&
      installmentOperation(card.definitionId),
  );
}
export function hasCorpCounterTransfer(id: number) {
  return planningCardByDefinitionId(id)?.engine.abilities?.some(
    (a) =>
      a.kind === "activated" &&
      a.effects.some((e) => e.kind === "move_advancement_counters"),
  );
}
// Bind the reviewed version to the same normalized source as the deck guide.
// The interactive viewer and a match can have different snapshot ids.
function reviewedPreferences(deck: AiDeckStrategyDeckSnapshot) {
  if (!deck.sourceDeckId || !deck.publicMetadata || deck.side !== "corp")
    return;
  const policy = reviewed[deck.sourceDeckId];
  if (!policy) return;
  const hash = computeStandardDeckGuideSourceHash({
    standardDeckId: deck.sourceDeckId,
    version: policy.version,
    side: deck.side,
    identityCardId: deck.publicMetadata.identityCardId,
    name: deck.publicMetadata.deckName,
    cards: deck.cards,
  });
  return hash === policy.sourceHash ? policy : undefined;
}

// The contract budget counts one extra credit from a two-action payout.
function repeatableIncome(definitionId: number) {
  const income = corpScoredActionIncomeProfile(definitionId);
  return income?.actions === 2 && income.credits === 3;
}

export function scoredIncomeAvailable(input: AiDecisionInput) {
  return input.playerView.own.scoreArea.some(
    (c) => c.known && c.definitionId && repeatableIncome(c.definitionId),
  );
}

// A tie-break between comparable non-terminal score routes. No income
// from cards in HQ is included in a funding proof.
export function deckAgendaPreference(
  input: AiDecisionInput,
  definitionId: number | undefined,
) {
  if (!definitionId) return 0;
  const book = currentCorpPlaybook(input);
  const card = planningCardByDefinitionId(definitionId);
  const ability = card?.engine.scoredAgenda;
  if (
    book?.preferFourAdvanceWindow &&
    card?.cardType === "agenda" &&
    card.engine.characteristics.numeric.advancementRequirement === 4
  ) {
    // At most one extra non-winning point (20) plus a small income tie-break.
    // A card in HQ never pays for a current step.
    if (
      ability?.kind === "gain_credits_on_score" &&
      ability.recipient === "corp"
    )
      return 25;
    const credits = card.engine.restrictedHostedCreditSource;
    if (
      credits?.availability === "corp_scored" &&
      credits.usableFor.includes("rez_ice")
    )
      return 23;
    return 21;
  }
  if (!book?.economyAgendaFirst) return 0;
  if (
    ability?.kind === "shuffle_selected_hq_agendas_into_rd_gain_credits" &&
    input.playerView.own.gripOrHq.filter((c) => c.type === "agenda").length >= 3
  )
    return 6;
  if (repeatableIncome(definitionId) && !scoredIncomeAvailable(input)) return 5;
  return 0;
}
export function deckAgendaRequirements(input: AiDecisionInput) {
  return (
    (input as AiDecisionInputWithDeckCapabilities).ownDeckSnapshot?.cards ?? []
  ).flatMap((entry) => {
    if (entry.quantity <= 0) return [];
    const definition = planningCardFactsByDefinitionId(entry.cardId);
    const requirement = definition?.advancementRequirement;
    return definition?.side === "corp" &&
      definition.type === "agenda" &&
      typeof requirement === "number" &&
      Number.isSafeInteger(requirement) &&
      requirement > 0
      ? [requirement]
      : [];
  });
}

export function shortScoreRequirement(requirement: number | null | undefined) {
  return typeof requirement === "number" && requirement > 0 && requirement <= 3;
}

export function buildCorpDeckPlaybook(
  deck: AiDeckStrategyDeckSnapshot,
  profile: Pick<
    AiDeckStrategyProfile,
    "primaryStrategies" | "secondaryStrategies"
  >,
) {
  const counts = {
    installments: 0,
    ice: 0,
    shortAgendas: 0,
    transferSources: 0,
    fourAdvanceAgendas: 0,
  };
  for (const { cardId, quantity } of deck.cards) {
    const card = planningCardByDefinitionId(cardId);
    if (!card || card.side !== "corp") continue;
    if (card.cardType === "ice") counts.ice += quantity;
    if (
      card.cardType === "agenda" &&
      card.engine.characteristics.numeric.advancementRequirement === 4
    )
      counts.fourAdvanceAgendas += quantity;
    if (installmentOperation(cardId)) counts.installments += quantity;
    if (
      card.cardType === "agenda" &&
      card.engine.scoreRestriction?.kind !== "not_installed_this_turn" &&
      shortScoreRequirement(
        card.engine.characteristics.numeric.advancementRequirement,
      )
    )
      counts.shortAgendas += quantity;
    if (hasCorpCounterTransfer(cardId)) counts.transferSources += quantity;
  }
  const preference = reviewedPreferences(deck);
  const goals = [...profile.primaryStrategies, ...profile.secondaryStrategies];
  const financed =
    goals.includes("corp.remote_scoring") &&
    counts.ice > 0 &&
    counts.installments > 0 &&
    counts.shortAgendas > 0;
  const banking =
    goals.includes("corp.fast_advance") &&
    counts.transferSources > 0 &&
    counts.shortAgendas > 0;
  return {
    source: preference ? ("curated" as const) : ("automatic" as const),
    counts,
    financed,
    banking,
    reuseFinancedFort: preference?.reuseFinancedFort === true && financed,
    raceAfterFreePass:
      preference?.raceAfterFreePass === true && financed && banking,
    preferFourAdvanceWindow:
      preference?.preferFourAdvanceWindow === true &&
      counts.fourAdvanceAgendas > 0 &&
      counts.ice > 0 &&
      goals.includes("corp.remote_scoring") &&
      goals.includes("corp.rush_score"),
    opening:
      financed && preference?.opening === "protected_score"
        ? ("protected_score" as const)
        : ("balanced" as const),
    preferBankedTransfer:
      !!preference?.preferBankedTransfer &&
      counts.transferSources > 0 &&
      counts.shortAgendas > 0,
    economyAgendaFirst: !!preference?.economyAgendaFirst && financed,
    exposedBankLimit: banking && preference ? preference.exposedBankLimit : 0,
    avoidUnfundedDiscard:
      !!preference?.avoidUnfundedDiscard && (financed || banking),
  };
}
export function currentCorpPlaybook(input: AiDecisionInput) {
  const { ownDeckSnapshot: deck, ownDeckStrategyProfile: strategy } =
    input as AiDecisionInputWithDeckCapabilities;
  if (deck?.side !== "corp" || !strategy) return undefined;
  return decisionDerivedValue(input, buildCorpDeckPlaybook, () =>
    buildCorpDeckPlaybook(deck, strategy),
  );
}
// A paid, vacant score fort is a limited resource after a score.
export function reusableScoreFort(input: AiDecisionInput, serverId: string) {
  return (
    input.playerView.own.agendaPoints > 0 && vacantLeasedFort(input, serverId)
  );
}
export function vacantLeasedFort(input: AiDecisionInput, serverId: string) {
  const { servers } = input.playerView;
  return (
    currentCorpPlaybook(input)?.reuseFinancedFort === true &&
    servers.some(
      (s) =>
        s.id === serverId &&
        isRemoteServerId(s.id) &&
        s.root.every((c) => c.known && c.type === "upgrade") &&
        s.ice.some((c) => c.rezzed && c.counters?.term),
    )
  );
}
export function activeTerms(input: AiDecisionInput, additionalTerm?: number) {
  const terms = input.playerView.servers.flatMap((s) =>
    s.ice.flatMap((c) => (c.counters?.term ? [c.counters.term] : [])),
  );
  if (additionalTerm !== undefined && additionalTerm > 0)
    terms.push(additionalTerm);
  return terms;
}

// Only active visible obligations. No future income from a hoped-for score.
export function termBudget(
  input: AiDecisionInput,
  available: number,
  additionalTerm?: number,
) {
  const terms = activeTerms(input, additionalTerm);
  // Installation-only credits expire before the next payment.
  const durable = Math.max(
    0,
    available - (input.playerView.own.installRezOnlyCredits ?? 0),
  );
  let due = 0,
    creditsAfter = durable;
  for (const term of terms) {
    const payment = quoteCorpTermPayment(creditsAfter, term);
    due += payment.due;
    creditsAfter = payment.creditsAfter;
  }
  return {
    contracts: terms.length,
    due,
    creditsAfter,
    covered: durable >= due,
  };
}
