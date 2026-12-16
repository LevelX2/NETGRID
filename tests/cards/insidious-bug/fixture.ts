import { createGameAfterSetup } from "../../../packages/engine/src/index";
import { addCorpCardToHqForTest } from "../../../packages/engine/src/test-fixtures/index-test-helpers";
import {
  ONR_V1_CORP_DECK,
  ONR_V1_RUNNER_DECK,
  putCorpIceOnServer,
  toRunnerTurn,
} from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";

export const insidiousBug = 1185;

export function insidiousBugFixture(copies = 1) {
  const state = toRunnerTurn(
    createGameAfterSetup({
      seed: "rip-insidious-bug",
      matchId: "rip-insidious-bug",
      corpDeck: ONR_V1_CORP_DECK,
      runnerDeck: ONR_V1_RUNNER_DECK,
    }),
  );
  state.runner.credits = 12;
  state.corp.credits = 12;
  const iceDefinition = 491;
  addCorpCardToHqForTest(state, iceDefinition, "dormant-target");
  const target = putCorpIceOnServer(state, "archives", iceDefinition);
  const other = addCorpCardToHqForTest(
    state,
    iceDefinition,
    "other-physical-copy",
  );
  state.corp.hq = state.corp.hq.filter((id) => id !== other);
  state.corp.servers.find(({ id }) => id === "hq")!.ice.push(other);
  state.cardInstances[other]!.zone = {
    side: "corp",
    zone: "serverIce",
    serverId: "hq",
  };
  const programs = Array.from({ length: copies }, (_, i) => {
    const id = `runner-bug-${i}`;
    state.runner.grip.push(id);
    state.cardInstances[id] = {
      instanceId: id,
      definitionId: insidiousBug,
      faceup: false,
      rezzed: false,
      owner: "runner",
      controller: "runner",
      zone: { side: "runner", zone: "grip" },
      advancementCounters: 0,
      strengthModifier: 0,
    };
    return id;
  });
  return { state, target, other, programs, iceDefinition };
}
