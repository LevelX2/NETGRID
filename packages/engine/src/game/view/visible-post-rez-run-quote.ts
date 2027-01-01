import { conditionalIcebreakerStrengthSourceIds } from "../../ability-engine/icebreaker-strength-modifiers";
import { corpOperationOrigin } from "../../mechanics/corp-operation-origin";
import {
  loadCounterReserveOnRez,
  requiresPaidCounterReserveRezReceipt,
} from "../../mechanics/ice-counter-reserve";
import { CARD_DEFINITIONS_BY_ID } from "../../card-definitions";
import {
  type CardInstanceId,
  type GameState,
  type LegalAction,
  type VisibleCard,
  type VisibleCorpIcePostRezRunQuote,
  type VisibleCorpRezCostQuote,
  type VisibleEffectiveIceRunQuote,
  type VisibleCorpIcePostInstallFortIce,
  type VisibleCorpIcePostInstallFortRunQuote,
  type VisibleCorpIcePostInstallSourceRezBranchesQuote,
  type VisibleCorpIceSourceRezChoice,
  type ServerId,
} from "@netgrid/shared";
import {
  CARD_IMPLEMENTATIONS,
  cardImplementationForDefinitionId,
} from "../../card-implementations/registry";
import { visibleCorpCard } from "./card-view";
import { visibleEffectiveIceRunQuote } from "./visible-run-quote";
import { visibleCurrentIceBreakExchange } from "./visible-runner-break-exchange";
import { projectFixedCorpIcePostRezState } from "./fixed-ice-post-rez-state";
import { executeCardImplementationEffects } from "../../ability-engine/effect-interpreter";
import type { GainCreditsEffectImplementation } from "../../ability-engine/definition-types";
import { applyCreditGain } from "../economy/credit-gain";
import { addSourceCountersForEffect } from "../../ability-engine/card-implementation-effect-adapters";
import { addCardCounter, cardCounter } from "../state/turn-flags-counters";
import { projectInstalledCorpIceRezCost } from "../payment";
import { corpIceRezPaymentSources } from "../payment/corp-ice-rez-payment";
import { spendCorpInstallRezCredits } from "../payment/corp-install-rez-payment";
import { nextCanonicalRemoteServerId } from "../state/remote-server-id";
import {
  insertCorpIceAtPosition,
  normalHqIceInstallIndex,
} from "../install/corp-ice-placement";
import { certifyPostInstallRezComposition } from "./post-install-rez-composition";
import { hasUnprovenInstalledRunnerVisibility } from "./post-install-rez-background";
import { iceRezDerezDiscountForAction } from "../payment/corp-ice-rez-derez-discount";
import { cloneGameStateForAction } from "../apply-action-state";
import { payMaintenanceEntryCost } from "../../mechanics/maintenance-state";
import { derezInstalledCorpIce } from "../../mechanics/corp-ice-derez";
import { agendaPoints } from "../win-conditions";
import { spendCorpAgendaPoints } from "../state/corp-agenda-point-cost";
import type { CorpIceInstallChoiceQuote } from "@netgrid/shared";

export type CorpIceInstallChoicePlacement = Omit<
  CorpIceInstallChoiceQuote,
  "projection"
>;

const installVirusKinds = new Set<string>(
  CARD_IMPLEMENTATIONS.flatMap(({ virusCounter }) =>
    virusCounter?.onCorpInstall ? [virusCounter.counterKind] : [],
  ),
);

const gainOnRezFields = {
  kind: true,
  recipient: true,
  amount: true,
  condition: true,
  per: true,
  visibility: true,
} satisfies Record<keyof GainCreditsEffectImplementation, true>;

/**
 * Quotes the run-facing state of one ICE without mutating GameState. Fixed
 * rez, an exactly bound x-strength LegalAction and the actual branch of a
 * free-rez operation can be projected. Other choice-dependent rez states
 * remain incomplete. Later layers on the attacked fort require an explicit
 * continuation binding; other forts retain their conditional board quotes.
 */
export function visibleCorpIcePostRezRunQuote(
  state: GameState,
  iceId: CardInstanceId,
  visibleIce: VisibleCard,
  action?: LegalAction,
): VisibleCorpIcePostRezRunQuote | undefined {
  return projectCorpIcePostRezRunQuote(state, iceId, visibleIce, action);
}

/** Only public, funded alternatives. No legal actions or Corp choices are exposed. */
export function visibleRunnerSubtypeRezQuotes(
  state: GameState,
  iceId: CardInstanceId,
  visibleIce: VisibleCard,
  cost: VisibleCorpRezCostQuote | undefined,
): VisibleCard["runnerSubtypeRezQuotes"] {
  if (
    state.run ||
    !visibleIce.known ||
    visibleIce.rezzed !== false ||
    !cost?.complete ||
    cost.context !== "installed" ||
    cost.costKind !== "variable" ||
    cost.variableParameter.kind !== "alternate_subtype" ||
    cost.mandatoryAdditionalCosts.agendaPoints !== 0 ||
    cost.cardId !== iceId ||
    cost.expiresAtStateVersion !== state.stateVersion
  )
    return undefined;
  const branch = (creditCost: number, selectedSubtypes: string[]) =>
    creditCost <= state.corp.credits
      ? projectCorpIcePostRezRunQuote(
          state,
          iceId,
          visibleIce,
          undefined,
          "installed_subtype",
          undefined,
          {
            creditCost,
            choice: { kind: "alternate_subtype", selectedSubtypes },
          },
        )
      : undefined;
  const v = cost.variableParameter;
  const base = branch(v.baseSubtypesFinalCredits, v.baseSubtypes);
  const alternate = branch(
    v.alternateSubtypesFinalCredits,
    v.alternateSubtypes,
  );
  return { ...(base ? { base } : {}), ...(alternate ? { alternate } : {}) };
}

/** Side-safe facts for exactly the cheapest paid stopping branch. The
 * credit top-up is a conditional projection, never a playable action. */
