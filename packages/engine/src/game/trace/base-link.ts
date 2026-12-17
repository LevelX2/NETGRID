import { CARD_DEFINITIONS_BY_ID } from "../../card-definitions";
/**
 * ARCH-11 Base-Link Choice Boundary.
 * Bestimmt und validiert Base-Link-Choices.
 * Orchestriert keinen ganzen Trace.
 * Keine Runner-Bid-/Corp-Bid-/Post-Bid-Link-Logik.
 * Keine Payment-Neuinterpretation.
 * Kein Import aus index.ts.
 */
import {
  type CardDefinition,
  type CardDefinitionId,
  type CardInstance,
  type CardInstanceId,
  type GameState,
  type LegalAction,
} from "@netgrid/shared";
import { cardImplementationForDefinitionId } from "../../card-implementations/registry";
import { limitRunActionSpendingCapacity } from "../payment/run-action-spending-cap";
import type {
  ActivatedCardAbilityImplementation,
  IncreaseTraceLinkEffectImplementation,
  UseBaseLinkEffectImplementation,
} from "../../ability-engine/definition-types";
import {
  assertTraceBaseLinkUnused,
  currentTrace,
  requireTracePhase,
} from "./trace-state";

export type TraceBaseLinkChoiceQuote = {
  sourceCardInstanceId: CardInstanceId;
  sourceDefinitionId: CardDefinitionId;
  label: string;
  baseLinkValue: number;
  creditCost: number;
  canUse: boolean;
  rewardCreditsOnAvoidTrace?: number;
  publicPayload: NonNullable<LegalAction["payload"]>;
};

export type TraceBaseLinkCardImplementationQuote = {
  sourceDefinitionId: CardDefinitionId;
  label: string;
  baseLinkValue: number;
  creditCost: number;
  endsRunAfterEncounter: boolean;
  rewardCreditsOnAvoidTrace?: number;
  classicLinkModifier?: {
    creditCost: number;
    linkDelta: number;
  };
};

function mustInstance(
  source: Record<CardInstanceId, CardInstance>,
  id: CardInstanceId,
): CardInstance {
  const instance = source[id];
  if (!instance) throw new Error(`CardInstance fehlt: ${id}`);
  return instance;
}

function definitionFor(state: GameState, id: CardInstanceId): CardDefinition {
  const instance = mustInstance(state.cardInstances, id);
  const definition = CARD_DEFINITIONS_BY_ID[instance.definitionId];
  if (!definition)
    throw new Error(`Unbekannte Karte: ${instance.definitionId}`);
  return definition;
}

function runnerInstalledCardIds(state: GameState): CardInstanceId[] {
  return [
    ...state.runner.rig.programs,
    ...state.runner.rig.hardware,
    ...state.runner.rig.resources,
  ];
}

function creditCostForTraceBaseLinkAbility(
  ability: ActivatedCardAbilityImplementation,
): number {
  const creditCosts = ability.costs.filter((cost) => cost.kind === "credit");
  if (
    ability.costs.length !== 1 ||
    creditCosts.length !== 1 ||
    !Number.isInteger(creditCosts[0]?.amount) ||
    (creditCosts[0]?.amount ?? 0) < 0
  ) {
    throw new Error(
      "Trace CardImplementation ability supports exactly one nonnegative credit cost.",
    );
  }
  return creditCosts[0]!.amount;
}

function activatedCardImplementationTraceBaseLinkAbilities(
  definition: CardDefinition,
): Array<{ ability: ActivatedCardAbilityImplementation; index: number }> {
  return (
    cardImplementationForDefinitionId(definition.id)
      ?.abilities?.map((ability, index) => ({ ability, index }))
      .filter(
        (
          entry,
        ): entry is {
          ability: ActivatedCardAbilityImplementation;
          index: number;
        } =>
          entry.ability.kind === "activated" &&
          entry.ability.timing === "trace_base_link_window",
      ) ?? []
  );
}

function useBaseLinkEffect(
  ability: ActivatedCardAbilityImplementation,
): UseBaseLinkEffectImplementation | undefined {
  const effects = ability.effects.filter(
    (effect): effect is UseBaseLinkEffectImplementation =>
      effect.kind === "use_base_link",
  );
  if (effects.length > 1)
    throw new Error(
      "Trace base-link ability has multiple use_base_link effects.",
    );
  return effects[0];
}

function isTraceLinkForceJackOutDefinition(
  definitionId: CardDefinitionId,
): boolean {
  return (
    cardImplementationForDefinitionId(definitionId)?.runnerUtilityLongtail
      ?.kind === "trace_link_end_run_after_encounter"
  );
}

