import { corpGeneralCredits } from "../plans/corp-credit-obligation";
import {
  hasFreePublicBreak,
  noIndependentPassDefense,
} from "../corp/defense/visible-free-break";
import { currentRunBypassesIce } from "../run-analysis/current-run-bypass";
import { visibleInstalledRoot } from "./visible-server-cards";
import { isRemoteServerId } from "@netgrid/shared";
import { corpRezStateCostOpportunity } from "../corp/defense/rez-state-cost-opportunity";
import {
  isCardDefinitionId,
  type AiDecisionInput,
  type CardDefinitionId,
  type VisibleCard,
  type VisibleCorpRezCostQuote,
  type VisibleCorpTraceIceRezQuote,
} from "@netgrid/shared";
import {
  parseOptionalCardDefinitionIdCsv,
  validOptionalRezModifierDefinitionIds,
} from "../card-definition-id-input";
import type { ActionSemanticCandidate } from "../action-semantic-candidate-types";
import { conditionalBreakerStrengthModifier } from "../actions/conditional-breaker-strength-facts";
import { actionMatchesCurrentDecision } from "../actions/current-legal-action";
import { currentRunEncounterPath } from "../run-analysis/current-run-path-context";
import { readVisiblePrintedModeFamily } from "../run-analysis/visible-modal-subroutine";
import {
  assessCorpScoreProtection,
  compareExactProbabilities,
  type KnownCorpScoreProtectionAssessment,
  corpVisibleSingleSubroutineHasFreeBreak,
} from "./corp-score-protection-assessment";
import {
  readKnownCorpCentralAgendaThreat,
  corpCurrentRunAccessServerId,
} from "../corp/defense/corp-central-defense-facts-adapter";
import {
  corpIceEffectsOnlyReachFutureEncounters,
  visibleCorpIceDefenseProfile,
} from "./semantic-runtime-corp-effective-defense";
import type { CorpBluffDefenseNeed } from "../plans/corp-bluff-defense-types";
import { visibleDeflectorSubroutineCanResolve } from "../visible-run-analysis";
import {
  currentDefenseIceRezPayment,
  type CorpDefenseIceRezPayment,
} from "../corp/defense/ice-rez-payment-current";

export type CorpExactIceRezRouteProjection = Readonly<{
  stateCostOpportunity?: { exposureLoss: number };
  iceRezPayment?: CorpDefenseIceRezPayment;
  actionId: string;
  sourceCardInstanceId: string;
  sourceDefinitionId: number;
  targetServerId: string;
  quote: Extract<VisibleCorpRezCostQuote, { complete: true }>;
  before?: KnownCorpScoreProtectionAssessment;
  after?: KnownCorpScoreProtectionAssessment;
  routeKind:
    | "access_reduction"
    | "trace_access_block"
    | "exact_resource_exchange"
    | "known_access_path_tax"
    | "free_persistent_defense"
    | "costless_immediate_credit_gain"
    | "qualitative_encounter_defense";
  immediateCorpCreditGain?: number;
  marginalDefenseThreat?: "visible_agenda_remote" | "terminal_central_access";
  traceAccessBlock?: Readonly<VisibleCorpTraceIceRezQuote>;
  currentEncounterDefense?: Readonly<{
    activationCredits: number;
    effect: "meaningful_tax_or_damage_or_disruption";
    evidenceSource: "visible_corp_ice_defense_profile";
  }>;
  knownAccessPathTax?: number;
  continuationRezCredits?: number;
  accessBlock?: Readonly<{
    hardEndTheRunSubroutineCount: number;
    reason: "no_visible_eligible_breaker" | "visible_break_route_unaffordable";
  }>;
  resourceExchange?: Readonly<{
    runnerRequiredCredits: number;
    runnerPumpCredits: number;
    runnerBreakCredits: number;
    runnerBreakUses: number;
    runnerNormalCreditsRequired: number;
    runnerNonNormalRunCreditsApplied: number;
    runnerNormalCreditsLostOnAccessPath: number;
    runnerBreakerInstanceId: string;
    runnerBreakerDefinitionId: number;
    runnerConsumedCardInstanceIds: readonly string[];
    layeredCentralPathTax?: true;
    otherRezzedIceCount?: number;
    runnerRandomConsequences?: readonly Readonly<{
      cardId: string;
      definitionId: number;
      kind: "post_encounter_self_trash_check";
      numerator: number;
      denominator: number;
    }>[];
  }>;
  effect: "progress" | "satisfied";
  totalRezCredits: number;
  bluffDefenseNeed?: CorpBluffDefenseNeed | undefined;
}>;

export type CorpExactInstalledIceRezQuoteRead = Readonly<{
  quote: Extract<VisibleCorpRezCostQuote, { complete: true }>;
  totalRezCredits: number;
}>;

export function readExactCurrentInstalledCorpIceRezQuote(params: {
  input: AiDecisionInput;
  sourceCard: VisibleCard;
  targetServerId: string;
}): CorpExactInstalledIceRezQuoteRead | undefined {
  const { input, sourceCard, targetServerId } = params;
  if (
    input.side !== "corp" ||
    sourceCard.known !== true ||
    sourceCard.type !== "ice" ||
    !sourceCard.definitionId ||
    sourceCard.rezzed !== false
  ) {
    return undefined;
  }
  const server = input.playerView.servers.find(
    (candidateServer) => candidateServer.id === targetServerId,
  );
  if (
    !server ||
    !server.ice.some((ice) => ice.instanceId === sourceCard.instanceId)
  ) {
    return undefined;
  }
  const quote = sourceCard.effectiveRezCostQuote;
  if (
    quote?.context !== "installed" ||
    quote.complete !== true ||
    quote.cardId !== sourceCard.instanceId ||
    quote.targetServerId !== targetServerId ||
    quote.projectedServerId !== targetServerId ||
    quote.expiresAtStateVersion !== input.playerView.stateVersion ||
    !nonNegativeSafeInteger(quote.baseCredits) ||
    !nonNegativeSafeInteger(quote.finalCredits) ||
    !nonNegativeSafeInteger(quote.mandatoryAdditionalCosts?.agendaPoints) ||
    !validOptionalRezModifierDefinitionIds(
      quote.reductionSourceDefinitionIds,
    ) ||
    !validOptionalRezModifierDefinitionIds(quote.increaseSourceDefinitionIds) ||
    !definitionIdListsDisjoint(
      quote.reductionSourceDefinitionIds,
      quote.increaseSourceDefinitionIds,
    ) ||
    (quote.reductionSourceDefinitionIds === undefined &&
      quote.increaseSourceDefinitionIds === undefined &&
      quote.finalCredits !== quote.baseCredits)
  ) {
    return undefined;
  }
  return {
    quote,
    totalRezCredits: quote.finalCredits,
  };
}

export function projectExactCorpIceRezRoute(
  params: Parameters<typeof projectExactCorpIceRezRouteFacts>[0],
): CorpExactIceRezRouteProjection | undefined {
  const action = params.input.legalActions.find(
    (a) => a.actionId === params.candidate.actionId,
  );
  const payment = action && currentDefenseIceRezPayment(params.input, action);
  if (action?.corpIceRezPaymentQuote !== undefined && !payment)
    return undefined;
  const route = projectExactCorpIceRezRouteFacts(params);
  const opportunity =
    payment?.quote.derezDiscount && action
      ? corpRezStateCostOpportunity(params.input, action)
      : undefined;
  if (payment?.quote.derezDiscount && !opportunity) return;
  return route && payment
    ? {
        ...route,
        iceRezPayment: payment,
        ...(opportunity ? { stateCostOpportunity: opportunity } : {}),
      }
    : route;
}