export function visibleInstalledFirstPaidStopRunQuote(
  state: GameState,
  iceId: CardInstanceId,
  visibleIce: VisibleCard,
  cost: VisibleCorpRezCostQuote | undefined,
): VisibleEffectiveIceRunQuote | undefined {
  if (
    !cost?.complete ||
    cost.context !== "installed" ||
    cost.costKind !== "variable" ||
    cost.variableParameter.kind !== "paid_end_the_run_subroutines" ||
    cost.mandatoryAdditionalCosts.agendaPoints !== 0 ||
    cost.cardId !== iceId ||
    cost.expiresAtStateVersion !== state.stateVersion ||
    state.run?.attackedServerId === cost.targetServerId ||
    !conditionalIcebreakerStrengthSourceIds(state).length
  )
    return undefined;
  const { firstEndTheRunFinalCredits, firstEndTheRunSubroutineCount } =
    cost.variableParameter;
  const funded = {
    ...state,
    corp: {
      ...state.corp,
      credits: Math.max(state.corp.credits, firstEndTheRunFinalCredits),
    },
  };
  const branch = projectCorpIcePostRezRunState(
    funded,
    iceId,
    visibleIce,
    undefined,
    "installed_first_paid_stop",
    undefined,
    {
      creditCost: firstEndTheRunFinalCredits,
      choice: {
        kind: "paid_end_the_run_subroutines",
        subroutineCount: firstEndTheRunSubroutineCount,
      },
    },
  );
  return branch?.complete && branch.quote.targetServerId === cost.targetServerId
    ? branch.quote.effectiveRunQuote
    : undefined;
}

/** The caller owns an isolated board after all preceding payments.
 * An unresolved payment choice or income cannot certify a fixed cash balance. */
export function projectFixedDefenseIceRez(
  projected: GameState,
  iceId: CardInstanceId,
) {
  const rez = projectInstalledCorpIceRezCost(projected, iceId);
  if (!rez?.complete || rez.costKind !== "fixed")
    return {
      complete: false,
      reason: "target_rez_projection_required",
    } as const;
  const credits = rez.finalCredits;
  const points = rez.mandatoryAdditionalCosts.agendaPoints;
  if (credits > 0 && corpIceRezPaymentSources(projected, credits).length)
    return { complete: false, reason: "target_rez_payment_required" } as const;
  if (
    projected.corp.credits < credits ||
    agendaPoints(projected, "corp") < points
  )
    return { complete: false, reason: "defense_sequence_not_funded" } as const;
  spendCorpInstallRezCredits(projected, credits);
  if (points > 0) spendCorpAgendaPoints(projected, points);
  const post = projectCorpIcePostRezRunState(
    projected,
    iceId,
    visibleCorpCard(projected, iceId, "corp", "ice"),
  );
  if (!post?.complete || post.quote.creditGainOnRez)
    return {
      complete: false,
      reason: "target_rez_projection_required",
    } as const;
  return { complete: true, state: post.state, credits, points } as const;
}

export function projectCorpIcePostRezRunQuote(
  ...args: Parameters<typeof projectCorpIcePostRezRunState>
): VisibleCorpIcePostRezRunQuote | undefined {
  return projectCorpIcePostRezRunState(...args)?.quote;
}

type CorpIcePostRezProjection =
  | {
      complete: false;
      quote: Extract<VisibleCorpIcePostRezRunQuote, { complete: false }>;
    }
  | {
      complete: true;
      quote: Extract<VisibleCorpIcePostRezRunQuote, { complete: true }>;
      state: GameState;
    };

