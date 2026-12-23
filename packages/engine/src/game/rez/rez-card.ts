import { CORP_ARCHIVES_ICE_HOST_REZ } from "./corp-archives-ice-host-rez";
import { isTurnDerezLocked } from "../../mechanics/turn-ice-derez-state";
import { iceIsBugRezLocked } from "../counters/ice-bug-counters";
import { corpMayRezWithPrintedRestriction } from "./corp-printed-rez-restrictions";
import {
  corpRezSubtypeChoices,
  startCorpRezSubtypeChoice,
} from "./corp-rez-subtype";
import { iceRezDerezDiscountForAction } from "../payment/corp-ice-rez-derez-discount";
import { quoteCorpRezCost } from "../payment/corp-rez-cost";
import { loadCounterReserveOnRez } from "../../mechanics/ice-counter-reserve";
import { recordCorpRezState } from "./corp-rez-state";
import { derezInstalledCorpIce } from "../../mechanics/corp-ice-derez";
import { payMaintenanceEntryCost } from "../../mechanics/maintenance-state";
import {
  type CardDefinition,
  type CardDefinitionId,
  type CardInstance,
  type CardInstanceId,
  type GameState,
  type LegalAction,
  type Side,
  corpIceRezPaymentBalance,
  type CorpIceRezPaymentSelection,
  bindChoiceSource,
} from "@netgrid/shared";
import { costQuotePublicPayload, type CostQuote } from "../payment";
import type {
  CardSelfRezAdditionalCostImplementation,
  CardVariableRezImplementation,
} from "../../ability-engine/definition-types";
import { cardImplementationForDefinitionId } from "../../card-implementations/registry";
import { spendCardCounter } from "../state/turn-flags-counters";
import {
  corpIceRezCreditsAvailable,
  quoteCorpIceRezPayment,
} from "../payment/corp-ice-rez-payment";
import { openCorpIceRezPaymentChoice } from "./ice-rez-payment-choice";

type CorpAgendaPointCostResult = {
  paidPoints: number;
  bonusPointsSpent: number;
  spentAgendaIds: CardInstanceId[];
  spentAgendaDefinitionIds: CardDefinitionId[];
};

export type RezCardHost = {
  state: GameState;
  cards: {
    definitionFor: (cardId: CardInstanceId) => CardDefinition;
    mustInstance: (cardId: CardInstanceId) => CardInstance;
    hasCardImplementationForDefinition: (
      definitionId: CardDefinitionId,
    ) => boolean;
    variableRezForDefinition: (
      definition: CardDefinition,
    ) => CardVariableRezImplementation | undefined;
    stableSubtypeList: (subtypes: readonly string[]) => string[];
  };
  run: {
    mustRun: () => NonNullable<GameState["run"]>;
    handleRunRootRezPostRez: (
      cardId: CardInstanceId,
      legalAction?: LegalAction,
    ) => void;
    handlePostIceRezContinuation?: (
      cardId: CardInstanceId,
      legalAction?: LegalAction,
    ) => boolean;
    beginEncounter: (cardId: CardInstanceId, legalAction?: LegalAction) => void;
  };
  payment: {
    rezCostForCard: (cardId: CardInstanceId) => number;
    assertCorpRezCostQuoteValid: (
      cardId: CardInstanceId,
      legalAction: LegalAction,
      additionalCreditCost?: number,
    ) => CostQuote;
    assertCorpRootRezCostQuoteValid: (
      cardId: CardInstanceId,
      legalAction: LegalAction,
    ) => CostQuote;
    creditCostForAction: (legalAction: LegalAction) => number;
    spendCredits: (side: Side, amount: number) => void;
  };
  corp: {
    isObligationDebtDefinition: (definitionId: CardDefinitionId) => boolean;
    spendCorpAgendaPointCost: (
      requiredPoints: number,
    ) => CorpAgendaPointCostResult;
    activeObligationCount: () => number;
  };
  runner: {
    ensureTurnFlags: () => NonNullable<GameState["runnerTurnFlags"]>;
  };
  counters: {
    setCardCounter: (
      cardId: CardInstanceId,
      counterType: string,
      amount: number,
    ) => void;
  };
  lifecycle: {
    trashCorpInstalledCardToArchives?: (
      cardId: CardInstanceId,
      legalAction: LegalAction,
    ) => void;
    executeOnRez: (
      legalAction: LegalAction,
      definition: CardDefinition,
      cardId: CardInstanceId,
    ) => void;
  };
  fort: {
    isFortTraceBitPoolSource: (cardId: CardInstanceId) => boolean;
    fortTraceBitPoolCapacityForCard: (cardId: CardInstanceId) => number;
  };
};

