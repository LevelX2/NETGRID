import { createGameAfterSetup } from "../index";
import {
  apply,
  installRunnerResourceForTest,
  MECHANIC_SMOKE_DECKS,
  moveCorpCardToHq,
} from "./mechanic-smoke-fixtures";

export function territoryTrash(territory: number, ordinaryCount = 2) {
  const { runner, corp } = MECHANIC_SMOKE_DECKS.globalModifiers;
  const initial = createGameAfterSetup({
    seed: "territory-trash-" + territory,
    runnerDeck: {
      ...runner,
      cards: [
        { id: territory, quantity: 1 },
        { id: 370, quantity: 1 },
        { id: 391, quantity: 1 },
        ...runner.cards,
      ],
    },
    corpDeck: { ...corp, cards: [{ id: 498, quantity: 1 }, ...corp.cards] },
  });
  const before = apply(initial, "corp", (a) => a.type === "mandatory_draw");
  before.runner.tags = 1;
  before.corp.credits = 10;
  const protectedId = installRunnerResourceForTest(before, territory);
  const ordinary = [370, 391]
    .slice(0, ordinaryCount)
    .map((definition) => installRunnerResourceForTest(before, definition));
  const agency = moveCorpCardToHq(before, 498);
  const played = apply(
    before,
    "corp",
    (a) => a.type === "play_operation" && a.payload?.cardId === agency,
  );
  return { before, played, protectedId, ordinary };
}
