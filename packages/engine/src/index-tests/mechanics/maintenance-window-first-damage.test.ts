import { describe, expect, it } from "vitest";
import {
  applyAction,
  getLegalActions,
  getPlayerView,
  hashState,
  replayEvents,
  validateGameState,
} from "../../index";
import {
  apply,
  applyChoice,
  moveCorpCardCopyToHq,
  moveRunnerCardCopyToGrip,
  putCorpRootInRemote,
} from "../../test-fixtures/mechanic-smoke-fixtures";
import {
  PHARMACY,
  firstDamageRewardFixture,
  setGripCount,
  startDamageEncounter,
  sufferEncounterDamage,
  finishTurn,
} from "../../test-fixtures/first-damage-reward-fixture";
import { doDamage } from "../../game/damage/damage-core";
import { passRootRezWindowBeforeAccessIfOpen } from "../../test-fixtures/index-test-helpers";

const source = "damage.first_suffered_draw";
function replay(
  initial: ReturnType<typeof firstDamageRewardFixture>["state"],
  final: typeof initial,
) {
  const result = replayEvents(
    initial,
    final.eventLog.slice(initial.eventLog.length),
  );
  expect(result.ok).toBe(true);
  expect(result.actualFinalStateHash).toBe(hashState(final));
  expect(validateGameState(final)).toMatchObject({ ok: true });
}

