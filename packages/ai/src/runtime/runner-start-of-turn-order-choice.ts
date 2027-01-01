import {
  readCompleteChoiceBindings,
  type AiDecisionInput,
  type LegalAction,
} from "@netgrid/shared";
import { planningCardByDefinitionId } from "@netgrid/cards/planning";

import {
  runnerStartOfTurnAlternatingHostedCredit,
  runnerStartOfTurnCountedCreditRate,
  runnerStartOfTurnCreditProfile,
  runnerStartOfTurnDelayedInstallCountdownProfile,
  runnerStartOfTurnOptionalInstalledCardConversionProfile,
  runnerStartOfTurnOwnCreditDeposit,
  runnerStartOfTurnRandomEffectProfile,
} from "./runner-canonical-card-facts";
import { exactCurrentChoiceAction } from "./plan-bound-choice-contract";

type PendingChoice = NonNullable<
  AiDecisionInput["playerView"]["pendingChoice"]
>;
type PendingChoiceOption = PendingChoice["options"][number];

type BoundStartOfTurnOption = {
  optionId: string;
  sourceCardInstanceId: string;
  orderClass:
    | "delayed_agenda_score"
    | "random_effect"
    | "credit_loss"
    | "credit_gain"
    | "hosted_credit_setup"
    | "hardware_reserve_roll"
    | "connection_upkeep"
    | "territory_upkeep"
    | "private_inspection"
    | "turn_start_action"
    | "optional_installed_card_conversion"
    | "reserve_install"
    | "grip_install"
    | "delayed_install_countdown";
  amount: number;
};

export function selectedRunnerStartOfTurnOrderChoiceOptionId(
  input: AiDecisionInput,
  action: LegalAction,
  choice: PendingChoice,
  selectableOptions: readonly PendingChoiceOption[],
): string | undefined {
  const sourceStateVersion = runnerStartOrderSourceStateVersion(choice.source);
  const exactRuleWindow =
    input.side === "runner" &&
    choice.side === "runner" &&
    choice.kind === "select_cards" &&
    choice.choiceId === `runner_start_order_${input.playerView.stateVersion}` &&
    sourceStateVersion === input.playerView.stateVersion &&
    choice.stateVersion === input.playerView.stateVersion &&
    choice.visibility === "hidden_info_barrier" &&
    choice.minSelections === 1 &&
    choice.maxSelections === 1 &&
    selectableOptions.length === choice.options.length &&
    exactCurrentChoiceAction(input, choice) === action;
  if (!exactRuleWindow) return undefined;

  const bound = selectableOptions.map((option) =>
    boundStartOfTurnOption(input, option),
  );
  if (
    bound.some((option) => option === undefined) ||
    new Set(bound.map((option) => option?.sourceCardInstanceId)).size !==
      bound.length
  ) {
    return undefined;
  }

  return (bound as BoundStartOfTurnOption[]).sort(
    (left, right) =>
      startOfTurnOrderRank(right.orderClass) -
        startOfTurnOrderRank(left.orderClass) ||
      right.amount - left.amount ||
      left.sourceCardInstanceId.localeCompare(right.sourceCardInstanceId),
  )[0]?.optionId;
}

