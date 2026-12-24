import { describe, expect, it } from "vitest";
import {
  applyAction,
  createGame,
  getLegalActions,
  hashState,
  replayEvents,
} from "../../index";
import type {
  CardDefinitionId,
  CardInstance,
  CardInstanceId,
  GameState,
  ServerId,
  Side,
} from "@netgrid/shared";

function apply(
  state: GameState,
  side: Side,
  predicate: (action: ReturnType<typeof getLegalActions>[number]) => boolean,
  selectedOptionIds: string[] = [],
): GameState {
  const action = getLegalActions(state, side).find(predicate);
  expect(action).toBeDefined();
  if (!action) throw new Error("Missing action");
  const selectedChoices =
    action.type === "resolve_choice"
      ? { choiceId: state.pendingChoice?.choiceId, selectedOptionIds }
      : undefined;
  const result = applyAction(state, {
    matchId: state.matchId,
    side,
    actionId: action.actionId,
    clientKnownStateVersion: state.stateVersion,
    ...(selectedChoices ? { selectedChoices } : {}),
  });
  if (!result.ok) throw new Error(result.error.message);
  return result.state;
}

function corpCard(
  id: string,
  definitionId: number,
  zone: CardInstance["zone"],
  rezzed = false,
): CardInstance {
  return {
    instanceId: id as CardInstanceId,
    definitionId: definitionId as CardDefinitionId,
    owner: "corp",
    controller: "corp",
    faceup: rezzed,
    rezzed,
    advancementCounters: 0,
    strengthModifier: 0,
    zone,
  };
}

function runnerProgram(
  id: string,
  definitionId: number,
  hostedOn?: CardInstanceId,
): CardInstance {
  return {
    instanceId: id as CardInstanceId,
    definitionId: definitionId as CardDefinitionId,
    owner: "runner",
    controller: "runner",
    faceup: true,
    rezzed: true,
    advancementCounters: 0,
    strengthModifier: 0,
    zone: { side: "runner", zone: "rig" },
    ...(hostedOn ? { hostedOn } : {}),
  };
}

function installRemote(
  state: GameState,
  serverId: Exclude<ServerId, "new_remote">,
): void {
  state.corp.servers.push({
    id: serverId,
    kind: "remote",
    label: "Remote 1",
    ice: [],
    root: [],
  });
}

