import type { RunPaymentAction } from "../payment/run-credit-receipt";
import {
  bankRestrictedRunGrant,
  consumeRestrictedRunGrant,
  currentRestrictedRunGrants,
  restrictedRunGrantAllows,
} from "../../mechanics/restricted-run-grants";
import {
  ensureRunnerTurnFlags,
  recordRunnerActionCapacityConsumed,
} from "../state/turn-flags-counters";
import type {
  CardInstanceId,
  GameState,
  LegalAction,
  PublicEventPayload,
  ServerId,
} from "@netgrid/shared";
import { cardImplementationForDefinitionId } from "../../card-implementations/registry";
import {
  appendPublicCounterMutation,
  publicCounterMutation,
} from "../../mechanics/public-counter-mutations";
import { definitionFor } from "../state/card-server-lookup";
import {
  addInstalledBreakerStrengthCounters,
  installedBreakerCounterTargets,
} from "./installed-breaker-strength-counters";
import type { buildLegalAction } from "../turn/action-builders";

export const STRENGTH_MARKER_CENTRAL_RUN = "strength_marker_central_run";
export const BANK_STRENGTH_MARKER_CENTRAL_RUN =
  "bank_strength_marker_central_run";

function installedSources(state: GameState) {
  return state.runner.rig.resources.flatMap((id) => {
    const source = state.cardInstances[id];
    if (!source?.faceup || source.controller !== "runner" || source.maintenance)
      return [];
    const rule = cardImplementationForDefinitionId(
      source.definitionId,
    )?.runnerUtilityLongtail;
    return rule?.kind === "central_run_strength_marker_access_ice_install"
      ? [{ source, rule, id }]
      : [];
  });
}

export function hasStrengthMarkerCentralRun(state: GameState): boolean {
  return (
    currentRestrictedRunGrants(state).some(
      (grant) => grant.effect.kind === "accessed_ice_installation",
    ) ||
    (installedSources(state).some(
      ({ id }) =>
        !state.runnerTurnFlags?.strengthMarkerCentralRunUsedSourceIds?.includes(
          id,
        ),
    ) &&
      installedBreakerCounterTargets(state).length > 0)
  );
}

export function strengthMarkerCentralRunActions(
  state: GameState,
  action: typeof buildLegalAction,
  serverId: Exclude<ServerId, "new_remote">,
  label: string,
  tax: number,
  runPayload: NonNullable<LegalAction["payload"]>,
): LegalAction[] {
  if (
    (serverId !== "hq" && serverId !== "rd") ||
    state.run ||
    state.pendingChoice ||
    state.activeSide !== "runner" ||
    state.timingPoint !== "runner_action.main"
  )
    return [];
  const targets = installedBreakerCounterTargets(state);
  const banked = currentRestrictedRunGrants(state)
    .filter((grant) => restrictedRunGrantAllows(grant, serverId))
    .flatMap((grant) =>
      grant.effect.kind !== "accessed_ice_installation"
        ? []
        : [
            action(
              state,
              "runner",
              "start_run",
              `${definitionFor(state, grant.sourceCardId).title}: ${label} (vorbereitete Aktion)`,
              grant.sourceCardId,
              tax ? [{ credits: tax }] : [],
              {
                ...runPayload,
                cardId: grant.sourceCardId,
                sourceDefinitionId: grant.sourceDefinitionId,
                targetDefinitionId: grant.effect.breakerDefinitionId,
                runnerAbility: STRENGTH_MARKER_CENTRAL_RUN,
                strengthMarkerStoredGrant: true,
                restrictedActionGrantActionType: "start_run",
                restrictedActionGrantCostProfile: "no_click",
                restrictedActionGrantRemainingActions: 1,
              },
            ),
          ],
    );
  return [
    ...banked,
    ...installedSources(state).flatMap(({ source, rule, id }) => {
      if (
        state.runnerTurnFlags?.strengthMarkerCentralRunUsedSourceIds?.includes(
          id,
        ) ||
        !rule.permittedServers.includes(serverId)
      )
        return [];
      const title = definitionFor(state, id).title;
      return targets.map((targetId) =>
        action(
          state,
          "runner",
          "start_run",
          `${title}: ${label} (−1: ${definitionFor(state, targetId).title})`,
          id,
          tax ? [{ credits: tax }] : [],
          {
            ...runPayload,
            cardId: id,
            sourceDefinitionId: source.definitionId,
            targetCardId: targetId,
            targetDefinitionId: definitionFor(state, targetId).id,
            runnerAbility: STRENGTH_MARKER_CENTRAL_RUN,
            restrictedActionGrantActionType: "start_run",
            restrictedActionGrantCostProfile: "no_click",
            restrictedActionGrantRemainingActions: 1,
          },
        ),
      );
    }),
  ];
}

