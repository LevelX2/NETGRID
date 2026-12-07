import {
  runnerTagReceiptRigBinding,
  type GameState,
  type RunnerTagReceiptDamageQuote,
} from "@netgrid/shared";
import { cardImplementationForDefinitionId } from "../../card-implementations/registry";
import { cloneGameStateForAction } from "../apply-action-state";
import { firstTagReceiptDamageReactions } from "../damage/tag-receipt";
import { tagDamageReactionEvent } from "../damage/tag-damage-reactions";
import { quoteDamagePacketSequence } from "../damage/damage-packet-quote";
import { createAddTagImminentEvent } from "../damage/damage-event-resolution";
import { collectRuntimeTagPreventionCandidates } from "../damage/prevention-sources";
import { visibleRunnerRigCardForViewer } from "./card-view";
import { runnerInstalledCardIds } from "../state/card-server-lookup";

export function visibleRunnerTagReceiptDamageQuote(
  state: GameState,
): RunnerTagReceiptDamageQuote | undefined {
  if (
    !state.corp.scoreArea.some(
      (id) =>
        cardImplementationForDefinitionId(state.cardInstances[id]!.definitionId)
          ?.scoredAgenda?.kind === "first_runner_tag_each_turn_damage",
    )
  )
    return;
  const reactions = firstTagReceiptDamageReactions(state);
  const tollPrices = state.corp.servers.flatMap((s) =>
    s.root.flatMap((id) => {
      const c = state.cardInstances[id]!;
      if (!c.rezzed || c.maintenance) return [];
      return (
        cardImplementationForDefinitionId(
          c.definitionId,
        )?.successfulRunFollowups?.flatMap((r) =>
          r.kind === "runner_pay_or_take_tags" ? [r.creditCost] : [],
        ) ?? []
      );
    }),
  );
  // Only budgets below a known toll need a forced-tag projection. The current
  // budget also serves ordinary tag actions; larger unsupported ranges stay absent.
  const maximum = Math.min(
    state.runner.credits,
    Math.max(0, ...tollPrices) - 1,
    16,
  );
  const credits = [
    ...new Set([
      0,
      state.runner.credits,
      ...Array.from({ length: Math.max(0, maximum) }, (_, n) => n + 1),
    ]),
  ];
  return {
    schemaVersion: 1,
    stateVersion: state.stateVersion,
    turnSerial: state.turnSerial!,
    context: "first_positive_receipt_current_rig_before_new_information",
    rigBinding: runnerTagReceiptRigBinding(
      runnerInstalledCardIds(state).map((id) =>
        visibleRunnerRigCardForViewer(state, id, "runner"),
      ),
    ),
    packets: reactions.map((r) => ({
      sourceCardInstanceId: r.sourceCardId,
      sourceDefinitionId: r.sourceDefinitionId,
      damageType: r.damageType,
      amount: r.amount,
    })),
    budgets: credits.map((credit) => {
      const projected = cloneGameStateForAction(state);
      projected.runner.credits = credit;
      const quote = quoteDamagePacketSequence(
        projected,
        reactions.map((r) => tagDamageReactionEvent(projected, r)),
        "runner",
      );
      if (!quote.complete) return { credits: credit, ...quote };
      const damage = quote.outcomes.map(
        (o) => o.damage.net + o.damage.meat + o.damage.core,
      );
      return {
        credits: credit,
        complete: true as const,
        minimumDamage: Math.min(...damage),
        maximumDamage: Math.max(...damage),
        hasTagAvoidanceResponse:
          collectRuntimeTagPreventionCandidates(
            projected,
            createAddTagImminentEvent(projected, 1, "tag_receipt_quote"),
          ).length > 0,
      };
    }),
  };
}
