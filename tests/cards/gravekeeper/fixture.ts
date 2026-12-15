import { DEMO_DECKS } from "../../../packages/shared/src/index";
import { createGameAfterSetup } from "../../../packages/engine/src/index";
import {
  apply,
  putCorpRootInRemote,
  setCardCounterForTest,
  toRunnerTurnFromCorpMain,
} from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import { removeFromAllZones } from "../../../packages/engine/src/game/state/zone-mutation";
import { addCorpCardToHqForTest } from "../../../packages/engine/src/test-fixtures/index-test-helpers";
import { putCorpIceOnServer } from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import { startRdAccess } from "../rip-access/fixture";

export const gravekeeper = 1160;
export const breaker = 226;

export function gravekeeperFixture({
  counters = 3,
  rez = false,
  copies = 2,
  signalLock = false,
}: {
  counters?: number;
  rez?: boolean;
  copies?: number;
  signalLock?: boolean;
} = {}) {
  let state = createGameAfterSetup({
    seed: `rip-gravekeeper-advancement-${counters}-${rez}-${copies}${signalLock ? "-signal" : ""}`,
    corpDeck: {
      ...DEMO_DECKS.demo_corp_001,
      cards: [
        ...DEMO_DECKS.demo_corp_001.cards,
        { id: gravekeeper, quantity: 1 },
      ],
    },
    runnerDeck: {
      ...DEMO_DECKS.demo_runner_001,
      cards: [
        ...DEMO_DECKS.demo_runner_001.cards,
        { id: breaker, quantity: 2 },
      ],
    },
  });
  state = apply(state, "corp", (a) => a.type === "mandatory_draw");
  const source = putCorpRootInRemote(state, gravekeeper);
  state.corp.credits = 12;
  for (let i = 0; i < counters; i++) {
    state = apply(
      state,
      "corp",
      (a) => a.type === "advance_card" && a.source === source,
    );
    if (i === 0 && rez)
      state = apply(
        state,
        "corp",
        (a) => a.type === "rez_card" && a.source === source,
      );
  }
  if (signalLock) {
    for (const [definitionId, suffix] of [
      [1142, "inner"],
      [1140, "signal"],
    ] as const) {
      addCorpCardToHqForTest(state, definitionId, suffix);
      putCorpIceOnServer(state, "hq", definitionId);
    }
  }
  state = toRunnerTurnFromCorpMain(state);
  const targets = Object.values(state.cardInstances)
    .filter((card) => card.definitionId === breaker)
    .slice(0, copies)
    .map((card) => card.instanceId);
  for (const id of targets) {
    removeFromAllZones(state, id);
    state.runner.rig.programs.push(id);
    state.runner.memoryUsed++;
    Object.assign(state.cardInstances[id]!, {
      zone: { side: "runner", zone: "rig" },
      faceup: true,
    });
  }

  if (targets[0]) setCardCounterForTest(state, targets[0], "rip", 1);
  return { state, source, targets, access: () => startRdAccess(state, "r1") };
}
