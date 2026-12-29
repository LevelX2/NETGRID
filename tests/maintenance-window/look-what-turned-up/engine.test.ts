import { describe, expect, it } from "vitest";
import { cardSpec as workshop } from "../../../packages/cards/src/specs/maintenance-window/mw_r19_rig-doctor.card-spec";
import { cardSpec as corrosion } from "../../../packages/cards/src/specs/proteus/onr_proteus_083_corrosion.card-spec";
import { nextRunnerTurn } from "../../../packages/engine/src/test-fixtures/program-reserve-fixture";
import {
  applyAction,
  buildMatchPlayerOffer,
  getLegalActions,
  getPlayerView,
  hashState,
} from "../../../packages/engine/src/index";
import { runnerInstallCreditCost } from "../../../packages/engine/src/game/payment/runner-install-cost";
import {
  add,
  fixture,
  play,
  choose,
  installOption,
  assertReplay,
  apply,
  offer,
} from "./fixture";

describe("Look What Turned Up: ordinary optional installation after draw", () => {
  it.each(["Corrosion", "Tycho Mem Chip"])(
    "installs newly drawn %s after the last action; old cards remain eligible",
    (title) => {
      const before = fixture();
      add(before, title, "new_target", "stack");
      add(before, "Corrosion", "old_target");
      add(before, "Dr. Imani’s Backstreet Workshop", "resource");
      let state = play(before);
      expect(state.runner.clicks).toBe(0);
      expect(state.runner.grip).toContain("new_target");
      expect(
        state.pendingChoice?.options.some((o) => o.value === "old_target"),
      ).toBe(true);
      expect(
        state.pendingChoice?.options.some((o) => o.value === "resource"),
      ).toBe(false);
      expect(getPlayerView(state, "corp").pendingChoice).toBeUndefined();
      const publicText = JSON.stringify(getPlayerView(state, "corp"));
      expect(publicText).not.toContain("new_target");
      expect(publicText).not.toContain("old_target");
      const cost = runnerInstallCreditCost(state, "new_target");
      state = choose(state, [installOption(state, "new_target")]);
      expect([
        state.cardInstances.new_target?.zone.zone,
        state.runner.rig[
          title === "Corrosion" ? "programs" : "hardware"
        ].includes("new_target"),
      ]).toEqual(["rig", true]);
      expect(state.runner.credits).toBe(before.runner.credits - cost);
      expect(state.runner.clicks).toBe(0);
      expect(state.pendingRunnerDrawInstall).toBeUndefined();
      expect(state.pendingChoice).toBeUndefined();
      expect(
        getLegalActions(state, "runner").some((a) => a.type === "install_card"),
      ).toBe(false);
      expect(state.eventLog.at(-1)?.publicPayload).toMatchObject({
        drawInstallStatus: "installed",
        drawInstallDrawnCount: 2,
        drawInstallCredits: cost,
      });
      assertReplay(before, state);
    },
  );

  it("can decline after drawing and rejects stale, multiple and unaffordable targets atomically", () => {
    const before = fixture();
    add(before, "Corrosion", "old_target");
    add(before, "Tycho Mem Chip", "new_target", "stack");
    const state = play(before);
    const action = offer(state, "runner", (a) => a.type === "resolve_choice");
    const base = {
      matchId: state.matchId,
      side: "runner" as const,
      actionId: action.actionId,
      clientKnownStateVersion: state.stateVersion,
    };
    const hash = hashState(state);
    for (const ids of [
      ["missing"],
      [installOption(state, "old_target"), installOption(state, "new_target")],
    ]) {
      expect(
        applyAction(state, {
          ...base,
          selectedChoices: {
            choiceId: state.pendingChoice!.choiceId,
            selectedOptionIds: ids,
          },
        }).ok,
      ).toBe(false);
      expect(hashState(state)).toBe(hash);
    }
    expect(
      applyAction(state, {
        ...base,
        clientKnownStateVersion: state.stateVersion - 1,
      }).ok,
    ).toBe(false);
    const declined = choose(state, []);
    expect(declined.runner.grip).toEqual(state.runner.grip);
    expect(declined.runner.credits).toBe(before.runner.credits);
    expect(declined.eventLog.at(-1)?.publicPayload).toMatchObject({
      drawInstallStatus: "declined",
    });
    assertReplay(before, declined);

    const poor = fixture();
    poor.runner.credits = 0;
    add(poor, "Tycho Mem Chip", "expensive", "stack");
    const noInstall = play(poor);
    expect(noInstall.runner.grip).toHaveLength(2);
    expect(noInstall.pendingChoice?.options).toEqual([]);
    const done = choose(noInstall, []);
    expect(done.pendingChoice).toBeUndefined();
    assertReplay(poor, done);
  });

  it("keeps the same opponent events before and after an empty selection regardless of legal targets", () => {
    const observe = (target: string | number, available: boolean) => {
      const initial = fixture();
      add(initial, target, "private_draw", "stack");
      const state = play(initial);
      expect(state.pendingChoice!.options.length > 0).toBe(available);
      const during = buildMatchPlayerOffer(getPlayerView(state, "corp"));
      // Replay checks each full-state hash independently of the visible event data.
      const visibleEvents = (view: typeof during) =>
        view.publicEvents
          .slice(-2)
          .map(({ stateHashAfter, ...event }) => event);
      expect(during.pendingChoice).toBeUndefined();
      const done = choose(state, []);
      assertReplay(initial, done);
      return {
        during: visibleEvents(during),
        after: visibleEvents(
          buildMatchPlayerOffer(getPlayerView(done, "corp")),
        ),
        payloads: done.eventLog.slice(-2).map((event) => event.publicPayload),
      };
    };
    expect(observe(633, false)).toEqual(observe("Corrosion", true));
  });

  it.each([false, true])(
    "applies the first-program discount only in a fresh turn while hosting (fresh %s)",
    (fresh) => {
      let before = fixture();
      before.runner.clicks = 5;
      add(before, "Dr. Imani’s Backstreet Workshop", "doctor");
      add(before, "Imp", "host");
      for (const id of ["doctor", "host"])
        before = apply(
          before,
          offer(
            before,
            "runner",
            (a) => a.type === "install_card" && a.source === id,
          ),
        );
      if (fresh) before = nextRunnerTurn(before);
      add(before, "Corrosion", "program", "stack");
      before.runner.clicks = 1;
      const state = play(before);
      const option = state.pendingChoice!.options.find(
        (o) =>
          o.value === "program" &&
          o.runnerInstallAction?.payload?.hostOnCardId === "host",
      )!;
      expect(option).toBeDefined();
      const printed = corrosion.engine.characteristics.numeric.installCost;
      const price = Math.max(
        0,
        printed - (fresh ? workshop.engine.modifiers[0]!.amount : 0),
      );
      expect(option.metadata?.creditCost).toBe(price);
      const after = choose(state, [option.id]);
      expect(after.cardInstances.program?.hostedOn).toBe("host");
      expect(after.runner.memoryUsed).toBe(before.runner.memoryUsed);
      expect(after.runner.credits).toBe(before.runner.credits - price);
      assertReplay(before, after);
    },
  );
});
