import { icebreakerStrengthModifier } from "../../ability-engine/icebreaker-strength-modifiers";
import { CARD_DEFINITIONS_BY_ID } from "../../card-definitions";
import {
  type CardInstanceId,
  type GameState,
  type VisibleCard,
  type VisibleCorpIceRezResourceExchangeQuote,
  type VisibleEffectiveIceRunQuote,
} from "@netgrid/shared";
import {
  icebreakerAbilitiesForDefinition,
  type RuntimeIcebreakerAbility,
} from "../../ability-engine/icebreaker-abilities";
import { visibleRunnerRigCardForViewer } from "./card-view";
import { visibleEffectiveIceRunQuote } from "./visible-run-quote";
import { projectFixedCorpIcePostRezState } from "./fixed-ice-post-rez-state";
import {
  availableRunnerRunCreditPool,
  availableRunnerRunCredits,
  hostedPaymentCredits,
  runDurationPaymentHost,
} from "../run/run-duration-payment";

type CompleteRunnerBreak = Extract<
  Extract<VisibleCorpIceRezResourceExchangeQuote, { complete: true }>,
  { runnerBreak: unknown }
>["runnerBreak"];

type BreakRead =
  | { kind: "exact"; quote: CompleteRunnerBreak }
  | { kind: "not_applicable" }
  | { kind: "unknown" };

/**
 * Projects one deterministic, direct current-run breaker exchange from the
 * Engine's card-implementation descriptors. The projection is intentionally
 * conservative: it is available only for the exact currently approached ICE
 * and it fails closed as soon as an unsupported ability effect or incomplete
 * visible card would affect that encounter. Other layers are deliberately not
 * folded into this quote; after the encounter the Engine projects the then
 * current layer again from the mutated state.
 */
export function visibleCorpIceRezResourceExchangeQuote(
  state: GameState,
  iceId: CardInstanceId,
  visibleIce: VisibleCard,
  options: {
    hardEndTheRunSubroutineCountAfterRez?: number;
    subtypesAfterRez?: readonly string[];
  } = {},
): VisibleCorpIceRezResourceExchangeQuote | undefined {
  const server = state.corp.servers.find((candidate) =>
    candidate.ice.includes(iceId),
  );
  if (!server || !visibleIce.known || !visibleIce.definitionId) {
    return undefined;
  }
  const binding = {
    context: "installed" as const,
    cardId: iceId,
    targetServerId: server.id,
    projectedServerId: server.id,
    expiresAtStateVersion: state.stateVersion,
  };
  const source = state.cardInstances[iceId];
  const run = state.run;
  if (
    !source ||
    source.rezzed ||
    !run ||
    run.attackedServerId !== server.id ||
    run.position.kind !== "ice" ||
    run.position.serverId !== server.id ||
    run.approachedIceId !== iceId ||
    server.ice[run.position.iceIndex] !== iceId
  ) {
    return {
      ...binding,
      complete: false,
      reason: "not_current_approached_ice",
    };
  }
  if (
    run.bypassFirstIceRemaining === true ||
    run.secretSpendGuessRunAutoPassIceId === iceId
  )
    return {
      ...binding,
      complete: false,
      reason: "current_encounter_bypassed",
    };
  const projectedVisibleIce: VisibleCard = {
    ...visibleIce,
    known: true,
    rezzed: true,
    ...(options.subtypesAfterRez
      ? { subtypes: [...options.subtypesAfterRez] }
      : {}),
  };
  // Passive subroutine providers inspect the actual source's active state,
  // not just VisibleCard.rezzed. Share the fixed post-rez flags with run quotes.
  const projectedState = projectFixedCorpIcePostRezState(state, iceId);
  const projectedRunQuote = projectedState
    ? visibleEffectiveIceRunQuote(projectedState, iceId, projectedVisibleIce)
    : undefined;
  if (!projectedRunQuote)
    return {
      ...binding,
      complete: false,
      reason: "effective_run_projection_unavailable",
    };
  const endTheRunCount =
    options.hardEndTheRunSubroutineCountAfterRez ??
    hardEndTheRunSubroutineCount(projectedRunQuote);
  if (endTheRunCount <= 0) {
    return {
      ...binding,
      complete: false,
      reason: "no_hard_end_the_run_subroutine",
    };
  }
  if (!hasOnlyDirectBreakCosts(projectedRunQuote)) {
    return {
      ...binding,
      complete: false,
      reason: "unsupported_encounter_cost_projection",
    };
  }
  return visibleCurrentIceBreakExchange(
    state,
    iceId,
    projectedVisibleIce,
    projectedRunQuote,
    endTheRunCount,
  );
}

