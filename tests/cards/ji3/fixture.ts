import { DEMO_DECKS } from "../../../packages/shared/src/index";
import { createGameAfterSetup } from "../../../packages/engine/src/index";
import {
  apply,
  setCardCounterForTest,
} from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import {
  addCorpCardToHqForTest,
  addInstalledRunnerProgramForTest,
  addRezzedCorpRootForTest,
} from "../../../packages/engine/src/test-fixtures/index-test-helpers";

export const ji3 = 1172;

export function ji3Fixture({
  credits = 3,
  counters = true,
  shortDeck = false,
  inHq = false,
  rezzed = true,
}: {
  credits?: number;
  counters?: boolean;
  shortDeck?: boolean;
  inHq?: boolean;
  rezzed?: boolean;
} = {}) {
  const matchId = `rip-ji3-${credits}-${counters}-${shortDeck}-${inHq}-${rezzed}`;
  let state = createGameAfterSetup({
    seed: matchId,
    matchId,
    corpDeck: DEMO_DECKS.demo_corp_001,
    runnerDeck: DEMO_DECKS.demo_runner_001,
  });
  state = apply(state, "corp", (a) => a.type === "mandatory_draw");
  const source = inHq
    ? addCorpCardToHqForTest(state, ji3, "to_install")
    : addRezzedCorpRootForTest(state, ji3, "rd", "active");
  if (!inHq && !rezzed) {
    state.cardInstances[source]!.rezzed = false;
    state.cardInstances[source]!.faceup = false;
  }
  state.corp.credits = credits;
  const first = addInstalledRunnerProgramForTest(state, 226, "ji3_first");
  const second = addInstalledRunnerProgramForTest(state, 226, "ji3_second");
  if (counters) {
    state.purgeableRunnerVirusCounters = {
      corp: { skivviss: 2 },
      servers: { hq: { socket_hq: 1 }, archives: { socket_archives: 1 } },
    };
    setCardCounterForTest(state, first, "virus", 2);
    setCardCounterForTest(state, second, "virus", 1);
    setCardCounterForTest(state, second, "rip", 1);
  }
  if (shortDeck) {
    for (const id of state.corp.rd.splice(2)) {
      state.corp.archives.push(id);
      state.cardInstances[id]!.zone = { side: "corp", zone: "archives" };
      state.cardInstances[id]!.faceup = false;
    }
    state.corp.clicks = 0;
  }
  return { state, source, first, second };
}
