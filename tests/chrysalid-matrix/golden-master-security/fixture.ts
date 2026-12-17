import {
  createGameAfterSetup,
  getLegalActions,
} from "../../../packages/engine/src/index";
import {
  addCorpCardToHqForTest,
  addRezzedCorpRootForTest,
} from "../../../packages/engine/src/test-fixtures/index-test-helpers";
import {
  onrV1Game,
  toRunnerTurn,
  putCorpIceOnServer,
  moveRunnerCardCopyToGrip,
} from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import { apply, choose, offer } from "../selective-power-spike/fixture";
import { DEMO_DECKS, type GameState } from "../../../packages/shared/src/index";

export const PROTECTOR = 1008;
const WORM = 321;
export { apply, choose, offer };
export function protectionPosition(credits = 3, rezzed = false) {
  let state = toRunnerTurn(
    createGameAfterSetup({
      seed: `cm-c008-ice-trash-${credits}-${rezzed}`,
      matchId: `cm-c008-ice-trash-${credits}-${rezzed}`,
      runnerDeck: {
        ...DEMO_DECKS.demo_runner_001,
        cards: [...DEMO_DECKS.demo_runner_001.cards, { id: WORM, quantity: 1 }],
      },
      corpDeck: {
        ...DEMO_DECKS.demo_corp_001,
        cards: [...DEMO_DECKS.demo_corp_001.cards, { id: 491, quantity: 1 }],
      },
    }),
  );
  const source = addRezzedCorpRootForTest(state, PROTECTOR, "r1", "golden");
  const target = putCorpIceOnServer(state, "hq", 491);
  state.cardInstances[source]!.rezzed = rezzed;
  state.cardInstances[source]!.faceup = rezzed;
  state.corp.credits = credits;
  const event = moveRunnerCardCopyToGrip(state, WORM);
  state.runnerTurnFlags!.successfulHqRunThisTurn = true;
  return { state, source, target, event };
}

export function attempt(f: ReturnType<typeof protectionPosition>) {
  const started = apply(
    f.state,
    offer(
      f.state,
      "runner",
      (a) => a.type === "play_event" && a.source === f.event,
    ),
  );
  const option = started.pendingChoice!.options.find(
    (o) => o.value === f.target,
  )!;
  return choose(started, option.id);
}

export function recoveryPosition(credits: number) {
  let state = onrV1Game("cm-c008-recover");
  state.matchId = `cm-c008-recovery-${credits}`;
  state = apply(
    state,
    offer(state, "corp", (a) => a.type === "mandatory_draw"),
  );
  const source = addRezzedCorpRootForTest(state, PROTECTOR, "r1", "golden");
  const ice = addCorpCardToHqForTest(state, 491, "golden_ice");
  const other = addCorpCardToHqForTest(state, 508, "golden_other");
  for (const id of [ice, other]) {
    state.corp.hq = state.corp.hq.filter((x) => x !== id);
    state.corp.archives.push(id);
    state.cardInstances[id]!.zone = { side: "corp", zone: "archives" };
    state.cardInstances[id]!.faceup = false;
    state.cardInstances[id]!.rezzed = false;
  }
  state.corp.credits = credits;
  return { state, source, ice, other };
}

export function recoveryOffers(state: GameState, source: string) {
  return getLegalActions(state, "corp").filter(
    (a) => a.source === source && a.payload?.installedArchivesRecovery === true,
  );
}