/** Exact visible breaker payment facts shared by rez and paid encounter defense. */
export function visibleCurrentIceBreakExchange(
  state: GameState,
  iceId: CardInstanceId,
  projectedVisibleIce: VisibleCard,
  projectedRunQuote: VisibleEffectiveIceRunQuote,
  endTheRunCount: number,
): VisibleCorpIceRezResourceExchangeQuote {
  const server = state.corp.servers.find((server) =>
    server.ice.includes(iceId),
  );
  if (!server)
    throw new Error(
      "Current ICE break exchange has no installed server binding.",
    );
  const binding = {
    context: "installed" as const,
    cardId: iceId,
    targetServerId: server.id,
    projectedServerId: server.id,
    expiresAtStateVersion: state.stateVersion,
  };
  return {
    ...binding,
    ...visibleRunnerBreakExchangeFacts(
      state,
      iceId,
      projectedVisibleIce,
      projectedRunQuote,
      endTheRunCount,
    ),
  };
}

type WithoutInstalledBinding<T> = T extends unknown
  ? Omit<
      T,
      | "context"
      | "cardId"
      | "targetServerId"
      | "projectedServerId"
      | "expiresAtStateVersion"
    >
  : never;

/** Payment facts only; callers retain their own installed/temporary binding. */
export function visibleRunnerBreakExchangeFacts(
  state: GameState,
  iceId: CardInstanceId,
  projectedVisibleIce: VisibleCard,
  projectedRunQuote: VisibleEffectiveIceRunQuote,
  endTheRunCount: number,
): WithoutInstalledBinding<VisibleCorpIceRezResourceExchangeQuote> {
  if (
    state.run?.phase === "encounter_ice" &&
    state.run.encounteredIceId === iceId &&
    state.run.noBreakSubroutinesActive
  ) {
    return {
      complete: true,
      hardEndTheRunSubroutineCount: endTheRunCount,
      runnerBreakUnavailable: {
        reason: "no_visible_eligible_breaker",
        evidenceSource: "engine_icebreaker_ability",
      },
    };
  }
  const runnerRig = [
    ...state.runner.rig.programs,
    ...state.runner.rig.hardware,
    ...state.runner.rig.resources,
  ].map((cardId) => visibleRunnerRigCardForViewer(state, cardId, "corp"));
  const activeRunnerRig = runnerRig.filter(
    (card) => !cardIsInactiveConcealedRunnerResource(card),
  );
  if (activeRunnerRig.some((card) => !validVisibleRunnerCard(card))) {
    return {
      complete: false,
      reason: "visible_runner_break_projection_unknown",
    };
  }
  const runnerStealthCreditsAvailable = activeRunnerRig.reduce(
    (total, card) =>
      total +
      (card.definitionId &&
      CARD_DEFINITIONS_BY_ID[card.definitionId]?.subtypes.some(
        (subtype) => normalizeSubtype(subtype) === "stealth",
      )
        ? hostedPaymentCredits(state, card.instanceId)
        : 0),
    0,
  );
  const reads = activeRunnerRig.map((breaker) =>
    quoteRunnerBreak({
      breaker:
        typeof breaker.strength === "number"
          ? {
              ...breaker,
              strength:
                breaker.strength -
                icebreakerStrengthModifier(state, breaker.instanceId) +
                icebreakerStrengthModifier(state, breaker.instanceId, iceId),
            }
          : breaker,
      ice: projectedVisibleIce,
      endTheRunCount,
      additionalBreakCost:
        projectedRunQuote.breakSubroutineAdditionalCostPerSubroutine ?? 0,
      runnerCredits: state.runner.credits,
      runnerAvailableCredits: availableRunnerRunCreditPool(
        runDurationPaymentHost(state),
        breaker.instanceId,
      ),
      runnerSpendableCredits: availableRunnerRunCredits(
        runDurationPaymentHost(state),
        breaker.instanceId,
      ),
      runnerStealthCreditsAvailable,
    }),
  );
  if (reads.some((read) => read.kind === "unknown")) {
    return {
      complete: false,
      reason: "visible_runner_break_projection_unknown",
    };
  }
  const choices = reads
    .flatMap((read) => (read.kind === "exact" ? [read.quote] : []))
    .sort(compareRunnerBreakQuotes);
  const best = choices[0];
  return best
    ? {
        complete: true,
        hardEndTheRunSubroutineCount: endTheRunCount,
        runnerBreak: best,
      }
    : {
        complete: true,
        hardEndTheRunSubroutineCount: endTheRunCount,
        runnerBreakUnavailable: {
          reason: "no_visible_eligible_breaker",
          evidenceSource: "engine_icebreaker_ability",
        },
      };
}

