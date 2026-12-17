import { netMatrixFixture } from "../net-matrix-technology/fixture";
import { addRunnerHandCard } from "../electronic-interference/fixture";
import {
  apply,
  installRunnerProgramCopyForTest,
  putCorpIceOnServer,
} from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import { addCorpCardToHqForTest } from "../../../packages/engine/src/test-fixtures/index-test-helpers";
import { removeFromAllZones } from "../../../packages/engine/src/game/state/zone-mutation";

export const celeritineBooster = 1197;

export function celeritineBoosterFixture(
  options: Parameters<typeof netMatrixFixture>[0] = {},
) {
  const f = netMatrixFixture(options);
  const boosterId = "celer-borrow-run";
  addRunnerHandCard(f.state, boosterId, celeritineBooster);
  return { ...f, boosterId };
}

type State = ReturnType<typeof celeritineBoosterFixture>["state"];
export function boostRun(state: State, source: string, fort = "rd"): State {
  return apply(
    state,
    "runner",
    (a) =>
      a.type === "play_event" &&
      a.source === source &&
      a.payload?.serverId === fort,
  );
}

/** One public scoring target, one fully known end-the-run subroutine, three credits to break. */
export function celeritineBoosterFundingFixture() {
  const f = celeritineBoosterFixture({ credits: 2, tags: 0, scored: false });
  const state = f.state;
  state.agendaPointsToWin = 2;
  state.runner.clicks = 1;
  const target = "r3";
  state.corp.servers.push({
    id: target,
    kind: "remote",
    label: "Remote 3",
    ice: [],
    root: [],
  });
  const agenda = addCorpCardToHqForTest(state, 588, "booster-visible-agenda");
  removeFromAllZones(state, agenda);
  state.corp.servers.find(({ id }) => id === target)!.root.push(agenda);
  Object.assign(state.cardInstances[agenda]!, {
    faceup: true,
    rezzed: false,
    zone: { side: "corp", zone: "serverRoot", serverId: target },
  });
  addCorpCardToHqForTest(state, 491, "booster-visible-wall");
  const wall = putCorpIceOnServer(state, target, 491);
  Object.assign(state.cardInstances[wall]!, {
    faceup: true,
    rezzed: true,
    strengthModifier: 1,
  });
  addRunnerHandCard(state, "booster-worm", 286);
  installRunnerProgramCopyForTest(state, 286);
  for (const id of state.runner.grip.filter((id) => id !== f.boosterId)) {
    removeFromAllZones(state, id);
    state.runner.heap.unshift(id);
    state.cardInstances[id]!.zone = { side: "runner", zone: "heap" };
  }
  addRunnerHandCard(state, "booster-hand-buffer-1", 1178);
  addRunnerHandCard(state, "booster-hand-buffer-2", 1178);
  return { ...f, agenda, target, wall };
}
