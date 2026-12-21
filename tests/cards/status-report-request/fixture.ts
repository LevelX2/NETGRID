import { removeFromAllZones } from "../../../packages/engine/src/game/state/zone-mutation";
import {
  apply,
  installRunnerProgramCopyForTest,
  putCorpIceOnServer,
} from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import { addCorpCardToHqForTest } from "../../../packages/engine/src/test-fixtures/index-test-helpers";
import { brazenAccess } from "../brazen-ai/fixture";
import { addRunnerHandCard } from "../electronic-interference/fixture";

export const statusReportRequest = 1210;
export const rdWall = 491;
export const otherIce = 470;

export function statusReportFixture({
  credits = 2,
  copies = 1,
  blockedHq = false,
}: { credits?: number; copies?: number; blockedHq?: boolean } = {}) {
  const f = brazenAccess({ runnerCredits: credits });
  const state = f.beforeRun;
  addCorpCardToHqForTest(state, rdWall, "status-report-rd-wall");
  const rd = putCorpIceOnServer(state, "rd", rdWall);
  Object.assign(state.cardInstances[rd]!, { faceup: true, rezzed: true });
  addCorpCardToHqForTest(state, otherIce, "status-report-rd-concealed");
  const concealed = putCorpIceOnServer(state, "rd", otherIce);
  const offsiteDefinition = 446;
  addCorpCardToHqForTest(state, offsiteDefinition, "status-report-offsite");
  const offsite = putCorpIceOnServer(state, "r1", offsiteDefinition);
  Object.assign(state.cardInstances[offsite]!, { faceup: true, rezzed: true });
  // A visible copy elsewhere can be rezzed or moved without changing the R&D effect.
  const events = Array.from({ length: copies }, (_, i) => {
    const id = `runner-status-report-${i}`;
    addRunnerHandCard(state, id, statusReportRequest);
    return id;
  });
  let hq: string | undefined;
  if (blockedHq) {
    const id = addCorpCardToHqForTest(state, rdWall, "status-report-hq-wall");
    state.corp.hq = state.corp.hq.filter((card) => card !== id);
    state.corp.servers.find(({ id }) => id === "hq")!.ice.push(id);
    Object.assign(state.cardInstances[id]!, {
      rezzed: true,
      faceup: true,
      zone: { side: "corp", zone: "serverIce", serverId: "hq" },
    });
    hq = id;
  }
  return { state, rd, concealed, offsite, events, hq };
}

type State = ReturnType<typeof statusReportFixture>["state"];

export function playStatusReport(state: State, id: string): State {
  return apply(
    state,
    "runner",
    (a) =>
      a.type === "play_event" &&
      a.source === id &&
      a.payload?.serverId === "hq",
  );
}

/** The boosted R&D wall is affordable after the report, but not with the original five credits. */
export function statusReportFollowupFixture() {
  const f = statusReportFixture({ credits: 5 });
  const state = f.state;
  state.agendaPointsToWin = 2;
  state.runner.clicks = 2;
  state.cardInstances[f.rd]!.strengthModifier = 2;
  removeFromAllZones(state, f.concealed);
  state.corp.rd.push(f.concealed);
  Object.assign(state.cardInstances[f.concealed]!, {
    zone: { side: "corp", zone: "rd" },
    faceup: false,
    rezzed: false,
  });
  const agenda = addCorpCardToHqForTest(state, 588, "status-report-rd-agenda");
  for (const id of [...state.corp.hq]) {
    removeFromAllZones(state, id);
    state.corp.rd.push(id);
    Object.assign(state.cardInstances[id]!, {
      zone: { side: "corp", zone: "rd" },
      faceup: false,
      rezzed: false,
    });
  }
  state.corp.rd = [agenda, ...state.corp.rd.filter((id) => id !== agenda)];
  addRunnerHandCard(state, "status-report-worm", 286);
  const breaker = installRunnerProgramCopyForTest(state, 286);
  for (const id of state.runner.grip.filter(
    (cardId) => cardId !== f.events[0],
  )) {
    removeFromAllZones(state, id);
    state.runner.heap.unshift(id);
    state.cardInstances[id]!.zone = { side: "runner", zone: "heap" };
  }
  for (let index = 0; index < 3; index++)
    addRunnerHandCard(state, `status-report-hand-reserve-${index}`, 1178);
  return { ...f, agenda, breaker };
}