function hardEndTheRunSubroutineCount(
  quote: VisibleEffectiveIceRunQuote,
): number {
  return quote.subroutines.filter(
    (subroutine) =>
      subroutine.type === "end_the_run" ||
      subroutine.type === "end_the_run_and_trash_source_at_end_of_turn" ||
      subroutine.type === "end_the_run_and_runner_forgoes_next_action",
  ).length;
}

function hasOnlyDirectBreakCosts(quote: VisibleEffectiveIceRunQuote): boolean {
  return (
    Number.isSafeInteger(
      quote.breakSubroutineAdditionalCostPerSubroutine ?? 0,
    ) &&
    (quote.breakSubroutineAdditionalCostPerSubroutine ?? 0) >= 0 &&
    quote.conditionalEncounterEffects === undefined &&
    quote.encounterTemporaryTraceCredits === undefined
  );
}

function validVisibleRunnerCard(card: VisibleCard): boolean {
  if (card.known !== true || !card.definitionId) return false;
  return CARD_DEFINITIONS_BY_ID[card.definitionId] !== undefined;
}

function cardIsInactiveConcealedRunnerResource(card: VisibleCard): boolean {
  return (
    card.known === false &&
    card.concealed === true &&
    card.hiddenRunnerResource === true &&
    card.type === "resource" &&
    card.rezzed === false
  );
}

function quoteRunnerBreak(params: {
  breaker: VisibleCard;
  ice: VisibleCard;
  endTheRunCount: number;
  additionalBreakCost: number;
  runnerCredits: number;
  runnerAvailableCredits: number;
  runnerSpendableCredits: number;
  runnerStealthCreditsAvailable: number;
}): BreakRead {
  const {
    breaker,
    ice,
    endTheRunCount,
    additionalBreakCost,
    runnerCredits,
    runnerAvailableCredits,
    runnerSpendableCredits,
    runnerStealthCreditsAvailable,
  } = params;
  if (!breaker.definitionId || !ice.definitionId) return { kind: "unknown" };
  const breakerDefinition = CARD_DEFINITIONS_BY_ID[breaker.definitionId];
  const iceDefinition = CARD_DEFINITIONS_BY_ID[ice.definitionId];
  if (!breakerDefinition || !iceDefinition) return { kind: "unknown" };
  if (
    !breakerDefinition.subtypes.some(
      (subtype) => normalizeSubtype(subtype) === "icebreaker",
    )
  ) {
    return { kind: "not_applicable" };
  }
  if (
    !nonNegativeSafeInteger(breaker.strength) ||
    !nonNegativeSafeInteger(ice.strength) ||
    !Array.isArray(ice.subtypes)
  ) {
    return { kind: "unknown" };
  }
  const abilities = icebreakerAbilitiesForDefinition(breakerDefinition);
  // An unset subtype is unresolved, not proof that no eligible breaker
  // exists. A publicly configured subtype is an exact matching capability.
  if (
    abilities.some(
      (ability) =>
        ability.type === "break_subroutine" &&
        ((ability.selectedIceSubtypeFromBreaker && !breaker.selectedSubtype) ||
          ability.subroutineBreakTags),
    )
  )
    return { kind: "unknown" };
  const matchingBreakAbilities = abilities.filter(
    (ability) =>
      ability.type === "break_subroutine" &&
      breakAbilityMatchesIce(
        ability,
        ice.subtypes ?? iceDefinition.subtypes,
        iceDefinition.id,
        breaker.selectedSubtype,
      ),
  );
  if (matchingBreakAbilities.length === 0) return { kind: "not_applicable" };
  const quotes: CompleteRunnerBreak[] = [];
  for (const ability of matchingBreakAbilities) {
    const quote = quoteBreakAbility({
      ability,
      abilities,
      breaker,
      ice,
      endTheRunCount,
      additionalBreakCost,
      runnerCredits,
      runnerAvailableCredits,
      runnerSpendableCredits,
      runnerStealthCreditsAvailable,
    });
    if (quote.kind === "unknown") return quote;
    if (quote.kind === "exact") quotes.push(quote.quote);
  }
  const best = quotes.sort(compareRunnerBreakQuotes)[0];
  return best ? { kind: "exact", quote: best } : { kind: "unknown" };
}

