import { publicInstallationOf } from "../../../packages/engine/src/game/state/public-installation";
import { hiddenVisibleCardId } from "../../../packages/engine/src/game/view/hidden-card-slot";
import {
  createGameAfterSetup,
  getPlayerView,
} from "../../../packages/engine/src/index";
import { DEMO_DECKS, type GameState } from "../../../packages/shared/src/index";
import {
  encounterIce,
  moveCorpCardToHq,
  moveRunnerCardToGrip,
  toRunnerTurnFromCorpMain,
} from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import {
  addRezzedCorpRootForTest,
  addCorpCardToHqForTest,
  addRezzedCorpIceForTest,
} from "../../../packages/engine/src/test-fixtures/index-test-helpers";
import { apply, choose, offer, assertReplay } from "../mule/fixture";
export { apply, choose, offer, assertReplay };

export const corpDeck = {
  ...DEMO_DECKS.demo_corp_001,
  id: "hot-wire-corp",
  cards: [...DEMO_DECKS.demo_corp_001.cards, { id: 1218, quantity: 2 }],
};
const runnerDeck = {
  ...DEMO_DECKS.demo_runner_001,
  id: "hot-wire-runner",
  cards: [
    ...DEMO_DECKS.demo_runner_001.cards.filter((c) => c.id !== 248),
    { id: 248, quantity: 1 },
  ],
};
export function fixture(
  options: {
    strain?: number;
    regulator?: boolean;
    temporary?: boolean;
    innerVortex?: boolean;
    prevention?: boolean;
  } = {},
) {
  let s = createGameAfterSetup({
    seed: "hot-wire-native",
    corpDeck,
    runnerDeck: options.prevention
      ? {
          ...runnerDeck,
          cards: [...runnerDeck.cards, { id: 340, quantity: 1 }],
        }
      : runnerDeck,
  });
  s = apply(s, offer(s, "corp", "mandatory_draw"));
  s.corp.credits = 30;
  s.runner.credits = 30;
  if (options.innerVortex) addRezzedCorpIceForTest(s, 19, "rd", "inner-vortex");
  let ice = moveCorpCardToHq(s, 1218);
  s = apply(
    s,
    offer(
      s,
      "corp",
      "install_card",
      (a) => a.source === ice && a.payload?.serverId === "rd",
    ),
  );
  const regulator = options.regulator
    ? addRezzedCorpRootForTest(
        s,
        624,
        options.temporary ? "r1" : "rd",
        "regulator",
      )
    : undefined;
  s = toRunnerTurnFromCorpMain(s);
  const breaker = moveRunnerCardToGrip(s, 248);
  s = apply(
    s,
    offer(s, "runner", "install_card", (a) => a.source === breaker),
  );
  if (options.prevention) {
    const shield = moveRunnerCardToGrip(s, 340);
    s = apply(
      s,
      offer(s, "runner", "install_card", (a) => a.source === shield),
    );
  }
  if (options.temporary) {
    addRezzedCorpRootForTest(s, 570, "r1", "dreff");
    ice = addCorpCardToHqForTest(s, 1218, "temporary-hot-wire");
  }
  if (options.strain)
    s.cardInstances[ice]!.counters = { strain: options.strain };
  const before = structuredClone(s);
  if (options.temporary) {
    s = apply(
      s,
      offer(s, "runner", "start_run", (a) => a.payload?.serverId === "r1"),
    );
    s = choose(s, s.pendingChoice!.options.find((o) => o.value === ice)!.id);
  } else s = encounterIce(s, "rd", 1218);
  return { before, state: s, ice, breaker, regulator };
}
export function strength(s: GameState, ice = s.run!.encounteredIceId!) {
  const view = getPlayerView(s, "runner");
  if (s.run?.encounteredIceId === ice && s.specialZones?.setAside.includes(ice)) {
    const ref = hiddenVisibleCardId(s, ice);
    return view.run?.encounteredIce?.instanceId === ref
      ? view.run.encounteredIce.strength
      : undefined;
  }
  if (!s.corp.servers.some(server => server.ice.includes(ice))) return undefined;
  const ref = publicInstallationOf(s, ice);
  return view.run?.encounteredIce?.instanceId === ref
    ? view.run.encounteredIce.strength
    : view.servers.flatMap((f) => f.ice).find((c) => c.instanceId === ref)
        ?.strength;
}
export function passCorp(s: GameState) {
  return s.activeSide === "corp" && !s.pendingChoice
    ? apply(s, offer(s, "corp", "continue_run"))
    : s;
}
