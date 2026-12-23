import { bindChoiceSource } from "@netgrid/shared";
import type {
  GameState,
  LegalAction,
  Side,
  VisibleTraceState,
} from "@netgrid/shared";
import { traceCorpBaseStrength } from "../trace/trace-rules-profile";
import { traceAutoSuccessSource } from "../trace/trace-auto-success";
import {
  definitionFor,
  runnerInstalledCardIds,
} from "../state/card-server-lookup";
import { visibleRunnerMaximumPreRevealTraceStrength } from "./visible-runner-trace-support-quote";
import { projectCapturedTraceStartBoosts } from "../trace/trace-start-boost";

/** Current Corp-only facts. Unknown hidden responses are not certified as zero. */
export function visibleTraceStartBoostQuote(
  state: GameState,
  actions: readonly LegalAction[],
  side: Side,
): VisibleTraceState["startBoostQuote"] {
  const trace = state.trace,
    choice = state.pendingChoice,
    source = trace?.startBoostSources?.[0];
  if (
    side !== "corp" ||
    trace?.status !== "corp_start_reaction" ||
    choice?.source !==
      bindChoiceSource("trace_start_boost", { traceId: trace.traceId })
  )
    return undefined;
  const action = actions.find(
    (a) =>
      a.type === "resolve_choice" &&
      a.side === side &&
      a.expiresAtStateVersion === state.stateVersion &&
      a.choiceRequirements?.some((r) => r.choiceId === choice.choiceId),
  );
  if (!action || !source)
    throw Error("trace_boost_current_quote_binding_missing");
  const maximum = visibleRunnerMaximumPreRevealTraceStrength(state);
  const automatic = traceAutoSuccessSource({
    runnerInstalledCardIds: () =>
      runnerInstalledCardIds(state).filter(
        (id) => state.cardInstances[id]?.faceup === true,
      ),
    definitionFor: (id) => definitionFor(state, id),
  });
  const baseBefore = traceCorpBaseStrength(trace);
  return {
    stateVersion: state.stateVersion,
    actionId: action.actionId,
    choiceId: choice.choiceId,
    traceId: trace.traceId,
    sourceCardInstanceId: source.sourceCardInstanceId,
    sourceDefinitionId: source.sourceDefinitionId,
    amount: source.amount,
    baseBefore,
    baseAfter: baseBefore + source.amount,
    sequence: projectCapturedTraceStartBoosts(state),
    automaticSuccess: automatic !== undefined,
    successEffect: structuredClone(trace.successEffect),
    ...(maximum !== undefined ? { maximumVisibleRunnerStrength: maximum } : {}),
  };
}
