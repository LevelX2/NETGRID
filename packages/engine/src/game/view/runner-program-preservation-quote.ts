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
import {
  visibleRunnerRunContinuationBoard,
  remainingEncounterIceQuote,
} from "./runner-run-continuation-board";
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
    reason:
      | "response_required"
      | "projection_budget_exhausted"
      | "continuation_geometry_unmodeled",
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
  const remainingEncounter = (after: GameState) => {
    if (after.run?.phase !== "encounter_ice") return;
    if (after.run.encounteredIceId !== id) return;
    const source = visibleCorpCard(after, id, "runner", "ice");
    const quote = visibleEffectiveIceRunQuote(after, id, source);
    if (!quote) return;
    return remainingEncounterIceQuote(after, {
      ...source,
      effectiveRunQuote: quote,
    });
  };
  if (
    !outcomes.length ||
    outcomes.some(
      (after) =>
        after.pendingChoice ||
        after.eventModificationWindow ||
        after.replacementWindow ||
        after.run?.runId !== run.runId ||
        after.run.attackedServerId !== run.attackedServerId ||
        (after.run.phase !== "movement" &&
          (after.run.phase !== "encounter_ice" ||
            remainingEncounter(after)?.effectiveRunQuote?.subroutines.length !==
              0)) ||
        installationQuotePrivateBoundaryCrossed(state, after, id),
    )
  )
    return unknown("response_required");
  // Both branches finish the source encounter's actual pass before comparison.
  // The trash branch first has a real, free Pass head; then either branch may
  // owe a native fort-pass price. No future offers are exported, and other
  // response boundaries close.
  const continued: GameState[] = [];
  for (const after of outcomes) {
    let passage = after;
    if (after.run!.phase === "encounter_ice") {
      const passes = legalActions(after, "runner").filter(
        (offer) =>
          offer.type === "continue_run" &&
          offer.payload?.encounterContinue === true &&
          offer.encounterRemainingSubroutineIds?.length === 0 &&
          offer.encounterSubroutineIds?.length === 0 &&
          offer.costs.every((cost) =>
            Object.entries(cost).every(
              ([kind, amount]) =>
                (kind === "clicks" || kind === "credits") && amount === 0,
            ),
          ) &&
          !offer.choiceRequirements?.length,
      );
      if (passes.length !== 1) return unknown("response_required");
      passage = projectLegalActionTransitionForQuote(after, passes[0]!).state;
    }
    if (
      passage.pendingChoice ||
      passage.eventModificationWindow ||
      passage.replacementWindow ||
      passage.activeSide !== "runner" ||
      passage.timingPoint !== "run.jack_out_window" ||
      passage.run?.runId !== run.runId ||
      passage.run.attackedServerId !== run.attackedServerId ||
      passage.run.phase !== "movement" ||
      passage.run.corpPostPassIceReturnToHq ||
      passage.run.activeIceProgramTrashPendingPassedIceId ||
      passage.run.passRezzedIceProgramTrashPending ||
      installationQuotePrivateBoundaryCrossed(state, passage, id)
    )
      return unknown("response_required");
    if (!passage.run.postPassPayOrEndRun) {
      continued.push(passage);
      continue;
    }
    const payments = legalActions(passage, "runner").filter(
      (offer) =>
        offer.type === "continue_run" &&
        offer.payload?.fortRunWindowAbility ===
          "runner_pay_or_end_run_after_passing_ice_on_this_fort" &&
        offer.payload.decision === "pay" &&
        offer.payload.passedIceId === id &&
        offer.payload.serverId === run.attackedServerId,
    );
    if (payments.length !== 1) return unknown("response_required");
    const paid = projectLegalActionTransitionForQuote(
      passage,
      payments[0]!,
    ).state;
    if (
      paid.pendingChoice ||
      paid.eventModificationWindow ||
      paid.replacementWindow ||
      paid.activeSide !== "runner" ||
      paid.timingPoint !== "run.jack_out_window" ||
      paid.run?.runId !== run.runId ||
      paid.run.attackedServerId !== run.attackedServerId ||
      paid.run.phase !== "movement" ||
      paid.run.corpPostPassIceReturnToHq ||
      paid.run.activeIceProgramTrashPendingPassedIceId ||
      paid.run.passRezzedIceProgramTrashPending ||
      paid.run.postPassPayOrEndRun ||
      installationQuotePrivateBoundaryCrossed(state, paid, id)
    )
      return unknown("response_required");
    continued.push(paid);
  }
  // The supported preservation assessment compares the remaining route on
  // the attacked fort. Successful-access overrides can finish the temporary
  // encounter at another fort; keep this legal action but do not claim a
  // complete same-fort board or invent its position.
  if (
    continued.some(
      (after) => after.run!.position.serverId !== after.run!.attackedServerId,
    )
  )
    return unknown("continuation_geometry_unmodeled");
  return {
    ...binding,
    complete: true,
    outcomes: continued.map((after) => ({
      runAfter: {
        runId: after.run!.runId,
        attackedServerId: after.run!.attackedServerId,
        phase: "movement",
        timingPoint: "run.jack_out_window",
        position: { ...after.run!.position },
        badPublicityCredits: after.run!.badPublicityCredits ?? 0,
        ...(after.run!.runnerRunTemporaryCredits
          ? {
              runnerRunTemporaryCredits: {
                ...after.run!.runnerRunTemporaryCredits,
              },
            }
          : {}),
      },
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
