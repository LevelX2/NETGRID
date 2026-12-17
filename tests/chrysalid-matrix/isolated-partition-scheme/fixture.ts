import { createGameAfterSetup } from "../../../packages/engine/src/index";
import { DEMO_DECKS, type GameState } from "../../../packages/shared/src/index";
import {
  moveCorpCardToHq,
  toRunnerTurnFromCorpMain,
} from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import { quoteTrashCostWithResolvedContributions } from "../../../packages/engine/src/ability-engine/trash-cost-modifiers";
import { definitionFor } from "../../../packages/engine/src/game/state/card-server-lookup";
import { apply, offer, accessSource } from "../lobe-yank/fixture";
export { apply, offer, assertReplay } from "../lobe-yank/fixture";
export const deck = {
  ...DEMO_DECKS.demo_corp_001,
  id: "cm-c033-corp",
  cards: [
    ...DEMO_DECKS.demo_corp_001.cards,
    { id: 1033, quantity: 3 },
    ...[1009, 1015].map((id) => ({ id, quantity: 1 })),
  ],
};
export function partitionFixture({
  assetRezzed = true,
  upgradeRezzed = true,
} = {}) {
  let s = createGameAfterSetup({ seed: "cm-c033", corpDeck: deck });
  s = apply(
    s,
    offer(s, "corp", (a) => a.type === "mandatory_draw"),
  );
  s.corp.credits = 30;
  const asset = moveCorpCardToHq(s, 1009);
  const upgrade = moveCorpCardToHq(s, 1015);
  for (const [id, server, rez] of [
    [asset, "new_remote", assetRezzed],
    [upgrade, "hq", upgradeRezzed],
  ] as const) {
    s = apply(
      s,
      offer(
        s,
        "corp",
        (a) =>
          a.type === "install_card" &&
          a.source === id &&
          a.payload?.serverId === server,
      ),
    );
    if (rez)
      s = apply(
        s,
        offer(s, "corp", (a) => a.type === "rez_card" && a.source === id),
      );
  }
  const ops = Object.values(s.cardInstances)
    .filter((c) => c.definitionId === 1033)
    .map((c) => c.instanceId);
  for (const id of ops) {
    const index = s.corp.rd.indexOf(id);
    if (index >= 0) s.corp.rd.splice(index, 1);
    if (!s.corp.hq.includes(id)) s.corp.hq.push(id);
    s.cardInstances[id]!.zone = { side: "corp", zone: "hq" };
  }
  s.corp.clicks = 3;
  return { s, asset, upgrade, ops };
}
export function partition(s: GameState, op: string, target: string, x: number) {
  return offer(
    s,
    "corp",
    (a) =>
      a.type === "play_operation" &&
      a.source === op &&
      a.payload?.partitionTargetCardId === target &&
      a.payload?.xValue === x,
  );
}
export function quote(s: GameState, target: string) {
  const d = definitionFor(s, target);
  return quoteTrashCostWithResolvedContributions(
    s,
    target,
    d,
    d.trashCost ?? 0,
    [],
  );
}
export function runnerAccessAsset(
  s: GameState,
  target: string,
  credits: number,
) {
  s = toRunnerTurnFromCorpMain(s);
  s.runner.credits = credits;
  return accessSource({ state: s, source: target, serverId: "r1" });
}
