import type { GameState } from "@netgrid/shared";
import { describe, expect, it } from "vitest";
import { getPlayerView, hashState, replayEvents, validateGameState } from "../../index";
import { trashRunnerInstalledProgram } from "../../game/state/runner-program-trash";
import { placeProgramsOnMicrotechBackupDrive } from "../../game/state/microtech-backup";
import { apply, installRunnerHardwareForTest } from "../../test-fixtures/mechanic-smoke-fixtures";
import {
  endTemporaryTurn,
  installOnHost,
  temporaryProgramInstall,
} from "../../test-fixtures/temporary-program-install";

function expectStable(before: GameState, after: GameState) {
  expect(validateGameState(after).ok).toBe(true);
  const events = JSON.parse(JSON.stringify(after.eventLog.slice(before.eventLog.length)));
  const replay = replayEvents(before, events);
  expect(replay.ok).toBe(true);
  expect(hashState(replay.state)).toBe(hashState(after));
}

describe("Sneak Preview program return", () => {
  it.each(["stack", "heap"] as const)("returns Afreet from %s and trashes its guest", (origin) => {
    const { before, installed, target, guest } = temporaryProgramInstall(origin);
    const hosted = installOnHost(installed, guest, target);
    expect(hosted.cardInstances[guest]?.hostedOn).toBe(target);
    expect(hosted.runner.memoryUsed).toBe(1);
    const after = endTemporaryTurn(hosted);
    expect(after.runner.grip).toContain(target);
    expect(after.runner.heap).toContain(guest);
    expect(after.cardInstances[guest]?.hostedOn).toBeUndefined();
    expect(after.runner.rig.programs).toEqual([]);
    expect(after.runner.memoryUsed).toBe(0);
    expect(after.runner.credits).toBe(hosted.runner.credits);
    expect(after.randomDrawRecords).toEqual(hosted.randomDrawRecords);
    expect(after.temporaryProgramInstallReturns).toEqual([]);
    for (const side of ["runner", "corp"] as const) {
      const event = getPlayerView(after, side).publicEvents.at(-1)!;
      expect(event.publicPayload).toMatchObject({
        hiddenZoneAction: "temporary_program_install_end_turn_return",
        returnedCount: 1,
        returnedCardDefinitionIds: "213",
        trashedCount: 1,
        trashedCardDefinitionIds: "591",
      });
      expect(event.publicPayload).not.toHaveProperty("actionCostClicks");
      expect(JSON.stringify(event)).not.toContain(target);
    }
    expectStable(before, after);
  });

  it("trashes nested guests once, returning only the outer host to the grip", () => {
    const { before, installed, target, guest, secondHost } = temporaryProgramInstall("stack");
    const nested = installOnHost(installed, secondHost, target);
    const after = endTemporaryTurn(installOnHost(nested, guest, secondHost));
    expect(after.runner.grip).toContain(target);
    expect(after.runner.rig.programs).toEqual([]);
    expect(after.runner.memoryUsed).toBe(0);
    for (const id of [secondHost, guest]) {
      expect(after.runner.heap.filter((card) => card === id)).toHaveLength(1);
      expect(after.cardInstances[id]?.hostedOn).toBeUndefined();
    }
    expect(after.eventLog.at(-1)?.publicPayload).toMatchObject({
      returnedCardDefinitionIds: "213",
      trashedCount: 2,
      trashedCardDefinitionIds: "591,213",
    });
    expectStable(before, after);
  });

  it("returns an ordinary program without reporting trash", () => {
    const { before, installed, target } = temporaryProgramInstall("stack", 597);
    const after = endTemporaryTurn(installed);
    expect(after.runner.grip).toContain(target);
    expect(after.runner.memoryUsed).toBe(0);
    expect(after.eventLog.at(-1)?.publicPayload.returnedCardDefinitionIds).toBe("597");
    expect(after.eventLog.at(-1)?.publicPayload).not.toHaveProperty("trashedCardDefinitionIds");
    expectStable(before, after);
  });

  it("does not trash a departed guest twice", () => {
    const { installed, target, guest } = temporaryProgramInstall("heap");
    const hosted = installOnHost(installed, guest, target);
    trashRunnerInstalledProgram(hosted, guest);
    const after = endTemporaryTurn(hosted);
    expect(after.runner.grip).toContain(target);
    expect(after.runner.heap).toEqual(hosted.runner.heap);
    expect(after.eventLog.at(-1)?.publicPayload).not.toHaveProperty("trashedCardDefinitionIds");
    expectStable(hosted, after);
  });

  it("does not recover a host that already left play", () => {
    const { installed, target, guest } = temporaryProgramInstall("stack");
    const departed = installOnHost(installed, guest, target);
    trashRunnerInstalledProgram(departed, target);
    expect(departed.temporaryProgramInstallReturns).toEqual([]);
    const after = endTemporaryTurn(departed);
    expect(after.runner.heap).toEqual(departed.runner.heap);
    expect(after.runner.heap).toEqual(expect.arrayContaining([target, guest]));
    expect(after.runner.grip).not.toContain(target);
    expect(after.runner.memoryUsed).toBe(0);
    expect(after.eventLog.at(-1)?.publicPayload).not.toHaveProperty("returnedCount");
    expectStable(departed, after);
  });

  it("leaves a fresh installation of the same card alone after Microtech storage", () => {
    const { installed, target } = temporaryProgramInstall("stack");
    const drive = installRunnerHardwareForTest(installed, 343);
    placeProgramsOnMicrotechBackupDrive(installed, drive, [target]);
    expect(installed.temporaryProgramInstallReturns).toEqual([]);
    const recovered = apply(installed, "runner", (a) =>
      a.type === "activated_card_ability" && a.payload?.cardId === drive,
    );
    expect(recovered.runner.grip).toContain(target);
    const reinstalled = apply(recovered, "runner", (a) =>
      a.type === "install_card" && a.payload?.cardId === target,
    );
    const after = endTemporaryTurn(reinstalled);
    expect(after.runner.grip).not.toContain(target);
    expect(after.runner.rig.programs).toContain(target);
    expect(after.runner.memoryUsed).toBe(1);
    expect(after.eventLog.at(-1)?.publicPayload).not.toHaveProperty("returnedCount");
    expectStable(installed, after);
  });
});