function projectExactCorpIceRezRouteFacts(params: {
  input: AiDecisionInput;
  candidate: ActionSemanticCandidate;
  sourceCard: VisibleCard;
  targetServerId: string;
  bluffDefenseNeed?: CorpBluffDefenseNeed | undefined;
}): CorpExactIceRezRouteProjection | undefined {
  const { input, candidate, targetServerId } = params;
  const actionQuotes =
    params.sourceCard.effectivePostRezActionRunQuotes?.filter(
      (q) => q.actionId === candidate.actionId,
    ) ?? [];
  if (actionQuotes.length > 1) return undefined;
  const sourceCard =
    actionQuotes.length === 1
      ? { ...params.sourceCard, effectivePostRezRunQuote: actionQuotes[0]! }
      : params.sourceCard;
  const quoteRead = readExactInstalledCorpIceRezQuote(params);
  if (!quoteRead) return undefined;
  const { quote, totalRezCredits } = quoteRead;
  const action = input.legalActions.find(
    (a) => a.actionId === candidate.actionId,
  )!;
  const regularRezCredits =
    currentDefenseIceRezPayment(input, action)?.regularCredits ??
    totalRezCredits;
  const firstEncounterBypassed =
    input.playerView.run?.attackedServerId === targetServerId &&
    input.playerView.run.bypassFirstIceRemaining === true;
  const immediateCorpCreditGain = readCostlessImmediateCorpIceCreditGain({
    input,
    candidate,
    sourceCard,
    targetServerId,
    quote,
    totalRezCredits,
  });
  // The chosen ICE is public after target resolution. Its skipped encounter
  // cannot block access or charge a breaker; an independent on-rez payoff
  // still keeps its own Engine-certified admission below.
  if (
    input.playerView.run?.attackedServerId === targetServerId &&
    currentRunBypassesIce(input.playerView.run, sourceCard.instanceId)
  ) {
    return immediateCorpCreditGain === undefined
      ? undefined
      : {
          actionId: candidate.actionId,
          sourceCardInstanceId: sourceCard.instanceId,
          sourceDefinitionId: sourceCard.definitionId!,
          targetServerId,
          quote,
          routeKind: "costless_immediate_credit_gain",
          immediateCorpCreditGain,
          effect: "progress",
          totalRezCredits,
        };
  }
  const traceQuotes = sourceCard.currentTraceIceRezQuotes?.filter(
    (q) => q.actionId === candidate.actionId,
  );
  const trace = traceQuotes?.length === 1 ? traceQuotes[0] : undefined;
  if (
    !firstEncounterBypassed &&
    trace &&
    trace.sourceCardInstanceId === sourceCard.instanceId &&
    trace.targetServerId === targetServerId &&
    trace.stateVersion === input.playerView.stateVersion &&
    trace.runId === input.playerView.run?.runId &&
    input.playerView.run?.phase === "approach_ice" &&
    input.playerView.run.position?.kind === "ice" &&
    input.playerView.run.attackedServerId === targetServerId &&
    input.playerView.servers.find((s) => s.id === targetServerId)?.ice[
      input.playerView.run.position.iceIndex
    ]?.instanceId === sourceCard.instanceId &&
    trace.rezCredits === totalRezCredits &&
    trace.corpBid === 0 &&
    trace.variableValue ===
      input.legalActions.find((a) => a.actionId === candidate.actionId)?.payload
        ?.variableRezValue &&
    nonNegativeSafeInteger(trace.maximumRunnerTraceStrength) &&
    nonNegativeSafeInteger(trace.corpTraceStrength) &&
    trace.corpTraceStrength > trace.maximumRunnerTraceStrength &&
    trace.runnerCanBreak === false &&
    trace.guaranteedRunEnd === true
  ) {
    return {
      actionId: candidate.actionId,
      sourceCardInstanceId: sourceCard.instanceId,
      sourceDefinitionId: sourceCard.definitionId!,
      targetServerId,
      quote,
      routeKind: "trace_access_block",
      traceAccessBlock: trace,
      effect: "satisfied",
      totalRezCredits,
    };
  }
  const server = input.playerView.servers.find(
    (candidateServer) => candidateServer.id === targetServerId,
  )!;
  const requestedBluff = params.bluffDefenseNeed;
  const bluffDefenseNeed =
    requestedBluff &&
    requestedBluff.serverId === targetServerId &&
    requestedBluff.iceInstanceId === sourceCard.instanceId &&
    requestedBluff.observedAtStateVersion === input.playerView.stateVersion &&
    requestedBluff.fundingGap === 0 &&
    requestedBluff.requiredCredits <= input.playerView.own.credits &&
    requestedBluff.requiredCredits >=
      totalRezCredits + requestedBluff.encounterCredits &&
    input.playerView.run?.attackedServerId === targetServerId &&
    server.root.some(
      (card) =>
        card.instanceId === requestedBluff.sourceInstanceId &&
        card.known &&
        card.rezzed === false,
    )
      ? requestedBluff
      : undefined;
  const bypassContinuation = currentInnerBypassContinuation({
    input,
    server,
    outerIceInstanceId: sourceCard.instanceId,
    outerRezCredits: regularRezCredits,
  });
  const continuationRezCredits = bypassContinuation?.rezCredits ?? 0;
  const serverIce = server.ice.map((originalIce) => {
    const ice =
      originalIce.instanceId === bypassContinuation?.ice.instanceId
        ? bypassContinuation.ice
        : originalIce;
    return {
      instanceId: ice.instanceId,
      known: ice.known,
      ...(ice.definitionId ? { definitionId: ice.definitionId } : {}),
      ...(ice.rezzed !== undefined ? { rezzed: ice.rezzed } : {}),
      ...(ice.strength !== undefined ? { strength: ice.strength } : {}),
      ...(ice.subtypes ? { subtypes: ice.subtypes } : {}),
      ...(ice.effectiveRunQuote
        ? { effectiveRunQuote: ice.effectiveRunQuote }
        : {}),
    };
  });
  const assessmentInput = {
    serverRoot: visibleInstalledRoot(server),
    runnerRig: input.playerView.opponent.rig ?? [],
    runnerCredits: input.playerView.opponent.credits,
    maximumRunnerAccessSuccessProbability: {
      numerator: 1,
      denominator: 2,
    },
  };
  const generalEncounterCredits = corpGeneralCredits(input.playerView.own);
  const before = assessCorpScoreProtection({
    ...assessmentInput,
    corpEncounterCredits: generalEncounterCredits,
    serverIce: currentRunEncounterPath(input, targetServerId, serverIce),
  });
  const post = sourceCard.effectivePostRezRunQuote;
  const postBound =
    post?.context === "installed_post_rez" &&
    post.cardId === sourceCard.instanceId &&
    post.iceDefinitionId === sourceCard.definitionId &&
    post.targetServerId === targetServerId &&
    post.projectedServerId === targetServerId &&
    post.expiresAtStateVersion === input.playerView.stateVersion;
  // A native, current unavailability is not a rezzed ICE with printed facts.
  // Keep the before view strict and leave action-bound access/resource quotes
  // independently usable. A missing or foreign observation is not this case.
  const unquotedAlternateSubtype =
    quote.context === "installed" &&
    quote.costKind === "variable" &&
    quote.variableParameter.kind === "alternate_subtype" &&
    action.payload?.variableRezKind === "alternate_subtype" &&
    postBound &&
    post.complete === false &&
    (post.reason === "variable_rez_choice_required" ||
      post.reason === "active_run_context") &&
    assessmentInput.runnerRig.some(
      (card) =>
        card.known && conditionalBreakerStrengthModifier(card.definitionId),
    );
  const after = unquotedAlternateSubtype
    ? undefined
    : assessCorpScoreProtection({
        ...assessmentInput,
        corpEncounterCredits: generalEncounterCredits - regularRezCredits,
        serverIce: currentRunEncounterPath(
          input,
          targetServerId,
          serverIce.map((ice) =>
            ice.instanceId === sourceCard.instanceId
              ? {
                  ...ice,
                  rezzed: true,
                  ...(postBound && post.complete === true
                    ? { effectiveRunQuote: post.effectiveRunQuote }
                    : {}),
                }
              : ice,
          ),
        ),
      });
  const knownBefore = before.knowledge === "known" ? before : undefined;
  const knownAfter = after?.knowledge === "known" ? after : undefined;
  const assessmentsKnown =
    knownBefore !== undefined && knownAfter !== undefined;
  const probabilityComparison = assessmentsKnown
    ? compareExactProbabilities(
        knownAfter.runnerAccessSuccessProbability,
        knownBefore.runnerAccessSuccessProbability,
      )
    : undefined;
  // The generic exchange describes the base subtype. Neither precise reader
  // may borrow it when the current paid branch is explicitly unquoted.
  const { effectiveRezResourceExchangeQuote: _baseExchange, ...actionOnly } =
    sourceCard;
  const exchangeSourceCard = unquotedAlternateSubtype ? actionOnly : sourceCard;
  const resourceExchange = firstEncounterBypassed
    ? undefined
    : readExactCurrentRunResourceExchange({
        input,
        candidate,
        sourceCard: exchangeSourceCard,
        targetServerId,
        ...(assessmentsKnown ? { before: knownBefore, after: knownAfter } : {}),
        totalRezCredits,
      });
  const accessBlock = firstEncounterBypassed
    ? undefined
    : readExactCurrentRunAccessBlock({
        input,
        candidate,
        sourceCard: exchangeSourceCard,
        targetServerId,
      });
  const marginalDefenseThreat = currentRunMarginalDefenseThreat(
    input,
    targetServerId,
  );
  // Rez is a persistent investment. Public encounter pressure is productive
  // independently of an exact access probability; the Defense owner checks
  // competing credit reserves before admitting this route.
  const currentEncounterActivationCredits = firstEncounterBypassed
    ? undefined
    : quoteQualitativeEncounterActivationCredits({
        input,
        sourceCard,
        targetServerId,
        totalRezCredits,
        regularRezCredits,
      });
  const currentEncounterDefense =
    currentEncounterActivationCredits !== undefined;
  if (
    !assessmentsKnown &&
    !resourceExchange &&
    !accessBlock &&
    !currentEncounterDefense &&
    immediateCorpCreditGain === undefined &&
    marginalDefenseThreat === undefined &&
    !bluffDefenseNeed
  )
    return undefined;
  if (assessmentsKnown && probabilityComparison === undefined) return undefined;
  const freePersistentDefense =
    probabilityComparison === 0 &&
    !resourceExchange &&
    !accessBlock &&
    isFreePersistentDefenseOnWorthwhileCurrentServer({
      input,
      candidate,
      sourceCard,
      targetServerId,
      totalRezCredits,
    });
  const knownAccessPathTax =
    probabilityComparison === 0 &&
    knownBefore !== undefined &&
    knownAfter !== undefined &&
    !resourceExchange &&
    !accessBlock &&
    !freePersistentDefense
      ? readKnownCurrentRunAccessPathTax({
          input,
          sourceCard,
          targetServerId,
          before: knownBefore,
          after: knownAfter,
          totalRezCredits,
          allowBluffTax: bluffDefenseNeed?.outcome === "access_cost",
        })
      : undefined;
  const qualitativeEncounterDefense =
    probabilityComparison !== -1 &&
    currentEncounterDefense &&
    !resourceExchange &&
    !accessBlock &&
    !freePersistentDefense &&
    knownAccessPathTax === undefined;
  if (
    probabilityComparison !== -1 &&
    !resourceExchange &&
    !accessBlock &&
    !freePersistentDefense &&
    knownAccessPathTax === undefined &&
    !qualitativeEncounterDefense &&
    immediateCorpCreditGain === undefined
  ) {
    return undefined;
  }
  const routeKind: CorpExactIceRezRouteProjection["routeKind"] =
    resourceExchange
      ? "exact_resource_exchange"
      : accessBlock
        ? "access_reduction"
        : freePersistentDefense
          ? "free_persistent_defense"
          : knownAccessPathTax !== undefined
            ? "known_access_path_tax"
            : qualitativeEncounterDefense
              ? "qualitative_encounter_defense"
              : immediateCorpCreditGain !== undefined
                ? "costless_immediate_credit_gain"
                : "access_reduction";
  return {
    actionId: candidate.actionId,
    sourceCardInstanceId: sourceCard.instanceId,
    sourceDefinitionId: sourceCard.definitionId!,
    targetServerId,
    quote,
    ...(marginalDefenseThreat ? { marginalDefenseThreat } : {}),
    ...(qualitativeEncounterDefense
      ? {
          currentEncounterDefense: {
            activationCredits: currentEncounterActivationCredits!,
            effect: "meaningful_tax_or_damage_or_disruption" as const,
            evidenceSource: "visible_corp_ice_defense_profile" as const,
          },
        }
      : {}),
    ...(assessmentsKnown ? { before: knownBefore, after: knownAfter } : {}),
    routeKind,
    ...(immediateCorpCreditGain !== undefined
      ? { immediateCorpCreditGain }
      : {}),
    ...(resourceExchange ? { resourceExchange } : {}),
    ...(accessBlock ? { accessBlock } : {}),
    ...(knownAccessPathTax !== undefined ? { knownAccessPathTax } : {}),
    ...(continuationRezCredits > 0 ? { continuationRezCredits } : {}),
    effect:
      routeKind !== "costless_immediate_credit_gain" &&
      (accessBlock || (assessmentsKnown && knownAfter.protectsScore))
        ? "satisfied"
        : "progress",
    totalRezCredits,
    ...(bluffDefenseNeed ? { bluffDefenseNeed } : {}),
  };
}

