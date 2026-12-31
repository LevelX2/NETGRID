import { isBoundChoiceSource } from "@netgrid/shared";
import {
  cardImplementationForDefinitionId,
  traceBaseLinkCardImplementationQuotesForDefinition,
  traceSuccessEffectCardImplementationQuotesForDefinition,
} from "@netgrid/engine";
import type {
  AiDecisionInput,
  EngineRandomizedTraceBidAssessment,
  EngineRandomizedTraceBidCandidate,
  TraceBidBehavioralBias,
  TraceBidStakes,
  TraceRulesProfile,
  TraceSuccessEffect,
} from "@netgrid/shared";

import type { LatestTraceContext } from "./trace-context";
import { reconstructBeliefState } from "../belief-state";
import { createAiHintsByCard, type AiCardHint } from "../ai-hints";
import { classifyTagPunishPayoffFromOntology } from "../tag-punish-ontology-consumer";
import { PlanResolutionFailure } from "../plans/plan-resolution-failure";
import { selectableChoiceOptions } from "./choice-option";
import { runnerTraceBidOrdinaryCreditDemand } from "../actions/runner-trace-bid-cost";

type PendingChoice = NonNullable<
  AiDecisionInput["playerView"]["pendingChoice"]
>;

const AI_HINTS_BY_CARD = createAiHintsByCard();

type KnownTagPunishFollowup = {
  payoffKnown: boolean;
  lethalDamage: number;
  dangerousCorpBidCapacity?: number;
};

export type TraceBidCandidateAssessment = {
  assessment: EngineRandomizedTraceBidAssessment;
  candidates: EngineRandomizedTraceBidCandidate[];
  selectedOptionId: string;
};

