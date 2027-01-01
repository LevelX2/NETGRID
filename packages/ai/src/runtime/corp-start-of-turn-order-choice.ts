import { isBoundChoiceSource } from "@netgrid/shared";
import { planningCardByDefinitionId } from "@netgrid/cards/planning";
import type { AiDecisionInput, LegalAction } from "@netgrid/shared";
import {
  automaticFiniteHostedWithdrawalProfile,
  hostedWithdrawalProfile,
} from "../corp/economy/hosted-credit-reserve-facts";
import { iceReserveProfile } from "../corp/defense/ice-reserve";

import {
  corpStartOfTurnAutomaticEffect,
  corpStartOfTurnOptionalDrawProfile,
  corpStartOfTurnPureCreditProfile,
  corpStartOfTurnRecurringCreditProfile,
} from "./corp-canonical-card-facts";
import { exactCurrentChoiceAction } from "./plan-bound-choice-contract";

type PendingChoice = NonNullable<
  AiDecisionInput["playerView"]["pendingChoice"]
>;
type PendingChoiceOption = PendingChoice["options"][number];

type BoundCorpStartOption = Readonly<{
  optionId: string;
  sourceCardInstanceId: string;
  definitionId: number;
  drawCount: number;
  orderClass:
    | "optional_draw"
    | "pure_credit_gain"
    | "action_gain"
    | "hq_agenda_reveal"
    | "optional_ice_install"
    | "optional_ice_repair"
    | "optional_ice_convoy"
    | "optional_advancement";
}>;

/**
 * Completes the mandatory Engine ordering of every due source it can bind.
 * It makes no strategic choice: optional draws, installations, reveals and
 * hosted withdrawal amounts remain with their own later decision.
 */
export function selectedCorpStartOfTurnOrderChoiceOptionId(
  input: AiDecisionInput,
  action: LegalAction,
  choice: PendingChoice,
  selectableOptions: readonly PendingChoiceOption[],
): string | undefined {
  const optionIds = new Set(choice.options.map((option) => option.id));
  const exactRuleWindow =
    input.side === "corp" &&
    choice.side === "corp" &&
    choice.kind === "select_cards" &&
    choice.choiceId === `corp_start_order_${input.playerView.stateVersion}` &&
    isBoundChoiceSource(choice.source, "corp_start.order", {
      stateVersion: input.playerView.stateVersion,
    }) &&
    choice.stateVersion === input.playerView.stateVersion &&
    choice.visibility === "hidden_info_barrier" &&
    choice.minSelections === 1 &&
    choice.maxSelections === 1 &&
    selectableOptions.length === choice.options.length &&
    exactCurrentChoiceAction(input, choice) === action &&
    new Set(selectableOptions.map((option) => option.id)).size ===
      optionIds.size &&
    selectableOptions.every((option) => optionIds.has(option.id));
  if (!exactRuleWindow) return undefined;

  const bound = selectableOptions.map((option) =>
    boundCorpStartOption(input, option),
  );
  if (bound.some((option) => option === undefined)) return undefined;
  const complete = bound as BoundCorpStartOption[];
  if (
    new Set(complete.map((option) => option.sourceCardInstanceId)).size !==
    complete.length
  )
    return undefined;
  const repair = complete
    .filter((o) => o.orderClass === "optional_ice_repair")
    .sort((left, right) =>
      left.sourceCardInstanceId.localeCompare(right.sourceCardInstanceId),
    )[0];
  // This free repair cannot spend credits, draw, or install a card. Resolve it
  // before choosing among the remaining potentially dependent start effects.
  if (repair) return repair.optionId;
  if (complete.some((option) => option.orderClass === "optional_ice_convoy")) {
    // Movement changes fort geometry for later optional installations; take
    // automatic credit sources first, then handle the convoy using the
    // board the Engine resolves (including removal of an emptied source).
    const options = complete.filter((o) => o.orderClass === "pure_credit_gain");
    const available = options.length
      ? options
      : complete.filter((o) => o.orderClass === "optional_ice_convoy");
    return available.sort((a, b) =>
      a.sourceCardInstanceId.localeCompare(b.sourceCardInstanceId),
    )[0]?.optionId;
  }
  // Resources first: credits and actions depend on nothing else. Draws may add
  // an agenda to show. A present overload advancement commits a click and
  // liquid credits, so it comes last, after the fort geometry is settled.
  const installFirst = complete.some(
    (option) => option.orderClass === "optional_advancement",
  );
  const priority: Record<BoundCorpStartOption["orderClass"], number> = {
    optional_ice_repair: 0,
    pure_credit_gain: 1,
    action_gain: 2,
    optional_ice_convoy: 3,
    optional_draw: 5,
    hq_agenda_reveal: 6,
    optional_ice_install: installFirst ? 4 : 7,
    optional_advancement: 8,
  };
  return complete.sort(
    (left, right) =>
      priority[left.orderClass] - priority[right.orderClass] ||
      left.sourceCardInstanceId.localeCompare(right.sourceCardInstanceId),
  )[0]?.optionId;
}