describe("All-Night Pharmacy", () => {
  it("uses the paid generic draw repeatedly, once per paid activation, and revalidates costs, actor and version", () => {
    const f = firstDamageRewardFixture();
    setGripCount(f.state, 0);
    const initial = structuredClone(f.state);
    const action = getLegalActions(f.state, "runner").find(
      (a) => a.source === f.sources[0] && a.type === "activated_card_ability",
    )!;
    expect(action).toBeDefined();
    for (const change of [
      "credits",
      "clicks",
      "uninstalled",
      "side",
      "version",
    ] as const) {
      const state = structuredClone(f.state);
      if (change === "credits") state.runner.credits = 0;
      if (change === "clicks") state.runner.clicks = 0;
      if (change === "uninstalled") {
        const sourceId = f.sources[0]!;
        state.runner.rig.resources = state.runner.rig.resources.filter(
          (id) => id !== sourceId,
        );
        state.runner.heap.push(sourceId);
        state.cardInstances[sourceId]!.zone = { side: "runner", zone: "heap" };
      }
      const before = hashState(state);
      const result = applyAction(state, {
        matchId: state.matchId,
        side: change === "side" ? "corp" : "runner",
        actionId: action.actionId,
        clientKnownStateVersion:
          state.stateVersion - (change === "version" ? 1 : 0),
      });
      expect(result.ok).toBe(false);
      expect(hashState(state)).toBe(before);
    }
    let state = f.state;
    for (let i = 0; i < 2; i++) {
      const before = state;
      state = apply(
        state,
        "runner",
        (a) => a.source === f.sources[0] && a.type === "activated_card_ability",
      );
      const drawn = before.runner.stack.filter(
        (id) => !state.runner.stack.includes(id),
      );
      expect(drawn).toHaveLength(3);
      expect(state.runner.grip).toEqual([...before.runner.grip, ...drawn]);
      expect(state.runner.credits).toBe(before.runner.credits - 1);
      expect(state.runner.clicks).toBe(before.runner.clicks - 1);
    }
    expect(state.runner.grip).toHaveLength(6);
    expect(state.runner.credits).toBe(initial.runner.credits - 2);
    expect(state.runner.clicks).toBe(initial.runner.clicks - 2);
    replay(initial, state);
  });

  it.each(["draw", "decline"] as const)(
    "binds independent copies at the first event (%s), suspends later subroutines, and replays snapshots",
    (first) => {
      const f = firstDamageRewardFixture();
      let state = startDamageEncounter(f.state, 469);
      const initial = structuredClone(state);
      const grip = state.runner.grip.length;
      state = sufferEncounterDamage(state);
      expect(state.runner.grip).toHaveLength(grip - 2);
      expect(state.pendingChoice?.source).toBe(source);
      expect(state.run?.resolvedSubroutineIndexes).toEqual([0]);
      const opened = structuredClone(state);
      state = applyChoice(state, "runner", first);
      expect(state.pendingChoice?.source).toBe(source);
      state = applyChoice(state, "runner", "draw");
      expect(state.runner.grip).toHaveLength(
        grip - 1 + (first === "draw" ? 1 : 0),
      );
      expect(state.pendingFirstDamageRewards).toBeUndefined();
      expect(state.run).toBeDefined();
      state = sufferEncounterDamage(state);
      expect(state.run).toBeUndefined();
      replay(initial, state);
      replay(opened, state);
      const drawn = state.runner.grip.filter(
        (id) => !initial.runner.grip.includes(id),
      );
      for (const side of ["corp", "runner"] as const) {
        const view = getPlayerView(state, side);
        for (const id of drawn) {
          expect(JSON.stringify(view.publicEvents)).not.toContain(id);
          if (side === "corp") expect(JSON.stringify(view)).not.toContain(id);
        }
      }
    },
  );

  it.each([470, 469])(
    "counts only actual damage after full/partial prevention against %s",
    (ice) => {
      const f = firstDamageRewardFixture(1, { box: true });
      let state = startDamageEncounter(f.state, ice);
      const initial = structuredClone(state);
      state = sufferEncounterDamage(state);
      expect(state.pendingChoice?.source).toContain("v120.event_modification");
      const option = state.pendingChoice!.options.find((o) => o.id !== "pass")!;
      state = applyChoice(state, "runner", option.id);
      if (ice === 470) {
        expect(state.firstRunnerDamageThisTurn).toBeUndefined();
        expect(state.pendingFirstDamageRewards).toBeUndefined();
      } else {
        expect(state.pendingChoice?.source).toBe(source);
        expect(state.runner.grip).toHaveLength(initial.runner.grip.length - 1);
        state = applyChoice(state, "runner", "draw");
      }
      replay(initial, state);
    },
  );

  it("does not rescue flatline, and counts all damage types in both side turns without needing a reward source", () => {
    for (const side of ["corp", "runner"] as const)
      for (const type of ["net", "meat", "core"] as const) {
        const f = firstDamageRewardFixture(0);
        if (side === "corp") f.state = finishTurn(f.state);
        const serial = f.state.turnSerial;
        doDamage(f.state, {
          damageId: "first",
          damageType: type,
          amount: 1,
          source: "test",
          randomSource: ["g", 0],
        });
        expect(f.state.firstRunnerDamageThisTurn).toEqual({
          turnSerial: serial,
          damageId: "first",
        });
        doDamage(f.state, {
          damageId: "second",
          damageType: type,
          amount: 1,
          source: "test",
          randomSource: ["g", 0],
        });
        expect(f.state.firstRunnerDamageThisTurn?.damageId).toBe("first");
        if (type === "core") expect(f.state.runner.coreDamage).toBe(2);
      }
    const f = firstDamageRewardFixture();
    setGripCount(f.state, 1);
    let state = startDamageEncounter(f.state, 469);
    const initial = structuredClone(state);
    state = sufferEncounterDamage(state);
    expect(state.winner).toBe("corp");
    expect(state.runner.grip).toHaveLength(0);
    expect(state.pendingFirstDamageRewards).toBeUndefined();
    replay(initial, state);
  });

  it("does not catch up late installation, and allows a new event in the next side turn", () => {
    const f = firstDamageRewardFixture(0);
    doDamage(f.state, {
      damageId: "before-install",
      damageType: "net",
      amount: 1,
      source: "test",
      randomSource: ["g", 0],
    });
    const pharmacy = moveRunnerCardCopyToGrip(f.state, PHARMACY);
    let state = apply(
      f.state,
      "runner",
      (a) => a.type === "install_card" && a.source === pharmacy,
    );
    state = startDamageEncounter(state, 469);
    state = sufferEncounterDamage(state);
    expect(state.pendingChoice).toBeUndefined();
    expect(state.pendingFirstDamageRewards).toBeUndefined();
    state = finishTurn(state);
    setGripCount(state, 5);
    state.runner.tags = 1;
    const operation = moveCorpCardCopyToHq(state, 514);
    const initial = structuredClone(state);
    state = apply(
      state,
      "corp",
      (a) => a.type === "play_operation" && a.source === operation,
    );
    expect(state.pendingChoice?.source).toBe(source);
    state = applyChoice(state, "runner", "decline");
    expect(state.activeSide).toBe("corp");
    replay(initial, state);
  });

  it("rewards self-inflicted brain damage after resolution without restoring hand capacity", () => {
    const f = firstDamageRewardFixture(1);
    const prep = moveRunnerCardCopyToGrip(f.state, 40);
    const initial = structuredClone(f.state);
    let state = apply(
      f.state,
      "runner",
      (a) =>
        a.type === "play_event" && a.source === prep && a.payload?.xValue === 1,
    );
    expect(state.runner.coreDamage).toBe(1);
    expect(state.pendingChoice?.source).toBe(source);
    const grip = state.runner.grip.length;
    state = applyChoice(state, "runner", "draw");
    expect(state.runner.grip).toHaveLength(grip + 1);
    expect(state.runner.coreDamage).toBe(1);
    replay(initial, state);
  });

  it.each(["trash", "top"] as const)(
    "finishes draw tax and replacement before the next copy (%s)",
    (disposition) => {
      const f = firstDamageRewardFixture(2, { crash: true });
      const city = putCorpRootInRemote(f.state, 525);
      f.state.cardInstances[city]!.faceup = true;
      f.state.cardInstances[city]!.rezzed = true;
      let state = startDamageEncounter(f.state, 469);
      const initial = structuredClone(state);
      state = sufferEncounterDamage(state);
      state = applyChoice(state, "runner", "draw");
      for (const tax of ["pay_credit", "take_tag"]) {
        expect(state.pendingChoice?.source).toContain("runner_draw.");
        state = applyChoice(state, "runner", tax);
      }
      const option = state.pendingChoice!.options.find((o) =>
        o.id.startsWith(disposition + "_"),
      )!;
      state = applyChoice(state, "runner", option.id);
      expect(state.pendingChoice?.source).toBe(source);
      expect(state.eventLog.at(-1)?.publicPayload).toMatchObject({
        firstDamageDrawStatus: "completed",
        firstDamageDrawnCount: 2,
        firstDamageDrawOfferedAmount: 1,
      });
      state = applyChoice(state, "runner", "decline");
      state = sufferEncounterDamage(state);
      replay(initial, state);
    },
  );

  it.each([
    { box: true, reward: "draw" },
    { box: false, reward: "draw" },
    { box: true, reward: "decline" },
    { box: false, reward: "decline" },
  ])(
    "resumes TRAP after $reward before adding its tag (prevention $box)",
    ({ box, reward }) => {
      const f = firstDamageRewardFixture(1, { box });
      const ambushId = putCorpRootInRemote(f.state, 557);
      const initial = structuredClone(f.state);
      let state = apply(
        f.state,
        "runner",
        (a) => a.type === "start_run" && a.payload?.serverId === "r1",
      );
      state = apply(state, "runner", (a) => a.type === "continue_run");
      state = apply(
        state,
        "corp",
        (a) => a.type === "rez_card" && a.source === ambushId,
      );
      state = passRootRezWindowBeforeAccessIfOpen(state);
      state = apply(state, "runner", (a) => a.type === "access_card");
      const credits = state.corp.credits;
      state = applyChoice(state, "corp", "pay");
      const caller = {
        kind: "access_damage",
        sourceCardId: ambushId,
        sourceDefinitionId: 557,
        runId: state.run!.runId,
        accessZone: "installed",
        damageStepIndex: 0,
        nextStepIndex: 1,
        paidCredits: 4,
      };
      if (box) {
        expect(state.executionStack).toMatchObject([
          { ...caller, step: "finish_damage" },
        ]);
        expect(validateGameState(state).errors).toEqual([]);
        state = applyChoice(state, "runner", "pass");
      }
      expect(state.pendingChoice?.source).toBe(source);
      expect(state.runner.tags).toBe(0);
      expect(state.executionStack).toMatchObject([
        { ...caller, step: "continue_effects" },
      ]);
      expect(validateGameState(state).errors).toEqual([]);
      const waiting = structuredClone(state);
      state = applyChoice(state, "runner", reward);
      expect(state.runner.tags).toBe(1);
      expect(state.runner.grip).toHaveLength(
        initial.runner.grip.length - (reward === "draw" ? 2 : 3),
      );
      expect(state.corp.credits).toBe(credits - 4);
      expect(state.executionStack).toBeUndefined();
      replay(waiting, state);
      expect(state.pendingChoice).toBeUndefined();
      replay(initial, state);
    },
  );

  it.each([false, true])(
    "resumes an on-play payout once after all damage rewards and nested draw tax (prevention %s)",
    (box) => {
      const f = firstDamageRewardFixture(2, { box });
      const city = putCorpRootInRemote(f.state, 525);
      f.state.cardInstances[city]!.faceup = true;
      f.state.cardInstances[city]!.rezzed = true;
      const prep = moveRunnerCardCopyToGrip(f.state, 730);
      f.state.runner.credits = 0;
      const initial = structuredClone(f.state);
      let state = apply(
        f.state,
        "runner",
        (a) => a.type === "play_event" && a.source === prep,
      );
      if (box) state = applyChoice(state, "runner", "pass");
      expect(state.pendingChoice?.source).toBe(source);
      expect(state.runner.credits).toBe(0);
      expect(state.executionStack?.at(-1)).toMatchObject({
        kind: "on_play_damage",
        step: "continue_effects",
      });
      const checkpoint = structuredClone(state);
      state = applyChoice(state, "runner", "draw");
      expect(state.pendingChoice?.source).toContain("runner_draw.draw_tax:");
      expect(state.runner.credits).toBe(0);
      expect(
        state.pendingChoice!.options.some(
          (option) => option.id === "pay_credit" && option.selectable !== false,
        ),
      ).toBe(false);
      state = applyChoice(state, "runner", "take_tag");
      expect(state.pendingChoice?.source).toBe(source);
      expect(state.runner.credits).toBe(0);
      state = applyChoice(state, "runner", "decline");
      expect(state.runner.credits).toBe(5);
      expect(state.runner.tags).toBe(1);
      expect(state.runner.grip).toHaveLength(initial.runner.grip.length - 2);
      expect(state.runner.clicks).toBe(initial.runner.clicks - 1);
      expect(state.executionStack).toBeUndefined();
      expect(state.pendingFirstDamageRewards).toBeUndefined();
      expect(state.pendingChoice).toBeUndefined();
      const effects = state.eventLog
        .slice(initial.eventLog.length)
        .flatMap((event) => event.publicPayload.resolvedEffects ?? [])
        .filter((effect) => effect.sourceDefinitionId === 730);
      expect(effects.filter((effect) => effect.kind === "damage")).toHaveLength(
        1,
      );
      expect(
        effects.filter((effect) => effect.kind === "gain_credits"),
      ).toHaveLength(1);
      replay(initial, state);
      replay(checkpoint, state);
    },
  );

  it("resolves delayed damage separately around the reward before changing the side turn", () => {
    const f = firstDamageRewardFixture(1);
    let state = f.state;
    for (let i = 0; i < 2; i++) {
      const mantis = moveRunnerCardCopyToGrip(state, 383);
      state = apply(
        state,
        "runner",
        (a) => a.type === "install_card" && a.source === mantis,
      );
      state = apply(
        state,
        "runner",
        (a) =>
          a.type === "trigger_ability" &&
          a.payload?.cardId === mantis &&
          a.payload?.runnerUtilityAbility ===
            "optional_extra_action_with_delayed_damage",
      );
    }
    setGripCount(state, 1);
    const initial = structuredClone(state);
    state = apply(state, "runner", (a) => a.type === "end_turn");
    expect(state.pendingChoice?.source).toBe(source);
    expect(state.turnSerial).toBe(initial.turnSerial);
    expect(state.runner.coreDamage).toBe(1);
    expect(state.runner.grip).toHaveLength(0);
    state = applyChoice(state, "runner", "draw");
    expect(state.winner).toBeNull();
    expect(state.runner.coreDamage).toBe(2);
    expect(state.runner.grip).toHaveLength(0);
    expect(state.turnSerial).toBe(initial.turnSerial! + 1);
    expect(state.pendingFirstDamageRewards).toBeUndefined();
    replay(initial, state);
  });

  it("offers and completes an empty-stack draw without inventing cards", () => {
    const f = firstDamageRewardFixture(1);
    for (const id of f.state.runner.stack.splice(0)) {
      f.state.runner.heap.push(id);
      f.state.cardInstances[id]!.zone = { side: "runner", zone: "heap" };
      f.state.cardInstances[id]!.faceup = true;
    }
    let state = startDamageEncounter(f.state);
    const initial = structuredClone(state);
    state = sufferEncounterDamage(state);
    const grip = state.runner.grip.length;
    state = applyChoice(state, "runner", "draw");
    expect(state.runner.grip).toHaveLength(grip);
    expect(state.eventLog.at(-1)?.publicPayload).toMatchObject({
      firstDamageDrawStatus: "completed",
      firstDamageDrawnCount: 0,
    });
    replay(initial, state);
  });
});
