import { runnerBaseLinkAfterResourceRestrictions } from "../run/runner-trace-subroutine-restriction";
import { CARD_DEFINITIONS_BY_ID } from "../../card-definitions";
import {
  type CardDefinition,
  type CardInstanceId,
  type GameState,
  type Side,
  type VisibleRunnerTraceSupportQuote,
} from "@netgrid/shared";
import { cardImplementationForDefinitionId } from "../../card-implementations/registry";
import {
  installedTraceBaseLinkCardImplementation,
  traceBaseLinkCardImplementationQuotesForDefinition,
} from "../trace/base-link";
import {
  isRestrictedHostedCreditSource,
  restrictedHostedCreditSourceIds,
} from "../run/run-duration-payment";
import type { ActivatedCardAbilityImplementation } from "../../ability-engine/definition-types";
import { visibleRunnerRigCardForViewer } from "./card-view";
import { runnerCostPenaltySupportCreditCapacity } from "../payment";
import { traceRulesDefinitionForState } from "../trace/trace-rules-profile";

function definitionFor(
  state: GameState,
  cardId: CardInstanceId,
): CardDefinition {
  const definitionId = state.cardInstances[cardId]?.definitionId;
  const definition = definitionId
    ? CARD_DEFINITIONS_BY_ID[definitionId]
    : undefined;
  if (!definition) throw new Error(`Unbekannte Karte: ${cardId}`);
  return definition;
}

function runnerInstalledCardIds(state: GameState): CardInstanceId[] {
  return [
    ...state.runner.rig.programs,
    ...state.runner.rig.hardware,
    ...state.runner.rig.resources,
  ];
}

function runnerCoreLink(state: GameState): number {
  const identity = definitionFor(state, state.runner.identity);
  const baseLink = identity.baseLink ?? 0;
  const staticModifier = (identity.modifiers ?? [])
    .filter(
      (modifier) =>
        modifier.side === "runner" &&
        modifier.kind === "base_link" &&
        modifier.duration === "static",
    )
    .reduce((total, modifier) => total + modifier.amount, 0);
  const cryingReduction =
    Math.max(
      0,
      Math.floor(
        state.cardInstances[state.runner.identity]?.counters?.crying ?? 0,
      ),
    ) * 2;
  return Math.max(0, baseLink + staticModifier - cryingReduction);
}

/**
 * Projects precisely the public Runner-side inputs needed to assess a trace
 * during a run. This intentionally shares the same implementation contracts
 * as the trace runtime instead of asking AI consumers to inspect cards.
 */
export function visibleRunnerTraceSupportQuote(
  state: GameState,
): VisibleRunnerTraceSupportQuote {
  const coreLink = runnerCoreLink(state);
  const installedCards = runnerInstalledCardIds(state);
  const installedStaticLink = installedCards.reduce((best, cardId) => {
    const definition = definitionFor(state, cardId);
    if (installedTraceBaseLinkCardImplementation(definition)) return best;
    return Math.max(best, definition.baseLink ?? 0);
  }, 0);
  const baseLinkOptions: Array<
    VisibleRunnerTraceSupportQuote["baseLinkOptions"][number]
  > = [
    {
      baseLink: runnerBaseLinkAfterResourceRestrictions(state, coreLink + installedStaticLink),
      activationCost: 0,
      safeForAccess: true,
    },
  ];
  for (const cardId of installedCards) {
    const definition = definitionFor(state, cardId);
    for (const quote of traceBaseLinkCardImplementationQuotesForDefinition(
      definition.id,
    )) {
      baseLinkOptions.push({
        baseLink: runnerBaseLinkAfterResourceRestrictions(state, coreLink + quote.baseLinkValue),
        activationCost: quote.creditCost,
        ...(quote.rewardCreditsOnAvoidTrace
          ? { rewardCreditsOnAvoidTrace: quote.rewardCreditsOnAvoidTrace }
          : {}),
        safeForAccess: !quote.endsRunAfterEncounter,
        sourceDefinitionId: quote.sourceDefinitionId,
        sourceTitle: quote.label,
        ...(quote.endsRunAfterEncounter
          ? { sideEffect: "ends_run_after_encounter" as const }
          : {}),
      });
    }
  }
  const traceCreditSources: Array<
    VisibleRunnerTraceSupportQuote["traceCreditSources"][number]
  > = restrictedHostedCreditSourceIds(state, "increase_link").map((cardId) => {
    const definition = definitionFor(state, cardId);
    return {
      sourceCardInstanceId: cardId,
      sourceDefinitionId: definition.id,
      amount: Math.max(
        0,
        Math.floor(
          state.cardInstances[cardId]?.counters?.[
            isRestrictedHostedCreditSource(definition)
              ? "bit"
              : "recurring_credit"
          ] ?? 0,
        ),
      ),
      isStealth: definition.subtypes.includes("stealth"),
    };
  });
  const traceCreditPool = traceCreditSources.reduce(
    (total, source) => total + source.amount,
    0,
  );
  const traceWindowOptions = visibleTraceWindowOptions(state, installedCards);
  return {
    traceCreditPool,
    traceCreditSources,
    baseLinkOptions,
    postBidLinkOptions: traceWindowOptions.postBidLinkOptions,
    traceSuccessCancelOptions: traceWindowOptions.traceSuccessCancelOptions,
  };
}

