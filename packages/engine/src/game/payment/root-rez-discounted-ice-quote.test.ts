import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import type { GameState } from "@netgrid/shared";
import { applyAction, getLegalActions, hashGameState, validateGameState } from "../../index";
import { quoteCorpRootRezDiscountedIce } from "./root-rez-discounted-ice-quote";

function current() {
  const { state } = JSON.parse(
    readFileSync(
      new URL(
        "../../../../../data/scenarios/ai-decision-checkpoints/meta557-root-discount.model.json",
        import.meta.url,
      ),
      "utf8",
    ),
  ) as { state: GameState };
  expect(validateGameState(state)).toEqual({ ok: true, errors: [] });
  const before = hashGameState(state);
  const root = getLegalActions(state, "corp").find(
    (a) => a.type === "rez_card",
  );
  assert.ok(root);
  expect(quoteCorpRootRezDiscountedIce(state, root)).toMatchObject({
    ordinaryCredits: 7,
    discountedCredits: 3,
    sourceCardInstanceId: root.source,
    targetIceInstanceId: state.run?.approachedIceId,
  });
  expect(hashGameState(state)).toBe(before);
  return { state, root };
}

describe("current pure root-rez discounted ICE quote boundaries", () => {
  it("pays only the exact discounted ICE cost through both native actions", () => {
    const { state, root } = current();
    const target = state.run!.approachedIceId!;
    const quote = quoteCorpRootRezDiscountedIce(state, root)!;
    const sourceApplied = applyAction(state, {
      matchId: state.matchId, side: "corp", actionId: root.actionId,
      clientKnownStateVersion: state.stateVersion,
    });
    assert.ok(sourceApplied.ok);
    const prepared = sourceApplied.state;
    expect(prepared.cardInstances[root.source!]!.rezzed).toBe(true);
    expect(prepared.corp.credits).toBe(5);
    const rez = getLegalActions(prepared, "corp").find(
      (action) => action.type === "rez_ice" && action.source === target &&
        action.payload?.discountedRezSourceCardId === root.source,
    );
    assert.ok(rez);
    expect(rez.costs.reduce((sum, cost) => sum + (cost.credits ?? 0), 0)).toBe(3);
    const paid = applyAction(prepared, {
      matchId: prepared.matchId, side: "corp", actionId: rez.actionId,
      clientKnownStateVersion: prepared.stateVersion,
    });
    assert.ok(paid.ok);
    expect(paid.state.cardInstances[target]!.rezzed).toBe(true);
    expect(paid.state.corp.credits).toBe(2);
    expect(paid.state.runner.credits).toBe(state.runner.credits);
    expect(quote.discountedCredits).toBe(3);
  });
  it.each([
    "paid_source",
    "source_used",
    "source_rezzed",
    "ice_rezzed",
    "other_fort",
    "no_run",
    "unfunded",
    "bypass",
    "variable",
    "stale",
  ])("does not certify unsupported preparation: %s", (kind) => {
    const { state, root } = current();
    const source = state.cardInstances[root.source!]!;
    const ice = state.cardInstances[state.run!.approachedIceId!]!;
    if (kind === "paid_source") root.costs = [{ credits: 1 }];
    if (kind === "source_used")
      state.run!.discountedRezUsedSourceIdsThisRun = [source.instanceId];
    if (kind === "source_rezzed") source.rezzed = true;
    if (kind === "ice_rezzed") ice.rezzed = true;
    if (kind === "other_fort") state.run!.attackedServerId = "hq";
    if (kind === "no_run") delete state.run;
    if (kind === "unfunded") state.corp.credits = 2;
    if (kind === "bypass") state.run!.bypassFirstIceRemaining = true;
    if (kind === "variable") ice.definitionId = 81;
    if (kind === "stale") root.expiresAtStateVersion--;
    const before = hashGameState(state);
    expect(quoteCorpRootRezDiscountedIce(state, root)).toBeUndefined();
    expect(hashGameState(state)).toBe(before);
  });
});