export type EffectDrivenCorpIceRezVariant = {
  variantId: string;
  label: string;
  additionalCreditCost: number;
  payload: NonNullable<LegalAction["payload"]>;
};

export function rezCard(
  host: RezCardHost,
  cardId: CardInstanceId,
  rootRez: boolean,
  legalAction?: LegalAction,
  options?: {
    runContinuation?: "default" | "none";
    waiveBaseCreditCost?: true;
    selectedRezPayment?: readonly CorpIceRezPaymentSelection[];
    originAction?: LegalAction;
  },
): boolean {
  const definition = host.cards.definitionFor(cardId);
  if (definition.type === "ice" && isTurnDerezLocked(host.state, cardId))
    throw Error("corp_ice_rez_locked_until_runner_turn_end");
  if (definition.type === "ice" && host.state.run?.rezLockedIceId === cardId)
    throw Error("corp_ice_rez_locked_for_current_run");
  if (
    definition.type === "ice" &&
    iceIsBugRezLocked(host.state.cardInstances[cardId])
  )
    throw Error("corp_ice_rez_locked_by_bug_counters");
  if (!corpMayRezWithPrintedRestriction(host.state, definition.id))
    throw Error("corp_printed_rez_restriction_unsatisfied");
  const derezDiscount =
    legalAction && iceRezDerezDiscountForAction(host.state, legalAction);
  const standardRezCost = host.payment.rezCostForCard(cardId);
  const waivedBaseRezCost = Math.max(0, definition.rezCost ?? 0);
  const variableRez = host.cards.variableRezForDefinition(definition);
  const waivedQuote =
    options?.waiveBaseCreditCost === true && definition.type === "ice"
      ? quoteCorpRezCost(host.state, cardId, {
          waiveBaseCreditCost: true,
          ...(variableRez
            ? {
                additionalCreditCost: Number(
                  legalAction?.payload?.variableRezAdditionalCost,
                ),
              }
            : {}),
        })
      : undefined;
  let creditCost =
    options?.waiveBaseCreditCost === true
      ? (waivedQuote?.finalCredits ?? 0)
      : standardRezCost;
  if (waivedQuote && legalAction)
    legalAction.payload = {
      ...legalAction.payload,
      ...costQuotePublicPayload(waivedQuote),
      rezCostPaid: waivedQuote.finalCredits,
    };
  let quotedVariableCreditCost = variableRez
    ? waivedQuote?.finalCredits
    : undefined;
  let operationCreditReduction = 0;
  let discountedSourceId: CardInstanceId | undefined;
  if (
    variableRez &&
    options?.waiveBaseCreditCost !== true &&
    legalAction?.type === "rez_ice" &&
    !rootRez
  ) {
    const additionalCreditCost = Number(
      legalAction.payload?.variableRezAdditionalCost,
    );
    const quote = host.payment.assertCorpRezCostQuoteValid(
      cardId,
      legalAction,
      additionalCreditCost,
    );
    if (quote.publicPayload.nextApproachRezDiscountApplied !== undefined) {
      // This complete quote includes the variable price before all final reductions.
      quotedVariableCreditCost = quote.finalCredits;
      creditCost = quote.finalCredits;
      legalAction.payload = {
        ...legalAction.payload,
        ...costQuotePublicPayload(quote),
      };
    } else if (quote.publicPayload.operationRezEffect === true) {
      const baseCredits = quote.publicPayload.operationRezBaseCredits,
        reduction = quote.publicPayload.operationRezCreditReduction;
      if (
        typeof baseCredits !== "number" ||
        !Number.isSafeInteger(baseCredits) ||
        baseCredits < 0 ||
        typeof reduction !== "number" ||
        !Number.isSafeInteger(reduction) ||
        reduction < 0
      )
        throw new Error(
          "Operation-Rez-Quote enthält keine vollständigen variablen Kosten.",
        );
      quotedVariableCreditCost = quote.finalCredits;
      operationCreditReduction = reduction;
      creditCost = baseCredits;
    } else if (derezDiscount) {
      const base = quote.publicPayload.iceRezDerezBaseCredits;
      if (typeof base !== "number" || !Number.isSafeInteger(base) || base < 0)
        throw Error("ice_rez_derez_variable_base_missing");
      quotedVariableCreditCost = quote.finalCredits;
      creditCost = base;
    } else {
      if (quote.includedAdditionalCredits !== undefined)
        quotedVariableCreditCost = quote.finalCredits;
      creditCost = quote.finalCredits;
    }
    if (derezDiscount)
      operationCreditReduction += derezDiscount.discountCredits;
  }
  const variableIceState = variableIceStateForRezAction(
    host,
    cardId,
    definition,
    creditCost,
    legalAction,
    options?.waiveBaseCreditCost === true,
    operationCreditReduction,
    quotedVariableCreditCost,
  );
  if (variableIceState) {
    creditCost =
      quotedVariableCreditCost ??
      creditCost + variableIceState.additionalCostPaid;
  }
  const shouldUseCorpRezCostQuote =
    options?.waiveBaseCreditCost !== true &&
    legalAction?.type === "rez_ice" &&
    !rootRez &&
    definition.type === "ice" &&
    !variableRez;
  if (shouldUseCorpRezCostQuote && legalAction) {
    const iceId = cardId;
    const quote = host.payment.assertCorpRezCostQuoteValid(iceId, legalAction);
    creditCost = quote.finalCredits;
    const quotePayload = costQuotePublicPayload(quote);
    const sourceId =
      typeof quotePayload.discountedRezSourceCardId === "string"
        ? (quotePayload.discountedRezSourceCardId as CardInstanceId)
        : undefined;
    if (sourceId) {
      discountedSourceId = sourceId;
    }
    legalAction.payload = {
      ...(legalAction.payload ?? {}),
      ...quotePayload,
    };
  }
  if (
    legalAction &&
    definition.type === "ice" &&
    !rootRez &&
    options?.waiveBaseCreditCost !== true &&
    options?.selectedRezPayment === undefined &&
    openCorpIceRezPaymentChoice(
      host.state,
      legalAction,
      options?.runContinuation ?? "default",
      options?.originAction ?? legalAction,
    )
  )
    return false;
  if (discountedSourceId && legalAction) {
    const sourceId = discountedSourceId;
    const run = host.run.mustRun();
    run.discountedRezUsedSourceIdsThisRun = [
      ...(run.discountedRezUsedSourceIdsThisRun ?? []),
      sourceId,
    ].sort();
    run.temporaryDiscountedRezzedIceIds = [
      ...new Set([...(run.temporaryDiscountedRezzedIceIds ?? []), cardId]),
    ].sort();
    legalAction.payload = {
      ...legalAction.payload,
      serverId: run.attackedServerId,
    };
  }
  const shouldUseCorpRootRezCostQuote =
    legalAction?.type === "rez_card" &&
    rootRez &&
    (definition.type === "asset" || definition.type === "upgrade");
  if (shouldUseCorpRootRezCostQuote && legalAction) {
    const quote = host.payment.assertCorpRootRezCostQuoteValid(
      cardId,
      legalAction,
    );
    creditCost = quote.finalCredits;
    legalAction.payload = {
      ...(legalAction.payload ?? {}),
      ...costQuotePublicPayload(quote),
    };
  }
  if (host.corp.isObligationDebtDefinition(definition.id)) {
    if (!legalAction)
      throw new Error("ACME Savings and Loan braucht eine LegalAction.");
    const agendaCost = Number(legalAction?.payload?.agendaPointCost ?? 0);
    if (!Number.isInteger(agendaCost) || agendaCost !== 1)
      throw new Error("ACME Savings and Loan kostet genau 1 Agenda-Punkt.");
    const costResult = host.corp.spendCorpAgendaPointCost(agendaCost);
    legalAction.payload = {
      ...(legalAction?.payload ?? {}),
      agendaPointCost: agendaCost,
      agendaPointCostPaid: costResult.paidPoints,
      obligationDebtAbility: "rez_with_agenda_point_cost",
      obligationDebtCountBefore: host.corp.activeObligationCount(),
      ...(costResult.bonusPointsSpent > 0
        ? { corpBonusAgendaPointsSpent: costResult.bonusPointsSpent }
        : {}),
      ...(costResult.spentAgendaDefinitionIds.length > 0
        ? {
            spentAgendaDefinitionIds:
              costResult.spentAgendaDefinitionIds.join(","),
          }
        : {}),
    };
  }
  const selfAgendaPointCost = selfRezAgendaPointCostForDefinition(definition);
  if (selfAgendaPointCost > 0) {
    if (!legalAction)
      throw new Error(
        "Self-Rez-Agenda-Punkt-Kosten brauchen eine LegalAction.",
      );
    const agendaCost = Number(legalAction.payload?.agendaPointCost ?? 0);
    if (!Number.isInteger(agendaCost) || agendaCost !== selfAgendaPointCost)
      throw new Error("Self-Rez-Agenda-Punkt-Kosten sind nicht mehr gueltig.");
    const costResult = host.corp.spendCorpAgendaPointCost(agendaCost);
    legalAction.payload = {
      ...(legalAction.payload ?? {}),
      agendaPointCost: agendaCost,
      agendaPointCostPaid: costResult.paidPoints,
      selfRezAdditionalCostKind: "agenda_point",
      ...(costResult.bonusPointsSpent > 0
        ? { corpBonusAgendaPointsSpent: costResult.bonusPointsSpent }
        : {}),
      ...(costResult.spentAgendaDefinitionIds.length > 0
        ? {
            spentAgendaDefinitionIds:
              costResult.spentAgendaDefinitionIds.join(","),
          }
        : {}),
    };
  }
  // Base-cost waivers still pay actual additional rez credits. Their existing
  // effect sequence has no optional funding choice; compulsory sources apply.
  const paymentAction =
    legalAction && definition.type === "ice" && !rootRez
      ? options?.waiveBaseCreditCost
        ? {
            ...legalAction,
            type: "rez_ice" as const,
            source: cardId,
            costs: [{ credits: creditCost }],
            payload: { cardId },
          }
        : legalAction
      : undefined;
  const paymentQuote =
    paymentAction && quoteCorpIceRezPayment(host.state, paymentAction);
  const selectedRezPayment =
    options?.selectedRezPayment ?? (paymentQuote ? [] : undefined);
  if (selectedRezPayment !== undefined) {
    if (!legalAction || definition.type !== "ice" || rootRez)
      throw new Error("corp_ice_rez_payment_context_invalid");
    const quote = paymentQuote;
    const balance =
      quote && corpIceRezPaymentBalance(quote, selectedRezPayment);
    if (!quote || !balance?.canPay || quote.creditCost !== creditCost)
      throw new Error("corp_ice_rez_payment_cost_drift");
    for (const source of balance.payments)
      spendCardCounter(
        host.state,
        source.sourceCardInstanceId,
        "bit",
        source.amount,
      );
    host.payment.spendCredits("corp", balance.regularCredits);
    const contributions = [];
    for (const paid of balance.payments) {
      const source = quote.sources.find(
        (s) => s.sourceCardInstanceId === paid.sourceCardInstanceId,
      );
      if (!source) throw Error("corp_ice_rez_payment_source_missing");
      contributions.push({
        sourceDefinitionId: source.sourceDefinitionId,
        amount: paid.amount,
      });
      if (
        source.onEmpty === "trash_source" &&
        (host.state.cardInstances[paid.sourceCardInstanceId]?.counters?.bit ??
          0) === 0
      ) {
        if (!host.lifecycle.trashCorpInstalledCardToArchives)
          throw new Error("corp_ice_rez_empty_source_trash_owner_missing");
        host.lifecycle.trashCorpInstalledCardToArchives(
          paid.sourceCardInstanceId,
          legalAction,
        );
      }
    }
    legalAction.payload = {
      ...legalAction.payload,
      corpIceRezHostedCreditsPaid: balance.hostedCredits,
      corpIceRezRegularCreditsPaid: balance.regularCredits,
      ...(contributions.length
        ? { corpIceRezContributionsJson: JSON.stringify(contributions) }
        : {}),
      rezCostPaid: creditCost,
    };
  } else host.payment.spendCredits("corp", creditCost);
  if (options?.waiveBaseCreditCost === true && legalAction) {
    legalAction.payload = {
      ...(legalAction.payload ?? {}),
      rezBaseCreditCostWaived: waivedBaseRezCost,
      rezCostPaid: creditCost,
    };
  }
  if (derezDiscount && legalAction) {
    payMaintenanceEntryCost(host.state, derezDiscount.sourceCardInstanceId);
    derezInstalledCorpIce(host.state, derezDiscount.donorIceInstanceId);
    legalAction.payload = {
      ...legalAction.payload,
      iceRezDerezSourceCardId: derezDiscount.sourceCardInstanceId,
      iceRezDerezDonorIceId: derezDiscount.donorIceInstanceId,
      iceRezDerezCostPaid: true,
      iceRezDerezSourceDefinitionId: derezDiscount.sourceDefinitionId,
      iceRezDerezDonorDefinitionId: derezDiscount.donorDefinitionId,
      iceRezDerezDonorServerId: derezDiscount.donorServerId,
      iceRezDerezDonorPosition:
        host.state.corp.servers
          .find((s) => s.id === derezDiscount.donorServerId)!
          .ice.indexOf(derezDiscount.donorIceInstanceId) + 1,
      iceRezDerezTargetDefinitionId: definition.id,
    };
  }
  finalizeCorpRezAfterPayment(
    host,
    cardId,
    definition,
    legalAction,
    variableIceState,
    options?.originAction,
  );
  const hostChoice = host.state.pendingChoice;
  if (hostChoice?.source === CORP_ARCHIVES_ICE_HOST_REZ) {
    if (
      !rootRez &&
      host.state.run &&
      options?.runContinuation !== "none" &&
      legalAction?.payload?.traceWindowSelfRez !== true
    )
      hostChoice.source = bindChoiceSource(CORP_ARCHIVES_ICE_HOST_REZ, {
        atApproach: true,
      });
    return true;
  }
  const subtypeContinuation = host.state.pendingChoice?.continuation;
  if (subtypeContinuation?.family === "corp_rez_subtype") {
    if (rootRez && options?.runContinuation !== "none")
      subtypeContinuation.after = "run_root_rez";
    return true;
  }
  if (legalAction?.payload?.traceWindowSelfRez === true) return true;
  if (options?.runContinuation === "none") return true;
  if (rootRez) {
    host.run.handleRunRootRezPostRez(cardId, legalAction);
    return true;
  }
  if (host.run.handlePostIceRezContinuation?.(cardId, legalAction)) return true;
  host.run.beginEncounter(cardId, legalAction);
  return true;
}

