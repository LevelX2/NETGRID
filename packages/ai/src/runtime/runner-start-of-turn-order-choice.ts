import type { AiDecisionInput, LegalAction } from "@netgrid/shared";
import { planningCardByDefinitionId } from "@netgrid/cards/planning";

import {
  runnerStartOfTurnCreditProfile,
  runnerStartOfTurnDelayedInstallCountdownProfile,
  runnerStartOfTurnOptionalInstalledCardConversionProfile,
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
  const match = /^runner_start\.order:([1-9][0-9]*)$/.exec(source);
  if (!match) return undefined;
  const value = Number(match[1]);
  return Number.isSafeInteger(value) ? value : undefined;
}

function startOfTurnOrderRank(
  orderClass: BoundStartOfTurnOption["orderClass"],
): number {
  // Resolve a guaranteed scoring effect before other due effects.
  if (orderClass === "delayed_agenda_score") return 5;
  // Apply income first. Offer the reserved card before committing hand
  // resources, so the subsequent hand evaluation sees the actual new rig.
  if (orderClass === "reserve_install") return 1.5;
  if (orderClass === "grip_install") return 1.25;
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
