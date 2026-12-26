import {
  getLegalActions,
  createGameAfterSetup,
} from "../../packages/engine/src/index";
import { DEMO_DECKS } from "../../packages/shared/src/index";
import {
  apply,
  installRunnerResourceForTest,
  moveRunnerCardToGrip,
  toRunnerTurnFromCorpMain,
} from "../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import { corpDeck, install } from "../maintenance-window/anika-pell/fixture";

export function paidReturnFixture() {
  let s = createGameAfterSetup({
    seed: "lion14",
    corpDeck,
    runnerDeck: {
      ...DEMO_DECKS.demo_runner_001,
      cards: [
        ...DEMO_DECKS.demo_runner_001.cards,
        { id: 310, quantity: 1 },
        { id: 732, quantity: 1 },
      ],
    },
  });
  s = apply(s, "corp", (a) => a.type === "mandatory_draw");
  s.corp.credits = 40;
  s.corp.clicks = 12;
  s = install(s, 449, "hq", false).state;
  s = install(s).state;
  s = install(s).state;
  s = install(s, 541, "new_remote").state;
  s = toRunnerTurnFromCorpMain(s);
  installRunnerResourceForTest(s, 732);
  const source = moveRunnerCardToGrip(s, 310);
  const initial = structuredClone(s);
  const clicks = s.runner.clicks;
  const cash = s.corp.credits;
  s = apply(
    s,
    "runner",
    (a) =>
      a.type === "play_event" &&
      a.source === source &&
      a.payload?.serverId === "hq",
  );
  for (let i = 0; i < 8 && s.run; i++) {
    const choices = getLegalActions(s, s.activeSide);
    const next =
      choices.find((a) => a.type === "jack_out") ??
      choices.find(
        (a) => a.type === "continue_run" || a.type === "decline_rez",
      );
    if (!next) throw Error("missing " + choices.map((a) => a.type));
    s = apply(s, next.side, (a) => a.actionId === next.actionId);
  }
  return { initial, state: s, clicks, cash, source };
}