export function visibleRunnerTraceBidCapacity(
  state: GameState,
  viewer: Side,
): number {
  const quote = visibleRunnerTraceSupportQuote(state);
  const visibleTraceCredits = quote.traceCreditSources.reduce(
    (total, source) =>
      viewer === "runner" ||
      visibleRunnerRigCardForViewer(state, source.sourceCardInstanceId, viewer)
        .known !== false
        ? total + source.amount
        : total,
    0,
  );
  const visibleSupportCredits =
    viewer === "runner" ? runnerCostPenaltySupportCreditCapacity(state) : 0;
  return Math.max(
    0,
    Math.floor(
      state.runner.credits + visibleTraceCredits + visibleSupportCredits,
    ),
  );
}

/** Public pre-reveal upper bound. Extra response windows and hidden installed
 * support remain unknown instead of being assigned a fictitious zero cost. */
export function visibleRunnerMaximumPreRevealTraceStrength(
  state: GameState,
): number | undefined {
  const installed = runnerInstalledCardIds(state);
  if (
    installed.some(
      (id) => !visibleRunnerRigCardForViewer(state, id, "corp").known,
    )
  )
    return undefined;
  const support = visibleRunnerTraceSupportQuote(state);
  if (
    support.postBidLinkOptions.length ||
    support.traceSuccessCancelOptions.length
  )
    return undefined;
  const capacity = visibleRunnerTraceBidCapacity(state, "runner");
  const runLink = Math.max(0, Math.floor(state.run?.runTraceLinkBonus ?? 0));
  if (traceRulesDefinitionForState(state).profile === "modern_open")
    return (
      runLink +
      Math.max(
        ...support.baseLinkOptions
          .filter((option) => option.activationCost <= capacity)
          .map((option) => option.baseLink + capacity - option.activationCost),
      )
    );
  let maximum = support.baseLinkOptions[0]!.baseLink + runLink;
  const core = runnerCoreLink(state) + runLink;
  for (const id of installed) {
    for (const quote of traceBaseLinkCardImplementationQuotesForDefinition(
      definitionFor(state, id).id,
    )) {
      if (quote.creditCost > capacity) continue;
      const modifier = quote.classicLinkModifier;
      if (modifier && modifier.creditCost <= 0) return undefined;
      maximum = Math.max(
        maximum,
        core +
          quote.baseLinkValue +
          (modifier
            ? Math.floor((capacity - quote.creditCost) / modifier.creditCost) *
              modifier.linkDelta
            : 0),
      );
    }
  }
  return maximum;
}

function visibleTraceWindowOptions(
  state: GameState,
  installedCards: CardInstanceId[],
): Pick<
  VisibleRunnerTraceSupportQuote,
  "postBidLinkOptions" | "traceSuccessCancelOptions"
