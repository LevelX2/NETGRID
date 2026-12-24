import { describe, expect, it } from "vitest";
import { DEMO_DECKS, type GameState } from "@netgrid/shared";
import {
  createGameAfterSetup,
  getLegalActions,
  getPlayerView,
  hashState,
  replayEvents,
  validateGameState,
} from "../index";
import {
  quoteCorpRezCost,
  quoteCorpRootRezCost,
} from "../game/payment/corp-rez-cost";
import {
  apply,
  moveCorpCardToHq,
  moveRunnerCardCopyToGrip,
  toRunnerTurnFromCorpMain,
} from "../test-fixtures/mechanic-smoke-fixtures";

function setup() {
  const initial = createGameAfterSetup({
    seed: "repeat-intrusion-third-wave",
    corpDeck: {
      ...DEMO_DECKS.demo_corp_001,
      cards: [
        ...DEMO_DECKS.demo_corp_001.cards,
        { id: 1167, quantity: 1 },
        { id: 1173, quantity: 1 },
        { id: 572, quantity: 1 },
        { id: 29, quantity: 1 },
        { id: 449, quantity: 1 },
      ],
    },
    runnerDeck: {
      ...DEMO_DECKS.demo_runner_001,
      cards: [
        ...DEMO_DECKS.demo_runner_001.cards,
        { id: 1211, quantity: 1 },
        { id: 1258, quantity: 2 },
      ],
    },
  });
  const state = apply(initial, "corp", (a) => a.type === "mandatory_draw");
  state.corp.credits = 20;
  return state;
}

function install(state: GameState, definition: number, serverId: string) {
  const id = moveCorpCardToHq(state, definition);
  const next = apply(
    state,
    "corp",
    (a) =>
      a.type === "install_card" &&
      a.source === id &&
      a.payload?.serverId === serverId,
  );
  return { id, next };
}

function assertReplay(before: GameState, after: GameState) {
  expect(validateGameState(after)).toEqual({ ok: true, errors: [] });
  const replay = replayEvents(
    before,
    after.eventLog.slice(before.eventLog.length),
  );
  expect(replay.ok).toBe(true);
  expect(replay.actualFinalStateHash).toBe(hashState(after));
}

