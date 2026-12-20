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
import { quoteCorpAction } from "../../packages/ai/src/simulation/corp-action-quote.ts";

export const operationBoundaryRun = "corp-operation-boundary-dev06";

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
  return quoteCorpAction(input, a, () => forecast?.start(a.actionId));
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