export function projectCorpIcePostRezRunState(
  state: GameState,
  iceId: CardInstanceId,
  visibleIce: VisibleCard,
  action?: LegalAction,
  projectionContext:
    | "installed"
    | "post_install_minimum"
    | "post_install_source_branch"
    | "installed_subtype"
    | "installed_first_paid_stop" = "installed",
  freeRez?: {
    counterType: "term" | "kludge";
    counterAmount: number;
    creditCost: number;
  },
  sourceBranch?: {
    creditCost: number;
    choice: VisibleCorpIceSourceRezChoice | null;
  },
  paidOperationCreditCost?: number,
): CorpIcePostRezProjection | undefined {
  const source = state.cardInstances[iceId];
  const definitionId = visibleIce.definitionId;
  const server = state.corp.servers.find((candidate) =>
    candidate.ice.includes(iceId),
  );
  if (
    !server ||
    !source ||
    source.rezzed ||
    visibleIce.known !== true ||
    visibleIce.type !== "ice" ||
    !definitionId ||
    source.definitionId !== definitionId ||
    CARD_DEFINITIONS_BY_ID[definitionId]?.type !== "ice"
  ) {
    return undefined;
  }
  const binding = {
    context: "installed_post_rez" as const,
    cardId: iceId,
    iceDefinitionId: definitionId,
    targetServerId: server.id,
    projectedServerId: server.id,
    expiresAtStateVersion: state.stateVersion,
  };
  const bypassContinuation = fixedInnerBypassContinuation(
    state,
    iceId,
    server.id,
  );
  const unrezzedOuterContinuation = bypassContinuation
    ? undefined
    : fixedInnerUnrezzedOuterContinuation(state, iceId, server.id);
  if (
    state.run &&
    state.run.attackedServerId === server.id &&
    !isCurrentApproachedIce(state, iceId, server.id) &&
    !bypassContinuation &&
    !unrezzedOuterContinuation
  ) {
    return {
      complete: false,
      quote: { ...binding, complete: false, reason: "active_run_context" },
    };
  }
  const implementation = cardImplementationForDefinitionId(definitionId);
  const variable = implementation?.variableRez;
  const value = action?.payload?.variableRezValue;
  const branchChoice = sourceBranch?.choice;
  const exactSourceBranch =
    (projectionContext === "post_install_source_branch" ||
      projectionContext === "installed_subtype" ||
      projectionContext === "installed_first_paid_stop") &&
    action === undefined &&
    freeRez === undefined &&
    sourceBranch !== undefined &&
    (variable ? branchChoice !== null : branchChoice === null) &&
    Number.isSafeInteger(sourceBranch.creditCost) &&
    sourceBranch.creditCost >= 0 &&
    sourceBranch.creditCost <= state.corp.credits;
  const exactVariableAction =
    variable?.kind === "x_strength" &&
    (action?.type === "rez_ice" ||
      (action?.type === "play_operation" &&
        paidOperationCreditCost !== undefined &&
        action.payload?.operationRezEffect === true)) &&
    action.side === "corp" &&
    (action.type === "rez_ice"
      ? action.source === iceId
      : action.payload?.targetCardId === iceId) &&
    action.expiresAtStateVersion === state.stateVersion &&
    (action.type === "rez_ice"
      ? action.payload?.cardId === iceId
      : action.payload?.targetCardId === iceId) &&
    action.payload?.variableRezKind === "x_strength" &&
    typeof value === "number" &&
    Number.isSafeInteger(value) &&
    value >= variable.minValue &&
    value <= variable.maxValue &&
    action.payload?.effectiveStrengthAfterRez === value &&
    action.payload?.variableRezAdditionalCost ===
      value * variable.additionalCostPerValue;
  const exactCounterAction =
    variable?.kind === "x_counters" &&
    action?.type === "rez_ice" &&
    action.side === "corp" &&
    action.source === iceId &&
    action.expiresAtStateVersion === state.stateVersion &&
    action.payload?.cardId === iceId &&
    action.payload.variableRezKind === variable.kind &&
    typeof value === "number" &&
    Number.isSafeInteger(value) &&
    value >= variable.minValue &&
    action.payload.rezCounterType === variable.counterType &&
    action.payload.rezCountersAdded === value &&
    action.payload.variableRezAdditionalCost ===
      value * variable.additionalCostPerValue;
  // Installation cost quotes bind alternate-subtype ICE to its explicit
  // no-surcharge base branch. This internal projection never chooses an
  // installed ICE's current rez action or promotes a paid alternate subtype.
  const exactPostInstallBaseSubtype =
    (projectionContext === "post_install_minimum" ||
      (exactSourceBranch &&
        branchChoice?.kind === "alternate_subtype" &&
        variable?.kind === "alternate_subtype" &&
        [variable.baseSubtypes, variable.alternateSubtypes].some(
          (subtypes) =>
            [...subtypes].sort().join(",") ===
            [...branchChoice.selectedSubtypes].sort().join(","),
        ))) &&
    action === undefined &&
    variable?.kind === "alternate_subtype" &&
    variable.baseSubtypes.length > 0;
  // The installation quote already binds the minimum X price. Project that
  // exact strength branch only for non-trace ICE; a future trace/bid exchange
  // needs its own complete projection. Current rez choices remain action-bound.
  const exactPostInstallMinimumStrength =
    (projectionContext === "post_install_minimum" ||
      (exactSourceBranch &&
        branchChoice?.kind === "x_strength" &&
        variable?.kind === "x_strength" &&
        branchChoice.value === variable.minValue)) &&
    action === undefined &&
    variable?.kind === "x_strength" &&
    (variable.traceLimitFromValue !== true || exactSourceBranch);
  const exactPostInstallMinimumCounters =
    (projectionContext === "post_install_minimum" ||
      (exactSourceBranch &&
        branchChoice?.kind === "x_counters" &&
        variable?.kind === "x_counters" &&
        branchChoice.value === variable.minValue)) &&
    action === undefined &&
    variable?.kind === "x_counters";
  // The cost quote also identifies the first paid stopping branch. Bind the
  // projected routines to that same branch, rather than the zero-routine
  // minimum or an arbitrary larger future payment.
  const exactPostInstallFirstPaidStop =
    (projectionContext === "post_install_minimum" ||
      (exactSourceBranch &&
        branchChoice?.kind === "paid_end_the_run_subroutines" &&
        variable?.kind === "paid_end_the_run_subroutines" &&
        branchChoice.subroutineCount ===
          Math.max(1, variable.minSubroutines))) &&
    action === undefined &&
    variable?.kind === "paid_end_the_run_subroutines";
  if (
    (variable &&
      !exactVariableAction &&
      !exactCounterAction &&
      !exactPostInstallBaseSubtype &&
      !exactPostInstallMinimumStrength &&
      !exactPostInstallMinimumCounters &&
      !exactPostInstallFirstPaidStop &&
      !freeRez) ||
    source.variableIceState
  ) {
    return {
      complete: false,
      quote: {
        ...binding,
        complete: false,
        reason: "variable_rez_choice_required",
      },
    };
  }
  const rezEffects = implementation?.lifecycle?.on_rez ?? [];
  // Deterministic public credit gains and source counters use the native interpreter.
  // Other lifecycle effects and open choices keep their explicit boundary.
  if (
    rezEffects.length > 0 &&
    (source.controller !== "corp" ||
      state.pendingChoice !== undefined ||
      state.pendingCorpCreditGainReplacement !== undefined ||
      rezEffects.some((effect) =>
        effect.kind === "add_counters_to_source"
          ? effect.visibility !== "public" ||
            !["ablative", "trauma", "boon", "puzzle", "acid", "leech"].includes(
              effect.counterType,
            ) ||
            !Number.isSafeInteger(effect.amount) ||
            effect.amount <= 0 ||
            Object.keys(effect).some(
              (field) =>
                !["kind", "counterType", "amount", "visibility"].includes(
                  field,
                ),
            )
          : effect.kind !== "gain_credits" ||
            effect.visibility !== "public" ||
            (effect.recipient !== "corp" &&
              effect.recipient !== "controller") ||
            effect.condition !== undefined ||
            effect.per !== undefined ||
            !Number.isSafeInteger(effect.amount) ||
            effect.amount < 0 ||
            Object.keys(effect).some(
              (field) => !Object.hasOwn(gainOnRezFields, field),
            ),
      ))
  ) {
    return {
      complete: false,
      quote: {
        ...binding,
        complete: false,
        reason: "on_rez_lifecycle_projection_required",
      },
    };
  }
  const discount = action && iceRezDerezDiscountForAction(state, action);
  const costState = discount ? cloneGameStateForAction(state) : state;
  if (discount) {
    payMaintenanceEntryCost(costState, discount.sourceCardInstanceId);
    derezInstalledCorpIce(costState, discount.donorIceInstanceId);
  }
  const continuationState = bypassContinuation
    ? projectFixedCorpIcePostRezState(costState, bypassContinuation.outerIceId)
    : costState;
  const projectedState =
    continuationState &&
    projectFixedCorpIcePostRezState(continuationState, iceId);
  const projectedStartingCredits =
    state.corp.credits -
    (freeRez?.creditCost ??
      sourceBranch?.creditCost ??
      paidOperationCreditCost ??
      0);
  if (projectedState && (sourceBranch || paidOperationCreditCost !== undefined))
    projectedState.corp = { ...state.corp, credits: projectedStartingCredits };
  if (projectedState && freeRez) {
    projectedState.corp = { ...state.corp, credits: projectedStartingCredits };
    addCardCounter(
      projectedState,
      iceId,
      freeRez.counterType,
      freeRez.counterAmount,
    );
  }
  if (projectedState && rezEffects.length > 0) {
    // Counter mutation replaces the cloned source; credits use cloned economy state.
    // Keep the event log, RNG and unrelated card objects read-only and shared.
    projectedState.corp = { ...state.corp, credits: projectedStartingCredits };
    if (state.actionEconomy)
      projectedState.actionEconomy = structuredClone(state.actionEconomy);
    const originalTimingPoint = projectedState.timingPoint;
    // A future ICE encounter cannot inherit mandatory-draw replacement relief.
    projectedState.timingPoint = "run.approach_ice";
    executeCardImplementationEffects(
      projectedState,
      {
        sourceCardId: iceId,
        sourceDefinitionId: definitionId,
        sourceTitle: CARD_DEFINITIONS_BY_ID[definitionId]!.title,
        controller: source.controller,
        reason: "card_lifecycle",
        isEffectSuspended: () =>
          Boolean(projectedState.pendingCorpCreditGainReplacement),
        addCountersToSource: (sourceCardId, counterType, amount) => {
          if (sourceCardId !== iceId)
            throw Error("post_rez_counter_source_mismatch");
          return addSourceCountersForEffect(
            { addCardCounter, cardCounter },
            projectedState,
            sourceCardId,
            counterType,
            amount,
          );
        },
        gainCredits: (side, amount, gainOrdinal) =>
          applyCreditGain(projectedState, {
            side,
            baseAmount: amount,
            source: {
              kind: "card_effect",
              sourceDefinitionId: definitionId,
              sourceCardId: iceId,
              gainOrdinal,
              reason: "card_lifecycle",
            },
          }),
      },
      rezEffects,
    );
    projectedState.timingPoint = originalTimingPoint;
    if (projectedState.pendingCorpCreditGainReplacement) {
      return {
        complete: false,
        quote: {
          ...binding,
          complete: false,
          reason: "on_rez_lifecycle_projection_required",
        },
      };
    }
  }
  if (
    projectedState &&
    (exactVariableAction || exactPostInstallMinimumStrength) &&
    variable?.kind === "x_strength"
  ) {
    const projectedValue = exactPostInstallMinimumStrength
      ? variable.minValue
      : value!;
    if (typeof projectedValue !== "number") {
      return {
        complete: false,
        quote: {
          ...binding,
          complete: false,
          reason: "variable_rez_choice_required",
        },
      };
    }
    projectedState.cardInstances[iceId]!.variableIceState = {
      family: "x_strength",
      value: projectedValue,
      strength: projectedValue,
      cap: variable.maxValue,
      additionalCostPaid: projectedValue * variable.additionalCostPerValue,
      ...(variable.traceLimitFromValue ? { traceLimit: projectedValue } : {}),
    };
  }
  if (
    projectedState &&
    (exactCounterAction || exactPostInstallMinimumCounters) &&
    variable?.kind === "x_counters"
  ) {
    const count = exactCounterAction ? value! : variable.minValue;
    projectedState.cardInstances[iceId]!.variableIceState = {
      family: "x_counters",
      value: count,
      additionalCostPaid: count * variable.additionalCostPerValue,
    };
    loadCounterReserveOnRez(
      projectedState,
      iceId,
      CARD_DEFINITIONS_BY_ID[definitionId]!,
      variable.counterType,
      count,
    );
  }
  if (
    projectedState &&
    exactPostInstallFirstPaidStop &&
    variable?.kind === "paid_end_the_run_subroutines"
  ) {
    const count = Math.max(1, variable.minSubroutines);
    projectedState.cardInstances[iceId]!.variableIceState = {
      family: "paid_end_the_run_subroutines",
      value: count,
      subroutineCount: count,
      additionalCostPaid: count * variable.additionalCostPerSubroutine,
    };
  }
  if (
    projectedState &&
    exactPostInstallBaseSubtype &&
    variable?.kind === "alternate_subtype"
  ) {
    const selectedSubtypes =
      branchChoice?.kind === "alternate_subtype"
        ? [...branchChoice.selectedSubtypes]
        : [...variable.baseSubtypes];
    const alternate =
      [...selectedSubtypes].sort().join(",") !==
      [...variable.baseSubtypes].sort().join(",");
    projectedState.cardInstances[iceId]!.variableIceState = {
      family: "alternate_subtype",
      value: alternate ? 1 : 0,
      additionalCostPaid: alternate ? variable.additionalCost : 0,
      selectedSubtypes,
    };
  }
  const projectedVisibleIce = projectedState
    ? visibleCorpCard(projectedState, iceId, "corp", "ice")
    : undefined;
  const effectiveRunQuote = projectedVisibleIce
    ? visibleEffectiveIceRunQuote(projectedState!, iceId, projectedVisibleIce)
    : undefined;
  if (!effectiveRunQuote || !projectedState) {
    return {
      complete: false,
      quote: {
        ...binding,
        complete: false,
        reason: "effective_run_projection_unavailable",
      },
    };
  }
  const effect = effectiveRunQuote.conditionalEncounterEffects?.[0];
  const paidEncounterDefense =
    isCurrentApproachedIce(state, iceId, server.id) &&
    projectedVisibleIce &&
    effectiveRunQuote.subroutines.length === 0 &&
    effectiveRunQuote.conditionalEncounterEffects?.length === 1 &&
    effect?.kind === "corp_paid_add_end_the_run_subroutine"
      ? {
          creditCost: effect.creditCost,
          exchange: visibleCurrentIceBreakExchange(
            state,
            iceId,
            projectedVisibleIce,
            effectiveRunQuote,
            1,
          ),
        }
      : undefined;
  return {
    complete: true,
    state: projectedState,
    quote: {
      ...binding,
      complete: true,
      effectiveRunQuote,
      ...(bypassContinuation ? { bypassContinuation } : {}),
      ...(unrezzedOuterContinuation ? { unrezzedOuterContinuation } : {}),
      ...(projectedState && rezEffects.some((e) => e.kind === "gain_credits")
        ? {
            creditGainOnRez: {
              creditsBefore: projectedStartingCredits,
              creditGain:
                projectedState.corp.credits - projectedStartingCredits,
              creditsAfter: projectedState.corp.credits,
            },
          }
        : {}),
      ...(paidEncounterDefense ? { paidEncounterDefense } : {}),
    },
  };
}

