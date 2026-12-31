import type { GameState } from "@netgrid/shared";
import { createGame } from "../create-game";

export function minimalCorpMainState(seed: string): GameState {
  const state = createGame({ seed, setupMode: "completed" });
  state.timingPoint = "corp_action.main";
  state.corp.hq = [];
  state.corp.rd = [];
  state.corp.scoreArea = [];
  state.corp.servers = state.corp.servers.map((server) => ({
    ...server,
    ice: [],
    root: [],
  }));
  state.runner.tags = 0;
  state.runner.rig.resources = [];
  return state;
}

export function minimalRunnerMainState(seed: string): GameState {
  const state = createGame({ seed, setupMode: "completed" });
  state.activeSide = "runner";
  state.timingPoint = "runner_action.main";
  state.runner.clicks = 4;
  state.runner.tags = 0;
  state.runner.grip = [];
  state.runner.rig = { programs: [], hardware: [], resources: [] };
  state.corp.servers = state.corp.servers.filter((server) =>
    ["hq", "rd", "archives"].includes(server.id),
  );
  return state;
}
