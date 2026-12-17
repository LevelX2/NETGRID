import { cardImplementationForDefinitionId } from "../../card-implementations/registry";
import { CARD_DEFINITIONS_BY_ID } from "../../card-definitions";
import {
  type CardDefinition,
  type CardInstanceId,
  type GameState,
  type LegalAction,
} from "@netgrid/shared";
import {
  hostedPaymentCredits,
  restrictedHostedCreditSourceIds,
} from "../run/run-duration-payment";
import { makeActionId } from "../turn/action-builders";
import { enumerateHostedCreditPayments } from "../payment/hosted-credit-payment-options";

export type RunnerProgramInstallPaymentSourcePayment = {
  sourceCardId: CardInstanceId;
  amount: number;
};

export type RunnerInstallCreditSpendResult = {
  amount: number;
  normalCreditsSpent: number;
  hostedCreditsSpent: number;
  recurringCreditsSpent: number;
  temporaryCreditsSpent: number;
  sourceDefinitionIds: number[];
  runnerCreditsAfter: number;
};

export function runnerProgramInstallOptionalCreditSourceIds(
  state: GameState,
): CardInstanceId[] {
  return restrictedHostedCreditSourceIds(state, "install_programs", {
    installCardType: "program",
  });
}

export function runnerProgramInstallOptionalCreditTotal(
  state: GameState,
): number {
  return runnerProgramInstallOptionalCreditSourceIds(state).reduce(
    (sum, cardId) => sum + hostedPaymentCredits(state, cardId),
    0,
  );
}

export function expandRunnerProgramInstallPaymentActions(
  state: GameState,
  action: LegalAction,
  input: {
    installCost: number;
    availableProgramInstallCredits: number;
  },
): LegalAction[] {
  const installCost = Math.max(0, Math.floor(input.installCost));
  if (installCost <= 0) return [action];
  const sources = runnerProgramInstallOptionalCreditSourceIds(state);
  if (sources.length === 0) return [action];
  const optionalTotal = runnerProgramInstallOptionalCreditTotal(state);
  const nonOptionalCredits = Math.max(
    0,
    Math.floor(input.availableProgramInstallCredits) - optionalTotal,
  );
  const payments = enumerateHostedCreditPayments(
    state,
    sources,
    installCost,
    nonOptionalCredits,
  );
  if (payments.length === 0) return [];
  if (payments.length === 1 && totalSourceCredits(payments[0] ?? []) === 0)
    return [action];
  return payments.map((sourcePayments) =>
    actionWithRunnerInstallPayment(state, action, sourcePayments),
  );
}

/** Hardware reserves apply to all hardware; printed Deck-only reserves remain narrow. */
export function runnerDeckInstallCreditSourceIds(
  state: GameState,
  target: CardDefinition,
): CardInstanceId[] {
  if (target.type !== "hardware") return [];
  const options = { installTargetDefinition: target };
  return [
    ...new Set([
      ...restrictedHostedCreditSourceIds(state, "install_hardware", options),
      ...(cardImplementationForDefinitionId(target.id)?.hardwareDeck === true
        ? restrictedHostedCreditSourceIds(state, "install_decks", options)
        : []),
    ]),
  ].sort();
}
export function runnerDeckInstallCreditTotal(
  state: GameState,
  target: CardDefinition,
): number {
  return runnerDeckInstallCreditSourceIds(state, target).reduce(
    (sum, id) => sum + hostedPaymentCredits(state, id),
    0,
  );
}

