import {
  createGameAfterSetup,
  getLegalActions,
} from "../../../packages/engine/src/index";
import { DEMO_DECKS } from "../../../packages/shared/src/index";
import { addInstalledRunnerProgramForTest } from "../../../packages/engine/src/test-fixtures/index-test-helpers";
import {
  apply,
  moveCorpCardToHq,
} from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import { removeFromAllZones } from "../../../packages/engine/src/game/state/zone-mutation";
import { installAdmission } from "../admission-of-guilt/fixture";
import { finishTurn } from "../employee-owned-franchise/fixture";

export const brainDeath = 1163;
export const brainDeathCorpDeck = {
  ...DEMO_DECKS.demo_corp_001,
  cards: [...DEMO_DECKS.demo_corp_001.cards, { id: brainDeath, quantity: 1 }],
};
export const brainDeathRunnerDeck = {
  ...DEMO_DECKS.demo_runner_001,
  cards: [...DEMO_DECKS.demo_runner_001.cards, { id: 240, quantity: 1 }],
};
export function lingeringAccess({
  credits = 8,
  zone = "rd",
  hand = 3,
  shield = false,
}: {
  credits?: number;
  zone?: "rd" | "archives" | "installed";
  hand?: number;
  shield?: boolean;
} = {}) {
  let state = apply(
    createGameAfterSetup({
      seed: `rip-brain-death-${credits}-${zone}-${hand}-${shield}`,
      runnerDeck: brainDeathRunnerDeck,
      corpDeck: brainDeathCorpDeck,
    }),
    "corp",
    (a) => a.type === "mandatory_draw",
  );
  const id = moveCorpCardToHq(state, brainDeath);
  const instance = state.cardInstances[id]!;
  let server: string = zone;
  if (zone === "installed") {
    state = installAdmission(state, id);
    server = state.corp.servers.find((s) => s.root.includes(id))!.id;
  } else {
    removeFromAllZones(state, id);
    state.corp[zone].unshift(id);
    instance.zone = { side: "corp", zone };
    instance.faceup = zone === "archives";
  }
  state = finishTurn(state);
  if (shield) addInstalledRunnerProgramForTest(state, 240, "force-shield");
  state.corp.credits = credits;
  for (const rid of state.runner.grip.slice(hand)) {
    removeFromAllZones(state, rid);
    state.runner.heap.push(rid);
    state.cardInstances[rid]!.zone = { side: "runner", zone: "heap" };
    state.cardInstances[rid]!.faceup = true;
  }
  const run = apply(
    state,
    "runner",
    (a) => a.type === "start_run" && a.payload?.serverId === server,
  );
  let before = run;
  if (zone !== "archives") {
    for (let window = 0; window < 6; window++) {
      if (
        getLegalActions(before, "runner").some((a) => a.type === "access_card")
      )
        break;
      const side = before.activeSide;
      const offers = getLegalActions(before, side);
      const pass = offers.find(
        (a) => a.type === "continue_run" || a.type === "decline_rez",
      );
      if (!pass)
        throw Error(
          `Access fixture unexpected window ${before.timingPoint}/${side}: ${offers.map((a) => a.type).join(",")}`,
        );
      before = apply(before, side, (a) => a.actionId === pass.actionId);
    }
  }
  const access =
    zone === "archives"
      ? before
      : apply(before, "runner", (a) => a.type === "access_card");
  return { id, before, access };
}
