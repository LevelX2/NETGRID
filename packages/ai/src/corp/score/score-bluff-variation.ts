import {
  ENGINE_RANDOMIZED_TURN_PLAN_SELECTION_SCHEMA_VERSION,
  type AiDecisionInput,
  type EngineRandomizedTurnPlanSelectionCommand,
} from "@netgrid/shared";
import type { TurnPlannerCutoverResult } from "../../plans/corp-turn-planner-cutover";
import type { CorpScoreProjectSignal } from "../../plans/corp-score-contracts";
import { PlanResolutionFailure } from "../../plans/plan-resolution-failure";
import type { AiDecisionRuntimeOptions } from "../../runtime/choose-ai-action";

/** Only vary the fort of the selected agenda. Both score steps must independently
 * reach the same exposed, non-terminal window at the same price. */
export function scoreBluffVariation(
  input: AiDecisionInput,
  cutover: TurnPlannerCutoverResult,
  projects: readonly CorpScoreProjectSignal[],
  options: AiDecisionRuntimeOptions,
): EngineRandomizedTurnPlanSelectionCommand | undefined {
  const { head, planner } = cutover;
  const view = input.playerView;
  if (
    head.moduleId !== "corp.score_agenda" ||
    head.priorityClass !== "P4" ||
    view.turnSerial === undefined ||
    view.timingPoint !== "corp_action.main"
  )
    return;
  const alternatives = projects.flatMap((p) => {
    const risk = p.agendaWindowComparison;
    if (
      p.routeAssessment !== "corp_uncontested_decoy_bluff" ||
      !p.feasible ||
      p.terminalScore ||
      p.sameTurnCloseout ||
      p.deadlinePressure ||
      !p.serverId ||
      !p.agendaInstanceId ||
      p.actionIds?.length !== 1 ||
      risk?.knowledge !== "known" ||
      risk.after.terminalAccessPossible ||
      risk.stateVersion !== view.stateVersion ||
      risk.actionId !== p.actionIds[0]
    )
      return [];
    const action = input.legalActions.find(
      (a) =>
        a.actionId === risk.actionId &&
        a.source === p.agendaInstanceId &&
        a.type === "install_card" &&
        a.payload?.serverId === p.serverId &&
        a.expiresAtStateVersion === view.stateVersion &&
        a.side === "corp" &&
        a.timingPoint === view.timingPoint,
    );
    if (!action) return [];
    const entry = planner.heads.find(
      (h) =>
        h.moduleId === "corp.score_agenda" &&
        h.priorityClass === "P4" &&
        h.currentBinding.actionId === action.actionId &&
        h.currentBinding.stateVersion === view.stateVersion &&
        (!h.executorPlanInstanceId ||
          h.executorPlanInstanceId === h.rootPlanInstanceId),
    );
    if (
      !entry ||
      !planner.headBindings.some(
        (b) =>
          b.candidateId === entry.candidateId &&
          b.planInstanceId === entry.rootPlanInstanceId,
      )
    )
      return [];
    const line = planner.lines.find(
      (l) =>
        l.steps[0]?.candidateId === entry.candidateId &&
        l.priorityClass === "P4" &&
        !l.priorityCoverage.requiredObligationIds.length &&
        !l.priorityCoverage.violatedObligationIds.length &&
        Number.isFinite(l.scalarValue),
    );
    if (!line) return [];
    return [{ entry, action, server: p.serverId, line, risk }];
  });
  const selected = alternatives.find(
    (a) => a.entry.candidateId === head.candidateId,
  );
  if (!selected) return;
  const other = alternatives.find(
    (a) =>
      (a.server === "new_remote") !== (selected.server === "new_remote") &&
      a.action.source === selected.action.source &&
      JSON.stringify(a.action.costs) ===
        JSON.stringify(selected.action.costs) &&
      a.risk.after.maximumAccessiblePoints ===
        selected.risk.after.maximumAccessiblePoints &&
      a.risk.after.conditionalPointExposure ===
        selected.risk.after.conditionalPointExposure &&
      a.risk.after.jointRezCredits === selected.risk.after.jointRezCredits &&
      a.risk.reservedScoreCredits === selected.risk.reservedScoreCredits &&
      Math.abs(a.line.scalarValue - selected.line.scalarValue) <= 20,
  );
  if (!other) return;
  const candidates = [selected, other].map((a) => ({
    familyKey: "bluff:" + a.server,
    actionId: a.action.actionId,
    lineId: a.line.lineId,
    weight: a.server === "new_remote" ? 1 : 2,
  }));
  const result =
    input.matchId &&
    options.quoteRandomizedTurnPlanSelection?.({
      schemaVersion: ENGINE_RANDOMIZED_TURN_PLAN_SELECTION_SCHEMA_VERSION,
      matchId: input.matchId,
      stateVersion: view.stateVersion,
      side: "corp",
      timingPoint: view.timingPoint,
      opportunityKey: `corp-bluff:${view.turnSerial}:${selected.action.source}`,
      candidates,
    });
  if (!result || !result.ok)
    throw new PlanResolutionFailure("invalid_support_graph", {
      side: "corp",
      stateVersion: view.stateVersion,
      timingPoint: view.timingPoint,
      legalActionTypes: input.legalActions.map((a) => a.type),
      owner: "rules_contract",
      unresolvedActionIds: candidates.map((c) => c.actionId),
      removalCondition:
        "Bind both equal-risk Corp install heads to the current Engine TurnPlan quote.",
    });
  return { kind: "engine_randomized_turn_plan_selection", quote: result.quote };
}
