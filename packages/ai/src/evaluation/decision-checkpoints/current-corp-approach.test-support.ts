import {
  applyAction,
  getLegalActions,
  validateGameState,
} from "@netgrid/engine";
import { corpVisibleBoardCompanion } from "./corp-visible-board-companion.test-support";
import {
  buildAiDecisionInput,
  type AiDecisionInputWithDeckCapabilities,
} from "../../runtime/ai-decision-input";

/** Authored visible board plus a native basic run, not a restored old run.
 * Hidden opposing cards remain arbitrary. The approach quotes, access depth,
 * and all offer bindings are produced together by the current Engine. */
export function currentCorpApproach(
  captured: AiDecisionInputWithDeckCapabilities,
) {
  const original = captured.playerView.run;
  if (
    !original ||
    original.phase !== "approach_ice" ||
    original.position?.kind !== "ice"
  )
    throw Error(
      "Current approach companion requires an explicit approach control",
    );
  const blueprint = structuredClone(captured);
  delete blueprint.playerView.run;
  delete blueprint.playerView.pendingChoice;
  delete blueprint.planningStateIdentity;
  blueprint.playerView.phase = "corp_action_phase";
  blueprint.playerView.timingPoint = "corp_action.main";
  blueprint.playerView.activeSide = "corp";
  blueprint.legalActions = [];
  blueprint.playerView.legalActions = [];
  let { state } = corpVisibleBoardCompanion(blueprint, {
    missingVisibility: "standard_installation",
  });
  state.phase = "runner_action_phase";
  state.timingPoint = "runner_action.main";
  state.activeSide = "runner";
  state.runner.clicks = captured.playerView.opponent.clicks + 1;
  const action = getLegalActions(state, "runner").find(
    (a) =>
      a.type === "start_run" &&
      a.payload?.serverId === original.attackedServerId,
  );
  if (!action) throw Error("Native approach companion start action missing");
  const result = applyAction(state, {
    matchId: state.matchId,
    side: "runner",
    actionId: action.actionId,
    clientKnownStateVersion: state.stateVersion,
  });
  if (!result.ok) throw Error(JSON.stringify(result.error));
  state = result.state;
  const validation = validateGameState(state);
  if (!validation.ok) throw Error(JSON.stringify(validation.errors));
  const input = buildAiDecisionInput(state, "corp", {
    difficulty: captured.difficulty,
    profileId: captured.profileId,
    ownDeckSnapshot: captured.ownDeckSnapshot!,
  });
  if (
    input.playerView.run?.phase !== "approach_ice" ||
    input.playerView.run.position?.kind !== "ice" ||
    input.playerView.run.position.iceIndex !== original.position.iceIndex ||
    input.playerView.own.credits !== captured.playerView.own.credits ||
    input.playerView.opponent.credits !==
      captured.playerView.opponent.credits ||
    input.playerView.opponent.clicks !== captured.playerView.opponent.clicks
  )
    throw Error(
      "Native approach companion does not match the declared control",
    );
  return {
    input,
    state,
    runtime: { schemaVersion: "ai-runtime-checkpoint-v1" as const },
  };
}