function breakAbilityMatchesIce(
  ability: RuntimeIcebreakerAbility,
  iceSubtypes: readonly string[],
  iceDefinitionId: number,
  selectedSubtype?: string,
): boolean {
  if (
    ability.iceDefinitionIds?.length &&
    !ability.iceDefinitionIds.includes(iceDefinitionId)
  )
    return false;
  if (ability.selectedIceSubtypeFromBreaker) {
    return (
      selectedSubtype !== undefined &&
      iceSubtypes.some(
        (subtype) =>
          normalizeSubtype(subtype) === normalizeSubtype(selectedSubtype),
      )
    );
  }
  if (ability.subroutineBreakTags) {
    return false;
  }
  if (ability.iceSubtype) {
    return iceSubtypes.some(
      (subtype) =>
        normalizeSubtype(subtype) === normalizeSubtype(ability.iceSubtype!),
    );
  }
  if (ability.iceSubtypes) {
    return ability.iceSubtypes.some((candidate) =>
      iceSubtypes.some(
        (subtype) => normalizeSubtype(subtype) === normalizeSubtype(candidate),
      ),
    );
  }
  return true;
}

function quoteBreakAbility(params: {
  ability: RuntimeIcebreakerAbility;
  abilities: readonly RuntimeIcebreakerAbility[];
  breaker: VisibleCard;
  ice: VisibleCard;
  endTheRunCount: number;
  additionalBreakCost: number;
  runnerCredits: number;
  runnerAvailableCredits: number;
  runnerSpendableCredits: number;
  runnerStealthCreditsAvailable: number;
}): BreakRead {
  const {
    ability,
    abilities,
    breaker,
    ice,
    endTheRunCount,
    additionalBreakCost,
    runnerCredits,
    runnerAvailableCredits,
    runnerSpendableCredits,
    runnerStealthCreditsAvailable,
  } = params;
  const breakCount = ability.count;
  if (
    ability.onUseEndRun ||
    ability.specialEffects?.some(
      (effect) =>
        effect.kind !== "run_end_trash_source_if_used" &&
        effect.kind !== "post_encounter_self_trash_check",
    ) ||
    !validCreditCost(ability.cost.credits) ||
    !nonNegativeSafeInteger(breakCount) ||
    breakCount <= 0 ||
    !breaker.definitionId
  ) {
    return { kind: "unknown" };
  }
  const requiredStrength = ice.strength!;
  const currentStrength = breaker.strength!;
  const pumps =
    requiredStrength > currentStrength
      ? quoteRequiredPumps(abilities, requiredStrength, currentStrength)
      : { kind: "exact" as const, cost: 0 };
  if (pumps.kind === "unknown") return pumps;
  const breakUses = Math.ceil(endTheRunCount / breakCount);
  const breakCredits =
    breakUses * ability.cost.credits + endTheRunCount * additionalBreakCost;
  const requiredCredits = pumps.cost + breakCredits;
  if (!Number.isSafeInteger(requiredCredits) || requiredCredits < 0) {
    return { kind: "unknown" };
  }
  if (
    !nonNegativeSafeInteger(runnerCredits) ||
    !nonNegativeSafeInteger(runnerAvailableCredits) ||
    !nonNegativeSafeInteger(runnerSpendableCredits) ||
    runnerSpendableCredits > runnerAvailableCredits ||
    runnerAvailableCredits < runnerCredits
  ) {
    return { kind: "unknown" };
  }
  // A post-break consequence cannot make an otherwise unaffordable breaker
  // route executable. Certify that lower-bound access block even when the
  // consequence itself is outside this resource-exchange schema. If the
  // Runner can pay the direct route, keep failing closed until the complete
  // consequence can be represented as part of the exchange.
  if (
    ability.postBreakStealthLoss !== undefined &&
    runnerSpendableCredits >= requiredCredits &&
    !(
      ability.postBreakStealthLossSourceMode !== undefined &&
      ability.postBreakStealthLossOptionalIfUnavailable === true &&
      runnerStealthCreditsAvailable === 0
    )
  ) {
    return { kind: "unknown" };
  }
  // The eligible pool determines payment composition. A separate spending cap
  // limits affordability, but cannot remove money from the Runner's holdings
  // or turn a fully known current-run payment into an unknown quote.
  const nonNormalRunCreditsAvailable = runnerAvailableCredits - runnerCredits;
  const nonNormalRunCreditsApplied = Math.min(
    requiredCredits,
    nonNormalRunCreditsAvailable,
  );
  const normalCreditsRequired = requiredCredits - nonNormalRunCreditsApplied;
  return {
    kind: "exact",
    quote: {
      breakerCardId: breaker.instanceId,
      breakerDefinitionId: breaker.definitionId,
      requiredCredits,
      pumpCredits: pumps.cost,
      breakCredits,
      breakUses,
      normalCreditsRequired,
      nonNormalRunCreditsApplied,
      canPayFromCurrentCredits: runnerSpendableCredits >= requiredCredits,
      paymentEvidenceSource: "engine_icebreaker_ability",
      consumedCards: ability.specialEffects?.some(
        (effect) => effect.kind === "run_end_trash_source_if_used",
      )
        ? [
            {
              cardId: breaker.instanceId,
              definitionId: breaker.definitionId,
              kind: "trash_at_run_end_after_break",
              evidenceSource: "engine_icebreaker_ability",
            },
          ]
        : [],
      ...(ability.specialEffects?.some(
        (effect) => effect.kind === "post_encounter_self_trash_check",
      )
        ? {
            randomConsequences: ability.specialEffects
              .filter(
                (effect) => effect.kind === "post_encounter_self_trash_check",
              )
              .map((effect) => ({
                cardId: breaker.instanceId,
                definitionId: breaker.definitionId!,
                kind: effect.kind,
                numerator: effect.trashDieResults.length,
                denominator: effect.dieSides,
                evidenceSource: "engine_icebreaker_ability" as const,
              })),
          }
        : {}),
    },
  };
}