export function assessTraceBidCandidates(
  input: AiDecisionInput,
  choice: PendingChoice,
  traceContext: LatestTraceContext,
): TraceBidCandidateAssessment | undefined {
  const trace = input.playerView.trace;
  const profile = trace?.profile ?? input.playerView.traceRulesProfile;
  if (
    !trace ||
    !isBlindProfile(profile) ||
    choice.kind !== "bid_amount" ||
    !isBoundChoiceSource(choice.source, "trace", { traceId: trace.traceId })
  ) {
    return undefined;
  }
  const { stateVersion, timingPoint } = input.playerView;
  const requirement = input.legalActions.find(
    (action) =>
      action.type === "resolve_choice" &&
      action.side === input.side &&
      action.expiresAtStateVersion === stateVersion &&
      action.timingPoint === timingPoint &&
      action.choiceRequirements?.length === 1 &&
      action.choiceRequirements[0]?.choiceId === choice.choiceId,
  )?.choiceRequirements?.[0];
  if (
    choice.side !== input.side ||
    choice.stateVersion !== stateVersion ||
    !requirement ||
    requirement.minSelections !== 1 ||
    requirement.maxSelections !== 1
  ) {
    throw new PlanResolutionFailure("window_origin_missing", {
      side: input.side,
      stateVersion,
      timingPoint,
      legalActionTypes: input.legalActions.map(({ type }) => type),
      owner: "rules_contract",
      removalCondition:
        "A blind Trace must offer one current Engine choice for its bidding side.",
    });
  }
  const allowedOptions = new Set(requirement.optionIds);
  const allOptions = selectableChoiceOptions(choice.options)
    .flatMap((option) =>
      allowedOptions.has(option.id) &&
      Number.isSafeInteger(option.value) &&
      Number(option.value) >= 0
        ? [
            {
              optionId: option.id,
              bid: Number(option.value),
              linkDelta: runnerBidLinkDelta(input, option),
            },
          ]
        : [],
    )
    .sort(
      (left, right) =>
        left.bid - right.bid || left.optionId.localeCompare(right.optionId),
    );
  if (allOptions.length === 0) {
    throw new PlanResolutionFailure("missing_action_semantics", {
      side: input.side,
      stateVersion,
      timingPoint,
      legalActionTypes: input.legalActions.map(({ type }) => type),
      owner: "rules_contract",
      removalCondition:
        "The bid assessment requires selectable nonnegative options bound to the current Trace LegalAction.",
    });
  }
  // For bounded cash loss, bid + min(cash - bid, loss) is nondecreasing:
  // paying a larger bid cannot improve either side's immediate outcome.
  const automaticBidsDominated =
    trace.bidEffect === "automatic_success_fixed_effect" ||
    trace.bidEffect === "automatic_success_bounded_credit_loss";
  const effect = visibleTraceSuccessEffect(input, traceContext);
  const maximumRunnerStrength = comparableClassicRunnerMaximum(
    input,
    traceContext,
  );
  const guaranteedBid =
    input.side === "corp" &&
    maximumRunnerStrength !== undefined &&
    effect !== undefined &&
    effect.type !== "none" &&
    effect.type !== "add_tags_by_trace_margin_over_runner_link"
      ? Math.max(
          0,
          maximumRunnerStrength +
            (profile === "classic_blind_corp_ties" ? 0 : 1) -
            (trace.baseStrengthBonus ?? 0),
        )
      : undefined;
  // Once every public response loses to a fixed effect, additional spend has
  // no outcome delta. Blind variation must not reintroduce dominated bids.
  const ceiling =
    guaranteedBid === undefined
      ? undefined
      : allOptions.find((option) => option.bid >= guaranteedBid)?.bid;
  const options = automaticBidsDominated
    ? [allOptions[0]!]
    : allOptions.filter(
        (option) => ceiling === undefined || option.bid <= ceiling,
      );

  const currentLink = Math.max(
    0,
    Math.floor(trace.runnerLink ?? traceContext.runnerLink ?? 0),
  );
  const tagPunishFollowup = effectCreatesTag(effect)
    ? knownTagPunishFollowup(input)
    : { payoffKnown: false, lethalDamage: 0 };
  const outcomeValue = traceOutcomeValue(effect, tagPunishFollowup.payoffKnown);
  const stakes = classifyStakes(input, outcomeValue, effect, tagPunishFollowup);
  const behavioralBias = behavioralBiasFor(stakes, outcomeValue);
  const reserveTarget = reserveTargetFor(input, stakes);
  const maxBid = options.at(-1)!.bid;
  const specializedCapacity = Math.max(
    0,
    maxBid - Math.max(0, input.playerView.own.credits),
  );
  const utilities = options.map((option) => ({
    ...option,
    utility: roundedUtility(
      bidUtility({
        input,
        profile,
        bid: option.bid,
        maxBid,
        currentLink,
        runnerLinkDelta: option.linkDelta,
        outcomeValue,
        reserveTarget,
        specializedCapacity,
        effectiveTraceLimit: trace.effectiveTraceLimit,
        maximumRunnerStrength,
      }),
    ),
  }));
  const minimumSafeStrength = automaticBidsDominated
    ? undefined
    : runnerMinimumSafeStrength({
        input,
        profile,
        effect,
        tagPunishFollowup,
      });
  const safeUtilities =
    minimumSafeStrength === undefined
      ? utilities
      : utilities.filter(
          (candidate) =>
            currentLink + candidate.linkDelta >= minimumSafeStrength,
        );
  const eligibleUtilities =
    safeUtilities.length > 0 ? safeUtilities : utilities;
  const ranked = eligibleUtilities
    .slice()
    .sort(
      (left, right) =>
        right.utility - left.utility ||
        left.bid - right.bid ||
        left.optionId.localeCompare(right.optionId),
    );
  const rationalTarget = ranked[0]!.bid;
  // No response can change the outcome here. Once the priced guarantee
  // wins, neither nearby bids nor polarized edges may buy a certain loss.
  const variation =
    rationalTarget === ceiling && maximumRunnerStrength === currentLink
      ? [ranked[0]!]
      : ranked;
  const tolerance = stakesTolerance(stakes);
  let rational = variation.filter(
    (candidate) => ranked[0]!.utility - candidate.utility <= tolerance,
  );
  if (rational.length === 1 && stakes !== "terminal") {
    const neighbor = variation.find(
      (candidate) => candidate.optionId !== rational[0]!.optionId,
    );
    if (neighbor) rational = [...rational, neighbor];
  }
  if (behavioralBias === "polarized" && variation.length > 1) {
    for (const edge of [eligibleUtilities[0], eligibleUtilities.at(-1)]) {
      if (
        edge &&
        ranked[0]!.utility - edge.utility <= tolerance * 1.8 &&
        !rational.some((candidate) => candidate.optionId === edge.optionId)
      ) {
        rational.push(edge);
      }
    }
  }
  rational.sort((left, right) => left.bid - right.bid);
  const candidates = rational.map((candidate) => ({
    optionId: candidate.optionId,
    bid: candidate.bid,
    utility: candidate.utility,
    weight: candidateWeight({
      candidate,
      bestUtility: ranked[0]!.utility,
      rationalTarget,
      maxBid,
      stakes,
      behavioralBias,
    }),
  }));
  const rationalRange: [number, number] = [
    candidates[0]?.bid ?? rationalTarget,
    candidates.at(-1)?.bid ?? rationalTarget,
  ];
  return {
    assessment: {
      traceId: trace.traceId,
      traceRulesProfile: profile,
      printedTrace: trace.printedTrace,
      effectiveTraceLimit: trace.effectiveTraceLimit,
      currentLink,
      visibleOpponentBidCapacity: trace.visibleOpponentBidCapacity,
      rationalTarget,
      rationalRange,
      stakes,
      behavioralBias,
      reserveTarget,
      outcomeValue,
    },
    candidates,
    selectedOptionId: ranked[0]!.optionId,
  };
}