/** An explicit marginal future layer, not a simultaneous multi-rez promise. */
function fixedInnerUnrezzedOuterContinuation(
  state: GameState,
  iceId: CardInstanceId,
  serverId: ServerId,
) {
  const run = state.run;
  const server = state.corp.servers.find((s) => s.id === serverId);
  if (
    !run ||
    !server ||
    !run.approachedIceId ||
    state.pendingChoice ||
    run.bypassFirstIceRemaining ||
    state.timingPoint !== "run.approach_ice" ||
    run.phase !== "approach_ice" ||
    run.attackedServerId !== serverId ||
    run.position.kind !== "ice" ||
    run.position.serverId !== serverId ||
    server.ice[run.position.iceIndex] !== run.approachedIceId
  )
    return;
  const index = server.ice.indexOf(iceId);
  if (index < 0 || index >= run.position.iceIndex) return;
  const skippedIceIds = server.ice.slice(index + 1, run.position.iceIndex + 1);
  if (skippedIceIds.some((id) => state.cardInstances[id]?.rezzed)) return;
  const definitionId = state.cardInstances[iceId]?.definitionId;
  const implementation =
    definitionId && cardImplementationForDefinitionId(definitionId);
  if (
    implementation &&
    (implementation.variableRez ||
      implementation.modifiers?.length ||
      implementation.lifecycle?.on_rez?.length)
  )
    return;
  const cost = projectInstalledCorpIceRezCost(state, iceId);
  if (
    !cost?.complete ||
    cost.costKind !== "fixed" ||
    cost.mandatoryAdditionalCosts.agendaPoints !== 0
  )
    return;
  return {
    runId: run.runId,
    skippedIceIds,
    assumption: "outer_ice_remain_unrezzed" as const,
  };
}