/** The Engine quotes just the inner layer immediately behind the bypassed outer ICE. */
function currentInnerBypassContinuation(params: {
  input: AiDecisionInput;
  server: AiDecisionInput["playerView"]["servers"][number];
  outerIceInstanceId: string;
  outerRezCredits: number;
}): { ice: VisibleCard; rezCredits: number } | undefined {
  const { input, server, outerIceInstanceId, outerRezCredits } = params;
  const { run, stateVersion } = input.playerView;
  const innerIce = server.ice[0];
  if (
    !run?.bypassFirstIceRemaining ||
    !run.runId ||
    run.phase !== "approach_ice" ||
    run.attackedServerId !== server.id ||
    run.position?.kind !== "ice" ||
    run.position.serverId !== server.id ||
    run.position.iceIndex !== 1 ||
    server.ice[1]?.instanceId !== outerIceInstanceId ||
    !innerIce ||
    innerIce.rezzed !== false
  )
    return undefined;

  const continuation = innerIce.effectivePostRezRunQuote;
  const binding =
    continuation?.complete === true
      ? continuation.bypassContinuation
      : undefined;
  const cost = readExactCurrentInstalledCorpIceRezQuote({
    input,
    sourceCard: innerIce,
    targetServerId: server.id,
  })?.quote;
  if (
    continuation?.complete !== true ||
    continuation.context !== "installed_post_rez" ||
    continuation.cardId !== innerIce.instanceId ||
    continuation.iceDefinitionId !== innerIce.definitionId ||
    continuation.targetServerId !== server.id ||
    continuation.projectedServerId !== server.id ||
    continuation.expiresAtStateVersion !== stateVersion ||
    binding?.runId !== run.runId ||
    binding.outerIceId !== outerIceInstanceId ||
    cost?.costKind !== "fixed" ||
    cost.finalCredits !== binding.rezCredits ||
    cost.finalCredits + outerRezCredits > input.playerView.own.credits ||
    cost.mandatoryAdditionalCosts.agendaPoints !== 0
  )
    return undefined;

  return {
    ice: {
      ...innerIce,
      rezzed: true,
      effectiveRunQuote: continuation.effectiveRunQuote,
    },
    rezCredits: cost.finalCredits,
  };
}

/** Bind the net income in the current planning step to the same Defense quote. */
export function currentCostlessCorpIceRezGain(
  input: AiDecisionInput,
  candidate: ActionSemanticCandidate,
): number | undefined {
  const position = input.playerView.run?.position;
  if (candidate.actionType !== "rez_ice" || position?.kind !== "ice")
    return undefined;
  const targetServerId = position.serverId;
  const sourceCard = input.playerView.servers.find(
    (server) => server.id === targetServerId,
  )?.ice[position.iceIndex];
  if (!sourceCard) return undefined;
  const binding = { input, candidate, sourceCard, targetServerId };
  const costs = readExactInstalledCorpIceRezQuote(binding);
  if (!costs) return undefined;
  return readCostlessImmediateCorpIceCreditGain({ ...binding, ...costs });
}

/** Credit conversion is a fact of the offered rez; Defense remains its owner. */
function readCostlessImmediateCorpIceCreditGain(params: {
  input: AiDecisionInput;
  candidate: ActionSemanticCandidate;
  sourceCard: VisibleCard;
  targetServerId: string;
  quote: Extract<VisibleCorpRezCostQuote, { complete: true }>;
  totalRezCredits: number;
}): number | undefined {
  const {
    input,
    candidate,
    sourceCard,
    targetServerId,
    quote,
    totalRezCredits,
  } = params;
  const postRez = sourceCard.effectivePostRezRunQuote;
  const action = input.legalActions.find(
    (a) => a.actionId === candidate.actionId,
  );
  const run = input.playerView.run;
  if (
    totalRezCredits !== 0 ||
    quote.costKind !== "fixed" ||
    quote.mandatoryAdditionalCosts.agendaPoints !== 0 ||
    !action ||
    action.payload?.variableRezKind !== undefined ||
    action.costs.some((cost) =>
      Object.entries(cost).some(
        ([key, value]) =>
          (key !== "credits" && key !== "clicks") || value !== 0,
      ),
    ) ||
    postRez?.complete !== true ||
    postRez.context !== "installed_post_rez" ||
    postRez.cardId !== sourceCard.instanceId ||
    postRez.iceDefinitionId !== sourceCard.definitionId ||
    postRez.targetServerId !== targetServerId ||
    postRez.projectedServerId !== targetServerId ||
    postRez.expiresAtStateVersion !== input.playerView.stateVersion ||
    run?.phase !== "approach_ice" ||
    run.position?.kind !== "ice" ||
    run.attackedServerId !== targetServerId ||
    input.playerView.servers.find((s) => s.id === targetServerId)?.ice[
      run.position.iceIndex
    ]?.instanceId !== sourceCard.instanceId
  )
    return undefined;
  const gain = postRez.creditGainOnRez;
  return gain &&
    nonNegativeSafeInteger(gain.creditsBefore) &&
    nonNegativeSafeInteger(gain.creditGain) &&
    gain.creditGain > 0 &&
    nonNegativeSafeInteger(gain.creditsAfter) &&
    gain.creditsBefore === input.playerView.own.credits &&
    gain.creditsAfter === gain.creditsBefore + gain.creditGain
    ? gain.creditGain
    : undefined;
}