describe("Repeat Intrusion Patterns third wave", () => {
  it("uses the normal Corp draw transaction to take the bottom card privately", () => {
    const { id, next } = install(setup(), 1167, "new_remote");
    expect(
      getLegalActions(next, "corp").some(
        (a) => a.source === id && a.abilityRef,
      ),
    ).toBe(false);
    const rezzed = apply(
      next,
      "corp",
      (a) => a.source === id && a.type === "rez_card",
    );
    const bottom = rezzed.corp.rd.at(-1)!;
    const top = rezzed.corp.rd[0]!;
    expect(top).not.toBe(bottom);
    const result = apply(
      rezzed,
      "corp",
      (a) => a.source === id && a.abilityRef !== undefined,
    );
    expect(result.corp.hq).toContain(bottom);
    expect(result.corp.rd).toEqual(rezzed.corp.rd.slice(0, -1));
    expect(getPlayerView(result, "corp").own.gripOrHq.find((card) => card.instanceId === bottom)?.definitionId).toBe(rezzed.cardInstances[bottom]!.definitionId);
    expect(result.corp.rd[0]).toBe(top);
    expect(result.corp.clicks).toBe(rezzed.corp.clicks - 1);
    expect(
      JSON.stringify(getPlayerView(result, "runner").publicEvents),
    ).not.toContain(bottom);
    expect(
      JSON.stringify(getPlayerView(result, "runner").publicEvents),
    ).toContain('"kind":"draw_cards"');
    assertReplay(rezzed, result);
  });

  it("applies the distinct top-of-R&D replacement draw without disclosing either card", () => {
    const { id, next } = install(setup(), 1167, "new_remote");
    const rezzed = apply(
      next,
      "corp",
      (a) => a.source === id && a.type === "rez_card",
    );
    const { id: replacement, next: both } = install(rezzed, 29, "new_remote");
    const active = apply(
      both,
      "corp",
      (a) => a.source === replacement && a.type === "rez_card",
    );
    const top = active.corp.rd[0]!;
    const bottom = active.corp.rd.at(-1)!;
    const after = apply(
      active,
      "corp",
      (a) => a.source === id && a.type === "activated_card_ability",
    );
    expect(after.pendingCorpDraw).toMatchObject({
      baseDrawCount: 1,
      replacementDrawCount: 1,
      drawnCardIds: [bottom, top],
    });
    for (const id of [top, bottom])
      expect(
        JSON.stringify(getPlayerView(after, "runner").publicEvents),
      ).not.toContain(id);
    assertReplay(active, after);
  });

  it("discounts ICE and nodes only on the same fort, with a zero floor and native payment", () => {
    const { id: node, next: n } = install(setup(), 1167, "new_remote");
    const fort = n.corp.servers.find((s) => s.root.includes(node))!.id;
    const { id: grid, next: g } = install(n, 1173, fort);
    expect(g.cardInstances[grid]?.rezzed).toBe(true);
    const { id: ice, next: i } = install(g, 449, fort);
    expect(quoteCorpRezCost(i, ice).finalCredits).toBe(0);
    expect(quoteCorpRootRezCost(i, node).finalCredits).toBe(2);

    const otherFort = structuredClone(i);
    const sourceFort = otherFort.corp.servers.find((s) => s.id === fort)!;
    const hq = otherFort.corp.servers.find((s) => s.id === "hq")!;
    sourceFort.root = sourceFort.root.filter((card) => card !== grid);
    hq.root.push(grid);
    otherFort.cardInstances[grid]!.zone = {
      side: "corp",
      zone: "serverRoot",
      serverId: "hq",
    };
    expect(quoteCorpRootRezCost(otherFort, node).finalCredits).toBe(3);
    expect(quoteCorpRezCost(otherFort, ice).finalCredits).toBe(1);

    const out = apply(
      i,
      "corp",
      (a) => a.source === node && a.type === "rez_card",
    );
    expect(out.corp.credits).toBe(i.corp.credits - 2);
    assertReplay(i, out);
  });

  it("discounts the mandatory rez of a replacement region before trashing the older region", () => {
    const { id: old, next } = install(setup(), 1173, "hq");
    next.corp.credits = 1;
    const newId = moveCorpCardToHq(next, 572);
    const offered = getLegalActions(next, "corp").find(
      (a) =>
        a.type === "install_card" &&
        a.source === newId &&
        a.payload?.serverId === "hq",
    )!;
    const baseCost = 2;
    expect(offered.costs[0]?.credits).toBe(baseCost - 1);
    expect(
      getLegalActions(next, "corp").some(
        (a) =>
          a.type === "install_card" &&
          a.source === newId &&
          a.payload?.serverId === "rd",
      ),
    ).toBe(false);
    const after = apply(next, "corp", (a) => a.actionId === offered.actionId);
    expect(after.corp.credits).toBe(0);
    expect(after.corp.archives).toContain(old);
    expect(after.cardInstances[newId]?.rezzed).toBe(true);
    assertReplay(next, after);
  });

  it.each([0, 1, 2])(
    "quotes and pays for exactly %i installed Cyberpunk resources",
    (count) => {
      let state = toRunnerTurnFromCorpMain(setup());
      state.runner.credits = 15;
      for (let i = 0; i < count; i++) {
        const copy = moveRunnerCardCopyToGrip(state, 1258);
        state = apply(
          state,
          "runner",
          (a) => a.type === "install_card" && a.source === copy,
        );
      }
      const source = moveRunnerCardCopyToGrip(state, 1211);
      const offered = getLegalActions(state, "runner").find(
        (a) => a.type === "play_event" && a.source === source,
      )!;
      expect(offered.runnerDrawTaxQuote).toMatchObject({
        complete: true,
        projectedCreditsGained: count,
      });
      const after = apply(
        state,
        "runner",
        (a) => a.actionId === offered.actionId,
      );
      expect(after.runner.credits).toBe(state.runner.credits + count);
      expect(after.runner.heap).toContain(source);
      assertReplay(state, after);
    },
  );
});
