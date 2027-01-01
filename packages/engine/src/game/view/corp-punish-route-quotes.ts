import { CARD_DEFINITIONS_BY_ID } from "../../card-definitions";
import {
  CORP_PUNISH_ROUTE_QUOTE_SCHEMA_VERSION,
  isCanonicalCapabilityId,
  type CanonicalCapabilityId,
  type CardInstanceId,
  type CorpPunishRouteIncompleteReason,
  type CorpPunishRouteQuote,
  type CorpPunishRouteQuoteRequest,
  type CorpPunishRouteQuoteResult,
  type CorpPunishRouteStepQuote,
  type EngineError,
  type GameState,
  type LegalAction,
  type PlayerAction,
  type TraceId,
} from "@netgrid/shared";
import {
  CapabilityIdentityError,
  canonicalCapabilityId,
  engineCardByDefinitionId,
} from "@netgrid/cards/engine";
import type {
  CardConditionImplementation,
  CardEffectImplementation,
  OnPlayCardAbilityImplementation,
} from "../../ability-engine/definition-types";
import {
  CardCapabilityBindingError,
  activatedAbilityBindingForPersistedIdentity,
  onPlayAbilityForCapabilityIdentity,
} from "../../ability-engine/card-capability-binding";
import { cardImplementationForDefinitionId } from "../../card-implementations/registry";
import { projectLegalActionTransitionForQuote } from "../action-quote-projection";
import { corpGeneralCreditAvailability } from "../payment/corp-general-credit-availability";
import {
  corpOperationCreditAvailability,
  corpOperationSurcharge,
} from "../payment/corp-operation-surcharge";
import { quoteDamagePacketSequence } from "../damage/damage-packet-quote";
import { tagDamageReactionEvent } from "../damage/tag-damage-reactions";
import {
  createDamageImminentEvent,
  createRunnerInstalledTrashImminentEvent,
} from "../damage/damage-event-resolution";
import {
  cardImplementationDamagePreventionCandidates,
  collectEventModificationCandidates,
  cardImplementationTagPreventionSourceForCandidate,
} from "../damage/prevention-sources";
import { findCurrentLegalAction, getLegalActions } from "../legal-actions";
import { concealedReferenceProjection } from "./concealed-references";
import {
  fixedPlayCostCredits,
  playCostForDefinition,
} from "../payment/play-cost";
import {
  cardCounter,
  damagePreventionUsedThisTurn,
} from "../state/turn-flags-counters";
import { eligibleInstalledRunnerHardwareIds } from "../state/installed-runner-hardware";
import { publicInstallationOf } from "../state/public-installation";
import {
  definitionFor,
  runnerInstalledCardIds,
} from "../state/card-server-lookup";
import { traceAutoSuccessSource } from "../trace/trace-auto-success";
import { traceRulesDefinitionForTrace } from "../trace/trace-rules-profile";
import { isConcealedRunnerResource } from "./card-view";

type CertifiedStep = {
  quote: CorpPunishRouteStepQuote;
  effects: readonly CardEffectImplementation[];
  condition?: CardConditionImplementation;
  currentLegalActionId?: string;
  checkedHardwareAction?: LegalAction;
};

type CertifiedTraceTagResponse = {
  sourceStepId: string;
  traceLimit: number;
  bid: number;
  corpResponseCredits: number;
  /** Actual deterministic credit prefix before the first Trace response. */
  sourceCreditGain: number;
  runnerResponseCredits: number;
  minimumTagAmount: number;
  maximumTagAmount: number;
  concealedRunnerResponsesUnknown: boolean;
  visibleTagPreventionResponse: boolean;
};

type CertifiedDirectTagResponse = {
  sourceStepId: string;
  runnerResponseCredits: number;
  minimumTagAmount: number;
  maximumTagAmount: number;
  concealedRunnerResponsesUnknown: boolean;
  visibleTagPreventionResponse: boolean;
};

type CertifiedTagResponse<T> = T & {
  publicOutcomeStates: readonly GameState[];
};
type VisiblePrevention =
  CorpPunishRouteQuote["damageEnvelope"]["visiblePrevention"];
type DamageByType = Record<"meat" | "net" | "core", number>;
type VisibleDamageBound = {
  prevention: VisiblePrevention;
  minimumEffectiveDamage?: number;
};

/**
 * Certifies rules facts for one caller-owned Corp punish route.
 *
 * This boundary deliberately does not select a route. It accepts only exact
 * source/capability bindings, validates the current head against LegalActions
 * and projects the narrow deterministic on-play tag/damage slice supported by
 * the declarative CardImplementation vocabulary. Unsupported steps make only
 * this route incomplete; no printed rules text or AI hint is consulted.
 */
