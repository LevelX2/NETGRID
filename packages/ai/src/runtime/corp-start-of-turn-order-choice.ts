import { planningCardByDefinitionId } from "@netgrid/cards/planning";
import type { AiDecisionInput, LegalAction } from "@netgrid/shared";
import {
  automaticFiniteHostedWithdrawalProfile,
  hostedWithdrawalProfile,
} from "../corp/economy/hosted-credit-reserve-facts";
import {
  iceReserveProfile,
  corpIceReserveStartOrder,
} from "../corp/defense/ice-reserve";

import {
  corpStartOfTurnOptionalDrawProfile,
  corpStartOfTurnPureCreditProfile,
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
    | "automatic_finite_credit_cashout"
    | "optional_ice_install"
    | "optional_ice_repair"
    | "optional_ice_convoy"
    | "optional_advancement";
}>;

/**
 * Completes mandatory Engine ordering for equivalent optional-draw copies or
 * a complete set of commuting pure credit gains. It makes no strategic choice;
 * later optional draws and hosted withdrawal amounts remain with their plan owner.
 * Reserve sources delegate their ordering policy to Defense after these bindings.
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
    choice.source === `corp_start.order:${input.playerView.stateVersion}` &&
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
  const automatic = complete.filter(
    (o) => o.orderClass === "automatic_finite_credit_cashout",
  );
  if (automatic.length) {
    // Depletion can trash the source and collapse its fort. Bind only the
    // supported mixed convoy window: settle automatic income first, then let
    // Defense re-evaluate the convoy from the new board and its fresh choices.
    if (
      !complete.some((o) => o.orderClass === "optional_ice_convoy") ||
      complete.some(
        (o) =>
          ![
            "pure_credit_gain",
            "automatic_finite_credit_cashout",
            "optional_ice_convoy",
          ].includes(o.orderClass),
      )
    )
      return undefined;
    const pure = complete.filter((o) => o.orderClass === "pure_credit_gain");
    return (pure.length ? pure : automatic).sort((a, b) =>
      a.sourceCardInstanceId.localeCompare(b.sourceCardInstanceId),
    )[0]?.optionId;
  }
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
    // commuting automatic credit sources first, then handle the convoy.
    const options = complete.filter((o) => o.orderClass === "pure_credit_gain");
    const available = options.length
      ? options
      : complete.filter((o) => o.orderClass === "optional_ice_convoy");
    return available.sort((a, b) =>
      a.sourceCardInstanceId.localeCompare(b.sourceCardInstanceId),
    )[0]?.optionId;
  }
  if (complete.some((option) => option.orderClass === "optional_advancement")) {
    // Resolve resources/geometry before committing a click and liquid credits.
    const priority = {
      pure_credit_gain: 0,
      automatic_finite_credit_cashout: 0,
      optional_ice_install: 1,
      optional_draw: 2,
      optional_advancement: 3,
      optional_ice_repair: 0,
      optional_ice_convoy: 1,
    } as const;
    return complete.sort(
      (a, b) =>
        priority[a.orderClass] - priority[b.orderClass] ||
        a.sourceCardInstanceId.localeCompare(b.sourceCardInstanceId),
    )[0]?.optionId;
  }
  if (complete.some((option) => option.orderClass === "optional_ice_install"))
    return corpIceReserveStartOrder(
      complete.flatMap((o) =>
        o.orderClass === "automatic_finite_credit_cashout" ||
        o.orderClass === "optional_ice_repair" ||
        o.orderClass === "optional_ice_convoy" ||
        o.orderClass === "optional_advancement"
          ? []
          : [{ ...o, orderClass: o.orderClass }],
      ),
    );
  if (
    new Set(complete.map((option) => option.sourceCardInstanceId)).size !==
      complete.length ||
    !(
      complete.every((option) => option.orderClass === "pure_credit_gain") ||
      (complete.every((option) => option.orderClass === "optional_draw") &&
        new Set(complete.map((option) => option.definitionId)).size === 1 &&
        new Set(complete.map((option) => option.drawCount)).size === 1)
    )
  ) {
    return undefined;
  }
  return complete.sort((left, right) =>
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
    installed?.known === true &&
    installed.definitionId !== undefined &&
    automaticFiniteHostedWithdrawalProfile(installed.definitionId) &&
    Number.isSafeInteger(installed.counters?.bit) &&
    (installed.counters?.bit ?? 0) > 0
  )
    return {
      optionId: option.id,
      sourceCardInstanceId: installed.instanceId,
      definitionId: installed.definitionId,
      drawCount: 0,
      orderClass: "automatic_finite_credit_cashout",
    };
  if (
    installed &&
    (corpStartOfTurnPureCreditProfile(installed.definitionId) ||
      (hostedWithdrawalProfile(installed.definitionId) &&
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
  const reserveSource = installed ?? source;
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
