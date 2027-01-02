import {
  isCardDefinitionId,
  isRemoteServerId,
  isRunId,
  isRunnerPaymentWindowId,
  isEventWindowId,
  isPublicResolvedGameEffectId,
  publicEventIdentity,
  type CardDefinitionId,
  type PublicGameEvent,
  type PublicRunCreditPayment,
  type PublicResolvedGameEffect,
  type RunId,
} from "@netgrid/shared";
import { cardDefinitionIdsFromCsv } from "../../cards/card-definition-id";
import {
  runnerReservePaymentText,
  runnerReservePaymentSources,
  type RunnerReservePayment,
} from "./credit-payment";
import type { ChronicleTranslate } from "./types";

export function runStartFunding(action: unknown, p: Record<string, unknown>) {
  return (
    p.runnerCostPenaltySupportWindowOpened === true &&
    (action === "start_run" ||
      (action === "activated_card_ability" &&
        typeof p.runStartTaxCredits === "number" &&
        p.runStartTaxCredits > 0))
  );
}

export function hasRunPaymentContext(event: PublicGameEvent) {
  const p = event.publicPayload;
  return (
    p.runCreditPayments !== undefined ||
    hasSubroutinePaymentContext(event) || hasPostPassPaymentContext(event) ||
    p.jackOutAvoidedProgramTrashDefinitionIds !== undefined ||
    ((p.actionType ?? event.type) === "jack_out" &&
      (p.jackOutAdditionalCost !== undefined ||
        p.runnerCostPenaltySupportWindowOpened === true)) ||
    p.runStartTaxPaid !== undefined ||
    p.runStartTaxCredits !== undefined ||
    p.runStartTaxSourceDefinitionIds !== undefined ||
    runStartFunding(p.actionType ?? event.type, p)
  );
}

function amount(value: unknown, min = 0) {
  if (typeof value !== "number" || !Number.isSafeInteger(value) || value < min)
    throw Error("chronicle_run_payment_amount_invalid");
  return value;
}

type RunPayment = RunnerReservePayment &
  (
    | { purpose: "startTax"; causeDefinitionIds: CardDefinitionId[] }
    | { purpose: "jackOut" | "encounterTax" | "postPassFortTax" | "postPassFutureStrength"; runId: RunId }
    | { purpose: "subroutine"; runId: RunId; sourceDefinitionId: CardDefinitionId; subroutineIndexes: number[] }
  );

type SubroutinePayment = Extract<RunPayment, { purpose: "subroutine" }>;

/** One presentation computation, bound to actual event objects, including
 * projected copies. Only this reader produces the results, never a caller.
 * Keep translated text and catalog lookups outside this scope. */
export class RunPaymentScope {
  #checked = new WeakMap<PublicGameEvent, { payments: readonly RunPayment[] } | { error: unknown }>();

  static read(scope: RunPaymentScope, event: PublicGameEvent): readonly RunPayment[] {
    let checked = scope.#checked.get(event);
    if (!checked) {
      try { checked = { payments: runCreditPayments(event) }; }
      catch (error) { checked = { error }; }
      scope.#checked.set(event, checked);
    }
    if ("error" in checked) throw checked.error;
    return checked.payments;
  }
}

function isPaidSubroutine(effect: PublicResolvedGameEffect | undefined) {
  return effect?.kind === "resolve_subroutine" &&
    (effect.subroutineType === "end_the_run_unless_runner_pays" ||
      effect.subroutineType === "trash_installed_program_unless_runner_pays") &&
    effect.paidCredits !== undefined && effect.paidCredits !== 0;
}

// Modal resolution is rendered through firstNumber (including amounts).
// Detect both locations; only the native top-level price is authoritative.
function hasModalPaymentPrice(p: PublicGameEvent["publicPayload"]) {
  return p.payOrEndRunSubroutinePayment !== undefined ||
    p.amounts?.payOrEndRunSubroutinePayment !== undefined;
}

