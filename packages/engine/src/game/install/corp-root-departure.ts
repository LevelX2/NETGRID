import { returnActingSide } from "../../mechanics/acting-side";
import type {
  CardInstanceId,
  GameState,
  LegalAction,
  PlayerAction,
} from "@netgrid/shared";
import { cardImplementationForDefinitionId } from "../../card-implementations/registry";
import { definitionFor } from "../state/card-server-lookup";
import { discardHandCard } from "../state/zone-mutation";
import { selectedChoiceIds } from "../choices/choice-validation";
import { drawCorpCardsForAction } from "../hidden-zone/corp-draw-public-result";

export const CORP_ROOT_DEPARTURE_DISCARD = "corp.root_departure_discard";
type Receipt = NonNullable<GameState["pendingCorpRootDepartures"]>[number];

export function corpRootDepartureQuote(
  state: GameState,
  id: CardInstanceId,
  cause: Receipt["cause"],
): Receipt | undefined {
  const card = state.cardInstances[id];
  if (
    !card?.rezzed ||
    card.maintenance ||
    card.zone.side !== "corp" ||
    card.zone.zone !== "serverRoot"
  )
    return undefined;
  const rule = cardImplementationForDefinitionId(card.definitionId)?.lifecycle
    ?.on_corp_root_departure;
  if (!rule) return undefined;
  const multiplier =
    cause === "overwrite"
      ? rule.drawPerAdvancementOnOverwrite
      : rule.discardPerAdvancementOnRunnerTrash;
  const advancement = card.advancementCounters;
  const amount = advancement * multiplier;
  if (
    !Number.isSafeInteger(advancement) ||
    advancement < 0 ||
    !Number.isSafeInteger(multiplier) ||
    multiplier <= 0 ||
    !Number.isSafeInteger(amount)
  )
    throw Error("corp_root_departure_amount_invalid");
  return {
    sourceCardId: id,
    sourceDefinitionId: card.definitionId,
    cause,
    advancement,
    amount,
  };
}

export function recordCorpRootDeparture(
  state: GameState,
  id: CardInstanceId,
  cause: Receipt["cause"],
): void {
  const quote = corpRootDepartureQuote(state, id, cause);
  if (quote) (state.pendingCorpRootDepartures ??= []).push(quote);
}

/** Drain only once the initiating action has finished its atomic board movement. */
export function advanceCorpRootDepartures(
  state: GameState,
  action: LegalAction,
): void {
  if (state.winner) {
    delete state.pendingCorpRootDepartures;
    return;
  }
  while (!state.pendingChoice && state.pendingCorpRootDepartures?.length) {
    const receipt = state.pendingCorpRootDepartures[0]!;
    assertAlreadyDeparted(state, receipt);
    if (receipt.cause === "overwrite") {
      removeReceipt(state);
      append(action, receipt, "overwrite", receipt.amount);
      if (receipt.amount)
        drawCorpCardsForAction(state, action, receipt.amount, receipt);
      if (state.winner) {
        delete state.pendingCorpRootDepartures;
        return;
      }
      continue;
    }
    const count = Math.min(state.corp.hq.length, receipt.amount);
    if (!count) {
      append(action, receipt, "discard_completed", 0);
      removeReceipt(state);
      continue;
    }
    if (receipt.resumeSide) throw Error("corp_root_departure_choice_missing");
    receipt.resumeSide = state.activeSide;
    state.activeSide = "corp";
    const version = state.stateVersion + 1;
    state.pendingChoice = {
      choiceId: `corp_root_departure_discard_${version}`,
      side: "corp",
      source: CORP_ROOT_DEPARTURE_DISCARD,
      sourceCardInstanceId: receipt.sourceCardId,
      sourceCardDefinitionId: receipt.sourceDefinitionId,
      kind: "select_cards",
      visibility: "hidden_info_barrier",
      presentationKey: "corp_root_departure_discard",
      prompt: `Wirf ${count} Karten aus HQ ab`,
      options: state.corp.hq.map((id, index) => ({
        id: `hq_${index + 1}`,
        value: id,
        label: definitionFor(state, id).title,
        publicLabel: "Karte aus HQ",
      })),
      minSelections: count,
      maxSelections: count,
      stateVersion: version,
    };
    append(action, receipt, "discard_offered", count);
  }
}

export function resolveCorpRootDepartureDiscard(
  state: GameState,
  action: LegalAction,
  input: PlayerAction,
): void {
  const receipt = state.pendingCorpRootDepartures?.[0];
  const choice = state.pendingChoice;
  if (
    !receipt ||
    receipt.cause !== "runner_trash" ||
    !receipt.resumeSide ||
    choice?.source !== CORP_ROOT_DEPARTURE_DISCARD ||
    choice.side !== "corp" ||
    action.side !== "corp" ||
    choice.sourceCardInstanceId !== receipt.sourceCardId ||
    choice.sourceCardDefinitionId !== receipt.sourceDefinitionId ||
    choice.stateVersion !== state.stateVersion
  )
    throw Error("corp_root_departure_discard_unbound");
  assertAlreadyDeparted(state, receipt);
  const expected = Math.min(state.corp.hq.length, receipt.amount);
  const selected = selectedChoiceIds(input.selectedChoices);
  if (
    expected !== choice.minSelections ||
    expected !== choice.maxSelections ||
    selected.length !== expected ||
    new Set(selected).size !== expected
  )
    throw Error("corp_root_departure_discard_count_invalid");
  const ids = selected.map((selection) => {
    const opt = choice.options.find(
      (o) => o.id === selection && o.selectable !== false,
    );
    if (typeof opt?.value !== "string" || !state.corp.hq.includes(opt.value))
      throw Error("corp_root_departure_hq_selection_invalid");
    return opt.value;
  });
  if (new Set(ids).size !== ids.length)
    throw Error("corp_root_departure_duplicate_hq_selection");
  ids.forEach((id) => discardHandCard(state, "corp", id));
  append(action, receipt, "discard_completed", ids.length);
  delete state.pendingChoice;
  returnActingSide(state, receipt.resumeSide);
  removeReceipt(state);
}

function assertAlreadyDeparted(state: GameState, receipt: Receipt): void {
  const card = state.cardInstances[receipt.sourceCardId];
  if (
    !card ||
    card.definitionId !== receipt.sourceDefinitionId ||
    card.zone.side !== "corp" ||
    card.zone.zone !== "archives" ||
    !card.faceup
  )
    throw Error("corp_root_departure_source_not_public_archives");
}
function removeReceipt(state: GameState): void {
  state.pendingCorpRootDepartures?.shift();
  if (!state.pendingCorpRootDepartures?.length)
    delete state.pendingCorpRootDepartures;
}
function append(
  action: LegalAction,
  r: Receipt,
  reason: string,
  amount: number,
): void {
  (action.resolvedEffects ??= []).push({
    effectId: `corp_root_departure.${r.sourceCardId}.${action.expiresAtStateVersion}.${reason}`,
    kind: "corp_root_departure",
    visibility: "public",
    side: "corp",
    sourceDefinitionId: r.sourceDefinitionId,
    amount,
    reason,
    advancementCounterCount: r.advancement,
  });
}
