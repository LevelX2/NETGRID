import { describe, expect, it } from "vitest";
import {
  getPlayerView,
  hashState,
  replayEvents,
  validateGameState,
} from "../../index";
import {
  apply,
  applyChoice,
} from "../../test-fixtures/mechanic-smoke-fixtures";
import {
  canUseBox,
  chooseBoxProgram,
  mysteryBoxPosition,
  preventBoxTrash,
} from "../../test-fixtures/mystery-box";

describe("revealed-stack free installation with preventable source trash", () => {
  it("retains the native Backup Drive destination replacement and completes installation", () => {
    const f = mysteryBoxPosition("backup");
    const state = preventBoxTrash(
      chooseBoxProgram(f.state, f.target),
      f.guard!,
      f.box,
    );
    expect(state.specialZones?.setAside).toContain(f.box);
    expect(state.cardInstances[f.box]?.hostedOn).toBe(f.guard);
    expect(state.runner.rig.programs).toContain(f.target);
    expect(state.runner.heap).not.toContain(f.box);
    expect(state.pendingRevealedStackProgramInstall).toBeUndefined();
    expect(state.eventLog.at(-1)?.publicPayload).toMatchObject({
      selfTrashed: false,
      installed: true,
      revealedStackInstallBackupSourceDefinitionId: 343,
    });
    expect(validateGameState(state).ok).toBe(true);
    const replay = replayEvents(f.initial, state.eventLog.slice(f.start));
    expect(replay.ok).toBe(true);
    expect(hashState(replay.state)).toBe(hashState(state));
  });
  it.each(["joan", "umbrella"] as const)(
    "keeps Mystery Box through %s, installs for free and replays the suspended choice",
    (protection) => {
      const f = mysteryBoxPosition(protection);
      let state = chooseBoxProgram(f.state, f.target);
      expect(state.pendingRevealedStackProgramInstall?.selectedProgramId).toBe(
        f.target,
      );
      expect(state.runner.stack).toContain(f.target);
      expect(state.runner.rig.programs).toContain(f.box);
      expect(state.pendingChoice?.source).toContain("v120.event_modification");
      expect(JSON.stringify(getPlayerView(state, "corp"))).not.toContain(
        "pendingRevealedStackProgramInstall",
      );
      state = preventBoxTrash(state, f.guard!, f.box);
      expect(state.runner.rig.programs).toContain(f.box);
      expect(state.runner.rig.programs).toContain(f.target);
      expect(state.pendingRevealedStackProgramInstall).toBeUndefined();
      expect(state.pendingChoice).toBeUndefined();
      expect(state.eventLog.at(-1)?.publicPayload).toMatchObject({
        hiddenZoneAction:
          "p3_38_look_top_stack_show_to_corp_then_install_matching",
        installed: true,
        installedProgramDefinitionId: 223,
        selfTrashed: false,
      });
      expect(canUseBox(state, f.box)).toBe(false);
      expect(validateGameState(state).ok).toBe(true);
      if (protection === "umbrella")
        expect(state.runner.heap).toContain(f.guard);
      const replay = replayEvents(f.initial, state.eventLog.slice(f.start));
      expect(replay.ok).toBe(true);
      expect(hashState(replay.state)).toBe(hashState(state));
    },
  );

  it("allows source trash instead of prevention and still installs exactly once", () => {
    const f = mysteryBoxPosition("joan");
    let state = chooseBoxProgram(f.state, f.target);
    for (
      let step = 0;
      step < 5 &&
      state.pendingChoice?.source.startsWith("v120.event_modification");
      step++
    ) {
      const pass = state.pendingChoice.options.find(
        (o) => o.metadata?.optionKind === "allow_trash",
      )!;
      expect(pass).toBeDefined();
      state = applyChoice(state, "runner", pass.id);
    }
    expect(state.pendingChoice).toBeUndefined();
    expect(state.runner.heap).toContain(f.box);
    expect(state.runner.rig.programs).toContain(f.target);
    expect(
      state.runner.rig.programs.filter((id) => id === f.target),
    ).toHaveLength(1);
    expect(state.eventLog.at(-1)?.publicPayload?.selfTrashed).toBe(true);
    expect(state.pendingRevealedStackProgramInstall).toBeUndefined();
  });

  it("opens real MU cleanup when a saved Box still consumes the memory the selected program needs", () => {
    const f = mysteryBoxPosition("umbrella", 2);
    let state = chooseBoxProgram(f.state, f.target);
    state = preventBoxTrash(state, f.guard!, f.box);
    expect(state.pendingChoice?.source).toContain(
      "runner.program_install_memory:hidden_search:",
    );
    expect(state.runner.stack).toContain(f.target);
    expect(state.runner.rig.programs).toContain(f.box);
    const sacrifice = state.pendingChoice!.options.find(
      (o) => o.value === f.filler,
    )!;
    state = applyChoice(state, "runner", sacrifice.id);
    expect(state.runner.heap).toContain(f.filler);
    expect(state.runner.rig.programs).toContain(f.box);
    expect(state.runner.rig.programs).toContain(f.target);
    expect(state.runner.memoryUsed).toBe(2);
    expect(state.pendingRevealedStackProgramInstall).toBeUndefined();
    const replay = replayEvents(f.initial, state.eventLog.slice(f.start));
    expect(replay.ok).toBe(true);
    expect(hashState(replay.state)).toBe(hashState(state));
  });

  it("pays Joan's return mode once and permits the saved Box again only in a new run", () => {
    const f = mysteryBoxPosition("joan");
    let state = chooseBoxProgram(f.state, f.target);
    const credits = state.runner.credits;
    state = preventBoxTrash(state, f.guard!, f.box, 1);
    expect(state.runner.credits).toBe(credits - 1);
    expect(state.runner.grip).toContain(f.guard);
    expect(state.runner.rig.programs).toContain(f.box);
    expect(canUseBox(state, f.box)).toBe(false);
    state = apply(state, "runner", (a) => a.type === "access_card");
    state = apply(state, "runner", (a) => a.type === "steal_agenda");
    expect(state.run).toBeUndefined();
    state = apply(
      state,
      "runner",
      (a) => a.type === "start_run" && a.payload?.serverId === "rd",
    );
    expect(canUseBox(state, f.box)).toBe(true);
    const replay = replayEvents(f.initial, state.eventLog.slice(f.start));
    expect(replay.ok).toBe(true);
    expect(hashState(replay.state)).toBe(hashState(state));
  });
});