/** Diagnose a declined paid rez whose current encounter has a fully bound,
 * state-preserving free answer. This is not a second admission policy. */
export function knownPaidRezFreePass(params: {
  input: AiDecisionInput;
  candidate: ActionSemanticCandidate;
  sourceCard: VisibleCard;
  targetServerId: string;
}): boolean {
  const { input, candidate, sourceCard, targetServerId } = params;
  const run = input.playerView.run;
  const server = input.playerView.servers.find((s) => s.id === targetServerId);
  const post = sourceCard.effectivePostRezRunQuote;
  const exchange = exactRezActionResourceExchangeQuote(
    sourceCard,
    candidate.actionId,
  );
  const cost = readExactInstalledCorpIceRezQuote(params);
  if (
    !cost ||
    cost.totalRezCredits <= 0 ||
    cost.quote.costKind !== "fixed" ||
    run?.phase !== "approach_ice" ||
    run.position?.kind !== "ice" ||
    run.attackedServerId !== targetServerId ||
    run.position.serverId !== targetServerId ||
    server?.ice.length !== 1 ||
    server.ice[run.position.iceIndex]?.instanceId !== sourceCard.instanceId ||
    post?.complete !== true ||
    post.context !== "installed_post_rez" ||
    post.cardId !== sourceCard.instanceId ||
    post.iceDefinitionId !== sourceCard.definitionId ||
    post.targetServerId !== targetServerId ||
    post.projectedServerId !== targetServerId ||
    post.expiresAtStateVersion !== input.playerView.stateVersion ||
    post.paidEncounterDefense ||
    post.creditGainOnRez ||
    exchange?.complete !== true ||
    exchange.cardId !== sourceCard.instanceId ||
    exchange.targetServerId !== targetServerId ||
    exchange.projectedServerId !== targetServerId ||
    exchange.expiresAtStateVersion !== input.playerView.stateVersion ||
    exchange.runnerBreak?.requiredCredits !== 0 ||
    exchange.runnerBreak.canPayFromCurrentCredits !== true ||
    exchange.runnerBreak.consumedCards.length ||
    exchange.runnerBreak.randomConsequences?.length
  )
    return false;
  return (
    noIndependentPassDefense(server) &&
    hasFreePublicBreak(
      sourceCard,
      post.effectiveRunQuote,
      input.playerView.opponent.rig ?? [],
    )
  );
}

function readKnownCurrentRunAccessPathTax(params: {
  input: AiDecisionInput;
  sourceCard: VisibleCard;
  targetServerId: string;
  before: KnownCorpScoreProtectionAssessment;
  after: KnownCorpScoreProtectionAssessment;
  totalRezCredits: number;
  allowBluffTax?: boolean;
}): number | undefined {
  const { input, sourceCard, targetServerId, before, after, totalRezCredits } =
    params;
  const run = input.playerView.run;
  const server = input.playerView.servers.find(
    (candidate) => candidate.id === targetServerId,
  );
  if (
    !isRemoteServerId(targetServerId) ||
    run?.attackedServerId !== targetServerId ||
    run.phase !== "approach_ice" ||
    run.position?.kind !== "ice" ||
    run.position.serverId !== targetServerId ||
    server?.ice[run.position.iceIndex]?.instanceId !== sourceCard.instanceId ||
    totalRezCredits <= 0
  ) {
    return undefined;
  }
  if (
    !params.allowBluffTax &&
    !server.root.some((card) => card.known && card.type === "agenda")
  ) {
    return undefined;
  }
  const tax =
    before.runnerCreditsRemainingOnBestAccessPath -
    after.runnerCreditsRemainingOnBestAccessPath;
  return Number.isSafeInteger(tax) && tax > 0 ? tax : undefined;
}

function quoteQualitativeEncounterActivationCredits(params: {
  input: AiDecisionInput;
  sourceCard: VisibleCard;
  targetServerId: string;
  totalRezCredits: number;
  regularRezCredits?: number;
}): number | undefined {
  const { input, sourceCard, targetServerId, totalRezCredits } = params;
  const run = input.playerView.run;
  const server = input.playerView.servers.find(
    (candidate) => candidate.id === targetServerId,
  );
  if (
    run?.attackedServerId !== targetServerId ||
    run.phase !== "approach_ice" ||
    run.position?.kind !== "ice" ||
    run.position.serverId !== targetServerId ||
    server?.ice[run.position.iceIndex]?.instanceId !== sourceCard.instanceId
  ) {
    return undefined;
  }

  const postRezQuote = sourceCard.effectivePostRezRunQuote;
  if (
    !postRezQuote ||
    postRezQuote.cardId !== sourceCard.instanceId ||
    postRezQuote.iceDefinitionId !== sourceCard.definitionId ||
    postRezQuote.targetServerId !== targetServerId ||
    postRezQuote.projectedServerId !== targetServerId ||
    postRezQuote.expiresAtStateVersion !== input.playerView.stateVersion
  ) {
    return undefined;
  }
  if (
    postRezQuote.complete &&
    server.ice.length === 1 &&
    noIndependentPassDefense(server) &&
    !postRezQuote.paidEncounterDefense &&
    hasFreePublicBreak(
      sourceCard,
      postRezQuote.effectiveRunQuote,
      input.playerView.opponent.rig ?? [],
    )
  )
    return undefined;
  // A typed deflection is current pressure only if its public target and
  // post-rez activation budget exist. Independently useful mixed effects
  // remain productive; the Engine owns legality and actual resolution.
  const currentEncounterSubroutines =
    postRezQuote.complete === true
      ? postRezQuote.effectiveRunQuote.subroutines.filter(
          (subroutine) =>
            subroutine.type !== "deflect_run" ||
            visibleDeflectorSubroutineCanResolve(subroutine, {
              visibleRemoteServerCount: input.playerView.servers.filter(
                (candidate) => isRemoteServerId(candidate.id),
              ).length,
              visibleCorpCredits:
                input.playerView.own.credits -
                (params.regularRezCredits ?? totalRezCredits),
            }),
        )
      : undefined;
  if (
    postRezQuote.complete &&
    currentEncounterSubroutines?.some((sub) => sub.type === "choose_mode") &&
    corpVisibleSingleSubroutineHasFreeBreak({
      ice: {
        ...sourceCard,
        rezzed: true,
        effectiveRunQuote: postRezQuote.effectiveRunQuote,
      },
      runnerRig: input.playerView.opponent.rig ?? [],
    })
  )
    return undefined;
  const profile = visibleCorpIceDefenseProfile(
    sourceCard,
    currentEncounterSubroutines,
  );
  if (
    postRezQuote.complete === true &&
    postRezQuote.effectiveRunQuote.subroutines.length > 0 &&
    postRezQuote.effectiveRunQuote.subroutines.every(
      (subroutine) =>
        subroutine.type === "initiate_trace" && subroutine.traceLimit === 0,
    ) &&
    !postRezQuote.effectiveRunQuote.encounterTemporaryTraceCredits &&
    !postRezQuote.effectiveRunQuote.conditionalEncounterEffects?.length
  ) {
    return undefined;
  }
  const hasEngineQuotedPaidEncounterEtr =
    postRezQuote.complete === true &&
    postRezQuote.effectiveRunQuote.conditionalEncounterEffects?.some(
      (effect) =>
        effect.kind === "corp_paid_add_end_the_run_subroutine" &&
        nonNegativeSafeInteger(effect.creditCost),
    ) === true;
  const hasEngineQuotedRandomEncounterStop =
    postRezQuote.complete === true &&
    postRezQuote.effectiveRunQuote.conditionalEncounterEffects?.some(
      (effect) =>
        effect.kind === "random_encounter_run_end" &&
        effect.diceCount > 0 &&
        effect.endingFaceCount > 0,
    ) === true;
  const hasConditionalStop =
    profile.hasImmediateStop &&
    postRezQuote.complete === true &&
    (postRezQuote.effectiveRunQuote.conditionalEncounterEffects?.length ?? 0) >
      0;
  // Printed tax/disruption describes an ICE's potential, not necessarily
  // progress on this run. A complete quote containing only future-encounter
  // effects has no target after the innermost ICE. Keep mixed immediate
  // effects and Engine-quoted paid encounter defenses independently useful.
  if (
    postRezQuote.complete === true &&
    run.position.iceIndex === 0 &&
    !hasEngineQuotedPaidEncounterEtr &&
    !hasEngineQuotedRandomEncounterStop &&
    corpIceEffectsOnlyReachFutureEncounters(
      currentEncounterSubroutines!.map((subroutine) => subroutine.type),
    )
  ) {
    return undefined;
  }
  if (
    !profile.hasMeaningfulTaxOrDamage &&
    !profile.hasEncounterDisruption &&
    !hasConditionalStop &&
    !hasEngineQuotedPaidEncounterEtr &&
    !hasEngineQuotedRandomEncounterStop
  ) {
    return undefined;
  }
  const activationCredits =
    postRezQuote.complete === true
      ? (corpEffectiveDefenseActivationCredits({
          ...postRezQuote.effectiveRunQuote,
          subroutines: currentEncounterSubroutines!,
        }) ?? 0)
      : postRezQuote.reason === "on_rez_lifecycle_projection_required" &&
          totalRezCredits === 0
        ? 0
        : undefined;
  return activationCredits !== undefined &&
    (params.regularRezCredits ?? totalRezCredits) + activationCredits <=
      input.playerView.own.credits
    ? activationCredits
    : undefined;
}