> {
  const postBidLinkOptions: Array<
    VisibleRunnerTraceSupportQuote["postBidLinkOptions"][number]
  > = [];
  const traceSuccessCancelOptions: Array<
    VisibleRunnerTraceSupportQuote["traceSuccessCancelOptions"][number]
  > = [];
  for (const cardId of installedCards) {
    const instance = state.cardInstances[cardId];
    if (!instance || instance.controller !== "runner") continue;
    const definition = definitionFor(state, cardId);
    const implementation = cardImplementationForDefinitionId(definition.id);
    const safeForAccess =
      implementation?.runnerUtilityLongtail?.kind !==
      "trace_link_end_run_after_encounter";
    for (const ability of implementation?.abilities ?? []) {
      if (ability.kind !== "activated") continue;
      if (ability.timing === "trace_post_bid_link_window") {
        const cost = traceWindowAbilityCost(ability);
        if (cost.tapSource && instance.tapped === true) continue;
        const effect = singlePublicTraceLinkEffect(ability);
        if (!effect) continue;
        const limitOncePerTrace =
          cost.tapSource ||
          cost.trashSource ||
          (ability.limit?.kind === "once_per_trace_per_source" &&
            ability.limit.scope === "source");
        if (
          limitOncePerTrace &&
          state.trace?.postBidLinkSourceIds?.includes(cardId)
        )
          continue;
        postBidLinkOptions.push({
          sourceCardInstanceId: cardId,
          sourceDefinitionId: definition.id,
          sourceTitle: definition.title,
          linkDelta: effect.amount,
          activationCost: cost.creditCost,
          tapSource: cost.tapSource,
          trashSource: cost.trashSource,
          safeForAccess,
          useLimit: {
            kind: limitOncePerTrace
              ? "once_per_trace"
              : "repeatable_while_legal",
          },
          ...(effect.rewardCreditsOnAvoidTrace
            ? {
                rewardCreditsOnAvoidTrace: effect.rewardCreditsOnAvoidTrace,
              }
            : {}),
        });
        continue;
      }
      if (ability.timing === "trace_success_cancel_window") {
        const cost = traceWindowAbilityCost(ability);
        if (cost.tapSource && instance.tapped === true) continue;
        if (!(cost.tapSource || cost.trashSource)) continue;
        traceSuccessCancelOptions.push({
          sourceCardInstanceId: cardId,
          sourceDefinitionId: definition.id,
          sourceTitle: definition.title,
          activationCost: cost.creditCost,
          tapSource: cost.tapSource,
          trashSource: cost.trashSource,
        });
      }
    }
  }
  return { postBidLinkOptions, traceSuccessCancelOptions };
}

function traceWindowAbilityCost(ability: ActivatedCardAbilityImplementation): {
  creditCost: number;
  tapSource: boolean;
  trashSource: boolean;
} {
  const creditCosts = ability.costs.filter((cost) => cost.kind === "credit");
  const tapCosts = ability.costs.filter((cost) => cost.kind === "tap_source");
  const trashCosts = ability.costs.filter(
    (cost) => cost.kind === "trash_source",
  );
  if (
    ability.costs.length !==
      creditCosts.length + tapCosts.length + trashCosts.length ||
    creditCosts.length > 1 ||
    tapCosts.length + trashCosts.length > 1 ||
    (creditCosts.length === 0 &&
      tapCosts.length === 0 &&
      trashCosts.length === 0) ||
    !Number.isInteger(creditCosts[0]?.amount ?? 0) ||
    (creditCosts[0]?.amount ?? 0) < 0 ||
    (tapCosts[0] && tapCosts[0].amount !== 1) ||
    (trashCosts[0] && trashCosts[0].amount !== 1)
  ) {
    throw new Error(
      "Trace CardImplementation ability supports nonnegative credit and optional source costs.",
    );
  }
  return {
    creditCost: creditCosts[0]?.amount ?? 0,
    tapSource: tapCosts.length === 1,
    trashSource: trashCosts.length === 1,
  };
}

function singlePublicTraceLinkEffect(
  ability: ActivatedCardAbilityImplementation,
): { amount: number; rewardCreditsOnAvoidTrace?: number } | undefined {
  const effects = ability.effects.filter(
    (effect) => effect.kind === "increase_trace_link",
  );
  if (effects.length > 1)
    throw new Error(
      "Trace link ability has multiple increase_trace_link effects.",
    );
  const effect = effects[0];
  if (!effect) return undefined;
  if (
    !Number.isInteger(effect.amount) ||
    effect.amount <= 0 ||
    effect.visibility !== "public" ||
    (effect.rewardCreditsOnAvoidTrace !== undefined &&
      (!Number.isInteger(effect.rewardCreditsOnAvoidTrace) ||
        effect.rewardCreditsOnAvoidTrace < 0))
  ) {
    throw new Error("Trace link effect is invalid.");
  }
  return {
    amount: effect.amount,
    ...(effect.rewardCreditsOnAvoidTrace
      ? { rewardCreditsOnAvoidTrace: effect.rewardCreditsOnAvoidTrace }
      : {}),
  };
}
