import { engineCardByDefinitionId } from "@netgrid/cards/engine";
import type {
  CardDefinitionId,
  CardInstanceId,
  GameState,
  LegalAction,
  PlayerAction,
} from "@netgrid/shared";
import { selectedChoiceIds } from "../choices/choice-validation";
import { definitionFor } from "../state/card-server-lookup";

export const TERRITORY_UPKEEP = "runner_start.territory_upkeep";

export function runnerTerritoryRule(
  definitionId: CardDefinitionId | undefined,
) {
  return definitionId === undefined
    ? undefined
    : engineCardByDefinitionId(definitionId)?.engine.runnerTerritory;
}
export function isRunnerTerritory(state: GameState, cardId: CardInstanceId) {
  return (
    runnerTerritoryRule(state.cardInstances[cardId]?.definitionId)
      ?.immuneToCorpTrash === true
  );
}
function upkeep(state: GameState, id: CardInstanceId) {
  const c = state.cardInstances[id];
  if (
    !c?.faceup ||
    c.controller !== "runner" ||
    !state.runner.rig.resources.includes(id)
  )
    return;
  return runnerTerritoryRule(c.definitionId)?.upkeepCredits;
}
export function territoryUpkeepDue(state: GameState, id: CardInstanceId) {
  return (upkeep(state, id) ?? 0) > 0;
}
export function openTerritoryUpkeep(state: GameState, id: CardInstanceId) {
  const price = upkeep(state, id);
  if (price === undefined) return false;
  if (
    state.activeSide !== "runner" ||
    state.timingPoint !== "runner_action.main" ||
    state.pendingChoice
  )
    throw Error("territory_upkeep_timing_unbound");
  state.pendingChoice = {
    choiceId: `territory_upkeep_${state.stateVersion + 1}`,
    side: "runner",
    source: TERRITORY_UPKEEP,
    kind: "select_option",
    sourceCardInstanceId: id,
    sourceCardDefinitionId: definitionFor(state, id).id,
    prompt: "Unterhalt zahlen oder Territorium trashen?",
    presentationKey: "runner_territory_upkeep",
    stateVersion: state.stateVersion + 1,
    visibility: "public",
    minSelections: 1,
    maxSelections: 1,
    options: [
      ...(state.runner.credits >= price
        ? [
            {
              id: "pay",
              label: `Zahle ${price} Credits`,
              value: "pay",
              metadata: { creditCost: price },
            },
          ]
        : []),
      {
        id: "trash",
        label: "Territorium trashen",
        value: "trash",
        metadata: { creditCost: price },
      },
    ],
  };
  return true;
}
export function resolveTerritoryUpkeep(
  state: GameState,
  action: LegalAction,
  player: PlayerAction,
  trash: (state: GameState, id: CardInstanceId, action: LegalAction) => void,
) {
  const c = state.pendingChoice;
  const id = c?.sourceCardInstanceId;
  const price = id === undefined ? undefined : upkeep(state, id);
  const [chosen] = selectedChoiceIds(player.selectedChoices);
  if (
    c?.source !== TERRITORY_UPKEEP ||
    c.stateVersion !== state.stateVersion ||
    c.choiceId !== action.payload?.choiceId ||
    !id ||
    price === undefined ||
    c.sourceCardDefinitionId !== definitionFor(state, id).id ||
    action.side !== "runner" ||
    player.side !== "runner" ||
    state.activeSide !== "runner" ||
    !state.runnerTurnFlags?.runnerStartOfTurnResolvedSourceIds?.includes(id) ||
    !c.options.some(
      (o) => o.id === chosen && o.metadata?.creditCost === price,
    ) ||
    (chosen !== "pay" && chosen !== "trash") ||
    (chosen === "pay" && state.runner.credits < price)
  )
    throw Error("territory_upkeep_offer_unbound");
  delete state.pendingChoice;
  if (chosen === "pay") state.runner.credits -= price;
  else trash(state, id, action);
  action.payload = {
    ...action.payload,
    sourceDefinitionId: c.sourceCardDefinitionId,
    territoryUpkeepResult: chosen === "pay" ? "paid" : "trashed",
    territoryUpkeepCreditsPaid: chosen === "pay" ? price : 0,
    territoryUpkeepPrice: price,
  };
}