function hasSubroutinePaymentContext(event: PublicGameEvent) {
  const p = event.publicPayload;
  return p.subroutinePaymentRunId !== undefined ||
    (Array.isArray(p.runCreditPayments) && p.runCreditPayments.some(r => r?.purpose === "subroutine")) ||
    hasModalPaymentPrice(p) ||
    (Array.isArray(p.resolvedEffects) && p.resolvedEffects.some(isPaidSubroutine));
}

/** The price comes from actual public resolution facts, not offered fees or balances. */
function validateSubroutinePayments(event: PublicGameEvent, payments: SubroutinePayment[]) {
  if (!hasSubroutinePaymentContext(event)) return;
  const p = event.publicPayload, action = p.actionType ?? event.type;
  const paid = new Map<string, number>();
  const resolutionCounts = new Map<string, number>();
  const effectCounts = new Map<number, number>();
  const paidEffects: PublicResolvedGameEffect[] = [];
  const count = <K,>(counts: Map<K, number>, key: K) =>
    counts.set(key, (counts.get(key) ?? 0) + 1);
  // One index of all resolutions and effect IDs. Only keys actually bound
  // to a payment decision are checked; unrelated effects are not rejected.
  for (const effect of Array.isArray(p.resolvedEffects) ? p.resolvedEffects : []) {
    if (!effect) continue;
    count(effectCounts, effect.effectId);
    if (effect.kind === "resolve_subroutine" && isCardDefinitionId(effect.sourceDefinitionId) &&
        typeof effect.subroutineIndex === "number" && Number.isSafeInteger(effect.subroutineIndex) &&
        effect.subroutineIndex >= 0)
      count(resolutionCounts, `${effect.sourceDefinitionId}:${effect.subroutineIndex}`);
    if (isPaidSubroutine(effect)) paidEffects.push(effect);
  }
  const register = (source: unknown, index: unknown, price: unknown, expectedEffectCount: number) => {
    if (!isCardDefinitionId(source)) throw Error("chronicle_subroutine_payment_unbound");
    const key = `${source}:${amount(index)}`;
    if ((resolutionCounts.get(key) ?? 0) !== expectedEffectCount || paid.has(key))
      throw Error("chronicle_subroutine_payment_duplicate");
    const due = amount(price, expectedEffectCount === 1 ? 1 : 0);
    if (due) paid.set(key, due);
  };
  for (const effect of paidEffects) {
    if (action !== "continue_run" || event.type !== "continue_run" || p.actor !== "runner" ||
        effect.visibility !== "public" || effect.side !== "runner" ||
        !isPublicResolvedGameEffectId(effect.effectId) || effectCounts.get(effect.effectId) !== 1 ||
        (effect.amount !== undefined && effect.amount !== effect.paidCredits) ||
        effect.endedRun === true || (effect.cardsTrashed ?? 0) > 0)
      throw Error("chronicle_subroutine_payment_unbound");
    register(effect.sourceDefinitionId, effect.subroutineIndex, effect.paidCredits, 1);
  }
  if (hasModalPaymentPrice(p)) {
    // public-run-context emits a terminal result separately from the mode
    // opening/selection. public-payload-schema mirrors only source and paid.
    // Other nested phase/price/index/result aliases are not native fields.
    if (p.subroutineModeChoiceOpened !== undefined || p.targets?.subroutineModeChoiceOpened !== undefined ||
        p.subroutineModeSelected !== undefined || p.targets?.subroutineModeSelected !== undefined ||
        p.subroutinePaymentRequired !== undefined || p.amounts?.subroutinePaymentRequired !== undefined ||
        p.enteredMaintenance !== undefined || p.targets?.enteredMaintenance !== undefined ||
        p.runnerCostPenaltySupportWindowOpened === true || p.targets?.runnerCostPenaltySupportWindowOpened !== undefined ||
        p.amounts?.payOrEndRunSubroutinePayment !== undefined ||
        p.amounts?.subroutineIndex !== undefined || p.targets?.endedRun !== undefined)
      throw Error("chronicle_subroutine_payment_unbound");
    const price = amount(p.payOrEndRunSubroutinePayment);
    if (action !== "resolve_choice" || event.type !== "resolve_choice" || p.actor !== "runner" ||
        !isCardDefinitionId(p.sourceDefinitionId) || !Number.isSafeInteger(p.subroutineIndex) || Number(p.subroutineIndex) < 0 ||
        price !== p.paidCredits || p.endedRun !== (price === 0) ||
        (p.targets?.sourceDefinitionId !== undefined && p.targets.sourceDefinitionId !== p.sourceDefinitionId) ||
        (p.amounts?.paidCredits !== undefined && p.amounts.paidCredits !== price))
      throw Error("chronicle_subroutine_payment_unbound");
    // The modal terminal receipt is itself the resolution. A distinct
    // resolved effect for that same source/index would be a second decision.
    register(p.sourceDefinitionId, p.subroutineIndex, price, 0);
  }
  if (!paid.size) {
    if (payments.length || p.subroutinePaymentRunId !== undefined)
      throw Error("chronicle_subroutine_payment_unbound");
    return;
  }
  if (!payments.length) throw Error("chronicle_subroutine_payment_missing");
  if (p.runnerCostPenaltySupportWindowOpened === true || !isRunId(p.subroutinePaymentRunId))
    throw Error("chronicle_subroutine_payment_unbound");
  for (const payment of payments) {
    if (payment.runId !== p.subroutinePaymentRunId)
      throw Error("chronicle_subroutine_payment_run_unbound");
    let due = 0;
    for (const index of payment.subroutineIndexes) {
      const key = `${payment.sourceDefinitionId}:${index}`;
      const price = paid.get(key);
      if (price === undefined) throw Error("chronicle_subroutine_payment_unbound");
      due += price;
      paid.delete(key);
    }
    if (due !== payment.total) throw Error("chronicle_subroutine_payment_sum_invalid");
  }
  if (paid.size) throw Error("chronicle_subroutine_payment_missing");
}