export function corpEffectiveDefenseActivationCredits(
  quote: NonNullable<VisibleCard["effectiveRunQuote"]>,
): number | undefined {
  const directTypes = new Set([
    "end_the_run",
    "end_the_run_unless_runner_pays",
    "end_the_run_and_trash_source_at_end_of_turn",
    "end_the_run_and_runner_forgoes_next_action",
    "runner_lose_credits",
    "runner_lose_actions",
    "do_damage",
    "random_damage",
    "trash_installed_program",
    "trash_installed_program_unless_runner_pays",
    "set_run_encounter_tax",
    "set_run_break_subroutine_cost_modifier",
    "set_run_rip_break_subroutine_cost_modifier",
    "set_run_future_end_the_run_subroutine",
    "set_run_future_strength_bonus",
    "set_next_encounter_unless_fully_break_damage",
    "set_next_encounter_lock",
    "set_next_encounter_no_break_subroutines",
    "set_run_jack_out_lock",
    "set_runner_run_lock_actions",
    "set_run_jack_out_additional_cost",
    "set_run_pass_rezzed_ice_program_trash",
    "rewind_run_to_rezzed_ice_by_die",
  ]);
  const costs = quote.subroutines.flatMap((subroutine) => {
    if (directTypes.has(subroutine.type)) return [0];
    if (subroutine.type === "choose_mode") {
      const family = readVisiblePrintedModeFamily(subroutine);
      // The repeatable mode needs no additional Corp credits. Source shutdown
      // and the trace alternative remain separate owner decisions.
      return family && directTypes.has(family.normal.subroutine.type)
        ? [0]
        : [];
    }
    if (
      subroutine.type === "deflect_run" &&
      nonNegativeSafeInteger(subroutine.deflectorCost)
    ) {
      return [subroutine.deflectorCost];
    }
    return [];
  });
  // Encounter dice are bound to paid rez and have no second activation cost.
  for (const effect of quote.conditionalEncounterEffects ?? []) {
    if (
      effect.kind === "random_encounter_run_end" &&
      effect.diceCount > 0 &&
      effect.endingFaceCount > 0
    )
      costs.push(0);
    if (
      effect.kind === "corp_paid_add_end_the_run_subroutine" &&
      nonNegativeSafeInteger(effect.creditCost)
    ) {
      costs.push(effect.creditCost);
    }
  }
  return costs.length > 0 ? Math.min(...costs) : undefined;
}

function isFreePersistentDefenseOnWorthwhileCurrentServer(params: {
  input: AiDecisionInput;
  candidate: ActionSemanticCandidate;
  sourceCard: VisibleCard;
  targetServerId: string;
  totalRezCredits: number;
}): boolean {
  const { input, candidate, sourceCard, targetServerId, totalRezCredits } =
    params;
  const action = input.legalActions.find(
    (legalAction) => legalAction.actionId === candidate.actionId,
  );
  const resourceExchangeQuote = exactRezActionResourceExchangeQuote(
    sourceCard,
    candidate.actionId,
  );
  if (
    totalRezCredits !== 0 ||
    action?.payload?.temporaryDerezAfterRun === true ||
    input.playerView.run?.attackedServerId !== targetServerId ||
    // A complete Engine exchange quote is issued only for a direct current
    // end-the-run path; do not reconstruct that fact from card text here.
    resourceExchangeQuote?.complete !== true
  ) {
    return false;
  }
  const runnerBreak = resourceExchangeQuote.runnerBreak;
  if (
    !runnerBreak ||
    runnerBreak.requiredCredits !== 0 ||
    runnerBreak.canPayFromCurrentCredits !== true
  ) {
    return false;
  }
  if (targetServerId === "hq" || targetServerId === "rd") return true;
  const server = input.playerView.servers.find(
    (candidate) => candidate.id === targetServerId,
  );
  return (
    server?.root.some((card) => card.known && card.type === "agenda") === true
  );
}

function readExactCurrentRunAccessBlock(params: {
  input: AiDecisionInput;
  candidate: ActionSemanticCandidate;
  sourceCard: VisibleCard;
  targetServerId: string;
}): CorpExactIceRezRouteProjection["accessBlock"] | undefined {
  const { input, candidate, sourceCard, targetServerId } = params;
  const quote = exactRezActionResourceExchangeQuote(
    sourceCard,
    candidate.actionId,
  );
  if (
    input.playerView.run?.attackedServerId !== targetServerId ||
    quote?.context !== "installed" ||
    quote.complete !== true ||
    quote.cardId !== sourceCard.instanceId ||
    quote.targetServerId !== targetServerId ||
    quote.projectedServerId !== targetServerId ||
    quote.expiresAtStateVersion !== input.playerView.stateVersion ||
    !nonNegativeSafeInteger(quote.hardEndTheRunSubroutineCount) ||
    quote.hardEndTheRunSubroutineCount <= 0
  ) {
    return undefined;
  }
  if ("runnerBreakUnavailable" in quote) {
    return quote.runnerBreakUnavailable?.reason ===
      "no_visible_eligible_breaker" &&
      quote.runnerBreakUnavailable.evidenceSource ===
        "engine_icebreaker_ability"
      ? {
          hardEndTheRunSubroutineCount: quote.hardEndTheRunSubroutineCount,
          reason: "no_visible_eligible_breaker",
        }
      : undefined;
  }
  return quote.runnerBreak.canPayFromCurrentCredits === false
    ? {
        hardEndTheRunSubroutineCount: quote.hardEndTheRunSubroutineCount,
        reason: "visible_break_route_unaffordable",
      }
    : undefined;
}

