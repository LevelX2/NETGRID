import type { CardEffectFamilyInput } from "./family-runtime";
import { selectedHostedCreditAmount } from "@netgrid/cards/engine";
import { executeHostedCreditAddition } from "../hosted-credit-addition";

export function executeHostedCreditEffect(
  input: CardEffectFamilyInput,
): boolean {
  const {
    context,
    effect,
    index,
    publicPayload,
    resolvedEffects,
    runtime,
    state,
  } = input;

  switch (effect.kind) {
    case "alternate_hosted_credit_at_turn_start": {
      runtime.assertPublicVisibility(effect.kind, effect.visibility);
      const source = state.cardInstances[context.sourceCardId];
      if (
        !source ||
        context.controller !== "runner" ||
        context.reason !== "start_of_turn"
      )
        throw Error("alternate_hosted_credit_source_not_at_runner_turn_start");
      const replacement =
        (source.counters?.bit ?? 0) > 0
          ? ({
              kind: "take_hosted_credits",
              source: "source",
              recipient: "controller",
              amount: 1,
              visibility: "public",
            } as const)
          : ({
              kind: "add_hosted_credits",
              target: "source",
              amount: 1,
              visibility: "public",
            } as const);
      return executeHostedCreditEffect({ ...input, effect: replacement });
    }
    case "add_hosted_credits": {
      const result = executeHostedCreditAddition(state, context, effect, index);
      runtime.mergePublicPayload(publicPayload, result.publicPayload);
      resolvedEffects.push(...result.resolvedEffects);
      return true;
    }
    case "take_hosted_credits": {
      runtime.assertPublicVisibility("take_hosted_credits", effect.visibility);
      if ((effect as { source?: string }).source !== "source")
        throw new Error("take_hosted_credits effect source must be source.");
      if ((effect as { recipient?: string }).recipient !== "controller")
        throw new Error(
          "take_hosted_credits effect recipient must be controller.",
        );
      const mode = effect.mode ?? "up_to_amount_if_available";
      if (
        mode !== "up_to_amount_if_available" &&
        mode !== "all" &&
        mode !== "chosen_up_to_amount"
      )
        throw new Error(
          "take_hosted_credits effect mode must be up_to_amount_if_available, chosen_up_to_amount or all.",
        );
      if (mode === "up_to_amount_if_available") {
        if (effect.amount === undefined)
          throw new Error(
            "take_hosted_credits amount mode requires an amount.",
          );
        if (!Number.isSafeInteger(effect.amount) || effect.amount < 0)
          throw Error("take_hosted_credits_amount_invalid");
      }
      if (!context.takeHostedCredits)
        throw new Error(
          "take_hosted_credits effect requires a takeHostedCredits execution context.",
        );
      const side = runtime.recipientSide(context, effect.recipient);
      const takeResult = context.takeHostedCredits(
        context.sourceCardId,
        side,
        mode === "all"
          ? "all"
          : mode === "chosen_up_to_amount"
            ? selectedHostedCreditAmount(
                effect,
                state.cardInstances[context.sourceCardId]?.counters?.bit ?? 0,
                context.selectedHostedCreditAmount,
              )
            : effect.amount!,
      );
      runtime.mergePublicPayload(publicPayload, takeResult.publicPayload);
      resolvedEffects.push({
        effectId: runtime.publicEffectId(context, index, "take_hosted_credits"),
        kind: "take_hosted_credits",
        visibility: effect.visibility,
        side,
        amount: takeResult.amount,
        counterType: "bit",
        removedCounterAmount: takeResult.amount,
        remainingCounters: takeResult.hostedCreditsAfter,
        reason: runtime.effectReason(context),
        ...(context.sourceDefinitionId
          ? { sourceDefinitionId: context.sourceDefinitionId }
          : {}),
        ...(context.sourceTitle ? { sourceTitle: context.sourceTitle } : {}),
      });
      return true;
    }
    case "transfer_hosted_credits": {
      runtime.assertPublicVisibility(
        "transfer_hosted_credits",
        effect.visibility,
      );
      const amount = Math.floor(Number(context.xValue ?? 0));
      runtime.assertPositiveIntegerAmount("transfer_hosted_credits", amount);
      if (effect.amount.kind !== "x_value" || amount < effect.amount.min)
        throw new Error("transfer_hosted_credits amount profile is invalid.");
      if (effect.direction === "controller_to_source") {
        if (!runtime.spendCreditsIfAvailable(state, context.controller, amount))
          throw new Error("Nicht genug Credits für den Bit-Transfer.");
        if (!context.addHostedCredits)
          throw new Error(
            "transfer_hosted_credits requires an addHostedCredits execution context.",
          );
        const addResult = context.addHostedCredits(
          context.sourceCardId,
          amount,
        );
        runtime.mergePublicPayload(publicPayload, addResult.publicPayload);
        resolvedEffects.push({
          effectId: runtime.publicEffectId(
            context,
            index,
            "add_hosted_credits",
          ),
          kind: "add_hosted_credits",
          visibility: effect.visibility,
          side: context.controller,
          amount: addResult.amount,
          ...(context.depositActivationFee !== undefined
            ? { paidCredits: context.depositActivationFee }
            : {}),
          counterType: "bit",
          addedCounterAmount: addResult.amount,
          remainingCounters: addResult.hostedCreditsAfter,
          reason: runtime.effectReason(context),
          ...(context.sourceDefinitionId
            ? { sourceDefinitionId: context.sourceDefinitionId }
            : {}),
          ...(context.sourceTitle ? { sourceTitle: context.sourceTitle } : {}),
        });
        return true;
      }
      if (effect.direction !== "source_to_controller")
        throw new Error("transfer_hosted_credits direction is invalid.");
      if (!context.takeHostedCredits)
        throw new Error(
          "transfer_hosted_credits requires a takeHostedCredits execution context.",
        );
      const takeResult = context.takeHostedCredits(
        context.sourceCardId,
        context.controller,
        amount,
      );
      if (takeResult.amount !== amount)
        throw new Error("Die Quelle enthält nicht genug Bits.");
      runtime.mergePublicPayload(publicPayload, takeResult.publicPayload);
      resolvedEffects.push({
        effectId: runtime.publicEffectId(context, index, "take_hosted_credits"),
        kind: "take_hosted_credits",
        visibility: effect.visibility,
        side: context.controller,
        amount: takeResult.amount,
        counterType: "bit",
        removedCounterAmount: takeResult.amount,
        remainingCounters: takeResult.hostedCreditsAfter,
        reason: runtime.effectReason(context),
        ...(context.sourceDefinitionId
          ? { sourceDefinitionId: context.sourceDefinitionId }
          : {}),
        ...(context.sourceTitle ? { sourceTitle: context.sourceTitle } : {}),
      });
      return true;
    }
    case "trash_source_when_empty": {
      runtime.assertPublicVisibility(
        "trash_source_when_empty",
        effect.visibility,
      );
      if ((effect as { source?: string }).source !== "source")
        throw new Error(
          "trash_source_when_empty effect source must be source.",
        );
      if (!context.trashSourceWhenEmpty)
        throw new Error(
          "trash_source_when_empty effect requires a trashSourceWhenEmpty execution context.",
        );
      const trashResult = context.trashSourceWhenEmpty(context.sourceCardId);
      runtime.mergePublicPayload(publicPayload, trashResult.publicPayload);
      if (!trashResult.sourceTrashed) return true;
      resolvedEffects.push({
        effectId: runtime.publicEffectId(
          context,
          index,
          "trash_source_when_empty",
        ),
        kind: "trash_source_when_empty",
        visibility: effect.visibility,
        side: context.controller,
        amount: 1,
        reason: runtime.effectReason(context),
        ...(context.sourceDefinitionId
          ? { sourceDefinitionId: context.sourceDefinitionId }
          : {}),
        ...(context.sourceTitle ? { sourceTitle: context.sourceTitle } : {}),
      });
      return true;
    }
    default:
      return false;
  }
}