const isPostPassPurpose = (purpose: unknown) =>
  purpose === "postPassFortTax" || purpose === "postPassFutureStrength";

function hasPostPassPaymentContext(event: PublicGameEvent) {
  const p = event.publicPayload;
  return p.postPassPaymentDecision !== undefined ||
    p.fortRunWindowAbility === "runner_pay_or_end_run_after_passing_ice_on_this_fort" ||
    p.postPassFutureStrengthAbility === "cancel_future_ice_strength_bonus" ||
    (Array.isArray(p.runCreditPayments) && p.runCreditPayments.some(r => isPostPassPurpose(r?.purpose)));
}

/** Validate the native decision, not a quoted price or an inferred balance. */
function validatePostPassPayment(event: PublicGameEvent, payments: readonly RunPayment[]) {
  if (!hasPostPassPaymentContext(event)) return;
  const p = event.publicPayload, d = p.postPassPaymentDecision;
  const fort = d?.kind === "postPassFortTax";
  const opening = d?.outcome === "pending";
  const paid = d?.outcome === "continued" || d?.outcome === "prevented";
  const ending = d?.outcome === "ending";
  // A run-end reward owns its own source. The Fort's price causes come
  // solely from the typed decision, even if the public action source changed.
  const source = p.sourceDefinitionId;
  const gain = fort && (ending || d?.outcome === "ended") && p.unsuccessfulRunCorpCreditBonus === true &&
    Array.isArray(p.resolvedEffects) && p.resolvedEffects.some(effect =>
      effect?.kind === "gain_credits" && effect.visibility === "public" &&
      effect.side === "corp" && effect.reason === "unsuccessful_run" &&
      effect.serverId === d.serverId && effect.sourceDefinitionId === source &&
      typeof effect.amount === "number" && effect.amount === p.corpCreditsGained && Number.isSafeInteger(effect.amount) && effect.amount >= 0 &&
      isPublicResolvedGameEffectId(effect.effectId) &&
      p.resolvedEffects!.filter(row => row?.effectId === effect.effectId).length === 1);
  // Compare only the actual single-source alias and cause list used by the
  // existing generic card collector; a same-definition cause may recur.
  const sourceAliases = [p.targets, p.amounts];
  const causes = Array.isArray(d?.causeDefinitionIds) ? [...d.causeDefinitionIds].sort((a,b)=>a-b) : [];
  const listedCauses = (value: unknown) => {
    if (value === undefined) return true;
    const ids = typeof value === "string" ? cardDefinitionIdsFromCsv(value) : value;
    return Array.isArray(ids) &&
      ids.length === causes.length && ids.every(isCardDefinitionId) &&
      [...ids].sort((a,b)=>a-b).every((id,i)=>id === causes[i]);
  };
  const debit = payments.filter(r => isPostPassPurpose(r.purpose));
  if (!d || (!fort && d.kind !== "postPassFutureStrength") ||
      Object.keys(d).length !== (fort ? 6 : 7) ||
      p.actor !== "runner" || event.type !== "continue_run" || p.actionType !== "continue_run" ||
      p.corpPostPassIceAbility !== undefined || p.targets?.corpPostPassIceAbility !== undefined ||
      p.passedIceId !== undefined || p.sourceCardIds !== undefined ||
      p.targets?.passedIceId !== undefined || p.targets?.sourceCardIds !== undefined ||
      p.targets?.passedIceDefinitionId !== undefined || p.amounts?.passedIceDefinitionId !== undefined ||
      (p.passedIceDefinitionId !== undefined && (fort || p.passedIceDefinitionId !== p.sourceDefinitionId)) ||
      ((opening || ending) && event.stateVersionAfter !== event.stateVersionBefore + 1) ||
      (opening && (!isRunnerPaymentWindowId(p.runnerCostPenaltySupportWindowId) ||
        p.runnerCostPenaltySupportWindowId !== event.stateVersionAfter)) ||
      (ending && (p.endedRun !== true || p.eventModificationWindowOpened !== true ||
        p.eventModificationKind !== "prevent" || p.imminentEventType !== "runner_installed_trash" ||
        p.affectedSide !== "runner" || !isEventWindowId(p.eventModificationWindowId) ||
        p.eventModificationWindowId !== event.stateVersionAfter ||
        p.imminentEventId !== `imminent_runner_trash_${event.stateVersionAfter}` ||
        p.runDestination !== undefined || p.runDestinationIcePosition !== undefined)) ||
      !isRunId(d.runId) || d.serverId !== p.serverId ||
      (d.serverId !== "hq" && d.serverId !== "rd" && d.serverId !== "archives" && !isRemoteServerId(d.serverId)) ||
      !Array.isArray(d.causeDefinitionIds) || !d.causeDefinitionIds.length ||
      !d.causeDefinitionIds.every(isCardDefinitionId) ||
      !isCardDefinitionId(source) || (!d.causeDefinitionIds.includes(source) && (!gain || p.sourceDefinitionIds === undefined)) ||
      !listedCauses(p.sourceDefinitionIds) ||
      sourceAliases.some(alias => (alias?.sourceDefinitionId !== undefined && alias.sourceDefinitionId !== source) ||
        !listedCauses(alias?.sourceDefinitionIds)) ||
      (paid ? p.paidCredits !== d.paidCredits : p.paidCredits !== undefined && p.paidCredits !== 0) ||
      (p.amounts?.paidCredits !== undefined && p.amounts.paidCredits !== d.paidCredits) ||
      opening !== (p.runnerCostPenaltySupportWindowOpened === true) ||
      p.decision !== (paid || opening ? "pay" : fort ? "end_run" : "continue") ||
      p.result !== (d.outcome === "ended" ? "ended" : "continued") ||
      (fort ? p.fortRunWindowAbility !== "runner_pay_or_end_run_after_passing_ice_on_this_fort" ||
        p.postPassFutureStrengthAbility !== undefined || !["pending","continued","ending","ended"].includes(d.outcome) || (paid && d.paidCredits <= 0)
        : p.postPassFutureStrengthAbility !== "cancel_future_ice_strength_bonus" ||
        p.fortRunWindowAbility !== undefined || d.causeDefinitionIds.length !== 1 ||
        !["pending","prevented","allowed"].includes(d.outcome) ||
        amount(d.strength, 1) !== p.strengthBonusAmount ||
        (!opening && (typeof p.futureEncounterIceStrengthBonus !== "number" ||
          !Number.isSafeInteger(p.futureEncounterIceStrengthBonus) || p.futureEncounterIceStrengthBonus < 0 ||
          (d.outcome === "allowed" && p.futureEncounterIceStrengthBonus < d.strength)))) ||
      amount(d.paidCredits) !== (paid ? d.paidCredits : 0) ||
      debit.length !== (paid && d.paidCredits > 0 ? 1 : 0) ||
      debit.some(r => r.purpose !== d.kind || !("runId" in r) ||
        r.runId !== d.runId || r.total !== d.paidCredits))
    throw Error("chronicle_post_pass_payment_unbound");
}

