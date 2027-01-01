import {
  lastCorpTurnScoring,
  runnerAgendaScorePayoutUses,
} from "../../mechanics/recent-corp-agenda-score";
import {
  quoteRunnerStartCreditRefresh,
  applyRunnerStartCreditRefresh,
} from "../../mechanics/runner-start-credit-refresh";
import { publicCounterMutation } from "../../mechanics/public-counter-mutations";
import { executeCreditLoss } from "../credit-loss";
import type { CardEffectFamilyInput } from "./family-runtime";
import { projectedCreditGain } from "../installed-unrezzed-ice-condition";
import { stateDependentCreditEffect } from "@netgrid/cards/engine";

export function executeCreditEffect(input: CardEffectFamilyInput): boolean {
  const {
    state,
    context,
    effect,
    index,
    publicPayload,
    resolvedEffects,
    runtime,
  } = input;

  switch (effect.kind) {
    case "refresh_runner_stealth_credits_as_turn_start": {
      if (context.controller !== "runner" || effect.visibility !== "public")
        throw Error("stealth_refresh_actor_invalid");
      for (const entry of quoteRunnerStartCreditRefresh(state, true)) {
        applyRunnerStartCreditRefresh(state, entry);
        if (entry.after === entry.before) continue;
        resolvedEffects.push({
          effectId: runtime.publicEffectId(
            context,
            index,
            `stealth-refresh:${entry.cardId}`,
          ),
          kind: "counter_change",
          visibility: "public",
          side: "runner",
          reason: "refresh_runner_stealth_credits_as_turn_start",
          ...(context.sourceDefinitionId
            ? { sourceDefinitionId: context.sourceDefinitionId }
            : {}),
          ...(context.sourceTitle ? { sourceTitle: context.sourceTitle } : {}),
          cardDefinitionId: entry.definitionId,
          cardTitle: entry.title,
          counterType: entry.counterType,
          amount: Math.abs(entry.after - entry.before),
          remainingCounters: entry.after,
          counterMutation: publicCounterMutation({
            operation: "refresh",
            counterType: entry.counterType,
            before: entry.before,
            after: entry.after,
            scope: {
              kind: "public_card",
              side: "runner",
              cardInstanceId: entry.cardId,
            },
          }),
        });
      }
      return true;
    }
    case "gain_runner_credits_per_last_corp_score": {
      runtime.assertPublicVisibility(effect.kind, effect.visibility);
      const score = lastCorpTurnScoring(state);
      if (
        context.controller !== "runner" ||
        !score.scoredAsset ||
        runnerAgendaScorePayoutUses(state) >= effect.maxPerRunnerTurn
      )
        throw Error("last_corp_score_payout_not_legal");
      const gain = runtime.gainCredits(
        state,
        "runner",
        score.points * effect.amountPerAgendaPoint,
      );
      runtime.mergePublicPayload(publicPayload, gain.publicPayload);
      // The play counts toward the limit. The calculation belongs only to its own credit effect.
      publicPayload.runnerLastCorpScorePayout = true;
      resolvedEffects.push({
        effectId: runtime.publicEffectId(context, index, effect.kind),
        kind: "gain_credits",
        visibility: "public",
        side: "runner",
        amount: gain.creditedAmount,
        lastCorpScoredPoints: score.points,
        reason: runtime.effectReason(context),
        ...(context.sourceDefinitionId
          ? { sourceDefinitionId: context.sourceDefinitionId }
          : {}),
      });
      return true;
    }
    case "gain_credits": {
      const amount = projectedCreditGain(state, context.controller, effect);
      if (
        amount === 0 &&
        effect.condition?.kind === "controller_has_installed_unrezzed_ice"
      )
        return true;
      if (!stateDependentCreditEffect(effect))
        runtime.assertPositiveIntegerAmount("gain_credits", amount);
      const side = runtime.recipientSide(context, effect.recipient);
      const gain = runtime.gainCredits(state, side, amount);
      runtime.mergePublicPayload(publicPayload, gain.publicPayload);
      if (state.pendingCorpCreditGainReplacement) return true;
      resolvedEffects.push({
        effectId: runtime.publicEffectId(context, index, "gain_credits"),
        kind: "gain_credits",
        visibility: effect.visibility,
        side,
        amount: gain.creditedAmount,
        reason: runtime.effectReason(context),
        ...(context.sourceDefinitionId
          ? { sourceDefinitionId: context.sourceDefinitionId }
          : {}),
        ...(context.sourceTitle ? { sourceTitle: context.sourceTitle } : {}),
      });
      return true;
    }
    case "gain_credits_for_runner_trash_history": {
      runtime.assertPublicVisibility(
        "gain_credits_for_runner_trash_history",
        effect.visibility,
      );
      const amount =
        state.runnerTurnFlags?.trashedAdvertisementThisTurn === true
          ? effect.advertisementAmount
          : state.runnerTurnFlags?.trashedTransactionsThisTurn === true
            ? effect.transactionsAmount
            : 0;
      runtime.assertPositiveIntegerAmount(
        "gain_credits_for_runner_trash_history",
        amount,
      );
      const gain = runtime.gainCredits(state, context.controller, amount);
      runtime.mergePublicPayload(publicPayload, gain.publicPayload);
      resolvedEffects.push({
        effectId: runtime.publicEffectId(context, index, "gain_credits"),
        kind: "gain_credits",
        visibility: effect.visibility,
        side: context.controller,
        amount: gain.creditedAmount,
        reason: runtime.effectReason(context),
        ...(context.sourceDefinitionId
          ? { sourceDefinitionId: context.sourceDefinitionId }
          : {}),
        ...(context.sourceTitle ? { sourceTitle: context.sourceTitle } : {}),
      });
      return true;
    }
    case "gain_credits_per_advancement_counter_on_source": {
      runtime.assertPositiveIntegerAmount(
        "gain_credits_per_advancement_counter_on_source",
        effect.amountPerCounter,
      );
      runtime.assertPublicVisibility(
        "gain_credits_per_advancement_counter_on_source",
        effect.visibility,
      );
      const source = state.cardInstances[context.sourceCardId];
      if (!source)
        throw new Error(
          "gain_credits_per_advancement_counter_on_source source is missing.",
        );
      const advancementCounterCount =
        context.sourceAdvancementCountersBeforeCosts ??
        Math.max(0, Math.floor(source.advancementCounters));
      const amount = advancementCounterCount * effect.amountPerCounter;
      const side = runtime.recipientSide(context, effect.recipient);
      const gain = runtime.gainCredits(state, side, amount);
      runtime.mergePublicPayload(publicPayload, gain.publicPayload);
      publicPayload.advancementCounterCount = advancementCounterCount;
      resolvedEffects.push({
        effectId: runtime.publicEffectId(
          context,
          index,
          "gain_credits_per_advancement_counter_on_source",
        ),
        kind: "gain_credits",
        visibility: effect.visibility,
        side,
        amount: gain.creditedAmount,
        reason: runtime.effectReason(context),
        ...(context.sourceDefinitionId
          ? { sourceDefinitionId: context.sourceDefinitionId }
          : {}),
        ...(context.sourceTitle ? { sourceTitle: context.sourceTitle } : {}),
      });
      return true;
    }
    case "lose_credits": {
      runtime.assertPublicVisibility("lose_credits", effect.visibility);
      const mode = effect.mode ?? "amount";
      if (mode !== "amount" && mode !== "all")
        throw new Error("lose_credits effect mode must be amount or all.");
      if (mode === "amount") {
        if (effect.amount === undefined)
          throw new Error("lose_credits amount mode requires an amount.");
        runtime.assertPositiveIntegerAmount("lose_credits", effect.amount);
      }
      const side = runtime.recipientSide(context, effect.recipient);
      const amountToLose =
        mode === "all"
          ? runtime.creditsForSide(state, side)
          : Math.min(runtime.creditsForSide(state, side), effect.amount ?? 0);
      const sourceDefinitionId =
        context.sourceDefinitionId ??
        state.cardInstances[context.sourceCardId]?.definitionId;
      if (!sourceDefinitionId) throw Error("credit_loss_source_missing");
      const loss = executeCreditLoss(
        state,
        side,
        amountToLose,
        {
          kind: "card_effect",
          controller: context.controller,
          sourceDefinitionId,
          sourceCardId: context.sourceCardId,
        },
        context.addHostedCredits,
      );
      publicPayload.creditsLost =
        Number(publicPayload.creditsLost ?? 0) + amountToLose;
      publicPayload[
        side === "corp" ? "corpCreditsAfter" : "runnerCreditsAfter"
      ] = runtime.creditsForSide(state, side);
      resolvedEffects.push({
        effectId: runtime.publicEffectId(context, index, "lose_credits"),
        kind: "lose_credits",
        visibility: effect.visibility,
        side,
        amount: amountToLose,
        reason: runtime.effectReason(context),
        ...(context.sourceDefinitionId
          ? { sourceDefinitionId: context.sourceDefinitionId }
          : {}),
        ...(context.sourceTitle ? { sourceTitle: context.sourceTitle } : {}),
      });
      resolvedEffects.push(...loss.resolvedEffects);
      return true;
    }
    case "pay_credits_or_lose_game": {
      runtime.assertPositiveIntegerAmount(
        "pay_credits_or_lose_game",
        effect.amount,
      );
      runtime.assertPublicVisibility(
        "pay_credits_or_lose_game",
        effect.visibility,
      );
      if (effect.reason !== "source_left_play")
        throw new Error(
          "pay_credits_or_lose_game reason must be source_left_play.",
        );
      const payer = runtime.recipientSide(context, effect.payer);
      const loseSide = runtime.recipientSide(context, effect.loseSide);
      const paid = runtime.spendCreditsIfAvailable(state, payer, effect.amount);
      const winner = paid
        ? undefined
        : runtime.loseGame(state, loseSide, "card_effect");
      publicPayload.creditsPaid =
        Number(publicPayload.creditsPaid ?? 0) + (paid ? effect.amount : 0);
      publicPayload.payCreditsOrLoseGameAmount = effect.amount;
      publicPayload.payCreditsOrLoseGamePaid = paid;
      publicPayload[
        payer === "corp" ? "corpCreditsAfter" : "runnerCreditsAfter"
      ] = runtime.creditsForSide(state, payer);
      if (!paid) {
        publicPayload.gameLost = true;
        publicPayload.winner = winner ?? "";
      }
      resolvedEffects.push({
        effectId: runtime.publicEffectId(
          context,
          index,
          "pay_credits_or_lose_game",
        ),
        kind: "pay_credits_or_lose_game",
        visibility: effect.visibility,
        side: payer,
        amount: effect.amount,
        paidCredits: paid ? effect.amount : 0,
        gameLost: !paid,
        ...(winner ? { winner } : {}),
        reason: effect.reason,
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