function boundCorpStartOption(
  input: AiDecisionInput,
  option: PendingChoiceOption,
): BoundCorpStartOption | undefined {
  if (
    option.selectable === false ||
    typeof option.value !== "string" ||
    option.id !== `source_${option.value}`
  ) {
    return undefined;
  }
  const convoy = input.playerView.servers
    .flatMap(({ ice }) => ice)
    .find(
      (card) =>
        card.instanceId === option.value &&
        card.known &&
        card.rezzed &&
        !card.maintenance &&
        card.definitionId !== undefined &&
        planningCardByDefinitionId(card.definitionId)?.engine
          .corpStartIceConvoy,
    );
  if (convoy?.definitionId)
    return {
      optionId: option.id,
      sourceCardInstanceId: convoy.instanceId,
      definitionId: convoy.definitionId,
      drawCount: 0,
      orderClass: "optional_ice_convoy",
    };
  const installed = input.playerView.servers
    .flatMap((server) => server.root)
    .find(
      (card) =>
        card.instanceId === option.value &&
        card.known !== false &&
        card.rezzed === true &&
        !card.maintenance &&
        typeof card.definitionId === "number",
    );
  if (
    installed?.definitionId !== undefined &&
    planningCardByDefinitionId(installed.definitionId)?.engine
      .uniqueDirectLongtail?.kind === "corp_start_overload_advance"
  )
    return {
      optionId: option.id,
      sourceCardInstanceId: installed.instanceId,
      definitionId: installed.definitionId,
      drawCount: 0,
      orderClass: "optional_advancement",
    };
  if (
    installed &&
    (corpStartOfTurnPureCreditProfile(installed.definitionId) ||
      (installed.controller === "corp" &&
        installed.known &&
        corpStartOfTurnRecurringCreditProfile(installed.definitionId) &&
        Number.isSafeInteger(installed.counters?.recurring_credit) &&
        (installed.counters?.recurring_credit ?? 0) > 0) ||
      (hostedWithdrawalProfile(installed.definitionId) &&
        (installed.counters?.bit ?? 0) > 0) ||
      (installed.controller === "corp" &&
        automaticFiniteHostedWithdrawalProfile(installed.definitionId) &&
        Number.isSafeInteger(installed.counters?.bit) &&
        (installed.counters?.bit ?? 0) > 0))
  )
    return {
      optionId: option.id,
      sourceCardInstanceId: installed.instanceId,
      definitionId: installed.definitionId!,
      drawCount: 0,
      orderClass: "pure_credit_gain",
    };
  if (
    installed?.definitionId !== undefined &&
    planningCardByDefinitionId(installed.definitionId)?.engine.lifecycle
      ?.on_corp_start_optional_strain_repair
  )
    return {
      optionId: option.id,
      sourceCardInstanceId: installed.instanceId,
      definitionId: installed.definitionId,
      drawCount: 0,
      orderClass: "optional_ice_repair",
    };
  const source = (input.playerView.own.scoreArea ?? []).find(
    (card) =>
      card.instanceId === option.value &&
      card.known !== false &&
      typeof card.definitionId === "number",
  );
  if (source?.definitionId !== undefined &&
      corpStartOfTurnPureCreditProfile(source.definitionId, "scored"))
    return {
      optionId: option.id,
      sourceCardInstanceId: source.instanceId,
      definitionId: source.definitionId,
      drawCount: 0,
      orderClass: "pure_credit_gain",
    };
  const reserveSource = installed ?? source;
  const automatic = corpStartOfTurnAutomaticEffect(reserveSource);
  if (reserveSource?.definitionId !== undefined && automatic)
    return {
      optionId: option.id,
      sourceCardInstanceId: reserveSource.instanceId,
      definitionId: reserveSource.definitionId,
      drawCount: 0,
      orderClass: automatic,
    };
  const reserve = iceReserveProfile(reserveSource?.definitionId);
  if (
    reserveSource?.definitionId &&
    reserve?.installWindow === "start_of_owner_turn" &&
    (reserve.availability === "installed" ? !!installed : !!source)
  )
    return {
      optionId: option.id,
      sourceCardInstanceId: reserveSource.instanceId,
      definitionId: reserveSource.definitionId,
      drawCount: 0,
      orderClass: "optional_ice_install",
    };
  const profile = corpStartOfTurnOptionalDrawProfile(source?.definitionId);
  return source?.definitionId && profile
    ? {
        optionId: option.id,
        sourceCardInstanceId: source.instanceId,
        definitionId: source.definitionId,
        drawCount: profile.drawCount,
        orderClass: "optional_draw",
      }
    : undefined;
}
