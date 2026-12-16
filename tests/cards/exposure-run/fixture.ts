import { getLegalActions } from "../../../packages/engine/src/index";
import {
  apply,
  applyChoice,
  installRunnerResourceForTest,
  putCorpIceOnServer,
  putCorpRootInRemote,
} from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import { addCorpCardToHqForTest } from "../../../packages/engine/src/test-fixtures/index-test-helpers";
import { removeFromAllZones } from "../../../packages/engine/src/game/state/zone-mutation";
import { brazenAccess } from "../brazen-ai/fixture";
import { addRunnerHandCard } from "../electronic-interference/fixture";

export const exposureRun = 1202;
export const media = 1264;
export const rockerboy = 1269;
export const solo = 1258;
export const elena = 49;
export const apIce = 470;
export const ambushCard = 565;

export function exposureRunFixture({
  crew = [media, rockerboy, solo],
  iceDefinitionId = apIce,
  rez = true,
  keepAgenda = false,
}: {
  crew?: number[];
  iceDefinitionId?: number;
  rez?: boolean;
  keepAgenda?: boolean;
} = {}) {
  const f = brazenAccess({ runnerCredits: 0 });
  const state = f.beforeRun;
  const serverId = "r1" as const;
  let root = f.id;
  if (!keepAgenda) {
    removeFromAllZones(state, f.id);
    state.corp.archives.unshift(f.id);
    state.cardInstances[f.id]!.zone = { side: "corp", zone: "archives" };
    addCorpCardToHqForTest(state, ambushCard, "exposure-ambush");
    root = putCorpRootInRemote(state, ambushCard);
  }
  addCorpCardToHqForTest(state, iceDefinitionId, "exposure-outer-ice");
  const ice = putCorpIceOnServer(state, serverId, iceDefinitionId);
  if (rez)
    Object.assign(state.cardInstances[ice]!, { faceup: true, rezzed: true });
  const members = crew.map((definition, i) => {
    addRunnerHandCard(state, `exposure-crew-${i}`, definition);
    return installRunnerResourceForTest(state, definition);
  });
  const event = "runner-exposure-run";
  addRunnerHandCard(state, event, exposureRun);
  return { state, serverId, root, ice, event, members };
}

type Fixture = ReturnType<typeof exposureRunFixture>;
type State = Fixture["state"];

export function startExposureRun(f: Fixture) {
  return apply(
    f.state,
    "runner",
    (a) =>
      a.type === "play_event" &&
      a.source === f.event &&
      a.payload?.serverId === f.serverId,
  );
}

export function resolveExposureToAccess(state: State): State {
  let next = state;
  for (let i = 0; i < 16 && next.run && !next.run.accessedCardId; i++) {
    const side = next.activeSide;
    if (next.pendingChoice) {
      const pass = next.pendingChoice.options.find(
        (o) => o.id === "decline" || o.id === "decline_rez" || o.id === "none",
      );
      if (!pass)
        throw Error(`Unexpected exposure choice: ${next.pendingChoice.source}`);
      next = applyChoice(next, side, pass.id);
      continue;
    }
    const actions = getLegalActions(next, side);
    const action =
      actions.find((a) => a.type === "access_card") ??
      actions.find((a) => a.type === "decline_rez") ??
      actions.find((a) => a.type === "continue_run");
    if (!action)
      throw Error(
        `Missing exposure continuation: ${actions.map((a) => a.type).join(",")}`,
      );
    next = apply(next, side, (a) => a.actionId === action.actionId);
  }
  if (!next.run?.accessedCardId)
    throw Error("Exposure fixture did not reach a real access");
  return next;
}
