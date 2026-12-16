import { DEMO_DECKS, type GameState } from "../../../packages/shared/src/index";
import {
  apply,
  createMechanicFixtureGameAfterSetup,
  moveCorpCardToHq,
} from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";

export const damageControlCenter = 1295;
export const bigWall = 492;
export const wallBreaker = 251;
export const startupImmolator = 280;

export function damageControlFixture(badPublicity = 5) {
  function withCopies<T extends { id: number; quantity: number }>(
    cards: readonly T[],
    add: readonly number[],
  ) {
    return [
      ...cards.filter(({ id }) => !add.includes(id)),
      ...add.map((id) => ({ id, quantity: 1 })),
    ];
  }
  let state = createMechanicFixtureGameAfterSetup({
    seed: "rip-c057-damage-control",
    corpDeck: {
      ...DEMO_DECKS.demo_corp_001,
      cards: withCopies(DEMO_DECKS.demo_corp_001.cards, [
        damageControlCenter,
        bigWall,
        440,
        588,
        635,
        1286,
      ]),
    },
    runnerDeck: {
      ...DEMO_DECKS.demo_runner_001,
      cards: withCopies(DEMO_DECKS.demo_runner_001.cards, [
        wallBreaker,
        startupImmolator,
      ]),
    },
  });
  state = apply(state, "corp", (a) => a.type === "mandatory_draw");
  state.corp.credits = 28;
  state.corp.clicks = 4;
  state.corp.badPublicity = badPublicity;
  const source = moveCorpCardToHq(state, damageControlCenter);
  state = apply(
    state,
    "corp",
    (a) =>
      a.type === "install_card" &&
      a.source === source &&
      a.payload?.serverId === "new_remote",
  );
  const remote = state.corp.servers.find((s) => s.root.includes(source))!.id;
  const unrezzed = state;
  state = apply(
    state,
    "corp",
    (a) => a.type === "rez_card" && a.source === source,
  );
  return { state, source, remote, unrezzed };
}
export function activateDamageControl(
  state: GameState,
  source: string,
  key: string,
) {
  return apply(
    state,
    "corp",
    (a) =>
      a.type === "activated_card_ability" &&
      a.source === source &&
      a.payload?.cardImplementationAbilityKey === key,
  );
}
