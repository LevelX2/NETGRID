import type {
  GameState,
  LegalAction,
  RunnerPreEncounterInstallQuote,
} from "@netgrid/shared";
import { preEncounterInstallSources } from "../run/pre-encounter-install-window";
import { visibleRunnerRunContinuationBoard } from "./runner-run-continuation-board";

/** The injected installer is the execution owner, not a second card interpreter. */
export function visibleRunnerPreEncounterInstallQuote(
  state: GameState,
  action: LegalAction,
  install: () => GameState,
): RunnerPreEncounterInstallQuote | undefined {
  if (
    action.side !== "runner" ||
    action.type !== "install_card" ||
    action.payload?.preEncounterInstallSourceId === undefined
  )
    return;
  const run = state.run,
    window = run?.preEncounterInstallWindow;
  const source = state.cardInstances[action.source];
  const targetId = action.payload.cardId;
  const target = typeof targetId === "string" && state.cardInstances[targetId];
  const server = state.corp.servers.find((s) => s.id === run?.attackedServerId);
  const iceIndex = server?.ice.indexOf(window?.iceId ?? "") ?? -1;
  const binding = preEncounterInstallSources(state).find(
    (s) =>
      s.sourceCardId === action.source &&
      s.capabilityId === action.abilityRef?.sourceAbilityId,
  );
  if (
    !run ||
    !window ||
    !source ||
    !target ||
    !server ||
    iceIndex < 0 ||
    (!binding && !window.installation) ||
    action.expiresAtStateVersion !== state.stateVersion ||
    action.timingPoint !== "run.approach_ice" ||
    action.payload.iceId !== window.iceId ||
    action.payload.preEncounterInstallSourceId !== source.instanceId ||
    action.payload.preEncounterInstallCapabilityId !==
      action.abilityRef?.sourceAbilityId ||
    !action.abilityRef ||
    action.abilityRef.sourceCardInstanceId !== source.instanceId ||
    !state.runner.grip.includes(target.instanceId)
  )
    throw Error("pre_encounter_install_quote_unbound");
  const frame = {
    schemaVersion: "runner-pre-encounter-install-v1" as const,
    visibility: "runner_private" as const,
    condition:
      "after_current_install_before_encounter_entry_and_responses" as const,
    actionId: action.actionId,
    stateVersion: state.stateVersion,
    runId: run.runId,
    serverId: server.id,
    iceId: window.iceId,
    iceIndex,
    sourceCardInstanceId: source.instanceId,
    sourceDefinitionId: source.definitionId,
    capabilityId: action.abilityRef.sourceAbilityId,
    targetCardInstanceId: target.instanceId,
    targetDefinitionId: target.definitionId,
    hostCardInstanceId:
      typeof action.payload.hostOnCardId === "string"
        ? action.payload.hostOnCardId
        : null,
    costs: structuredClone(action.costs),
  };
  if (
    window.installation ||
    action.payload.runnerProgramTrashBeforeInstall ||
    action.choiceRequirements?.length
  )
    return { ...frame, complete: false, reason: "pending_installation" };
  const after = install();
  if (
    after.pendingChoice ||
    after.runnerCostPenaltySupportWindow ||
    after.pendingMaintenanceEntryCreditRewards ||
    after.pendingCorpCreditGainReplacement ||
    after.runnerDrawSequence ||
    after.pendingCorpDraw
  )
    return { ...frame, complete: false, reason: "pending_installation" };
  if (
    after.randomCounter !== state.randomCounter ||
    after.winner ||
    after.run?.runId !== run.runId ||
    after.run.phase !== run.phase ||
    after.run.approachedIceId !== window.iceId ||
    after.runner.clicks !== state.runner.clicks ||
    !after.runner.rig.programs.includes(target.instanceId) ||
    JSON.stringify(after.runner.grip) !==
      JSON.stringify(
        state.runner.grip.filter((id) => id !== target.instanceId),
      ) ||
    JSON.stringify(after.runner.stack) !== JSON.stringify(state.runner.stack) ||
    JSON.stringify(after.corp.hq) !== JSON.stringify(state.corp.hq)
  )
    return { ...frame, complete: false, reason: "unresolved_transition" };
  const beforeBoard = visibleRunnerRunContinuationBoard(state);
  const afterBoard = visibleRunnerRunContinuationBoard({
    ...after,
    stateVersion: state.stateVersion,
  });
  const geometry = (board: typeof beforeBoard) =>
    board.servers.map((s) => ({
      id: s.id,
      ice: s.ice.map((c) => c.instanceId),
      root: s.root.map((c) => c.instanceId),
    }));
  const knownCorp = new Map(
    beforeBoard.servers
      .flatMap((s) => [...s.ice, ...s.root])
      .filter((c) => c.known)
      .map((c) => [c.instanceId, c.definitionId]),
  );
  const knownRunner = new Map(
    [
      ...state.runner.grip,
      ...state.runner.heap,
      ...state.runner.rig.programs,
      ...state.runner.rig.hardware,
      ...state.runner.rig.resources,
    ].map((id) => [id, state.cardInstances[id]!.definitionId]),
  );
  // An offer may describe deterministic effects on current knowledge, never
  // reveal identities that the native action would teach only after submission.
  if (
    JSON.stringify(geometry(beforeBoard)) !==
      JSON.stringify(geometry(afterBoard)) ||
    afterBoard.servers.some((s) =>
      [...s.ice, ...s.root].some(
        (c) => c.known && knownCorp.get(c.instanceId) !== c.definitionId,
      ),
    ) ||
    afterBoard.own.rig?.some(
      (c) => knownRunner.get(c.instanceId) !== c.definitionId,
    )
  )
    return { ...frame, complete: false, reason: "unresolved_transition" };
  return {
    ...frame,
    complete: true,
    after: afterBoard,
    runAfter: {
      badPublicityCredits: after.run.badPublicityCredits ?? 0,
      ...(after.run.runnerRunTemporaryCredits
        ? {
            runnerRunTemporaryCredits: structuredClone(
              after.run.runnerRunTemporaryCredits,
            ),
          }
        : {}),
    },
  };
}