function bidUtility(input: {
  input: AiDecisionInput;
  profile: TraceRulesProfile;
  bid: number;
  maxBid: number;
  currentLink: number;
  runnerLinkDelta: number;
  outcomeValue: number;
  reserveTarget: number;
  specializedCapacity: number;
  effectiveTraceLimit: number;
  maximumRunnerStrength?: number | undefined;
}): number {
  const cashCost =
    input.input.side === "runner"
      ? runnerTraceBidOrdinaryCreditDemand(input.input, input.bid)
      : Math.max(0, input.bid - input.specializedCapacity);
  const creditsAfter = Math.max(
    0,
    input.input.playerView.own.credits - cashCost,
  );
  const reserveDeficit = Math.max(0, input.reserveTarget - creditsAfter);
  const opportunityCost = cashCost + reserveDeficit * 2.75;
  const probability =
    input.input.side === "corp"
      ? corpSuccessProbability(input)
      : runnerPreventionProbability(input);
  return probability * input.outcomeValue - opportunityCost;
}

function corpSuccessProbability(input: {
  input: AiDecisionInput;
  profile: TraceRulesProfile;
  bid: number;
  currentLink: number;
  maximumRunnerStrength?: number | undefined;
}): number {
  if (
    input.input.playerView.trace?.bidEffect ===
      "automatic_success_fixed_effect" ||
    input.input.playerView.trace?.bidEffect ===
      "automatic_success_bounded_credit_loss"
  )
    return 1;
  const visibleRunnerBidCapacity =
    input.maximumRunnerStrength !== undefined
      ? Math.max(0, input.maximumRunnerStrength - input.currentLink)
      : Math.max(
          0,
          Math.floor(input.input.playerView.trace!.visibleOpponentBidCapacity),
        );
  const tieAdjustment = input.profile === "classic_blind_corp_ties" ? 0 : -1;
  const maximumDefeatedRunnerBid =
    input.bid +
    (input.input.playerView.trace?.baseStrengthBonus ?? 0) -
    input.currentLink +
    tieAdjustment;
  return clamp01(
    (maximumDefeatedRunnerBid + 1) / (visibleRunnerBidCapacity + 1),
  );
}

