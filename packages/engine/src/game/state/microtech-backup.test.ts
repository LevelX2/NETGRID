import { describe, expect, it } from "vitest";
import { CARD_DEFINITIONS, createGameAfterSetup } from "../../index";
import { cardHasNormalizedSubtype } from "../../ability-engine/card-implementation-modifiers";
import { cardImplementationForDefinitionId } from "../../card-implementations/registry";
import {
  releaseRunnerProgramMemory,
  runnerInstalledProgramMemoryCost,
  runnerProgramUsesMemory,
} from "../../mechanics/runner-program-memory-state";
import {
  ONR_V1_CORP_DECK,
  ONR_V1_RUNNER_DECK,
  installRunnerHardwareForTest,
  installRunnerProgramForTest,
  toRunnerTurn,
} from "../../test-fixtures/mechanic-smoke-fixtures";
import {
  microtechHostedProgramIds,
  placeProgramsOnMicrotechBackupDrive,
} from "./microtech-backup";
import type { CardInstance, GameState } from "@netgrid/shared";

const driveDefinition = 343,
  daemonDefinition = 213,
  programDefinition = 1188;
function controlledFixture() {
  const state = toRunnerTurn(
    createGameAfterSetup({
      seed: "microtech-memory-comparison",
      corpDeck: ONR_V1_CORP_DECK,
      runnerDeck: {
        ...ONR_V1_RUNNER_DECK,
        cards: [
          ...ONR_V1_RUNNER_DECK.cards,
          ...[driveDefinition, daemonDefinition, programDefinition, 248].map(
            (id) => ({ id, quantity: 1 }),
          ),
        ],
      },
    }),
  );
  const drive = installRunnerHardwareForTest(state, driveDefinition);
  const host = installRunnerProgramForTest(state, daemonDefinition);
  const program = installRunnerProgramForTest(state, programDefinition);
  const second = installRunnerProgramForTest(state, 248);
  return { state, drive, host, program, second };
}
const deposit = (state: GameState, drive: string, program: string) => {
  const original = state.runner.memoryUsed;
  placeProgramsOnMicrotechBackupDrive(state, drive, [program]);
  expect(state.cardInstances[program]!.hostedOn).toBe(drive);
  expect(state.runner.rig.programs).not.toContain(program);
  expect(state.specialZones?.setAside).toContain(program);
  return original - state.runner.memoryUsed;
};