export function quoteCorpPunishRoute(
  state: GameState,
  request: CorpPunishRouteQuoteRequest,
): CorpPunishRouteQuoteResult {
  if (!isCorpPunishRouteQuoteRequest(request)) {
    return quoteFail(
      "ERR_INVALID_TARGET",
      "Die Punish-Routen-Anfrage ist unvollständig.",
    );
  }
  if (request.matchId !== state.matchId) {
    return quoteFail(
      "ERR_INVALID_TARGET",
      "Die Punish-Routen-Anfrage gehört nicht zu diesem Spiel.",
    );
  }
  if (request.stateVersion !== state.stateVersion) {
    return quoteFail(
      "ERR_STALE_STATE",
      "Der Spielzustand der Punish-Routen-Anfrage ist veraltet.",
    );
  }
  if (request.side !== "corp") {
    return quoteFail(
      "ERR_WRONG_SIDE",
      "Nur die Corp darf eine Corp-Punish-Route quoten.",
    );
  }
  if (
    request.timingPoint !== state.timingPoint ||
    state.activeSide !== "corp" ||
    state.timingPoint !== "corp_action.main"
  ) {
    return quoteFail(
      "ERR_UNKNOWN_ACTION",
      "Die Punish-Route gehört nicht zum aktuellen Corp-Aktionsfenster.",
    );
  }

  const requestEcho = cloneRequest(request);
  const requestFingerprint = corpPunishRouteRequestFingerprint(request);
  const base = quoteBase(state, requestEcho, requestFingerprint);
  const certifiedSteps: CertifiedStep[] = [];
  const surcharge = corpOperationSurcharge(state).amount;

  for (const step of request.steps) {
    const certification = certifyStep(state, step);
    if (!certification.ok) {
      return {
        ok: true,
        quote: incompleteQuote(base, certification.reason),
      };
    }
    // Only the operations in HQ pay the public surcharge. Activations of
    // installed sources and scored agendas keep their own quoted prices.
    const { quote } = certification.step;
    if (
      surcharge &&
      state.cardInstances[quote.sourceCardInstanceId]!.zone.zone === "hq"
    ) {
      quote.operationSurcharge = surcharge;
      quote.credits += surcharge;
    }
    certifiedSteps.push(certification.step);
  }

  const head = certifiedSteps[0];
  const agendaFundedHead = head?.quote.agendaPointCost !== undefined;
  if (agendaFundedHead && certifiedSteps.length !== 1) {
    return {
      ok: true,
      quote: incompleteQuote(base, "future_state_transition_unavailable"),
    };
  }
  const currentHeadAction = head
    ? exactCurrentHeadAction(
        state,
        head.quote,
        head.currentLegalActionId,
        head.checkedHardwareAction,
      )
    : undefined;
  const fundingOnlyHead =
    head && !currentHeadAction && head.currentLegalActionId === undefined
      ? exactFundingOnlyHeadAvailable(state, head.quote)
      : false;
  if (!head || (!currentHeadAction && !fundingOnlyHead)) {
    return {
      ok: true,
      quote: incompleteQuote(base, "head_legal_action_unavailable"),
    };
  }
  if (currentHeadAction) {
    head.quote.currentLegalAction = structuredClone(
      concealedReferenceProjection(state, "corp")(currentHeadAction),
    );
  }

  const traceTagResponse =
    currentHeadAction || fundingOnlyHead
      ? certifyExactTraceTagResponse(state, certifiedSteps, currentHeadAction)
      : undefined;
  if (
    certifiedSteps.some((step) =>
      step.effects.some((effect) => effect.kind === "trace"),
    ) &&
    !traceTagResponse
  ) {
    return {
      ok: true,
      quote: incompleteQuote(base, "response_window_unknown"),
    };
  }
  const hasDirectTagStep = certifiedSteps.some((step) =>
    step.effects.some((effect) => effect.kind === "add_tags"),
  );
  const directTagResponse = hasDirectTagStep
    ? certifyExactDirectTagResponse(state, certifiedSteps, currentHeadAction)
    : undefined;
  if (hasDirectTagStep && !directTagResponse) {
    return {
      ok: true,
      quote: incompleteQuote(base, "response_window_unknown"),
    };
  }

  let projectedRunnerTagsMinimum = state.runner.tags;
  let projectedRunnerTagsMaximum = state.runner.tags;
  let minimumMeatDamage = 0;
  let maximumMeatDamage = 0;
  let minimumNetDamage = 0;
  let maximumNetDamage = 0;
  let minimumCoreDamage = 0;
  let maximumCoreDamage = 0;
  let projectedRunnerCreditsMinimum = state.runner.credits;
  let projectedRunnerCreditsMaximum = state.runner.credits;
  let directTagStepId: string | undefined;
  let traceTagStepId: string | undefined;
  for (const certified of certifiedSteps) {
    const condition = certified.condition;
    if (condition) {
      const conditionStatus = conditionStatusAfterPriorSteps(
        condition,
        projectedRunnerTagsMinimum,
        projectedRunnerTagsMaximum,
        certified.quote.order === 0,
      );
      if (conditionStatus === "unmet" || conditionStatus === "unknown") {
        return {
          ok: true,
          quote: incompleteQuote(
            base,
            conditionStatus === "unknown"
              ? "future_state_transition_unavailable"
              : "source_condition_unsatisfied",
          ),
        };
      }
    }
    for (const effect of certified.effects) {
      if (effect.kind === "add_tags") {
        projectedRunnerTagsMinimum +=
          directTagResponse?.sourceStepId === certified.quote.stepId
            ? directTagResponse.minimumTagAmount
            : effect.amount;
        projectedRunnerTagsMaximum +=
          directTagResponse?.sourceStepId === certified.quote.stepId
            ? directTagResponse.maximumTagAmount
            : effect.amount;
        directTagStepId ??= certified.quote.stepId;
      } else if (
        effect.kind === "trace" &&
        traceTagResponse?.sourceStepId === certified.quote.stepId
      ) {
        projectedRunnerTagsMinimum += traceTagResponse.minimumTagAmount;
        projectedRunnerTagsMaximum += traceTagResponse.maximumTagAmount;
        traceTagStepId ??= certified.quote.stepId;
      } else if (effect.kind === "damage") {
        const conditionStatus = certified.condition
          ? conditionStatusAfterPriorSteps(
              certified.condition,
              projectedRunnerTagsMinimum,
              projectedRunnerTagsMaximum,
              certified.quote.order === 0,
            )
          : "met";
        if (effect.damageType === "meat") {
          maximumMeatDamage += effect.amount;
          if (conditionStatus === "met") minimumMeatDamage += effect.amount;
        }
        if (effect.damageType === "net") {
          maximumNetDamage += effect.amount;
          if (conditionStatus === "met") minimumNetDamage += effect.amount;
        }
        if (effect.damageType === "core") {
          maximumCoreDamage += effect.amount;
          if (conditionStatus === "met") minimumCoreDamage += effect.amount;
        }
      } else if (
        effect.kind === "lose_credits" &&
        effect.recipient === "runner" &&
        effect.mode === "all"
      ) {
        projectedRunnerCreditsMinimum = 0;
        projectedRunnerCreditsMaximum = 0;
      }
    }
  }

  const tagOutcomes = traceTagResponse?.publicOutcomeStates ??
    directTagResponse?.publicOutcomeStates ?? [state];
  const reactionSequences = tagOutcomes.map(
    (outcome) =>
      outcome.pendingTagDamageReactions?.remaining.map((r) =>
        tagDamageReactionEvent(outcome, r),
      ) ?? [],
  );
  const reactionDamage = reactionSequences.map((packets) => ({
    net: packets
      .filter((p) => p.payload.damageType === "net")
      .reduce((n, p) => n + Number(p.payload.amount), 0),
    meat: packets
      .filter((p) => p.payload.damageType === "meat")
      .reduce((n, p) => n + Number(p.payload.amount), 0),
    core: packets
      .filter((p) => p.payload.damageType === "core")
      .reduce((n, p) => n + Number(p.payload.amount), 0),
  }));
  const reactionMinimum = Math.min(
    ...reactionDamage.map((d) => d.net + d.meat + d.core),
  );
  maximumNetDamage += Math.max(...reactionDamage.map((d) => d.net));
  maximumMeatDamage += Math.max(...reactionDamage.map((d) => d.meat));
  maximumCoreDamage += Math.max(...reactionDamage.map((d) => d.core));
  const minimumDamage =
    reactionMinimum + minimumMeatDamage + minimumNetDamage + minimumCoreDamage;
  const maximumDamage =
    maximumMeatDamage + maximumNetDamage + maximumCoreDamage;
  const hasTagDamage = reactionSequences.some((packets) => packets.length > 0);
  // A credit may fund only one use. Resolve payment and the option to pass
  // on the same public branches as the real damage packets.
  const needsPreventionSequence =
    maximumMeatDamage > 0 &&
    runnerInstalledCardIds(state).some((id) => {
      const installed = state.cardInstances[id];
      return (
        installed?.faceup === true &&
        cardImplementationForDefinitionId(
          installed.definitionId,
        )?.damagePreventionSources?.some(
          (source) =>
            source.damageTypes.includes("meat") &&
            (source.application === "automatic" ||
              (source.visibility === "public" && source.cost.kind === "credit")),
        )
      );
    });
  const hasUnpreventableDamage = certifiedSteps.some((step) =>
    step.effects.some(
      (effect) => effect.kind === "damage" && effect.preventable === false,
    ),
  );
  const tagDamageBounds =
    hasTagDamage || needsPreventionSequence || hasUnpreventableDamage
      ? tagOutcomes.map((outcome, i) => {
          const later = certifiedSteps.flatMap((step) => {
            if (
              step.condition &&
              conditionStatusAfterPriorSteps(
                step.condition,
                outcome.runner.tags,
                outcome.runner.tags,
                step.quote.order === 0,
              ) !== "met"
            )
              return [];
            return step.effects.flatMap((effect) => {
              if (effect.kind !== "damage") return [];
              const packet = createDamageImminentEvent(outcome, {
                damageId: step.quote.stepId,
                damageType: effect.damageType,
                amount: effect.amount,
                source: step.quote.sourceCardInstanceId,
                randomSource: ["c", step.quote.sourceCardDefinitionId],
              });
              if (effect.preventable === false)
                packet.payload.cannotBePrevented = true;
              return [packet];
            });
          });
          return quoteDamagePacketSequence(
            outcome === state
              ? publicTraceSimulationState(outcome).state
              : outcome,
            [...reactionSequences[i]!, ...later],
            "corp",
          );
        })
      : undefined;
  if (tagDamageBounds?.some((q) => !q.complete))
    return {
      ok: true,
      quote: incompleteQuote(base, "damage_prevention_quote_incomplete"),
    };
  const sequenceDamage = tagDamageBounds?.flatMap((q) =>
    q.complete
      ? q.outcomes.map((o) => o.damage.net + o.damage.meat + o.damage.core)
      : [],
  );
  const damageBound: VisibleDamageBound | undefined = sequenceDamage
    ? {
        minimumEffectiveDamage: Math.min(...sequenceDamage),
        prevention: {
          knowledge: "bounded_public",
          maximumPreventableDamage: Math.max(
            0,
            maximumDamage - Math.min(...sequenceDamage),
          ),
          creditCost: { minimum: 0, maximum: state.runner.credits },
        },
      }
    : maximumDamage > 0
      ? visibleDamagePreventionEnvelope(
          state,
          {
            meat: maximumMeatDamage,
            net: maximumNetDamage,
            core: maximumCoreDamage,
          },
          certifiedSteps,
          tagOutcomes,
        )
      : {
          prevention: {
            knowledge: "none_visible" as const,
            maximumPreventableDamage: 0,
            creditCost: { minimum: 0, maximum: 0 },
          },
        };
  if (damageBound === undefined) {
    return {
      ok: true,
      quote: incompleteQuote(base, "damage_prevention_quote_incomplete"),
    };
  }
  const visibleDamagePrevention = damageBound.prevention;

  const totalClicks = certifiedSteps.reduce(
    (sum, step) => sum + step.quote.clicks,
    0,
  );
  const totalActionCredits = certifiedSteps.reduce(
    (sum, step) => sum + step.quote.credits,
    0,
  );
  const hasDamage = maximumDamage > 0;
  const concealedAgendaDamageResponse =
    agendaFundedHead &&
    state.runner.rig.resources.some((id) =>
      isConcealedRunnerResource(state, id),
    );
  const hasTraceTagResponse = traceTagResponse !== undefined;
  const hasDirectTagResponse = directTagResponse !== undefined;
  const corpResponseCredits = traceTagResponse?.corpResponseCredits ?? 0;
  const runnerResponseCredits = Math.max(
    traceTagResponse?.runnerResponseCredits ?? 0,
    directTagResponse?.runnerResponseCredits ?? 0,
    hasDamage ? state.runner.credits : 0,
  );

  return {
    ok: true,
    quote: {
      ...base,
      complete: true,
      incompleteReasons: [],
      steps: certifiedSteps.map(({ quote }) => quote),
      totalClicks,
      totalActionCredits,
      ...(traceTagResponse &&
      head.effects.some((e) => e.kind === "gain_credits")
        ? {
            creditFlow: {
              sourceStepId: head.quote.stepId,
              creditGain: traceTagResponse.sourceCreditGain,
              requiredStartingCredits: Math.max(
                head.quote.credits,
                totalActionCredits +
                  corpResponseCredits -
                  traceTagResponse.sourceCreditGain,
              ),
            },
          }
        : {}),
      ...(traceTagResponse
        ? {
            traceBid: {
              sourceStepId: traceTagResponse.sourceStepId,
              amount: traceTagResponse.bid,
            },
          }
        : {}),
      tagTrigger:
        state.runner.tags > 0
          ? {
              kind: "existing_tag",
              status: "satisfied",
              currentRunnerTags: state.runner.tags,
              requiredRunnerTags:
                agendaFundedHead &&
                head?.condition?.kind === "runner_tags_at_least"
                  ? head.condition.amount
                  : 1,
            }
          : directTagStepId
            ? {
                kind: "direct_tag_step",
                status: "projected",
                currentRunnerTags: 0,
                requiredRunnerTags: 1,
                sourceStepId: directTagStepId,
              }
            : traceTagStepId && traceTagResponse
              ? {
                  kind: "trace_tag_step",
                  status: "response_required",
                  currentRunnerTags: 0,
                  requiredRunnerTags: traceTagResponse.maximumTagAmount,
                  sourceStepId: traceTagStepId,
                  traceLimit: traceTagResponse.traceLimit,
                }
              : {
                  kind: "none",
                  status: "not_required",
                  currentRunnerTags: 0,
                  requiredRunnerTags: 0,
                },
      tagOutcomeEnvelope: {
        currentRunnerTags: state.runner.tags,
        addedTags: {
          minimum: Math.max(0, projectedRunnerTagsMinimum - state.runner.tags),
          maximum: Math.max(0, projectedRunnerTagsMaximum - state.runner.tags),
        },
        projectedRunnerTags: {
          minimum: projectedRunnerTagsMinimum,
          maximum: projectedRunnerTagsMaximum,
        },
      },
      responsePaymentEnvelope: {
        responseKind: hasTraceTagResponse
          ? hasDamage && visibleDamagePrevention.maximumPreventableDamage > 0
            ? "mixed"
            : "trace_bid"
          : hasDamage || hasDirectTagResponse
            ? "runner_optional"
            : "none",
        paymentKnowledge: hasTraceTagResponse
          ? traceTagResponse.concealedRunnerResponsesUnknown
            ? "unknown"
            : traceTagResponse.visibleTagPreventionResponse ||
                visibleDamagePrevention.maximumPreventableDamage > 0
              ? "bounded_public"
              : "exact_public"
          : hasDamage
            ? "unknown"
            : hasDirectTagResponse
              ? directTagResponse.concealedRunnerResponsesUnknown
                ? "unknown"
                : directTagResponse.visibleTagPreventionResponse
                  ? "bounded_public"
                  : "exact_public"
              : "exact_public",
        corpCreditsAvailable: corpGeneralCreditAvailability(state),
        runnerCreditsVisible: state.runner.credits,
        corpResponseCredits: {
          minimum: 0,
          maximum: corpResponseCredits,
        },
        totalCorpCredits: {
          minimum: totalActionCredits,
          maximum: totalActionCredits + corpResponseCredits,
        },
        runnerResponseCredits: {
          minimum: 0,
          maximum: runnerResponseCredits,
        },
      },
      damageEnvelope: {
        runnerHandCount: state.runner.grip.length,
        rawDamage: {
          meat: maximumMeatDamage,
          net: maximumNetDamage,
          core: maximumCoreDamage,
          total: maximumDamage,
        },
        effectiveDamage: {
          minimum:
            damageBound.minimumEffectiveDamage === undefined
              ? Math.max(
                  0,
                  minimumDamage -
                    visibleDamagePrevention.maximumPreventableDamage,
                )
              : Math.min(minimumDamage, damageBound.minimumEffectiveDamage),
          maximum: maximumDamage,
        },
        visiblePrevention: visibleDamagePrevention,
        visiblePiercing: {
          knowledge: "none_visible",
          maximumBypassedDamage: 0,
          creditCost: { minimum: 0, maximum: 0 },
        },
      },
      ...(projectedRunnerCreditsMinimum !== state.runner.credits ||
      projectedRunnerCreditsMaximum !== state.runner.credits
        ? {
            nonDamageEnvelope: {
              runnerCreditLoss: {
                knowledge: "exact_public" as const,
                minimum: state.runner.credits - projectedRunnerCreditsMaximum,
                maximum: state.runner.credits - projectedRunnerCreditsMinimum,
              },
            },
          }
        : certifiedSteps.some((step) =>
              step.effects.some(
                (effect) =>
                  effect.kind === "lose_credits" &&
                  effect.recipient === "runner" &&
                  effect.mode === "all",
              ),
            )
          ? {
              nonDamageEnvelope: {
                runnerCreditLoss: {
                  knowledge: "exact_public" as const,
                  minimum: 0,
                  maximum: 0,
                },
              },
            }
          : {}),
      guarantee: concealedAgendaDamageResponse
        ? "unknown"
        : traceTagResponse?.concealedRunnerResponsesUnknown ||
            directTagResponse?.concealedRunnerResponsesUnknown
          ? "not_guaranteed"
          : traceTagResponse &&
              traceTagResponse.minimumTagAmount <
                traceTagResponse.maximumTagAmount
            ? "conditional_on_runner_response"
            : directTagResponse &&
                directTagResponse.minimumTagAmount <
                  directTagResponse.maximumTagAmount
              ? "conditional_on_runner_response"
              : hasDamage
                ? "conditional_on_runner_response"
                : "guaranteed",
      responseKnowledge: hasTraceTagResponse
        ? traceTagResponse.concealedRunnerResponsesUnknown
          ? "unknown"
          : traceTagResponse.visibleTagPreventionResponse ||
              visibleDamagePrevention.maximumPreventableDamage > 0
            ? "public_bounded"
            : "public_exact"
        : hasDamage
          ? "unknown"
          : hasDirectTagResponse
            ? directTagResponse.concealedRunnerResponsesUnknown
              ? "unknown"
              : directTagResponse.visibleTagPreventionResponse
                ? "public_bounded"
                : "public_exact"
            : "public_exact",
    },
  };
}