/** The existing profile-aware context uses canonical Base Link quotes. Do not
 * turn its pre-reveal bound into a guarantee for hidden rigs or additional
 * after-reveal Link/cancellation abilities. Those remain uncertain responses. */
function comparableClassicRunnerMaximum(
  input: AiDecisionInput,
  context: LatestTraceContext,
): number | undefined {
  if (input.side !== "corp") return undefined;
  const rig = input.playerView.opponent.rig ?? [];
  for (const card of rig) {
    if (!card.known || !card.definitionId) return undefined;
    const baseLink = traceBaseLinkCardImplementationQuotesForDefinition(
      card.definitionId,
    );
    const extraResponse = cardImplementationForDefinitionId(
      card.definitionId,
    )?.abilities?.some(
      (ability) =>
        ability.kind === "activated" &&
        (ability.timing === "trace_success_cancel_window" ||
          (ability.timing === "trace_post_bid_link_window" &&
            !(baseLink.length > 0 && ability.limit === undefined))),
    );
    if (extraResponse) return undefined;
  }
  return context.runnerMaximumPreRevealStrength === undefined
    ? undefined
    : Math.max(context.runnerLink ?? 0, context.runnerMaximumPreRevealStrength);
}

function runnerPreventionProbability(input: {
  input: AiDecisionInput;
  profile: TraceRulesProfile;
  bid: number;
  currentLink: number;
  runnerLinkDelta: number;
  effectiveTraceLimit: number;
}): number {
  if (
    input.input.playerView.trace?.bidEffect ===
      "automatic_success_fixed_effect" ||
    input.input.playerView.trace?.bidEffect ===
      "automatic_success_bounded_credit_loss"
  )
    return 0;
  const visibleCorpCapacity = Math.min(
    Math.max(0, Math.floor(input.effectiveTraceLimit)),
    Math.max(
      0,
      Math.floor(input.input.playerView.trace!.visibleOpponentBidCapacity),
    ),
  );
  const runnerStrength =
    input.currentLink +
    input.runnerLinkDelta -
    (input.input.playerView.trace?.baseStrengthBonus ?? 0);
  const maximumPreventedCorpBid =
    input.profile === "classic_blind_corp_ties"
      ? runnerStrength - 1
      : runnerStrength;
  return clamp01((maximumPreventedCorpBid + 1) / (visibleCorpCapacity + 1));
}

function traceOutcomeValue(
  effect: TraceSuccessEffect | undefined,
  tagPunishFollowupKnown: boolean,
): number {
  if (!effect) return 3;
  const baseValue = (() => {
    switch (effect.type) {
      case "none":
        return 1;
      case "add_tag":
        return 4 + Math.max(0, effect.amount - 1) * 2;
      case "add_tags_and_lose_credits":
        return 4 + Math.max(0, effect.tagAmount - 1) * 2 + effect.creditAmount;
      case "net_damage":
        return 4 + Math.max(0, effect.amount) * 2;
      case "add_tags_by_trace_margin_over_runner_link":
        return 6;
      case "add_counter":
        return 4 + Math.max(0, effect.amount);
      case "add_tag_and_counter":
        return 6 + Math.max(0, effect.tagAmount + effect.amount);
      case "end_run_and_run_lock":
        return 8;
      case "end_run_trash_program_and_run_lock":
        return 11;
      case "end_run_trash_hardware_and_unpreventable_meat_damage":
        return 13 + Math.max(0, effect.amount);
      case "trash_runner_resource_and_add_tag":
        return 9;
      case "prevent_first_paid_break":
        // This is a material complication, not a guaranteed run stop or tag.
        return 4;
    }
  })();
  return effectCreatesTag(effect) && tagPunishFollowupKnown
    ? baseValue + 4
    : baseValue;
}

function effectCreatesTag(
  effect: TraceSuccessEffect | undefined,
): effect is TraceSuccessEffect {
  if (!effect) return false;
  return (
    effect.type === "add_tag" ||
    effect.type === "add_tags_and_lose_credits" ||
    effect.type === "add_tags_by_trace_margin_over_runner_link" ||
    effect.type === "add_tag_and_counter" ||
    effect.type === "trash_runner_resource_and_add_tag"
  );
}