function boundStartOfTurnOption(
  input: AiDecisionInput,
  option: PendingChoiceOption,
): BoundStartOfTurnOption | undefined {
  if (
    option.selectable === false ||
    typeof option.value !== "string" ||
    option.id !== `source_${option.value}`
  ) {
    return undefined;
  }
  const source = (input.playerView.own.rig ?? []).find(
    (card) =>
      card.instanceId === option.value &&
      card.known !== false &&
      typeof card.definitionId === "number",
  );
  const delayedAgendaPoints = option.metadata?.runnerStartDelayedAgendaPoints;
  if (delayedAgendaPoints !== undefined) {
    if (
      source ||
      !Number.isSafeInteger(delayedAgendaPoints) ||
      delayedAgendaPoints < 0
    ) {
      return undefined;
    }
    return {
      optionId: option.id,
      sourceCardInstanceId: option.value,
      orderClass: "delayed_agenda_score",
      amount: delayedAgendaPoints,
    };
  }
  if (!source?.definitionId) return undefined;

  const engine = planningCardByDefinitionId(source.definitionId)?.engine;
  if (
    source.known &&
    source.rezzed &&
    !source.maintenance &&
    source.owner === "runner" &&
    source.controller === "runner"
  ) {
    const binding = {
      optionId: option.id,
      sourceCardInstanceId: source.instanceId,
    };
    const territory = engine?.runnerTerritory;
    const upkeepCredits = territory?.upkeepCredits;
    if (
      source.type === "resource" &&
      territory?.kind === "replace_older_territories" &&
      typeof upkeepCredits === "number" &&
      Number.isSafeInteger(upkeepCredits) &&
      upkeepCredits > 0
    ) {
      // The order only opens pay-or-trash; it is not a fixed loss.
      return {
        ...binding,
        orderClass: "territory_upkeep",
        amount: upkeepCredits,
      };
    }
    const inspection = engine?.runnerStartPrivateInspection;
    if (
      source.type === "resource" &&
      inspection?.visibility === "hidden_info_barrier" &&
      inspection.cardsPerSource === 1 &&
      (inspection.kind === "look_corp_rd_per_source"
        ? inspection.corpShuffleCreditCost === 1
        : inspection.kind === "corp_select_hq_per_source" ||
          inspection.kind === "look_runner_stack_per_source")
    ) {
      // Neither the private cards nor the Corp's own choice is known yet.
      return { ...binding, orderClass: "private_inspection", amount: 0 };
    }
    const turnStartAction = engine?.uniqueDirectLongtail?.kind;
    if (
      turnStartAction === "runner_start_turn_forced_random_action" ||
      turnStartAction === "runner_start_turn_drip_counter_action_or_core_damage"
    )
      // Mandatory and free. The order reveals the result before later choices.
      return { ...binding, orderClass: "turn_start_action", amount: 0 };
    const deposit = runnerStartOfTurnOwnCreditDeposit(source.definitionId);
    if (deposit !== undefined)
      return { ...binding, orderClass: "hosted_credit_setup", amount: deposit };
    const counted = runnerStartOfTurnCountedCreditRate(source.definitionId);
    // The due source never costs anything; its current total is Engine-owned.
    if (counted !== undefined)
      return { ...binding, orderClass: "credit_gain", amount: counted };
    if (runnerStartOfTurnAlternatingHostedCredit(source.definitionId)) {
      const current = source.counters?.bit ?? 0;
      if (!Number.isSafeInteger(current) || current < 0) return undefined;
      // Preserve current cash-loss/income ordering; an empty deposit does
      // not fund the current turn. Resolve it before a possible conversion.
      return current > 0
        ? { ...binding, orderClass: "credit_gain", amount: 1 }
        : { ...binding, orderClass: "hosted_credit_setup", amount: 0 };
    }
    const reserveRoll = engine?.runnerUtilityLongtail;
    const reserveCredits = engine?.restrictedHostedCreditSource;
    if (
      source.type === "program" &&
      reserveRoll?.kind === "optional_start_turn_hardware_credit_roll" &&
      reserveRoll.visibility === "public" &&
      reserveRoll.expiry === "end_of_runner_turn" &&
      reserveRoll.dieFaces === 6 &&
      reserveRoll.amountByRoll.join(",") === "1,1,1,2,2,3" &&
      reserveCredits?.counterType === "bit" &&
      reserveCredits.availability === "runner_installed" &&
      reserveCredits.onEmpty === "retain" &&
      reserveCredits.usableFor.length === 1 &&
      reserveCredits.usableFor[0] === "install_hardware" &&
      (source.counters?.bit ?? 0) === 0
    ) {
      // The order selects the due source, not the optional roll or its
      // outcome. This reserve does not fund general Runner costs.
      return { ...binding, orderClass: "hardware_reserve_roll", amount: 0 };
    }
    if (
      engine?.runnerConnectionRunProgramme?.kind ===
        "connection_upkeep_distinct_fort_runs" &&
      engine.runnerConnectionRunProgramme.visibility === "public"
    )
      return { ...binding, orderClass: "connection_upkeep", amount: 0 };
    if (
      engine?.uniqueDirectLongtail?.kind ===
      "runner_start_grip_install_then_overload"
    )
      return { ...binding, orderClass: "grip_install", amount: 0 };
    if (
      engine?.runnerReserveTrade &&
      input.playerView.specialZones?.setAside.some(
        (c) => c.known && c.programReserve?.sourceCardId === source.instanceId,
      )
    )
      return { ...binding, orderClass: "reserve_install", amount: 0 };
  }

  const profile = runnerStartOfTurnCreditProfile(source.definitionId);
  const randomEffectProfile = runnerStartOfTurnRandomEffectProfile(
    source.definitionId,
  );
  const optionalConversionProfile =
    runnerStartOfTurnOptionalInstalledCardConversionProfile(
      source.definitionId,
    );
  const delayedInstallCountdownProfile =
    runnerStartOfTurnDelayedInstallCountdownProfile(source.definitionId);
  return profile
    ? {
        optionId: option.id,
        sourceCardInstanceId: source.instanceId,
        orderClass: profile.orderClass,
        amount: profile.amount,
      }
    : randomEffectProfile
      ? {
          optionId: option.id,
          sourceCardInstanceId: source.instanceId,
          orderClass: randomEffectProfile.orderClass,
          amount: Math.max(
            randomEffectProfile.maximumDamage,
            randomEffectProfile.maximumExtraActions,
          ),
        }
      : optionalConversionProfile
        ? {
            optionId: option.id,
            sourceCardInstanceId: source.instanceId,
            orderClass: optionalConversionProfile.orderClass,
            amount: optionalConversionProfile.gainCredits,
          }
        : delayedInstallCountdownProfile
          ? {
              optionId: option.id,
              sourceCardInstanceId: source.instanceId,
              orderClass: delayedInstallCountdownProfile.orderClass,
              amount: 1,
            }
          : undefined;
}