function readExactCurrentRunResourceExchange(params: {
  input: AiDecisionInput;
  candidate: ActionSemanticCandidate;
  sourceCard: VisibleCard;
  targetServerId: string;
  before?: KnownCorpScoreProtectionAssessment;
  after?: KnownCorpScoreProtectionAssessment;
  totalRezCredits: number;
}):
  | NonNullable<CorpExactIceRezRouteProjection["resourceExchange"]>
  | undefined {
  const {
    input,
    candidate,
    sourceCard,
    targetServerId,
    before,
    after,
    totalRezCredits,
  } = params;
  const quote = exactRezActionResourceExchangeQuote(
    sourceCard,
    candidate.actionId,
  );
  if (
    quote?.context !== "installed" ||
    quote.complete !== true ||
    quote.cardId !== sourceCard.instanceId ||
    quote.targetServerId !== targetServerId ||
    quote.projectedServerId !== targetServerId ||
    quote.expiresAtStateVersion !== input.playerView.stateVersion ||
    !quote.runnerBreak ||
    !nonNegativeSafeInteger(quote.runnerBreak.requiredCredits) ||
    !nonNegativeSafeInteger(quote.runnerBreak.pumpCredits) ||
    !nonNegativeSafeInteger(quote.runnerBreak.breakCredits) ||
    quote.runnerBreak.requiredCredits !==
      quote.runnerBreak.pumpCredits + quote.runnerBreak.breakCredits ||
    !nonNegativeSafeInteger(quote.runnerBreak.breakUses) ||
    quote.runnerBreak.breakUses <= 0 ||
    !nonNegativeSafeInteger(quote.runnerBreak.normalCreditsRequired) ||
    !nonNegativeSafeInteger(quote.runnerBreak.nonNormalRunCreditsApplied) ||
    quote.runnerBreak.requiredCredits !==
      quote.runnerBreak.normalCreditsRequired +
        quote.runnerBreak.nonNormalRunCreditsApplied ||
    quote.runnerBreak.canPayFromCurrentCredits !== true ||
    quote.runnerBreak.paymentEvidenceSource !== "engine_icebreaker_ability" ||
    !nonNegativeSafeInteger(input.playerView.opponent.credits)
  ) {
    return undefined;
  }
  // The Engine quote is exact for the currently approached ICE. The full
  // access path may contain later ICE competing for the same recurring pool,
  // so the current ICE's `normalCreditsRequired` is not necessarily the
  // complete path delta. Compare the two exact path assessments instead of
  // requiring an invalid single-ICE absolute balance.
  const runnerNormalCreditsLostOnAccessPath =
    before && after
      ? before.runnerCreditsRemainingOnBestAccessPath -
        after.runnerCreditsRemainingOnBestAccessPath
      : quote.runnerBreak.normalCreditsRequired;
  if (
    !nonNegativeSafeInteger(runnerNormalCreditsLostOnAccessPath) ||
    runnerNormalCreditsLostOnAccessPath > quote.runnerBreak.requiredCredits
  ) {
    return undefined;
  }
  const marginalDefenseThreat = currentRunMarginalDefenseThreat(
    input,
    targetServerId,
  );
  const ordinaryResourceExchangeIsWorthwhile =
    quote.runnerBreak.consumedCards.length > 0 ||
    (quote.runnerBreak.requiredCredits > 0 &&
      (marginalDefenseThreat !== undefined ||
        input.legalActions.find(
          (action) => action.actionId === candidate.actionId,
        )?.payload?.temporaryDerezAfterRun !== true ||
        quote.runnerBreak.requiredCredits > totalRezCredits ||
        (quote.runnerBreak.requiredCredits === totalRezCredits &&
          quote.runnerBreak.requiredCredits >=
            input.playerView.opponent.credits)));
  const otherRezzedIceCount =
    input.playerView.servers
      .find((server) => server.id === targetServerId)
      ?.ice.filter(
        (ice) =>
          ice.instanceId !== sourceCard.instanceId && ice.rezzed === true,
      ).length ?? 0;
  const currentRezAction = input.legalActions.find(
    (action) => action.actionId === candidate.actionId,
  );
  const layeredCentralPathTax =
    (targetServerId === "hq" || targetServerId === "rd") &&
    input.playerView.run?.attackedServerId === targetServerId &&
    input.playerView.run.phase === "approach_ice" &&
    input.playerView.run.position?.kind === "ice" &&
    input.playerView.run.position.serverId === targetServerId &&
    input.playerView.servers.find((server) => server.id === targetServerId)
      ?.ice[input.playerView.run.position.iceIndex]?.instanceId ===
      sourceCard.instanceId &&
    currentRezAction?.payload?.temporaryDerezAfterRun !== true &&
    otherRezzedIceCount > 0 &&
    quote.runnerBreak.requiredCredits > 0 &&
    runnerNormalCreditsLostOnAccessPath > 0 &&
    (runnerNormalCreditsLostOnAccessPath >= totalRezCredits ||
      currentRunMarginalDefenseThreat(input, targetServerId) ===
        "terminal_central_access");
  if (!ordinaryResourceExchangeIsWorthwhile && !layeredCentralPathTax) {
    return undefined;
  }
  const consumedCardInstanceIds: string[] = [];
  for (const consumed of quote.runnerBreak.consumedCards) {
    if (
      consumed.kind !== "trash_at_run_end_after_break" ||
      consumed.evidenceSource !== "engine_icebreaker_ability" ||
      consumed.cardId !== quote.runnerBreak.breakerCardId ||
      consumed.definitionId !== quote.runnerBreak.breakerDefinitionId ||
      !nonBlankString(consumed.cardId) ||
      !isCardDefinitionId(consumed.definitionId)
    ) {
      return undefined;
    }
    consumedCardInstanceIds.push(consumed.cardId);
  }
  const randomConsequences = quote.runnerBreak.randomConsequences ?? [];
  if (
    randomConsequences.some(
      (consequence) =>
        consequence.kind !== "post_encounter_self_trash_check" ||
        consequence.evidenceSource !== "engine_icebreaker_ability" ||
        consequence.cardId !== quote.runnerBreak.breakerCardId ||
        consequence.definitionId !== quote.runnerBreak.breakerDefinitionId ||
        !nonNegativeSafeInteger(consequence.numerator) ||
        consequence.numerator <= 0 ||
        !nonNegativeSafeInteger(consequence.denominator) ||
        consequence.denominator <= 0 ||
        consequence.numerator > consequence.denominator,
    )
  ) {
    return undefined;
  }
  return {
    runnerRequiredCredits: quote.runnerBreak.requiredCredits,
    runnerPumpCredits: quote.runnerBreak.pumpCredits,
    runnerBreakCredits: quote.runnerBreak.breakCredits,
    runnerBreakUses: quote.runnerBreak.breakUses,
    runnerNormalCreditsRequired: quote.runnerBreak.normalCreditsRequired,
    runnerNonNormalRunCreditsApplied:
      quote.runnerBreak.nonNormalRunCreditsApplied,
    runnerNormalCreditsLostOnAccessPath,
    runnerBreakerInstanceId: quote.runnerBreak.breakerCardId,
    runnerBreakerDefinitionId: quote.runnerBreak.breakerDefinitionId,
    runnerConsumedCardInstanceIds: consumedCardInstanceIds,
    ...(layeredCentralPathTax
      ? { layeredCentralPathTax: true as const, otherRezzedIceCount }
      : {}),
    runnerRandomConsequences: randomConsequences.map((consequence) => ({
      cardId: consequence.cardId,
      definitionId: consequence.definitionId,
      kind: consequence.kind,
      numerator: consequence.numerator,
      denominator: consequence.denominator,
    })),
  };
}

/**
 * A marginal but exact current-run defense becomes material when the access
 * itself can immediately convert a visible agenda remote or a central
 * matchpoint exposure. This remains server- and state-bound; it does not
 * promote ordinary equal-cost exchanges elsewhere.
 */
function currentRunMarginalDefenseThreat(
  input: AiDecisionInput,
  targetServerId: string,
): "visible_agenda_remote" | "terminal_central_access" | undefined {
  if (input.playerView.run?.attackedServerId !== targetServerId)
    return undefined;
  const accessServerId = corpCurrentRunAccessServerId(input);
  const server = input.playerView.servers.find(
    (candidate) => candidate.id === accessServerId,
  );
  if (!server) return undefined;
  if (isRemoteServerId(accessServerId)) {
    return server.root.some((card) => card.known && card.type === "agenda")
      ? "visible_agenda_remote"
      : undefined;
  }
  if (accessServerId !== "hq" && accessServerId !== "rd") return undefined;
  return readKnownCorpCentralAgendaThreat({ input, serverId: accessServerId })
    ?.threat === "terminal"
    ? "terminal_central_access"
    : undefined;
}

export function readExactInstalledCorpIceRezQuote(params: {
  input: AiDecisionInput;
  candidate: ActionSemanticCandidate;
  sourceCard: VisibleCard;
  targetServerId: string;
}): CorpExactInstalledIceRezQuoteRead | undefined {
  const { input, candidate, sourceCard, targetServerId } = params;
  if (
    sourceCard.known !== true ||
    sourceCard.type !== "ice" ||
    !sourceCard.definitionId ||
    sourceCard.rezzed !== false ||
    candidate.actorSide !== "corp" ||
    candidate.semanticActionType !== "corp_window.rez" ||
    candidate.sourceCardInstanceId !== sourceCard.instanceId ||
    candidate.sourceDefinitionId !== sourceCard.definitionId
  ) {
    return undefined;
  }
  const quoteRead = readExactCurrentInstalledCorpIceRezQuote({
    input,
    sourceCard,
    targetServerId,
  });
  if (!quoteRead) return undefined;
  const actions = input.legalActions.filter(
    (candidateAction) => candidateAction.actionId === candidate.actionId,
  );
  const [action] = actions;
  if (
    actions.length !== 1 ||
    !actionMatchesCurrentDecision(input, action) ||
    action.type !== "rez_ice" ||
    action.source !== sourceCard.instanceId ||
    action.payload?.cardId !== sourceCard.instanceId ||
    (action.payload.serverId !== undefined &&
      action.payload.serverId !== targetServerId) ||
    action.targetRequirements.length !== 0 ||
    (action.choiceRequirements?.length ?? 0) !== 0
  ) {
    return undefined;
  }
  const { quote } = quoteRead;
  const mandatoryAgendaPoints = quote.mandatoryAdditionalCosts.agendaPoints;
  const actionAgendaPoints = action.payload?.agendaPointCost ?? 0;
  if (
    !nonNegativeSafeInteger(actionAgendaPoints) ||
    actionAgendaPoints !== mandatoryAgendaPoints ||
    (mandatoryAgendaPoints > 0
      ? action.payload?.selfRezAdditionalCostKind !== "agenda_point"
      : action.payload?.selfRezAdditionalCostKind !== undefined) ||
    input.playerView.own.agendaPoints < mandatoryAgendaPoints
  ) {
    return undefined;
  }
  let actionCredits = 0;
  for (const cost of action.costs) {
    const credits = cost.credits ?? 0;
    const clicks = cost.clicks ?? 0;
    if (
      !nonNegativeSafeInteger(credits) ||
      !nonNegativeSafeInteger(clicks) ||
      clicks !== 0
    ) {
      return undefined;
    }
    actionCredits += credits;
    if (!Number.isSafeInteger(actionCredits)) return undefined;
  }
  const payment = currentDefenseIceRezPayment(input, action);
  const discount = payment?.quote.derezDiscount;
  const applied = discount ? action.payload?.iceRezDerezDiscountApplied : 0;
  if (
    !nonNegativeSafeInteger(applied) ||
    (discount && applied > discount.discountCredits)
  )
    return undefined;
  const preDiscountPayload = discount
    ? { ...action.payload, rezCostPaid: actionCredits + applied }
    : action.payload;
  const preDiscountQuote =
    action.payload?.discountedRezSourceCardId === undefined
      ? ordinaryRezActionQuote(
          preDiscountPayload,
          quote,
          actionCredits + applied,
        )
      : discountedRezActionQuote(
          preDiscountPayload,
          quote,
          actionCredits + applied,
        );
  if (discount && preDiscountQuote?.finalCredits !== actionCredits + applied)
    return undefined;
  const actionCertifiedQuote =
    preDiscountQuote && discount
      ? {
          ...preDiscountQuote,
          finalCredits: actionCredits,
          reductionSourceDefinitionIds: [
            ...new Set([
              ...(preDiscountQuote.reductionSourceDefinitionIds ?? []),
              discount.sourceDefinitionId,
            ]),
          ].sort((a, b) => a - b),
        }
      : preDiscountQuote;
  if (
    !actionCertifiedQuote ||
    actionCredits !== actionCertifiedQuote.finalCredits ||
    (currentDefenseIceRezPayment(input, action)?.regularCredits ??
      actionCredits) > input.playerView.own.credits
  ) {
    return undefined;
  }
  return {
    quote: actionCertifiedQuote,
    totalRezCredits: actionCertifiedQuote.finalCredits,
  };
}