/** Bounded future fact: one fixed inner layer behind a fixed outer
 * bypass soak. No lifecycle, alternate rez branch or passive outer modifier
 * may change that continuation. Its fixed future price is explicit; longer
 * paths need a separate continuation/budget quote. */
function fixedInnerBypassContinuation(
  state: GameState,
  iceId: CardInstanceId,
  serverId: ServerId,
) {
  const run = state.run;
  const server = state.corp.servers.find((s) => s.id === serverId);
  if (
    !run?.bypassFirstIceRemaining ||
    run.phase !== "approach_ice" ||
    run.attackedServerId !== serverId ||
    run.position.kind !== "ice" ||
    run.position.iceIndex !== 1 ||
    server?.ice[0] !== iceId
  )
    return undefined;
  const outerIceId = server.ice[1]!;
  if (state.cardInstances[outerIceId]?.rezzed) return undefined;
  for (const id of [outerIceId, iceId]) {
    const definitionId = state.cardInstances[id]?.definitionId;
    if (!definitionId) return undefined;
    const implementation = cardImplementationForDefinitionId(definitionId);
    if (
      implementation?.variableRez ||
      (implementation?.lifecycle?.on_rez?.length ?? 0) > 0 ||
      (implementation?.modifiers?.length ?? 0) > 0
    )
      return undefined;
  }
  const cost = projectInstalledCorpIceRezCost(state, iceId);
  if (
    cost?.complete !== true ||
    cost.costKind !== "fixed" ||
    cost.mandatoryAdditionalCosts.agendaPoints !== 0
  )
    return undefined;
  return { runId: run.runId, outerIceId, rezCredits: cost.finalCredits };
}

/** Free-rez operations preserve the target's actual variable state instead of
 * purchasing a normal rez branch. Bind their counters and paid operation cost
 * before projecting the same public encounter/lifecycle facts as the engine. */
export function operationFreeRezRunQuotePayload(
  state: GameState,
  action: LegalAction,
): Record<string, string> | undefined {
  const source = state.cardInstances[action.source as CardInstanceId];
  const targetId = action.payload?.targetCardId;
  if (
    action.type !== "play_operation" ||
    action.side !== "corp" ||
    action.expiresAtStateVersion !== state.stateVersion ||
    action.timingPoint !== state.timingPoint ||
    !source ||
    !corpOperationOrigin(state, source.instanceId) ||
    typeof targetId !== "string"
  )
    return undefined;
  const effects = cardImplementationForDefinitionId(source.definitionId)
    ?.abilities?.flatMap((ability) => ability.effects ?? [])
    .filter((effect) => effect.kind === "free_rez_installed_ice_with_counters");
  if (effects?.length !== 1) return undefined;
  const effect = effects[0]!;
  if (effect.kind !== "free_rez_installed_ice_with_counters") return undefined;
  const target = state.cardInstances[targetId as CardInstanceId];
  const counterAmount =
    effect.counterType === "kludge"
      ? action.payload?.xValue
      : action.payload?.targetRezCost;
  const creditCost = action.costs.reduce(
    (sum, cost) => sum + (cost.credits ?? 0),
    0,
  );
  if (
    !target ||
    target.rezzed ||
    target.definitionId !== action.payload?.targetDefinitionId ||
    requiresPaidCounterReserveRezReceipt(target.definitionId) ||
    !Number.isSafeInteger(counterAmount) ||
    typeof counterAmount !== "number" ||
    counterAmount < 0 ||
    !Number.isSafeInteger(creditCost) ||
    creditCost < 0 ||
    creditCost > state.corp.credits
  )
    return undefined;
  const visible = visibleCorpCard(
    state,
    targetId as CardInstanceId,
    "corp",
    "ice",
  );
  const postRez =
    visible &&
    projectCorpIcePostRezRunQuote(
      state,
      targetId as CardInstanceId,
      visible,
      undefined,
      "installed",
      {
        counterType: effect.counterType,
        counterAmount,
        creditCost,
      },
    );
  return postRez
    ? {
        operationFreeRezRunQuoteJson: JSON.stringify({
          operationActionId: action.actionId,
          sourceCardId: source.instanceId,
          sourceDefinitionId: source.definitionId,
          stateVersion: state.stateVersion,
          counterType: effect.counterType,
          counterAmount,
          creditCost,
          postRez,
        }),
      }
    : undefined;
}

export function visibleCorpIcePostInstallRunQuote(
  state: GameState,
  iceId: CardInstanceId,
  targetServerId: ServerId,
  projectedServerId: Exclude<ServerId, "new_remote">,
  iceInstallIndex?: number,
): VisibleCorpIcePostRezRunQuote | undefined {
  if (hasUnprovenInstalledRunnerVisibility(state)) return undefined;
  const projected = projectCorpIcePostInstallState(
    state,
    iceId,
    targetServerId,
    projectedServerId,
    iceInstallIndex,
  );
  if (!projected) return undefined;
  return projectCorpIcePostRezRunQuote(
    projected,
    iceId,
    visibleCorpCard(projected, iceId, "corp", "ice"),
    undefined,
    "post_install_minimum",
  );
}

/** A bounded, explicitly funded hypothetical: only the source is rezzed,
 * at its fixed price / minimum X / first ETR / exact canonical subtype price. */
export function visibleCorpIcePostInstallSourceRezBranchesQuote(
  state: GameState,
  action: LegalAction,
  choicePlacement?: CorpIceInstallChoicePlacement,
): VisibleCorpIcePostInstallSourceRezBranchesQuote | undefined {
  return projectIcePlacementRunQuotes(state, action, choicePlacement)?.branches;
}

type InstallContext = NonNullable<
  ReturnType<typeof postInstallFortProjectionContext>
