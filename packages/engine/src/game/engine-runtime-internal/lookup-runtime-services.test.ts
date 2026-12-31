import { expect, it } from "vitest";
import { createGameAfterSetup, hashState } from "../../index";
import {
  addInstalledRunnerProgramForTest,
  addRezzedCorpIceForTest,
} from "../../test-fixtures/index-test-helpers";
import { createLookupRuntimeServices } from "./lookup-runtime-services";
import type { CardInstanceId } from "@netgrid/shared";
import { CARD_DEFINITIONS_BY_ID, CARD_DEFINITIONS } from "../../card-definitions";
import {
  cardHasNormalizedSubtype,
  cardDefinitionMatchesModifierAppliesTo,
  normalizeSubtypeLabel,
} from "../../ability-engine/card-implementation-modifiers";
import { cardImplementationForDefinitionId } from "../../card-implementations/registry";
import { installedRunnerApHardwareSource, runnerHasTrodeSet, trodeSetIgnoresSubroutine } from "../run/trode-set";
import { trashRunnerInstalledCardToHeap } from "../damage/damage-runtime-context";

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

it("uses the same ASCII subtype word contract for modifiers and lookup", () => {
  const lookup = createLookupRuntimeServices();
  const definition = CARD_DEFINITIONS_BY_ID[344]!;
  const cases = [
    [" BLACK--- ICE  2 ", "black_ice_2", true],
    ["__Black.ICE2__", "black ice2", true],
    ["ICE2", "ICE 2", false],
    [" !!! ", "", true],
    ["---", "a", false],
    ["", "__.", true],
    [" A-1 ", "_a.1_", true],
  ] as const;
  for (const [printed, requested, expected] of cases) {
    const card = { ...definition, subtypes: [printed] };
    expect(lookup.normalizeSubtypeLabel(printed)).toBe(normalizeSubtypeLabel(printed));
    expect(lookup.normalizeSubtypeLabel(requested)).toBe(normalizeSubtypeLabel(requested));
    expect(lookup.cardHasSubtype(card, requested)).toBe(expected);
    expect(cardHasNormalizedSubtype(card, requested)).toBe(expected);
    if (requested.length > 0) {
      expect(cardDefinitionMatchesModifierAppliesTo(card, {
        cardType: card.type, subtype: requested,
      })).toBe(expected);
    }
  }
  expect(lookup.cardHasSubtype({ ...definition, subtypes: [] }, "")).toBe(false);
  expect(lookup.stableSubtypeList(["---", " A..1 ", "a_1", "B", "b"])).toEqual(["", "a_1", "b"]);
});

it("classifies installed AP modifier hardware independently of copy count and resolves last departure", () => {
  const state = createGameAfterSetup({ seed: "public-installed-ap-hardware" });
  const lookup = createLookupRuntimeServices();
  const unrelated = CARD_DEFINITIONS.find(d => d.type === "hardware" &&
    cardImplementationForDefinitionId(d.id)?.runnerUtilityLongtail?.kind !== "access_point_subroutine_modifier")!;
  const install = (definitionId: number, suffix: string) => {
    // Synthetic publicly installed fixture; departure uses the actual zone owner.
    const id = `u21_hardware_${suffix}` as CardInstanceId;
    state.runner.rig.hardware.push(id);
    state.cardInstances[id] = {
      instanceId: id, definitionId, owner: "runner", controller: "runner",
      zone: { side: "runner", zone: "rig" }, faceup: true, rezzed: true,
      advancementCounters: 0, strengthModifier: 0,
    };
    return id;
  };
  const check = (source?: CardInstanceId) => {
    const expected = source !== undefined;
    const before = hashState(state);
    expect(installedRunnerApHardwareSource(state)).toBe(source);
    expect(runnerHasTrodeSet(state)).toBe(expected);
    expect(lookup.hasInstalledRunnerApDamageReducerHardware(state)).toBe(expected);
    expect(hashState(state)).toBe(before);
  };
  check();
  install(unrelated.id, "other");
  check();
  const a = install(344, "a");
  check(a);
  const b = install(344, "b");
  check(a);
  trashRunnerInstalledCardToHeap(state, a);
  check(b);
  trashRunnerInstalledCardToHeap(state, b);
  check();
  expect(state.runner.heap).toEqual(expect.arrayContaining([a, b]));
  const ap = CARD_DEFINITIONS_BY_ID[480]!;
  expect(trodeSetIgnoresSubroutine(state, ap, ap.subroutines![0]!)).toBe(false);
});
