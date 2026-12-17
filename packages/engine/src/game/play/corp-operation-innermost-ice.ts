import type {
  CardDefinition,
  CardInstanceId,
  GameState,
  LegalAction,
} from "@netgrid/shared";
import { definitionFor } from "../state/card-server-lookup";
import { canInstallCorpIceInServer } from "../install/corp-ice-install-restrictions";
import { corpGeneralCreditAvailability } from "../payment/corp-general-credit-availability";
import { fixedPlayCostCredits } from "../payment/play-cost";
import { serverChoiceDisplayLabel } from "../view/server-view";
type BuildOperationAction = (
  state: GameState,
  side: "corp",
  type: "play_operation",
  label: string,
  source: LegalAction["source"],
  costs: LegalAction["costs"],
  payload?: LegalAction["payload"],
) => LegalAction;

export function innermostHqIcePlacementTargets(state: GameState) {
  return state.corp.hq.flatMap((iceId) => {
    const card = state.cardInstances[iceId];
    if (!card || card.controller !== "corp" || card.zone.zone !== "hq")
      return [];
    const definition = definitionFor(state, iceId);
    return state.corp.servers
      .filter((s) => canInstallCorpIceInServer(definition, s))
      .map((server) => ({
        iceId,
        serverId: server.id,
        title: definition.title,
        iceDefinitionId: definition.id,
        boundIceOrder: server.ice.join(","),
        serverLabel: serverChoiceDisplayLabel(state, server.id),
      }));
  });
}

export function innermostHqIceOperationActions(
  state: GameState,
  build: BuildOperationAction,
  source: CardInstanceId,
  definition: CardDefinition,
): LegalAction[] {
  const price = fixedPlayCostCredits(definition);
  if (state.corp.clicks < 1 || corpGeneralCreditAvailability(state) < price)
    return [];
  return innermostHqIcePlacementTargets(state).map((target) => {
    const result = build(
      state,
      "corp",
      "play_operation",
      `${definition.title}: ${target.serverLabel}, innen`,
      source,
      [{ clicks: 1, credits: price }],
      {
        cardId: source,
        corpUtilityAbility: "install_hq_ice_innermost_without_install_costs",
        operationInnermostIcePrivateId: target.iceId,
        operationInnermostIcePrivateDefinitionId: target.iceDefinitionId,
        serverId: target.serverId,
        operationInnermostIceServerId: target.serverId,
        operationInnermostIceBoundOrder: target.boundIceOrder,
        operationInnermostIcePosition: 1,
        operationInnermostIceInstallCostPaid: 0,
      },
    );
    result.actionId += `:${target.iceId}:${target.serverId}`;
    result.visibility = "private_to_actor";
    return result;
  });
}

export function bindInnermostHqIceOperation(
  state: GameState,
  definition: CardDefinition,
  action: LegalAction,
) {
  const installed = innermostHqIcePlacementTargets(state).find(
    (t) =>
      t.iceId === action.payload?.operationInnermostIcePrivateId &&
      t.serverId === action.payload?.operationInnermostIceServerId &&
      t.boundIceOrder === action.payload?.operationInnermostIceBoundOrder &&
      t.iceDefinitionId ===
        action.payload?.operationInnermostIcePrivateDefinitionId,
  );
  if (
    !installed ||
    action.side !== "corp" ||
    action.type !== "play_operation" ||
    state.cardInstances[action.source]?.definitionId !== definition.id ||
    !state.corp.archives.includes(action.source) ||
    action.payload?.operationInnermostIcePosition !== 1 ||
    action.payload.operationInnermostIceInstallCostPaid !== 0
  )
    throw Error("innermost_hq_ice_operation_stale");
  return installed;
}