function isTraceLinkForceJackOutSource(
  state: GameState,
  cardId: CardInstanceId,
): boolean {
  return isTraceLinkForceJackOutDefinition(definitionFor(state, cardId).id);
}

export function installedTraceBaseLinkCardImplementation(
  definition: CardDefinition,
): boolean {
  return activatedCardImplementationTraceBaseLinkAbilities(definition).some(
    ({ ability }) =>
      useBaseLinkEffect(ability) ||
      ability.effects.some((e) => e.kind === "roll_die_for_base_link"),
  );
}

export function traceBaseLinkChoicePublicPayload(
  quote: TraceBaseLinkChoiceQuote,
): NonNullable<LegalAction["payload"]> {
  return { ...quote.publicPayload };
}

function cardImplementationQuoteForAbility(
  definition: CardDefinition,
  ability: ActivatedCardAbilityImplementation,
): TraceBaseLinkCardImplementationQuote | undefined {
  const effect = useBaseLinkEffect(ability);
  if (!effect) return undefined;
  const creditCost = creditCostForTraceBaseLinkAbility(ability);
  if (
    ability.limit?.kind !== "one_base_link_card_per_trace_attempt" ||
    ability.limit.scope !== "trace_attempt"
  )
    throw new Error("Base-link abilities require the trace-attempt limit.");
  if (
    !Number.isInteger(effect.baseLink) ||
    effect.baseLink < 0 ||
    effect.visibility !== "public"
  )
    throw new Error("Base-link effect is invalid.");
  const classicLinkModifier = classicLinkModifierForDefinition(definition);
  return {
    sourceDefinitionId: definition.id,
    label: definition.title,
    baseLinkValue: effect.baseLink,
    creditCost,
    endsRunAfterEncounter: isTraceLinkForceJackOutDefinition(definition.id),
    ...(effect.rewardCreditsOnAvoidTrace
      ? { rewardCreditsOnAvoidTrace: effect.rewardCreditsOnAvoidTrace }
      : {}),
    ...(classicLinkModifier ? { classicLinkModifier } : {}),
  };
}

export function traceBaseLinkCardImplementationQuotesForDefinition(
  definitionId: CardDefinitionId,
): TraceBaseLinkCardImplementationQuote[] {
  const definition = CARD_DEFINITIONS_BY_ID[definitionId];
  if (!definition) return [];
  return activatedCardImplementationTraceBaseLinkAbilities(definition)
    .map(({ ability }) =>
      cardImplementationQuoteForAbility(definition, ability),
    )
    .filter(
      (quote): quote is TraceBaseLinkCardImplementationQuote =>
        quote !== undefined,
    );
}

function classicLinkModifierForDefinition(
  definition: CardDefinition,
): TraceBaseLinkCardImplementationQuote["classicLinkModifier"] | undefined {
  const candidates =
    cardImplementationForDefinitionId(definition.id)?.abilities?.flatMap(
      (ability) => {
        if (
          ability.kind !== "activated" ||
          ability.timing !== "trace_post_bid_link_window" ||
          ability.limit !== undefined
        ) {
          return [];
        }
        const creditCosts = ability.costs.filter(
          (cost) => cost.kind === "credit",
        );
        const linkEffects = ability.effects.filter(
          (effect): effect is IncreaseTraceLinkEffectImplementation =>
            effect.kind === "increase_trace_link",
        );
        if (
          ability.costs.length !== 1 ||
          creditCosts.length !== 1 ||
          !Number.isInteger(creditCosts[0]?.amount) ||
          (creditCosts[0]?.amount ?? 0) <= 0 ||
          linkEffects.length !== 1 ||
          !Number.isInteger(linkEffects[0]?.amount) ||
          (linkEffects[0]?.amount ?? 0) <= 0 ||
          linkEffects[0]?.visibility !== "public"
        ) {
          return [];
        }
        return [
          {
            creditCost: creditCosts[0]!.amount,
            linkDelta: linkEffects[0]!.amount,
          },
        ];
      },
    ) ?? [];
  if (candidates.length > 1) {
    throw new Error(
      "Eine Base-Link-Karte hat mehrere wiederholbare Classic-Link-Modifikatoren.",
    );
  }
  return candidates[0];
}