/** Neutral diagnostic before any receipt card references or effects are exposed. */
export function runDecisionPaymentProblem(event: PublicGameEvent, scope?: RunPaymentScope) {
  const postPass = hasPostPassPaymentContext(event);
  if (!postPass && !hasSubroutinePaymentContext(event)) return undefined;
  try { runCreditPayments(event, scope); return undefined; }
  catch { return postPass ? "post-pass-payment-invalid" as const : "subroutine-payment-invalid" as const; }
}

export function postPassPayment(event: PublicGameEvent, scope?: RunPaymentScope) {
  if (!hasPostPassPaymentContext(event)) return;
  const debit = runCreditPayments(event, scope).find(r => isPostPassPurpose(r.purpose));
  return { decision: event.publicPayload.postPassPaymentDecision!, debit };
}

/** One funding description per settled debit. Grouped funding is labelled with
 * every covered subroutine and never allocated to one individual outcome. */
export function subroutinePaymentFunding(
  event: PublicGameEvent,
  source: CardDefinitionId | undefined,
  index: number | undefined,
  name: (id: CardDefinitionId) => string | undefined,
  t: ChronicleTranslate,
  scope?: RunPaymentScope,
): string {
  const payment = runCreditPayments(event, scope).find((p): p is SubroutinePayment =>
    p.purpose === "subroutine" && p.sourceDefinitionId === source &&
    index !== undefined && p.subroutineIndexes.includes(index));
  if (!payment || index !== payment.subroutineIndexes.at(-1)) return "";
  if (payment.subroutineIndexes.length === 1)
    return payment.total === payment.poolCredits ? "" :
      ` (${runnerReservePaymentSources(payment, name, t).join(", ")})`;
  const sourceTitle = name(payment.sourceDefinitionId);
  if (!sourceTitle) throw Error("chronicle_subroutine_payment_source_missing");
  const covered = payment.subroutineIndexes.map(i=>t("effect.numberedSubroutineChip", { number:i+1 })).join(", ");
  return ` · ${sourceTitle} (${covered}): ${runnerReservePaymentText(payment, name, t)}`;
}

