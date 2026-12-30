import type { RunPaymentAction } from "../payment/run-credit-receipt";
import { canonicalCapabilityId } from "@netgrid/cards/engine";
import {
  isRemoteServerId,
  type CardInstanceId,
  type GameState,
  type LegalAction,
  type PublicEventPayload,
  type ServerId,
} from "@netgrid/shared";
import { cardImplementationForDefinitionId } from "../../card-implementations/registry";
import {
  bankRestrictedRunGrant,
  consumeRestrictedRunGrant,
  currentRestrictedRunGrants,
  restrictedRunGrantAllows,
} from "../../mechanics/restricted-run-grants";
import { trashRunnerInstalledCardToHeap } from "../damage/damage-runtime-context";
import { definitionFor } from "../state/card-server-lookup";
import {
  ensureRunnerTurnFlags,
  recordRunnerActionCapacityConsumed,
} from "../state/turn-flags-counters";
import type { buildLegalAction } from "../turn/action-builders";

export const BANK_RESOURCE_SACRIFICE_REMOTE_RUN =
  "bank_resource_sacrifice_remote_run";
export const RESOURCE_SACRIFICE_REMOTE_RUN = "resource_sacrifice_remote_run";

function sources(state: GameState) {
  return state.runner.rig.resources.flatMap((id) => {
    const card = state.cardInstances[id];
    if (!card?.faceup || card.controller !== "runner" || card.maintenance)
      return [];
    const rule = cardImplementationForDefinitionId(
      card.definitionId,
    )?.runnerUtilityLongtail;
    return rule?.kind === "resource_sacrifice_remote_run_no_access_trash" &&
      !state.runnerTurnFlags?.resourceSacrificeRemoteRunUsedSourceIds?.includes(
        id,
      )
      ? [{ id, card, rule }]
      : [];
  });
}
function resourceTargets(state: GameState) {
  return state.runner.rig.resources.filter((id) => {
    const resource = state.cardInstances[id];
    return (
      resource?.owner === "runner" &&
      resource.controller === "runner" &&
      resource.zone.side === "runner" &&
      resource.zone.zone === "rig" &&
      definitionFor(state, id).type === "resource"
    );
  });
}
function canPrepare(state: GameState) {
  return (
    state.activeSide === "runner" &&
    Array.isArray(state.runnerTurnRunHistory?.current) &&
    !state.winner &&
    !state.pendingChoice &&
    (state.timingPoint === "runner_action.main" || Boolean(state.run))
  );
}

export function hasResourceSacrificeRemoteRun(state: GameState): boolean {
  return (
    currentRestrictedRunGrants(state).some(
      (g) => g.effect.kind === "no_access_trash",
    ) ||
    (sources(state).length > 0 && resourceTargets(state).length > 0)
  );
}

function liveSourceActions(
  state: GameState,
  build: typeof buildLegalAction,
  start?: {
    serverId: Exclude<ServerId, "new_remote">;
    label: string;
    taxCredits: number;
    payload: NonNullable<LegalAction["payload"]>;
  },
): LegalAction[] {
  return sources(state).flatMap(({ id, card, rule }) => {
    const capabilityId = canonicalCapabilityId(
      card.definitionId,
      rule.capabilityKey,
    );
    return resourceTargets(state).map((targetId) => {
      const target = definitionFor(state, targetId);
      const title = definitionFor(state, id).title;
      const offer = build(
        state,
        "runner",
        start ? "start_run" : "trigger_ability",
        start
          ? `${title}: ${start.label} (${target.title} trashen)`
          : `${title}: ${target.title} für eine Run-Aktion trashen`,
        id,
        [
          ...(start?.taxCredits ? [{ credits: start.taxCredits }] : []),
          { trashInstalledCardId: targetId },
        ],
        {
          ...start?.payload,
          cardId: id,
          sourceDefinitionId: card.definitionId,
          targetCardId: targetId,
          targetDefinitionId: target.id,
          runnerAbility: start
            ? RESOURCE_SACRIFICE_REMOTE_RUN
            : BANK_RESOURCE_SACRIFICE_REMOTE_RUN,
          cardImplementationCapabilityBindingKind: "card_spec_capability_key",
          cardImplementationAbilityKey: rule.capabilityKey,
          cardImplementationAbilityId: capabilityId,
          ...(start
            ? {
                restrictedActionGrantActionType: "start_run",
                restrictedActionGrantCostProfile: "no_click",
                restrictedActionGrantRemainingActions: 1,
              }
            : {}),
        },
        {
          abilityRef: {
            sourceCardInstanceId: id,
            sourceAbilityId: capabilityId,
          },
        },
      );
      if (!state.cardInstances[targetId]?.faceup)
        offer.visibility = "private_to_actor";
      return offer;
    });
  });
}

