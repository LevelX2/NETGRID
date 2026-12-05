import type {
  ChoiceOption,
  ChoiceRequest,
  GameState,
  RunnerProgramTrashQuote,
} from "@netgrid/shared";
import { cloneGameStateForAction } from "../apply-action-state";
import { trashRunnerInstalledProgram } from "../state/runner-program-trash";
import { visibleCorpCard, visibleRunnerRigCardForViewer } from "./card-view";
import { visibleEffectiveIceRunQuote } from "./visible-run-quote";
import { hasUnprovenInstalledRunnerVisibility } from "./post-install-rez-background";

/** Same leave-play owner and board derivation as execution. No action, prevention or followup is chosen. */
export function runnerProgramTrashQuote(
  state: GameState,
  choice: ChoiceRequest,
  option: ChoiceOption,
): RunnerProgramTrashQuote | undefined {
  if (
    !choice.runnerProgramTrashProjection ||
    choice.side !== "corp" ||
    option.selectable === false
  )
    return;
  const id = option.value;
  if (
    state.pendingChoice !== choice ||
    choice.stateVersion !== state.stateVersion ||
    choice.kind !== "select_cards" ||
    typeof id !== "string" ||
    !state.runner.rig.programs.includes(id) ||
    state.cardInstances[id]?.controller !== "runner"
  )
    throw Error("runner_program_trash_projection_binding_invalid");
  const binding = {
    schemaVersion: 1 as const,
    context: "after_program_removal_before_followup" as const,
    choiceId: choice.choiceId,
    choiceSource: choice.source,
    optionId: option.id,
    stateVersion: state.stateVersion,
    targetProgramInstanceId: id,
  };
  if (hasUnprovenInstalledRunnerVisibility(state))
    return {
      ...binding,
      status: "unknown",
      reason: "unproven_runner_visibility",
    };
  const projected = cloneGameStateForAction(state);
  trashRunnerInstalledProgram(projected, id);
  return {
    ...binding,
    status: "complete",
    runnerRig: [
      ...projected.runner.rig.programs,
      ...projected.runner.rig.hardware,
      ...projected.runner.rig.resources,
    ].map((cardId) => visibleRunnerRigCardForViewer(projected, cardId, "corp")),
    servers: projected.corp.servers.map((server) => ({
      id: server.id,
      root: server.root.map((cardId) =>
        visibleCorpCard(projected, cardId, "corp", "root"),
      ),
      ice: server.ice
        .filter((cardId) => state.cardInstances[cardId]?.rezzed === true)
        .map((cardId) => {
          const card = visibleCorpCard(projected, cardId, "corp", "ice");
          const quote = visibleEffectiveIceRunQuote(projected, cardId, card);
          if (!quote)
            throw Error("runner_program_trash_projected_ice_quote_missing");
          return { ...card, effectiveRunQuote: quote };
        }),
    })),
  };
}
