import { visibleInstalledRoot } from "../../runtime/visible-server-cards";
import type { AiDecisionInput, LegalAction } from "@netgrid/shared";
import { currentRunPathContext } from "../../run-analysis/current-run-path-context";
import {
  runnerRunPathCreditBudgetWithVisiblePools,
  visibleRunnerRunOnlyCredits,
} from "../../run-analysis/visible-run-credit-budget";
import {
  exactCurrentChoiceAction,
  unresolvedChoiceFailure,
} from "../../runtime/plan-bound-choice-contract";
import {
  assessKnownRezzedIcePath,
  runnerKnownPathAssessmentIsKnownNoAccess,
} from "../../visible-run-analysis";

export function runnerOutermostRewindSelection(
  input: AiDecisionInput,
  action: LegalAction,
): string[] {
  const view = input.playerView;
  const { pendingChoice: choice, run } = view;
  const server = view.servers.find(({ id }) => id === run?.attackedServerId);
  const ice = run?.encounteredIce;
  const options = new Set(
    choice?.options.map(({ id, value }) => (id === value ? id : undefined)),
  );
  if (
    input.side !== "runner" ||
    choice?.side !== "runner" ||
    choice.source !== "subroutine.first_outermost_rewind" ||
    choice.kind !== "select_option" ||
    choice.minSelections !== 1 ||
    choice.maxSelections !== 1 ||
    choice.options.length !== 2 ||
    !options.has("restart_outermost") ||
    !options.has("jack_out") ||
    exactCurrentChoiceAction(input, choice) !== action ||
    run?.phase !== "encounter_ice" ||
    !server ||
    !ice?.known ||
    !ice.rezzed ||
    ice.instanceId !== choice.sourceCardInstanceId ||
    ice.definitionId !== choice.sourceCardDefinitionId ||
    !ice.effectiveRunQuote?.subroutines.some(
      ({ type }) => type === "first_encounter_outermost_rewind",
    )
  )
    throw unresolvedChoiceFailure(
      input,
      action,
      "Bind the rewind to the encountered visible ICE and its exact choices.",
    );
  // Evaluate the repeated path, not the current encounter with its consumed
  // subroutine and temporary breaker strength. Unknown ICE remains uncertain.
  const {
    encounteredIce: _ice,
    noBreakSubroutinesActive: _lock,
    ...oldRun
  } = run;
  const framed: AiDecisionInput = {
    ...input,
    playerView: {
      ...view,
      run: {
        ...oldRun,
        phase: "movement",
        position: {
          kind: "ice",
          serverId: server.id,
          iceIndex: server.ice.length - 1,
        },
      },
    },
  };
  const path = assessKnownRezzedIcePath(
    server.ice,
    view.own.rig ?? [],
    runnerRunPathCreditBudgetWithVisiblePools(
      view.own.credits + visibleRunnerRunOnlyCredits(run),
      view.own.rig ?? [],
      { liquidCredits: view.own.credits },
    ),
    visibleInstalledRoot(server),
    view.opponent.credits + (view.opponent.installRezOnlyCredits ?? 0),
    currentRunPathContext(framed),
  );
  return [
    runnerKnownPathAssessmentIsKnownNoAccess(path)
      ? "jack_out"
      : "restart_outermost",
  ];
}
