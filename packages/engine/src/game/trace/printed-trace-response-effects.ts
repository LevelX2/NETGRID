import { runnerTagAvoidanceRemaining } from "../damage/runner-tag-avoidance";
import type {
  GameState,
  LegalAction,
  VisiblePrintedTraceResponse,
} from "@netgrid/shared";
import { cloneGameStateForAction } from "../apply-action-state";
import {
  definitionFor,
  runnerInstalledCardIds,
} from "../state/card-server-lookup";
import { corpGeneralCreditAvailability } from "../payment/corp-general-credit-availability";
import { credits } from "../state/economy-mutation";
import {
  createAddTagImminentEvent,
  resolveAddTagImminentEvent,
} from "../damage/damage-event-resolution";
import {
  applyRuntimeTagPreventionCost,
  cardImplementationTagPreventionSourceForCandidate,
  collectRuntimeTagPreventionCandidates,
} from "../damage/prevention-sources";
import { automaticTagAvoidanceCandidate } from "../damage/automatic-tag-avoidance";
import { applyPrintedTraceCreditLoss } from "../run/encounter-printed-effects";
import {
  remainingPublicTraceCredits,
  type PrintedTraceInput,
} from "./printed-trace-response-payments";

type EffectBranch = {
  state: GameState;
  preventionId: string;
  generalSpent: number;
  gained: number;
  lost: number;
  tagsBefore: number;
  tagsAdded: number;
  actionsForgone: number;
};

/** A receipt sink for canonical tag/loss owners, never an offered or executed
 * PlayerAction. No action identity from it is published. */
function receipt(state: GameState): LegalAction {
  return {
    actionId: "printed-trace-response-receipt",
    side: "runner",
    type: "resolve_choice",
    label: "",
    source: "game_rule",
    timingPoint: state.timingPoint,
    costs: [],
    targetRequirements: [],
    visibility: "private_to_actor",
    expiresAtStateVersion: state.stateVersion,
  };
}

export function projectTraceEffects(
  state: GameState,
  input: PrintedTraceInput,
  successful: boolean,
  additionalTags: number,
  rewardCredits: number,
): EffectBranch[] | undefined {
  const effect = input.subroutine.traceSuccessEffect!;
  if (effect.type !== "add_tag" && effect.type !== "add_tags_and_lose_credits")
    return;
  if (successful && runnerTagAvoidanceRemaining(state) > 0) return;
  const tags = successful
    ? (effect.type === "add_tag" ? effect.amount : effect.tagAmount) +
      additionalTags
    : 0;
  if (!Number.isSafeInteger(tags) || tags < 0 || tags > 2) return;
  const seed = cloneGameStateForAction(state);
  const gain =
    !successful && rewardCredits > 0
      ? credits(seed, "runner", rewardCredits, {
          kind: "trace_effect",
          reason: "trace_avoid_rewards",
        }).creditedAmount
      : 0;
  const result: EffectBranch[] = [];
  const visit = (
    current: GameState,
    remaining: number,
    ids: string[],
    spent: number,
    debt: number,
  ): boolean => {
    const finished = cloneGameStateForAction(current),
      sink = receipt(finished);
    if (remaining > 0)
      resolveAddTagImminentEvent(
        finished,
        createAddTagImminentEvent(
          finished,
          remaining,
          "trace:" + definitionFor(finished, input.sourceId).id,
        ),
        sink,
      );
    // This quote does not model damage or private prevention continuations.
    if (finished.pendingTagDamageReactions) return false;
    if (successful && effect.type === "add_tags_and_lose_credits")
      applyPrintedTraceCreditLoss(
        finished,
        definitionFor(finished, input.sourceId).id,
        effect.creditAmount,
        sink,
      );
    result.push({
      state: finished,
      preventionId: ids.join(","),
      generalSpent: spent,
      gained: gain,
      lost: Number(sink.payload?.runnerCreditsLost ?? 0),
      tagsBefore: tags,
      tagsAdded: remaining,
      actionsForgone: debt,
    });
    if (remaining <= 0) return true;
    const event = createAddTagImminentEvent(
      current,
      remaining,
      "printed_trace_quote",
    );
    for (const candidate of collectRuntimeTagPreventionCandidates(
      current,
      event,
    )) {
      const id = candidate.sourceRef.instanceId!;
      const source = cardImplementationTagPreventionSourceForCandidate(
        definitionFor(current, id),
        candidate,
      );
      if (!source || source.onAvoid) return false;
      const next = cloneGameStateForAction(current),
        beforeCredits = next.runner.credits;
      applyRuntimeTagPreventionCost(next, candidate, 1);
      if (
        !visit(
          next,
          remaining - 1,
          [...ids, id + "." + candidate.tagPreventionSourceIndex],
          spent + beforeCredits - next.runner.credits,
          debt + (source.cost.kind === "credit_and_forgo_next_action" ? 1 : 0),
        )
      )
        return false;
    }
    return true;
  };
  const shield = automaticTagAvoidanceCandidate(
    seed,
    createAddTagImminentEvent(seed, tags, "printed_trace_quote"),
  );
  // The trace certificate cannot choose a later independent Corp decision.
  if (
    shield &&
    corpGeneralCreditAvailability(seed) >= shield.tagAvoidanceBypassCostPerTag
  )
    return;
  if (!visit(seed, shield ? 0 : tags, [], 0, 0)) return;
  if (shield) for (const branch of result) branch.tagsBefore = tags;
  return result;
}

export function traceResponseFact(
  state: GameState,
  input: {
    responseId: string;
    kind: VisiblePrintedTraceResponse["kind"];
    successful: boolean;
    corpSpent: number;
    generalSpent: number;
    restrictedSpent: number;
    effect: EffectBranch;
  },
  before: GameState,
): VisiblePrintedTraceResponse {
  // Read every payment/effect owner's actual physical result. A source may
  // leave play as a Link cost, cancellation, prevention or hosted collateral;
  // a local prevention receipt alone cannot certify the remaining public rig.
  const installedBefore = runnerInstalledCardIds(before);
  const installedAfter = new Set(runnerInstalledCardIds(state));
  return {
    responseId: input.responseId,
    kind: input.kind,
    outcome: input.successful ? "success" : "failure",
    corpGeneralCreditsSpent: input.corpSpent,
    runnerGeneralCreditsSpent: input.generalSpent + input.effect.generalSpent,
    runnerRestrictedCreditsSpent: input.restrictedSpent,
    runnerCreditsLost: input.effect.lost,
    runnerCreditsGained: input.effect.gained,
    tagsBeforePrevention: input.effect.tagsBefore,
    tagsAdded: input.effect.tagsAdded,
    consumedPublicSourceIds: installedBefore.filter(
      (id) => !installedAfter.has(id),
    ),
    tappedPublicSourceIds: installedBefore.filter(
      (id) =>
        installedAfter.has(id) &&
        before.cardInstances[id]?.tapped !== true &&
        state.cardInstances[id]?.tapped === true,
    ),
    runnerFutureActionsForgone: input.effect.actionsForgone,
    remainingCorpGeneralCredits: corpGeneralCreditAvailability(state),
    remainingRunnerGeneralCredits: state.runner.credits,
    remainingTraceCreditSources: remainingPublicTraceCredits(state, before),
  };
}