function ordinaryRezActionQuote(
  payload: AiDecisionInput["legalActions"][number]["payload"],
  quote: Extract<VisibleCorpRezCostQuote, { complete: true }>,
  actionCredits: number,
): Extract<VisibleCorpRezCostQuote, { complete: true }> | undefined {
  if (
    payload?.discountedRezSourceDefinitionId !== undefined ||
    payload?.discountedRezCostBase !== undefined ||
    payload?.temporaryDerezAfterRun !== undefined
  ) {
    return undefined;
  }
  if (
    quote.costKind === "variable" &&
    quote.variableParameter.kind === "x_strength"
  ) {
    const p = quote.variableParameter;
    const value = payload?.variableRezValue;
    if (
      payload?.variableRezKind !== "x_strength" ||
      !nonNegativeSafeInteger(value) ||
      value < p.minValue ||
      value > p.maxValue ||
      payload.variableRezCap !== p.maxValue ||
      payload.variableRezAdditionalCost !==
        value * p.additionalCreditsPerValue ||
      payload.baseRezCost !== quote.finalCredits ||
      payload.rezCostPaid !== actionCredits ||
      payload.effectiveStrengthAfterRez !== value ||
      (p.traceLimitFromValue &&
        payload.effectiveTraceLimitAfterRez !== value) ||
      actionCredits !== quote.finalCredits + value * p.additionalCreditsPerValue
    )
      return undefined;
    return { ...quote, finalCredits: actionCredits };
  }
  if (
    quote.costKind === "variable" &&
    quote.variableParameter.kind === "x_counters"
  ) {
    const p = quote.variableParameter;
    const value = payload?.variableRezValue;
    if (
      payload?.variableRezKind !== "x_counters" ||
      !nonNegativeSafeInteger(value) ||
      value < p.minValue ||
      payload.variableRezAdditionalCost !==
        value * p.additionalCreditsPerValue ||
      payload.baseRezCost !== quote.finalCredits ||
      payload.rezCostPaid !== actionCredits ||
      payload.rezCounterType !== p.counterType ||
      payload.rezCountersAdded !== value ||
      actionCredits !== quote.finalCredits + value * p.additionalCreditsPerValue
    )
      return undefined;
    return { ...quote, finalCredits: actionCredits };
  }
  if (
    quote.costKind === "variable" &&
    quote.variableParameter.kind === "paid_end_the_run_subroutines"
  ) {
    const value = payload?.variableRezValue;
    const additionalCredits = payload?.variableRezAdditionalCost;
    if (
      payload?.variableRezKind !== "paid_end_the_run_subroutines" ||
      !nonNegativeSafeInteger(value) ||
      value < quote.variableParameter.minSubroutines ||
      !nonNegativeSafeInteger(additionalCredits) ||
      additionalCredits !==
        value * quote.variableParameter.additionalCreditsPerSubroutine ||
      payload.baseRezCost !== quote.finalCredits ||
      payload.rezCostPaid !== actionCredits ||
      payload.effectiveSubroutineCountAfterRez !== value ||
      actionCredits !== quote.finalCredits + additionalCredits
    ) {
      return undefined;
    }
    return { ...quote, finalCredits: actionCredits };
  }
  if (
    quote.costKind === "variable" &&
    quote.variableParameter.kind === "alternate_subtype"
  ) {
    const value = payload?.variableRezValue;
    const additionalCredits = payload?.variableRezAdditionalCost;
    const alternate = value === 1;
    const expectedAdditionalCredits = alternate
      ? quote.variableParameter.alternateSubtypesAdditionalCredits
      : 0;
    const expectedFinalCredits = alternate
      ? quote.variableParameter.alternateSubtypesFinalCredits
      : quote.variableParameter.baseSubtypesFinalCredits;
    const expectedSubtypes = (
      alternate
        ? quote.variableParameter.alternateSubtypes
        : quote.variableParameter.baseSubtypes
    ).join(",");
    if (
      payload?.variableRezKind !== "alternate_subtype" ||
      (value !== 0 && value !== 1) ||
      !nonNegativeSafeInteger(additionalCredits) ||
      additionalCredits !== expectedAdditionalCredits ||
      payload.baseRezCost !== quote.finalCredits ||
      payload.rezCostPaid !== actionCredits ||
      payload.selectedSubtypesAfterRez !== expectedSubtypes ||
      actionCredits !== expectedFinalCredits
    ) {
      return undefined;
    }
    return { ...quote, finalCredits: actionCredits };
  }
  return quote;
}

function exactRezActionResourceExchangeQuote(
  sourceCard: VisibleCard,
  actionId: string,
) {
  const exact = sourceCard.effectiveRezActionResourceExchangeQuotes?.filter(
    (entry) => entry.actionId === actionId,
  );
  if (exact && exact.length > 0) {
    return exact.length === 1 ? exact[0]?.quote : undefined;
  }
  return sourceCard.effectiveRezResourceExchangeQuote;
}

/**
 * Olivia-style rez actions are already exact, Engine-generated LegalActions.
 * Validate their public quote receipt against the ordinary installed quote and
 * project that receipt; never reconstruct the discount from printed rezCost.
 */
function discountedRezActionQuote(
  payload: AiDecisionInput["legalActions"][number]["payload"],
  ordinaryQuote: Extract<VisibleCorpRezCostQuote, { complete: true }>,
  actionCredits: number,
): Extract<VisibleCorpRezCostQuote, { complete: true }> | undefined {
  if (
    ordinaryQuote.costKind !== "fixed" ||
    !payload ||
    !nonBlankString(payload.discountedRezSourceCardId) ||
    !isCardDefinitionId(payload.discountedRezSourceDefinitionId) ||
    payload.temporaryDerezAfterRun !== true ||
    payload.serverId !== ordinaryQuote.targetServerId ||
    !nonNegativeSafeInteger(payload.discountedRezCostBase) ||
    !nonNegativeSafeInteger(payload.rezCostPaid) ||
    payload.rezCostPaid !== actionCredits ||
    !nonNegativeSafeInteger(payload.rezCostReductionAmount) ||
    payload.rezCostReductionAmount > ordinaryQuote.baseCredits
  ) {
    return undefined;
  }
  const surchargeAmount = payload.corpRezCostSurchargeAmount ?? 0;
  if (
    !nonNegativeSafeInteger(surchargeAmount) ||
    ordinaryQuote.finalCredits < surchargeAmount ||
    payload.discountedRezCostBase !==
      ordinaryQuote.finalCredits - surchargeAmount ||
    ordinaryQuote.baseCredits -
      payload.rezCostReductionAmount +
      surchargeAmount !==
      actionCredits
  ) {
    return undefined;
  }
  const reductionSourceDefinitionIds = parseOptionalCardDefinitionIdCsv(
    payload.rezCostReductionSourceDefinitionIds,
  );
  if (
    !reductionSourceDefinitionIds ||
    !reductionSourceDefinitionIds.includes(
      payload.discountedRezSourceDefinitionId,
    ) ||
    !(ordinaryQuote.reductionSourceDefinitionIds ?? []).every((definitionId) =>
      reductionSourceDefinitionIds.includes(definitionId),
    )
  ) {
    return undefined;
  }
  const increaseSourceDefinitionIds = ordinaryQuote.increaseSourceDefinitionIds;
  if (surchargeAmount > 0) {
    if (
      !isCardDefinitionId(payload.corpRezCostSurchargeSourceDefinitionId) ||
      !increaseSourceDefinitionIds?.includes(
        payload.corpRezCostSurchargeSourceDefinitionId,
      )
    ) {
      return undefined;
    }
  } else if (payload.corpRezCostSurchargeSourceDefinitionId !== undefined) {
    return undefined;
  }
  const sortedReductionSourceDefinitionIds = [
    ...reductionSourceDefinitionIds,
  ].sort((left, right) => left - right);
  if (
    !definitionIdListsDisjoint(
      sortedReductionSourceDefinitionIds,
      increaseSourceDefinitionIds,
    )
  ) {
    return undefined;
  }
  return {
    ...ordinaryQuote,
    finalCredits: actionCredits,
    reductionSourceDefinitionIds: sortedReductionSourceDefinitionIds,
  };
}