>;

/** One bound placement owns both proofs. Never accept a caller-supplied fort
 * or reuse its board for another target, payment, index or choice. */
export function projectIcePlacementRunQuotes(
  state: GameState,
  action: LegalAction,
  choicePlacement?: CorpIceInstallChoicePlacement,
) {
  const context = postInstallFortProjectionContext(
    state,
    action,
    choicePlacement,
  );
  if (!context) return undefined;
  const fort = projectInstalledFort(state, context);
  return { fort, branches: projectSourceBranches(context, fort) };
}

function projectSourceBranches(
  context: InstallContext,
  fort: VisibleCorpIcePostInstallFortRunQuote,
): VisibleCorpIcePostInstallSourceRezBranchesQuote {
  const fortBinding = context.binding;
  const binding = {
    ...fortBinding,
    context: "post_install_source_rez_branches" as const,
  };
  const incomplete = (
    reason: Extract<
      VisibleCorpIcePostInstallSourceRezBranchesQuote,
      { complete: false }
    >["reason"],
    unavailableIceId: CardInstanceId | null,
  ): VisibleCorpIcePostInstallSourceRezBranchesQuote => ({
    ...binding,
    complete: false,
    reason,
    unavailableIceId,
  });
  // The fort checks concealed background sources before any run mechanics.
  if (
    !fort.complete &&
    (fort.reason !== "variable_rez_choice_required" ||
      fort.unavailableIceId !== fort.cardId)
  )
    return incomplete(fort.reason, fort.unavailableIceId);
  // Both admitted outcomes have already paid the exact installation cost.
  const projected = context.projected;
  const preserveUnrezzedSiblings =
    fort.complete && fort.rezComposition.status === "not_certified";
  const installedIce: Extract<
    VisibleCorpIcePostInstallSourceRezBranchesQuote,
    { complete: true }
  >["installedIce"] = [];
  for (const id of fort.iceOrder) {
    const instance = projected.cardInstances[id];
    if (
      !instance ||
      CARD_DEFINITIONS_BY_ID[instance.definitionId]?.type !== "ice"
    )
      return incomplete("ice_identity_unavailable", id);
    if (id !== fort.cardId && !instance.rezzed && !preserveUnrezzedSiblings)
      return incomplete("other_ice_unrezzed", id);
    const card = visibleCorpCard(projected, id, "corp", "ice");
    if (
      !card.known ||
      card.type !== "ice" ||
      card.definitionId !== instance.definitionId
    )
      return incomplete("ice_identity_unavailable", id);
    const identity = {
      ...card,
      known: true as const,
      type: "ice" as const,
      definitionId: instance.definitionId,
    };
    if (!instance.rezzed) installedIce.push({ ...identity, rezzed: false });
    else {
      const effectiveRunQuote = visibleEffectiveIceRunQuote(
        projected,
        id,
        card,
      );
      if (!effectiveRunQuote)
        return incomplete("effective_run_projection_unavailable", id);
      installedIce.push({ ...identity, rezzed: true, effectiveRunQuote });
    }
  }
  const cost = projectInstalledCorpIceRezCost(projected, fort.cardId);
  if (!cost?.complete)
    return incomplete("rez_cost_projection_unavailable", fort.cardId);
  const requiredAgendaPoints = cost.mandatoryAdditionalCosts.agendaPoints;
  if (
    !Number.isSafeInteger(requiredAgendaPoints) ||
    requiredAgendaPoints < 0 ||
    requiredAgendaPoints > agendaPoints(projected, "corp")
  )
    return incomplete("mandatory_rez_cost_projection_required", fort.cardId);
  const choices: Array<{
    credits: number;
    choice: VisibleCorpIceSourceRezChoice | null;
  }> =
    cost.costKind === "fixed"
      ? [{ credits: cost.finalCredits, choice: null }]
      : cost.variableParameter.kind === "x_strength"
        ? [
            {
              credits: cost.variableParameter.minValueFinalCredits,
              choice: {
                kind: "x_strength",
                value: cost.variableParameter.minValue,
              },
            },
          ]
        : cost.variableParameter.kind === "paid_end_the_run_subroutines"
          ? [
              {
                credits: cost.variableParameter.firstEndTheRunFinalCredits,
                choice: {
                  kind: "paid_end_the_run_subroutines",
                  subroutineCount:
                    cost.variableParameter.firstEndTheRunSubroutineCount,
                },
              },
            ]
          : cost.variableParameter.kind === "x_counters"
            ? [
                {
                  credits: cost.variableParameter.minValueFinalCredits,
                  choice: {
                    kind: "x_counters",
                    value: cost.variableParameter.minValue,
                  },
                },
              ]
            : [
                {
                  credits: cost.variableParameter.baseSubtypesFinalCredits,
                  choice: {
                    kind: "alternate_subtype",
                    selectedSubtypes: [...cost.variableParameter.baseSubtypes],
                  },
                },
                {
                  credits: cost.variableParameter.alternateSubtypesFinalCredits,
                  choice: {
                    kind: "alternate_subtype",
                    selectedSubtypes: [
                      ...cost.variableParameter.alternateSubtypes,
                    ],
                  },
                },
              ];
  const branches: Extract<
    VisibleCorpIcePostInstallSourceRezBranchesQuote,
    { complete: true }
  >["branches"] = [];
  for (const choice of choices) {
    const requiredAdditionalCredits = Math.max(
      0,
      choice.credits - projected.corp.credits,
    );
    const creditsBeforeSourceRez =
      projected.corp.credits + requiredAdditionalCredits;
    // This is an explicit branch precondition, not a simulated credit action
    // or a claim of current affordability. The projected state stays legal.
    const funded =
      requiredAgendaPoints > 0
        ? cloneGameStateForAction(projected)
        : { ...projected };
    funded.corp = { ...funded.corp, credits: creditsBeforeSourceRez };
    // Unlike the explicit credit precondition, points must already exist.
    // Pay the canonical cost on this branch before rez effects and run facts.
    if (requiredAgendaPoints > 0)
      spendCorpAgendaPoints(funded, requiredAgendaPoints);
    const sourceProjection = projectCorpIcePostRezRunState(
      funded,
      fort.cardId,
      visibleCorpCard(funded, fort.cardId, "corp", "ice"),
      undefined,
      "post_install_source_branch",
      undefined,
      { creditCost: choice.credits, choice: choice.choice },
    );
    if (!sourceProjection)
      return incomplete("unsupported_source_branch", fort.cardId);
    if (!sourceProjection.complete)
      return incomplete(sourceProjection.quote.reason, fort.cardId);
    const after = sourceProjection.state;
    const ice: Extract<
      VisibleCorpIcePostInstallSourceRezBranchesQuote,
      { complete: true }
    >["branches"][number]["ice"] = [];
    for (const id of fort.iceOrder) {
      const instance = after.cardInstances[id];
      if (!instance) return incomplete("ice_identity_unavailable", id);
      const card = visibleCorpCard(after, id, "corp", "ice");
      if (!card.known || card.type !== "ice")
        return incomplete("ice_identity_unavailable", id);
      if (!instance.rezzed && preserveUnrezzedSiblings && id !== fort.cardId) {
        ice.push({
          ...card,
          known: true,
          type: "ice",
          definitionId: instance.definitionId,
          rezzed: false,
        });
        continue;
      }
      if (!instance.rezzed)
        return incomplete("effective_run_projection_unavailable", id);
      const effectiveRunQuote =
        id === fort.cardId
          ? sourceProjection.quote.effectiveRunQuote
          : visibleEffectiveIceRunQuote(after, id, card);
      if (!card.known || card.type !== "ice" || !effectiveRunQuote)
        return incomplete("effective_run_projection_unavailable", id);
      ice.push({
        ...card,
        known: true,
        type: "ice",
        definitionId: instance.definitionId,
        rezzed: true,
        effectiveRunQuote,
      });
    }
    branches.push({
      sourceRez: {
        actionId: fort.actionId,
        cardId: fort.cardId,
        iceDefinitionId: fort.iceDefinitionId,
        targetServerId: fort.targetServerId,
        projectedServerId: fort.projectedServerId,
        expiresAtStateVersion: fort.expiresAtStateVersion,
        credits: choice.credits,
        mandatoryAdditionalCosts: { ...cost.mandatoryAdditionalCosts },
        variableRezChoice: choice.choice,
      },
      funding: {
        kind: "minimum_credit_precondition",
        availableCreditsAfterInstall: projected.corp.credits,
        requiredAdditionalCredits,
        creditsBeforeSourceRez,
        creditsAfterSourceRez: after.corp.credits,
        creditGainOnSourceRez:
          after.corp.credits - (creditsBeforeSourceRez - choice.credits),
      },
      ice,
    });
  }
  return {
    ...binding,
    complete: true,
    installedIce,
    branches,
    ...(preserveUnrezzedSiblings
      ? { sourceOnlyScope: "preserve_unrezzed_siblings" as const }
      : {}),
  };
}

