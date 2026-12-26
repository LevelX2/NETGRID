import { expect, it } from "vitest";
import { getLegalActions, getPlayerView, validateGameState } from "../../index";
import { moveRunnerCardCopyToGrip } from "../../test-fixtures/mechanic-smoke-fixtures";
import {
  apply,
  assertReplay,
  offer,
  fixture,
} from "../../../../../tests/maintenance-window/bodyguard/fixture";
import { nextSideTurn } from "../../../../../tests/maintenance-window/spindle/fixture";

const SPINE = 1326;
const HARDWARE = 668;
it.each(["decline-install", "install-only", "overload"] as const)(
  "turn start binds normal credits, no install click and optional overload: %s",
  (mode) => {
    const f = fixture([SPINE, HARDWARE]);
    const source = f.installed[SPINE]![0]!;
    let state = nextSideTurn(f.state);
    state = apply(state, offer(state, "corp", "mandatory_draw"));
    const target = moveRunnerCardCopyToGrip(state, HARDWARE);
    const before = structuredClone(state);
    state = nextSideTurn(state);
    expect(state.pendingChoice?.source).toBe(
      "runner.draw_then_optional_grip_install",
    );
    expect(state.pendingRunnerStartGripInstall).toMatchObject({
      sourceCardId: source, stage: "installing", turnSerial: state.turnSerial,
    });
    expect(state.pendingRunnerDrawInstall).toMatchObject({
      sourceCardId: source, stage: "choosing", turnSerial: state.turnSerial,
    });
    expect(validateGameState(state).errors).toEqual([]);
    state = JSON.parse(JSON.stringify(state));
    expect(getPlayerView(state, "corp").pendingChoice).toBeUndefined();
    const credits = state.runner.credits,
      clicks = state.runner.clicks;
    const choice = state.pendingChoice!;
    const option = choice.options.find((o) => o.value === target)!;
    const cost = option.runnerInstallAction?.costs.reduce(
      (sum, c) => sum + (c.credits ?? 0),
      0,
    );
    expect(cost).toBeGreaterThan(0);
    state = apply(state, offer(state, "runner", "resolve_choice"), {
      choiceId: choice.choiceId,
      selectedOptionIds: mode === "decline-install" ? [] : [option.id],
    });
    expect(state.pendingRunnerDrawInstall).toBeUndefined();
    if (mode === "decline-install") {
      expect(state.runner.grip).toContain(target);
      expect(state.pendingChoice).toBeUndefined();
      expect(state.runner.credits).toBe(credits);
      expect(state.runner.clicks).toBe(clicks);
    } else {
      expect(state.runner.rig.hardware).toContain(target);
      expect(state.runner.credits).toBe(credits - cost!);
      expect(state.runner.clicks).toBe(clicks);
      expect(state.pendingRunnerStartGripInstall?.stage).toBe("overload_choosing");
      const overload = state.pendingChoice!;
      expect(overload.source).toBe("runner_start.install_overload");
      state = apply(state, offer(state, "runner", "resolve_choice"), {
        choiceId: overload.choiceId,
        selectedOptionIds: [mode === "overload" ? "overload" : "decline"],
      });
      expect(state.runner.clicks).toBe(clicks + (mode === "overload" ? 1 : 0));
      expect(Boolean(state.cardInstances[source]!.maintenance)).toBe(
        mode === "overload",
      );
      if (mode === "overload") {
        const repair = getLegalActions(state, "runner").find(
          (a) => a.type === "repair_card" && a.source === source,
        );
        expect(repair).toBeDefined();
        state = apply(state, repair!);
        expect(state.cardInstances[source]!.maintenance).toBeUndefined();
        expect(state.pendingChoice).toBeUndefined();
        expect(state.pendingRunnerStartGripInstall).toBeUndefined();
      }
    }
    expect(state.pendingRunnerStartGripInstall).toBeUndefined();
    expect(validateGameState(state).ok).toBe(true);
    assertReplay(before, state);
  },
);
