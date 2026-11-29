import { canonicalCapabilityId } from "@netgrid/cards/engine";
import type { CardInstanceId, GameState, LegalAction } from "@netgrid/shared";
import { cardImplementationForDefinitionId } from "../../card-implementations/registry";
import { activatedAbilityLegalActionCosts } from "../../ability-engine/card-implementation-runtime-activated-costs";
import { corpGeneralCreditAvailability } from "../payment/corp-general-credit-availability";
import {
  canPayMaintenanceEntryCost,
  payMaintenanceEntryCost,
} from "../../mechanics/maintenance-state";
import { buildLegalAction } from "../turn/action-builders";
import { afterPassingLastIceWindowContext } from "./windows/after-passing-last-ice-window";
import type { FortPassWindowHost } from "./windows/fort-pass-window-contracts";
import { definitionFor } from "../state/card-server-lookup";

export const POST_PASS_ICE_MOVE =
  "move_rezzed_ice_from_other_fort_to_innermost";

/** Shared factual prerequisites, not an action or a strategic recommendation. */
export function currentPostPassOtherFortIceMove(
  state: GameState,
  sourceId: CardInstanceId,
) {
  const context = afterPassingLastIceWindowContext(state);
  const source = state.cardInstances[sourceId];
  const window =
    source &&
    cardImplementationForDefinitionId(
      source.definitionId,
    )?.fortRunWindows?.find(
      (candidate) => candidate.kind === POST_PASS_ICE_MOVE,
    );
  if (
    !context ||
    state.pendingChoice ||
    !window ||
    !context.server.root.includes(sourceId) ||
    context.run.attackedServerId !== context.server.id ||
    context.run.phase !== "movement" ||
    context.run.successful ||
    !canPayMaintenanceEntryCost(state, sourceId) ||
    corpGeneralCreditAvailability(state) < window.costs[0].amount
  )
    return undefined;
  const targets = state.corp.servers.flatMap((origin) =>
    origin.id === context.server.id
      ? []
      : origin.ice.flatMap((iceId, sourceIceIndex) => {
          const ice = state.cardInstances[iceId];
          return ice &&
            ice.controller === "corp" &&
            ice.rezzed &&
            !ice.maintenance &&
            ice.zone.side === "corp" &&
            ice.zone.zone === "serverIce" &&
            ice.zone.serverId === origin.id &&
            definitionFor(state, iceId).type === "ice"
            ? [{ iceId, sourceIceIndex, origin }]
            : [];
        }),
  );
  return { context, window, targets };
}

/** Only a genuinely passed last ICE opens this pre-success window. */
export function buildPostPassOtherFortIceMoveActions(
  host: FortPassWindowHost,
): LegalAction[] {
  const context = afterPassingLastIceWindowContext(host.state);
  if (!context || host.state.pendingChoice) return [];
  const { run, server, passedIceId } = context;
  if (
    run.attackedServerId !== server.id ||
    run.phase !== "movement" ||
    run.successful
  )
    return [];
  const actions: LegalAction[] = [];
  for (const sourceId of server.root.slice().sort()) {
    const current = currentPostPassOtherFortIceMove(host.state, sourceId);
    if (!current) continue;
    const { window } = current;
    const creditCost = window.costs[0].amount;
    for (const { origin, sourceIceIndex, iceId } of current.targets) {
      const definition = host.cards.definitionFor(sourceId);
      const abilityId = canonicalCapabilityId(
        definition.id,
        window.capabilityKey,
      );
      actions.push(
        buildLegalAction(
          host.state,
          "corp",
          "trigger_ability",
          `${definition.title}: ${host.cards.definitionFor(iceId).title} nach ${server.label} verschieben`,
          sourceId,
          activatedAbilityLegalActionCosts(window, sourceId),
          {
            cardId: sourceId,
            targetCardId: iceId,
            sourceDefinitionId: definition.id,
            sourceServerId: origin.id,
            targetServerId: server.id,
            serverId: server.id,
            sourceIceIndex,
            targetIceIndex: 0,
            passedIceId,
            runId: run.runId,
            fortRunWindowAbility: POST_PASS_ICE_MOVE,
            creditCost,
            cardImplementationCapabilityBindingKind: "card_spec_capability_key",
            cardImplementationAbilityId: abilityId,
            cardImplementationAbilityKey: window.capabilityKey,
          },
          {
            abilityRef: {
              sourceCardInstanceId: sourceId,
              sourceAbilityId: abilityId,
            },
          },
        ),
      );
    }
  }
  return actions;
}

/** The same rule owner serves execution and the private movement projection. */
export function resolvePostPassOtherFortIceMove(
  host: FortPassWindowHost,
  action: LegalAction,
): void {
  if (
    action.side !== "corp" ||
    action.type !== "trigger_ability" ||
    action.timingPoint !== host.state.timingPoint ||
    action.expiresAtStateVersion !== host.state.stateVersion
  )
    throw new Error("post_pass_ice_move_stale_actor_or_window");
  const current = buildPostPassOtherFortIceMoveActions(host).find(
    (offer) => offer.actionId === action.actionId,
  );
  if (
    !current ||
    JSON.stringify(current.costs) !== JSON.stringify(action.costs) ||
    JSON.stringify(current.abilityRef) !== JSON.stringify(action.abilityRef)
  )
    throw new Error("post_pass_ice_move_source_target_or_cost_drift");
  for (const key of [
    "cardId",
    "targetCardId",
    "sourceServerId",
    "targetServerId",
    "serverId",
    "sourceIceIndex",
    "targetIceIndex",
    "passedIceId",
    "runId",
    "fortRunWindowAbility",
    "creditCost",
    "cardImplementationCapabilityBindingKind",
    "cardImplementationAbilityId",
    "cardImplementationAbilityKey",
  ])
    if (current.payload?.[key] !== action.payload?.[key])
      throw new Error(`post_pass_ice_move_binding_drift:${key}`);
  const context = afterPassingLastIceWindowContext(host.state);
  if (!context) throw new Error("post_pass_ice_move_window_closed");
  const sourceId = current.source;
  const iceId = current.payload!.targetCardId as CardInstanceId;
  const origin = host.servers.mustServer(
    String(current.payload!.sourceServerId),
  );
  const creditCost = Number(current.payload!.creditCost);
  // All legality and both costs are checked before the first mutation.
  host.payment.spendCorpCredits(creditCost);
  payMaintenanceEntryCost(host.state, sourceId);
  origin.ice.splice(origin.ice.indexOf(iceId), 1);
  context.server.ice.unshift(iceId);
  host.state.cardInstances[iceId]!.zone = {
    side: "corp",
    zone: "serverIce",
    serverId: context.server.id,
  };
  const run = context.run;
  run.phase = "movement";
  run.position = { kind: "ice", serverId: context.server.id, iceIndex: 0 };
  run.approachedIceId = iceId;
  delete run.encounteredIceId;
  delete run.lastPassedIceId;
  run.brokenSubroutineIndexes = [];
  run.resolvedSubroutineIndexes = [];
  run.ignoredSubroutineIndexes = [];
  // This is a new approach, not a new run or a replay of the old outer layers.
  host.state.activeSide = "runner";
  host.state.timingPoint = "run.jack_out_window";
  action.payload = {
    ...action.payload,
    movedIceCount: 1,
    targetIceIndex: 0,
    corpCreditsAfter: host.state.corp.credits,
    sourceInMaintenance: true,
    serverLabel: context.server.label,
  };
}