function quoteForAbility(
  state: GameState,
  sourceCardInstanceId: CardInstanceId,
  definition: CardDefinition,
  ability: ActivatedCardAbilityImplementation,
): TraceBaseLinkChoiceQuote | undefined {
  const implementationQuote = cardImplementationQuoteForAbility(
    definition,
    ability,
  );
  if (!implementationQuote) return undefined;
  if (isTraceLinkForceJackOutSource(state, sourceCardInstanceId) && !state.run)
    return undefined;
  if (state.runner.credits < implementationQuote.creditCost) return undefined;
  if (
    limitRunActionSpendingCapacity(state, implementationQuote.creditCost) <
    implementationQuote.creditCost
  )
    return undefined;
  return {
    sourceCardInstanceId,
    sourceDefinitionId: implementationQuote.sourceDefinitionId,
    label: implementationQuote.label,
    baseLinkValue: implementationQuote.baseLinkValue,
    creditCost: implementationQuote.creditCost,
    canUse: true,
    ...(implementationQuote.rewardCreditsOnAvoidTrace
      ? {
          rewardCreditsOnAvoidTrace:
            implementationQuote.rewardCreditsOnAvoidTrace,
        }
      : {}),
    publicPayload: {
      baseLinkUsed: true,
      traceBaseLinkSourceDefinitionId: implementationQuote.sourceDefinitionId,
      traceBaseLinkCostPaid: implementationQuote.creditCost,
      baseLinkValue: implementationQuote.baseLinkValue,
      ...(implementationQuote.rewardCreditsOnAvoidTrace
        ? {
            traceAvoidRewardCredits:
              implementationQuote.rewardCreditsOnAvoidTrace,
          }
        : {}),
    },
  };
}

export function quoteTraceBaseLinkChoices(
  state: GameState,
  trace = state.trace,
): TraceBaseLinkChoiceQuote[] {
  const activeTrace = trace ?? currentTrace(state);
  if (!activeTrace || activeTrace.status !== "base_link") return [];
  if (activeTrace.baseLinkSourceId) return [];
  const quotes: TraceBaseLinkChoiceQuote[] = [];
  for (const cardId of runnerInstalledCardIds(state).sort()) {
    const instance = state.cardInstances[cardId];
    if (!instance || instance.controller !== "runner") continue;
    const definition = definitionFor(state, cardId);
    for (const { ability } of activatedCardImplementationTraceBaseLinkAbilities(
      definition,
    )) {
      const quote = quoteForAbility(state, cardId, definition, ability);
      if (quote) quotes.push(quote);
    }
  }
  return quotes;
}

export function quoteTraceBaseLinkChoice(
  state: GameState,
  sourceCardInstanceId: CardInstanceId,
): TraceBaseLinkChoiceQuote {
  const quote = quoteTraceBaseLinkChoices(state).find(
    (candidate) => candidate.sourceCardInstanceId === sourceCardInstanceId,
  );
  if (!quote) throw new Error("Diese Base-Link-Quelle ist nicht legal.");
  return quote;
}

export function assertTraceBaseLinkChoiceValid(
  state: GameState,
  sourceCardInstanceId: CardInstanceId,
): TraceBaseLinkChoiceQuote {
  const trace = requireTracePhase(state, "base_link");
  assertTraceBaseLinkUnused(trace);
  const quote = quoteTraceBaseLinkChoice(state, sourceCardInstanceId);
  if (!quote.canUse) throw new Error("Diese Base-Link-Quelle ist nicht legal.");
  return quote;
}

/** A die offer has no numeric link quote until the Runner uses it. */
export function quoteRolledTraceBaseLinkChoices(
  state: GameState,
  trace = state.trace,
) {
  if (
    !trace ||
    trace.status !== "base_link" ||
    trace.baseLinkSourceId !== undefined
  )
    return [];
  return runnerInstalledCardIds(state)
    .sort()
    .flatMap((id) => {
      const instance = state.cardInstances[id];
      if (
        !instance ||
        instance.controller !== "runner" ||
        !instance.faceup ||
        instance.maintenance
      )
        return [];
      const definition = definitionFor(state, id);
      const bindings = activatedCardImplementationTraceBaseLinkAbilities(
        definition,
      ).filter(({ ability }) =>
        ability.effects.some((e) => e.kind === "roll_die_for_base_link"),
      );
      if (!bindings.length) return [];
      const ability = bindings[0]!.ability;
      const effect = ability.effects[0];
      if (
        bindings.length !== 1 ||
        ability.effects.length !== 1 ||
        effect?.kind !== "roll_die_for_base_link" ||
        effect.dieFaces !== 6 ||
        effect.rewardCreditsOnAvoidTrace !== 1 ||
        effect.visibility !== "public" ||
        creditCostForTraceBaseLinkAbility(ability) !== 0 ||
        ability.limit?.kind !== "one_base_link_card_per_trace_attempt" ||
        ability.limit.scope !== "trace_attempt"
      )
        throw Error("trace_die_base_link_contract_invalid");
      return [
        {
          sourceCardInstanceId: id,
          sourceDefinitionId: definition.id,
          label: definition.title,
          creditCost: 0,
          rewardCreditsOnAvoidTrace: effect.rewardCreditsOnAvoidTrace,
        },
      ];
    });
}