export function resourceSacrificeRemoteRunPreparationActions(
  state: GameState,
  build: typeof buildLegalAction,
): LegalAction[] {
  return canPrepare(state) ? liveSourceActions(state, build) : [];
}

export function resourceSacrificeRemoteRunActions(
  state: GameState,
  build: typeof buildLegalAction,
  serverId: Exclude<ServerId, "new_remote">,
  label: string,
  taxCredits: number,
  payload: NonNullable<LegalAction["payload"]>,
): LegalAction[] {
  if (
    !canPrepare(state) ||
    state.run ||
    state.timingPoint !== "runner_action.main" ||
    !isRemoteServerId(serverId)
  )
    return [];
  const banked = currentRestrictedRunGrants(state).flatMap((grant) => {
    if (
      grant.effect.kind !== "no_access_trash" ||
      !restrictedRunGrantAllows(grant, serverId)
    )
      return [];
    return [
      build(
        state,
        "runner",
        "start_run",
        `${definitionFor(state, grant.sourceCardId).title}: ${label} (vorbereitete Aktion)`,
        grant.sourceCardId,
        taxCredits ? [{ credits: taxCredits }] : [],
        {
          ...payload,
          sourceDefinitionId: grant.sourceDefinitionId,
          targetDefinitionId: grant.effect.paidResourceDefinitionId,
          runnerAbility: RESOURCE_SACRIFICE_REMOTE_RUN,
          resourceSacrificeStoredGrant: true,
          restrictedActionGrantActionType: "start_run",
          restrictedActionGrantCostProfile: "no_click",
          restrictedActionGrantRemainingActions: 1,
        },
      ),
    ];
  });
  return [
    ...banked,
    ...liveSourceActions(state, build, {
      serverId,
      label,
      taxCredits,
      payload,
    }),
  ];
}

function payResource(state: GameState, action: LegalAction) {
  const source = sources(state).find(({ id }) => id === action.source);
  const targetId = action.payload?.targetCardId;
  const paidCards = action.costs.flatMap((cost) =>
    cost.trashInstalledCardId ? [cost.trashInstalledCardId] : [],
  );
  if (
    !canPrepare(state) ||
    !source ||
    action.side !== "runner" ||
    action.payload?.sourceDefinitionId !== source.card.definitionId ||
    action.abilityRef?.sourceCardInstanceId !== source.id ||
    action.abilityRef.sourceAbilityId !==
      canonicalCapabilityId(
        source.card.definitionId,
        source.rule.capabilityKey,
      ) ||
    typeof targetId !== "string" ||
    paidCards.length !== 1 ||
    paidCards[0] !== targetId ||
    !resourceTargets(state).includes(targetId)
  )
    throw Error("resource_sacrifice_remote_run_cost_unbound");
  const definition = definitionFor(state, targetId);
  if (definition.id !== action.payload.targetDefinitionId)
    throw Error("resource_sacrifice_remote_run_cost_target_changed");
  const flags = ensureRunnerTurnFlags(state);
  (flags.resourceSacrificeRemoteRunUsedSourceIds ??= []).push(source.id);
  trashRunnerInstalledCardToHeap(state, targetId, action, "runner");
  if (!state.runner.heap.includes(targetId))
    throw Error("resource_sacrifice_remote_run_cost_not_paid");
  return {
    sourceCardId: source.id,
    sourceDefinitionId: source.card.definitionId,
    paidResourceDefinitionId: definition.id,
    paidResourceId: targetId as CardInstanceId,
  };
}

export function bankResourceSacrificeRemoteRun(
  state: GameState,
  action: LegalAction,
): boolean {
  if (action.payload?.runnerAbility !== BANK_RESOURCE_SACRIFICE_REMOTE_RUN)
    return false;
  const receipt = payResource(state, action);
  bankRestrictedRunGrant(state, {
    sourceCardId: receipt.sourceCardId,
    sourceDefinitionId: receipt.sourceDefinitionId,
    target: { kind: "subsidiary_fort" },
    effect: {
      kind: "no_access_trash",
      paidResourceDefinitionId: receipt.paidResourceDefinitionId,
    },
  });
  action.payload = {
    ...action.payload,
    resourceSacrificeRemoteRunStage: "banked",
  };
  return true;
}

