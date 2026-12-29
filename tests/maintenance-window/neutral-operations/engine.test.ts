import { describe, expect, it } from "vitest";
import { cardSpec as governmentContract } from "../../../packages/cards/src/specs/proteus/onr_proteus_059_government-contract.card-spec";
import { cardSpec as backup } from "../../../packages/cards/src/specs/maintenance-window/mw_c27_supply-requisition.card-spec";
import { cardSpec as receivables } from "../../../packages/cards/src/specs/originalset-v1/onr_v1_281_accounts-receivable.card-spec";
import { addRezzedCorpRootForTest } from "../../../packages/engine/src/test-fixtures/index-test-helpers";
import {
  applyAction,
  getLegalActions,
  getPlayerView,
  hashState,
  replayEvents,
  validateGameState,
} from "../../../packages/engine/src/index";
import { apply, fixture, moveToHq, operation } from "./fixture";

it.each([627, 628])(
  "revalidates actor and StateVersion for operation %s",
  (definitionId) => {
    const state = fixture(definitionId, 1),
      action = operation(state, definitionId)!;
    const before = hashState(state);
    for (const binding of [
      { side: "runner" as const, version: state.stateVersion },
      { side: "corp" as const, version: state.stateVersion - 1 },
    ]) {
      const result = applyAction(state, {
        matchId: state.matchId,
        side: binding.side,
        actionId: action.actionId,
        clientKnownStateVersion: binding.version,
      });
      expect(result.ok).toBe(false);
      expect(hashState(state)).toBe(before);
    }
  },
);

describe("Head Office Steps In", () => {
  it.each([0, 1])(
    "plays at %s general credits and pays once without a persistent condition",
    (credits) => {
      const before = fixture(627, credits),
        action = operation(before, 627)!;
      expect(action.costs).toEqual([{ clicks: 1, credits: 0 }]);
      expect(action.payload?.gainCreditsAmount).toBe(4);
      const after = apply(before, action);
      expect(after.corp.credits).toBe(credits + 4);
      expect(after.corp.clicks).toBe(before.corp.clicks - 1);
      expect(after.corp.archives).toContain(action.source);
      expect(validateGameState(after)).toEqual({ ok: true, errors: [] });
      const replay = replayEvents(
        before,
        after.eventLog.slice(before.eventLog.length),
      );
      expect(replay.ok).toBe(true);
      if (replay.ok) expect(hashState(replay.state)).toBe(hashState(after));
      expect(hashState(apply(before, action))).toBe(hashState(after));
      expect(after.randomCounter).toBe(before.randomCounter);
    },
  );
  it.each([2, 3, 12])(
    "does not offer the operation at %s credits",
    (credits) => {
      expect(operation(fixture(627, credits), 627)).toBeUndefined();
    },
  );
  it("revalidates a formerly legal action at the current credit pool without mutating state", () => {
    const state = fixture(627, 1),
      action = operation(state, 627)!;
    state.corp.credits = 2;
    const before = hashState(state);
    const result = applyAction(state, {
      matchId: state.matchId,
      side: "corp",
      actionId: action.actionId,
      clientKnownStateVersion: state.stateVersion,
    });
    expect(result.ok).toBe(false);
    expect(hashState(state)).toBe(before);
  });
  it("excludes a purpose reserve from the general-credit threshold and preserves it", () => {
    const state = fixture(627, 6),
      source = state.corp.hq[0]!;
    state.corpTemporaryInstallRezCredits = {
      sourceCardInstanceId: source,
      sourceDefinitionId: 627,
      remaining: 5,
      usableFor: "corp_install_or_rez",
      returnUnusedAtTurnEnd: true,
    };
    const after = apply(state, operation(state, 627)!);
    expect(after.corp.credits).toBe(10);
    expect(after.corpTemporaryInstallRezCredits?.remaining).toBe(5);
    expect(operation(after, 627)).toBeUndefined();
    state.corp.credits = 7;
    expect(operation(state, 627)).toBeUndefined();
  });
  it("cannot chain two copies after payout or play in the opposing turn", () => {
    const state = fixture(627, 0);
    moveToHq(state, 627);
    const after = apply(state, operation(state, 627)!);
    expect(operation(after, 627)).toBeUndefined();
    after.activeSide = "runner";
    after.timingPoint = "runner_action.main";
    expect(operation(after, 627)).toBeUndefined();
  });
});

