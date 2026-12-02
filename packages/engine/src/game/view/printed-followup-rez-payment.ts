import {
  corpIceRezPaymentBalance,
  type CardInstanceId,
  type CorpIceRezPaymentSelection,
  type CorpPrintedModeFollowupEncounter,
  type CorpPrintedModeFollowupQuote,
  type GameState,
} from "@netgrid/shared";
import { cardImplementationForDefinitionId } from "../../card-implementations/registry";
import { cloneGameStateForAction } from "../apply-action-state";
import { corpIceRezPaymentSources } from "../payment/corp-ice-rez-payment";
import { projectInstalledCorpIceRezCost } from "../payment/corp-rez-cost";
import { recordCorpRezState } from "../rez/corp-rez-state";
import { definitionFor } from "../state/card-server-lookup";
import { spendCredits } from "../state/economy-mutation";
import {
  ensureRunnerTurnFlags,
  spendCardCounter,
} from "../state/turn-flags-counters";
import { hostedCardsOn, removeFromAllZones } from "../state/zone-mutation";

type Reason = Extract<
  CorpPrintedModeFollowupQuote,
  { status: "unknown" }
>["reason"];
type Payment = NonNullable<CorpPrintedModeFollowupEncounter["rezPayment"]>;
type Result =
  | { status: "unknown"; reason: Reason }
  | {
      status: "known";
      branches: Array<{ state: GameState; payment: Payment }>;
    };
export const MAX_PRINTED_FOLLOWUP_ROUTES = 128;

/** Conditional fixed rez, using the live finite-source payment balance and
 * committed rez-state owner. It does not construct an action or a window. */
export function projectPrintedFollowupRezPayment(
  state: GameState,
  iceId: CardInstanceId,
): Result {
  const cost = projectInstalledCorpIceRezCost(state, iceId);
  if (
    cost?.complete !== true ||
    cost.costKind !== "fixed" ||
    cost.mandatoryAdditionalCosts.agendaPoints !== 0 ||
    state.corpTemporaryInstallRezCredits !== undefined ||
    state.run?.corpRunTemporaryCredits !== undefined
  )
    return { status: "unknown", reason: "rez_projection_unavailable" };
  const definition = definitionFor(state, iceId);
  const implementation = cardImplementationForDefinitionId(definition.id);
  if (
    implementation?.variableRez ||
    implementation?.rezTargetBinding ||
    implementation?.lifecycle?.on_rez?.length ||
    implementation?.iceEncounter
  )
    return { status: "unknown", reason: "rez_lifecycle_projection_required" };
  const paymentQuote = {
    creditCost: cost.finalCredits,
    regularCreditsAvailable: state.corp.credits,
    sources: corpIceRezPaymentSources(state, cost.finalCredits),
  };
  const automatic = corpIceRezPaymentBalance(paymentQuote, []);
  if (!automatic) throw Error("printed_followup_automatic_payment_invalid");
  let selections: CorpIceRezPaymentSelection[][] = [[]];
  for (const source of paymentQuote.sources) {
    if (source.automaticAmount !== undefined) continue;
    const expanded: CorpIceRezPaymentSelection[][] = [];
    for (const prior of selections) {
      const alreadySelected = prior.reduce(
        (n, selected) => n + selected.amount,
        0,
      );
      const maximum = Math.min(
        source.available,
        cost.finalCredits - automatic.hostedCredits - alreadySelected,
      );
      for (let amount = 0; amount <= maximum; amount++) {
        expanded.push([
          ...prior,
          ...(amount
            ? [{ sourceCardInstanceId: source.sourceCardInstanceId, amount }]
            : []),
        ]);
        if (expanded.length > MAX_PRINTED_FOLLOWUP_ROUTES)
          return { status: "unknown", reason: "route_scope_exceeded" };
      }
    }
    selections = expanded;
  }
  const branches: Extract<Result, { status: "known" }>["branches"] = [];
  for (const selection of selections) {
    const balance = corpIceRezPaymentBalance(paymentQuote, selection);
    if (!balance) throw Error("printed_followup_selected_payment_invalid");
    if (!balance.canPay) continue;
    const projected = cloneGameStateForAction(state);
    for (const payment of balance.payments) {
      const source = paymentQuote.sources.find(
        (candidate) =>
          candidate.sourceCardInstanceId === payment.sourceCardInstanceId,
      )!;
      if (
        source.onEmpty === "trash_source" &&
        source.available === payment.amount &&
        !closedEmptyReserveSource(projected, payment.sourceCardInstanceId)
      )
        return {
          status: "unknown",
          reason: "source_leave_play_projection_required",
        };
      spendCardCounter(
        projected,
        payment.sourceCardInstanceId,
        "bit",
        payment.amount,
      );
      if (
        source.onEmpty === "trash_source" &&
        source.available === payment.amount
      ) {
        // Same zone primitive as the actual installed-card trash owner. The
        // closed source profile above excludes hosted cards and leave effects.
        removeFromAllZones(projected, payment.sourceCardInstanceId);
        projected.corp.archives.push(payment.sourceCardInstanceId);
        projected.cardInstances[payment.sourceCardInstanceId] = {
          ...projected.cardInstances[payment.sourceCardInstanceId]!,
          faceup: true,
          rezzed: true,
          zone: { side: "corp", zone: "archives" },
        };
      }
    }
    spendCredits(projected, "corp", balance.regularCredits);
    projected.cardInstances[iceId] = {
      ...projected.cardInstances[iceId]!,
      faceup: true,
      rezzed: true,
    };
    recordCorpRezState(projected, iceId, definition, () =>
      ensureRunnerTurnFlags(projected),
    );
    if (projected.pendingCorpCreditGainReplacement)
      return {
        status: "unknown",
        reason: "credit_gain_replacement_choice_required",
      };
    branches.push({
      state: projected,
      payment: {
        totalCreditCost: cost.finalCredits,
        regularCredits: balance.regularCredits,
        restrictedPayments: balance.payments.map((entry) => ({ ...entry })),
      },
    });
  }
  return { status: "known", branches };
}

function closedEmptyReserveSource(
  state: GameState,
  sourceId: CardInstanceId,
): boolean {
  const card = state.cardInstances[sourceId];
  const implementation =
    card && cardImplementationForDefinitionId(card.definitionId);
  return (
    !!card &&
    card.hostedOn === undefined &&
    hostedCardsOn(state, sourceId).length === 0 &&
    !!implementation?.restrictedHostedCreditSource &&
    Object.keys(implementation).every((key) =>
      [
        "cardDefinitionId",
        "restrictedHostedCreditSource",
        "lifecycle",
        "unique",
      ].includes(key),
    ) &&
    Object.keys(implementation.lifecycle ?? {}).every((key) => key === "on_rez")
  );
}
