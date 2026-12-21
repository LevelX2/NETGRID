import {
  RUNNER_DRAW_PROJECTION_SCHEMA_VERSION,
  type LegalAction,
} from "@netgrid/shared";
import { isNonNegativeSafeInteger } from "./values";

import type {
  ChoiceContext,
  ChoiceOption,
  OptionMetadata,
} from "./choice-context";

export function sanitizeRunnerDrawOption(
  {
    choice,
    playerViewSide,
    playerViewStateVersion,
    ownRig,
    ownHeap,
  }: Pick<
    ChoiceContext,
    | "choice"
    | "playerViewSide"
    | "playerViewStateVersion"
    | "ownRig"
    | "ownHeap"
  >,
  option: ChoiceOption,
  metadata: OptionMetadata,
  sanitizeLegalAction: (action: LegalAction) => LegalAction,
) {
  const normalDraw =
    playerViewSide === "runner" &&
    choice.side === "runner" &&
    (choice.source === "maintenance.normal_completion_draw" ||
      choice.source === "installation.first_reinstallation_draw" ||
      choice.source === "damage.first_suffered_draw") &&
    option.id === "draw";
  const hardwareReveal =
    playerViewSide === "runner" && choice.side === "runner" &&
    choice.source === "runner.on_play_hardware_reveal" && option.id !== "decline";
  let runnerDrawProjection: typeof option.runnerDrawProjection;
  if (normalDraw || hardwareReveal) {
    const q = option.runnerDrawProjection;
    if (
      choice.stateVersion !== playerViewStateVersion ||
      !q ||
      q.schemaVersion !== RUNNER_DRAW_PROJECTION_SCHEMA_VERSION ||
      ![
        q.projectedGrossDrawCount,
        q.projectedPostDrawDispositionCount,
        q.projectedNetHandDelta,
        q.visibleDrawTaxSourceCount,
      ].every(isNonNegativeSafeInteger) ||
      q.projectedGrossDrawCount - q.projectedPostDrawDispositionCount !==
        q.projectedNetHandDelta ||
      !isNonNegativeSafeInteger(option.metadata?.amount) ||
      option.metadata!.amount! <= 0 ||
      !(
        (choice.source === "maintenance.normal_completion_draw" || hardwareReveal) && ownHeap
          ? [...ownRig, ...ownHeap]
          : ownRig
      ).some(
        (c) =>
          c.known &&
          c.instanceId === choice.sourceCardInstanceId &&
          c.definitionId === choice.sourceCardDefinitionId,
      )
    )
      throw Error("invalid_normal_maintenance_draw_quote");
    runnerDrawProjection = {
      schemaVersion: q.schemaVersion,
      projectedGrossDrawCount: q.projectedGrossDrawCount,
      projectedPostDrawDispositionCount: q.projectedPostDrawDispositionCount,
      projectedNetHandDelta: q.projectedNetHandDelta,
      visibleDrawTaxSourceCount: q.visibleDrawTaxSourceCount,
    };
    if (hardwareReveal && (!isNonNegativeSafeInteger(option.metadata?.creditAmount) ||
        !option.card?.known || option.card.type !== "hardware" || option.card.instanceId !== option.id))
      throw Error("invalid_optional_hardware_reveal_quote");
    metadata = {
      ...metadata,
      amount: option.metadata!.amount!,
      ...(hardwareReveal ? { creditAmount: option.metadata!.creditAmount! } : {}),
    };
  }
  if (
    choice.source === "runner_start.reserve_trade" &&
    playerViewSide === "runner"
  ) {
    const m = option.metadata;
    if (
      choice.side !== "runner" ||
      !option.card?.known ||
      option.card.instanceId !== option.value ||
      option.card.programReserve?.sourceCardId !==
        choice.sourceCardInstanceId ||
      !m ||
      !["sell", "return", "keep", "install"].includes(m.optionKind ?? "") ||
      (option.id === "sell" &&
        (typeof m.creditAmount !== "number" ||
          !Number.isSafeInteger(m.creditAmount) ||
          m.creditAmount < 0))
    )
      throw Error("invalid_reserve_trade_option");
    if (
      m.optionKind === "install" &&
      (!Number.isSafeInteger(m.installPoolCreditCost) ||
        m.installPoolCreditCost! < 0)
    )
      throw Error("invalid_reserve_trade_payment_quote");
    metadata = {
      ...metadata,
      optionKind: m.optionKind!,
      ...(m.optionKind === "install"
        ? { installPoolCreditCost: m.installPoolCreditCost! }
        : {}),
      ...(option.id === "sell" ? { creditAmount: m.creditAmount! } : {}),
    };
  }
  let runnerInstallAction: LegalAction | undefined;
  if (
    playerViewSide === "runner" &&
    choice.side === "runner" &&
    (choice.source === "runner.draw_then_optional_grip_install" ||
      (choice.source === "runner_start.reserve_trade" &&
        option.id !== "sell" &&
        option.id !== "keep" &&
        option.id !== "return"))
  ) {
    const q = option.runnerInstallAction;
    if (
      !q ||
      choice.stateVersion !== playerViewStateVersion ||
      q.expiresAtStateVersion !== playerViewStateVersion ||
      q.side !== "runner" ||
      q.type !== "install_card" ||
      !option.card?.known ||
      option.card.instanceId !== option.value ||
      q.payload?.cardId !== option.value ||
      !["program", "hardware"].includes(option.card.type ?? "") ||
      q.costs.some((cost) => (cost.clicks ?? 0) !== 0)
    )
      throw Error("invalid_runner_optional_grip_install_quote");
    if (
      !Number.isSafeInteger(option.metadata?.installPoolCreditCost) ||
      option.metadata!.installPoolCreditCost! < 0
    )
      throw Error("invalid_runner_optional_install_pool_quote");
    metadata = {
      ...metadata,
      installPoolCreditCost: option.metadata!.installPoolCreditCost!,
    };
    runnerInstallAction = sanitizeLegalAction(q);
  }
  return { metadata, runnerDrawProjection, runnerInstallAction };
}
