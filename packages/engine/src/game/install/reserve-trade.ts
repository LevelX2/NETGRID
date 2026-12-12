import type {
  CardDefinition,
  CardInstanceId,
  GameState,
  LegalAction,
  PlayerAction,
} from "@netgrid/shared";
import { cardReserveBinding } from "../../ability-engine/card-reserve-facts";
import { cloneGameStateForAction } from "../apply-action-state";
import { runnerReserveTradeInstallActions } from "../legal-actions";
import { selectedChoiceIds } from "../choices/choice-validation";
import { credits } from "../state/economy-mutation";
import { definitionFor } from "../state/card-server-lookup";
import { ensureSpecialZones, removeFromAllZones } from "../state/zone-mutation";
import { installCard, type InstallCardHost } from "./install-card";
import {
  RESERVE_TRADE_CHOICE,
  reserveTradeBinding,
  reserveTradeDueTarget,
} from "./reserve-trade-state";

function sell(state: GameState) {
  const { pending, rule } = reserveTradeBinding(state);
  if (rule.saleCredits === null) throw Error("reserve_trade_sale_disabled");
  removeFromAllZones(state, pending.targetCardId);
  ensureSpecialZones(state).removedFromGame.push(pending.targetCardId);
  state.cardInstances[pending.targetCardId]!.zone = {
    side: "special",
    zone: "removed_from_game",
    visibility: "public",
  };
  return credits(state, "runner", rule.saleCredits, {
    kind: "card_effect",
    sourceCardId: pending.sourceCardId,
    sourceDefinitionId: pending.sourceDefinitionId,
    gainOrdinal: 1,
    reason: "reserve_trade_sale",
  }).creditedAmount;
}

type PaymentOwner = {
  spendRunnerInstallCredits: (
    state: GameState,
    amount: number,
    type: CardDefinition["type"],
    payload?: LegalAction["payload"],
  ) => import("./runner-program-install-payment").RunnerInstallCreditSpendResult;
  openRunnerCostPenaltySupportWindow: (
    state: GameState,
    action: LegalAction,
    amount: number,
    type: CardDefinition["type"],
  ) => boolean;
};
export function openReserveTrade(
  state: GameState,
  sourceId: CardInstanceId,
  payment: PaymentOwner,
): boolean {
  const targetId = reserveTradeDueTarget(state, sourceId);
  if (!targetId) return false;
  if (state.pendingChoice || state.pendingRunnerReserveTrade)
    throw Error("reserve_trade_window_occupied");
  const b = cardReserveBinding(state, targetId)!;
  if (!("saleCredits" in b.rule)) throw Error("reserve_trade_rule_missing");
  const choiceId = `${RESERVE_TRADE_CHOICE}:${sourceId}:${state.stateVersion + 1}`;
  state.pendingRunnerReserveTrade = {
    sourceCardId: sourceId,
    sourceDefinitionId: b.sourceDefinitionId,
    targetCardId: targetId,
    targetDefinitionId: state.cardInstances[targetId]!.definitionId,
    preparedTurnSerial: b.preparedTurnSerial,
    turnSerial: state.turnSerial!,
    originActionId: choiceId,
    stage: "choosing",
  };
  const saleCredits =
    b.rule.saleCredits === null ? null : sell(cloneGameStateForAction(state));
  const actions = runnerReserveTradeInstallActions(state, targetId);
  const targetDefinitionId = state.cardInstances[targetId]!.definitionId;
  const poolCost = (action: LegalAction) => {
    const copy = cloneGameStateForAction(state),
      quote = structuredClone(action);
    const amount = quote.costs.reduce((sum, c) => sum + (c.credits ?? 0), 0);
    const targetType = definitionFor(state, targetId).type;
    return payment.openRunnerCostPenaltySupportWindow(
      copy,
      quote,
      amount,
      targetType,
    )
      ? 0
      : payment.spendRunnerInstallCredits(
          copy,
          amount,
          targetType,
          quote.payload,
        ).normalCreditsSpent;
  };
  state.pendingChoice = {
    choiceId,
    source: RESERVE_TRADE_CHOICE,
    sourceCardInstanceId: sourceId,
    sourceCardDefinitionId: b.sourceDefinitionId,
    presentationKey: "reserve_trade",
    side: "runner",
    kind: "select_option",
    prompt: "Über das Ersatzteil entscheiden",
    minSelections: 1,
    maxSelections: 1,
    stateVersion: state.stateVersion + 1,
    visibility: "public",
    options: [
      ...(saleCredits === null
        ? []
        : [
            {
              id: "sell",
              value: targetId,
              label: "Verkaufen",
              metadata: {
                optionKind: "sell",
                targetDefinitionId,
                creditAmount: saleCredits,
              },
            },
          ]),
      ...actions.map((a) => ({
        id: `install:${a.actionId}`,
        value: targetId,
        label: a.label,
        runnerInstallAction: {
          ...a,
          expiresAtStateVersion: state.stateVersion + 1,
        },
        metadata: {
          optionKind: "install",
          targetDefinitionId,
          installPoolCreditCost: poolCost(a),
          creditCost: a.costs.reduce((sum, c) => sum + (c.credits ?? 0), 0),
        },
      })),
      {
        id: b.rule.retainOnDecline ? "keep" : "return",
        value: targetId,
        label: b.rule.retainOnDecline ? "Liegen lassen" : "Auf die Hand nehmen",
        metadata: {
          optionKind: b.rule.retainOnDecline ? "keep" : "return",
          targetDefinitionId,
        },
      },
    ],
  };
  return true;
}

