import type { AiDecisionInput, LegalAction } from "@netgrid/shared";
import type { CorpTurnStep } from "@netgrid/engine";
import { exactCostDimension } from "../runtime/action-cost";

const count = (x: unknown) =>
  typeof x === "number" && Number.isSafeInteger(x) && x >= 0 ? x : null;

// Only use a current, already bound action. The supplier is lazy so invalid
// offers never trigger a projection, and a simulator can reuse its first visit.
export function quoteCorpAction(
  input: AiDecisionInput,
  a: LegalAction,
  project: () => CorpTurnStep | undefined,
) {
  const view = input.playerView;
  const version = view.stateVersion;
  if (
    input.side !== "corp" ||
    view.side !== "corp" ||
    view.pendingChoice ||
    view.timingPoint !== "corp_action.main"
  )
    return null;
  if (
    a.side !== "corp" ||
    a.expiresAtStateVersion !== version ||
    a.timingPoint !== "corp_action.main" ||
    (a.type !== "play_operation" &&
      a.type !== "draw_card" &&
      a.type !== "gain_credit")
  )
    return null;
  const source = view.own.gripOrHq.find((c) => c.instanceId === a.source);
  const knownHandSource =
    a.type === "play_operation" &&
    source?.known === true &&
    source.type === "operation";
  const basic = a.source === "basic_action";
  if (a.type !== "play_operation" && !basic) return null;
  const clicks = exactCostDimension(a, "clicks");
  const credits = exactCostDimension(a, "credits");
  if (clicks.status === "invalid" || credits.status === "invalid") return null;
  // Undefined numeric credit metadata can mean a later X/choice, not "free".
  const deferredPrice = a.type === "play_operation" && !credits.explicit;
  const step = project();
  const effects = {
    offeredGrossCredit: count(a.payload?.gainCreditsAmount),
    offeredGrossDraw:
      a.type === "draw_card" && basic ? 1 : count(a.payload?.drawCardsAmount),
    handSourceConsumedByOrdinaryPlay: knownHandSource ? 1 : null,
    // These are actual changes on the deterministic first projection only.
    netCreditsAfterKnownAction: step?.known
      ? step.view.own.credits - view.own.credits
      : null,
    netHandAfterKnownAction: step?.known
      ? step.view.own.gripOrHq.length - view.own.gripOrHq.length
      : null,
    netClicksAfterKnownAction: step?.known
      ? step.view.own.clicks - view.own.clicks
      : null,
  };
  return {
    version,
    type: a.type,
    available: {
      clicks: view.own.clicks,
      credits: view.own.credits,
      hand: view.own.gripOrHq.length,
    },
    required: {
      clicks: clicks.value,
      credits: deferredPrice ? null : credits.value,
    },
    payment:
      deferredPrice || a.choiceRequirements?.length
        ? ("later_choice_or_unquoted_payment" as const)
        : ("quoted_current_offer" as const),
    sourceKind: knownHandSource
      ? ("visible_hq_operation" as const)
      : basic
        ? ("basic" as const)
        : ("other_operation_source" as const),
    effects,
    boundary: step?.known
      ? "first_action_projected"
      : (step?.reason ?? "not_projected"),
  };
}