function readPayment(
  event: PublicGameEvent,
  receipt: PublicRunCreditPayment,
): RunPayment {
  if (
    !receipt ||
    (receipt.purpose !== "startTax" &&
      receipt.purpose !== "jackOut" &&
      receipt.purpose !== "encounterTax" && receipt.purpose !== "subroutine" && !isPostPassPurpose(receipt.purpose)) ||
    !Array.isArray(receipt.reserves)
  )
    throw Error("chronicle_run_payment_invalid");
  const total = amount(receipt.amount, 1);
  const poolCredits = amount(receipt.poolCredits);
  const hiddenHostedCredits = amount(receipt.hiddenHostedCredits);
  const reserves = receipt.reserves.map((row) => {
    if (
      !row ||
      !isCardDefinitionId(row.sourceDefinitionId) ||
      (row.counterType !== "bit" && row.counterType !== "recurring_credit")
    )
      throw Error("chronicle_run_payment_source_invalid");
    return {
      definitionId: row.sourceDefinitionId,
      amount: amount(row.amount, 1),
      counter: row.counterType,
      remaining: amount(row.remaining),
    };
  });
  const hostedCredits = reserves.reduce(
    (sum, row) => sum + row.amount,
    hiddenHostedCredits,
  );
  const beforeRun = receipt.purpose === "startTax";
  const temporaryCredits = beforeRun ? 0 : amount(receipt.temporaryCredits);
  const badPublicityCredits = beforeRun
    ? 0
    : amount(receipt.badPublicityCredits);
  if (
    total !==
    poolCredits + hostedCredits + temporaryCredits + badPublicityCredits
  )
    throw Error("chronicle_run_payment_sum_invalid");
  const debit: RunnerReservePayment = {
    origin: publicEventIdentity(event),
    payer: "runner",
    total,
    poolCredits,
    hiddenHostedCredits,
    hostedCredits,
    reserves,
    temporaryCredits,
    badPublicityCredits,
  };
  if (receipt.purpose === "startTax") {
    if (
      !Array.isArray(receipt.causeDefinitionIds) ||
      !receipt.causeDefinitionIds.every(isCardDefinitionId) ||
      "temporaryCredits" in receipt ||
      "badPublicityCredits" in receipt ||
      "runId" in receipt
    )
      throw Error("chronicle_run_payment_invalid");
    return {
      ...debit,
      purpose: receipt.purpose,
      causeDefinitionIds: receipt.causeDefinitionIds,
    };
  }
  const { runId } = receipt;
  if (!isRunId(runId) || "causeDefinitionIds" in receipt)
    throw Error("chronicle_run_payment_invalid");
  if (receipt.purpose === "subroutine") {
    const indexes = receipt.subroutineIndexes;
    if (!isCardDefinitionId(receipt.sourceDefinitionId) || !Array.isArray(indexes) || !indexes.length ||
        indexes.some((index,i) => amount(index) !== index || i > 0 && index <= indexes[i-1]!) ||
        Object.keys(receipt).some(key=>!["purpose","runId","sourceDefinitionId","subroutineIndexes","amount","poolCredits","hiddenHostedCredits","temporaryCredits","badPublicityCredits","reserves"].includes(key)) ||
        receipt.reserves.some(row=>Object.keys(row).some(key=>!["sourceDefinitionId","amount","remaining","counterType"].includes(key))))
      throw Error("chronicle_subroutine_payment_unbound");
    return { ...debit, purpose: receipt.purpose, runId, sourceDefinitionId: receipt.sourceDefinitionId, subroutineIndexes: indexes };
  }
  if (isPostPassPurpose(receipt.purpose) &&
      (Object.keys(receipt).length !== 8 ||
        receipt.reserves.some(row => Object.keys(row).length !== 4)))
    throw Error("chronicle_post_pass_payment_unbound");
  return { ...debit, purpose: receipt.purpose, runId };
}