function runnerStartOrderSourceStateVersion(
  source: string,
): number | undefined {
  return readCompleteChoiceBindings(source, "runner_start.order")?.stateVersion;
}

function startOfTurnOrderRank(
  orderClass: BoundStartOfTurnOption["orderClass"],
): number {
  // Resolve a guaranteed scoring effect before other due effects.
  if (orderClass === "delayed_agenda_score") return 5;
  // Apply income first. Offer the reserved card before committing hand
  // resources, so the subsequent hand evaluation sees the actual new rig.
  if (orderClass === "hosted_credit_setup") return 1.75;
  if (orderClass === "hardware_reserve_roll") return 1.625;
  if (orderClass === "reserve_install") return 1.5;
  if (orderClass === "grip_install") return 1.25;
  if (orderClass === "connection_upkeep") return 1.125;
  // Gain available information before a discretionary upkeep decision, but
  // preserve the priority of guaranteed credit income over both.
  if (orderClass === "private_inspection") return 1.875;
  if (orderClass === "turn_start_action") return 3.5;
  if (orderClass === "territory_upkeep") return 0.5;
  // Credit losses resolve before gains. The order is neutral while sufficient
  // credits exist and strictly better for the Runner at the zero-credit floor.
  return orderClass === "random_effect"
    ? 4
    : orderClass === "credit_loss"
      ? 3
      : orderClass === "credit_gain"
        ? 2
        : orderClass === "optional_installed_card_conversion"
          ? 1
          : 0;
}
