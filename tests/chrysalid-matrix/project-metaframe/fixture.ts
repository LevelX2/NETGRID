import { createGameAfterSetup } from "../../../packages/engine/src/index";
import {
  DEMO_DECKS,
  type GameState,
  type ServerId,
} from "../../../packages/shared/src/index";
import {
  moveCorpCardToHq,
  putCorpIceOnServer,
} from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import { apply, offer } from "../lobe-yank/fixture";
export { apply, offer, assertReplay } from "../lobe-yank/fixture";
export { currentEffectiveIceStrength as strength } from "../../../packages/engine/src/game/state/current-effective-ice-strength";

export const corpDeck = {
  ...DEMO_DECKS.demo_corp_001,
  id: "cm-c001-corp",
  cards: [
    ...DEMO_DECKS.demo_corp_001.cards,
    ...[1001, 98, 446, 99].map((id) => ({ id, quantity: 1 })),
  ],
};
export function metaframeFixture(agendaCopies = 1, extraIce: number[] = []) {
  let s = createGameAfterSetup({
    seed: "cm-c001",
    corpDeck: {
      ...corpDeck,
      cards: [
        ...corpDeck.cards.map((row) =>
          row.id === 1001 ? { ...row, quantity: agendaCopies } : row,
        ),
        ...extraIce.map((id) => ({ id, quantity: 1 })),
      ],
    },
  });
  s = apply(
    s,
    offer(s, "corp", (a) => a.type === "mandatory_draw"),
  );
  s.corp.credits = 20;
  const agenda = moveCorpCardToHq(s, 1001);
  s = apply(
    s,
    offer(
      s,
      "corp",
      (a) =>
        a.type === "install_card" &&
        a.source === agenda &&
        a.payload?.serverId === "new_remote",
    ),
  );
  const ice = [
    putCorpIceOnServer(s, "hq", 98),
    putCorpIceOnServer(s, "hq", 446),
    putCorpIceOnServer(s, "rd", 99),
  ] as const;
  s.cardInstances[agenda]!.advancementCounters = 3;
  return { s, agenda, ice };
}
export function score(
  s: GameState,
  agenda: string,
  fort: Exclude<ServerId, "new_remote">,
) {
  return apply(
    s,
    offer(
      s,
      "corp",
      (a) =>
        a.type === "score_agenda" &&
        a.source === agenda &&
        a.payload?.selectedServerId === fort,
    ),
  );
}
export function pay(s: GameState, agenda: string) {
  return offer(
    s,
    "corp",
    (a) =>
      a.type === "end_turn" &&
      a.source === agenda &&
      a.payload?.paidFortIceStrength === true,
  );
}
export function endWith(s: GameState, a: ReturnType<typeof offer>) {
  s = apply(s, a);
  while (s.pendingChoice?.source === "discard_phase") {
    const c = s.pendingChoice;
    s = apply(
      s,
      offer(s, c.side, (a) => a.type === "resolve_choice"),
      {
        choiceId: c.choiceId,
        selectedOptionIds: c.options.slice(0, c.minSelections).map((o) => o.id),
      },
    );
  }
  return s;
}