export function runCreditPayments(event: PublicGameEvent, scope?: RunPaymentScope): readonly RunPayment[] {
  if (scope) return RunPaymentScope.read(scope, event);
  if (!hasRunPaymentContext(event)) return [];
  const p = event.publicPayload;
  const action = p.actionType ?? event.type;
  const raw = p.runCreditPayments;
  if (raw !== undefined && (!Array.isArray(raw) || !raw.length))
    throw Error("chronicle_run_payment_invalid");
  const payments = raw?.map((r) => readPayment(event, r)) ?? [];
  validatePostPassPayment(event, payments);
  validateSubroutinePayments(event, payments.filter((r): r is SubroutinePayment => r.purpose === "subroutine"));
  const entries = payments.filter((r) => r.purpose === "encounterTax");
  if (
    entries.length &&
    (entries.length !== 1 ||
      entries[0]!.total !== p.encounterTaxForFutureIce ||
      entries[0]!.total !== p.encounterTaxPaid ||
      p.runnerCostPenaltySupportWindowOpened === true)
  )
    throw Error("chronicle_encounter_tax_payment_unbound");
  const exits = payments.filter((r) => r.purpose === "jackOut");
  if (action === "jack_out") {
    const due =
      p.jackOutAdditionalCost === undefined
        ? 0
        : amount(p.jackOutAdditionalCost);
    const opening = p.runnerCostPenaltySupportWindowOpened === true;
    if (
      p.actor !== "runner" ||
      !p.serverId ||
      (opening && !due) ||
      exits.length !== (opening || !due ? 0 : 1) ||
      (exits.length && exits[0]!.total !== due)
    )
      throw Error("chronicle_jack_out_payment_unbound");
  } else if (exits.length) throw Error("chronicle_jack_out_payment_unbound");
  const tax = payments.filter((r) => r.purpose === "startTax");
  const price =
    p.runStartTaxCredits === undefined
      ? undefined
      : amount(p.runStartTaxCredits);
  const paid =
    p.runStartTaxPaid === undefined ? undefined : amount(p.runStartTaxPaid);
  const pending = runStartFunding(action, p);
  if (
    p.prepaidRunPaymentPending === true &&
    (!pending ||
      action !== "activated_card_ability" ||
      p.prepaidRunActivationPaid !== true)
  )
    throw Error("chronicle_run_payment_status_invalid");
  if (pending && (tax.length || paid))
    throw Error("chronicle_run_payment_status_invalid");
  if (
    !pending &&
    !tax.length &&
    (price || paid || p.runStartTaxSourceDefinitionIds)
  )
    throw Error("chronicle_run_payment_missing");
  if (tax.length) {
    const debit = tax[0]!;
    // Each active run_start_tax source currently charges one credit.
    if (
      tax.length !== 1 ||
      p.actor !== "runner" ||
      (action !== "start_run" && action !== "activated_card_ability") ||
      debit.total !== price ||
      (paid !== undefined && paid !== debit.total) ||
      debit.causeDefinitionIds.length !== debit.total ||
      (p.runStartTaxSourceDefinitionIds !== undefined &&
        cardDefinitionIdsFromCsv(p.runStartTaxSourceDefinitionIds).join(",") !==
          debit.causeDefinitionIds.join(","))
    )
      throw Error("chronicle_run_payment_binding_invalid");
  }
  return payments;
}

