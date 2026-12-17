import {
  createGameAfterSetup,
  getLegalActions,
} from "../../../packages/engine/src/index";
import { DEMO_DECKS, type GameState } from "../../../packages/shared/src/index";
import {
  installRunnerHardwareForTest,
  moveRunnerCardCopyToGrip,
  putCorpIceOnServer,
  putCorpCardOnTopOfRd,
  toRunnerTurnFromCorpMain,
} from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import { apply, offer } from "../lobe-yank/fixture";
import { enter } from "../ai-template/fixture";

const jest = 1040;
const redecorator = 151;
const dwarf = 233;
const rainmaker = 1043;
const tycho = 356;
const zombie = 492;
const kilroy = 308;
const naturallyUntrashable = 449;

export const runnerDeck = {
  ...DEMO_DECKS.demo_runner_001,
  id: "infinity-jest-runner",
  cards: [
    ...DEMO_DECKS.demo_runner_001.cards,
    ...[jest, redecorator, dwarf, rainmaker, tycho, kilroy].map((id) => ({
      id,
      quantity: id === redecorator ? 2 : 1,
    })),
  ],
};
export function encounter(
  breakerNames: 1 | 2 | 3,
  credits: number,
  duplicate = false,
  hasJest = true,
) {
  let s = createGameAfterSetup({
    seed: "infinity-jest",
    runnerDeck,
    corpDeck: {
      ...DEMO_DECKS.demo_corp_001,
      cards: [...DEMO_DECKS.demo_corp_001.cards, { id: zombie, quantity: 1 }],
    },
  });
  s = apply(
    s,
    offer(s, "corp", (a) => a.type === "mandatory_draw"),
  );
  const ice = putCorpIceOnServer(s, "hq", zombie);
  s.cardInstances[ice]!.faceup = true;
  s.cardInstances[ice]!.rezzed = true;
  s = toRunnerTurnFromCorpMain(s);
  s.runner.credits = 40;
  installRunnerHardwareForTest(s, tycho);
  const names = [redecorator, dwarf, rainmaker].slice(0, breakerNames);
  const rig = [
    ...(hasJest ? [jest] : []),
    ...names,
    ...(duplicate ? [redecorator] : []),
  ];
  const installed: string[] = [];
  for (const id of rig) {
    // The setup prepares a valid turn budget so each card is installed
    // through the real action rather than injecting the modified state.
    if (s.runner.clicks === 1) s.runner.clicks = 4;
    const source = moveRunnerCardCopyToGrip(s, id);
    s = apply(
      s,
      offer(
        s,
        "runner",
        (a) => a.type === "install_card" && a.source === source,
      ),
    );
    installed.push(source);
  }
  s.runner.credits = credits;
  const breaker = installed[hasJest ? 1 : 0]!;
  return { initial: s, current: enter(s, ice), ice, breaker };
}
export function breakOffers(state: GameState, breaker: string) {
  return getLegalActions(state, "runner").filter(
    (a) => a.type === "break_subroutine" && a.source === breaker,
  );
}

export function kilroyAccess(hasJest: boolean) {
  let s = createGameAfterSetup({
    seed: "infinity-jest-kilroy",
    runnerDeck,
    corpDeck: {
      ...DEMO_DECKS.demo_corp_001,
      cards: [
        ...DEMO_DECKS.demo_corp_001.cards,
        { id: naturallyUntrashable, quantity: 1 },
      ],
    },
  });
  s = apply(
    s,
    offer(s, "corp", (a) => a.type === "mandatory_draw"),
  );
  s = toRunnerTurnFromCorpMain(s);
  s.runner.credits = 20;
  const target = putCorpCardOnTopOfRd(s, naturallyUntrashable);
  if (hasJest) {
    const source = moveRunnerCardCopyToGrip(s, jest);
    s = apply(
      s,
      offer(
        s,
        "runner",
        (a) => a.type === "install_card" && a.source === source,
      ),
    );
  }
  const prep = moveRunnerCardCopyToGrip(s, kilroy);
  const initial = s;
  s = apply(
    s,
    offer(s, "runner", (a) => a.type === "play_event" && a.source === prep),
  );
  for (let i = 0; i < 15; i++) {
    if (
      s.run?.accessedCardId === target ||
      (hasJest && !s.run && s.timingPoint === "runner_action.main")
    )
      return { initial, state: s, target };
    s = apply(
      s,
      offer(
        s,
        s.activeSide,
        (a) =>
          a.type === "continue_run" ||
          a.type === "access_card" ||
          a.type === "decline_rez",
      ),
    );
  }
  throw Error("Kilroy did not reach the bound R&D access");
}