/**
 * Executes a direct tag head through the real Engine and enumerates every
 * public prevention choice. Concealed installed responses remain unknown.
 */
function certifyExactDirectTagResponse(
  state: GameState,
  steps: readonly CertifiedStep[],
  currentHeadAction: LegalAction | undefined,
): CertifiedTagResponse<CertifiedDirectTagResponse> | undefined {
  const directTagSteps = steps.filter((step) =>
    step.effects.some((effect) => effect.kind === "add_tags"),
  );
  if (directTagSteps.length !== 1 || directTagSteps[0] !== steps[0])
    return undefined;
  const directStep = directTagSteps[0]!;
  const tagEffects = directStep.effects.filter(
    (effect) => effect.kind === "add_tags",
  );
  const effect = tagEffects[0];
  if (
    tagEffects.length !== 1 ||
    effect?.kind !== "add_tags" ||
    effect.recipient !== "runner" ||
    !Number.isSafeInteger(effect.amount) ||
    effect.amount <= 0
  )
    return undefined;

  const { state: simulationState, concealedRunnerResponsesUnknown } =
    publicTraceSimulationState(state);
  const head = bindSimulatedHead(
    simulationState,
    directStep.quote,
    currentHeadAction,
  );
  if (!head) return undefined;
  const played = projectPunishAction(simulationState, head);
  const outcomes = exactTagApplicationOutcomes(played.state);
  if (!outcomes || outcomes.states.length === 0) return undefined;
  const tagAmounts = outcomes.states.map(
    (outcome) => outcome.runner.tags - simulationState.runner.tags,
  );
  if (
    tagAmounts.some(
      (amount) =>
        !Number.isSafeInteger(amount) || amount < 0 || amount > effect.amount,
    ) ||
    Math.max(...tagAmounts) !== effect.amount
  )
    return undefined;
  const runnerResponseCredits = Math.max(
    ...outcomes.states.map(
      (outcome) => played.state.runner.credits - outcome.runner.credits,
    ),
  );
  if (!Number.isSafeInteger(runnerResponseCredits) || runnerResponseCredits < 0)
    return undefined;
  return {
    sourceStepId: directStep.quote.stepId,
    runnerResponseCredits,
    minimumTagAmount: concealedRunnerResponsesUnknown
      ? 0
      : Math.min(...tagAmounts),
    maximumTagAmount: Math.max(...tagAmounts),
    concealedRunnerResponsesUnknown,
    visibleTagPreventionResponse: outcomes.usedTagPreventionWindow,
    publicOutcomeStates: outcomes.states,
  };
}

/**
 * Certifies the smallest Corp bid that wins against the Runner's largest
 * currently legal response by executing the real trace flow on cloned states.
 * Any additional base-link, post-bid or prevention choice keeps the route
 * unknown instead of being approximated.
 */
function certifyExactTraceTagResponse(
  state: GameState,
  steps: readonly CertifiedStep[],
  currentHeadAction: LegalAction | undefined,
): CertifiedTagResponse<CertifiedTraceTagResponse> | undefined {
  const traceSteps = steps.filter((step) =>
    step.effects.some((effect) => effect.kind === "trace"),
  );
  if (traceSteps.length !== 1 || traceSteps[0] !== steps[0]) return undefined;
  const traceStep = traceSteps[0]!;
  const traceEffect = traceStep.effects.find(
    (effect) => effect.kind === "trace",
  );
  if (
    !supportedEffects("trace_tag", traceStep.effects).ok ||
    traceEffect?.kind !== "trace" ||
    traceEffect.onSuccess.length !== 1
  ) {
    return undefined;
  }
  const tagEffect = traceEffect.onSuccess[0];
  const fixedTagAmount =
    tagEffect?.kind === "add_tags" &&
    tagEffect.recipient === "runner" &&
    tagEffect.visibility === "public" &&
    Number.isSafeInteger(tagEffect.amount) &&
    tagEffect.amount > 0
      ? tagEffect.amount
      : undefined;
  const tagsByTraceMargin =
    tagEffect?.kind === "add_tags_by_trace_margin_over_runner_link" &&
    tagEffect.recipient === "runner" &&
    tagEffect.visibility === "public";
  if (!tagEffect || (fixedTagAmount === undefined && !tagsByTraceMargin)) {
    return undefined;
  }

  const { state: simulationState, concealedRunnerResponsesUnknown } =
    publicTraceSimulationState(state);
  const automaticSuccess = traceAutoSuccessSource({
    runnerInstalledCardIds: () => runnerInstalledCardIds(simulationState),
    definitionFor: (cardId) => definitionFor(simulationState, cardId),
  });
  const requiredCorpBid = automaticSuccess ? 0 : traceEffect.traceLimit;
  const exactFixedTagAmount =
    fixedTagAmount === undefined
      ? undefined
      : fixedTagAmount + (automaticSuccess?.additionalTagAmount ?? 0);
  const head = bindSimulatedHead(
    simulationState,
    traceStep.quote,
    currentHeadAction,
  );
  if (!head) return undefined;
  const started = startOptionalTraceForQuote(
    projectPunishAction(simulationState, head).state,
  );
  if (
    started?.trace?.status !== "corp_bid" ||
    started.pendingChoice?.side !== "corp" ||
    started.pendingChoice.kind !== "bid_amount" ||
    started.trace.traceLimit !== traceEffect.traceLimit
  ) {
    return undefined;
  }
  let verifiedAfterHead = started;
  let corpBidOptions = numericBidOptions(verifiedAfterHead);
  let maximumAvailableCorpBid = corpBidOptions.sort(
    (left, right) => right.value - left.value,
  )[0];
  if (
    !maximumAvailableCorpBid ||
    maximumAvailableCorpBid.value < requiredCorpBid
  ) {
    const fundedSimulationState = {
      ...simulationState,
      corp: {
        ...simulationState.corp,
        credits: poolWithGeneralCredits(
          simulationState,
          traceStep.quote.credits + requiredCorpBid,
        ),
      },
    };
    const fundedHeadAction = exactCurrentHeadAction(
      fundedSimulationState,
      traceStep.quote,
    );
    if (!fundedHeadAction) return undefined;
    const fundedHead = startOptionalTraceForQuote(
      projectPunishAction(fundedSimulationState, fundedHeadAction).state,
    );
    if (
      fundedHead?.trace?.status !== "corp_bid" ||
      fundedHead.pendingChoice?.side !== "corp" ||
      fundedHead.pendingChoice.kind !== "bid_amount"
    ) {
      return undefined;
    }
    verifiedAfterHead = fundedHead;
    corpBidOptions = numericBidOptions(verifiedAfterHead);
    maximumAvailableCorpBid = corpBidOptions.sort(
      (left, right) => right.value - left.value,
    )[0];
  }
  // Quote the least costly bid that succeeds against every supported public
  // response. If none guarantees success, retain the printed-limit attempt
  // as an explicitly reactive envelope. This quotes a route, never plays it.
  let selected:
    | {
        afterCorpBid: GameState;
        bid: number;
        corpResponseCredits: number;
        successfulOutcomes: NonNullable<
          ReturnType<typeof exactTagApplicationOutcomes>
        >;
        maximumResponseOutcomes: NonNullable<
          ReturnType<typeof exactTagApplicationOutcomes>
        >;
      }
    | undefined;
  let reactivePrintedLimitAttempt: typeof selected;
  let projectCorpBid: ReturnType<typeof exactChoiceProjector>;
  for (const bid of corpBidOptions
    .filter((option) => !automaticSuccess || option.value === 0)
    .sort((left, right) => left.value - right.value)) {
    projectCorpBid ??= exactChoiceProjector(verifiedAfterHead, "corp");
    if (!projectCorpBid) return undefined;
    const corpChoice = projectCorpBid(bid.id);
    const afterBid = corpChoice.state;
    if (
      afterBid.trace?.status !== "runner_bid" ||
      afterBid.pendingChoice?.side !== "runner" ||
      afterBid.pendingChoice.kind !== "bid_amount" ||
      afterBid.trace.corpBid !== bid.value
    )
      return undefined;
    const runnerOptions = numericBidOptions(afterBid);
    const maximumBid = runnerOptions.sort((a, b) => b.value - a.value)[0];
    const zeroBid = runnerOptions.find((option) => option.value === 0);
    if (!maximumBid || !zeroBid) return undefined;
    const projectRunnerBid = exactChoiceProjector(afterBid, "runner");
    if (!projectRunnerBid) return undefined;
    const zeroResponse = projectRunnerBid(zeroBid.id);
    const maximumResponse =
      maximumBid.id === zeroBid.id
        ? zeroResponse
        : projectRunnerBid(maximumBid.id);
    const { traceId } = afterBid.trace;
    const blind =
      traceRulesDefinitionForTrace(afterBid.trace).resolutionMode ===
      "hidden_commit_reveal";
    const corpResponseCredits = exactCorpTracePaymentCredits(
      blind ? zeroResponse.payload : corpChoice.payload,
      traceId,
      bid.value,
    );
    if (
      corpResponseCredits === undefined ||
      (blind &&
        corpResponseCredits !==
          exactCorpTracePaymentCredits(
            maximumResponse.payload,
            traceId,
            bid.value,
          ))
    ) {
      return undefined;
    }
    const zeroOutcomes = exactTagApplicationOutcomes(zeroResponse.state);
    const maximumOutcomes = exactTagApplicationOutcomes(maximumResponse.state);
    if (!zeroOutcomes || !maximumOutcomes) return undefined;
    const amounts = [...zeroOutcomes.states, ...maximumOutcomes.states].map(
      (outcome) => outcome.runner.tags - simulationState.runner.tags,
    );
    if (
      amounts.some(
        (amount) =>
          !Number.isSafeInteger(amount) ||
          amount < 0 ||
          (exactFixedTagAmount !== undefined && amount > exactFixedTagAmount),
      )
    )
      return undefined;
    const attempt = {
      afterCorpBid: afterBid,
      bid: bid.value,
      corpResponseCredits,
      successfulOutcomes: zeroOutcomes,
      maximumResponseOutcomes: maximumOutcomes,
    };
    if (Math.min(...amounts) > 0) {
      selected = attempt;
      break;
    }
    if (bid.value === requiredCorpBid && Math.max(...amounts) > 0) {
      reactivePrintedLimitAttempt = attempt;
    }
  }
  selected ??= reactivePrintedLimitAttempt;
  if (!selected) return undefined;
  const {
    afterCorpBid,
    bid,
    corpResponseCredits,
    successfulOutcomes,
    maximumResponseOutcomes,
  } = selected;
  const responseOutcomes = [
    ...successfulOutcomes.states,
    ...maximumResponseOutcomes.states,
  ];
  const tagAmounts = responseOutcomes.map(
    (outcome) => outcome.runner.tags - simulationState.runner.tags,
  );
  const minimumTagAmount = concealedRunnerResponsesUnknown
    ? 0
    : Math.min(...tagAmounts);
  const maximumTagAmount = Math.max(...tagAmounts);
  const runnerResponseCredits = Math.max(
    ...responseOutcomes.map(
      (outcome) => afterCorpBid.runner.credits - outcome.runner.credits,
    ),
  );
  if (
    !Number.isSafeInteger(runnerResponseCredits) ||
    runnerResponseCredits < 0
  ) {
    return undefined;
  }
  return {
    sourceStepId: traceStep.quote.stepId,
    traceLimit: traceEffect.traceLimit,
    bid,
    corpResponseCredits,
    sourceCreditGain:
      started.corp.credits -
      simulationState.corp.credits +
      traceStep.quote.credits,
    runnerResponseCredits,
    minimumTagAmount,
    maximumTagAmount,
    concealedRunnerResponsesUnknown,
    visibleTagPreventionResponse:
      successfulOutcomes.usedTagPreventionWindow ||
      maximumResponseOutcomes.usedTagPreventionWindow,
    publicOutcomeStates: responseOutcomes,
  };
}

