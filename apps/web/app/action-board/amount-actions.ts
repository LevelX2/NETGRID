import { actionAmountParameterKey } from "@netgrid/shared";
import type {
  LegalAction,
  VisibleChoiceRequest,
} from "../../lib/presented-player-view";
import type { ActionPresentationMessageKey } from "../../i18n/action-presentation";

type Prompt = Extract<ActionPresentationMessageKey, `amountPrompt${string}`>;
type AmountVariant = {
  prompt: Prompt;
  value: number;
  price?: number;
  varying: string[];
};
export type AmountGroup = {
  kind: "amount";
  prompt: Prompt;
  options: { action: LegalAction; value: number; price?: number }[];
};

function natural(value: unknown): number {
  if (typeof value !== "number" || !Number.isSafeInteger(value) || value < 0)
    throw Error("action_amount_invalid");
  return value;
}

// Only the selector and its quoted consequences may differ. Never infer
// amounts from labels, offer IDs, ordering or a fixed payout.
function variant(action: LegalAction): AmountVariant | undefined {
  const { type, payload: p } = action;
  if (!p) return;
  const amount = (
    prompt: Prompt,
    field: string,
    ...derived: string[]
  ): AmountVariant => ({
    prompt,
    value: natural(p[field]),
    varying: [field, ...derived],
  });
  const priced = (variant: AmountVariant, extra = 0) => ({
    ...variant,
    price: action.costs.reduce(
      (sum, c) => sum + natural(c.credits ?? 0),
      extra,
    ),
  });
  if (
    type === "play_operation" &&
    p.corpUtilityAbility === "trash_up_to_from_rd_gain_credits"
  )
    return amount(
      "amountPromptTrashRd",
      "operationRdTrashAmount",
      "operationRdTrashCredits",
      "gainCreditsAmount",
    );
  if (
    (type === "rez_ice" ||
      type === "rez_card" ||
      (type === "play_operation" && p.operationRezEffect === true)) &&
    (p.variableRezKind === "x_strength" ||
      p.variableRezKind === "x_counters" ||
      p.variableRezKind === "paid_end_the_run_subroutines")
  ) {
    // Sacrifice and discount sources have separate, named payment labels.
    if (
      p.iceRezDerezDonorIceId !== undefined ||
      p.iceRezDerezSourceCardId !== undefined ||
      p.discountedRezSourceCardId !== undefined
    )
      return;
    const prompt =
      p.variableRezKind === "x_counters"
        ? "amountPromptRezCounters"
        : p.variableRezKind === "paid_end_the_run_subroutines"
          ? "amountPromptRezEnd"
          : p.effectiveTraceLimitAfterRez !== undefined
            ? "amountPromptRezTrace"
            : "amountPromptRezStrength";
    return priced(
      amount(
        prompt,
        "variableRezValue",
        "variableRezAdditionalCost",
        "rezCostPaid",
        "effectiveStrengthAfterRez",
        "effectiveTraceLimitAfterRez",
        "effectiveSubroutineCountAfterRez",
        "rezCountersAdded",
        "operationRezActionId",
        "operationRezCreditCost",
        "operationPaidRezRunQuoteJson",
      ),
      type === "play_operation" ? natural(p.operationRezCreditCost) : 0,
    );
  }
  switch (actionAmountParameterKey(type, p)) {
    case "pumpAmount":
      if (p.futureActionDebtAdded === p.pumpAmount)
        return priced(
          amount(
            "amountPromptPump",
            "pumpAmount",
            "futureActionDebtAdded",
            "pumpStrengthAmount",
          ),
        );
      return;
    case "removeTagAmount":
      if (p.removeTagAmount !== p.cardImplementationTagAmount)
        throw Error("action_tag_amount_mismatch");
      return amount(
        "amountPromptTags",
        "removeTagAmount",
        "cardImplementationTagAmount",
      );
    case "hostedCreditTakeAmount":
      return amount(
        "amountPromptWithdraw",
        "hostedCreditTakeAmount",
        "gainCreditsAmount",
        "cardImplementationHostedCreditCashOutMaxUses",
      );
    case "iceRepairAmount":
      return amount(
        "amountPromptRepair",
        "iceRepairAmount",
        "corpIceCounterRepairQuoteJson",
      );
    case "xValue":
      if (
        type === "activated_card_ability" &&
        p.cardImplementationEffectKind === "transfer_hosted_credits"
      ) {
        if (
          p.hostedCreditTransferDirection !== "controller_to_source" &&
          p.hostedCreditTransferDirection !== "source_to_controller"
        )
          throw Error("action_transfer_direction_invalid");
        return amount(
          p.hostedCreditTransferDirection === "controller_to_source"
            ? "amountPromptDeposit"
            : "amountPromptWithdraw",
          "xValue",
          "hostedCreditTransferAmount",
        );
      }
      if (
        type === "play_event" &&
        p.damageType === "core" &&
        p.damageCannotBePrevented === true &&
        p.damageAmount === p.xValue &&
        p.gainCreditsAmount !== undefined
      )
        return amount(
          "amountPromptDamage",
          "xValue",
          "gainCreditsAmount",
          "damageAmount",
        );
      if (type !== "play_operation") return;
      if (p.corpUtilityAbility === "pay_to_add_partition_counters")
        return priced(
          amount(
            "amountPromptPartition",
            "xValue",
            "partitionProjectedTrashCost",
            "partitionAdditionalCreditCost",
          ),
        );
      if (p.corpUtilityAbility === "x_future_actions_and_credit_forfeit")
        return priced(
          amount("amountPromptTurns", "xValue", "actionCapacityDurationTurns"),
        );
      if (p.hardwareTrashByCounterTrashCount === p.xValue)
        return priced(
          amount(
            "amountPromptHardware",
            "xValue",
            "hardwareTrashByCounterTrashCount",
          ),
        );
      if (
        p.variableCostKind === "printed_play_cost" &&
        p.targetCardId !== undefined &&
        p.targetRezCost !== undefined
      )
        return priced(
          amount(
            "amountPromptKludge",
            "xValue",
            "operationFreeRezRunQuoteJson",
          ),
        );
  }
}