function knownTagPunishFollowup(
  input: AiDecisionInput,
): KnownTagPunishFollowup {
  const visibleCorpCards =
    input.side === "corp"
      ? [
          ...input.playerView.own.gripOrHq,
          ...input.playerView.own.scoreArea,
          ...input.playerView.servers.flatMap((server) => [
            ...server.ice,
            ...server.root,
          ]),
        ]
      : [
          ...input.playerView.opponent.scoreArea,
          ...input.playerView.servers.flatMap((server) => [
            ...server.ice,
            ...server.root,
          ]),
        ];
  const knownDefinitionIds = new Set(
    visibleCorpCards.flatMap((card) =>
      card.known !== false && card.definitionId ? [card.definitionId] : [],
    ),
  );
  if (input.side === "runner") {
    const safeHqDefinitions =
      reconstructBeliefState(input).runnerOpponentModel?.hqHandMemory.ledger
        .safeDefinitions ?? [];
    for (const known of safeHqDefinitions) {
      if (known.count > 0) knownDefinitionIds.add(known.definitionId);
    }
  }

  const payoffDefinitions = [...knownDefinitionIds].filter(
    (definitionId) =>
      classifyTagPunishPayoffFromOntology(definitionId)?.payoff === true,
  );
  if (payoffDefinitions.length === 0) {
    return { payoffKnown: false, lethalDamage: 0 };
  }

  const runnerGrip =
    input.side === "runner"
      ? input.playerView.own.gripOrHq.length
      : input.playerView.opponent.handCount;
  const corpCredits =
    input.side === "runner"
      ? input.playerView.opponent.credits
      : input.playerView.own.credits;
  const corpClicks =
    input.side === "runner"
      ? input.playerView.opponent.clicks
      : input.playerView.own.clicks;
  const visibleCorpBidCapacity = Math.max(
    0,
    Math.floor(input.playerView.trace?.visibleOpponentBidCapacity ?? 0),
  );
  const runnerHasMeatDamagePrevention =
    visibleRunnerMeatDamagePrevention(input);
  const lethalProfiles = payoffDefinitions
    .map((definitionId) =>
      knownLethalTagPunishProfile(definitionId, runnerGrip),
    )
    .filter(
      (
        profile,
      ): profile is {
        damage: number;
        creditCost: number;
        clickCost: number;
      } => profile !== undefined,
    )
    .filter(() => !runnerHasMeatDamagePrevention)
    .map((profile) => {
      const spareCreditClicks = Math.max(0, corpClicks - profile.clickCost);
      return {
        ...profile,
        dangerousCorpBidCapacity: Math.min(
          visibleCorpBidCapacity,
          Math.floor(corpCredits + spareCreditClicks - profile.creditCost),
        ),
      };
    })
    .filter((profile) => profile.dangerousCorpBidCapacity >= 0)
    .sort(
      (left, right) =>
        right.dangerousCorpBidCapacity - left.dangerousCorpBidCapacity ||
        right.damage - left.damage,
    );
  const lethal = lethalProfiles[0];
  const credibleLethal =
    lethal === undefined &&
    input.side === "runner" &&
    !runnerHasMeatDamagePrevention &&
    visibleTagKillStrategyIsConfirmed(knownDefinitionIds)
      ? credibleLethalTagPunishProfile({
          runnerGrip,
          corpCredits,
          corpClicks,
          visibleCorpBidCapacity,
        })
      : undefined;
  const terminalProfile = lethal ?? credibleLethal;
  return {
    payoffKnown: true,
    lethalDamage: terminalProfile?.damage ?? 0,
    ...(terminalProfile
      ? {
          dangerousCorpBidCapacity: terminalProfile.dangerousCorpBidCapacity,
        }
      : {}),
  };
}

