import { describe, expect, it } from "vitest";
import {
  applyAction,
  getLegalActions,
  getPlayerView,
  hashState,
  replayEvents,
  validateGameState,
} from "../../index";
import type { GameState } from "@netgrid/shared";
import {
  apply,
  applyChoice,
  removeEverywhere,
  putCorpRootInRemote,
  installRunnerProgramCopyForTest,
} from "../../test-fixtures/mechanic-smoke-fixtures";
import {
  CARD,
  access,
  cashOut,
  fixture,
} from "../../../../../tests/maintenance-window/recall-container/fixture";

function replay(initial: GameState, final: GameState) {
  expect(validateGameState(final)).toMatchObject({ ok: true });
  const result = replayEvents(
    initial,
    final.eventLog.slice(initial.eventLog.length),
  );
  expect(result.ok).toBe(true);
  expect(result.actualFinalStateHash).toBe(hashState(final));
}
describe("Recall Container", () => {
  it.each([false, true])(
    "pays once, lets the Runner choose even overloaded hardware, then resumes access (rez=%s)",
    (rezzed) => {
      const { state, source, hardware } = fixture({
        rezzed,
        credits: 4,
        hardware: [668, 733],
      });
      state.cardInstances[hardware[1]!]!.maintenance = true;
      const initial = structuredClone(state);
      const opened = access(state);
      expect(opened.pendingChoice?.side).toBe("corp");
      expect(opened.run?.accessedCardId).toBe(source);
      expect(opened.corp.credits).toBe(state.corp.credits);
      expect(getPlayerView(opened, "runner").pendingChoice).toBeUndefined();
      const paid = applyChoice(opened, "corp", "pay");
      expect(paid.corp.credits).toBe(2);
      expect(paid.corp.credits).toBe(opened.corp.credits - 2);
      expect(paid.run?.accessedCardId).toBe(source);
      expect(paid.runner.rig.hardware).toEqual(opened.runner.rig.hardware);
      expect(paid.pendingChoice).toMatchObject({
        side: "runner",
        minSelections: 1,
        maxSelections: 1,
      });
      expect(paid.pendingChoice!.options.map((o) => o.value).sort()).toEqual(
        [...hardware].sort(),
      );
      expect(getLegalActions(paid, "corp")).toEqual([]);
      const final = applyChoice(paid, "runner", "target_" + hardware[1]);
      expect(final.runner.heap).toContain(hardware[1]);
      expect(final.runner.rig.hardware).toEqual(paid.runner.rig.hardware.filter((id) => id !== hardware[1]));
      expect(final.cardInstances[hardware[1]!]?.zone).toEqual({ side: "runner", zone: "heap" });
      expect(final.run?.accessedCardId).toBe(source);
      expect(final.corp.credits).toBe(paid.corp.credits);
      expect(final.runner.rig.hardware).toContain(hardware[0]);
      expect(final.cardInstances[source]!.rezzed).toBe(rezzed);
      expect(final.pendingChoice).toBeUndefined();
      const again = access(
        apply(final, "runner", (a) => a.type === "decline_trash"),
      );
      const chosen = applyChoice(
        applyChoice(again, "corp", "pay"),
        "runner",
        "target_" + hardware[0],
      );
      expect(chosen.corp.credits).toBe(0);
      expect(chosen.runner.rig.hardware).toEqual([]);
      expect(chosen.cardInstances[hardware[0]!]!.counters?.bit ?? 0).toBe(0);
      expect(getPlayerView(chosen, "runner").own.memoryLimit).toBe(4);
      const trashed = apply(
        chosen,
        "runner",
        (a) => a.type === "trash_accessed_card",
      );
      expect(trashed.corp.archives).toContain(source);
      expect(trashed.runner.credits).toBe(9);
      replay(initial, trashed);
      replay(structuredClone(paid), final);
    },
  );
  it("does not charge without hardware or enough credits; a declined payment preserves hardware", () => {
    for (const options of [{ hardware: [] }, { credits: 1 }, { credits: 0 }]) {
      const { state } = fixture(options);
      const final = access(state);
      expect(final.pendingChoice).toBeUndefined();
      expect(final.corp.credits).toBe(state.corp.credits);
      expect(
        getLegalActions(final, "runner").some(
          (a) => a.type === "trash_accessed_card",
        ),
      ).toBe(true);
    }
    const { state } = fixture();
    const declined = applyChoice(access(state), "corp", "decline");
    expect(declined.corp.credits).toBe(2);
    expect(declined.runner.rig.hardware).toEqual(state.runner.rig.hardware);
    replay(state, declined);
  });
  it.each(["hq", "rd", "archives"] as const)(
    "does not trigger in %s",
    (zone) => {
      const { state, source } = fixture();
      removeEverywhere(state, source);
      if (zone === "hq")
        for (const id of state.corp.hq.splice(0)) {
          state.corp.rd.push(id);
          state.cardInstances[id]!.zone = { side: "corp", zone: "rd" };
        }
      state.corp[zone].unshift(source);
      state.cardInstances[source]!.zone = { side: "corp", zone };
      const final = access(state, zone);
      expect(final.pendingChoice).toBeUndefined();
      expect(final.corp.credits).toBe(2);
      expect(final.runner.rig.hardware).toEqual(state.runner.rig.hardware);
      replay(state, final);
    },
  );
  it("runs ordinary memory cleanup after the chosen hardware loses its passive capacity", () => {
    const { state, source, hardware } = fixture({ hardware: [668] });
    for (let i = 0; i < 5; i++) installRunnerProgramCopyForTest(state, 251);
    expect(getPlayerView(state, "runner").own.memoryLimit).toBe(5);
    const paid = applyChoice(access(state), "corp", "pay");
    const cleanup = applyChoice(paid, "runner", "target_" + hardware[0]);
    expect(cleanup.pendingChoice?.source).toContain(
      "runner.checkpoint_memory_cleanup",
    );
    expect(cleanup.corp.credits).toBe(0);
    const final = applyChoice(
      cleanup,
      "runner",
      cleanup.pendingChoice!.options[0]!.id,
    );
    expect(final.runner.memoryUsed).toBe(4);
    expect(final.runner.heap).toContain(hardware[0]);
    expect(final.run?.accessedCardId).toBe(source);
    expect(
      getLegalActions(final, "runner").some(
        (a) => a.type === "trash_accessed_card",
      ),
    ).toBe(true);
    replay(state, final);
  });
  it("rejects foreign, duplicate and stale selections without mutation", () => {
    const opened = access(fixture().state);
    const paid = applyChoice(opened, "corp", "pay");
    const action = getLegalActions(paid, "runner").find(
      (a) => a.type === "resolve_choice",
    )!;
    const before = hashState(paid);
    for (const change of [
      { side: "corp" as const },
      { clientKnownStateVersion: paid.stateVersion - 1 },
      {
        selectedChoices: {
          choiceId: paid.pendingChoice!.choiceId,
          selectedOptionIds: ["target_missing"],
        },
      },
      {
        selectedChoices: {
          choiceId: paid.pendingChoice!.choiceId,
          selectedOptionIds: paid.pendingChoice!.options.map((o) => o.id),
        },
      },
    ]) {
      expect(
        applyAction(paid, {
          matchId: paid.matchId,
          side: "runner",
          actionId: action.actionId,
          clientKnownStateVersion: paid.stateVersion,
          selectedChoices: {
            choiceId: paid.pendingChoice!.choiceId,
            selectedOptionIds: [paid.pendingChoice!.options[0]!.id],
          },
          ...change,
        }).ok,
      ).toBe(false);
      expect(hashState(paid)).toBe(before);
    }
  });
  it("requires an active rezzed main-action source; self-trash is a cost and gains exactly two", () => {
    for (const rezzed of [false, true]) {
      const { state, source } = fixture({
        runnerTurn: false,
        rezzed,
        credits: 0,
      });
      const offered = getLegalActions(state, "corp").find(
        (a) => a.type === "activated_card_ability" && a.source === source,
      );
      expect(Boolean(offered)).toBe(rezzed);
      if (rezzed) {
        const final = cashOut(state, source);
        expect(final.corp.clicks).toBe(state.corp.clicks - 1);
        expect(final.corp.credits).toBe(2);
        expect(final.corp.archives).toContain(source);
        replay(state, final);
      }
    }
  });
  it("preserves the paid self-trash continuation through Investment Firm", () => {
    const { state, source } = fixture({
      runnerTurn: false,
      rezzed: true,
      credits: 0,
    });
    const firm = putCorpRootInRemote(state, 541);
    state.cardInstances[firm]!.rezzed = true;
    state.cardInstances[firm]!.faceup = true;
    const pending = cashOut(state, source);
    expect(pending.corp.archives).toContain(source);
    expect(pending.pendingChoice).toBeDefined();
    const zero = pending.pendingChoice!.options.find((o) => o.value === 0)!;
    const final = applyChoice(pending, "corp", zero.id);
    expect(final.corp.credits).toBe(2);
    expect(final.corp.clicks).toBe(state.corp.clicks - 1);
    expect(final.pendingChoice).toBeUndefined();
    replay(state, final);
  });
});