export function declaredDeckInstallCreditPayments(
  state: GameState,
  payload: LegalAction["payload"] | undefined,
  amount: number,
): RunnerProgramInstallPaymentSourcePayment[] {
  const targetId =
    typeof payload?.cardId === "string" ? payload.cardId : undefined;
  const target =
    targetId && state.cardInstances[targetId]
      ? definitionFor(state, targetId)
      : undefined;
  const available = target
    ? runnerDeckInstallCreditSourceIds(state, target)
    : [];
  const declared = runnerInstallPaymentSourcePaymentsFromPayload(payload);
  if (!declared) {
    let remaining = amount;
    return available.map((id) => {
      const use = Math.min(remaining, hostedPaymentCredits(state, id));
      remaining -= use;
      return { sourceCardId: id, amount: use };
    });
  }
  const seen = new Set<CardInstanceId>();
  let total = 0;
  for (const entry of declared) {
    if (
      seen.has(entry.sourceCardId) ||
      !available.includes(entry.sourceCardId) ||
      hostedPaymentCredits(state, entry.sourceCardId) < entry.amount
    )
      throw Error("runner_deck_install_payment_source_invalid");
    seen.add(entry.sourceCardId);
    total += entry.amount;
  }
  if (total > amount) throw Error("runner_deck_install_payment_amount_invalid");
  return declared;
}

export function expandRunnerDeckInstallPaymentActions(
  state: GameState,
  action: LegalAction,
  target: CardDefinition,
  installCost: number,
  normalCreditCapacity: number,
): LegalAction[] {
  const sources = runnerDeckInstallCreditSourceIds(state, target);
  if (installCost <= 0 || !sources.length) return [action];
  const options = enumerateHostedCreditPayments(
    state,
    sources,
    installCost,
    normalCreditCapacity,
  );
  if (options.length === 1 && totalSourceCredits(options[0] ?? []) === 0)
    return [action];
  return options.map((payment) =>
    actionWithRunnerInstallPayment(
      state,
      {
        ...action,
        payload: {
          ...action.payload,
          ...(restrictedHostedCreditSourceIds(state, "install_hardware", {
            installTargetDefinition: target,
          }).length > 0
            ? { runnerHardwareInstallReservePayment: true }
            : { runnerDeckInstallPayment: true }),
        },
      },
      payment,
    ),
  );
}

export function runnerInstallPaymentSourcePaymentsFromPayload(
  payload: LegalAction["payload"] | undefined,
): RunnerProgramInstallPaymentSourcePayment[] | undefined {
  const rawIds = payload?.runnerInstallPaymentSourceIds;
  const rawAmounts = payload?.runnerInstallPaymentSourceAmounts;
  if (rawIds === undefined && rawAmounts === undefined) return undefined;
  if (typeof rawIds !== "string" || typeof rawAmounts !== "string")
    throw new Error(
      "Die Programminstallations-Zahlungsaufteilung ist ungueltig.",
    );
  const sourceIds = rawIds.length > 0 ? rawIds.split(",") : [];
  const amounts = rawAmounts.length > 0 ? rawAmounts.split(",") : [];
  if (sourceIds.length !== amounts.length)
    throw new Error(
      "Die Programminstallations-Zahlungsaufteilung ist ungueltig.",
    );
  return sourceIds.map((sourceCardId, index) => {
    const amount = Number(amounts[index]);
    if (!sourceCardId || !Number.isInteger(amount) || amount < 0)
      throw new Error(
        "Die Programminstallations-Zahlungsaufteilung ist ungueltig.",
      );
    return {
      sourceCardId: sourceCardId as CardInstanceId,
      amount,
    };
  });
}

export function runnerInstallPaymentPayloadForChoiceSource(
  source: string,
): NonNullable<LegalAction["payload"]> {
  const parts = source.split(":");
  const encoded = parts[3] ?? "";
  if (!encoded.startsWith("payment=")) return {};
  const paymentParts = encoded.slice("payment=".length).split(";");
  const ids = paymentParts.find((part) => part.startsWith("ids="))?.slice(4);
  const amounts = paymentParts
    .find((part) => part.startsWith("amounts="))
    ?.slice(8);
  if (ids === undefined || amounts === undefined) return {};
  return {
    runnerInstallPaymentSourceIds: ids,
    runnerInstallPaymentSourceAmounts: amounts,
  };
}

export function runnerInstallPaymentChoiceSourceSuffix(
  payload: LegalAction["payload"] | undefined,
): string {
  const ids = payload?.runnerInstallPaymentSourceIds;
  const amounts = payload?.runnerInstallPaymentSourceAmounts;
  if (typeof ids !== "string" || typeof amounts !== "string") return "";
  return `:payment=ids=${ids};amounts=${amounts}`;
}

