import { describe, expect, it } from "vitest";
import {
  applyAction,
  getPlayerView,
  hashState,
} from "../../../packages/engine/src/index";
import { putCorpRootInRemote } from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import { liquidityCorpMain } from "../liquidity-release/fixture";
import {
  apply,
  assertReplay,
  chooseCards,
  corpFixture,
  offer,
  toRunner,
} from "./fixture";
import { emptyRdToFaceupArchives, exactHq } from "./ai-fixture";

function opened(empty = false) {
  const f = corpFixture([674]);
  let state = toRunner(f.state);
  if (empty) {
    exactHq(state, []);
    emptyRdToFaceupArchives(state);
  }
  state = apply(
    state,
    offer(
      state,
      "runner",
      (a) => a.type === "start_run" && a.payload?.serverId === "hq",
    ),
  );
  return { state, source: f.installed[674]![0]! };
}

describe("Records Vault up to two HQ cards", () => {
  it.each(["pass", 0, 1, 2] as const)(
    "keeps %s distinct and resumes first access deterministically",
    (count) => {
      const { state, source } = opened();
      const before = structuredClone(state),
        hq = state.corp.hq.slice(),
        rd = state.corp.rd.slice();
      const targets =
        typeof count === "number" ? hq.slice(0, count).reverse() : [];
      const ids = count === 0 ? ["overload_zero"] : targets;
      const after = chooseCards(state, ids);
      expect(after.cardInstances[source]!.maintenance === true).toBe(
        count !== "pass",
      );
      expect(after.corp.hq).toHaveLength(hq.length);
      expect(after.corp.rd).toHaveLength(rd.length);
      expect(after.run?.breach).toBeDefined();
      if (typeof count === "number" && count > 0) {
        expect(after.corp.rd.slice(-count)).toEqual(targets);
        for (const id of targets) expect(after.corp.hq).not.toContain(id);
      } else {
        expect(after.corp.hq).toEqual(hq);
        expect(after.corp.rd).toEqual(rd);
      }
      const payload = after.eventLog.at(-1)!.publicPayload;
      expect(payload).toMatchObject({
        corpHqBottomUsed: count !== "pass",
        movedCount: count === "pass" ? 0 : count,
      });
      const runner = getPlayerView(after, "runner");
      expect(runner.pendingChoice).toBeUndefined();
      for (const id of hq)
        expect(JSON.stringify(runner.publicEvents)).not.toContain(id);
      assertReplay(before, after);
    },
  );

  it("can overload with empty HQ and empty R&D without trying to draw", () => {
    const { state, source } = opened(true);
    const before = structuredClone(state);
    const view = getPlayerView(state, "corp");
    expect(view.pendingChoice!.options).toHaveLength(1);
    expect(view.pendingChoice!.options[0]!.metadata?.optionKind).toBe(
      "overload_without_targets",
    );
    const after = chooseCards(state, ["overload_zero"]);
    expect(after.cardInstances[source]!.maintenance).toBe(true);
    expect(after.corp.hq).toEqual([]);
    expect(after.corp.rd).toEqual([]);
    expect(after.winner).toBeNull();
    expect(after.pendingCorpDraw).toBeUndefined();
    assertReplay(before, after);
  });

  it("rejects mixing zero use with a real card without changing state", () => {
    const { state } = opened();
    const hash = hashState(state);
    const action = offer(state, "corp", (a) => a.type === "resolve_choice");
    const result = applyAction(state, {
      matchId: state.matchId,
      side: "corp",
      actionId: action.actionId,
      clientKnownStateVersion: state.stateVersion,
      selectedChoices: {
        choiceId: state.pendingChoice!.choiceId,
        selectedOptionIds: ["overload_zero", state.corp.hq[0]!],
      },
    });
    expect(result.ok).toBe(false);
    expect(hashState(state)).toBe(hash);
  });

  it.each([false, true])(
    "pays the ordinary overload reward only when used: %s",
    (used) => {
      const f = liquidityCorpMain();
      const source = putCorpRootInRemote(f.state, 674);
      Object.assign(f.state.cardInstances[source]!, {
        rezzed: true,
        faceup: true,
      });
      let state = toRunner(f.state);
      state = apply(
        state,
        offer(
          state,
          "runner",
          (a) => a.type === "start_run" && a.payload?.serverId === "hq",
        ),
      );
      const before = structuredClone(state),
        credits = state.corp.credits;
      const after = chooseCards(state, used ? ["overload_zero"] : []);
      expect(after.corp.credits).toBe(credits + (used ? 2 : 0));
      expect(after.cardInstances[source]!.maintenance === true).toBe(used);
      assertReplay(before, after);
    },
  );
});
