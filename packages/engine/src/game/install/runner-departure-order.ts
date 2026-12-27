import type {
  GameState,
  LegalAction,
  PlayerAction,
  CardInstanceId,
} from "@netgrid/shared";
import { selectedChoiceIds } from "../choices/choice-validation";
import { definitionFor } from "../state/card-server-lookup";
import { appendRunnerOwnDepartureDamageReceipts } from "../damage/runner-own-departure-damage-receipts";

export type ResolveDeparturePayment = (
  state: GameState,
  action: LegalAction,
  id: CardInstanceId,
) => void;

/** Finish both packets of a selected source before offering another order. */
export function nextDepartureEffect(
  state: GameState,
  action: LegalAction,
  pay?: ResolveDeparturePayment,
) {
  const pending = state.pendingRunnerDeparturePayments;
  if (!pending) return "damage";
  const payment = pending.sources[0];
  if (!payment) throw Error("runner_departure_payment_missing");
  const damage = state.pendingRunnerOwnDepartureDamage?.[0];
  if (damage && damage.nextPacket === 0 && !pending.next) {
    const version = state.stateVersion + 1;
    state.activeSide = "runner";
    state.pendingChoice = {
      choiceId: `runner_departure_order_${version}`,
      stateVersion: version,
      side: "runner",
      source: "runner.departure_order",
      presentationKey: "runner_departure_order",
      kind: "select_option",
      visibility: "public",
      minSelections: 1,
      maxSelections: 1,
      prompt: "Welche Abgangsfolge soll zuerst eintreten?",
      options: [
        {
          id: "payment",
          value: payment.sourceDefinitionId,
          label: definitionFor(state, payment.sourceCardId).title,
        },
        {
          id: "damage",
          value: damage.sourceDefinitionId,
          label: definitionFor(state, damage.sourceCardId).title,
        },
      ],
    };
    return "wait";
  }
  const next = pending.next;
  delete pending.next;
  if (damage && next !== "payment") return "damage";
  if (
    !pay ||
    state.cardInstances[payment.sourceCardId]?.definitionId !==
      payment.sourceDefinitionId
  )
    throw Error("runner_departure_payment_unbound");
  pending.sources.shift();
  if (!pending.sources.length) delete state.pendingRunnerDeparturePayments;
  appendRunnerOwnDepartureDamageReceipts(state, action);
  pay(state, action, payment.sourceCardId);
  return "payment";
}

export function resolveDepartureOrder(
  state: GameState,
  playerAction: PlayerAction,
) {
  const [id] = selectedChoiceIds(playerAction.selectedChoices);
  const payment = state.pendingRunnerDeparturePayments;
  const damage = state.pendingRunnerOwnDepartureDamage?.[0];
  if (
    !payment ||
    !damage ||
    payment.next ||
    damage.nextPacket !== 0 ||
    state.pendingChoice?.side !== "runner" ||
    playerAction.side !== "runner" ||
    (id !== "payment" && id !== "damage")
  )
    throw Error("runner_departure_order_unbound");
  payment.next = id;
  delete state.pendingChoice;
}