/** Resolve only the declared optional trace at the end of the actual paid prefix.
 * Investment replacements and unmet effect conditions remain unknown. */
function startOptionalTraceForQuote(state: GameState): GameState | undefined {
  const choice = state.pendingChoice;
  if (choice?.source !== "card_effect.optional_trace") return state;
  if (
    choice.side !== "corp" ||
    !choice.options.some((o) => o.id === "trace" && o.value === "trace")
  )
    return undefined;
  return exactChoiceProjector(state, "corp")?.("trace").state;
}

function exactCorpTracePaymentCredits(
  payload: NonNullable<LegalAction["payload"]>,
  traceId: TraceId,
  bid: number,
): number | undefined {
  const { corpCreditBid, corpBid, traceId: paymentTraceId } = payload;
  return paymentTraceId === traceId &&
    corpBid === bid &&
    typeof corpCreditBid === "number" &&
    Number.isSafeInteger(corpCreditBid) &&
    corpCreditBid >= 0 &&
    corpCreditBid <= bid
    ? corpCreditBid
    : undefined;
}

function exactTagApplicationOutcomes(
  state: GameState,
  depth = 0,
): { states: GameState[]; usedTagPreventionWindow: boolean } | undefined {
  if (
    (state.trace !== undefined && !state.pendingTagDamageReactions) ||
    depth > 8
  )
    return undefined;
  const choice = state.pendingChoice;
  if (!choice) {
    return { states: [state], usedTagPreventionWindow: depth > 0 };
  }
  if (
    choice.side !== "runner" ||
    choice.kind !== "select_option" ||
    choice.source !== "v120.event_modification.avoid" ||
    choice.minSelections !== 1 ||
    choice.maxSelections !== 1 ||
    choice.options.length < 2 ||
    choice.options.length > 16 ||
    new Set(choice.options.map((option) => option.id)).size !==
      choice.options.length
  ) {
    return undefined;
  }
  const states: GameState[] = [];
  let projectChoice: ReturnType<typeof exactChoiceProjector>;
  for (const option of choice.options) {
    const candidate = state.eventModificationWindow?.candidates.find(
      (c) => c.candidateId === option.id,
    );
    if (
      candidate?.sourceRef.instanceId &&
      cardImplementationTagPreventionSourceForCandidate(
        definitionFor(state, candidate.sourceRef.instanceId),
        candidate,
      )?.onAvoid
    )
      return undefined;
    projectChoice ??= exactChoiceProjector(state, "runner");
    if (!projectChoice) return undefined;
    const resolved = projectChoice(option.id);
    const branch = exactTagApplicationOutcomes(resolved.state, depth + 1);
    if (!branch) return undefined;
    states.push(...branch.states);
  }
  return { states, usedTagPreventionWindow: true };
}

/**
 * Concealed installed Runner cards are absent from the Corp's rules evidence.
 * Remove them from the private simulation and downgrade the response contract
 * to unknown so neither quote presence nor cost can encode their identities.
 */
function publicTraceSimulationState(state: GameState): {
  state: GameState;
  concealedRunnerResponsesUnknown: boolean;
} {
  const projected = { ...state, corp: { ...state.corp } };
  const concealed = new Set(
    [
      ...projected.runner.rig.hardware,
      ...projected.runner.rig.programs,
      ...projected.runner.rig.resources,
    ].filter((cardId) => projected.cardInstances[cardId]?.faceup !== true),
  );
  if (concealed.size === 0) {
    return { state: projected, concealedRunnerResponsesUnknown: false };
  }
  const { rig } = state.runner;
  projected.runner = {
    ...state.runner,
    rig: {
      ...rig,
      hardware: rig.hardware.filter((cardId) => !concealed.has(cardId)),
      programs: rig.programs.filter((cardId) => !concealed.has(cardId)),
      resources: rig.resources.filter((cardId) => !concealed.has(cardId)),
    },
  };
  projected.cardInstances = { ...state.cardInstances };
  for (const cardId of concealed) delete projected.cardInstances[cardId];
  return { state: projected, concealedRunnerResponsesUnknown: true };
}

function numericBidOptions(
  state: GameState,
): Array<{ id: string; value: number }> {
  return (state.pendingChoice?.options ?? []).flatMap((option) =>
    typeof option.value === "number" &&
    Number.isSafeInteger(option.value) &&
    option.value >= 0
      ? [{ id: option.id, value: option.value }]
      : [],
  );
}

/** Each projector closes over exactly one unchanged native window. A successor
 * state must obtain its own offer, even when its version happens to match. */
function exactChoiceProjector(state: GameState, side: "corp" | "runner") {
  const choice = state.pendingChoice;
  if (!choice || choice.side !== side) return undefined;
  const action = getLegalActions(state, side).find(
    (candidate) => candidate.type === "resolve_choice",
  );
  if (!action) return undefined;
  return (optionId: string) =>
    projectPunishAction(state, action, {
      choiceId: choice.choiceId,
      selectedOptionIds: [optionId],
    });
}

// Funding probes change the spendable part only. Keep the restricted
// balance and the corresponding pool record intact on every transition.
function poolWithGeneralCredits(state: GameState, general: number) {
  return general + (state.corpTemporaryInstallRezCredits?.remaining ?? 0);
}

/** Rebind on the public simulation, where concealed responses are absent.
 * Only the funding-only branch adjusts the simulation's own credit pool. */
function bindSimulatedHead(
  simulation: GameState,
  step: CorpPunishRouteStepQuote,
  current: LegalAction | undefined,
): LegalAction | undefined {
  if (current)
    return findCurrentLegalAction(simulation, "corp", current.actionId);
  simulation.corp.credits = poolWithGeneralCredits(simulation, step.credits);
  return exactCurrentHeadAction(simulation, step);
}

/** Project an offer bound to this exact state, stopping at captured tag damage. */
function projectPunishAction(
  state: GameState,
  action: LegalAction,
  selectedChoices?: PlayerAction["selectedChoices"],
) {
  const transition = projectLegalActionTransitionForQuote(
    state,
    action,
    selectedChoices,
    { deferTagDamage: true },
  );
  return {
    state: transition.state,
    payload: transition.action.payload ?? {},
  };
}