describe("Microtech memory reader equivalence on current rule catalog", () => {
  it("agrees for every printed program and hardware host with the current memory owner", () => {
    const f = controlledFixture();
    const hosts = CARD_DEFINITIONS.filter(
      (def) => def.type === "program" || def.type === "hardware",
    );
    expect(hosts.some((def) => def.id === daemonDefinition)).toBe(true);
    expect(hosts.some((def) => def.id === driveDefinition)).toBe(true);
    let exempt = 0;
    for (const host of hosts) {
      const state = structuredClone(f.state);
      // Controlled classification input (not a claim that every type can host a program natively).
      state.cardInstances[f.host]!.definitionId = host.id;
      state.cardInstances[f.program]!.hostedOn = f.host;
      state.runner.memoryUsed = 9;
      const legacyExemption =
        (host.type === "program" &&
          host.subtypes.some((label) => label.toLowerCase() === "daemon")) ||
        cardImplementationForDefinitionId(host.id)?.runnerUtilityLongtail
          ?.kind === "replace_installed_program_trash_with_host_on_source";
      const sharedUses = runnerProgramUsesMemory(state, f.program);
      expect(sharedUses, `host definition ${host.id}`).toBe(!legacyExemption);
      if (!sharedUses) exempt++;
      const cost = runnerInstalledProgramMemoryCost(state, f.program);
      expect(
        deposit(state, f.drive, f.program),
        `actual deposit with host ${host.id}`,
      ).toBe(sharedUses ? cost : 0);
    }
    expect(exempt).toBeGreaterThan(1);
  });

  it("agrees for every printed program with absent metadata and explicit MU 0, 1, 2", () => {
    const f = controlledFixture();
    const programs = CARD_DEFINITIONS.filter((def) => def.type === "program");
    expect(programs.some((def) => def.id === programDefinition)).toBe(true);
    for (const def of programs)
      for (const memoryCost of [undefined, 0, 1, 2]) {
        const state = structuredClone(f.state),
          instance = state.cardInstances[f.program]!;
        instance.definitionId = def.id;
        if (memoryCost === undefined) delete instance.installedAsRunnerProgram;
        else instance.installedAsRunnerProgram = { memoryCost };
        state.runner.memoryUsed = 9;
        expect(runnerProgramUsesMemory(state, f.program)).toBe(true);
        const expected =
          memoryCost ?? Math.max(0, Math.floor(def.memoryCost ?? 0));
        expect(runnerInstalledProgramMemoryCost(state, f.program)).toBe(
          expected,
        );
        expect(
          deposit(state, f.drive, f.program),
          `actual deposit ${def.id}/${memoryCost}`,
        ).toBe(expected);
      }
  });

  it("preserves the incomplete installed-cost boundary instead of converting printed MU to zero", () => {
    const f = controlledFixture(),
      state = f.state;
    const instance = state.cardInstances[f.program]!;
    // Deliberately malformed controlled metadata, not a valid native state.
    instance.installedAsRunnerProgram = {} as NonNullable<
      CardInstance["installedAsRunnerProgram"]
    >;
    state.runner.memoryUsed = 9;
    expect(runnerInstalledProgramMemoryCost(state, f.program)).toBe(0);
    expect(deposit(state, f.drive, f.program)).toBe(1);
    // Controlled noncatalog label: not a real registered card definition.
    const daemon = CARD_DEFINITIONS.find((def) => def.id === daemonDefinition)!;
    const nonCatalog = { ...daemon, subtypes: [" daemon "] };
    expect(
      nonCatalog.subtypes.some((label) => label.toLowerCase() === "daemon"),
    ).toBe(false);
    expect(cardHasNormalizedSubtype(nonCatalog, "daemon")).toBe(true);
    const underflow = controlledFixture();
    underflow.state.runner.memoryUsed = 0;
    expect(() =>
      releaseRunnerProgramMemory(underflow.state, underflow.program),
    ).toThrow("runner_program_memory_release_invalid");
    expect(deposit(underflow.state, underflow.drive, underflow.program)).toBe(
      0,
    );
  });

  it("keeps current host-sensitive memory, ordered simultaneous deposits and already backed-up exemptions", () => {
    const f = controlledFixture(),
      state = f.state;
    state.runner.memoryUsed = 4;
    state.cardInstances[f.program]!.hostedOn = f.host;
    expect(runnerProgramUsesMemory(state, f.program)).toBe(false);
    // Controlled change of host binding; no host-operation/validation claim.
    state.cardInstances[f.program]!.hostedOn = f.drive;
    expect(runnerProgramUsesMemory(state, f.program)).toBe(false);
    delete state.cardInstances[f.program]!.hostedOn;
    expect(runnerProgramUsesMemory(state, f.program)).toBe(true);
    state.cardInstances[f.program]!.installedAsRunnerProgram = {
      memoryCost: 2,
    };
    state.cardInstances[f.second]!.hostedOn = f.host;
    expect(runnerProgramUsesMemory(state, f.second)).toBe(false);
    placeProgramsOnMicrotechBackupDrive(state, f.drive, [f.second, f.program]);
    expect(state.runner.memoryUsed).toBe(2);
    expect(microtechHostedProgramIds(state, f.drive)).toEqual([
      f.second,
      f.program,
    ]);
    expect(state.cardInstances[f.second]!.microtechBackupOrder).toBe(1);
    expect(state.cardInstances[f.program]!.microtechBackupOrder).toBe(2);
    expect(runnerProgramUsesMemory(state, f.program)).toBe(false);
  });
});