export function resolveReserveTrade(
  host: InstallCardHost,
  action: LegalAction,
  player: PlayerAction,
) {
  const { state } = host;
  const { pending, rule } = reserveTradeBinding(state);
  const choice = state.pendingChoice;
  const selected = selectedChoiceIds(player.selectedChoices);
  if (
    pending.stage !== "choosing" ||
    choice?.source !== RESERVE_TRADE_CHOICE ||
    choice.sourceCardInstanceId !== pending.sourceCardId ||
    choice.sourceCardDefinitionId !== pending.sourceDefinitionId ||
    choice.stateVersion !== state.stateVersion ||
    action.payload?.choiceId !== choice.choiceId ||
    action.side !== "runner" ||
    player.side !== "runner" ||
    selected.length !== 1
  )
    throw Error("reserve_trade_choice_unbound");
  const option = choice.options.find(
    (o) => o.id === selected[0] && o.value === pending.targetCardId,
  );
  if (!option) throw Error("reserve_trade_option_changed");
  if (option.id === "sell" || option.id === "return" || option.id === "keep") {
    if (
      (option.id === "sell" && rule.saleCredits === null) ||
      (option.id === "keep" && !rule.retainOnDecline) ||
      (option.id === "return" && rule.retainOnDecline)
    )
      throw Error("reserve_trade_result_changed");
    delete state.pendingChoice;
    let gained: number | undefined;
    if (option.id === "sell") gained = sell(state);
    else if (option.id === "return") {
      removeFromAllZones(state, pending.targetCardId);
      state.runner.grip.push(pending.targetCardId);
      const target = state.cardInstances[pending.targetCardId]!;
      target.faceup = false;
      target.rezzed = false;
      target.zone = { side: "runner", zone: "grip" };
    }
    pending.stage = "complete";
    action.payload = {
      ...action.payload,
      programReserveStatus:
        option.id === "sell"
          ? "sold"
          : option.id === "keep"
            ? "kept"
            : "reclaimed",
      programReserveSourceDefinitionId: pending.sourceDefinitionId,
      programReserveTargetDefinitionId: pending.targetDefinitionId,
      ...(gained === undefined ? {} : { reserveTradeCreditsGained: gained }),
    };
    return;
  }
  const install = runnerReserveTradeInstallActions(
    state,
    pending.targetCardId,
  ).find((a) => `install:${a.actionId}` === option.id);
  if (
    !install ||
    !option.runnerInstallAction ||
    JSON.stringify(install.costs) !==
      JSON.stringify(option.runnerInstallAction.costs) ||
    JSON.stringify(install.payload) !==
      JSON.stringify(option.runnerInstallAction.payload)
  )
    throw Error("reserve_trade_install_route_changed");
  delete state.pendingChoice;
  pending.stage = "installing";
  pending.normalInstallActionId = install.actionId;
  install.actionId = action.actionId;
  pending.installAction = structuredClone(install);
  installCard(host, install);
  action.payload = { ...action.payload, ...install.payload };
  action.resolvedEffects = [
    ...(action.resolvedEffects ?? []),
    ...(install.resolvedEffects ?? []),
  ];
}
