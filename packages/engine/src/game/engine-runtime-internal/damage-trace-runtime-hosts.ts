import {
  type CardDefinitionId,
  type CardInstanceId,
  type CounterType,
  type GameState,
} from "@netgrid/shared";
import {
  corpInstalledCardIds,
  definitionFor,
  mustInstance,
} from "../state/card-server-lookup";
import {
  addCardCounter,
  cardCounter,
  spendCardCounter,
} from "../state/turn-flags-counters";
import {applyRunnerTraceCounterRunStartEffects,resumeRunnerTraceCounterRunStartEffects} from "../run/run-start-damage";
import { cardImplementationForDefinitionId } from "../../card-implementations/registry";
import {
  runnerTraceCounterEffectDefinitions,
  traceCounterEffectDefinitionFor,
} from "../trace/runner-counter-effects";
import { rabbitTraceLimitReductionForIceTrace } from "../trace/ice-trace-limit";
import type {
  CardRemainingReplacementLongtailImplementation,
  CardRunnerUtilityLongtailImplementation,
  CardUniqueDirectLongtailImplementation,
} from "../../ability-engine/definition-types";

export function createDamageTraceRuntimeHosts(): import("./damage-trace-runtime-port").DamageTraceRuntimePort {
  function runnerCounterDisplayName(counterType: CounterType): string {
    if (counterType === "trace_tag_counter") return "Data-Raven-Counter";
    if (counterType === "baskerville") return "Baskerville-Counter";
    if (counterType === "cerberus") return "Cerberus-Counter";
    if (counterType === "mastiff") return "Mastiff-Counter";
    if (counterType === "obsolescence") return "Obsoleszenzmarker";
    if (counterType === "doppelganger") return "Doppelganger-Counter";
    return "Counter";
  }

  function runnerUtilityLongtailKindForDefinition(
    definitionId: CardDefinitionId,
  ): CardRunnerUtilityLongtailImplementation["kind"] | undefined {
    return cardImplementationForDefinitionId(definitionId)
      ?.runnerUtilityLongtail?.kind;
  }

  function runnerUtilityLongtailKindForCard(
    state: GameState,
    cardId: CardInstanceId,
  ): CardRunnerUtilityLongtailImplementation["kind"] | undefined {
    return runnerUtilityLongtailKindForDefinition(
      definitionFor(state, cardId).id,
    );
  }

  function runnerUtilityLongtailImplementationForCard(
    state: GameState,
    cardId: CardInstanceId,
  ): CardRunnerUtilityLongtailImplementation | undefined {
    return cardImplementationForDefinitionId(definitionFor(state, cardId).id)
      ?.runnerUtilityLongtail;
  }

  function uniqueDirectLongtailImplementationForDefinition(
    definitionId: CardDefinitionId,
  ): CardUniqueDirectLongtailImplementation | undefined {
    return cardImplementationForDefinitionId(definitionId)
      ?.uniqueDirectLongtail;
  }

  function uniqueDirectLongtailKindForDefinition(
    definitionId: CardDefinitionId,
  ): CardUniqueDirectLongtailImplementation["kind"] | undefined {
    return uniqueDirectLongtailImplementationForDefinition(definitionId)?.kind;
  }

  function uniqueDirectLongtailImplementationForCard(
    state: GameState,
    cardId: CardInstanceId,
  ): CardUniqueDirectLongtailImplementation | undefined {
    return uniqueDirectLongtailImplementationForDefinition(
      definitionFor(state, cardId).id,
    );
  }

  function uniqueDirectLongtailKindForCard(
    state: GameState,
    cardId: CardInstanceId,
  ): CardUniqueDirectLongtailImplementation["kind"] | undefined {
    return uniqueDirectLongtailImplementationForCard(state, cardId)?.kind;
  }

  function remainingReplacementLongtailImplementationForDefinition(
    definitionId: CardDefinitionId,
  ): CardRemainingReplacementLongtailImplementation | undefined {
    return cardImplementationForDefinitionId(definitionId)
      ?.remainingReplacementLongtail;
  }

  function remainingReplacementLongtailKindForDefinition(
    definitionId: CardDefinitionId,
  ): CardRemainingReplacementLongtailImplementation["kind"] | undefined {
    return remainingReplacementLongtailImplementationForDefinition(definitionId)
      ?.kind;
  }

  function remainingReplacementLongtailImplementationForCard(
    state: GameState,
    cardId: CardInstanceId,
  ): CardRemainingReplacementLongtailImplementation | undefined {
    return remainingReplacementLongtailImplementationForDefinition(
      definitionFor(state, cardId).id,
    );
  }

  function remainingReplacementLongtailKindForCard(
    state: GameState,
    cardId: CardInstanceId,
  ): CardRemainingReplacementLongtailImplementation["kind"] | undefined {
    return remainingReplacementLongtailImplementationForCard(state, cardId)
      ?.kind;
  }

  function isObligationDebtDefinition(definitionId: CardDefinitionId): boolean {
    return (
      remainingReplacementLongtailKindForDefinition(definitionId) ===
      "obligation_debt"
    );
  }

  function isDrawTaxSourceDefinition(
    state: GameState,
    cardId: CardInstanceId,
  ): boolean {
    return (
      remainingReplacementLongtailKindForCard(state, cardId) ===
      "runner_draw_tax_tag"
    );
  }

  function isCorpInstalledEconomyCreditSource(
    state: GameState,
    cardId: CardInstanceId,
  ): boolean {
    return (
      remainingReplacementLongtailKindForCard(state, cardId) ===
      "basic_credit_diversion_to_recurring_credits"
    );
  }

  function isCorpTraceCounterPoolSource(
    state: GameState,
    cardId: CardInstanceId,
  ): boolean {
    return (
      remainingReplacementLongtailKindForCard(state, cardId) ===
      "trace_bit_counter_pool_asset"
    );
  }

  function corpTraceCounterPoolSourceIds(state: GameState): CardInstanceId[] {
    return corpInstalledCardIds(state)
      .filter((cardId) => {
        const instance = state.cardInstances[cardId];
        return (
          instance?.rezzed === true &&
          isCorpTraceCounterPoolSource(state, cardId)
        );
      })
      .sort();
  }

  function corpTraceCounterPoolCounterType(
    state: GameState,
    cardId: CardInstanceId,
  ): "bit" | "power" {
    return remainingReplacementLongtailImplementationForCard(state, cardId)
      ?.kind === "trace_bit_counter_pool_asset"
      ? "bit"
      : "power";
  }

  function corpTraceCounterPoolTotal(state: GameState): number {
    return corpTraceCounterPoolSourceIds(state).reduce(
      (sum, cardId) =>
        sum +
        cardCounter(
          state,
          cardId,
          corpTraceCounterPoolCounterType(state, cardId),
        ),
      0,
    );
  }

  function spendCorpTraceCounterPoolCounters(
    state: GameState,
    amount: number,
  ): number {
    let remaining = Math.max(0, Math.floor(amount));
    let spent = 0;
    for (const cardId of corpTraceCounterPoolSourceIds(state)) {
      if (remaining <= 0) break;
      const counterType = corpTraceCounterPoolCounterType(state, cardId);
      const available = cardCounter(state, cardId, counterType);
      const cardSpent = Math.min(available, remaining);
      if (cardSpent <= 0) continue;
      spendCardCounter(state, cardId, counterType, cardSpent);
      remaining -= cardSpent;
      spent += cardSpent;
    }
    return spent;
  }

  function addCorpTraceCounterPoolCounters(state: GameState): number {
    let added = 0;
    for (const cardId of corpTraceCounterPoolSourceIds(state)) {
      const rule = remainingReplacementLongtailImplementationForCard(
        state,
        cardId,
      );
      if (rule?.kind !== "trace_bit_counter_pool_asset")
        throw new Error("trace_counter_pool_rule_missing");
      addCardCounter(
        state,
        cardId,
        corpTraceCounterPoolCounterType(state, cardId),
        rule.addAfterTrace,
      );
      added += rule.addAfterTrace;
    }
    return added;
  }

  return {
    runnerTraceCounterEffectDefinitions,
    runnerCounterDisplayName,
    traceCounterEffectDefinitionFor,
    runnerUtilityLongtailKindForDefinition,
    runnerUtilityLongtailKindForCard,
    runnerUtilityLongtailImplementationForCard,
    uniqueDirectLongtailImplementationForDefinition,
    uniqueDirectLongtailKindForDefinition,
    uniqueDirectLongtailImplementationForCard,
    uniqueDirectLongtailKindForCard,
    remainingReplacementLongtailImplementationForDefinition,
    remainingReplacementLongtailKindForDefinition,
    remainingReplacementLongtailImplementationForCard,
    remainingReplacementLongtailKindForCard,
    isObligationDebtDefinition,
    isDrawTaxSourceDefinition,
    isCorpInstalledEconomyCreditSource,
    isCorpTraceCounterPoolSource,
    applyRunnerTraceCounterRunStartEffects,
    resumeRunnerTraceCounterRunStartEffects,
    corpTraceCounterPoolSourceIds,
    corpTraceCounterPoolCounterType,
    corpTraceCounterPoolTotal,
    spendCorpTraceCounterPoolCounters,
    addCorpTraceCounterPoolCounters,
    rabbitTraceLimitReductionForIceTrace,
  };
}
