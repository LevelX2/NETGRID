import {
  createGameAfterSetup,
  hashState,
  replayEvents,
  validateGameState,
} from "../index";
import { DEMO_DECKS, type GameState } from "@netgrid/shared";
import { apply, moveCorpCardCopyToHq } from "./mechanic-smoke-fixtures";

export function corpDrawDiscardFixture(
  options: {
    source?: number;
    spg?: boolean;
    investmentFirm?: boolean;
    installed?: boolean;
  } = {},
) {
  const definitionId = options.source ?? 1245;
  const deck = {
    ...DEMO_DECKS.demo_corp_001,
    cards: [
      ...DEMO_DECKS.demo_corp_001.cards,
      ...[
        ...new Set([
          1245,
          674,
          29,
          635,
          622,
          628,
          663,
          684,
          definitionId,
          ...(options.investmentFirm ? [541] : []),
        ]),
      ].map((id) => ({ id, quantity: 3 })),
    ],
  };
  let state = createGameAfterSetup({
    seed: "corp-hand-discard-native",
    corpDeck: deck,
    runnerDeck: DEMO_DECKS.demo_runner_001,
  });
  state = apply(state, "corp", (a) => a.type === "mandatory_draw");
  state.corp.credits = 20;
  state.corp.clicks = 8; // Bounded setup budget, before the replay fragment.
  const sourceId = moveCorpCardCopyToHq(state, definitionId);
  for (const id of [
    ...(options.installed === false ? [] : [sourceId]),
    ...(options.spg ? [moveCorpCardCopyToHq(state, 29)] : []),
    ...(options.investmentFirm ? [moveCorpCardCopyToHq(state, 541)] : []),
  ]) {
    state = apply(
      state,
      "corp",
      (a) =>
        a.type === "install_card" &&
        a.source === id &&
        a.payload?.serverId === "new_remote",
    );
    state = apply(
      state,
      "corp",
      (a) => a.type === "rez_card" && a.source === id,
    );
  }
  return { state, sourceId, deck };
}

export function exactCorpHand(state: GameState, definitions: number[]) {
  for (const id of state.corp.hq.splice(0)) {
    state.corp.rd.push(id);
    Object.assign(state.cardInstances[id]!, {
      zone: { side: "corp", zone: "rd" },
      faceup: false,
      rezzed: false,
    });
  }
  return definitions.map((id) => moveCorpCardCopyToHq(state, id));
}
export function topCorpDraws(state: GameState, definitions: number[]) {
  const remaining = state.corp.rd.slice();
  const top = definitions.map((definition) => {
    const index = remaining.findIndex(
      (id) => state.cardInstances[id]!.definitionId === definition,
    );
    if (index < 0) throw Error(`missing_fixture_draw:${definition}`);
    return remaining.splice(index, 1)[0]!;
  });
  state.corp.rd = [...top, ...remaining];
}
export function activateCorpDrawDiscard(state: GameState, sourceId: string) {
  return apply(
    state,
    "corp",
    (a) => a.type === "activated_card_ability" && a.source === sourceId,
  );
}
export function assertCorpDiscardReplay(before: GameState, after: GameState) {
  if (!validateGameState(after).ok) throw Error("invalid_discard_state");
  const replay = replayEvents(
    before,
    after.eventLog.filter((e) => e.stateVersionAfter > before.stateVersion),
  );
  if (!replay.ok || replay.actualFinalStateHash !== hashState(after))
    throw Error("corp_discard_replay_mismatch");
}