export function corpPunishRouteRequestFingerprint(
  request: CorpPunishRouteQuoteRequest,
): string {
  return encodeParts([
    CORP_PUNISH_ROUTE_QUOTE_SCHEMA_VERSION,
    request.matchId,
    request.side,
    String(request.stateVersion),
    request.timingPoint,
    request.campaignId,
    request.routeId,
    String(request.steps.length),
    ...request.steps.flatMap((step) => [
      step.stepId,
      String(step.order),
      step.kind,
      step.sourceCardInstanceId,
      step.sourceCapabilityBindingKind,
      String(step.sourceCapabilityId),
      ...(step.currentLegalActionId ? [step.currentLegalActionId] : []),
    ]),
  ]);
}

function certifyStep(
  state: GameState,
  request: CorpPunishRouteQuoteRequest["steps"][number],
):
  | { ok: true; step: CertifiedStep }
  | { ok: false; reason: CorpPunishRouteIncompleteReason } {
  const instance = state.cardInstances[request.sourceCardInstanceId];
  if (!instance) return { ok: false, reason: "source_unavailable" };
  if (
    instance.owner !== "corp" ||
    instance.controller !== "corp" ||
    instance.zone.side !== "corp"
  ) {
    return { ok: false, reason: "source_unavailable" };
  }
  if (instance.zone.zone === "scoreArea" || instance.zone.zone === "serverRoot")
    return certifyActivatedStep(state, request);
  if (instance.zone.zone !== "hq") {
    return { ok: false, reason: "source_zone_unsupported" };
  }

  const definition = CARD_DEFINITIONS_BY_ID[instance.definitionId];
  if (!definition || definition.side !== "corp") {
    return { ok: false, reason: "source_identity_unknown" };
  }
  if (definition.type !== "operation") {
    return { ok: false, reason: "source_capability_unsupported" };
  }
  if (request.kind === "hardware_trash") {
    return certifyHardwareTrashStep(state, request, definition);
  }
  if (request.kind === "tag") {
    const encounterTag = certifyEncounterTagStep(state, request, definition);
    if (encounterTag !== undefined) return encounterTag;
  }
  const utility = cardImplementationForDefinitionId(definition.id)?.corpUtility;
  const canonicalUtility = engineCardByDefinitionId(definition.id)?.engine
    .corpUtility;
  if (
    request.kind === "meat_damage" &&
    utility?.kind === "trash_cybernetics_then_unpreventable_meat_damage"
  ) {
    if (
      canonicalUtility?.kind !== utility.kind ||
      request.sourceCapabilityBindingKind !== "card_spec_capability_key" ||
      request.sourceCapabilityId !==
        canonicalCapabilityId(definition.id, canonicalUtility.capabilityKey) ||
      utility.minimumRunnerTags !== 2 ||
      utility.maximumTargets !== 2 ||
      utility.damageAmount !== 2 ||
      utility.visibility !== "public"
    )
      return { ok: false, reason: "source_capability_unsupported" };
    const cost = playCostForDefinition(definition);
    if (cost.kind !== "fixed" || cost.credits !== 3)
      return { ok: false, reason: "cost_quote_incomplete" };
    return {
      ok: true,
      step: {
        quote: {
          stepId: request.stepId,
          order: request.order,
          kind: request.kind,
          sourceCardInstanceId: request.sourceCardInstanceId,
          sourceCardDefinitionId: definition.id,
          sourceCapabilityBindingKind: request.sourceCapabilityBindingKind,
          sourceCapabilityId: request.sourceCapabilityId,
          clicks: 1,
          credits: cost.credits,
        },
        // All legal target subsets, including none or prevented trash, lead to
        // the same unavoidable damage packet. This quote does not promise a trash.
        condition: {
          kind: "runner_tags_at_least",
          amount: utility.minimumRunnerTags,
        },
        effects: [
          {
            kind: "damage",
            recipient: "runner",
            damageType: "meat",
            amount: utility.damageAmount,
            preventable: false,
            visibility: "public",
          },
        ],
        ...(request.currentLegalActionId
          ? { currentLegalActionId: request.currentLegalActionId }
          : {}),
      },
    };
  }
  let capability: OnPlayCardAbilityImplementation | undefined;
  try {
    capability = onPlayCapability(
      definition,
      request.sourceCapabilityBindingKind,
      request.sourceCapabilityId,
    );
  } catch (error) {
    if (
      error instanceof CardCapabilityBindingError ||
      error instanceof CapabilityIdentityError
    )
      return { ok: false, reason: "source_capability_missing" };
    throw error;
  }
  if (!capability) {
    return { ok: false, reason: "source_capability_missing" };
  }
  if (capability.costs !== "printed") {
    return { ok: false, reason: "cost_quote_incomplete" };
  }
  const effectValidation = supportedEffects(request.kind, capability.effects);
  if (!effectValidation.ok) return effectValidation;

  const credits = fixedPlayCostCredits(definition);
  if (!Number.isSafeInteger(credits) || credits < 0) {
    return { ok: false, reason: "cost_quote_incomplete" };
  }
  return {
    ok: true,
    step: {
      quote: {
        stepId: request.stepId,
        order: request.order,
        kind: request.kind,
        sourceCardInstanceId: request.sourceCardInstanceId,
        sourceCardDefinitionId: instance.definitionId,
        sourceCapabilityBindingKind: request.sourceCapabilityBindingKind,
        sourceCapabilityId: request.sourceCapabilityId,
        clicks: 1,
        credits,
      },
      effects: capability.effects,
      ...(capability.condition ? { condition: capability.condition } : {}),
      ...(request.currentLegalActionId
        ? { currentLegalActionId: request.currentLegalActionId }
        : {}),
    },
  };
}

function certifyActivatedStep(
  state: GameState,
  request: CorpPunishRouteQuoteRequest["steps"][number],
):
  | { ok: true; step: CertifiedStep }
  | { ok: false; reason: CorpPunishRouteIncompleteReason } {
  const instance = state.cardInstances[request.sourceCardInstanceId]!;
  const definition = CARD_DEFINITIONS_BY_ID[instance.definitionId];
  const scored =
    instance.zone.zone === "scoreArea" &&
    definition?.type === "agenda" &&
    state.corp.scoreArea.includes(request.sourceCardInstanceId);
  const installedServerId =
    instance.zone.zone === "serverRoot" ? instance.zone.serverId : undefined;
  const installed =
    instance.zone.zone === "serverRoot" &&
    (definition?.type === "asset" || definition?.type === "upgrade") &&
    instance.rezzed === true &&
    state.corp.servers.some(
      (server) =>
        server.id === installedServerId &&
        server.root.includes(request.sourceCardInstanceId),
    );
  if (
    !definition ||
    (!scored && !installed) ||
    !["trace_tag", "meat_damage"].includes(request.kind) ||
    (request.kind === "trace_tag" && request.order !== 0)
  )
    return { ok: false, reason: "source_capability_unsupported" };
  if (request.sourceCapabilityBindingKind !== "card_spec_capability_key")
    return { ok: false, reason: "source_capability_missing" };
  const cardEngine = engineCardByDefinitionId(definition.id)?.engine;
  const directDamage = cardEngine?.uniqueDirectLongtail;
  if (
    installed &&
    request.kind === "meat_damage" &&
    directDamage?.kind === "tagged_meat_damage"
  ) {
    if (
      request.sourceCapabilityId !==
      canonicalCapabilityId(definition.id, directDamage.capabilityKey)
    ) {
      return { ok: false, reason: "source_capability_missing" };
    }
    if (request.order !== 0 || request.currentLegalActionId === undefined) {
      return { ok: false, reason: "head_legal_action_unavailable" };
    }
    return {
      ok: true,
      step: {
        quote: {
          stepId: request.stepId,
          order: request.order,
          kind: request.kind,
          sourceCardInstanceId: request.sourceCardInstanceId,
          sourceCardDefinitionId: instance.definitionId,
          sourceCapabilityBindingKind: request.sourceCapabilityBindingKind,
          sourceCapabilityId: request.sourceCapabilityId,
          clicks: 1,
          credits: 0,
          agendaPointCost: directDamage.agendaPointCost,
        },
        effects: [
          {
            kind: "damage",
            recipient: "runner",
            damageType: directDamage.damageType,
            amount: directDamage.damageAmount,
            preventable: true,
            visibility: directDamage.visibility,
          },
        ],
        condition: {
          kind: "runner_tags_at_least",
          amount: directDamage.requiredRunnerTags,
        },
        currentLegalActionId: request.currentLegalActionId,
      },
    };
  }
  const scoredDomain = cardEngine?.scoredAgenda;
  if (
    scored &&
    scoredDomain?.kind ===
      "tagged_runner_meat_damage_reduce_hand_size_on_success"
  ) {
    if (
      request.kind !== "meat_damage" ||
      scoredDomain.visibility !== "public" ||
      !Number.isSafeInteger(scoredDomain.damageAmount) ||
      scoredDomain.damageAmount <= 0
    )
      return { ok: false, reason: "source_effects_unsupported" };
    if (
      request.sourceCapabilityId !==
      canonicalCapabilityId(definition.id, scoredDomain.capabilityKey)
    )
      return { ok: false, reason: "source_capability_missing" };
    return {
      ok: true,
      step: {
        quote: {
          stepId: request.stepId,
          order: request.order,
          kind: request.kind,
          sourceCardInstanceId: request.sourceCardInstanceId,
          sourceCardDefinitionId: instance.definitionId,
          sourceCapabilityBindingKind: request.sourceCapabilityBindingKind,
          sourceCapabilityId: request.sourceCapabilityId,
          clicks: 1,
          credits: 0,
        },
        effects: [
          {
            kind: "damage",
            recipient: "runner",
            damageType: "meat",
            amount: scoredDomain.damageAmount,
            preventable: true,
            visibility: "public",
          },
        ],
        condition: { kind: "runner_is_tagged" },
        ...(request.currentLegalActionId
          ? { currentLegalActionId: request.currentLegalActionId }
          : {}),
      },
    };
  }
  let binding: ReturnType<typeof activatedAbilityBindingForPersistedIdentity>;
  try {
    binding = activatedAbilityBindingForPersistedIdentity(definition, {
      sourceAbilityId: request.sourceCapabilityId,
    });
  } catch (error) {
    if (
      error instanceof CardCapabilityBindingError ||
      error instanceof CapabilityIdentityError
    )
      return { ok: false, reason: "source_capability_missing" };
    throw error;
  }
  const ability = binding.ability;
  if (
    ability.timing !== "corp_main" ||
    (installed && ability.limit !== undefined) ||
    (ability.condition &&
      (request.kind !== "meat_damage" ||
        !["runner_is_tagged", "runner_tags_at_least"].includes(
          ability.condition.kind,
        ))) ||
    ability.costs.some(
      (cost) =>
        (cost.kind !== "action" && cost.kind !== "credit") ||
        !Number.isSafeInteger(cost.amount) ||
        cost.amount < 0,
    )
  )
    return { ok: false, reason: "cost_quote_incomplete" };
  const valid = supportedEffects(request.kind, ability.effects);
  if (!valid.ok) return valid;
  const clicks = ability.costs.reduce(
    (n, c) => n + (c.kind === "action" ? c.amount : 0),
    0,
  );
  const credits = ability.costs.reduce(
    (n, c) => n + (c.kind === "credit" ? c.amount : 0),
    0,
  );
  return {
    ok: true,
    step: {
      quote: {
        stepId: request.stepId,
        order: request.order,
        kind: request.kind,
        sourceCardInstanceId: request.sourceCardInstanceId,
        sourceCardDefinitionId: instance.definitionId,
        sourceCapabilityBindingKind: request.sourceCapabilityBindingKind,
        sourceCapabilityId: request.sourceCapabilityId,
        clicks,
        credits,
      },
      effects: ability.effects,
      ...(ability.condition ? { condition: ability.condition } : {}),
      ...(request.currentLegalActionId
        ? { currentLegalActionId: request.currentLegalActionId }
        : {}),
    },
  };
}

