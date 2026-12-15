import { applyAction, validateGameState } from "@netgrid/engine";
import type { ChoiceRequest } from "@netgrid/shared";
import { buildAiDecisionInput, type AiDecisionInputWithDeckCapabilities } from "../../runtime/ai-decision-input";
import { corpVisibleBoardCompanion } from "./corp-visible-board-companion.test-support";

/** Current controlled encounter using the captured public targets. The native
 * choice producer supplies each leave-play board projection; old option DTOs
 * are never treated as proof of today's coverage loss. */
export function programTrashPosition(captured: AiDecisionInputWithDeckCapabilities) {
  const view = captured.playerView;
  const run = view.run;
  const choice = view.pendingChoice;
  if (!run?.encounteredIce || !run.position || typeof run.runId !== "number" || !choice || choice.side !== "corp")
    throw Error("Program-trash control requires its encounter and choice");
  const main = structuredClone(captured);
  // Declare a bounded test inventory, including the converted Corp agenda in
  // the Runner's rig. This target-ranking control does not reconstruct hidden
  // R&D identities from a capture that may have no deck snapshot at all.
  const known = [view.own.identity, ...view.own.gripOrHq, ...view.own.heapOrArchives,
    ...view.own.scoreArea, ...view.opponent.scoreArea, ...(view.opponent.rig ?? []),
    ...view.servers.flatMap(s => [...s.ice, ...s.root]),
    ...(view.specialZones?.setAside ?? []), ...(view.specialZones?.removedFromGame ?? []),
  ].filter(c => c.owner === "corp" && c.type !== "identity");
  const counts = new Map<number, number>();
  for (const card of new Map(known.map(c => [c.instanceId, c])).values()) {
    if (!card.definitionId) throw Error("Missing controlled Corp card definition");
    counts.set(card.definitionId, (counts.get(card.definitionId) ?? 0) + 1);
  }
  counts.set(22, (counts.get(22) ?? 0) + view.own.stackOrRdCount);
  main.ownDeckSnapshot = {
    deckSnapshotId: "controlled-program-trash-public-board", side: "corp",
    cards: [...counts].map(([cardId, quantity]) => ({ cardId, quantity })),
  };
  // The incomplete historical Heap is not a known board. This explicit
  // ranking control models no Heap preparation and only the public targets.
  main.playerView.opponent.discardCards = [];
  main.playerView.opponent.discardCount = 0;
  delete main.playerView.run;
  delete main.playerView.pendingChoice;
  main.playerView.timingPoint = "corp_action.main";
  main.playerView.phase = "corp_action_phase";
  main.playerView.activeSide = "corp";
  const { state } = corpVisibleBoardCompanion(main, {
    missingVisibility: "standard_installation", omitOpaqueRunnerInstallations: true,
  });
  state.phase = "run";
  state.timingPoint = view.timingPoint;
  state.activeSide = "corp";
  state.run = {
    runId: run.runId, attackedServerId: run.attackedServerId,
    phase: "encounter_ice", position: structuredClone(run.position),
    encounteredIceId: run.encounteredIce.instanceId,
    brokenSubroutineIndexes: [], resolvedSubroutineIndexes: [], successful: false,
  };
  // The captured set-aside ICE was introduced by a public intervention.
  // Restore that exact binding instead of treating its location as a rez.
  if (state.specialZones?.setAside.includes(run.encounteredIce.instanceId)) {
    const intervention = (captured.eventTail ?? []).slice().reverse().find(
      (event) =>
        event.publicPayload.hiddenZoneAction === "successful_run_temporary_encounter" &&
        event.publicPayload.serverId === run.attackedServerId,
    );
    const sourceDefinitionId = intervention?.publicPayload.sourceDefinitionId;
    const sources = view.servers.find((s) => s.id === run.attackedServerId)?.root.filter(
      (card) => card.known && card.rezzed && card.definitionId === sourceDefinitionId,
    );
    if (!sourceDefinitionId || sources?.length !== 1)
      throw Error("Set-aside program-trash control needs its public intervention source");
    state.run.delayedSuccessfulRun = {
      originalServerId: run.attackedServerId,
      interventionSourceId: sources[0]!.instanceId,
      pendingMode: "temporary_hq_ice_encounter",
      temporaryIceId: run.encounteredIce.instanceId,
    };
  }
  state.pendingChoice = {
    ...structuredClone(choice), runnerProgramTrashProjection: true,
  } as ChoiceRequest;
  const validation = validateGameState(state);
  if (!validation.ok) throw Error(JSON.stringify(validation.errors));
  const input = buildAiDecisionInput(state, "corp", {
    ownDeckSnapshot: main.ownDeckSnapshot, profileId: captured.profileId,
    difficulty: captured.difficulty, eventTail: captured.eventTail,
  });
  return { state, input, apply: (optionId: string) => {
    const result = applyAction(state, {
      matchId: state.matchId, side: "corp", actionId: input.legalActions[0]!.actionId,
      clientKnownStateVersion: state.stateVersion,
      selectedChoices: { choiceId: state.pendingChoice!.choiceId, selectedOptionIds: [optionId] },
    });
    if (!result.ok) throw Error(result.error.message);
    return result.state;
  } };
}