function visibleTagKillStrategyIsConfirmed(
  knownDefinitionIds: ReadonlySet<number>,
): boolean {
  return [...knownDefinitionIds].some((definitionId) => {
    const hint = AI_HINTS_BY_CARD.get(definitionId);
    const strategyIds = new Set([
      ...(hint?.strategyAnchors ?? []),
      ...(hint?.lineSupport ?? []),
    ]);
    return (
      classifyTagPunishPayoffFromOntology(definitionId)?.payoff === true &&
      strategyIds.has("corp.tag_trace_punish") &&
      strategyIds.has("corp.damage_kill")
    );
  });
}

function credibleLethalTagPunishProfile(input: {
  runnerGrip: number;
  corpCredits: number;
  corpClicks: number;
  visibleCorpBidCapacity: number;
}):
  | {
      damage: number;
      creditCost: number;
      clickCost: number;
      dangerousCorpBidCapacity: number;
    }
  | undefined {
  if (input.corpClicks <= 0) return undefined;
  const candidates = [...AI_HINTS_BY_CARD.values()].flatMap((hint) => {
    if (
      hint.side !== "corp" ||
      !hint.conditions?.some(
        (condition) => condition.kind === "requires_runner_tagged",
      ) ||
      classifyTagPunishPayoffFromOntology(hint)?.payoff !== true
    ) {
      return [];
    }
    const damage = Math.max(
      0,
      ...(hint.effects ?? []).map((effect) =>
        effect.kind === "damage" &&
        effect.scope === "runner" &&
        effect.timing === "action" &&
        (effect.resource === "meat_damage" || effect.resource === "damage")
          ? Math.max(0, Math.floor(effect.amount ?? 0))
          : 0,
      ),
    );
    const creditCost = exactNonNegativeInteger(hint.costProfile?.credits);
    const clickCost = exactNonNegativeInteger(hint.costProfile?.clicks);
    if (
      damage <= 0 ||
      creditCost === undefined ||
      clickCost === undefined ||
      clickCost <= 0
    ) {
      return [];
    }
    const maximumCopies = Math.min(3, Math.floor(input.corpClicks / clickCost));
    return Array.from({ length: maximumCopies }, (_, index) => index + 1)
      .map((copies) => ({
        damage: damage * copies,
        creditCost: creditCost * copies,
        clickCost: clickCost * copies,
      }))
      .filter(
        (profile) =>
          profile.damage > input.runnerGrip &&
          profile.creditCost <= input.corpCredits,
      )
      .map((profile) => {
        const spareCreditClicks = Math.max(
          0,
          input.corpClicks - profile.clickCost,
        );
        return {
          ...profile,
          dangerousCorpBidCapacity: Math.min(
            input.visibleCorpBidCapacity,
            Math.floor(
              input.corpCredits + spareCreditClicks - profile.creditCost,
            ),
          ),
        };
      });
  });
  return candidates
    .filter((profile) => profile.dangerousCorpBidCapacity >= 0)
    .sort(
      (left, right) =>
        right.dangerousCorpBidCapacity - left.dangerousCorpBidCapacity ||
        left.creditCost - right.creditCost ||
        left.clickCost - right.clickCost ||
        right.damage - left.damage,
    )[0];
}

function knownLethalTagPunishProfile(
  definitionId: number,
  runnerGrip: number,
): { damage: number; creditCost: number; clickCost: number } | undefined {
  const hint = AI_HINTS_BY_CARD.get(definitionId);
  if (!hint) return undefined;
  const damage = Math.max(
    0,
    ...(hint.effects ?? []).map((effect) =>
      effect.kind === "damage" &&
      effect.scope === "runner" &&
      effect.timing === "action" &&
      (effect.resource === "meat_damage" || effect.resource === "damage")
        ? Math.max(0, Math.floor(effect.amount ?? 0))
        : 0,
    ),
  );
  const creditCost = exactNonNegativeInteger(hint.costProfile?.credits);
  const clickCost = exactNonNegativeInteger(hint.costProfile?.clicks);
  if (
    damage <= runnerGrip ||
    creditCost === undefined ||
    clickCost === undefined ||
    clickCost <= 0
  ) {
    return undefined;
  }
  return { damage, creditCost, clickCost };
}

