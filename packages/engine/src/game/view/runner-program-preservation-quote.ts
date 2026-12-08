import type {
  GameState,
  LegalAction,
  RunnerProgramPreservationQuote,
  Side,
} from "@netgrid/shared";
import {
  projectLegalActionTransitionForQuote,
  installationQuotePrivateBoundaryCrossed,
} from "../action-quote-projection";
import { visibleRunnerRunContinuationBoard } from "./runner-run-continuation-board";
import { visibleCorpCard } from "./card-view";
import { visibleEffectiveIceRunQuote } from "./visible-run-quote";

export function visibleRunnerProgramPreservationQuote(
  state: GameState,
  action: LegalAction,
  legalActions: (state: GameState, side: Side) => LegalAction[],
): RunnerProgramPreservationQuote | undefined {
  const run = state.run,
    id = run?.encounteredIceId;
  if (
    action.side !== "runner" ||
    action.type !== "continue_run" ||
    !id ||
    action.payload?.encounterContinue !== true ||
    !run ||
    run.phase !== "encounter_ice"
  )
    return;
  const card = visibleCorpCard(state, id, "runner", "ice");
  const ice = visibleEffectiveIceRunQuote(state, id, card);
  const resolved = new Set([
    ...run.resolvedSubroutineIndexes,
    ...run.brokenSubroutineIndexes,
    ...(run.ignoredSubroutineIndexes ?? []),
  ]);
  const remaining = ice?.subroutines.filter((_, n) => !resolved.has(n));
  if (
    !remaining?.length ||
    !remaining.every(
      (s) => s.type === "trash_installed_program_unless_runner_pays",
    )
  )
    return;
  const binding = {
    schemaVersion: 1 as const,
    actionId: action.actionId,
    stateVersion: state.stateVersion,
    runId: run.runId,
    sourceCardInstanceId: id,
    payment: Number(action.payload.payOrTrashProgramSubroutinePayment ?? 0),
  };
  const unknown = (
    reason: "response_required" | "projection_budget_exhausted",
  ): RunnerProgramPreservationQuote => ({
    ...binding,
    complete: false,
    reason,
  });
  const projected = projectLegalActionTransitionForQuote(state, action).state;
  if (installationQuotePrivateBoundaryCrossed(state, projected, id))
    return unknown("response_required");
  const choice = projected.pendingChoice;
  let outcomes: GameState[];
  if (!choice) outcomes = [projected];
  else {
    if (
      !choice.runnerProgramTrashProjection ||
      choice.side !== "corp" ||
      choice.kind !== "select_cards" ||
      choice.minSelections !== 1 ||
      choice.maxSelections !== 1
    )
      return unknown("response_required");
    const options = choice.options.filter((o) => o.selectable !== false);
    if (options.length > 8) return unknown("projection_budget_exhausted");
    const select = legalActions(projected, "corp").find(
      (a) => a.type === "resolve_choice",
    );
    if (!select)
      throw Object.assign(
        new Error("program_preservation_native_choice_missing"),
        {
          code: "program_preservation_native_choice_missing",
          owner: "visibleRunnerProgramPreservationQuote",
          stateVersion: projected.stateVersion,
        },
      );
    outcomes = options.map(
      (option) =>
        projectLegalActionTransitionForQuote(projected, select, {
          choiceId: choice.choiceId,
          selectedOptionIds: [option.id],
        }).state,
    );
  }
  if (
    !outcomes.length ||
    outcomes.some(
      (after) =>
        after.pendingChoice ||
        after.eventModificationWindow ||
        after.replacementWindow ||
        after.run?.runId !== run.runId ||
        installationQuotePrivateBoundaryCrossed(state, after, id),
    )
  )
    return unknown("response_required");
  return {
    ...binding,
    complete: true,
    outcomes: outcomes.map((after) => ({
      lostProgramInstanceIds: state.runner.rig.programs.filter(
        (p) => !after.runner.rig.programs.includes(p),
      ),
      after: visibleRunnerRunContinuationBoard({
        ...after,
        stateVersion: state.stateVersion,
      }),
    })),
  };
}
