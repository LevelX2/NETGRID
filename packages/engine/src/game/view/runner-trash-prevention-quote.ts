import { isChoiceSourceOf } from "@netgrid/shared";
import type {
  ChoiceOption,
  ChoiceRequest,
  GameState,
  LegalAction,
  PlayerView,
  RunnerTrashPreventionQuote,
} from "@netgrid/shared";
import {
  projectLegalActionTransitionForQuote,
  installationQuotePrivateBoundaryCrossed,
} from "../action-quote-projection";
import { getLegalActions } from "../legal-actions";
import {
  visibleRunnerRunContinuationBoard,
  remainingEncounterIceQuote,
} from "./runner-run-continuation-board";
import { visibleCorpCard } from "./card-view";
import { visibleEffectiveIceRunQuote } from "./visible-run-quote";

/** No action generation until an eligible option is actually projected.
 * The closure is scoped to the unchanged state of this one choice view. */
function runnerTrashChoiceProjector(state: GameState, choice: ChoiceRequest) {
  let action: LegalAction | undefined;
  return (selected: string) => {
    action ??= getLegalActions(state, "runner").find(
      (a) =>
        a.type === "resolve_choice" && a.payload?.choiceId === choice.choiceId,
    );
    if (!action) throw Error("trash_prevention_quote_action_missing");
    return projectLegalActionTransitionForQuote(state, action, {
      choiceId: choice.choiceId,
      selectedOptionIds: [selected],
    }).state;
  };
}

export function runnerTrashPreventionQuotes(
  state: GameState,
  choice: ChoiceRequest,
  view: PlayerView,
) {
  const run = state.run;
  if (
    view.side !== "runner" ||
    choice.side !== "runner" ||
    !run ||
    state.imminentEvent?.eventType !== "runner_installed_trash" ||
    !(
      choice.source === "v120.event_modification.prevent" ||
      isChoiceSourceOf(choice.source, "v120.event_modification.trash_targets")
    )
  )
    return;
  const projectInitialChoice = runnerTrashChoiceProjector(state, choice);
  const runId = run.runId;
  const originalEventId = state.imminentEvent.eventId;
  return (option: ChoiceOption): RunnerTrashPreventionQuote | undefined => {
    if (option.selectable === false) return;
    if (
      state.pendingChoice !== choice ||
      choice.stateVersion !== state.stateVersion
    )
      throw Error("trash_prevention_quote_choice_unbound");
    const binding = {
      schemaVersion: 1 as const,
      stateVersion: state.stateVersion,
      runId,
      choiceId: choice.choiceId,
      optionId: option.id,
    };
    const outcomes: Extract<
      RunnerTrashPreventionQuote,
      { complete: true }
    >["outcomes"] = [];
    let visits = 0,
      reason: "response_required" | "projection_budget_exhausted" | undefined;
    function collect(after: GameState, target: string | null, depth: number) {
      if (++visits > 32 || depth > 6 || outcomes.length >= 16) {
        reason = "projection_budget_exhausted";
        return;
      }
      if (
        installationQuotePrivateBoundaryCrossed(state, after, "") ||
        after.winner
      ) {
        reason = "response_required";
        return;
      }
      const pending = after.pendingChoice;
      if (after.runnerCostPenaltySupportWindow) {
        const actions = getLegalActions(after, "runner");
        if (!actions.length) {
          reason = "response_required";
          return;
        }
        for (const action of actions) {
          if (action.type === "resolve_choice") {
            if (
              !pending ||
              !target ||
              !pending.options.some((o) => o.id === target)
            ) {
              reason = "response_required";
              continue;
            }
            collect(
              projectLegalActionTransitionForQuote(after, action, {
                choiceId: pending.choiceId,
                selectedOptionIds: [target],
              }).state,
              target,
              depth + 1,
            );
          } else
            collect(
              projectLegalActionTransitionForQuote(after, action).state,
              target,
              depth + 1,
            );
        }
        return;
      }
      if (
        isChoiceSourceOf(
          pending?.source,
          "v120.event_modification.trash_targets",
        ) &&
        target === null &&
        option.id !== "pass" &&
        after.imminentEvent?.eventId === originalEventId
      ) {
        if (pending.minSelections !== 1 || pending.maxSelections !== 1) {
          reason = "response_required";
          return;
        }
        const projectTargetChoice = runnerTrashChoiceProjector(after, pending);
        for (const candidate of pending.options.filter(
          (o) => o.selectable !== false,
        ))
          collect(projectTargetChoice(candidate.id), candidate.id, depth + 1);
        return;
      }
      if (
        pending ||
        after.eventModificationWindow ||
        after.replacementWindow ||
        (after.run && after.run.runId !== runId)
      ) {
        reason = "response_required";
        return;
      }
      const frame = { ...after, stateVersion: state.stateVersion };
      const id =
        after.run?.phase === "encounter_ice"
          ? after.run.encounteredIceId
          : undefined;
      const card = id ? visibleCorpCard(frame, id, "runner", "ice") : undefined;
      const ice =
        id && card ? visibleEffectiveIceRunQuote(frame, id, card) : undefined;
      outcomes.push({
        protectedTargetId: target,
        lostProgramInstanceIds: state.runner.rig.programs.filter(
          (id) => !after.runner.rig.programs.includes(id),
        ),
        after: visibleRunnerRunContinuationBoard(frame),
        ...(card && ice
          ? {
              currentEncounterIce: remainingEncounterIceQuote(after, {
                ...card,
                effectiveRunQuote: ice,
              }),
            }
          : {}),
        runEnded: !after.run,
        runCredits: {
          badPublicityCredits: after.run?.badPublicityCredits ?? 0,
          ...(after.run?.runnerRunTemporaryCredits
            ? {
                runnerRunTemporaryCredits: {
                  ...after.run.runnerRunTemporaryCredits,
                },
              }
            : {}),
        },
      });
    }
    collect(
      projectInitialChoice(option.id),
      isChoiceSourceOf(choice.source, "v120.event_modification.trash_targets")
        ? option.id
        : null,
      0,
    );
    return reason
      ? { ...binding, complete: false, reason }
      : outcomes.length
        ? { ...binding, complete: true, outcomes }
        : { ...binding, complete: false, reason: "response_required" };
  };
}