/** Identity/position binding needs only the own source and installed topology. */
function postInstallFortProjectionContext(
  state: GameState,
  action: LegalAction,
  choicePlacement?: CorpIceInstallChoicePlacement,
) {
  const iceId = choicePlacement
    ? choicePlacement.cardId
    : action.payload?.cardId;
  const targetServerId = choicePlacement
    ? choicePlacement.targetServerId
    : action.payload?.serverId;
  if (choicePlacement) {
    const choice = state.pendingChoice;
    const option = choice?.options.find(
      (o) => o.id === choicePlacement.optionId,
    );
    if (
      !choice ||
      choice.side !== "corp" ||
      choice.choiceId !== choicePlacement.choiceId ||
      choice.stateVersion !== state.stateVersion ||
      action.type !== "resolve_choice" ||
      !action.choiceRequirements?.some(
        (r) =>
          r.choiceId === choice.choiceId &&
          r.optionIds?.includes(choicePlacement.optionId),
      ) ||
      choicePlacement.actionId !== action.actionId ||
      choicePlacement.stateVersion !== state.stateVersion ||
      choicePlacement.sourceCardInstanceId !== choice.sourceCardInstanceId ||
      choicePlacement.sourceDefinitionId !== choice.sourceCardDefinitionId ||
      option?.selectable === false ||
      option?.value !== iceId ||
      option?.metadata?.targetServerId !== targetServerId ||
      option?.metadata?.creditCost !== choicePlacement.installCredits ||
      choicePlacement.iceInstallIndex !== option?.metadata?.iceInstallIndex ||
      state.cardInstances[choicePlacement.cardId]?.definitionId !==
        choicePlacement.definitionId
    )
      return undefined;
  }
  if (
    action.side !== "corp" ||
    (!choicePlacement && action.type !== "install_card") ||
    action.expiresAtStateVersion !== state.stateVersion ||
    action.timingPoint !== state.timingPoint ||
    (!choicePlacement && action.payload?.placement !== "ice") ||
    typeof iceId !== "string" ||
    (!choicePlacement && action.source !== iceId) ||
    typeof targetServerId !== "string"
  )
    return undefined;
  const projectedServerId =
    targetServerId === "new_remote"
      ? nextCanonicalRemoteServerId(state.corp.servers)
      : state.corp.servers.find((server) => server.id === targetServerId)?.id;
  if (!projectedServerId) return undefined;
  const projected = projectCorpIcePostInstallState(
    state,
    iceId,
    targetServerId as ServerId,
    projectedServerId,
    choicePlacement
      ? choicePlacement.iceInstallIndex
      : normalHqIceInstallIndex(
          state,
          action,
          state.corp.servers.find((s) => s.id === targetServerId)?.ice.length ??
            0,
        ),
  );
  if (!projected) return undefined;
  const source = projected.cardInstances[iceId]!;
  const server = projected.corp.servers.find(
    (entry) => entry.id === projectedServerId,
  )!;
  const binding = {
    schemaVersion: 1 as const,
    context: "post_install_fort" as const,
    actionId: action.actionId,
    cardId: iceId,
    iceDefinitionId: source.definitionId,
    targetServerId: targetServerId as ServerId,
    projectedServerId,
    expiresAtStateVersion: state.stateVersion,
    iceOrder: [...server.ice],
  };
  const installCredits = choicePlacement
    ? choicePlacement.installCredits
    : action.costs.reduce((sum, cost) => sum + (cost.credits ?? 0), 0);
  return { projected, server, binding, installCredits, choicePlacement };
}

/** All layers are projected on the same board. Unrezzed layers use their own
 * fixed-rez branch; they are not treated as jointly rezzed or as chosen X. */
export function visibleCorpIcePostInstallFortRunQuote(
  state: GameState,
  action: LegalAction,
  choicePlacement?: CorpIceInstallChoicePlacement,
): VisibleCorpIcePostInstallFortRunQuote | undefined {
  const context = postInstallFortProjectionContext(
    state,
    action,
    choicePlacement,
  );
  if (!context) return undefined;
  return projectInstalledFort(state, context);
}