function certifyEncounterTagStep(
  state: GameState,
  request: CorpPunishRouteQuoteRequest["steps"][number],
  definition: (typeof CARD_DEFINITIONS_BY_ID)[number],
):
  | { ok: true; step: CertifiedStep }
  | { ok: false; reason: CorpPunishRouteIncompleteReason }
  | undefined {
  const canonicalUtility = engineCardByDefinitionId(definition.id)?.engine
    .corpUtility;
  if (canonicalUtility?.kind !== "encounter_tag") return undefined;
  if (
    request.sourceCapabilityBindingKind !== "card_spec_capability_key" ||
    request.sourceCapabilityId !==
      canonicalCapabilityId(definition.id, canonicalUtility.capabilityKey) ||
    canonicalUtility.visibility !== "public" ||
    !canonicalUtility.addressability.includes("quote") ||
    !canonicalUtility.addressability.includes("action")
  ) {
    return { ok: false, reason: "source_capability_unsupported" };
  }
  const utility = cardImplementationForDefinitionId(definition.id)?.corpUtility;
  if (utility?.kind !== "encounter_tag" || utility.visibility !== "public") {
    return { ok: false, reason: "source_capability_unsupported" };
  }
  const credits = fixedPlayCostCredits(definition);
  if (!Number.isSafeInteger(credits) || credits < 0) {
    return { ok: false, reason: "cost_quote_incomplete" };
  }
  if (state.runnerTurnFlags?.stoleAgendaLastTurn !== true) {
    return { ok: false, reason: "source_condition_unsatisfied" };
  }
  return {
    ok: true,
    step: {
      quote: {
        stepId: request.stepId,
        order: request.order,
        kind: "tag",
        sourceCardInstanceId: request.sourceCardInstanceId,
        sourceCardDefinitionId: definition.id,
        sourceCapabilityBindingKind: request.sourceCapabilityBindingKind,
        sourceCapabilityId: request.sourceCapabilityId,
        clicks: 1,
        credits,
      },
      effects: [
        {
          kind: "add_tags",
          recipient: "runner",
          amount: 1,
          visibility: "public",
        },
      ],
      ...(request.currentLegalActionId
        ? { currentLegalActionId: request.currentLegalActionId }
        : {}),
    },
  };
}

function certifyHardwareTrashStep(
  state: GameState,
  request: CorpPunishRouteQuoteRequest["steps"][number],
  definition: (typeof CARD_DEFINITIONS_BY_ID)[number],
):
  | { ok: true; step: CertifiedStep }
  | { ok: false; reason: CorpPunishRouteIncompleteReason } {
  if (request.sourceCapabilityBindingKind !== "card_spec_capability_key") {
    return { ok: false, reason: "source_capability_missing" };
  }
  if (request.kind !== "hardware_trash") {
    return { ok: false, reason: "source_effects_unsupported" };
  }
  const utility = cardImplementationForDefinitionId(definition.id)?.corpUtility;
  const canonicalUtility = engineCardByDefinitionId(definition.id)?.engine
    .corpUtility;
  if (
    canonicalUtility?.kind !== "installed_hardware_trash_by_counter" ||
    request.sourceCapabilityId !==
      canonicalCapabilityId(definition.id, canonicalUtility.capabilityKey) ||
    utility?.kind !== "installed_hardware_trash_by_counter" ||
    utility.excludesSubtype !== "cybernetics" ||
    utility.visibility !== "public"
  ) {
    return { ok: false, reason: "source_capability_unsupported" };
  }
  const playCost = playCostForDefinition(definition);
  if (
    playCost.kind !== "variable_x" ||
    !Number.isSafeInteger(playCost.minimumX) ||
    playCost.minimumX < 0 ||
    !Number.isSafeInteger(playCost.creditsPerX) ||
    playCost.creditsPerX < 1
  ) {
    return { ok: false, reason: "cost_quote_incomplete" };
  }
  if (state.runner.tags < 1) {
    return { ok: false, reason: "source_condition_unsatisfied" };
  }
  if (
    new Set(state.runner.rig.hardware).size !==
      state.runner.rig.hardware.length ||
    state.runner.rig.hardware.some((cardId) => {
      const instance = state.cardInstances[cardId];
      const targetDefinition = instance
        ? CARD_DEFINITIONS_BY_ID[instance.definitionId]
        : undefined;
      return (
        !instance ||
        instance.owner !== "runner" ||
        instance.controller !== "runner" ||
        instance.zone.side !== "runner" ||
        instance.zone.zone !== "rig" ||
        targetDefinition?.type !== "hardware"
      );
    })
  ) {
    return { ok: false, reason: "target_quote_incomplete" };
  }
  const eligibleTargetInstanceIds = eligibleInstalledRunnerHardwareIds(
    state,
    utility.excludesSubtype,
  );
  if (eligibleTargetInstanceIds.length === 0) {
    return { ok: false, reason: "source_condition_unsatisfied" };
  }
  const trashEvent = createRunnerInstalledTrashImminentEvent(
    state,
    eligibleTargetInstanceIds,
    "corp_punish_route_quote.hardware_trash",
  );
  if (
    state.runner.rig.resources.some((cardId) =>
      isConcealedRunnerResource(state, cardId),
    ) ||
    collectEventModificationCandidates(state, trashEvent).length > 0
  ) {
    return { ok: false, reason: "trash_prevention_quote_incomplete" };
  }
  const currentActionProjection = request.currentLegalActionId
    ? exactRequestedHardwareTrashAction(
        state,
        request,
        playCost,
        eligibleTargetInstanceIds.length,
      )
    : undefined;
  if (request.currentLegalActionId && !currentActionProjection) {
    return { ok: false, reason: "head_legal_action_unavailable" };
  }
  const selectedX =
    currentActionProjection?.selectedX ?? Math.max(playCost.minimumX, 1);
  const credits =
    currentActionProjection?.credits ?? selectedX * playCost.creditsPerX;
  if (!Number.isSafeInteger(credits) || credits < 1) {
    return { ok: false, reason: "cost_quote_incomplete" };
  }
  const legalMaximumX =
    currentActionProjection?.legalMaximumX ??
    Math.min(
      eligibleTargetInstanceIds.length,
      Math.floor(credits / playCost.creditsPerX),
    );
  if (!Number.isSafeInteger(legalMaximumX) || legalMaximumX < selectedX) {
    return { ok: false, reason: "cost_quote_incomplete" };
  }
  return {
    ok: true,
    step: {
      quote: {
        stepId: request.stepId,
        order: request.order,
        kind: request.kind,
        sourceCardInstanceId: request.sourceCardInstanceId,
        sourceCardDefinitionId: definition.id,
        sourceCapabilityBindingKind: request.sourceCapabilityBindingKind,
        sourceCapabilityId: request.sourceCapabilityId,
        clicks: 1,
        credits,
        hardwareTrashProjection: {
          kind: "installed_runner_hardware",
          targetKnowledge: "public_exact",
          eligibleTargetInstanceIds: eligibleTargetInstanceIds.map((id) =>
            publicInstallationOf(state, id),
          ),
          eligibleTargetCount: eligibleTargetInstanceIds.length,
          excludedSubtype: utility.excludesSubtype,
          costKind: "variable_x",
          minimumX: playCost.minimumX,
          selectedX,
          legalMaximumX,
          creditsPerX: playCost.creditsPerX,
          preventionKnowledge: "none_visible",
        },
      },
      effects: [],
      ...(currentActionProjection
        ? { checkedHardwareAction: currentActionProjection.action }
        : {}),
      ...(request.currentLegalActionId
        ? { currentLegalActionId: request.currentLegalActionId }
        : {}),
    },
  };
}

function exactRequestedHardwareTrashAction(
  state: GameState,
  request: CorpPunishRouteQuoteRequest["steps"][number],
  playCost: Extract<
    ReturnType<typeof playCostForDefinition>,
    { kind: "variable_x" }
  >,
  eligibleTargetCount: number,
):
  | {
      action: LegalAction;
      selectedX: number;
      legalMaximumX: number;
      credits: number;
    }
  | undefined {
  const action = getLegalActions(state, "corp").find(
    (candidate) =>
      candidate.actionId === request.currentLegalActionId &&
      candidate.side === "corp" &&
      candidate.type === "play_operation" &&
      candidate.source === request.sourceCardInstanceId &&
      candidate.payload?.cardId === request.sourceCardInstanceId &&
      candidate.timingPoint === state.timingPoint &&
      candidate.expiresAtStateVersion === state.stateVersion &&
      candidate.targetRequirements.length === 0 &&
      (candidate.choiceRequirements?.length ?? 0) === 0,
  );
  if (!action) return undefined;
  const selectedX = Number(action.payload?.hardwareTrashByCounterTrashCount);
  const legalMaximumX = Math.min(
    eligibleTargetCount,
    Math.floor(corpOperationCreditAvailability(state) / playCost.creditsPerX),
  );
  const credits = selectedX * playCost.creditsPerX;
  if (
    !Number.isSafeInteger(selectedX) ||
    selectedX < playCost.minimumX ||
    selectedX > legalMaximumX ||
    !Number.isSafeInteger(credits) ||
    credits < 1 ||
    sumActionCost(action, "clicks") !== 1 ||
    sumActionCost(action, "credits") !==
      credits + corpOperationSurcharge(state).amount ||
    action.payload?.eligibleHardwareCount !== eligibleTargetCount ||
    action.payload?.xValue !== selectedX ||
    action.payload?.xMinimum !== playCost.minimumX ||
    action.payload?.xMaximum !== legalMaximumX ||
    action.payload?.xUpperBound !== legalMaximumX ||
    action.payload?.xCreditsPerUnit !== playCost.creditsPerX ||
    action.payload?.variableCostKind !== "printed_play_cost"
  ) {
    return undefined;
  }
  return { action, selectedX, legalMaximumX, credits };
}