export function effectDrivenCorpIceRezVariants(
  definition: CardDefinition,
  availableCredits: number,
): EffectDrivenCorpIceRezVariant[] {
  if (definition.type !== "ice") return [];
  const normalizedCredits = Math.max(0, Math.floor(availableCredits));
  const variableRez = cardImplementationForDefinitionId(
    definition.id,
  )?.variableRez;
  if (!variableRez) {
    return [
      {
        variantId: "fixed",
        label: definition.title,
        additionalCreditCost: 0,
        payload: { cardId: "" },
      },
    ];
  }
  if (variableRez.kind === "x_strength") {
    const maxValue = Math.min(
      variableRez.maxValue,
      Math.floor(normalizedCredits / variableRez.additionalCostPerValue),
    );
    return Array.from(
      { length: Math.max(0, maxValue - variableRez.minValue + 1) },
      (_, offset) => variableRez.minValue + offset,
    ).map((value) => {
      const additionalCreditCost = value * variableRez.additionalCostPerValue;
      return {
        variantId: `x_strength:${value}`,
        label: `${definition.title} mit X=${value}`,
        additionalCreditCost,
        payload: {
          cardId: "",
          variableRezKind: variableRez.kind,
          baseRezCost: 0,
          variableRezAdditionalCost: additionalCreditCost,
          variableRezValue: value,
          variableRezCap: variableRez.maxValue,
          rezCostPaid: additionalCreditCost,
          effectiveStrengthAfterRez: value,
          ...(variableRez.traceLimitFromValue
            ? { effectiveTraceLimitAfterRez: value }
            : {}),
        },
      };
    });
  }
  if (variableRez.kind === "x_counters") {
    const maximum = Math.floor(
      normalizedCredits / variableRez.additionalCostPerValue,
    );
    return Array.from(
      { length: Math.max(0, maximum - variableRez.minValue + 1) },
      (_, offset) => {
        const value = variableRez.minValue + offset;
        const additionalCreditCost = value * variableRez.additionalCostPerValue;
        return {
          variantId: `${variableRez.kind}:${value}`,
          label: `${definition.title} mit X=${value} rezzen`,
          additionalCreditCost,
          payload: {
            cardId: "",
            variableRezKind: variableRez.kind,
            baseRezCost: 0,
            variableRezAdditionalCost: additionalCreditCost,
            variableRezValue: value,
            rezCostPaid: additionalCreditCost,
            rezCounterType: variableRez.counterType,
            rezCountersAdded: value,
          },
        };
      },
    );
  }
  if (variableRez.kind === "paid_end_the_run_subroutines") {
    const maxSubroutineCount = Math.floor(
      normalizedCredits / variableRez.additionalCostPerSubroutine,
    );
    return Array.from(
      {
        length: Math.max(
          0,
          maxSubroutineCount - variableRez.minSubroutines + 1,
        ),
      },
      (_, offset) => variableRez.minSubroutines + offset,
    ).map((value) => {
      const additionalCreditCost =
        value * variableRez.additionalCostPerSubroutine;
      return {
        variantId: `paid_end_the_run_subroutines:${value}`,
        label: `${definition.title} mit ${value} ETR-Subroutinen`,
        additionalCreditCost,
        payload: {
          cardId: "",
          variableRezKind: variableRez.kind,
          baseRezCost: 0,
          variableRezAdditionalCost: additionalCreditCost,
          variableRezValue: value,
          rezCostPaid: additionalCreditCost,
          effectiveSubroutineCountAfterRez: value,
        },
      };
    });
  }
  const baseSubtypes = hostStableSubtypeList(variableRez.baseSubtypes);
  const alternateSubtypes = hostStableSubtypeList(
    variableRez.alternateSubtypes,
  );
  return [
    {
      variantId: "alternate_subtype:base",
      label: `${definition.title} als ${baseSubtypes.join("/")}`,
      additionalCreditCost: 0,
      payload: {
        cardId: "",
        variableRezKind: variableRez.kind,
        baseRezCost: 0,
        variableRezAdditionalCost: 0,
        variableRezValue: 0,
        rezCostPaid: 0,
        selectedSubtypesAfterRez: baseSubtypes.join(","),
      },
    },
    ...(normalizedCredits >= variableRez.additionalCost
      ? [
          {
            variantId: "alternate_subtype:alternate",
            label: `${definition.title} als ${alternateSubtypes.join("/")}`,
            additionalCreditCost: variableRez.additionalCost,
            payload: {
              cardId: "",
              variableRezKind: variableRez.kind,
              baseRezCost: 0,
              variableRezAdditionalCost: variableRez.additionalCost,
              variableRezValue: 1,
              rezCostPaid: variableRez.additionalCost,
              selectedSubtypesAfterRez: alternateSubtypes.join(","),
            },
          },
        ]
      : []),
  ];
}

