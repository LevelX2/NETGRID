import type { GameState, PlayerView } from "@netgrid/shared";
import { runnerInstalledProgramOrHardwareThisTurn } from "../../mechanics/runner-installation-history";
import { getLegalActions } from "../legal-actions";
import {
  installationQuotePrivateBoundaryCrossed,
  projectLegalActionForQuote,
} from "../action-quote-projection";
import { getPlayerView } from "../player-view";

/** Stop at the next decision. Never project a draw, memory choice or a run result. */
export function selectRunnerReserveInstallations<T>(
  state: GameState,
  view: PlayerView,
  select: (after: PlayerView, kept: PlayerView | undefined) => T[],
): Array<
  T & {
    stateVersion: number;
    actionId: string;
    choiceId: string;
    optionId: string;
    targetId: string;
    frameVersion: number;
  }
> {
  const choice = state.pendingChoice;
  if (
    view.side !== "runner" ||
    choice?.source !== "runner_start.reserve_trade" ||
    choice.side !== "runner" ||
    runnerInstalledProgramOrHardwareThisTurn(state)
  )
    return [];
  const action = getLegalActions(state, "runner").find(
    (a) =>
      a.type === "resolve_choice" &&
      a.choiceRequirements?.[0]?.choiceId === choice.choiceId,
  );
  if (
    !action ||
    view.stateVersion !== state.stateVersion ||
    view.pendingChoice?.choiceId !== choice.choiceId
  )
    throw Error("runner_reserve_run_choice_unbound");
  const quotes = [];
  for (const option of choice.options) {
    const targetId = option.value;
    if (
      !option.runnerInstallAction ||
      option.selectable === false ||
      typeof targetId !== "string" ||
      option.runnerInstallAction.payload?.runnerProgramTrashBeforeInstall ===
        true
    )
      continue;
    const after = projectLegalActionForQuote(state, action, {
      choiceId: choice.choiceId,
      selectedOptionIds: [option.id],
    });
    if (
      after.pendingChoice ||
      after.winner ||
      installationQuotePrivateBoundaryCrossed(state, after, targetId) ||
      !runnerInstalledProgramOrHardwareThisTurn(after) ||
      !(
        after.runner.rig.programs.includes(targetId) ||
        after.runner.rig.hardware.includes(targetId)
      )
    )
      continue;
    // Only the current choice is actionable. Reduce the isolated frame
    // locally so no projected action or run identifier is published.
    const projected = getPlayerView(after, "runner", {
      publicEventLimit: 0,
      includeRunnerRootObservations: true,
    });
    const keep = choice.options.find(
      (o) => o.id === "keep" && o.selectable !== false,
    );
    let kept: PlayerView | undefined;
    if (keep) {
      const retained = projectLegalActionForQuote(state, action, {
        choiceId: choice.choiceId,
        selectedOptionIds: [keep.id],
      });
      if (
        !retained.pendingChoice &&
        !retained.winner &&
        retained.stateVersion === after.stateVersion &&
        !installationQuotePrivateBoundaryCrossed(state, retained, targetId)
      ) {
        kept = getPlayerView(retained, "runner", {
          publicEventLimit: 0,
          includeRunnerRootObservations: true,
        });
      }
    }
    for (const fact of select(projected, kept))
      quotes.push({
        ...fact,
        stateVersion: state.stateVersion,
        choiceId: choice.choiceId,
        actionId: action.actionId,
        optionId: option.id,
        targetId,
        frameVersion: after.stateVersion,
      });
  }
  return quotes;
}
