import type {
  GameState,
  LegalAction,
  PublicEventPayload,
} from "@netgrid/shared";
import type { PublicContextForActionDependencies } from "./public-context-dependencies";

// The Runner paid on the earlier action. Only a completed rez discloses
// the reacting card and the Corp's own payment.
export function publicBreakerContinuation(
  before: GameState,
  after: GameState,
  answer: LegalAction,
  deps: PublicContextForActionDependencies,
): Pick<PublicEventPayload, "resumedBreaker" | "canceledBreaker"> {
  const reaction = answer.payload?.hiddenZoneAction;
  const canceled = reaction === "aardvark_rez_trash_worm";
  if (!canceled && reaction !== "breaker_reaction_declined") return {};
  const pending = before.pendingAardvarkBreakerContinuation;
  if (!pending) throw Error("public_breaker_continuation_missing");
  const { breakerId, encounteredIceId, originalLegalAction: action } = pending;
  const breaker = before.cardInstances[breakerId];
  const run = after.run;
  if (
    !breaker?.faceup ||
    action.source !== breakerId ||
    !run ||
    run.runId !== before.run?.runId ||
    run.encounteredIceId !== encounteredIceId
  )
    throw Error("public_breaker_continuation_unbound");
  const breakerDefinitionId = breaker.definitionId;
  if (canceled) {
    const source = after.cardInstances[pending.aardvarkId];
    if (
      !source?.rezzed ||
      !source.faceup ||
      source.definitionId !== answer.payload?.publicRevealDefinitionId
    )
      throw Error("public_breaker_interception_unbound");
  }
  if (action.type === "pump_breaker") {
    if (canceled)
      return { canceledBreaker: { kind: "strength", breakerDefinitionId } };
    const duration = action.payload?.pumpStrengthDuration;
    const strengthAfter = deps.breakerStrengthAfter(after, breakerId);
    if (
      (duration !== "current_encounter" &&
        duration !== "current_run" &&
        duration !== "current_turn") ||
      strengthAfter === undefined
    )
      throw Error("public_breaker_strength_unbound");
    return {
      resumedBreaker: {
        kind: "strength",
        breakerDefinitionId,
        amount: deps.pumpAmountForLegalAction(before, action),
        duration,
        strengthAfter,
      },
    };
  }
  const ice = before.cardInstances[encounteredIceId];
  if (
    action.type !== "break_subroutine" ||
    !ice ||
    action.payload?.targetIceDefinitionId !== ice.definitionId
  )
    throw Error("public_breaker_ice_unbound");
  const next = run.paidBreakerTraceInterruption;
  const target = { breakerDefinitionId, iceDefinitionId: ice.definitionId };
  if (canceled) {
    const single = action.payload?.subroutineIndex;
    const indexes =
      action.subroutineIndexes ??
      (typeof single === "number" ? [single] : undefined);
    if (
      !indexes?.length ||
      indexes.some((i) => !Number.isSafeInteger(i) || i < 0)
    )
      throw Error("public_breaker_canceled_targets_missing");
    return {
      canceledBreaker: {
        kind: "break",
        ...target,
        subroutineIndexes: [...indexes],
      },
    };
  }
  if (next && next.originalAction.actionId === action.actionId)
    return {
      resumedBreaker: {
        kind: "reaction",
        ...target,
        subroutineIndexes: [...next.indexes],
      },
    };
  const sourceByIndex = run.breakerState?.brokenSubroutineBreakerByIndex;
  const subroutineIndexes = run.brokenSubroutineIndexes.filter(
    (index) =>
      sourceByIndex?.[index] === breakerId &&
      !before.run!.brokenSubroutineIndexes.includes(index),
  );
  if (!subroutineIndexes.length) throw Error("public_breaker_result_missing");
  return { resumedBreaker: { kind: "broken", ...target, subroutineIndexes } };
}
