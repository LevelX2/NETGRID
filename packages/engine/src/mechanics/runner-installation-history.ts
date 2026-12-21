import type {
  CardDefinition,
  CardInstanceId,
  GameState,
} from "@netgrid/shared";
import { addTemporaryBreakerStrengthModifierUntilEndOfTurn } from "../game/state/temporary-breaker-strength";
import { isInstalledRunnerCard } from "./maintenance-state";
import { requireRunnerTurnRunHistory } from "./runner-turn-run-history";
import { cardImplementationForDefinitionId } from "../card-implementations/registry";

/** Called once placement and payment completed, before any on-install effects. */
export function recordRunnerInstallation(
  state: GameState,
  cardId: CardInstanceId,
  definition: CardDefinition,
): void {
  if (
    definition.side !== "runner" ||
    !["program", "hardware", "resource"].includes(definition.type)
  )
    return;
  const instance = state.cardInstances[cardId];
  if (
    !instance ||
    instance.definitionId !== definition.id ||
    instance.controller !== "runner" ||
    !isInstalledRunnerCard(state, cardId)
  )
    throw new Error("runner_installation_history_source_invalid");
  const turnSerial = state.turnSerial;
  if (!Number.isSafeInteger(turnSerial) || turnSerial! < 0)
    throw new Error("runner_installation_history_turn_missing");
  if (state.runnerInstalledCardTypesThisTurn?.turnSerial !== turnSerial)
    state.runnerInstalledCardTypesThisTurn = {
      turnSerial: turnSerial!,
      cardTypes: [],
    };
  const types = state.runnerInstalledCardTypesThisTurn!.cardTypes;
  const type = definition.type as (typeof types)[number];
  if (!types.includes(type)) types.push(type);
  types.sort();
  for (const id of state.runner.rig.programs) {
    const source = state.cardInstances[id];
    if (
      !source ||
      source.controller !== "runner" ||
      !source.faceup ||
      !source.rezzed ||
      source.maintenance ||
      !isInstalledRunnerCard(state, id)
    )
      continue;
    const implementation = cardImplementationForDefinitionId(
      source.definitionId,
    );
    for (const modifier of implementation?.modifiers ?? []) {
      if (
        modifier.kind !== "icebreaker_strength" ||
        modifier.target !== "source_active_installed_icebreaker" ||
        modifier.condition.kind !== "installed_card_this_turn" ||
        !modifier.condition.triggerPerInstallation ||
        modifier.condition.cardType !== type
      )
        continue;
      addTemporaryBreakerStrengthModifierUntilEndOfTurn(state, {
        sourceCardInstanceId: id,
        targetBreakerId: id,
        amount: modifier.amount,
      });
    }
  }
}

/** All installation callers deliver the same immediate pre-move origin.
 * A turn-wide receipt prevents late sources from receiving another first event. */
export function recordRunnerReinstallation(
  state: GameState,
  cardId: CardInstanceId,
  definition: CardDefinition,
  origin: {
    cardId: CardInstanceId;
    definitionId: number;
    turnSerial: number;
    stateVersion: number;
    origin: "heap" | "spare_parts" | "grip" | "other";
  },
): void {
  if (
    origin.cardId !== cardId ||
    origin.definitionId !== definition.id ||
    origin.turnSerial !== state.turnSerial ||
    origin.stateVersion !== state.stateVersion ||
    !isInstalledRunnerCard(state, cardId)
  )
    throw Error("runner_reinstallation_completion_binding_invalid");
  if (
    origin.origin === "grip" &&
    definition.type === "program" &&
    definition.side === "runner" &&
    state.cardInstances[cardId]?.controller === "runner" &&
    requireRunnerTurnRunHistory(state).current !== null
  )
    state.firstRunnerGripProgramInstallTurnSerial = origin.turnSerial;
  if (
    state.cardInstances[cardId]?.controller !== "runner" ||
    definition.side !== "runner" ||
    !["program", "hardware"].includes(definition.type) ||
    requireRunnerTurnRunHistory(state).current === null ||
    (origin.origin !== "heap" && origin.origin !== "spare_parts")
  )
    return;
  if (state.firstRunnerReinstallationThisTurn?.turnSerial === state.turnSerial)
    return;
  state.firstRunnerReinstallationThisTurn = {
    turnSerial: origin.turnSerial,
    stateVersion: origin.stateVersion,
    targetCardId: cardId,
    targetDefinitionId: definition.id,
    origin: origin.origin,
  };
  const remaining = Object.values(state.cardInstances)
    .filter(
      (card) =>
        card.controller === "runner" &&
        card.faceup &&
        card.rezzed &&
        !card.maintenance &&
        isInstalledRunnerCard(state, card.instanceId),
    )
    .sort((a, b) =>
      a.instanceId < b.instanceId ? -1 : a.instanceId > b.instanceId ? 1 : 0,
    )
    .flatMap((card) => {
      const reward = cardImplementationForDefinitionId(
        card.definitionId,
      )?.runnerInstallationReward;
      return reward
        ? [
            {
              sourceCardId: card.instanceId,
              sourceDefinitionId: card.definitionId,
              amount: reward.effect.amount,
            },
          ]
        : [];
    });
  if (!remaining.length) return;
  if (state.pendingRunnerInstallationRewards)
    throw Error("runner_installation_reward_window_occupied");
  state.pendingRunnerInstallationRewards = {
    turnSerial: origin.turnSerial,
    targetCardId: cardId,
    returnActiveSide: state.activeSide,
    remaining,
  };
}

/** A completed receipt remains true after either the installed card or its carrier leaves. */
export function runnerInstalledProgramOrHardwareThisTurn(
  state: GameState,
): boolean {
  const turnSerial = state.turnSerial;
  if (!Number.isSafeInteger(turnSerial) || turnSerial! < 0)
    throw Object.assign(
      new Error("Die Zugbindung der Installationshistorie fehlt."),
      {
        code: "runner_installation_turn_missing",
        owner: "runnerInstalledProgramOrHardwareThisTurn",
      },
    );
  return (
    runnerInstalledCardTypeThisTurn(state, "program") ||
    runnerInstalledCardTypeThisTurn(state, "hardware")
  );
}

export function runnerInstalledCardTypeThisTurn(
  state: GameState,
  cardType: NonNullable<
    GameState["runnerInstalledCardTypesThisTurn"]
  >["cardTypes"][number],
): boolean {
  const history = state.runnerInstalledCardTypesThisTurn;
  return (
    history !== undefined &&
    history.turnSerial === state.turnSerial &&
    history.cardTypes.includes(cardType)
  );
}
