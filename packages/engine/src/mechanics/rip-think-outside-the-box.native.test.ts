import { describe, expect, it } from "vitest";
import {
  applyAction,
  getLegalActions,
  getPlayerView,
  hashState,
  replayEvents,
  validateGameState,
} from "../index";
import { quoteCorpRezCost } from "../game/payment/corp-rez-cost";
import { apply } from "../test-fixtures/mechanic-smoke-fixtures";
import {
  rezPosition,
  think,
  ripTech,
} from "../../../../tests/cards/think-outside-the-box/fixture";

describe("RIP-C011 Think Outside the Box", () => {
  it("applies only to the first rezzed same-name instance, on any fort, and invalidates the stale price", () => {
    const f = rezPosition();
    const quote = quoteCorpRezCost(f.approach, f.ice);
    expect(quote.finalCredits).toBe(2);
    expect(quote.modifiers.map((m) => m.sourceDefinitionId)).toContain(think);
    const offer = getLegalActions(f.approach, "corp").find(
      (a) => a.type === "rez_ice" && a.source === f.ice,
    )!;
    expect(offer.costs[0]?.credits).toBe(2);
    const actual = apply(
      f.approach,
      "corp",
      (a) => a.actionId === offer.actionId,
    );
    expect(actual.corp.credits).toBe(0);
    expect(actual.cardInstances[f.ice]?.rezzed).toBe(true);
    expect(validateGameState(actual)).toEqual({ ok: true, errors: [] });
    expect(
      replayEvents(
        f.approach,
        actual.eventLog.slice(f.approach.eventLog.length),
      ).actualFinalStateHash,
    ).toBe(hashState(actual));
    expect(quoteCorpRezCost(actual, f.duplicate!).finalCredits).toBe(3);
    const newBoard = rezPosition({ copyRezzed: true });
    expect(newBoard.approach.cardInstances[newBoard.duplicate!]?.rezzed).toBe(
      true,
    );
    expect(quoteCorpRezCost(newBoard.approach, newBoard.ice).finalCredits).toBe(
      3,
    );
    expect(
      getLegalActions(newBoard.approach, "corp").some(
        (a) => a.type === "rez_ice" && a.source === newBoard.ice,
      ),
    ).toBe(false);
    const stale = applyAction(newBoard.approach, {
      matchId: newBoard.approach.matchId,
      side: "corp",
      actionId: offer.actionId,
      clientKnownStateVersion: f.approach.stateVersion,
      idempotencyKey: "same-name-rez-stale",
    });
    expect(stale.ok).toBe(false);
    expect(
      getPlayerView(f.approach, "runner").servers.find((s) => s.id === "rd")
        ?.ice[0]?.known,
    ).toBe(false);
  });
  it("requires its agenda to be scored and never drops a paid rez below zero", () => {
    const plain = rezPosition({ unscored: true, credits: 5 });
    expect(quoteCorpRezCost(plain.approach, plain.ice).finalCredits).toBe(3);
    const zero = rezPosition({ zero: true, scoreTech: true, credits: 0 });
    const q = quoteCorpRezCost(zero.approach, zero.ice);
    expect(q.finalCredits).toBe(0);
    expect(q.modifiers.map((x) => x.sourceDefinitionId)).toEqual(
      expect.arrayContaining([think, ripTech]),
    );
    const finish = apply(
      zero.approach,
      "corp",
      (a) => a.type === "rez_ice" && a.source === zero.ice,
    );
    expect(finish.corp.credits).toBe(0);
  });
  it("stacks with RIP Technology but its global copy condition does not remove other discounts", () => {
    const first = rezPosition({ rip: true, scoreTech: true, credits: 8 });
    expect(quoteCorpRezCost(first.approach, first.ice).finalCredits).toBe(1);
    const second = rezPosition({
      rip: true,
      scoreTech: true,
      copyRezzed: true,
      credits: 8,
    });
    const changed = quoteCorpRezCost(second.approach, second.ice);
    expect(changed.finalCredits).toBe(2);
    expect(changed.modifiers.map((x) => x.sourceDefinitionId)).toContain(
      ripTech,
    );
    expect(changed.modifiers.map((x) => x.sourceDefinitionId)).not.toContain(
      think,
    );
  });
});
