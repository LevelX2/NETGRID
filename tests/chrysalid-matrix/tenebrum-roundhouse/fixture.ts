import { removeFromAllZones } from "../../../packages/engine/src/game/state/zone-mutation";
import { createGameAfterSetup } from "../../../packages/engine/src/index";
import { DEMO_DECKS, type GameState } from "../../../packages/shared/src/index";
import {
  installRunnerHardwareForTest,
  moveRunnerCardCopyToGrip,
  putCorpRootInRemote,
  toRunnerTurnFromCorpMain,
} from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import {
  apply,
  choose,
  offer,
} from "../../maintenance-window/repair-reactive-group/fixture";
export {
  apply,
  choose,
  offer,
  assertReplay,
} from "../../maintenance-window/repair-reactive-group/fixture";
export const rrCorpDeck = {
  ...DEMO_DECKS.demo_corp_001,
  id: "roundhouse-corp",
  cards: [...DEMO_DECKS.demo_corp_001.cards, { id: 27, quantity: 1 }],
};
export const rrRunnerDeck = {
  ...DEMO_DECKS.demo_runner_001,
  id: "roundhouse-runner",
  cards: [
    ...DEMO_DECKS.demo_runner_001.cards,
    ...[1051, 1053, 1054, 334, 274, 271, 257, 52].map((id) => ({
      id,
      quantity: 2,
    })),
  ],
};

export function roundhouseStart({
  removal = false,
  legacy = false,
  old = false,
  copies = false,
  jukebox = false,
} = {}) {
  let state = createGameAfterSetup({
    seed: "roundhouse-r014",
    corpDeck: rrCorpDeck,
    runnerDeck: jukebox
      ? {
          ...rrRunnerDeck,
          cards: [
            ...rrRunnerDeck.cards,
            { id: 1052, quantity: 1 },
            { id: 273, quantity: 1 },
          ],
        }
      : rrRunnerDeck,
  });
  state = apply(
    state,
    offer(state, "corp", (a) => a.type === "mandatory_draw"),
  );
  const trap = removal ? putCorpRootInRemote(state, 27) : undefined;
  if (trap) {
    state.cardInstances[trap]!.faceup = true;
    state.cardInstances[trap]!.rezzed = true;
    state.runner.tags = 4;
  }
  const another = copies
    ? installRunnerHardwareForTest(state, 1051)
    : undefined;
  const source = moveRunnerCardCopyToGrip(state, 1051);
  const first =
    legacy || old
      ? installRunnerHardwareForTest(state, 1053)
      : moveRunnerCardCopyToGrip(state, 1053);
  const second = moveRunnerCardCopyToGrip(state, 1054);
  const third = Object.values(state.cardInstances).find(
    (card) => card.definitionId === 1054 && card.instanceId !== second,
  )!.instanceId;
  removeFromAllZones(state, third);
  state.runner.grip.push(third);
  Object.assign(state.cardInstances[third]!, {
    faceup: true,
    rezzed: true,
    zone: { side: "runner", zone: "grip" },
  });
  state = toRunnerTurnFromCorpMain(state);
  state.runner.credits = 12;
  return { state, source, another, first, second, third, trap };
}
export function installHost(f: ReturnType<typeof roundhouseStart>) {
  return install(f.state, f.source);
}
export function install(s: GameState, id: string, host?: string) {
  return apply(
    s,
    offer(
      s,
      "runner",
      (a) =>
        a.type === "install_card" &&
        a.source === id &&
        (host === undefined || a.payload?.deckHostId === host),
    ),
  );
}
export function switchDeck(s: GameState, source: string) {
  return apply(
    s,
    offer(
      s,
      "runner",
      (a) =>
        a.source === source &&
        a.payload?.cardImplementationEffectKind ===
          "park_and_switch_hosted_deck",
    ),
  );
}
export function dualDecks(removal = false, copies = false) {
  const f = roundhouseStart({ removal, copies });
  const initial = f.state;
  let s = installHost(f);
  s = install(s, f.first, f.source);
  const opened = switchDeck(s, f.source);
  s = choose(opened, `install:${f.second}`);
  return { ...f, initial, opened, state: s };
}

export function deckHostAmbush() {
  const f = dualDecks(true);
  let s = apply(
    f.state,
    offer(
      f.state,
      "runner",
      (a) => a.type === "start_run" && a.payload?.serverId === "r1",
    ),
  );
  for (let i = 0; i < 16 && !s.runner.heap.includes(f.source); i++) {
    const c = s.pendingChoice;
    if (c) {
      const o = c.options.find((o) => o.id === "pass") ?? c.options[0]!;
      s = choose(s, o.id);
      continue;
    }
    s = apply(
      s,
      offer(s, s.activeSide, (a) =>
        [
          "continue_run",
          "decline_rez",
          "access_card",
          "decline_trash",
        ].includes(a.type),
      ),
    );
  }
  return { ...f, result: s };
}
