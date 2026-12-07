import type {
  GameState,
  LegalAction,
  RunnerTagActionQuote,
} from "@netgrid/shared";
import {
  engineCardByDefinitionId,
  canonicalCapabilityId,
} from "@netgrid/cards/engine";
import { firstTagReceiptDamageReactions } from "../damage/tag-receipt";
import { tagDamageReactionEvent } from "../damage/tag-damage-reactions";
import { quoteDamagePacketSequence } from "../damage/damage-packet-quote";
import { projectLegalActionTransitionForQuote } from "../action-quote-projection";
import { cardImplementationTagPreventionSourceForCandidate } from "../damage/prevention-sources";
import { definitionFor } from "../state/card-server-lookup";

export function visibleRunnerTagActionQuote(
  state: GameState,
  action: LegalAction,
  legalActionsForState: (state: GameState, side: "runner") => LegalAction[],
): RunnerTagActionQuote | undefined {
  if (
    action.side !== "runner" ||
    !["play_event", "activated_card_ability", "trigger_ability"].includes(
      action.type,
    ) ||
    !firstTagReceiptDamageReactions(state).length
  )
    return;
  const source = state.cardInstances[action.source];
  const ability =
    source &&
    engineCardByDefinitionId(source.definitionId)?.engine.abilities?.find(
      (a) =>
        canonicalCapabilityId(source.definitionId, a.capabilityKey) ===
        action.payload?.cardImplementationAbilityId,
    );
  if (
    !ability ||
    !("effects" in ability) ||
    !ability.effects?.some(
      (e) => e.kind === "add_tags" && e.recipient === "runner",
    )
  )
    return;
  const binding = {
    schemaVersion: 1 as const,
    context: "after_current_source_costs_and_tag_prefix" as const,
    actionId: action.actionId,
    stateVersion: state.stateVersion,
    sourceCardInstanceId: action.source,
    sourceDefinitionId: source.definitionId,
  };
  if (
    ability.effects.some((e) => !["gain_credits", "add_tags"].includes(e.kind))
  )
    return {
      ...binding,
      complete: false,
      reason: "tag_source_effects_unsupported",
    };
  const start = projectLegalActionTransitionForQuote(state, action, undefined, {
    deferTagDamage: true,
  }).state;
  const damages: number[] = [],
    flatlines: boolean[] = [];
  let visits = 0;
  let reason:
    | Extract<RunnerTagActionQuote, { complete: false }>["reason"]
    | undefined;
  function visit(current: GameState): void {
    if (reason) return;
    if (++visits > 128) {
      reason = "damage_quote_budget_exhausted";
      return;
    }
    if (current.randomCounter !== state.randomCounter) {
      reason = "tag_response_required";
      return;
    }
    if (current.pendingChoice) {
      const choice = current.pendingChoice;
      if (
        choice.source !== "v120.event_modification.avoid" ||
        choice.side !== "runner"
      ) {
        reason = "tag_response_required";
        return;
      }
      const offered = legalActionsForState(current, "runner").find(
        (a) => a.type === "resolve_choice",
      );
      if (!offered) throw Error("tag_action_quote_choice_action_missing");
      for (const option of choice.options) {
        const candidate = current.eventModificationWindow?.candidates.find(
          (c) => c.candidateId === option.id,
        );
        if (
          candidate?.sourceRef.instanceId &&
          cardImplementationTagPreventionSourceForCandidate(
            definitionFor(current, candidate.sourceRef.instanceId),
            candidate,
          )?.onAvoid
        ) {
          reason = "tag_response_required";
          return;
        }
        visit(
          projectLegalActionTransitionForQuote(
            current,
            offered,
            { choiceId: choice.choiceId, selectedOptionIds: [option.id] },
            { deferTagDamage: true },
          ).state,
        );
      }
      return;
    }
    const packets =
      current.pendingTagDamageReactions?.remaining.map((r) =>
        tagDamageReactionEvent(current, r),
      ) ?? [];
    const quote = quoteDamagePacketSequence(current, packets, "runner");
    if (!quote.complete) {
      reason = quote.reason;
      return;
    }
    for (const outcome of quote.outcomes) {
      damages.push(
        outcome.damage.net + outcome.damage.meat + outcome.damage.core,
      );
      flatlines.push(outcome.flatline);
    }
  }
  visit(start);
  return reason
    ? { ...binding, complete: false, reason }
    : {
        ...binding,
        complete: true,
        minimumDamage: Math.min(...damages),
        maximumDamage: Math.max(...damages),
        allOutcomesFlatline: flatlines.length > 0 && flatlines.every(Boolean),
      };
}
