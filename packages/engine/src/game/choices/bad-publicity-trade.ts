import type {
  CardDefinitionId,
  CardInstanceId,
  GameState,
  LegalAction,
  PlayerAction,
} from "@netgrid/shared";
import { cardImplementationForDefinitionId } from "../../card-implementations/registry";
import { addCorpActionDebt } from "../turn/turn-basic-execution";
import {
  scoredAgendaPointValue,
  spendCorpAgendaPoints,
} from "../state/corp-agenda-point-cost";
import { credits } from "../state/economy-mutation";
import { selectedChoiceIds } from "./choice-validation";

export const BAD_PUBLICITY_TRADE_SOURCE = "card_effect.bad_publicity_trade";
type Mode = "corp_agenda_points" | "runner_gain_credits";

function maximum(state: GameState, mode: Mode) {
  const maxBp = state.corp.badPublicity;
  if (!Number.isSafeInteger(maxBp) || maxBp < 0)
    throw Error("invalid_bad_publicity");
  if (mode === "runner_gain_credits") return maxBp;
  const available = state.corp.scoreArea.reduce(
    (n, id) => n + scoredAgendaPointValue(state, id),
    state.corpBonusAgendaPoints ?? 0,
  );
  return Math.min(maxBp, available);
}

export function startBadPublicityTrade(
  state: GameState,
  action: LegalAction,
  source: CardInstanceId,
  definition: CardDefinitionId,
  mode: Mode,
) {
  const actor = mode === "corp_agenda_points" ? "corp" : "runner";
  if (
    state.pendingChoice ||
    action.side !== actor ||
    (actor === "corp"
      ? action.type !== "play_operation"
      : action.type !== "play_event")
  )
    throw Error("bad_publicity_trade_timing_invalid");
  const cap = maximum(state, mode);
  const debt =
    actor === "corp"
      ? {
          actionDebtAdded: 1,
          corpActionDebtTotalAfter: addCorpActionDebt(state, {
            amount: 1,
            reason: "voluntary_publicity_exchange",
            source: String(definition),
          }),
        }
      : {};
  const publicPayload = {
    badPublicityTradeSourceDefinitionId: definition,
    badPublicityTradeMode: mode,
    ...debt,
    ...(cap === 0
      ? {
          badPublicityTradeResolved: true,
          badPublicityTradeRemoved: 0,
          badPublicityTradeAgendaPaid: 0,
          badPublicityTradeCreditsGained: 0,
          corpBadPublicityAfter: state.corp.badPublicity,
        }
      : {}),
  };
  if (cap > 0)
    state.pendingChoice = {
      choiceId: `${BAD_PUBLICITY_TRADE_SOURCE}:${source}:${state.stateVersion + 1}`,
      source: BAD_PUBLICITY_TRADE_SOURCE,
      side: actor,
      kind: "select_option",
      sourceCardInstanceId: source,
      sourceCardDefinitionId: definition,
      presentationKey: "bad_publicity_trade_amount",
      prompt: "Anzahl zu entfernender Punkte schlechter Publicity wählen",
      options: Array.from({ length: cap + 1 }, (_, amount) => ({
        id: `amount_${amount}`,
        value: amount,
        label: String(amount),
      })),
      minSelections: 1,
      maxSelections: 1,
      stateVersion: state.stateVersion + 1,
      visibility: "public",
    };
  action.payload = { ...action.payload, ...publicPayload };
  return { publicPayload };
}

export function resolveBadPublicityTrade(
  state: GameState,
  action: LegalAction,
  player: PlayerAction,
) {
  const choice = state.pendingChoice,
    source = choice?.sourceCardInstanceId,
    definition = choice?.sourceCardDefinitionId;
  const instance =
    source === undefined ? undefined : state.cardInstances[source];
  const bindings =
    (definition === undefined
      ? undefined
      : cardImplementationForDefinitionId(definition)
    )?.abilities?.flatMap((a) =>
      a.kind === "on_play"
        ? a.effects.filter((e) => e.kind === "trade_bad_publicity")
        : [],
    ) ?? [];
  const effect = bindings.length === 1 ? bindings[0] : undefined;
  const picked = selectedChoiceIds(player.selectedChoices);
  const option = choice?.options.find((o) => o.id === picked[0]);
  const amount = option?.value;
  const side = effect?.mode === "corp_agenda_points" ? "corp" : "runner";
  if (
    !choice ||
    choice.source !== BAD_PUBLICITY_TRADE_SOURCE ||
    !effect ||
    !instance ||
    !source ||
    definition === undefined ||
    instance.definitionId !== definition ||
    instance.zone.side !== side ||
    instance.zone.zone !== (side === "corp" ? "archives" : "heap") ||
    choice.side !== side ||
    action.side !== side ||
    player.side !== side ||
    choice.stateVersion !== state.stateVersion ||
    player.selectedChoices?.choiceId !== choice.choiceId ||
    picked.length !== 1 ||
    typeof amount !== "number" ||
    !Number.isSafeInteger(amount) ||
    amount < 0 ||
    option?.id !== `amount_${amount}` ||
    amount > maximum(state, effect.mode)
  )
    throw Error("bad_publicity_trade_selection_invalid");
  const before = state.corp.badPublicity;
  const paid =
    side === "corp" && amount > 0
      ? spendCorpAgendaPoints(state, amount)
      : undefined;
  state.corp.badPublicity = before - amount;
  const gain =
    side === "runner" && amount > 0
      ? credits(state, "runner", 3 * amount, {
          kind: "card_effect",
          sourceCardId: source,
          sourceDefinitionId: definition,
          gainOrdinal: 1,
          reason: "bad_publicity_trade",
        })
      : undefined;
  delete state.pendingChoice;
  action.payload = {
    ...action.payload,
    badPublicityTradeSourceDefinitionId: definition,
    badPublicityTradeMode: effect.mode,
    badPublicityTradeResolved: true,
    badPublicityTradeRemoved: amount,
    badPublicityTradeAgendaPaid: paid?.paidPoints ?? 0,
    badPublicityTradeCreditsGained: gain?.creditedAmount ?? 0,
    corpBadPublicityBefore: before,
    corpBadPublicityAfter: state.corp.badPublicity,
    ...(paid?.spentAgendaDefinitionIds.length
      ? { spentAgendaDefinitionIds: paid.spentAgendaDefinitionIds.join(",") }
      : {}),
  };
}