function onPlayCapability(
  definition: (typeof CARD_DEFINITIONS_BY_ID)[number] & {},
  bindingKind: "card_spec_capability_key",
  capabilityId: CanonicalCapabilityId,
): OnPlayCardAbilityImplementation | undefined {
  return onPlayAbilityForCapabilityIdentity(definition, {
    kind: bindingKind,
    sourceCapabilityId: capabilityId,
  });
}

function supportedEffects(
  requestedKind: CorpPunishRouteQuoteRequest["steps"][number]["kind"],
  effects: readonly CardEffectImplementation[],
): { ok: true } | { ok: false; reason: CorpPunishRouteIncompleteReason } {
  if (
    effects.length === 0 ||
    effects.some((effect) => effect.visibility !== "public")
  ) {
    return { ok: false, reason: "source_effects_unsupported" };
  }
  if (requestedKind === "tag") {
    const tagEffects = effects.filter(
      (effect) =>
        effect.kind === "add_tags" &&
        effect.recipient === "runner" &&
        Number.isSafeInteger(effect.amount) &&
        effect.amount > 0,
    );
    const supportedAuxiliaryEffects = effects.every(
      (effect) =>
        effect === tagEffects[0] ||
        (effect.kind === "gain_credits" && effect.per === undefined &&
          effect.recipient === "controller" &&
          Number.isSafeInteger(effect.amount) &&
          effect.amount > 0),
    );
    return tagEffects.length === 1 && supportedAuxiliaryEffects
      ? { ok: true }
      : { ok: false, reason: "source_effects_unsupported" };
  }
  if (requestedKind === "trace_tag" && effects.length > 1) {
    const trace = effects.at(-1);
    if (
      trace?.kind !== "trace" ||
      effects
        .slice(0, -1)
        .some(
          (e) =>
            e.kind !== "gain_credits" || e.per !== undefined ||
            e.recipient !== "controller" ||
            e.condition !== undefined ||
            !Number.isSafeInteger(e.amount) ||
            e.amount <= 0,
        )
    )
      return { ok: false, reason: "source_effects_unsupported" };
    return supportedEffects(requestedKind, [trace]);
  }
  if (effects.length !== 1) {
    return { ok: false, reason: "source_effects_unsupported" };
  }
  const effect = effects[0];
  if (!effect) {
    return { ok: false, reason: "source_effects_unsupported" };
  }
  if (effect.kind === "trace") {
    const success = effect.onSuccess;
    return requestedKind === "trace_tag" &&
      success.length === 1 &&
      ((success[0]?.kind === "add_tags" &&
        success[0].recipient === "runner" &&
        success[0].visibility === "public" &&
        Number.isSafeInteger(success[0].amount) &&
        success[0].amount > 0) ||
        (success[0]?.kind === "add_tags_by_trace_margin_over_runner_link" &&
          success[0].recipient === "runner" &&
          success[0].visibility === "public"))
      ? { ok: true }
      : { ok: false, reason: "response_window_unknown" };
  }
  if (
    effect.kind === "add_tags" &&
    effect.recipient === "runner" &&
    Number.isSafeInteger(effect.amount) &&
    effect.amount > 0
  ) {
    return { ok: false, reason: "source_effects_unsupported" };
  }
  if (
    effect.kind === "damage" &&
    effect.recipient === "runner" &&
    effect.preventable === true &&
    Number.isSafeInteger(effect.amount) &&
    effect.amount > 0
  ) {
    return requestedKind === `${effect.damageType}_damage`
      ? { ok: true }
      : { ok: false, reason: "source_effects_unsupported" };
  }
  if (
    effect.kind === "lose_credits" &&
    effect.recipient === "runner" &&
    effect.mode === "all"
  ) {
    return requestedKind === "other_punish"
      ? { ok: true }
      : { ok: false, reason: "source_effects_unsupported" };
  }
  return { ok: false, reason: "source_effects_unsupported" };
}

function exactCurrentHeadAction(
  state: GameState,
  step: CorpPunishRouteStepQuote,
  currentLegalActionId?: string,
  checkedHardwareAction?: LegalAction,
): LegalAction | undefined {
  const matches = (action: LegalAction) =>
    (currentLegalActionId === undefined ||
      action.actionId === currentLegalActionId) &&
    action.side === "corp" &&
    (step.agendaPointCost !== undefined
      ? action.type === "gain_credit" &&
        action.payload?.v1920AssetAbility === "tagged_meat_damage" &&
        action.payload.damageRecipient === "runner" &&
        action.payload.agendaPointCost === step.agendaPointCost
      : (action.type === "play_operation" &&
          (onPlayCapability(
            CARD_DEFINITIONS_BY_ID[step.sourceCardDefinitionId]!,
            step.sourceCapabilityBindingKind,
            step.sourceCapabilityId,
          ) === undefined ||
            (action.abilityRef?.sourceAbilityId === step.sourceCapabilityId &&
              action.abilityRef.sourceCardInstanceId ===
                step.sourceCardInstanceId &&
              action.payload?.cardImplementationAbilityId ===
                step.sourceCapabilityId))) ||
        (action.type === "activated_card_ability" &&
          action.payload?.cardImplementationAbilityId ===
            step.sourceCapabilityId &&
          action.payload?.cardImplementationCapabilityBindingKind ===
            step.sourceCapabilityBindingKind)) &&
    action.source === step.sourceCardInstanceId &&
    action.payload?.cardId === step.sourceCardInstanceId &&
    action.timingPoint === state.timingPoint &&
    action.expiresAtStateVersion === state.stateVersion &&
    action.targetRequirements.length === 0 &&
    (action.choiceRequirements?.length ?? 0) === 0 &&
    sumActionCost(action, "clicks") === step.clicks &&
    sumActionCost(action, "credits") === step.credits &&
    exactHardwareTrashActionBinding(action, step);
  if (checkedHardwareAction)
    return matches(checkedHardwareAction) ? checkedHardwareAction : undefined;
  return getLegalActions(state, "corp").find(matches);
}

function exactHardwareTrashActionBinding(
  action: LegalAction,
  step: CorpPunishRouteStepQuote,
): boolean {
  const projection = step.hardwareTrashProjection;
  if (!projection) return step.kind !== "hardware_trash";
  return (
    step.kind === "hardware_trash" &&
    action.payload?.hardwareTrashByCounterTrashCount === projection.selectedX &&
    action.payload?.eligibleHardwareCount === projection.eligibleTargetCount &&
    action.payload?.xValue === projection.selectedX &&
    action.payload?.xMinimum === projection.minimumX &&
    action.payload?.xMaximum === projection.legalMaximumX &&
    action.payload?.xUpperBound === projection.legalMaximumX &&
    action.payload?.xCreditsPerUnit === projection.creditsPerX &&
    action.payload?.variableCostKind === "printed_play_cost"
  );
}

/**
 * Proves that the current head is blocked only by a fixed credit shortfall.
 *
 * The hypothetical state changes no rules fact except the Corp credit pool.
 * LegalAction projection remains the authority for every other condition,
 * timing, click, target and choice requirement. The projected action is not
 * exposed as a current LegalAction; it only certifies the funding horizon.
 */
function exactFundingOnlyHeadAvailable(
  state: GameState,
  step: CorpPunishRouteStepQuote,
): boolean {
  if (
    step.credits <= corpGeneralCreditAvailability(state) ||
    step.clicks > state.corp.clicks ||
    step.credits < 1
  ) {
    return false;
  }
  const fundedProbe = {
    ...state,
    corp: {
      ...state.corp,
      credits: poolWithGeneralCredits(state, step.credits),
    },
  };
  return exactCurrentHeadAction(fundedProbe, step) !== undefined;
}

function conditionStatusAfterPriorSteps(
  condition: CardConditionImplementation,
  projectedRunnerTagsMinimum: number,
  projectedRunnerTagsMaximum: number,
  isCurrentHead: boolean,
): "met" | "unmet" | "conditional" | "unknown" {
  if (isCurrentHead) return "met";
  if (condition.kind === "runner_is_tagged") {
    if (projectedRunnerTagsMinimum > 0) return "met";
    return projectedRunnerTagsMaximum > 0 ? "conditional" : "unmet";
  }
  if (condition.kind === "runner_tags_at_least") {
    if (projectedRunnerTagsMinimum >= condition.amount) return "met";
    return projectedRunnerTagsMaximum >= condition.amount
      ? "conditional"
      : "unmet";
  }
  return "unknown";
}