function visibleRunnerMeatDamagePrevention(input: AiDecisionInput): boolean {
  const runnerCards =
    input.side === "runner"
      ? [...(input.playerView.own.rig ?? []), ...input.playerView.own.scoreArea]
      : [
          ...(input.playerView.opponent.rig ?? []),
          ...input.playerView.opponent.scoreArea,
        ];
  return runnerCards.some((card) => {
    if (card.known === false || !card.definitionId) return false;
    const hint = AI_HINTS_BY_CARD.get(card.definitionId);
    return hintHasMeatDamagePrevention(hint);
  });
}

function hintHasMeatDamagePrevention(hint: AiCardHint | undefined): boolean {
  return (
    hint?.functionSignals?.includes("defense.meat_damage_prevention") ===
      true ||
    hint?.effects?.some(
      (effect) =>
        effect.kind === "meat_damage_prevention" ||
        (effect.kind === "prevention_replacement" &&
          effect.target === "meat_damage"),
    ) === true
  );
}

function exactNonNegativeInteger(
  value: number | undefined,
): number | undefined {
  return Number.isInteger(value) && (value ?? -1) >= 0 ? value : undefined;
}

export function visibleTraceSuccessEffect(
  input: AiDecisionInput,
  traceContext: LatestTraceContext,
): TraceSuccessEffect | undefined {
  const trace = input.playerView.trace;
  const encountered = input.playerView.run?.encounteredIce;
  if (
    trace?.sourceSubroutineIndex !== undefined &&
    encountered?.instanceId === trace.sourceCardInstanceId &&
    encountered?.definitionId === trace.sourceDefinitionId
  ) {
    const subroutine =
      encountered.effectiveRunQuote?.subroutines[trace.sourceSubroutineIndex];
    if (subroutine?.type === "initiate_trace")
      return subroutine.traceSuccessEffect;
  }
  const sourceDefinitionId =
    trace?.sourceDefinitionId ?? traceContext.sourceDefinitionId;
  const traceLimit = trace?.printedTrace ?? traceContext.traceLimit;
  if (!sourceDefinitionId) return undefined;
  const quotes = traceSuccessEffectCardImplementationQuotesForDefinition(
    sourceDefinitionId,
  ).filter(
    (quote) => traceLimit === undefined || quote.traceLimit === traceLimit,
  );
  return quotes.length === 1 ? quotes[0]?.traceSuccessEffect : undefined;
}

function classifyStakes(
  input: AiDecisionInput,
  outcomeValue: number,
  effect: TraceSuccessEffect | undefined,
  tagPunishFollowup: KnownTagPunishFollowup,
): TraceBidStakes {
  const runnerGrip =
    input.side === "runner"
      ? input.playerView.own.gripOrHq.length
      : input.playerView.opponent.handCount;
  if (
    directTraceDamageExceedsGrip(effect, runnerGrip) ||
    (effectCreatesTag(effect) &&
      tagPunishFollowup.lethalDamage > runnerGrip &&
      tagPunishFollowup.dangerousCorpBidCapacity !== undefined)
  )
    return "terminal";
  if (outcomeValue >= 11 || input.playerView.own.tags > 0) return "high";
  if (outcomeValue >= 5) return "normal";
  return "low";
}

function directTraceDamageExceedsGrip(
  effect: TraceSuccessEffect | undefined,
  grip: number,
): boolean {
  return (
    (effect?.type === "net_damage" ||
      effect?.type ===
        "end_run_trash_hardware_and_unpreventable_meat_damage") &&
    effect.amount > grip
  );
}

