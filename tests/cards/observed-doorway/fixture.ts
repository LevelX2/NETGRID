import { DEMO_DECKS } from "../../../packages/shared/src/index";
import { createGameAfterSetup } from "../../../packages/engine/src/index";
import {
  apply,
  installRunnerProgramForTest,
  putCorpIceOnServer,
  setCardCounterForTest,
  toRunnerTurnFromCorpMain,
} from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";

export function observedDoorwayFixture(
  marked: boolean,
  iceDefinitionId = 1131,
  breakerDefinitionId = iceDefinitionId === 1135 ? 248 : 226,
) {
  let s = createGameAfterSetup({
    seed: "rip-counter-gate-" + iceDefinitionId,
    runnerDeck: {
      ...DEMO_DECKS.demo_runner_001,
      cards: [
        ...DEMO_DECKS.demo_runner_001.cards,
        { id: breakerDefinitionId, quantity: 1 },
      ],
    },
    corpDeck: {
      ...DEMO_DECKS.demo_corp_001,
      cards: [
        ...DEMO_DECKS.demo_corp_001.cards,
        { id: iceDefinitionId, quantity: 1 },
      ],
    },
  });
  s = apply(s, "corp", (a) => a.type === "mandatory_draw");
  s = toRunnerTurnFromCorpMain(s);
  s.runner.credits = 5;
  s.runner.clicks = 4;
  s.corp.credits = 5;
  const ice = putCorpIceOnServer(s, "rd", iceDefinitionId);
  const breaker = installRunnerProgramForTest(s, breakerDefinitionId);
  if (marked) setCardCounterForTest(s, breaker, "rip", 1);
  const before = s;
  s = apply(
    s,
    "runner",
    (a) => a.type === "start_run" && a.payload?.serverId === "rd",
  );
  s = apply(s, "corp", (a) => a.type === "rez_ice" && a.source === ice);
  return { before, encounter: s, breaker, ice };
}