export function effectDrivenCorpIceRezAgendaPointCost(
  definition: CardDefinition,
): number {
  return selfRezAgendaPointCostForDefinition(definition);
}

/**
 * Completes the canonical rez lifecycle after an external Engine payment
 * contract has paid all mandatory costs. This is intentionally separate from
 * run continuation so scored-agenda install/rez sequences cannot accidentally
 * start an encounter outside a run.
 */
export function finalizeCorpRezAfterExternalPayment(
  host: RezCardHost,
  cardId: CardInstanceId,
  legalAction: LegalAction,
): void {
  const instance = host.cards.mustInstance(cardId);
  const definition = host.cards.definitionFor(cardId);
  if (definition.type === "ice" && isTurnDerezLocked(host.state, cardId))
    throw Error("corp_ice_rez_locked_until_runner_turn_end");
  if (instance.rezzed)
    throw new Error("Die extern bezahlte Rez-Karte ist bereits gerezzed.");
  if (
    definition.type !== "ice" &&
    definition.type !== "asset" &&
    definition.type !== "upgrade"
  )
    throw new Error("Diese Karte kann nicht extern gerezzed werden.");
  finalizeCorpRezAfterPayment(host, cardId, definition, legalAction);
}

function finalizeCorpRezAfterPayment(
  host: RezCardHost,
  cardId: CardInstanceId,
  definition: CardDefinition,
  legalAction?: LegalAction,
  variableIceState?: CardInstance["variableIceState"],
  originAction?: LegalAction,
): void {
  const { state } = host;
  state.cardInstances[cardId] = {
    ...host.cards.mustInstance(cardId),
    rezzed: true,
    faceup: true,
    ...(variableIceState ? { variableIceState } : {}),
  };
  recordCorpRezState(
    state,
    cardId,
    definition,
    host.runner.ensureTurnFlags,
    legalAction,
  );
  if (variableIceState?.family === "x_counters") {
    const rule = host.cards.variableRezForDefinition(definition);
    if (rule?.kind !== "x_counters")
      throw Error("x_counters_rez_effect_missing");
    loadCounterReserveOnRez(
      state,
      cardId,
      definition,
      rule.counterType,
      variableIceState.value,
      legalAction,
    );
  }
  if (host.fort.isFortTraceBitPoolSource(cardId)) {
    const capacity = host.fort.fortTraceBitPoolCapacityForCard(cardId);
    host.counters.setCardCounter(cardId, "bit", capacity);
    if (legalAction) {
      legalAction.payload = {
        ...(legalAction.payload ?? {}),
        sourceDefinitionId: definition.id,
        counterType: "bit",
        addedCounterAmount: capacity,
        remainingCounters: capacity,
      };
    }
  }
  if (corpRezSubtypeChoices(state, cardId)) {
    const origin = originAction ?? legalAction;
    if (!origin) throw Error("corp_rez_subtype_origin_action_missing");
    startCorpRezSubtypeChoice(state, cardId, origin);
  }
  if (legalAction) host.lifecycle.executeOnRez(legalAction, definition, cardId);
}