export function groupAmountActions(actions: LegalAction[]) {
  const entries: (AmountGroup | { kind: "action"; action: LegalAction })[] = [];
  const groups = new Map<string, AmountGroup>();
  for (const action of actions) {
    const selector = variant(action);
    if (!selector) {
      entries.push({ kind: "action", action });
      continue;
    }
    const { prompt, value, price, varying } = selector;
    const fixed = (fields: object | undefined) =>
      Object.entries(fields ?? {}).filter(([k]) => !varying.includes(k));
    const key = JSON.stringify([
      prompt,
      action.side,
      action.source,
      action.type,
      action.timingPoint,
      action.expiresAtStateVersion,
      action.visibility,
      action.abilityRef,
      action.effectRef,
      action.targetRequirements,
      action.choiceRequirements,
      price === undefined
        ? action.costs
        : action.costs.map(({ credits, ...rest }) => rest),
      fixed(action.executionParameters),
      fixed(action.payload),
    ]);
    let group = groups.get(key);
    if (!group) {
      group = { kind: "amount", prompt, options: [] };
      groups.set(key, group);
      entries.push(group);
    }
    group.options.push({
      action,
      value,
      ...(price === undefined ? {} : { price }),
    });
  }
  return entries.flatMap<(typeof entries)[number]>((entry) => {
    if (entry.kind === "action") return [entry];
    const { options } = entry;
    if (
      (options.length === 1 && entry.prompt !== "amountPromptTrashRd") ||
      new Set(options.map((o) => o.value)).size !== options.length
    )
      return options.map(({ action }) => ({ kind: "action" as const, action }));
    options.sort((a, b) => a.value - b.value);
    return [entry];
  });
}

export function isAmountChoice(choice: VisibleChoiceRequest) {
  switch (choice.presentationKey) {
    case "extra_draw":
    case "hosted_credit_withdrawal":
    case "negotiated_exchange_amount":
    case "negotiated_exchange_scored_amount":
    case "negotiated_exchange_publicity_amount":
    case "negotiated_exchange_virus_amount":
    case "bad_publicity_trade_amount":
    case "rd_cut":
    case "run_bit_spend":
    case "credit_loss_spend":
      return (
        choice.maxSelections === 1 &&
        choice.options.length > 1 &&
        choice.options.every(
          (o) =>
            typeof o.value === "number" &&
            Number.isSafeInteger(o.value) &&
            o.value >= 0,
        ) &&
        new Set(choice.options.map((o) => o.value)).size ===
          choice.options.length
      );
    default:
      return false;
  }
}