export function encounterTax(event: PublicGameEvent, scope?: RunPaymentScope) {
  const p = event.publicPayload;
  if (
    p.encounterTaxForFutureIce === undefined &&
    p.encounterTaxPaid === undefined &&
    p.encounterTaxSource === undefined &&
    p.encounterTaxServerId === undefined &&
    !p.runCreditPayments?.some((r) => r.purpose === "encounterTax")
  )
    return;
  const payment = runCreditPayments(event, scope).find(
    (r) => r.purpose === "encounterTax",
  );
  const due = amount(p.encounterTaxForFutureIce, 1);
  const source = p.encounterTaxSource,
    ice = p.targetIceDefinitionId;
  const server = p.encounterTaxServerId;
  if (
    !isCardDefinitionId(source) ||
    !isCardDefinitionId(ice) ||
    (server !== "hq" &&
      server !== "rd" &&
      server !== "archives" &&
      !isRemoteServerId(server))
  )
    throw Error("chronicle_encounter_tax_context_invalid");
  const context = { source, ice, server, due };
  if (p.runnerCostPenaltySupportWindowOpened === true) {
    if (
      p.encounterTaxPaid !== undefined ||
      !isRunnerPaymentWindowId(p.runnerCostPenaltySupportWindowId) ||
      p.result !== "continued"
    )
      throw Error("chronicle_encounter_tax_opening_invalid");
    return { ...context, status: "pending" as const };
  }
  if (payment) return { ...context, status: "paid" as const, payment };
  if (p.encounterTaxPaid !== 0 || p.result !== "ended")
    throw Error("chronicle_encounter_tax_payment_unbound");
  return { ...context, status: "unpaid" as const };
}

export function runCauses(
  ids: readonly CardDefinitionId[],
  name: (id: CardDefinitionId) => string | undefined,
) {
  const counts = new Map<CardDefinitionId, number>();
  for (const id of ids) counts.set(id, (counts.get(id) ?? 0) + 1);
  const sources = Array.from(counts, ([id, count]) => {
    const title = name(id);
    if (!title) throw Error("chronicle_run_payment_cause_missing");
    return count === 1 ? title : count + " × " + title;
  });

  return sources.join(", ");
}