function quoteRequiredPumps(
  abilities: readonly RuntimeIcebreakerAbility[],
  requiredStrength: number,
  currentStrength: number,
): { kind: "exact"; cost: number } | { kind: "unknown" } {
  const pumps = abilities.filter((ability) => ability.type === "pump_strength");
  if (pumps.length === 0) return { kind: "unknown" };
  const costs = pumps.flatMap((ability) => {
    const amount = ability.amount;
    if (
      ability.variableStrength ||
      ability.onUseEndRun ||
      !validCreditCost(ability.cost.credits) ||
      !nonNegativeSafeInteger(amount) ||
      amount <= 0
    ) {
      return [];
    }
    const uses = Math.ceil((requiredStrength - currentStrength) / amount);
    const cost = uses * ability.cost.credits;
    return Number.isSafeInteger(cost) && cost >= 0 ? [cost] : [];
  });
  if (costs.length === 0) return { kind: "unknown" };
  return { kind: "exact", cost: Math.min(...costs) };
}

function validCreditCost(value: unknown): value is number {
  return nonNegativeSafeInteger(value);
}

function nonNegativeSafeInteger(value: unknown): value is number {
  return typeof value === "number" && Number.isSafeInteger(value) && value >= 0;
}

function compareRunnerBreakQuotes(
  left: CompleteRunnerBreak,
  right: CompleteRunnerBreak,
): number {
  return (
    Number(right.canPayFromCurrentCredits) -
      Number(left.canPayFromCurrentCredits) ||
    left.requiredCredits - right.requiredCredits ||
    left.normalCreditsRequired - right.normalCreditsRequired ||
    left.consumedCards.length - right.consumedCards.length ||
    left.breakerCardId.localeCompare(right.breakerCardId)
  );
}

function normalizeSubtype(value: string): string {
  return value
    .trim()
    .toLowerCase()
    .replace(/[\s-]+/g, "_");
}