function payNewMarker(state: GameState, action: LegalAction) {
  const source = installedSources(state).find(({ id }) => id === action.source);
  const targetId = action.payload?.targetCardId;
  const flags = ensureRunnerTurnFlags(state);
  if (
    !source ||
    typeof targetId !== "string" ||
    state.activeSide !== "runner" ||
    state.pendingChoice ||
    source.source.definitionId !== action.payload?.sourceDefinitionId ||
    flags.strengthMarkerCentralRunUsedSourceIds?.includes(source.id)
  )
    throw Error("strength_marker_run_unbound");
  const breaker = definitionFor(state, targetId);
  if (breaker.id !== action.payload.targetDefinitionId)
    throw Error("strength_marker_run_target_unbound");
  (flags.strengthMarkerCentralRunUsedSourceIds ??= []).push(source.id);
  const mutation = addInstalledBreakerStrengthCounters(
    state,
    targetId,
    source.rule.penaltyCounters,
  );
  appendPublicCounterMutation(
    action,
    publicCounterMutation({
      operation: "add",
      counterType: "breaker_strength_penalty",
      ...mutation,
      scope: { kind: "public_card", side: "runner", cardInstanceId: targetId },
    }),
  );
  return {
    sourceCardId: source.id,
    sourceDefinitionId: source.source.definitionId,
    breakerDefinitionId: breaker.id,
  };
}

export function strengthMarkerPreparationActions(
  state: GameState,
  action: typeof buildLegalAction,
): LegalAction[] {
  if (
    state.activeSide !== "runner" ||
    state.pendingChoice ||
    state.winner ||
    (state.timingPoint !== "runner_action.main" && !state.run)
  )
    return [];
  const targets = installedBreakerCounterTargets(state);
  return installedSources(state).flatMap(({ source, id }) => {
    if (
      state.runnerTurnFlags?.strengthMarkerCentralRunUsedSourceIds?.includes(id)
    )
      return [];
    return targets.map((targetId) =>
      action(
        state,
        "runner",
        "trigger_ability",
        `${definitionFor(state, id).title}: Run-Aktion vorbereiten (−1: ${definitionFor(state, targetId).title})`,
        id,
        [],
        {
          cardId: id,
          sourceDefinitionId: source.definitionId,
          targetCardId: targetId,
          targetDefinitionId: definitionFor(state, targetId).id,
          runnerAbility: BANK_STRENGTH_MARKER_CENTRAL_RUN,
        },
      ),
    );
  });
}

export function bankStrengthMarkerCentralRun(
  state: GameState,
  action: LegalAction,
): boolean {
  if (action.payload?.runnerAbility !== BANK_STRENGTH_MARKER_CENTRAL_RUN)
    return false;
  if (state.timingPoint !== "runner_action.main" && !state.run)
    throw Error("strength_marker_grant_wrong_timing");
  const receipt = payNewMarker(state, action);
  bankRestrictedRunGrant(state, {
    sourceCardId: receipt.sourceCardId,
    sourceDefinitionId: receipt.sourceDefinitionId,
    target: { kind: "servers", serverIds: ["hq", "rd"] },
    effect: {
      kind: "accessed_ice_installation",
      breakerDefinitionId: receipt.breakerDefinitionId,
    },
  });
  action.payload = { ...action.payload, strengthMarkerCentralRunBanked: true };
  return true;
}

