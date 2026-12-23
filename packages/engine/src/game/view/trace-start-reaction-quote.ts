import { bindChoiceSource } from "@netgrid/shared";
import type {
  GameState,
  LegalAction,
  Side,
  VisibleTraceStartReactionQuote,
} from "@netgrid/shared";
import { traceAutoSuccessSource } from "../trace/trace-auto-success";
import {
  definitionFor,
  runnerInstalledCardIds,
} from "../state/card-server-lookup";
import {
  traceStartCandidates,
  optionId,
  traceStartLinkBonus,
} from "../trace/trace-start-reaction";
import { quoteTraceStartLinkPayments } from "../trace/trace-start-link-payments";
import { traceStartSuccessOutcome } from "../trace/trace-start-success-outcome";
/** Current Runner-only capability/choice facts, not a strategic promise. */
export function traceStartReactionQuote(
  state: GameState,
  actions: readonly LegalAction[],
  side: Side,
): VisibleTraceStartReactionQuote | undefined {
  const trace = state.trace,
    choice = state.pendingChoice,
    run = state.run;
  if (
    side !== "runner" ||
    trace?.status !== "start_reaction" ||
    !choice ||
    trace.startReactionRunId !== run?.runId
  )
    return;
  if (
    state.pendingMaintenanceEntryCreditRewards?.suspendedChoice?.source ===
    bindChoiceSource("trace_start_reaction", { traceId: trace.traceId })
  )
    return;
  const action = actions.find(
    (a) =>
      a.side === "runner" &&
      a.type === "resolve_choice" &&
      a.expiresAtStateVersion === state.stateVersion &&
      a.choiceRequirements?.some((r) => r.choiceId === choice.choiceId),
  );
  if (!action) throw Error("trace_start_reaction_action_quote_missing");
  const automatic = traceAutoSuccessSource({
    runnerInstalledCardIds: () => runnerInstalledCardIds(state),
    definitionFor: (id) => definitionFor(state, id),
  });
  const effect = trace.successEffect;
  const successExposure: VisibleTraceStartReactionQuote["successExposure"] =
    effect.type === "net_damage"
      ? { kind: "net_damage", amount: effect.amount }
      : effect.type === "add_tag" || effect.type === "add_tags_and_lose_credits"
        ? {
            kind: "tags",
            amount:
              (effect.type === "add_tag" ? effect.amount : effect.tagAmount) +
              (automatic?.additionalTagAmount ?? 0),
          }
        : { kind: "not_evaluated" };
  return {
    schemaVersion: "trace-start-reaction-v1",
    stateVersion: state.stateVersion,
    runId: run?.runId ?? null,
    traceId: trace.traceId,
    traceSourceCardInstanceId: trace.sourceCardInstanceId,
    traceSourceDefinitionId: trace.sourceDefinitionId,
    sourceSubroutineIndex: trace.subroutineIndex ?? null,
    actionId: action.actionId,
    choiceId: choice.choiceId,
    beforeBothPayments: true,
    successOutcome: traceStartSuccessOutcome(state, action, successExposure),
    linkPayments: quoteTraceStartLinkPayments(
      state,
      action,
      traceStartCandidates(state)
        .filter((c) => c.kind === "link_bonus")
        .map((c) => ({
          optionId: optionId(c),
          cardId: c.cardId,
          amount: c.amount,
        })),
    ),
    paidLinkBonus: traceStartLinkBonus(trace),
    automaticSuccess: automatic !== undefined,
    successExposure,
    options: traceStartCandidates(state).map((c) => ({
      optionId: optionId(c),
      sourceCardInstanceId: c.cardId,
      sourceDefinitionId: c.definitionId,
      abilityIndex: c.index,
      creditCost: 0,
      ...(c.kind === "final_failure"
        ? { kind: "final_failure" as const, trashSource: true as const }
        : {
            kind: "link_bonus" as const,
            enterMaintenance: true as const,
            amount: c.amount,
          }),
    })),
  };
}
