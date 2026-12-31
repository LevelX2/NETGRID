import { agendaPoints as winAgendaPoints } from "../win-conditions";
import { agendaPoints as viewAgendaPoints } from "../view/card-view";
import { CARD_DEFINITIONS_BY_ID } from "../../card-definitions";
import { describe, it, expect } from "vitest";
import { createGameAfterSetup, hashState } from "../../index";
import { ORIGINALSET_DEFAULT_DECKS } from "@netgrid/shared";
import { removeEverywhere } from "../../test-fixtures/mechanic-smoke-fixtures";
import {
  spendCorpAgendaPoints,
  scoredAgendaPointValue,
} from "./corp-agenda-point-cost";

function fixture() {
  const state = createGameAfterSetup({
    seed: "point-payment-projection",
    runnerDeck: ORIGINALSET_DEFAULT_DECKS.runner,
    corpDeck: {
      ...ORIGINALSET_DEFAULT_DECKS.corp,
      cards: [
        { id: 8, quantity: 3 },
        { id: 5, quantity: 3 },
      ],
    },
  });
  const scored = [
    8,
    5,
  ].map(
    (def) =>
      Object.values(state.cardInstances).find((c) => c.definitionId === def)!,
  );
  for (const card of scored) {
    removeEverywhere(state, card.instanceId);
    card.zone = { side: "corp", zone: "scoreArea" };
    card.faceup = true;
    state.corp.scoreArea.push(card.instanceId);
  }
  return { state, theorem: scored[0]!, remap: scored[1]! };
}
describe("deterministic Corp agenda-point payment used by execution and projections", () => {
  it("spends bonus first, then the smallest scored agenda, retaining card identity", () => {
    const { state, theorem, remap } = fixture();
    state.corpBonusAgendaPoints = 1;
    const receipt = spendCorpAgendaPoints(state, 4);
    expect(receipt).toEqual({
      paidPoints: 4,
      bonusPointsSpent: 1,
      spentAgendaIds: [remap.instanceId, theorem.instanceId],
      spentAgendaDefinitionIds: [remap.definitionId, theorem.definitionId],
    });
    expect(state.corpBonusAgendaPoints).toBe(0);
    expect(scoredAgendaPointValue(state, remap.instanceId)).toBe(0);
    expect(scoredAgendaPointValue(state, theorem.instanceId)).toBe(2);
    expect(state.corp.scoreArea).toEqual([
      theorem.instanceId,
      remap.instanceId,
    ]);
  });
  it("agrees on public scored points, bonus and spent markers for both sides", () => {
    const { state, theorem, remap } = fixture();
    expect(CARD_DEFINITIONS_BY_ID[remap.definitionId]?.agendaPoints).toBe(2);
    state.corp.scoreArea = [remap.instanceId];
    state.runner.scoreArea = [theorem.instanceId];
    state.cardInstances[remap.instanceId] = {
      ...remap,
      counters: { agenda: 1 },
      agendaPointsSpent: 2,
    };
    state.cardInstances[theorem.instanceId] = {
      ...theorem,
      controller: "runner",
      zone: { side: "runner", zone: "scoreArea" },
      counters: { agenda: 2 },
      agendaPointsSpent: 1,
    };
    expect(scoredAgendaPointValue(state, remap.instanceId)).toBe(1);
    expect(winAgendaPoints(state, "corp")).toBe(1);
    expect(viewAgendaPoints(state, "corp")).toBe(1);
    state.corpBonusAgendaPoints = 1;
    state.runnerBonusAgendaPoints = 1;
    expect(winAgendaPoints(state, "corp")).toBe(2);
    expect(viewAgendaPoints(state, "corp")).toBe(2);
    expect(winAgendaPoints(state, "runner")).toBe(5);
    expect(viewAgendaPoints(state, "runner")).toBe(5);
    const before = structuredClone(state);
    expect(() => spendCorpAgendaPoints(state, 3)).toThrow("nicht genug");
    expect(state).toEqual(before);
    expect(spendCorpAgendaPoints(state, 2).paidPoints).toBe(2);
    expect(winAgendaPoints(state, "corp")).toBe(0);
    expect(viewAgendaPoints(state, "corp")).toBe(0);
    expect(winAgendaPoints(state, "runner")).toBe(5);
    expect(viewAgendaPoints(state, "runner")).toBe(5);
  });
  it("validates all scored instances even under complete bonus coverage", () => {
    const { state, theorem } = fixture();
    state.corpBonusAgendaPoints = 5;
    delete state.cardInstances[theorem.instanceId];
    const before = structuredClone(state);
    expect(() => spendCorpAgendaPoints(state, 1)).toThrow(
      "CardInstance fehlt:",
    );
    expect(state).toEqual(before);
  });
  it.each([0, -1, 0.5, NaN, Infinity, Number.MAX_SAFE_INTEGER + 1])(
    "rejects invalid amount %s without changing state or hash",
    (amount) => {
      const { state } = fixture();
      state.corpBonusAgendaPoints = 5;
      const before = structuredClone(state),
        hash = hashState(state);
      expect(() => spendCorpAgendaPoints(state, amount)).toThrow("ungültig");
      expect(state).toEqual(before);
      expect(hashState(state)).toBe(hash);
    },
  );
  it("spends only bonus when sufficient and leaves score cards untouched", () => {
    const { state } = fixture();
    state.corpBonusAgendaPoints = 3;
    const expected = structuredClone(state);
    expected.corpBonusAgendaPoints = 2;
    expect(spendCorpAgendaPoints(state, 1)).toEqual({
      paidPoints: 1,
      bonusPointsSpent: 1,
      spentAgendaIds: [],
      spentAgendaDefinitionIds: [],
    });
    expect(state).toEqual(expected);
    expect(hashState(state)).toBe(hashState(expected));
  });
  it("orders equal remaining values by instance ID, ignores zero and pays a partial last agenda on an isolated copy", () => {
    const { state, theorem, remap } = fixture();
    const zero = Object.values(state.cardInstances).find(
      (c) =>
        c.definitionId === remap.definitionId &&
        c.instanceId !== remap.instanceId,
    )!;
    removeEverywhere(state, zero.instanceId);
    state.cardInstances[zero.instanceId] = {
      ...zero,
      zone: { side: "corp", zone: "scoreArea" },
      faceup: true,
      agendaPointsSpent: 2,
    };
    state.corp.scoreArea.push(zero.instanceId);
    state.cardInstances[theorem.instanceId]!.agendaPointsSpent = 1;
    state.corpBonusAgendaPoints = 1;
    const sorted = [theorem.instanceId, remap.instanceId].sort((a, b) =>
      a.localeCompare(b),
    );
    state.corp.scoreArea = [sorted[1]!, zero.instanceId, sorted[0]!];
    const before = structuredClone(state),
      beforeHash = hashState(state);
    const projected = structuredClone(state);
    const expected = structuredClone(state);
    expected.corpBonusAgendaPoints = 0;
    expected.cardInstances[sorted[0]!]!.agendaPointsSpent =
      (expected.cardInstances[sorted[0]!]!.agendaPointsSpent ?? 0) + 2;
    expected.cardInstances[sorted[1]!]!.agendaPointsSpent =
      (expected.cardInstances[sorted[1]!]!.agendaPointsSpent ?? 0) + 1;
    const receipt = {
      paidPoints: 4,
      bonusPointsSpent: 1,
      spentAgendaIds: sorted,
      spentAgendaDefinitionIds: sorted.map(
        (id) => state.cardInstances[id]!.definitionId,
      ),
    };
    expect(spendCorpAgendaPoints(projected, 4)).toEqual(receipt);
    expect(projected).toEqual(expected);
    expect(hashState(projected)).toBe(hashState(expected));
    expect(state).toEqual(before);
    expect(hashState(state)).toBe(beforeHash);
    expect(spendCorpAgendaPoints(state, 4)).toEqual(receipt);
    expect(state).toEqual(projected);
    expect(hashState(state)).toBe(hashState(projected));
    expect(scoredAgendaPointValue(state, zero.instanceId)).toBe(0);
  });
  it("cannot fund four points with two references to one two-point agenda", () => {
    const { state, remap } = fixture();
    state.corp.scoreArea = [remap.instanceId, remap.instanceId];
    const before = structuredClone(state);
    expect(() => spendCorpAgendaPoints(state, 4)).toThrow(
      "Die Korp hat nicht genug Agenda-Punkte.",
    );
    expect(state).toEqual(before);
  });
  it("rejects an ordinary absent instance in the public score area", () => {
    const { state, remap } = fixture();
    state.corp.scoreArea = [remap.instanceId];
    delete state.cardInstances[remap.instanceId];
    expect(() => winAgendaPoints(state, "corp")).toThrow("CardInstance fehlt:");
    expect(() => viewAgendaPoints(state, "corp")).toThrow("CardInstance fehlt:");
  });
  it("rejects an unfunded payment before mutating any point source", () => {
    const { state } = fixture(),
      before = structuredClone(state);
    expect(() => spendCorpAgendaPoints(state, 6)).toThrow("nicht genug");
    expect(state).toEqual(before);
  });
});