export function runnerInstallPaymentPublicPayload(
  result: RunnerInstallCreditSpendResult,
): NonNullable<LegalAction["payload"]> {
  return {
    installCostPaid: result.amount,
    runnerInstallNormalCreditsPaid: result.normalCreditsSpent,
    runnerInstallHostedCreditsPaid: result.hostedCreditsSpent,
    runnerInstallRecurringCreditsPaid: result.recurringCreditsSpent,
    runnerInstallTemporaryCreditsPaid: result.temporaryCreditsSpent,
    runnerCreditsAfter: result.runnerCreditsAfter,
    ...(result.sourceDefinitionIds.length > 0
      ? {
          runnerInstallPaymentSourceDefinitionIds:
            result.sourceDefinitionIds.join(","),
        }
      : {}),
  };
}

function actionWithRunnerInstallPayment(
  state: GameState,
  action: LegalAction,
  sourcePayments: RunnerProgramInstallPaymentSourcePayment[],
): LegalAction {
  const payload = {
    ...(action.payload ?? {}),
    ...runnerInstallPaymentPayload(state, sourcePayments),
  };
  const label = `${action.label} (${paymentLabel(state, sourcePayments)})`;
  return {
    ...action,
    actionId: makeActionId(
      action.type,
      action.side,
      payload,
      action.source,
      action,
    ),
    label,
    payload,
  };
}

function runnerInstallPaymentPayload(
  state: GameState,
  sourcePayments: RunnerProgramInstallPaymentSourcePayment[],
): NonNullable<LegalAction["payload"]> {
  const sourceCredits = totalSourceCredits(sourcePayments);
  const sourceDefinitionIds = [
    ...new Set(
      sourcePayments
        .filter((payment) => payment.amount > 0)
        .map((payment) => definitionFor(state, payment.sourceCardId).id),
    ),
  ].sort();
  return {
    runnerInstallPaymentSourceIds: sourcePayments
      .map((payment) => payment.sourceCardId)
      .join(","),
    runnerInstallPaymentSourceAmounts: sourcePayments
      .map((payment) => String(payment.amount))
      .join(","),
    runnerInstallPaymentHostedCredits: sourceCredits,
    runnerInstallPaymentLabel: paymentLabel(state, sourcePayments),
    ...(sourceDefinitionIds.length > 0
      ? {
          runnerInstallPaymentSourceDefinitionIds:
            sourceDefinitionIds.join(","),
        }
      : {}),
  };
}

function paymentLabel(
  state: GameState,
  sourcePayments: RunnerProgramInstallPaymentSourcePayment[],
): string {
  const active = sourcePayments.filter((payment) => payment.amount > 0);
  if (active.length === 0) return "Ohne Kartencredits";
  return `Mit ${active
    .map(
      (payment) =>
        `${sourceDisplayLabel(state, payment.sourceCardId, sourcePayments)}: ${payment.amount} Bit${payment.amount === 1 ? "" : "s"}`,
    )
    .join(", ")}`;
}

function sourceDisplayLabel(
  state: GameState,
  sourceCardId: CardInstanceId,
  allPayments: RunnerProgramInstallPaymentSourcePayment[],
): string {
  const title = definitionFor(state, sourceCardId).title;
  const sameTitle = allPayments
    .map((payment) => payment.sourceCardId)
    .filter((cardId) => definitionFor(state, cardId).title === title);
  if (sameTitle.length <= 1) return title;
  return `${title} #${sameTitle.indexOf(sourceCardId) + 1}`;
}

function totalSourceCredits(
  sourcePayments: RunnerProgramInstallPaymentSourcePayment[],
): number {
  return sourcePayments.reduce((sum, payment) => sum + payment.amount, 0);
}

function definitionFor(state: GameState, id: CardInstanceId): CardDefinition {
  const instance = state.cardInstances[id];
  if (!instance) throw new Error(`CardInstance fehlt: ${id}`);
  const definition = CARD_DEFINITIONS_BY_ID[instance.definitionId];
  if (!definition)
    throw new Error(`Unbekannte Karte: ${instance.definitionId}`);
  return definition;
}
