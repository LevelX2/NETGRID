import { CARD_DEFINITIONS_BY_ID } from "../../card-definitions";
import {
  type CardInstanceId,
  type GameState,
  type LegalAction,
  type VisibleCard,
  type VisibleCorpIcePostRezRunQuote,
  type ServerId,
} from "@netgrid/shared";
import { cardImplementationForDefinitionId } from "../../card-implementations/registry";
import { visibleCorpCard } from "./card-view";
import { visibleEffectiveIceRunQuote } from "./visible-run-quote";
import { visibleCurrentIceBreakExchange } from "./visible-rez-resource-exchange-quote";
import { projectFixedCorpIcePostRezState } from "./fixed-ice-post-rez-state";
import { executeCardImplementationEffects } from "../../ability-engine/effect-interpreter";
import { applyCreditGain } from "../economy/credit-gain";
import { addCardCounter } from "../state/turn-flags-counters";
import { projectInstalledCorpIceRezCost } from "../payment";

/**
 * Quotes the run-facing state of one ICE without mutating GameState. Fixed
 * rez, an exactly bound x-strength LegalAction and the actual branch of a
 * free-rez operation can be projected. Other choice-dependent rez states
 * remain incomplete. During an active run only
 * the currently approached ICE can be projected.
 */
export function visibleCorpIcePostRezRunQuote(
  state: GameState,
  iceId: CardInstanceId,
  visibleIce: VisibleCard,
  action?: LegalAction,
): VisibleCorpIcePostRezRunQuote | undefined {
  return projectCorpIcePostRezRunQuote(state, iceId, visibleIce, action);
}

export function projectCorpIcePostRezRunQuote(
  state: GameState,
  iceId: CardInstanceId,
  visibleIce: VisibleCard,
  action?: LegalAction,
  projectionContext: "installed" | "post_install_minimum" = "installed",
  freeRez?: {
    counterType: "term" | "kludge";
    counterAmount: number;
    creditCost: number;
  },
  paidOperationCreditCost?: number,
): VisibleCorpIcePostRezRunQuote | undefined {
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
  if (
    state.run &&
    !isCurrentApproachedIce(state, iceId, server.id) &&
    !bypassContinuation
  ) {
    return { ...binding, complete: false, reason: "active_run_context" };
  }
  const implementation = cardImplementationForDefinitionId(definitionId);
  const variable = implementation?.variableRez;
  const value = action?.payload?.variableRezValue;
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
  // Installation cost quotes bind alternate-subtype ICE to its explicit
  // no-surcharge base branch. This internal projection never chooses an
  // installed ICE's current rez action or promotes a paid alternate subtype.
  const exactPostInstallBaseSubtype =
    projectionContext === "post_install_minimum" &&
    action === undefined &&
    variable?.kind === "alternate_subtype" &&
    variable.baseSubtypes.length > 0;
  // The installation quote already binds the minimum X price. Project that
  // exact strength branch only for non-trace ICE; a future trace/bid exchange
  // needs its own complete projection. Current rez choices remain action-bound.
  const exactPostInstallMinimumStrength =
    projectionContext === "post_install_minimum" &&
    action === undefined &&
    variable?.kind === "x_strength" &&
    variable.traceLimitFromValue !== true;
  // The cost quote also identifies the first paid stopping branch. Bind the
  // projected routines to that same branch, rather than the zero-routine
  // minimum or an arbitrary larger future payment.
  const exactPostInstallFirstPaidStop =
    projectionContext === "post_install_minimum" &&
    action === undefined &&
    variable?.kind === "paid_end_the_run_subroutines";
  if (
    (variable &&
      !exactVariableAction &&
      !exactPostInstallBaseSubtype &&
      !exactPostInstallMinimumStrength &&
      !exactPostInstallFirstPaidStop &&
      !freeRez) ||
    source.variableIceState
  ) {
    return {
      ...binding,
      complete: false,
      reason: "variable_rez_choice_required",
    };
  }
  const rezEffects = implementation?.lifecycle?.on_rez ?? [];
  // This projection supports only deterministic public Corp credit gains.
  // Other lifecycle effects and open choices keep their explicit boundary.
  if (
    rezEffects.length > 0 &&
    (source.controller !== "corp" ||
      state.pendingChoice !== undefined ||
      state.pendingCorpCreditGainReplacement !== undefined ||
      rezEffects.some(
        (effect) =>
          effect.kind !== "gain_credits" ||
          effect.visibility !== "public" ||
          (effect.recipient !== "corp" && effect.recipient !== "controller"),
      ))
  ) {
    return {
      ...binding,
      complete: false,
      reason: "on_rez_lifecycle_projection_required",
    };
  }
  const continuationState = bypassContinuation
    ? projectFixedCorpIcePostRezState(state, bypassContinuation.outerIceId)
    : state;
  const projectedState =
    continuationState &&
    projectFixedCorpIcePostRezState(continuationState, iceId);
  const projectedStartingCredits =
    state.corp.credits - (freeRez?.creditCost ?? paidOperationCreditCost ?? 0);
  if (projectedState && paidOperationCreditCost !== undefined)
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
    // Only these branches are writable by the admitted credit interpreter.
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
        ...binding,
        complete: false,
        reason: "on_rez_lifecycle_projection_required",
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
        ...binding,
        complete: false,
        reason: "variable_rez_choice_required",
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
    projectedState.cardInstances[iceId]!.variableIceState = {
      family: "alternate_subtype",
      value: 0,
      additionalCostPaid: 0,
      selectedSubtypes: [...variable.baseSubtypes],
    };
  }
  const projectedVisibleIce = projectedState
    ? visibleCorpCard(projectedState, iceId, "corp", "ice")
    : undefined;
  const effectiveRunQuote = projectedVisibleIce
    ? visibleEffectiveIceRunQuote(projectedState!, iceId, projectedVisibleIce)
    : undefined;
  if (!effectiveRunQuote) {
    return {
      ...binding,
      complete: false,
      reason: "effective_run_projection_unavailable",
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
    ...binding,
    complete: true,
    effectiveRunQuote,
    ...(bypassContinuation ? { bypassContinuation } : {}),
    ...(projectedState && rezEffects.length > 0
      ? {
          creditGainOnRez: {
            creditsBefore: projectedStartingCredits,
            creditGain: projectedState.corp.credits - projectedStartingCredits,
            creditsAfter: projectedState.corp.credits,
          },
        }
      : {}),
    ...(paidEncounterDefense ? { paidEncounterDefense } : {}),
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
    source.controller !== "corp" ||
    source.zone.side !== "corp" ||
    source.zone.zone !== "hq" ||
    !state.corp.hq.includes(source.instanceId) ||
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
): VisibleCorpIcePostRezRunQuote | undefined {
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
    if (existingServer) return undefined;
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
    if (!existingServer) return undefined;
    servers = state.corp.servers.map((server) =>
      server === existingServer ? { ...server, ice: [...server.ice, iceId] } : server,
    );
  }
  const projected: GameState = {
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
  const visibleIce = visibleCorpCard(projected, iceId, "corp", "ice");
  return visibleIce
    ? projectCorpIcePostRezRunQuote(
        projected,
        iceId,
        visibleIce,
        undefined,
        "post_install_minimum",
      )
    : undefined;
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
