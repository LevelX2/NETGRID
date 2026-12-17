import { createGameAfterSetup } from "../../../packages/engine/src/index";
import { DEMO_DECKS } from "../../../packages/shared/src/index";
import { cardSpecDefinitionById } from "../../../packages/cards/src/engine";
import { quoteTrashCostWithResolvedContributions } from "../../../packages/engine/src/ability-engine/trash-cost-modifiers";
import {
  moveCorpCardToHq,
  toRunnerTurnFromCorpMain,
} from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import { removeFromAllZones } from "../../../packages/engine/src/game/state/zone-mutation";
import { apply, offer, accessSource } from "../lobe-yank/fixture";
export { apply, offer, assertReplay } from "../lobe-yank/fixture";

const deck = {
  ...DEMO_DECKS.demo_corp_001,
  id: "cm-c009-corp",
  cards: [
    ...DEMO_DECKS.demo_corp_001.cards,
    { id: 1009, quantity: 2 },
    ...[1004, 1015].map((id) => ({ id, quantity: 1 })),
  ],
};
export function taxFixture(
  sources: number,
  rezSources: boolean,
  motherHen = false,
) {
  let s = createGameAfterSetup({ seed: "cm-c009", corpDeck: deck });
  s = apply(
    s,
    offer(s, "corp", (a) => a.type === "mandatory_draw"),
  );
  s.corp.credits = 30;
  const ids = Object.values(s.cardInstances)
    .filter((c) => c.definitionId === 1009)
    .map((c) => c.instanceId)
    .slice(0, sources);
  for (const id of ids) {
    removeFromAllZones(s, id);
    s.corp.hq.push(id);
    s.cardInstances[id]!.zone = { side: "corp", zone: "hq" };
    s.cardInstances[id]!.rezzed = false;
    s.cardInstances[id]!.faceup = false;
    s = apply(
      s,
      offer(
        s,
        "corp",
        (a) =>
          a.type === "install_card" &&
          a.source === id &&
          a.payload?.serverId === "new_remote",
      ),
    );
    if (rezSources)
      s = apply(
        s,
        offer(s, "corp", (a) => a.type === "rez_card" && a.source === id),
      );
  }
  const asset = moveCorpCardToHq(s, 1004);
  const upgrade = moveCorpCardToHq(s, 1015);
  for (const id of [upgrade, asset]) {
    removeFromAllZones(s, id);
    s.corp.rd.unshift(id);
    s.cardInstances[id]!.zone = { side: "corp", zone: "rd" };
  }
  let hen: string | undefined;
  if (motherHen) {
    hen = moveCorpCardToHq(s, 1015);
    s = apply(
      s,
      offer(
        s,
        "corp",
        (a) =>
          a.type === "install_card" &&
          a.source === hen &&
          a.payload?.serverId === "hq",
      ),
    );
    s = apply(
      s,
      offer(s, "corp", (a) => a.type === "rez_card" && a.source === hen),
    );
  }
  s = toRunnerTurnFromCorpMain(s);
  function quote(id: string) {
    const d = cardSpecDefinitionById(s.cardInstances[id]!.definitionId)!;
    return quoteTrashCostWithResolvedContributions(
      s,
      id,
      d,
      d.trashCost ?? 0,
      [],
    );
  }
  return { s, ids, asset, upgrade, hen, quote };
}

export function approach(
  f: ReturnType<typeof taxFixture>,
  target: "own" | "deck",
  runnerCredits: number,
) {
  const source = target === "own" ? f.ids[0]! : f.asset;
  f.s.runner.credits = runnerCredits;
  return {
    s: accessSource({
      state: f.s,
      source,
      serverId: target === "own" ? "r1" : "rd",
    }),
    source,
  };
}
