import { applyChoices } from "../../test-fixtures/mechanic-smoke-fixtures";
import { expect, it } from "vitest";
import {
  applyAction,
  getLegalActions,
  getPlayerView,
  hashState,
  replayEvents,
} from "../../index";
import { apply } from "../../test-fixtures/mechanic-smoke-fixtures";
import {
  sellOffFixture,
  technologySellOff,
} from "../../../../../tests/cards/technology-sell-off/fixture";

it.each([0, 1, 2, 3, 4, 5])(
  "trashes and pays for exactly %s selected hidden cards",
  (amount) => {
    const f = sellOffFixture(6);
    const offers = getLegalActions(f.state, "corp").filter(
      (a) => a.source === f.sellOff && a.type === "play_operation",
    );
    expect(offers.map((a) => a.payload?.operationRdTrashAmount)).toEqual([
      0, 1, 2, 3, 4, 5,
    ]);
    expect(new Set(offers.map((a) => a.actionId)).size).toBe(6);
    const result = apply(
      f.state,
      "corp",
      (a) => a.actionId === offers[amount]!.actionId,
    );
    expect(result.corp.credits).toBe(2 * amount);
    expect(result.corp.rd).toEqual(f.before.slice(amount));
    expect(result.corp.archives).toContain(f.sellOff);
    for (const id of f.before.slice(0, amount)) {
      expect(result.corp.archives).toContain(id);
      expect(result.cardInstances[id]).toMatchObject({
        faceup: false,
        rezzed: false,
        zone: { zone: "archives" },
      });
      for (const side of ["corp", "runner"] as const) {
        expect(JSON.stringify(getPlayerView(result, side).publicEvents.at(-1))).not.toContain(id);
      }
    }
    expect(
      getPlayerView(result, "runner").publicEvents.at(-1)?.publicPayload,
    ).toMatchObject({
      sourceDefinitionId: technologySellOff,
      trashedCardsCount: amount,
      operationRdTrashCredits: amount * 2,
    });
    expect(
      replayEvents(f.state, result.eventLog.slice(f.state.eventLog.length))
        .actualFinalStateHash,
    ).toBe(hashState(result));
  },
);

it("caps a short deck, keeps zero legal on an empty deck, and rejects stale or unaffordable offers", () => {
  const f = sellOffFixture(2);
  const offers = (s: typeof f.state) =>
    getLegalActions(s, "corp").filter(
      (a) => a.source === f.sellOff && a.type === "play_operation",
    );
  const prior = offers(f.state);
  expect(prior.map((a) => a.payload?.operationRdTrashAmount)).toEqual([
    0, 1, 2,
  ]);
  const changed = apply(f.state, "corp", (a) => a.type === "draw_card");
  const stale = applyAction(changed, {
    matchId: changed.matchId,
    actionId: prior[2]!.actionId,
    side: "corp",
    clientKnownStateVersion: f.state.stateVersion,
    idempotencyKey: "sell-off-stale",
  });
  expect(stale.ok).toBe(false);
  const empty = sellOffFixture(0);
  expect(
    offers(empty.state).map((a) => a.payload?.operationRdTrashAmount),
  ).toEqual([0]);
  expect(
    apply(
      empty.state,
      "corp",
      (a) => a.actionId === offers(empty.state)[0]!.actionId,
    ).winner,
  ).toBeNull();
  expect(offers(sellOffFixture(2, 0).state)).toHaveLength(0);
});

it("respects Statistical Analysis order and only trashes the deliberate top card before the next real draw", () => {
  const f = sellOffFixture(8, 2);
  const drawn = apply(
    f.state,
    "corp",
    (a) => a.type === "play_operation" && a.source === f.analysis,
  );
  const ordered = applyChoices(drawn, "corp", [
    `card_${f.one}`,
    `card_${f.two}`,
  ]);
  const sold = apply(
    ordered,
    "corp",
    (a) => a.source === f.sellOff && a.payload?.operationRdTrashAmount === 1,
  );
  expect(sold.corp.archives.at(-1)).toBe(f.one);
  expect(sold.corp.rd[0]).toBe(f.two);
  expect(
    apply(sold, "corp", (a) => a.type === "draw_card").corp.hq.at(-1),
  ).toBe(f.two);
});