function nonBlankString(value: unknown): value is string {
  return typeof value === "string" && value.length > 0;
}

export function exactCorpIceRezRoutesEqual(
  left: CorpExactIceRezRouteProjection,
  right: CorpExactIceRezRouteProjection,
): boolean {
  return (
    left.actionId === right.actionId &&
    left.sourceCardInstanceId === right.sourceCardInstanceId &&
    left.sourceDefinitionId === right.sourceDefinitionId &&
    left.targetServerId === right.targetServerId &&
    left.routeKind === right.routeKind &&
    left.immediateCorpCreditGain === right.immediateCorpCreditGain &&
    traceAccessBlocksEqual(left.traceAccessBlock, right.traceAccessBlock) &&
    left.currentEncounterDefense?.effect ===
      right.currentEncounterDefense?.effect &&
    left.currentEncounterDefense?.activationCredits ===
      right.currentEncounterDefense?.activationCredits &&
    left.currentEncounterDefense?.evidenceSource ===
      right.currentEncounterDefense?.evidenceSource &&
    left.knownAccessPathTax === right.knownAccessPathTax &&
    left.continuationRezCredits === right.continuationRezCredits &&
    left.effect === right.effect &&
    left.totalRezCredits === right.totalRezCredits &&
    JSON.stringify(left.iceRezPayment) ===
      JSON.stringify(right.iceRezPayment) &&
    left.bluffDefenseNeed?.sourceInstanceId ===
      right.bluffDefenseNeed?.sourceInstanceId &&
    left.bluffDefenseNeed?.iceInstanceId ===
      right.bluffDefenseNeed?.iceInstanceId &&
    left.bluffDefenseNeed?.observedAtStateVersion ===
      right.bluffDefenseNeed?.observedAtStateVersion &&
    left.bluffDefenseNeed?.requiredCredits ===
      right.bluffDefenseNeed?.requiredCredits &&
    left.bluffDefenseNeed?.encounterCredits ===
      right.bluffDefenseNeed?.encounterCredits &&
    left.bluffDefenseNeed?.outcome === right.bluffDefenseNeed?.outcome &&
    exactAccessBlocksEqual(left.accessBlock, right.accessBlock) &&
    exactOptionalProtectionAssessmentsEqual(left.before, right.before) &&
    exactOptionalProtectionAssessmentsEqual(left.after, right.after) &&
    left.quote.context === right.quote.context &&
    left.quote.complete === right.quote.complete &&
    left.quote.cardId === right.quote.cardId &&
    left.quote.targetServerId === right.quote.targetServerId &&
    left.quote.projectedServerId === right.quote.projectedServerId &&
    left.quote.expiresAtStateVersion === right.quote.expiresAtStateVersion &&
    left.quote.baseCredits === right.quote.baseCredits &&
    left.quote.finalCredits === right.quote.finalCredits &&
    left.quote.mandatoryAdditionalCosts.agendaPoints ===
      right.quote.mandatoryAdditionalCosts.agendaPoints &&
    exactResourceExchangesEqual(
      left.resourceExchange,
      right.resourceExchange,
    ) &&
    definitionIdListsEqual(
      left.quote.reductionSourceDefinitionIds,
      right.quote.reductionSourceDefinitionIds,
    ) &&
    definitionIdListsEqual(
      left.quote.increaseSourceDefinitionIds,
      right.quote.increaseSourceDefinitionIds,
    )
  );
}

function traceAccessBlocksEqual(
  left: CorpExactIceRezRouteProjection["traceAccessBlock"],
  right: CorpExactIceRezRouteProjection["traceAccessBlock"],
): boolean {
  if (!left || !right) return left === right;
  return (
    left.actionId === right.actionId &&
    left.sourceCardInstanceId === right.sourceCardInstanceId &&
    left.targetServerId === right.targetServerId &&
    left.stateVersion === right.stateVersion &&
    left.runId === right.runId &&
    left.rezCredits === right.rezCredits &&
    left.variableValue === right.variableValue &&
    left.corpBid === right.corpBid &&
    left.corpTraceStrength === right.corpTraceStrength &&
    left.maximumRunnerTraceStrength === right.maximumRunnerTraceStrength &&
    left.runnerCanBreak === right.runnerCanBreak &&
    left.guaranteedRunEnd === right.guaranteedRunEnd
  );
}

function exactAccessBlocksEqual(
  left: CorpExactIceRezRouteProjection["accessBlock"],
  right: CorpExactIceRezRouteProjection["accessBlock"],
): boolean {
  return (
    (left === undefined && right === undefined) ||
    (left !== undefined &&
      right !== undefined &&
      left.hardEndTheRunSubroutineCount ===
        right.hardEndTheRunSubroutineCount &&
      left.reason === right.reason)
  );
}

function exactOptionalProtectionAssessmentsEqual(
  left: KnownCorpScoreProtectionAssessment | undefined,
  right: KnownCorpScoreProtectionAssessment | undefined,
): boolean {
  if (!left || !right) return left === right;
  return (
    compareExactProbabilities(
      left.runnerAccessSuccessProbability,
      right.runnerAccessSuccessProbability,
    ) === 0
  );
}

function exactResourceExchangesEqual(
  left: CorpExactIceRezRouteProjection["resourceExchange"],
  right: CorpExactIceRezRouteProjection["resourceExchange"],
): boolean {
  if (left === undefined || right === undefined) return left === right;
  return (
    left.runnerRequiredCredits === right.runnerRequiredCredits &&
    left.runnerPumpCredits === right.runnerPumpCredits &&
    left.runnerBreakCredits === right.runnerBreakCredits &&
    left.runnerBreakUses === right.runnerBreakUses &&
    left.runnerNormalCreditsRequired === right.runnerNormalCreditsRequired &&
    left.runnerNonNormalRunCreditsApplied ===
      right.runnerNonNormalRunCreditsApplied &&
    left.runnerNormalCreditsLostOnAccessPath ===
      right.runnerNormalCreditsLostOnAccessPath &&
    left.runnerBreakerInstanceId === right.runnerBreakerInstanceId &&
    left.runnerBreakerDefinitionId === right.runnerBreakerDefinitionId &&
    left.layeredCentralPathTax === right.layeredCentralPathTax &&
    left.otherRezzedIceCount === right.otherRezzedIceCount &&
    left.runnerConsumedCardInstanceIds.length ===
      right.runnerConsumedCardInstanceIds.length &&
    left.runnerConsumedCardInstanceIds.every(
      (value, index) => value === right.runnerConsumedCardInstanceIds[index],
    ) &&
    exactRandomConsequencesEqual(
      left.runnerRandomConsequences,
      right.runnerRandomConsequences,
    )
  );
}

type CorpExactRezRandomConsequences = NonNullable<
  NonNullable<
    CorpExactIceRezRouteProjection["resourceExchange"]
  >["runnerRandomConsequences"]
>;

function exactRandomConsequencesEqual(
  left: CorpExactRezRandomConsequences | undefined,
  right: CorpExactRezRandomConsequences | undefined,
): boolean {
  if (left === undefined || right === undefined) return left === right;
  return (
    left.length === right.length &&
    left.every((value, index) => {
      const other = right[index];
      return (
        other !== undefined &&
        value.cardId === other.cardId &&
        value.definitionId === other.definitionId &&
        value.kind === other.kind &&
        value.numerator === other.numerator &&
        value.denominator === other.denominator
      );
    })
  );
}

function nonNegativeSafeInteger(value: unknown): value is number {
  return Number.isSafeInteger(value) && (value as number) >= 0;
}

function definitionIdListsDisjoint(
  reductionIds: readonly CardDefinitionId[] | undefined,
  increaseIds: readonly CardDefinitionId[] | undefined,
): boolean {
  if (!reductionIds || !increaseIds) return true;
  const reductions = new Set(reductionIds);
  return increaseIds.every((id) => !reductions.has(id));
}

function definitionIdListsEqual(
  left: readonly CardDefinitionId[] | undefined,
  right: readonly CardDefinitionId[] | undefined,
): boolean {
  return (
    (left === undefined && right === undefined) ||
    (left !== undefined &&
      right !== undefined &&
      left.length === right.length &&
      left.every((value, index) => value === right[index]))
  );
}
