import "./adapter";
import { describe, expect, it } from "vitest";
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

describe("Bridge Funding native Engine prototype", () => {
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

describe("Supply Requisition native Engine prototype", () => {
  it("pays the actual operation cost and draws four private cards without extra clicks", () => {
    const before = fixture(628, 1),
      action = operation(before, 628)!;
    const top = before.corp.rd.slice(0, 4);
    expect(action.costs).toEqual([{ clicks: 1, credits: 1 }]);
    expect(action.payload?.drawCardsAmount).toBe(4);
    const after = apply(before, action);
    expect(after.corp.credits).toBe(0);
    expect(after.corp.clicks).toBe(before.corp.clicks - 1);
    expect(after.corp.hq).toEqual(top);
    expect(after.corp.rd).toHaveLength(before.corp.rd.length - 4);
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
    const state = fixture(628, 3),
      source = state.corp.hq[0]!;
    state.corpTemporaryInstallRezCredits = {
      sourceCardInstanceId: source,
      sourceDefinitionId: 628,
      remaining: 3,
      usableFor: "corp_install_or_rez",
      returnUnusedAtTurnEnd: true,
    };
    expect(operation(state, 628)).toBeUndefined();
    expect(operation(fixture(628, 0), 628)).toBeUndefined();
  });
  it("preserves the normal deckout rule when fewer than four cards remain", () => {
    const state = fixture(628, 2);
    const removed = state.corp.rd.splice(3);
    for (const id of removed) {
      state.cardInstances[id]!.zone = { side: "corp", zone: "archives" };
      state.corp.archives.push(id);
    }
    const after = apply(state, operation(state, 628)!);
    expect(after.winner).toBe("runner");
    expect(after.corp.credits).toBe(1);
  });
  it("keeps ordinary HQ overflow and cleanup actions", () => {
    const state = fixture(628, 2);
    for (let i = 0; i < 3; i++)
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
    const state = fixture(628, 3),
      modifier = moveToHq(state, 29);
    state.corp.hq = state.corp.hq.filter((id) => id !== modifier);
    state.corp.servers.push({
      id: "r1",
      kind: "remote",
      label: "Remote 1",
      ice: [],
      root: [modifier],
    });
    Object.assign(state.cardInstances[modifier]!, {
      zone: { side: "corp", zone: "serverRoot", serverId: "r1" },
      rezzed: true,
      faceup: true,
    });
    const after = apply(state, operation(state, 628)!);
    expect(after.corp.rd).toHaveLength(state.corp.rd.length - 5);
    expect(after.pendingCorpDraw).toMatchObject({
      baseDrawCount: 4,
      replacementDrawCount: 1,
    });
    expect(after.pendingChoice?.options).toHaveLength(5);
    expect(after.corp.hq).toHaveLength(0);
    expect(getPlayerView(after, "runner").pendingChoice).toBeUndefined();
    const choiceAction = getLegalActions(after, "corp").find(
      (action) => action.type === "resolve_choice",
    )!;
    const complete = apply(after, choiceAction, {
      choiceId: after.pendingChoice!.choiceId,
      selectedOptionIds: [after.pendingChoice!.options[0]!.id],
    });
    expect(complete.pendingCorpDraw).toBeUndefined();
    expect(complete.corp.hq).toHaveLength(4);
    expect(complete.corp.rd).toHaveLength(state.corp.rd.length - 4);
  });
});