export function payStrengthMarkerCentralRun(
  state: GameState,
  action: LegalAction,
  serverId: Exclude<ServerId, "new_remote">,
) {
  if (action.payload?.runnerAbility !== STRENGTH_MARKER_CENTRAL_RUN)
    return undefined;
  if (
    state.timingPoint !== "runner_action.main" ||
    state.activeSide !== "runner" ||
    state.run ||
    state.pendingChoice ||
    (serverId !== "hq" && serverId !== "rd")
  )
    throw Error("strength_marker_run_invalid_timing_or_server");
  if (action.payload.strengthMarkerStoredGrant === true) {
    const grant = consumeRestrictedRunGrant(
      state,
      (candidate) =>
        candidate.sourceCardId === action.source &&
        candidate.sourceDefinitionId === action.payload?.sourceDefinitionId &&
        candidate.effect.kind === "accessed_ice_installation" &&
        candidate.effect.breakerDefinitionId ===
          action.payload?.targetDefinitionId &&
        restrictedRunGrantAllows(candidate, serverId),
    );
    if (!grant) throw Error("strength_marker_stored_run_grant_unbound");
    recordRunnerActionCapacityConsumed(state, 1);
    action.payload = { ...action.payload, strengthMarkerCentralRunSpent: true };
    return {
      sourceCardId: grant.sourceCardId,
      sourceDefinitionId: grant.sourceDefinitionId,
    };
  }
  const receipt = payNewMarker(state, action);
  recordRunnerActionCapacityConsumed(state, 1);
  action.payload = { ...action.payload, strengthMarkerCentralRunPaid: true };
  return {
    sourceCardId: receipt.sourceCardId,
    sourceDefinitionId: receipt.sourceDefinitionId,
  };
}

export function sweepNegativeInstalledBreakers(
  state: GameState,
  action: LegalAction,
  strength: (id: CardInstanceId) => number | undefined,
  trash: (id: CardInstanceId) => void,
): void {
  const source = installedSources(state).find(
    ({ rule }) => rule.trashNegativeInstalledBreakers,
  );
  if (!source || state.winner) return;
  const defeated = installedBreakerCounterTargets(state);
  for (const id of defeated) {
    const amount = strength(id);
    if (
      amount === undefined ||
      amount >= 0 ||
      !state.runner.rig.programs.includes(id)
    )
      continue;
    const targetDefinitionId = definitionFor(state, id).id;
    trash(id);
    if (!state.runner.heap.includes(id)) continue;
    action.resolvedEffects = [
      ...(action.resolvedEffects ?? []),
      {
        effectId: `negative_breaker.${state.stateVersion}.${id}`,
        kind: "counter_change",
        reason: "negative_installed_breaker_trashed",
        visibility: "public",
        side: "runner",
        sourceDefinitionId: source.source.definitionId,
        cardDefinitionId: targetDefinitionId,
        amount,
      },
    ];
  }
}

export function strengthMarkerRunPublicResult(
  action: RunPaymentAction,
): Pick<PublicEventPayload, "strengthMarkerCentralRun"> {
  const p = action.payload;
  if (
    p?.strengthMarkerCentralRunPaid !== true &&
    p?.strengthMarkerCentralRunBanked !== true &&
    p?.strengthMarkerCentralRunSpent !== true
  )
    return {};
  const serverId = action.cardRunStart?.declaredServerId;
  return {
    strengthMarkerCentralRun: {
      sourceDefinitionId: Number(p.sourceDefinitionId),
      breakerDefinitionId: Number(p.targetDefinitionId),
      ...(serverId === "hq" || serverId === "rd" ? { serverId } : {}),
      ...(p.strengthMarkerCentralRunBanked === true
        ? { stage: "banked" as const }
        : p.strengthMarkerCentralRunSpent === true
          ? { stage: "spent" as const }
          : {}),
    },
  };
}
