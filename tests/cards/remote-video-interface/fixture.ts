import { removeFromAllZones } from "../../../packages/engine/src/game/state/zone-mutation";
import {
  apply,
  installRunnerHardwareForTest,
} from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import { addCorpCardToHqForTest } from "../../../packages/engine/src/test-fixtures/index-test-helpers";
import { DEMO_DECKS } from "../../../packages/shared/src";
import { brazenAccess } from "../brazen-ai/fixture";
import { addRunnerHandCard } from "../electronic-interference/fixture";

export const remoteVideo = 1276;
export const plainAgenda = 588;
export const remoteVideoRunnerDeck = [
  ...DEMO_DECKS.demo_runner_001.cards,
  { id: remoteVideo, quantity: 2 },
];

export function remoteVideoFixture(
  options: {
    credits?: number;
    installed?: boolean;
    copies?: number;
    agenda?: number;
    matchPoint?: boolean;
    archive?: boolean;
  } = {},
) {
  const { beforeRun: state } = brazenAccess({
    runnerCredits: options.credits ?? 3,
  });
  const agenda = addCorpCardToHqForTest(
    state,
    options.agenda ?? plainAgenda,
    "remote-video-agenda",
  );
  removeFromAllZones(state, agenda);
  const serverId = options.archive ? "archives" : "rd";
  state.corp[serverId].unshift(agenda);
  Object.assign(state.cardInstances[agenda]!, {
    zone: { side: "corp", zone: serverId },
    rezzed: false,
    faceup: false,
  });
  state.runner.clicks = 4;
  if (options.matchPoint) state.agendaPointsToWin = 2;
  const sources = Array.from({ length: options.copies ?? 1 }, (_, index) => {
    const id = `runner-remote-video-${index}`;
    addRunnerHandCard(state, id, remoteVideo);
    return id;
  });
  if (options.installed) {
    for (const id of sources) {
      removeFromAllZones(state, id);
      state.runner.rig.hardware.push(id);
      Object.assign(state.cardInstances[id]!, {
        zone: { side: "runner", zone: "rig" },
        rezzed: true,
        faceup: true,
      });
    }
  }
  return { state, sources, agenda, serverId };
}

type State = ReturnType<typeof remoteVideoFixture>["state"];

export const playRemoteVideo = (state: State, id: string) =>
  apply(state, "runner", (a) => a.type === "install_card" && a.source === id);
export const remoteVideoAccess = (state: State, serverId: string = "rd") => {
  const run = apply(
    state,
    "runner",
    (a) => a.type === "start_run" && a.payload?.serverId === serverId,
  );
  return apply(run, "runner", (a) => a.type === "access_card");
};
export const addInstalledRemoteVideo = (state: State) => {
  addRunnerHandCard(state, "remote-video-preinstalled", remoteVideo);
  return installRunnerHardwareForTest(state, remoteVideo);
};
