import { isDeepStrictEqual } from "node:util";
import type {
  AiDecisionInput,
  GameState,
  LegalAction,
} from "../../packages/shared/src/index.ts";
import {
  applyAction,
  createCorpTurnForecast,
  getLegalActions,
  type CorpTurnForecast,
} from "../../packages/engine/src/index.ts";
import { exactCostDimension } from "../../packages/ai/src/runtime/action-cost.ts";

export const operationBoundaryRun = "corp-operation-boundary-dev06";
const count = (x: unknown) =>
  typeof x === "number" && Number.isSafeInteger(x) && x >= 0 ? x : null;

/** A bound, visible one-action quote. Forecast-only facts are not facts about
 * the completed turn, and printed/quoted gross effects are not net receipts. */
export function safeOperationPrefix(
  input: AiDecisionInput,
  origin: { version: number; action: LegalAction },
  forecast?: CorpTurnForecast,
) {
  const view = input.playerView;
  if (
    input.side !== "corp" ||
    view.side !== "corp" ||
    view.timingPoint !== "corp_action.main" ||
    view.pendingChoice ||
    view.stateVersion !== origin.version ||
    (forecast && forecast.version !== origin.version)
  )
    return null;
  const matches = input.legalActions.filter(
    (a) => a.actionId === origin.action.actionId,
  );
  if (matches.length !== 1 || !isDeepStrictEqual(matches[0], origin.action))
    return null;
  const a = matches[0]!;
  if (
    a.side !== "corp" ||
    a.expiresAtStateVersion !== origin.version ||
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
  const step = forecast?.start(a.actionId);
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
    version: origin.version,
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

/** Private verification after the run. The visible quote never uses the
 * outcome of the diagnostic transition. */
export function inspectOperationBoundary(
  state: GameState,
  input: AiDecisionInput,
  action: LegalAction,
  knownSteps: number,
  reason: string,
) {
  const version = state.stateVersion;
  if (
    knownSteps !== 0 ||
    reason !== "information_boundary" ||
    action.type !== "play_operation" ||
    version !== input.playerView.stateVersion ||
    (input.matchId !== undefined && input.matchId !== state.matchId)
  )
    return null;
  const roots = getLegalActions(state, "corp").filter(
    (a) => a.actionId === action.actionId,
  );
  if (roots.length !== 1 || !isDeepStrictEqual(roots[0], action)) return null;
  const safe = safeOperationPrefix(
    input,
    { version, action },
    createCorpTurnForecast(state, true),
  );
  if (!safe || safe.boundary !== reason) return null;
  const result = applyAction(
    state,
    {
      matchId: state.matchId,
      side: "corp",
      actionId: action.actionId,
      clientKnownStateVersion: version,
    },
    { publicEventsMode: "latest" },
  );
  if (!result.ok) throw Error("corp_operation_bound:native_rejected");
  // Only identify the first two guards in projectCorpActionRisk when
  // provable from counters. Never inspect hidden card identities or order.
  const signals: string[] = [];
  if (result.state.randomCounter !== state.randomCounter)
    signals.push("random_counter_changed");
  else if (result.state.corp.rd.length < state.corp.rd.length)
    signals.push("rd_count_decreased");
  return {
    safe,
    firstConfirmedCause: {
      version,
      depth: 1,
      type: action.type,
      code: reason,
      signals,
    },
  };
}
