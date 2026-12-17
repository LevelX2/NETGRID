import { DEMO_DECKS } from "../../../packages/shared/src/index";
import { createGameAfterSetup } from "../../../packages/engine/src/index";
import {
  apply,
  installRunnerProgramForTest,
  moveRunnerCardCopyToGrip,
  putCorpIceOnServer,
  setCardCounterForTest,
  toRunnerTurnFromCorpMain,
} from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";

export function autogryndBreakFixture(stealthCopies: number, iceDef = 449) {
  let s = createGameAfterSetup({
    seed: "rip-autogrynd-" + stealthCopies + "-" + iceDef,
    runnerDeck: {
      ...DEMO_DECKS.demo_runner_001,
      cards: [
        ...DEMO_DECKS.demo_runner_001.cards,
        ...[1179, 223, 247].map((id) => ({ id, quantity: 1 })),
      ],
    },
    corpDeck: {
      ...DEMO_DECKS.demo_corp_001,
      cards: [...DEMO_DECKS.demo_corp_001.cards, { id: iceDef, quantity: 1 }],
    },
  });
  s = apply(s, "corp", (a) => a.type === "mandatory_draw");
  s = toRunnerTurnFromCorpMain(s);
  s.runner.credits = 2;
  s.runner.clicks = 1;
  s.corp.credits = 15;
  const stealth = [223, 247]
    .slice(0, stealthCopies)
    .map((id) => installRunnerProgramForTest(s, id));
  for (const id of stealth) setCardCounterForTest(s, id, "bit", 2);
  const breaker = moveRunnerCardCopyToGrip(s, 1179);
  const ice = putCorpIceOnServer(s, "rd", iceDef);
  const before = s;
  s = apply(
    s,
    "runner",
    (a) => a.type === "install_card" && a.source === breaker,
  );
  const installed = s;
  s = apply(
    s,
    "runner",
    (a) => a.type === "start_run" && a.payload?.serverId === "rd",
  );
  s = apply(s, "corp", (a) => a.type === "rez_ice" && a.source === ice);
  return { before, installed, encounter: s, stealth, breaker };
}