function selfRezAdditionalCostsForDefinition(
  definition: CardDefinition,
): readonly CardSelfRezAdditionalCostImplementation[] {
  if (definition.type !== "ice") return [];
  return (
    cardImplementationForDefinitionId(definition.id)?.selfRezAdditionalCosts ??
    []
  );
}

function selfRezAgendaPointCostForDefinition(
  definition: CardDefinition,
): number {
  return selfRezAdditionalCostsForDefinition(definition)
    .filter(
      (cost) => cost.kind === "agenda_point" && cost.visibility === "public",
    )
    .reduce((sum, cost) => sum + Math.max(0, Math.floor(cost.amount)), 0);
}

function normalizeSubtypeLabel(subtype: string): string {
  return subtype
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "");
}

function variableIceStateForRezAction(
  host: RezCardHost,
  cardId: CardInstanceId,
  definition: CardDefinition,
  baseRezCost: number,
  legalAction?: LegalAction,
  baseCreditCostWaived = false,
  creditReduction = 0,
  quotedCreditCost?: number,
): CardInstance["variableIceState"] | undefined {
  const variableRez = host.cards.variableRezForDefinition(definition);
  if (!variableRez) return undefined;
  if (!legalAction) throw new Error("Variable ICE brauchen eine LegalAction.");
  if (legalAction.payload?.cardId !== cardId)
    throw new Error("Variable Rez-Zielkarte ist ungueltig.");
  const additionalCost = Number(legalAction.payload.variableRezAdditionalCost);
  const value = Number(legalAction.payload.variableRezValue);
  const rezCostPaid = Number(legalAction.payload.rezCostPaid);
  const actionCreditCost = host.payment.creditCostForAction(legalAction);
  if (
    !Number.isInteger(additionalCost) ||
    additionalCost < 0 ||
    !Number.isInteger(value) ||
    value < 0 ||
    rezCostPaid !==
      (quotedCreditCost ??
        Math.max(0, baseRezCost + additionalCost - creditReduction)) ||
    (!baseCreditCostWaived && actionCreditCost !== rezCostPaid) ||
    host.state.corp.credits + corpIceRezCreditsAvailable(host.state) <
      rezCostPaid
  )
    throw new Error("Variable Rez-Kosten sind nicht mehr gueltig.");
  if (variableRez.kind === "x_strength") {
    if (
      legalAction.payload.variableRezKind !== variableRez.kind ||
      additionalCost !== value * variableRez.additionalCostPerValue ||
      value < variableRez.minValue ||
      value > variableRez.maxValue ||
      legalAction.payload.variableRezCap !== variableRez.maxValue ||
      legalAction.payload.effectiveStrengthAfterRez !== value ||
      (variableRez.traceLimitFromValue &&
        legalAction.payload.effectiveTraceLimitAfterRez !== value)
    )
      throw new Error("Variable X-Staerke ist nicht legal.");
    return {
      family: "x_strength",
      additionalCostPaid: Math.min(additionalCost, rezCostPaid),
      value,
      cap: variableRez.maxValue,
      strength: value,
      ...(variableRez.traceLimitFromValue ? { traceLimit: value } : {}),
    };
  }
  if (variableRez.kind === "x_counters") {
    if (
      legalAction.payload.variableRezKind !== variableRez.kind ||
      value < variableRez.minValue ||
      additionalCost !== value * variableRez.additionalCostPerValue ||
      legalAction.payload.rezCounterType !== variableRez.counterType ||
      legalAction.payload.rezCountersAdded !== value
    )
      throw Error("variable_counter_rez_binding_invalid");
    return {
      family: "x_counters",
      additionalCostPaid: Math.min(additionalCost, rezCostPaid),
      value,
    };
  }
  if (variableRez.kind === "alternate_subtype") {
    const selectedSubtypesRaw = String(
      legalAction.payload.selectedSubtypesAfterRez ?? "",
    );
    const expectedBaseSubtypes = host.cards.stableSubtypeList(
      variableRez.baseSubtypes,
    );
    const expectedAlternateSubtypes = host.cards.stableSubtypeList(
      variableRez.alternateSubtypes,
    );
    const selectedSubtypes = host.cards.stableSubtypeList(
      selectedSubtypesRaw ? selectedSubtypesRaw.split(",") : [],
    );
    const isBaseChoice =
      value === 0 &&
      additionalCost === 0 &&
      selectedSubtypes.join(",") === expectedBaseSubtypes.join(",");
    const isAlternateChoice =
      value === 1 &&
      additionalCost === variableRez.additionalCost &&
      selectedSubtypes.join(",") === expectedAlternateSubtypes.join(",");
    if (
      legalAction.payload.variableRezKind !== variableRez.kind ||
      (!isBaseChoice && !isAlternateChoice)
    )
      throw new Error("Variable Subtyp-Auswahl ist nicht legal.");
    return {
      family: "alternate_subtype",
      additionalCostPaid: Math.min(additionalCost, rezCostPaid),
      value,
      selectedSubtypes,
    };
  }
  if (
    legalAction.payload.variableRezKind !== variableRez.kind ||
    additionalCost % variableRez.additionalCostPerSubroutine !== 0 ||
    value !== additionalCost / variableRez.additionalCostPerSubroutine ||
    value < variableRez.minSubroutines ||
    legalAction.payload.effectiveSubroutineCountAfterRez !== value
  )
    throw new Error("Variable ETR-Zusatzkosten sind nicht legal.");
  return {
    family: "paid_end_the_run_subroutines",
    additionalCostPaid: Math.min(additionalCost, rezCostPaid),
    value,
    subroutineCount: value,
  };
}

function hostStableSubtypeList(subtypes: readonly string[]): string[] {
  return [...new Set(subtypes.map(normalizeSubtypeLabel))].sort();
}