// The engine applies one combined loss per start, even with multiple active
// sources. This is separate from the optional debit and any other loss.
export function runStartLoss(event: PublicGameEvent) {
  const p = event.publicPayload;
  const hasAdvance = p.runStartAdvanceGrantedCredits !== undefined;
  if (
    hasAdvance !== (p.runStartAdvanceSourceDefinitionIds !== undefined) ||
    (hasAdvance && p.runStartLossApplied !== undefined
      ? typeof p.runStartLossAfterAdvance !== "boolean"
      : p.runStartLossAfterAdvance !== undefined)
  )
    throw Error("chronicle_run_loss_order_invalid");
  if (
    p.runStartLossCredits === undefined &&
    p.runStartLossApplied === undefined &&
    !p.resolvedEffects?.some((effect) => effect.reason === "start_of_run")
  )
    return;
  const effects = p.resolvedEffects ?? [];
  const losses = effects.filter(
    (e) => e.kind === "lose_credits" && e.reason === "start_of_run",
  );
  const due = p.runStartLossCredits;
  const lost = p.runStartLossApplied;
  const pending = runStartFunding(p.actionType ?? event.type, p);
  if (
    !losses.length &&
    lost === undefined &&
    (pending || due === undefined || due === 0)
  )
    return;
  const loss = losses[0];
  const sources = cardDefinitionIdsFromCsv(p.runStartLossSourceDefinitionIds);
  if (
    pending ||
    ((p.actionType ?? event.type) !== "start_run" &&
      (p.actionType ?? event.type) !== "activated_card_ability") ||
    p.actor !== "runner" ||
    !loss ||
    losses.length !== 1 ||
    loss.visibility !== "public" ||
    loss.side !== "runner" ||
    !isPublicResolvedGameEffectId(loss.effectId) ||
    effects.filter((e) => e.effectId === loss.effectId).length !== 1 ||
    !sources.length ||
    typeof due !== "number" ||
    !Number.isSafeInteger(due) ||
    due <= 0 ||
    typeof lost !== "number" ||
    !Number.isSafeInteger(lost) ||
    lost < 0 ||
    lost > due ||
    lost !== loss.amount
  )
    throw Error("chronicle_run_loss_invalid");
  return {
    effectId: loss.effectId,
    sources,
    amount: lost,
    afterAdvance: p.runStartLossAfterAdvance === true,
    afterRepayment: p.runStartLossAfterAdvance === true &&
      p.runCreditRepayment?.runId === event.stateVersionAfter,
  };
}

export function runStartLossText(
  loss: NonNullable<ReturnType<typeof runStartLoss>>,
  name: (id: CardDefinitionId) => string | undefined,
  t: ChronicleTranslate,
) {
  return t("event.runStartLoss", {
    source: runCauses(loss.sources, name),
    amount: loss.amount,
  });
}

export function jackOutProgramOutcome(
  event: PublicGameEvent,
  name: (id: CardDefinitionId) => string | undefined,
  t: ChronicleTranslate,
) {
  const p = event.publicPayload;
  const ids = p.jackOutAvoidedProgramTrashDefinitionIds;
  if (ids === undefined) return;
  if (
    !Array.isArray(ids) ||
    !ids.length ||
    !ids.every(isCardDefinitionId) ||
    p.runnerCostPenaltySupportWindowOpened === true
  )
    throw Error("chronicle_jack_out_source_invalid");
  const source = runCauses(ids, name);
  return {
    outcome: t("details.jackOutProgramKept", { source }),
    card:
      ids.length === 1 ? { cardDefinitionId: ids[0]!, cardTitle: source } : {},
  };
}

export function runCreditPaymentText(
  event: PublicGameEvent,
  name: (id: CardDefinitionId) => string | undefined,
  t: ChronicleTranslate,
  scope?: RunPaymentScope,
) {
  // Encounter entry has its own Runner item, even on a Corp rez event.
  // Subroutines and post-pass decisions render the debit at their bound resolution, not again here.
  return runCreditPayments(event, scope)
    .filter((p) => p.purpose !== "encounterTax" && p.purpose !== "subroutine" && !isPostPassPurpose(p.purpose))
    .map((payment) => {
      if (payment.purpose !== "startTax")
        return runnerReservePaymentText(payment, name, t);
      return t("event.runStartTax", {
        sources: runCauses(payment.causeDefinitionIds, name),
        payment: runnerReservePaymentText(payment, name, t),
      });
    });
}