function projectInstalledFort(
  state: GameState,
  context: InstallContext,
): VisibleCorpIcePostInstallFortRunQuote {
  const { projected, server, binding } = context;
  const iceId = binding.cardId;
  const source = projected.cardInstances[iceId]!;
  const incomplete = (
    reason: Extract<
      VisibleCorpIcePostInstallFortRunQuote,
      { complete: false }
    >["reason"],
    unavailableIceId: CardInstanceId | null,
  ): VisibleCorpIcePostInstallFortRunQuote => ({
    ...binding,
    complete: false,
    reason,
    unavailableIceId,
  });
  if (hasUnprovenInstalledRunnerVisibility(state))
    return incomplete("hidden_background_source", null);
  if (state.run) return incomplete("active_run_context", null);
  if (
    (state.pendingChoice && !context.choicePlacement) ||
    state.pendingCorpCreditGainReplacement
  )
    return incomplete("pending_choice", null);
  if (
    cardImplementationForDefinitionId(source.definitionId)?.lifecycle
      ?.on_install?.length
  )
    return incomplete("on_install_lifecycle_projection_required", iceId);
  const counters = state.purgeableRunnerVirusCounters?.corp;
  if (
    counters &&
    Object.entries(counters).some(
      ([kind, amount]) => amount > 0 && installVirusKinds.has(kind),
    )
  )
    return incomplete("install_trigger_projection_required", iceId);
  const installCredits = context.installCredits;
  if (
    !Number.isSafeInteger(installCredits) ||
    installCredits < 0 ||
    installCredits > state.corp.credits
  )
    return incomplete("install_payment_projection_unavailable", iceId);
  // Lifecycle run facts can depend on the credit total. Use the exact legal
  // installation payment before asking the existing fixed-rez producer.
  projected.corp = {
    ...projected.corp,
    credits: state.corp.credits - installCredits,
  };

  const ice: VisibleCorpIcePostInstallFortIce[] = [];
  for (const id of server.ice) {
    const instance = projected.cardInstances[id];
    if (
      !instance ||
      CARD_DEFINITIONS_BY_ID[instance.definitionId]?.type !== "ice"
    )
      return incomplete("ice_identity_unavailable", id);
    const card = visibleCorpCard(projected, id, "corp", "ice");
    if (
      !card.known ||
      card.definitionId !== instance.definitionId ||
      card.type !== "ice"
    )
      return incomplete("ice_identity_unavailable", id);
    const identity = {
      ...card,
      known: true as const,
      definitionId: instance.definitionId,
      type: "ice" as const,
    };
    if (instance.rezzed) {
      if (
        cardImplementationForDefinitionId(instance.definitionId)?.variableRez &&
        !instance.variableIceState
      )
        return incomplete("variable_rez_choice_required", id);
      const effectiveRunQuote = visibleEffectiveIceRunQuote(
        projected,
        id,
        card,
      );
      if (!effectiveRunQuote)
        return incomplete("effective_run_projection_unavailable", id);
      ice.push({ ...identity, rezzed: true, effectiveRunQuote });
      continue;
    }
    // Never elevate the source's separate minimum-X/base-subtype quote into
    // a complete fort defense or choose a variable branch for existing ICE.
    const effectivePostRezRunQuote = projectCorpIcePostRezRunQuote(
      projected,
      id,
      card,
    );
    if (!effectivePostRezRunQuote)
      return incomplete("effective_run_projection_unavailable", id);
    if (!effectivePostRezRunQuote.complete)
      return incomplete(effectivePostRezRunQuote.reason, id);
    const effectiveRezCostQuote = projectInstalledCorpIceRezCost(projected, id);
    if (!effectiveRezCostQuote?.complete)
      return incomplete("rez_cost_projection_unavailable", id);
    if (effectiveRezCostQuote.costKind !== "fixed")
      return incomplete("variable_rez_choice_required", id);
    ice.push({
      ...identity,
      rezzed: false,
      effectivePostRezRunQuote,
      effectiveRezCostQuote,
    });
  }
  return {
    ...binding,
    complete: true,
    ice,
    rezComposition: certifyPostInstallRezComposition(projected, ice),
  };
}

/** Shared hypothetical installation producer for source and whole-fort quotes. */
export function projectCorpIcePostInstallState(
  state: GameState,
  iceId: CardInstanceId,
  targetServerId: ServerId,
  projectedServerId: Exclude<ServerId, "new_remote">,
  iceInstallIndex?: number,
): GameState | undefined {
  const source = state.cardInstances[iceId];
  if (
    !source ||
    source.owner !== "corp" ||
    source.controller !== "corp" ||
    source.zone.side !== "corp" ||
    source.zone.zone !== "hq" ||
    !state.corp.hq.includes(iceId)
  ) {
    return undefined;
  }
  const existingServer = state.corp.servers.find(
    (server) => server.id === projectedServerId,
  );
  let servers: GameState["corp"]["servers"];
  if (targetServerId === "new_remote") {
    if (
      existingServer ||
      nextCanonicalRemoteServerId(state.corp.servers) !== projectedServerId
    )
      return undefined;
    servers = [
      ...state.corp.servers,
      {
        id: projectedServerId,
        kind: "remote",
        label: `Remote ${projectedServerId.slice(1)}`,
        ice: [iceId],
        root: [],
      },
    ];
  } else {
    if (!existingServer || targetServerId !== projectedServerId)
      return undefined;
    const placed = { ...existingServer, ice: [...existingServer.ice] };
    insertCorpIceAtPosition(
      placed,
      iceId,
      iceInstallIndex ?? placed.ice.length,
    );
    servers = state.corp.servers.map((server) =>
      server === existingServer ? placed : server,
    );
  }
  return {
    ...state,
    corp: {
      ...state.corp,
      hq: state.corp.hq.filter((id) => id !== iceId),
      servers,
    },
    cardInstances: {
      ...state.cardInstances,
      [iceId]: {
        ...source,
        faceup: false,
        rezzed: false,
        zone: { side: "corp", zone: "serverIce", serverId: projectedServerId },
      },
    },
  };
}

function isCurrentApproachedIce(
  state: GameState,
  iceId: CardInstanceId,
  serverId: string,
): boolean {
  const run = state.run;
  const server = state.corp.servers.find(
    (candidate) => candidate.id === serverId,
  );
  return (
    state.timingPoint === "run.approach_ice" &&
    run?.phase === "approach_ice" &&
    run.attackedServerId === serverId &&
    run.position.kind === "ice" &&
    run.position.serverId === serverId &&
    run.approachedIceId === iceId &&
    server?.ice[run.position.iceIndex] === iceId
  );
}
