import { actionCreditCost } from "../../mechanics/action-cost";
import type {
  CardDefinition,
  CardInstanceId,
  GameState,
  LegalAction,
} from "@netgrid/shared";
import {
  derezInstalledCorpIce,
  canDerezInstalledCorpIce,
} from "../../mechanics/corp-ice-derez";
import { cardImplementationForDefinitionId } from "../../card-implementations/registry";
import { rezCostForCard } from "../payment/corp-rez-cost";
import { definitionFor } from "../state/card-server-lookup";
import { ensureRunnerTurnFlags } from "../state/turn-flags-counters";

export function namedIceDerezRule(definition: CardDefinition) {
  const effect = cardImplementationForDefinitionId(
    definition.id,
  )?.runnerEventTargetedEffect;
  return effect?.kind === "temporarily_derez_rezzed_ice_by_title"
    ? effect
    : undefined;
}

function publicIceSlot(state: GameState, target: CardInstanceId) {
  const server = state.corp.servers.find(({ ice }) => ice.includes(target));
  if (!server) throw Error("named_ice_derez_target_not_installed");
  return {
    targetServerId: server.id,
    targetIcePosition: server.ice.indexOf(target),
  };
}

export function namedIceDerezOffers(
  state: GameState,
  afterBaseCredits: number,
) {
  if (
    state.activeSide !== "runner" ||
    state.run ||
    state.runnerTurnFlags?.successfulHqRunThisTurn !== true
  )
    return [];
  return state.corp.servers.flatMap(({ ice }) =>
    ice
      .filter((id) => canDerezInstalledCorpIce(state, id))
      .flatMap((target) => {
        const rezCost = rezCostForCard(state, target);
        if (rezCost > afterBaseCredits || rezCost > state.runner.credits)
          return [];
        const definition = definitionFor(state, target);
        const copies = state.corp.servers.flatMap((server) =>
          server.ice.filter(
            (id) =>
              canDerezInstalledCorpIce(state, id) &&
              definitionFor(state, id).title === definition.title,
          ),
        );
        return [
          {
            target,
            definitionId: definition.id,
            title: definition.title,
            rezCost,
            copies,
            ...publicIceSlot(state, target),
          },
        ];
      }),
  );
}

export function boundNamedIceDerezPrice(
  state: GameState,
  definition: CardDefinition,
  action: LegalAction,
  afterBaseCredits: number,
): number | undefined {
  if (!namedIceDerezRule(definition)) return undefined;
  const offer = namedIceDerezOffers(state, afterBaseCredits).find(
    ({ target }) => target === action.payload?.targetCardId,
  );
  if (
    !offer ||
    action.side !== "runner" ||
    action.costs.length !== 2 ||
    action.costs[0]?.clicks !== 1 ||
    state.runner.clicks < 1 ||
    action.costs[1]?.credits !== offer.rezCost ||
    action.payload?.namedIceDerezAdditionalCredits !== offer.rezCost ||
    action.payload?.targetCardDefinitionId !== offer.definitionId ||
    action.payload?.targetServerId !== offer.targetServerId ||
    action.payload?.targetIcePosition !== offer.targetIcePosition ||
    action.payload?.namedIceDerezMatchingCount !== offer.copies.length
  )
    throw Error("named_ice_derez_offer_no_longer_valid");
  return offer.rezCost;
}

export function resolveNamedIceDerez(
  state: GameState,
  definition: CardDefinition,
  action: LegalAction,
) {
  const id = action.payload?.targetCardId;
  if (
    typeof id !== "string" ||
    !canDerezInstalledCorpIce(state, id) ||
    action.side !== "runner" ||
    state.runnerTurnFlags?.successfulHqRunThisTurn !== true
  )
    throw Error("named_ice_derez_resolution_invalid");
  const title = definitionFor(state, id).title;
  const flags = ensureRunnerTurnFlags(state);
  const receipts = [];
  for (const target of state.corp.servers.flatMap(({ ice }) => ice)) {
    if (
      !canDerezInstalledCorpIce(state, target) ||
      definitionFor(state, target).title !== title
    )
      continue;
    const targetDefinitionId = definitionFor(state, target).id;
    const slot = publicIceSlot(state, target);
    receipts.push({ ...slot, targetDefinitionId });
    (flags.temporaryNamedIceDerez ??= []).push({
      target,
      targetDefinitionId,
      sourceDefinitionId: definition.id,
    });
    derezInstalledCorpIce(state, target);
  }
  action.payload = {
    ...action.payload,
    namedIceDerezSourceDefinitionId: definition.id,
    namedIceDerezReceiptsJson: JSON.stringify(receipts),
    namedIceDerezCreditsPaidTotal: actionCreditCost(action),
    runnerCreditsAfter: state.runner.credits,
  };
}