function visibleDamagePreventionEnvelope(
  state: GameState,
  rawDamage: Readonly<DamageByType>,
  steps: readonly CertifiedStep[],
  publicOutcomeStates: readonly GameState[],
): VisibleDamageBound | undefined {
  const counterSources: number[] = [];
  const sacrificeSourceIds = new Set<CardInstanceId>();
  for (const instance of Object.values(state.cardInstances)) {
    if (!instance.faceup) continue;
    if (instance.zone.side !== "runner" || instance.zone.zone !== "rig") {
      if (
        instance.zone.side === "corp" &&
        instance.zone.zone === "serverRoot" &&
        instance.rezzed &&
        cardImplementationForDefinitionId(instance.definitionId)?.corpUtility
          ?.kind === "meat_damage_boost"
      ) {
        return undefined;
      }
      continue;
    }
    for (const source of cardImplementationForDefinitionId(
      instance.definitionId,
    )?.damagePreventionSources ?? []) {
      const matchingDamage = source.damageTypes.reduce(
        (total, damageType) => total + rawDamage[damageType],
        0,
      );
      if (matchingDamage <= 0) continue;
      if (
        source.visibility !== "public" ||
        source.corpMayPayToBypass ||
        source.corpMayCancelUntilEndOfTurn
      ) {
        return undefined;
      }
      if (
        source.cost.kind === "trash_source" &&
        source.amount === "all" &&
        !source.limit
      ) {
        sacrificeSourceIds.add(instance.instanceId);
        continue;
      }
      if (source.cost.kind !== "source_counter") return undefined;
      const availableUses = Math.floor(
        cardCounter(state, instance.instanceId, source.cost.counterType) /
          source.cost.amount,
      );
      const sourceCapacity =
        source.amount === "all"
          ? availableUses > 0
            ? matchingDamage
            : 0
          : source.amount * availableUses;
      const remainingTurnLimit = source.limit
        ? Math.max(
            0,
            source.limit.amount -
              damagePreventionUsedThisTurn(state, instance.instanceId),
          )
        : sourceCapacity;
      counterSources.push(
        Math.min(matchingDamage, sourceCapacity, remainingTurnLimit),
      );
    }
  }
  if (sacrificeSourceIds.size > 0) {
    if (
      counterSources.length > 0 ||
      (state.runnerPermanentMeatDamagePrevention === true &&
        rawDamage.meat > 0) ||
      state.runner.rig.programs.some((id) => {
        const program = state.cardInstances[id];
        return (
          program?.faceup === true &&
          cardImplementationForDefinitionId(
            program.definitionId,
          )?.flatlineReplacementSources?.some(
            (source) => source.kind === "flatline_replacement_installed",
          )
        );
      })
    )
      return undefined;
    return quoteOneShotDamagePrevention(
      publicOutcomeStates,
      steps,
      sacrificeSourceIds,
    );
  }
  if (counterSources.length > 1) return undefined;
  return {
    prevention: {
      knowledge: counterSources.length ? "bounded_public" : "none_visible",
      maximumPreventableDamage: counterSources[0] ?? 0,
      creditCost: { minimum: 0, maximum: 0 },
    },
  };
}

/** Reuse the real tag branches. A sacrificed card only exists in the
 * branches where it was kept. Assign each surviving source to at most one
 * compatible damage packet without touching the Runner's hidden Grip. */
function quoteOneShotDamagePrevention(
  publicOutcomeStates: readonly GameState[],
  steps: readonly CertifiedStep[],
  sourceIds: ReadonlySet<CardInstanceId>,
): VisibleDamageBound | undefined {
  if (
    steps.some(
      ({ quote }) =>
        quote.kind === "hardware_trash" || quote.kind === "other_punish",
    )
  ) {
    return undefined;
  }
  let minimumEffectiveDamage = Infinity;
  let maximumPreventableDamage = 0;
  for (const state of publicOutcomeStates) {
    const hits = steps.flatMap((step) => {
      if (
        step.condition &&
        conditionStatusAfterPriorSteps(
          step.condition,
          state.runner.tags,
          state.runner.tags,
          step.quote.order === 0,
        ) !== "met"
      )
        return [];
      return step.effects.flatMap((effect) =>
        effect.kind === "damage"
          ? [
              {
                amount: effect.amount,
                event: createDamageImminentEvent(state, {
                  damageId: step.quote.stepId,
                  damageType: effect.damageType,
                  amount: effect.amount,
                  source: step.quote.sourceCardInstanceId,
                  randomSource: [
                    "c",
                    step.quote.sourceCardDefinitionId,
                    step.quote.sourceCardInstanceId,
                  ],
                }),
              },
            ]
          : [],
      );
    });
    if (
      hits.length > 6 ||
      hits.some(({ event, amount }) => event.payload.amount !== amount)
    )
      return undefined;
    const installed = runnerInstalledCardIds(state);
    let coveredSets = new Set([0]);
    for (const id of sourceIds) {
      if (!installed.includes(id)) continue;
      // Losing a host could also remove a later public response. That
      // sequence needs its own validated lifecycle projection.
      if (
        installed.some((cardId) => {
          const card = state.cardInstances[cardId];
          return card?.faceup === true && card.hostedOn === id;
        })
      )
        return undefined;
      const definition = definitionFor(state, id);
      const sources =
        cardImplementationForDefinitionId(definition.id)
          ?.damagePreventionSources ?? [];
      const next = new Set(coveredSets);
      for (const [index, { amount, event }] of hits.entries()) {
        const protects = cardImplementationDamagePreventionCandidates(
          state,
          event,
          id,
          definition,
          sources,
        ).some(
          (candidate) =>
            candidate.controller === "runner" &&
            candidate.preventAmount === amount,
        );
        if (!protects) continue;
        const bit = 1 << index;
        for (const covered of coveredSets)
          if ((covered & bit) === 0) next.add(covered | bit);
      }
      coveredSets = next;
    }
    const raw = hits.reduce((sum, { amount }) => sum + amount, 0);
    const prevented = Math.max(
      ...[...coveredSets].map((covered) =>
        hits.reduce(
          (sum, { amount }, index) =>
            sum + ((covered & (1 << index)) !== 0 ? amount : 0),
          0,
        ),
      ),
    );
    minimumEffectiveDamage = Math.min(minimumEffectiveDamage, raw - prevented);
    maximumPreventableDamage = Math.max(maximumPreventableDamage, prevented);
  }
  return {
    minimumEffectiveDamage,
    prevention: {
      knowledge: "bounded_public",
      maximumPreventableDamage,
      creditCost: { minimum: 0, maximum: 0 },
    },
  };
}

function quoteBase(
  state: GameState,
  requestEcho: CorpPunishRouteQuoteRequest,
  requestFingerprint: string,
): Pick<
  CorpPunishRouteQuote,
  | "schemaVersion"
  | "visibility"
  | "matchId"
  | "side"
  | "routeId"
  | "campaignId"
  | "campaignIdOrigin"
  | "stateVersion"
  | "timingPoint"
  | "requestFingerprint"
  | "requestEcho"
> {
  return {
    schemaVersion: CORP_PUNISH_ROUTE_QUOTE_SCHEMA_VERSION,
    visibility: "private_to_actor",
    matchId: state.matchId,
    side: "corp",
    routeId: requestEcho.routeId,
    campaignId: requestEcho.campaignId,
    campaignIdOrigin: "request_binding",
    stateVersion: state.stateVersion,
    timingPoint: state.timingPoint,
    requestFingerprint,
    requestEcho,
  };
}

function incompleteQuote(
  base: ReturnType<typeof quoteBase>,
  reason: CorpPunishRouteIncompleteReason,
): CorpPunishRouteQuote {
  return {
    ...base,
    complete: false,
    incompleteReasons: [reason],
    steps: [],
    totalClicks: 0,
    totalActionCredits: 0,
    tagTrigger: {
      kind: "unknown",
      status: "unknown",
      currentRunnerTags: 0,
      requiredRunnerTags: 0,
    },
    responsePaymentEnvelope: {
      responseKind: "unknown",
      paymentKnowledge: "unknown",
      corpCreditsAvailable: 0,
      runnerCreditsVisible: 0,
      corpResponseCredits: { minimum: 0, maximum: 0 },
      totalCorpCredits: { minimum: 0, maximum: 0 },
      runnerResponseCredits: { minimum: 0, maximum: 0 },
    },
    damageEnvelope: {
      runnerHandCount: 0,
      rawDamage: { meat: 0, net: 0, core: 0, total: 0 },
      effectiveDamage: { minimum: 0, maximum: 0 },
      visiblePrevention: {
        knowledge: "unknown",
        maximumPreventableDamage: 0,
        creditCost: { minimum: 0, maximum: 0 },
      },
      visiblePiercing: {
        knowledge: "unknown",
        maximumBypassedDamage: 0,
        creditCost: { minimum: 0, maximum: 0 },
      },
    },
    guarantee: "unknown",
    responseKnowledge: "unknown",
  };
}

function isCorpPunishRouteQuoteRequest(request: unknown): boolean {
  if (!request || typeof request !== "object") return false;
  const record = request as Partial<CorpPunishRouteQuoteRequest>;
  if (
    record.schemaVersion !== CORP_PUNISH_ROUTE_QUOTE_SCHEMA_VERSION ||
    !nonblank(record.matchId) ||
    (record.side !== "corp" && record.side !== "runner") ||
    !nonNegativeSafeInteger(record.stateVersion) ||
    !nonblank(record.timingPoint) ||
    !nonblank(record.campaignId) ||
    !nonblank(record.routeId) ||
    !Array.isArray(record.steps) ||
    record.steps.length < 1 ||
    record.steps.length > 6
  ) {
    return false;
  }
  const steps = record.steps;
  return (
    new Set(steps.map((step) => step.stepId)).size === steps.length &&
    new Set(
      steps.map(
        (step) =>
          `${step.sourceCardInstanceId}\u0000${step.sourceCapabilityId}`,
      ),
    ).size === steps.length &&
    new Set(steps.map((step) => step.sourceCardInstanceId)).size ===
      steps.length &&
    steps.every(
      (step, index) =>
        step !== null &&
        typeof step === "object" &&
        nonblank(step.stepId) &&
        step.order === index &&
        validStepKind(step.kind) &&
        nonblank(step.sourceCardInstanceId) &&
        isCanonicalCapabilityId(step.sourceCapabilityId) &&
        (step.currentLegalActionId === undefined ||
          (index === 0 && nonblank(step.currentLegalActionId))),
    )
  );
}

function validStepKind(
  value: CorpPunishRouteQuoteRequest["steps"][number]["kind"],
): boolean {
  return (
    value === "tag" ||
    value === "trace_tag" ||
    value === "meat_damage" ||
    value === "net_damage" ||
    value === "core_damage" ||
    value === "hardware_trash" ||
    value === "other_punish"
  );
}

function cloneRequest(
  request: CorpPunishRouteQuoteRequest,
): CorpPunishRouteQuoteRequest {
  return {
    schemaVersion: CORP_PUNISH_ROUTE_QUOTE_SCHEMA_VERSION,
    matchId: request.matchId,
    side: "corp",
    stateVersion: request.stateVersion,
    timingPoint: request.timingPoint,
    campaignId: request.campaignId,
    routeId: request.routeId,
    steps: request.steps.map((step) => ({ ...step })),
  };
}

function sumActionCost(action: LegalAction, key: "clicks" | "credits"): number {
  return action.costs.reduce((sum, cost) => sum + (cost[key] ?? 0), 0);
}

function nonblank(value: unknown): value is string {
  return typeof value === "string" && value.trim().length > 0;
}

function nonNegativeSafeInteger(value: unknown): value is number {
  return Number.isSafeInteger(value) && Number(value) >= 0;
}

function encodeParts(parts: readonly string[]): string {
  return `${parts.length};${parts
    .map((part) => `${part.length}:${part}`)
    .join("")}`;
}

function quoteFail(
  code: EngineError["code"],
  message: string,
): CorpPunishRouteQuoteResult {
  return { ok: false, error: { code, message } };
}