export function payResourceSacrificeRemoteRun(
  state: GameState,
  action: LegalAction,
  serverId: Exclude<ServerId, "new_remote">,
) {
  if (action.payload?.runnerAbility !== RESOURCE_SACRIFICE_REMOTE_RUN)
    return undefined;
  if (
    !canPrepare(state) ||
    state.run ||
    state.timingPoint !== "runner_action.main" ||
    !isRemoteServerId(serverId)
  )
    throw Error("resource_sacrifice_remote_run_wrong_server_or_timing");
  if (action.payload.resourceSacrificeStoredGrant === true) {
    const grant = consumeRestrictedRunGrant(
      state,
      (entry) =>
        entry.sourceCardId === action.source &&
        entry.sourceDefinitionId === action.payload?.sourceDefinitionId &&
        entry.effect.kind === "no_access_trash" &&
        entry.effect.paidResourceDefinitionId ===
          action.payload?.targetDefinitionId &&
        restrictedRunGrantAllows(entry, serverId),
    );
    if (!grant) throw Error("resource_sacrifice_remote_run_grant_unbound");
    recordRunnerActionCapacityConsumed(state, 1);
    action.payload = {
      ...action.payload,
      resourceSacrificeRemoteRunStage: "spent",
    };
    return grant.sourceDefinitionId;
  }
  const receipt = payResource(state, action);
  recordRunnerActionCapacityConsumed(state, 1);
  if (
    state.pendingRunnerOwnDepartureDamage ||
    state.pendingRunnerDeparturePayments
  ) {
    if (state.turnSerial === undefined || state.pendingResourceSacrificeRun)
      throw Error("resource_sacrifice_run_payment_unbound");
    state.pendingResourceSacrificeRun = {
      ...receipt,
      serverId,
      turnSerial: state.turnSerial,
    };
    action.payload = {
      ...action.payload,
      resourceSacrificeRemoteRunStage: "paid",
    };
    return receipt.sourceDefinitionId;
  }
  action.payload = {
    ...action.payload,
    resourceSacrificeRemoteRunStage: "direct",
  };
  return receipt.sourceDefinitionId;
}

export function paidResourceRunBindingError(
  state: GameState,
): string | undefined {
  const pending = state.pendingResourceSacrificeRun;
  if (!pending) return;
  const {
    sourceCardId,
    sourceDefinitionId,
    paidResourceId,
    paidResourceDefinitionId,
    serverId,
  } = pending;
  if (
    state.run ||
    state.winner ||
    state.turnSerial !== pending.turnSerial ||
    !isRemoteServerId(serverId) ||
    !state.corp.servers.some((s) => s.id === serverId) ||
    state.cardInstances[sourceCardId]?.definitionId !== sourceDefinitionId ||
    state.cardInstances[paidResourceId]?.definitionId !==
      paidResourceDefinitionId ||
    !state.runnerTurnFlags?.resourceSacrificeRemoteRunUsedSourceIds?.includes(
      sourceCardId,
    ) ||
    !state.runner.heap.includes(paidResourceId) ||
    cardImplementationForDefinitionId(sourceDefinitionId)?.runnerUtilityLongtail
      ?.kind !== "resource_sacrifice_remote_run_no_access_trash"
  )
    return "paid_resource_run_binding_invalid";
}

export function publicResourceSacrificeRemoteRunResult(
  action: RunPaymentAction,
): Pick<PublicEventPayload, "resourceSacrificeRemoteRun"> {
  if (action.resumedResourceRun) {
    const serverId = action.cardRunStart?.declaredServerId;
    if (!serverId || !isRemoteServerId(serverId))
      throw Error("resource_sacrifice_resumed_run_missing");
    return {
      resourceSacrificeRemoteRun: {
        ...action.resumedResourceRun,
        stage: "spent",
        serverId,
      },
    };
  }
  const p = action.payload;
  const stage = p?.resourceSacrificeRemoteRunStage;
  if (
    (stage !== "banked" &&
      stage !== "spent" &&
      stage !== "direct" &&
      stage !== "paid") ||
    typeof p?.sourceDefinitionId !== "number" ||
    typeof p.targetDefinitionId !== "number"
  )
    return {};
  const serverId = action.cardRunStart?.declaredServerId;
  return {
    resourceSacrificeRemoteRun: {
      sourceDefinitionId: p.sourceDefinitionId,
      paidResourceDefinitionId: p.targetDefinitionId,
      stage,
      ...(serverId && isRemoteServerId(serverId) ? { serverId } : {}),
    },
  };
}