describe("Proteus Phase 8c Viral Breeding Ground", () => {
  it("scores by trashing cards in and on the source fort without leaking hidden titles", () => {
    let state = createGame({
      seed: "proteus-8c-vbg-score",
      setupMode: "completed",
    });
    const serverId = "r1";
    installRemote(state, serverId);
    const server = state.corp.servers.find(
      (candidate) => candidate.id === serverId,
    );
    if (!server) throw new Error("Missing remote");
    const agendaId = "proteus_8c_vbg" as CardInstanceId;
    const hiddenRootId = "proteus_8c_hidden_root" as CardInstanceId;
    const publicIceId = "proteus_8c_public_ice" as CardInstanceId;
    state.cardInstances[agendaId] = {
      ...corpCard(agendaId, 67, {
        side: "corp",
        zone: "serverRoot",
        serverId,
      }),
      advancementCounters: 4,
    };
    state.cardInstances[hiddenRootId] = corpCard(
      hiddenRootId,
      558,
      { side: "corp", zone: "serverRoot", serverId },
      false,
    );
    state.cardInstances[publicIceId] = corpCard(
      publicIceId,
      458,
      { side: "corp", zone: "serverIce", serverId },
      true,
    );
    server.root.push(agendaId, hiddenRootId);
    server.ice.push(publicIceId);
    const otherIceId = "proteus_8c_other_fort_ice" as CardInstanceId;
    installRemote(state, "r2");
    const otherServer = state.corp.servers.find((candidate) => candidate.id === "r2")!;
    state.cardInstances[otherIceId] = corpCard(otherIceId, 458, { side: "corp", zone: "serverIce", serverId: "r2" }, true);
    otherServer.ice.push(otherIceId);
    state.activeSide = "corp";
    state.phase = "corp_action_phase";
    state.timingPoint = "corp_action.main";
    const initial = structuredClone(state);

    state = apply(state, "corp", (action) => action.type === "score_agenda" && action.source === agendaId);

    expect(state.corp.scoreArea).toContain(agendaId);
    expect(state.corp.servers.find((candidate) => candidate.id === "r2")?.ice).toEqual([otherIceId]);
    expect(state.corp.archives).not.toContain(otherIceId);
    expect(state.cardInstances[otherIceId]?.zone).toEqual({ side: "corp", zone: "serverIce", serverId: "r2" });
    expect(state.corp.archives).toEqual(
      expect.arrayContaining([hiddenRootId, publicIceId]),
    );
    const payload = state.eventLog.at(-1)?.publicPayload;
    expect(payload).toMatchObject({
      hiddenZoneAction: "proteus_trash_source_server_installed_corp_cards",
      trashedInstalledCount: 2,
      scoredFromServerId: serverId,
    });
    expect(String(payload?.publicTrashedCardDefinitionIds ?? "")).toContain(
      458,
    );
    expect(String(payload?.publicTrashedCardDefinitionIds ?? "")).not.toContain(
      558,
    );
    expect(
      replayEvents(initial, state.eventLog.slice(initial.eventLog.length))
        .actualFinalStateHash,
    ).toBe(hashState(state));
  });

  it.each([false, true])("counts daemon trash (nested=%s)", (nested) => {
    let state = createGame({
      seed: "proteus-8c-vbg-access",
      setupMode: "completed",
    });
    const serverId = "r1";
    installRemote(state, serverId);
    const server = state.corp.servers.find(
      (candidate) => candidate.id === serverId,
    );
    if (!server) throw new Error("Missing remote");
    const agendaId = "proteus_8c_vbg_access" as CardInstanceId;
    state.cardInstances[agendaId] = {
      ...corpCard(agendaId, 67, {
        side: "corp",
        zone: "serverRoot",
        serverId,
      }),
      advancementCounters: 2,
    };
    server.root.unshift(agendaId);
    const daemonId = "proteus_8c_succubus" as CardInstanceId;
    const hostedId = "proteus_8c_dwarf" as CardInstanceId;
    const innerId = "proteus_8c_afreet" as CardInstanceId;
    state.cardInstances[daemonId] = runnerProgram(daemonId, 281);
    state.cardInstances[hostedId] = runnerProgram(
      hostedId,
      233,
      nested ? innerId : daemonId,
    );
    if (nested) {
      state.cardInstances[innerId] = runnerProgram(innerId, 213, daemonId);
      state.runner.rig.programs.push(innerId);
    }
    state.runner.rig.programs.push(daemonId, hostedId);
    state.activeSide = "runner";
    state.phase = "run";
    state.timingPoint = "access.resolve_card";
    state.run = {
      runId: 1,
      attackedServerId: serverId,
      phase: "access",
      position: { kind: "server", serverId },
      brokenSubroutineIndexes: [],
      resolvedSubroutineIndexes: [],
      successful: true,
      accessCount: 1,
      breach: {
        breachId: "breach_1",
        serverId,
        accessMode: "single",
        queue: [
          {
            entryId: "entry_1",
            cardInstanceId: agendaId,
            serverId,
            zone: "remote_root",
            status: "pending",
            hiddenInfo: true,
          },
        ],
        currentIndex: 0,
        completed: false,
        accessedSummaries: [],
      },
    };
    const initial = structuredClone(state);

    state = apply(state, "runner", (action) => action.type === "access_card");
    expect(state.pendingChoice).toMatchObject({
      side: "corp",
      kind: "select_cards",
      maxSelections: nested ? 3 : 2,
    });
    const daemonOptionId = state.pendingChoice?.options.find(
      (option) => option.value === daemonId,
    )?.id;
    expect(daemonOptionId).toBeDefined();
    state = apply(
      state,
      "corp",
      (action) => action.type === "resolve_choice",
      daemonOptionId ? [daemonOptionId] : [],
    );

    expect(state.runner.grip).toContain(daemonId);
    expect(state.runner.heap).toContain(hostedId);
    if (nested) expect(state.runner.heap).toContain(innerId);
    expect(state.runner.rig.programs).not.toContain(daemonId);
    expect(state.runner.rig.programs).not.toContain(hostedId);
    expect(state.eventLog.at(-1)?.publicPayload).toMatchObject({
      hiddenZoneAction: "proteus_return_installed_runner_programs_to_grip",
      returnedProgramCount: 1,
      daemonHostedTrashCount: nested ? 2 : 1,
    });
    expect(
      replayEvents(initial, state.eventLog.slice(initial.eventLog.length))
        .actualFinalStateHash,
    ).toBe(hashState(state));
  });
});