function runnerMinimumSafeStrength(input: {
  input: AiDecisionInput;
  profile: TraceRulesProfile;
  effect: TraceSuccessEffect | undefined;
  tagPunishFollowup: KnownTagPunishFollowup;
}): number | undefined {
  if (input.input.side !== "runner") return undefined;
  const runnerGrip = input.input.playerView.own.gripOrHq.length;
  const visibleCorpCapacity = Math.min(
    Math.max(0, Math.floor(input.input.playerView.trace!.effectiveTraceLimit)),
    Math.max(
      0,
      Math.floor(input.input.playerView.trace!.visibleOpponentBidCapacity),
    ),
  );
  const directLethal = directTraceDamageExceedsGrip(input.effect, runnerGrip);
  const dangerousCorpBidCapacity = directLethal
    ? visibleCorpCapacity
    : input.tagPunishFollowup.dangerousCorpBidCapacity;
  if (dangerousCorpBidCapacity === undefined) return undefined;
  const strengthNeeded =
    dangerousCorpBidCapacity +
    (input.input.playerView.trace?.baseStrengthBonus ?? 0) +
    (input.profile === "classic_blind_corp_ties" ? 1 : 0);
  return strengthNeeded;
}

function runnerBidLinkDelta(
  input: AiDecisionInput,
  option: PendingChoice["options"][number],
): number {
  if (input.side !== "runner" || Number(option.value) === 0) return 0;
  const delta = option.metadata?.amount;
  if (typeof delta === "number" && Number.isSafeInteger(delta) && delta >= 0)
    return delta;
  throw new PlanResolutionFailure("missing_action_semantics", {
    side: input.side,
    stateVersion: input.playerView.stateVersion,
    timingPoint: input.playerView.timingPoint,
    legalActionTypes: input.legalActions.map((action) => action.type),
    owner: "rules_contract",
    removalCondition:
      "The Classic Runner bid Choice must carry its Engine-certified Link delta for each paid option.",
  });
}

function reserveTargetFor(
  input: AiDecisionInput,
  stakes: TraceBidStakes,
): number {
  if (stakes === "terminal") return 0;
  if (input.side === "runner") {
    return input.playerView.run ? 2 : 1;
  }
  return input.playerView.own.clicks > 0 ? 2 : 1;
}

function behavioralBiasFor(
  stakes: TraceBidStakes,
  outcomeValue: number,
): TraceBidBehavioralBias {
  if (stakes === "terminal") return "normal";
  if (stakes === "high") return "conservative";
  if (stakes === "low" && outcomeValue <= 3) return "polarized";
  if (stakes === "normal" && outcomeValue >= 8) return "aggressive";
  return "normal";
}

function stakesTolerance(stakes: TraceBidStakes): number {
  switch (stakes) {
    case "low":
      return 3.5;
    case "normal":
      return 2;
    case "high":
      return 0.85;
    case "terminal":
      return 2;
  }
}

function candidateWeight(input: {
  candidate: { bid: number; utility: number };
  bestUtility: number;
  rationalTarget: number;
  maxBid: number;
  stakes: TraceBidStakes;
  behavioralBias: TraceBidBehavioralBias;
}): number {
  const gap = Math.max(0, input.bestUtility - input.candidate.utility);
  const stakesScale =
    input.stakes === "low"
      ? 0.8
      : input.stakes === "normal"
        ? 1.3
        : input.stakes === "high"
          ? 2.4
          : 5;
  let weight = 100 / (1 + gap * stakesScale);
  if (
    input.behavioralBias === "conservative" &&
    input.candidate.bid < input.rationalTarget
  )
    weight *= 1.35;
  if (
    input.behavioralBias === "aggressive" &&
    input.candidate.bid > input.rationalTarget
  )
    weight *= 1.35;
  if (
    input.behavioralBias === "polarized" &&
    (input.candidate.bid === 0 || input.candidate.bid === input.maxBid)
  )
    weight *= 1.5;
  return Math.max(1, Math.round(weight));
}

function isBlindProfile(
  profile: TraceRulesProfile | undefined,
): profile is "classic_blind" | "classic_blind_corp_ties" {
  return profile === "classic_blind" || profile === "classic_blind_corp_ties";
}

function roundedUtility(value: number): number {
  return Math.round(value * 1000) / 1000;
}

function clamp01(value: number): number {
  return Math.max(0, Math.min(1, value));
}
