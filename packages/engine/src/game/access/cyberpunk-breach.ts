import { runnerTrashBlockedInFort } from "../run/fort-trash-protection";
import type {
  CardDefinitionId,
  CardInstanceId,
  GameState,
  LegalAction,
  ServerId,
} from "@netgrid/shared";
import { CARD_DEFINITIONS_BY_ID } from "../../card-definitions";

type ActiveRun = NonNullable<GameState["run"]>;

export function countCyberpunkBreachCrew(
  state: GameState,
  subtype: "cop" | "tech" | "solo",
): number {
  return state.runner.rig.resources.filter((id) => {
    const card = state.cardInstances[id];
    if (
      !card?.faceup ||
      card.controller !== "runner" ||
      card.zone.side !== "runner" ||
      card.zone.zone !== "rig"
    )
      return false;
    const definition = CARD_DEFINITIONS_BY_ID[card.definitionId];
    return (
      definition?.type === "resource" &&
      definition.subtypes?.includes("cyberpunk") &&
      definition.subtypes.includes(subtype)
    );
  }).length;
}

/** Freeze the number of relevant resources at the actual, unreplaced breach. */
export function commitCyberpunkBreach(
  state: GameState,
  run: ActiveRun,
  serverId: Exclude<ServerId, "new_remote">,
  action?: LegalAction,
) {
  const grant = run.cyberpunkBreach;
  if (
    !grant ||
    run.breach ||
    run.attackedServerId !== grant.serverId ||
    serverId !== grant.serverId
  )
    return;
  if (grant.accessBonus !== undefined)
    throw Error("cyberpunk_breach_already_bound");
  grant.accessBonus = countCyberpunkBreachCrew(state, grant.accessSubtype);
  grant.initialFreeTrashes = countCyberpunkBreachCrew(state, "solo");
  grant.freeTrashesRemaining = grant.initialFreeTrashes;
  run.accessCount = (run.accessCount ?? 1) + grant.accessBonus;
  if (action)
    action.payload = {
      ...action.payload,
      cyberpunkBreachSource: grant.sourceDefinitionId,
      cyberpunkBreachAccessBonus: grant.accessBonus,
      cyberpunkBreachFreeTrashes: grant.freeTrashesRemaining,
    };
}

export function currentCyberpunkBreachTrash(state: GameState) {
  const run = state.run;
  const grant = run?.cyberpunkBreach;
  const breach = run?.breach;
  const targetId = run?.accessedCardId;
  const entry = breach?.queue[breach.currentIndex];
  if (
    !run ||
    !grant ||
    !breach ||
    !entry ||
    !targetId ||
    runnerTrashBlockedInFort(state, targetId) ||
    (grant.freeTrashesRemaining ?? 0) <= 0 ||
    !run.successful ||
    run.attackedServerId !== grant.serverId ||
    breach.serverId !== grant.serverId ||
    entry.cardInstanceId !== targetId ||
    entry.zone === "archives"
  )
    return undefined;
  return {
    targetId,
    sourceDefinitionId: grant.sourceDefinitionId,
    freeTrashesRemaining: grant.freeTrashesRemaining!,
  };
}

type CurrentGrant = NonNullable<ReturnType<typeof currentCyberpunkBreachTrash>>;

export function requireCyberpunkBreachTrash(
  state: GameState,
  action: LegalAction,
  target: CardInstanceId,
): CurrentGrant {
  const offer = currentCyberpunkBreachTrash(state);
  if (
    !offer ||
    action.side !== "runner" ||
    action.type !== "trash_accessed_card" ||
    action.source !== offer.targetId ||
    target !== offer.targetId ||
    action.expiresAtStateVersion !== state.stateVersion ||
    action.costs.some((c) => (c.credits ?? 0) !== 0) ||
    action.payload?.accessTrashCostOverride !== 0 ||
    action.payload.freeAccessTrash !== true ||
    action.payload.cyberpunkBreachTrashSource !== offer.sourceDefinitionId ||
    action.payload.cyberpunkBreachFreeTrashes !== offer.freeTrashesRemaining
  )
    throw Error("cyberpunk_breach_trash_unbound");
  return offer;
}

export function recordCyberpunkBreachTrash(
  state: GameState,
  action: LegalAction,
  offer: CurrentGrant,
  targetDefinitionId: CardDefinitionId,
) {
  const grant = state.run?.cyberpunkBreach;
  if (!grant || grant.freeTrashesRemaining !== offer.freeTrashesRemaining)
    throw Error("cyberpunk_breach_trash_budget_changed");
  grant.freeTrashesRemaining = offer.freeTrashesRemaining - 1;
  action.payload = {
    ...action.payload,
    cyberpunkBreachTrashSource: grant.sourceDefinitionId,
    cyberpunkBreachFreeTrashes: grant.freeTrashesRemaining,
    cyberpunkBreachTrashedDefinitionId: targetDefinitionId,
  };
}
