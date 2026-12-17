import { createGameAfterSetup } from "../../../packages/engine/src/index";
import { DEMO_DECKS, type GameState } from "../../../packages/shared/src/index";
import {
  moveCorpCardToHq,
  moveRunnerCardToGrip,
} from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import { apply, offer } from "../lobe-yank/fixture";
export { apply, offer, assertReplay } from "../lobe-yank/fixture";

export const runnerDeck = {
  ...DEMO_DECKS.demo_runner_001,
  id: "cm-r023-runner",
  cards: [
    ...DEMO_DECKS.demo_runner_001.cards,
    ...[1060, 1053, 1044, 678].map((id) => ({ id, quantity: 1 })),
  ],
};
export function pug(tags: number, rezTax: boolean) {
  let s = createGameAfterSetup({
    seed: "cm-r023",
    runnerDeck,
    corpDeck: {
      ...DEMO_DECKS.demo_corp_001,
      cards: [...DEMO_DECKS.demo_corp_001.cards, { id: 1013, quantity: 1 }],
    },
  });
  s = apply(
    s,
    offer(s, "corp", (a) => a.type === "mandatory_draw"),
  );
  s.corp.credits = 10;
  const tax = moveCorpCardToHq(s, 1013);
  s = apply(
    s,
    offer(
      s,
      "corp",
      (a) =>
        a.type === "install_card" &&
        a.source === tax &&
        a.payload?.serverId === "new_remote",
    ),
  );
  if (rezTax)
    s = apply(
      s,
      offer(s, "corp", (a) => a.type === "rez_card" && a.source === tax),
    );
  s = advance(s, "corp");
  s.runner.credits = 30;
  s.runner.tags = tags;
  const mechanic = moveRunnerCardToGrip(s, 1060);
  const hardware = moveRunnerCardToGrip(s, 1053);
  const software = moveRunnerCardToGrip(s, 1044);
  const resource = moveRunnerCardToGrip(s, 678);
  return { s, mechanic, hardware, software, resource, tax };
}
export function advance(s: GameState, side: "runner" | "corp") {
  s = apply(
    s,
    offer(s, side, (a) => a.type === "end_turn"),
  );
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
export function pugInstall(s: GameState, target: string, extra = false) {
  return offer(
    s,
    "runner",
    (a) =>
      a.type === "install_card" &&
      a.source === target &&
      !!a.payload?.runnerHardwareInstallGrant === extra,
  );
}
export function buy(s: GameState, source: string) {
  return apply(
    s,
    offer(
      s,
      "runner",
      (a) => a.type === "activated_card_ability" && a.source === source,
    ),
  );
}