describe("Send Backup", () => {
  const [base, bonus] = backup.engine.abilities[0]!.effects;
  const totalDraw = base!.amount + bonus!.amount;
  function withOverload() {
    const state = fixture(628, 0);
    const source = addRezzedCorpRootForTest(state, 675, "r2", "overloaded");
    state.cardInstances[source]!.maintenance = true;
    return state;
  }
  it("draws the base and additional private cards for one click with an installed overloaded card", () => {
    const before = withOverload(),
      action = operation(before, 628)!;
    const top = before.corp.rd.slice(0, totalDraw);
    expect(action.costs).toEqual([{ clicks: 1, credits: 0 }]);
    expect(action.payload?.drawCardsAmount).toBe(totalDraw);
    const after = apply(before, action);
    expect(after.corp.credits).toBe(0);
    expect(after.corp.clicks).toBe(before.corp.clicks - 1);
    expect([...after.corp.hq].sort()).toEqual(
      [...before.corp.hq.filter((id) => id !== action.source), ...top].sort(),
    );
    expect(after.corp.rd).toHaveLength(before.corp.rd.length - totalDraw);
    expect(validateGameState(after)).toEqual({ ok: true, errors: [] });
    const runner = getPlayerView(after, "runner");
    expect(runner.opponent).not.toHaveProperty("gripOrHq");
    expect(JSON.stringify(runner)).not.toContain("drawnCardIds");
    const event = after.eventLog.at(-1)!;
    for (const id of top)
      expect(JSON.stringify(event.publicPayload)).not.toContain('"' + id + '"');
    expect(event.stateHashAfter).toBe(hashState(after));
    const replay = replayEvents(
      before,
      after.eventLog.slice(before.eventLog.length),
    );
    expect(replay.ok).toBe(true);
    if (replay.ok) expect(hashState(replay.state)).toBe(hashState(after));
    expect(after.randomCounter).toBe(before.randomCounter);
  });
  it("does not use a restricted install/rez reserve to pay the operation", () => {
    const price = receivables.engine.characteristics.playCost.credits;
    const reserve = governmentContract.engine.abilities[0]!.effects[0]!.amount;
    expect(operation(fixture(493, price), 493)).toBeDefined();
    const before = fixture(493, price - reserve);
    moveToHq(before, 628);
    const contract = addRezzedCorpRootForTest(before, 117, "r1", "contract");
    before.cardInstances[contract]!.advancementCounters = 1;
    const grant = getLegalActions(before, "corp").find(
      (a) => a.source === contract && a.type === "activated_card_ability",
    )!;
    const state = apply(before, grant);
    expect(state.corp.credits).toBe(price);
    expect(state.corpTemporaryInstallRezCredits?.remaining).toBe(reserve);
    expect(operation(state, 493)).toBeUndefined();
    const free = apply(state, operation(state, 628)!);
    expect(free.corp.credits).toBe(state.corp.credits);
    expect(free.corpTemporaryInstallRezCredits?.remaining).toBe(reserve);
    expect(free.corp.rd).toHaveLength(state.corp.rd.length - base!.amount);
    expect(
      replayEvents(before, free.eventLog.slice(before.eventLog.length)),
    ).toMatchObject({
      ok: true,
      actualFinalStateHash: hashState(free),
    });
  });
  it("preserves the normal deckout rule one card short of the combined draw", () => {
    const state = withOverload();
    const removed = state.corp.rd.splice(totalDraw - 1);
    for (const id of removed) {
      state.cardInstances[id]!.zone = { side: "corp", zone: "archives" };
      state.corp.archives.push(id);
    }
    const after = apply(state, operation(state, 628)!);
    expect(after.winner).toBe("runner");
    expect(after.corp.credits).toBe(0);
  });
  it("keeps ordinary HQ overflow and cleanup actions", () => {
    const state = withOverload();
    for (let i = 0; i < 7 - totalDraw; i++)
      moveToHq(state, state.cardInstances[state.corp.rd[0]!]!.definitionId);
    const drawn = apply(state, operation(state, 628)!);
    expect(drawn.corp.hq).toHaveLength(7);
    const end = getLegalActions(drawn, "corp").find(
      (action) => action.type === "end_turn",
    )!;
    const cleanup = apply(drawn, end);
    expect(cleanup.timingPoint).toBe("corp_discard.select_cards");
    expect(cleanup.pendingChoice).toMatchObject({
      minSelections: 2,
      maxSelections: 2,
    });
    expect(
      getLegalActions(cleanup, "corp").some(
        (action) => action.type === "resolve_choice",
      ),
    ).toBe(true);
  });
  it("uses the installed generic extra-draw/filter modifier and its private continuation", () => {
    const state = withOverload();
    addRezzedCorpRootForTest(state, 29, "r1", "filter");
    const action = operation(state, 628)!;
    expect(action.payload).toMatchObject({
      drawCardsAmount: totalDraw,
      corpZoneTransitionProjectionGrossDrawCount: totalDraw + 2,
      corpZoneTransitionProjectionPostDrawDispositionCount: 2,
    });
    let current = apply(state, action);
    // Each draw has its own private filter, including the conditional draw.
    let kept = 0;
    for (const { amount } of backup.engine.abilities[0]!.effects) {
      expect(current.corp.rd).toHaveLength(
        state.corp.rd.length - kept - amount - 1,
      );
      expect(current.pendingCorpDraw).toMatchObject({
        baseDrawCount: amount,
        replacementDrawCount: 1,
      });
      expect(current.pendingChoice?.options).toHaveLength(amount + 1);
      expect(current.corp.hq).toHaveLength(kept);
      expect(getPlayerView(current, "runner").pendingChoice).toBeUndefined();
      const choice = getLegalActions(current, "corp").find(
        (a) => a.type === "resolve_choice",
      )!;
      current = apply(current, choice, {
        choiceId: current.pendingChoice!.choiceId,
        selectedOptionIds: [current.pendingChoice!.options[0]!.id],
      });
      kept += amount;
    }
    expect(current.pendingCorpDraw).toBeUndefined();
    expect(current.pendingChoice).toBeUndefined();
    expect(current.corp.hq).toHaveLength(totalDraw);
    expect(current.corp.rd).toHaveLength(state.corp.rd.length - totalDraw);
    expect(
      replayEvents(state, current.eventLog.slice(state.eventLog.length)),
    ).toMatchObject({
      ok: true,
      actualFinalStateHash: hashState(current),
    });
  });
});
