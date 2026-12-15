import { createGameAfterSetup } from "../../../packages/engine/src/index";
import { removeFromAllZones } from "../../../packages/engine/src/game/state/zone-mutation";
import { DEMO_DECKS, type GameState } from "../../../packages/shared/src/index";
import {
  apply,
  applyChoices,
  moveCorpCardToHq,
} from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import { installAdmission } from "../admission-of-guilt/fixture";
export const franchise = 1104;
export const employeeEmpowerment = 411;
export const corpDeck = {
  ...DEMO_DECKS.demo_corp_001,
  cards: [
    ...DEMO_DECKS.demo_corp_001.cards,
    { id: franchise, quantity: 2 },
    { id: employeeEmpowerment, quantity: 1 },
  ],
};
export function finishTurn(state: GameState) {
  let next = apply(state, state.activeSide, (a) => a.type === "end_turn");
  const choice = next.pendingChoice;
  if (choice?.source === "discard_phase")
    next = applyChoices(
      next,
      choice.side,
      choice.options.slice(0, choice.minSelections).map((o) => o.id),
    );
  return next;
}
export function franchisePosition(
  opts: { emptyRd?: boolean; optionalExtra?: boolean } = {},
) {
  let state = apply(
    createGameAfterSetup({
      seed: "rip-franchise",
      corpDeck,
      runnerDeck: DEMO_DECKS.demo_runner_001,
    }),
    "corp",
    (a) => a.type === "mandatory_draw",
  );
  const score = (definition: number, advancement: number) => {
    const cardId = moveCorpCardToHq(state, definition);
    state = installAdmission(state, cardId);
    state.cardInstances[cardId]!.advancementCounters = advancement;
    state = apply(
      state,
      "corp",
      (a) => a.type === "score_agenda" && a.source === cardId,
    );
    return cardId;
  };
  const id = score(franchise, 4);
  const extra = opts.optionalExtra ? score(employeeEmpowerment, 6) : undefined;
  const scored = state;
  const first = finishTurn(scored);
  if (opts.emptyRd)
    for (const rid of first.corp.rd.slice()) {
      removeFromAllZones(first, rid);
      first.corp.archives.push(rid);
      first.cardInstances[rid]!.zone = { side: "corp", zone: "archives" };
    }
  return { id, extra, scored, beforeStart: first, offered: finishTurn(first) };
}
