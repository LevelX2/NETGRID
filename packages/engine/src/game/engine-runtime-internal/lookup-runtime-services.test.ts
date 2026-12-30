import { expect, it } from "vitest";
import { createGameAfterSetup, hashState } from "../../index";
import {
  addInstalledRunnerProgramForTest,
  addRezzedCorpIceForTest,
} from "../../test-fixtures/index-test-helpers";
import { createLookupRuntimeServices } from "./lookup-runtime-services";

it("keeps installed-definition presence side-specific, independent of activation and copy count", () => {
  const state = createGameAfterSetup({ seed: "installed-definition-runtime-port" });
  const lookup = createLookupRuntimeServices();
  const runnerDefinition = 266;
  const corpDefinition = 449;
  const reads = [lookup.hasInstalledUniqueCardDefinition, lookup.runnerHasInstalledCardDefinition];
  // Synthetic installed instances, not an actual saved game.
  addInstalledRunnerProgramForTest(state, runnerDefinition, "lookup-runner-one");
  const inactive = addRezzedCorpIceForTest(state, corpDefinition, "rd", "lookup-corp-one");
  state.cardInstances[inactive]!.rezzed = false;
  state.cardInstances[inactive]!.faceup = false;
  const check = () => {
    const before = hashState(state);
    for (const read of reads) {
      expect(read(state, "runner", runnerDefinition)).toBe(true);
      expect(read(state, "corp", corpDefinition)).toBe(true);
      expect(read(state, "runner", corpDefinition)).toBe(false);
      expect(read(state, "corp", runnerDefinition)).toBe(false);
      expect(read(state, "runner", 0)).toBe(false);
      expect(read(state, "corp", 0)).toBe(false);
    }
    expect(hashState(state)).toBe(before);
  };
  check();
  addInstalledRunnerProgramForTest(state, runnerDefinition, "lookup-runner-two");
  addRezzedCorpIceForTest(state, corpDefinition, "rd", "lookup-corp-two");
  expect(lookup.runnerInstalledCardCountByDefinition(state, runnerDefinition)).toBe(2);
  check();
});
