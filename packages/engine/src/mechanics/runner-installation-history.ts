import type {
  CardDefinition,
  CardInstanceId,
  GameState,
} from "@netgrid/shared";
import { isInstalledRunnerCard } from "./maintenance-state";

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
