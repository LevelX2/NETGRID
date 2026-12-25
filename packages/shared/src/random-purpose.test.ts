import { describe, expect, it } from "vitest";
import {
  RandomPurposeCode,
  isRandomDrawRecord,
  isRandomCursor,
  isRandomHistory,
  isRandomPurpose,
  randomContextFingerprint,
  serializeRandomPurpose,
  type RandomPurpose,
} from "./index";

describe("compact random purposes", () => {
  it("assigns each deterministic random purpose its own wire code", () => {
    const codes = Object.values(RandomPurposeCode);
    expect(new Set(codes).size).toBe(codes.length);
    // Replay wire IDs are immutable protocol assignments, not a count.
    // New purposes may be added without altering any existing assignment.
    expect(RandomPurposeCode).toMatchObject({
      SetupRunnerShuffle: 1,
      SetupCorpShuffle: 2,
      SetupRunnerDraw: 3,
      SetupCorpDraw: 4,
      MulliganRunnerShuffle: 5,
      MulliganCorpShuffle: 6,
      MulliganRunnerDraw: 7,
      MulliganCorpDraw: 8,
      HqAccess: 9,
      HqMultiaccess: 10,
      DamageSelection: 11,
      ProgramProbe: 12,
      TagDamageDie: 13,
      VirusInstallDie: 14,
      IceEncounterDie: 15,
      PrintedRandomDamageDie: 16,
      RewindEncounterDie: 17,
      PassedIceDie: 18,
      PostEncounterDie: 19,
      BreakerRandomDie: 20,
      DiceLoopInitial: 21,
      DiceLoopFollowup: 22,
      ThreeDice: 23,
      VirusCorpStartDie: 24,
      VirusRunnerStartDie: 25,
      SatelliteMonitorDie: 26,
      RunnerStartEffectDie: 27,
      TurnStartActionDie: 28,
      RunStartStrengthDie: 29,
      RunnerFullRecycle: 30,
      ReschedulerShuffle: 31,
      AgendaFullRecycle: 32,
      AgendaHqShuffle: 33,
      CorpCardIntoRd: 34,
      RevealRdUntilAgendaShuffle: 35,
      ArchivesIntoRdShuffle: 36,
      TestSpinReturnShuffle: 37,
      TestSpinInstallShuffle: 38,
      RevealedProgramInstalledShuffle: 39,
      RevealedProgramEmptyShuffle: 40,
      StackProgramInstallShuffle: 41,
      StackShowEmptyShuffle: 42,
      StackShowInstallShuffle: 43,
      TemporaryProgramInstallShuffle: 44,
      StackSearchShuffle: 45,
      StackToGripShuffle: 46,
      TopFiveShuffle: 47,
      TopMatchingShuffle: 48,
      PaidStackInstallShuffle: 49,
      EmptyGripSearchShuffle: 50,
      ImplementationHqDiscard: 51,
      HiddenResourceHqDiscard: 52,
      VirusHqDiscard: 53,
      ForcedActionGripSelection: 54,
      BoardwalkHqSelection: 55,
      SuccessfulRunGripShuffle: 56,
      AiTurnPlanSelection: 60,
      IceInstallSelection: 61,
      TraceBidSelection: 62,
      PrintedDieReward: 63,
      CorpUpgradeExchangeShuffle: 64,
      RunnerStrengthBoostDie: 65,
      PrintedCounterThresholdEndRunDie: 66,
      CorpShuffleAfterRunnerRdInspection: 67,
      RunnerPileShuffle: 68,
      CorpLicenseArchivesShuffle: 69,
      RunnerStackRecallShuffle: 70,
      MurphyProgramDie: 71,
      ResourceControlDrawDie: 72,
      LocalInstallDie: 73,
      CyberPsychosisRunDie: 74,
      FortLastIceLoopDie: 75,
      RunnerStrengthBoundPassDie: 76,
      TraceBaseLinkDie: 77,
      RunnerEndProgramReturnDie: 78,
      PaidRezEncounterRunEndDie: 79,
      PrintedRandomOtherFort: 80,
      PaidMaintenanceHqDiscard: 81,
      PaidMaintenanceRdShuffle: 82,
      StoredAccessTrashGripRedraw: 83,
    });
  });

  const validPurposes: RandomPurpose[] = [
    [1],
    [10, 7, 0],
    [11, 0, ["s", 7, "c2", ["p", 433, 0]], 2, 0],
    [11, 1, ["c", 433, "c2"], 1, 0],
    [11, 2, ["g", 1], 1, 0],
    [28, 0, 433, 9, "c2"],
    [41, 9],
    [51, 433, 0],
    [60, 1, 9, 0xffffffff],
    [61, 9, 0],
    [62, 0, 0, 8, 9, 0],
    [62, 0, 1, 0, 9, 0],
    [65, 9, "c1", "c2"],
    [66, 9, "c1", 0],
    [RandomPurposeCode.RunnerStackRecallShuffle, 433, 9],
    [RandomPurposeCode.MurphyProgramDie, "c1", 9, 1],
    [RandomPurposeCode.TraceBaseLinkDie, 1, 433, "c1"],
    [RandomPurposeCode.RunnerEndProgramReturnDie, 433, 9, "c1"],
  ];
  it.each(validPurposes.map((purpose) => ({ purpose })))(
    "validates and serializes $purpose",
    ({ purpose }) => {
      expect(isRandomPurpose(purpose)).toBe(true);
      expect(JSON.parse(serializeRandomPurpose(purpose))).toEqual(purpose);
    },
  );

  it.each(
    [
      "setup.shuffle.runner.start_stack",
      1,
      [],
      [0],
      [1, "extra"],
      [10, 0, 0],
      [10, 7, -1],
      [10, 7, 0.5],
      [10, 7, Number.MAX_SAFE_INTEGER + 1],
      [11, 3, ["g", 1], 1, 0],
      [11, 0, "subroutine:433:legacy", 1, 0],
      [11, 0, ["s", 7, "c2", ["p", 433, -1]], 1, 0],
      [11, 0, ["c", 0], 1, 0],
      [14, 433, 9, "", 0],
      [23, 433, 0],
      [23, 433, 4],
      [28, 2, 433, 9, "c2"],
      [60, 0, 9, 0x100000000],
      [61, 9, NaN],
      [62, 0, 0, 0, 9, 0],
      [62, 0, 1, 8, 9, 0],
      [65, 0, "c1", "c2"],
      [65, 9, "", "c2"],
      [65, 9, "c1"],
      [65, 9, "c1", "c2", 3],
      [66, 9, "c1", -1],
      [66, 9, "", 0],
    ].map((value) => ({ value })),
  )("rejects an invalid tuple $value", ({ value }) => {
    expect(isRandomPurpose(value)).toBe(false);
  });

  it("keeps the Engine and AI cursor domains distinct", () => {
    const draw = {
      counter: 0,
      purpose: [60, 0, 9, 42],
      value: 0.5,
      domain: "ai_turn_plan_selection",
    };
    expect(isRandomDrawRecord(draw, "ai_turn_plan_selection")).toBe(true);
    expect(isRandomDrawRecord(draw, "engine")).toBe(false);
    expect(isRandomCursor(0, [], "engine")).toBe(true);
    expect(isRandomCursor(1, [draw], "ai_turn_plan_selection")).toBe(true);
    expect(isRandomCursor(1, [draw], "engine")).toBe(false);
    expect(isRandomCursor(2, [draw], "ai_turn_plan_selection")).toBe(false);
    expect(isRandomCursor(1, [{ ...draw, value: 1 }], "ai_turn_plan_selection")).toBe(false);
    expect(isRandomHistory(1, [draw], "ai_turn_plan_selection")).toBe(true);
    expect(isRandomHistory(1, [draw], "engine")).toBe(false);
    const engineDraw = {
      counter: 0,
      purpose: [RandomPurposeCode.HqAccess],
      value: 0.5,
    };
    expect(isRandomDrawRecord(engineDraw, "engine")).toBe(true);
    expect(isRandomDrawRecord(engineDraw, "ai_turn_plan_selection")).toBe(
      false,
    );
    expect(isRandomHistory(1, [engineDraw], "engine")).toBe(true);
    // Even a well-formed record and purpose cannot enter the wrong history.
    expect(
      isRandomHistory(
        1,
        [{ ...engineDraw, domain: "ai_turn_plan_selection" }],
        "ai_turn_plan_selection",
      ),
    ).toBe(false);
    expect(
      isRandomHistory(
        1,
        [{ ...draw, domain: "engine" }],
        "ai_turn_plan_selection",
      ),
    ).toBe(false);
    const traceBid = {
      counter: 0,
      purpose: [RandomPurposeCode.TraceBidSelection, 0, 0, 8, 9, 0],
      value: 0.5,
    };
    expect(isRandomDrawRecord(traceBid, "engine")).toBe(true);
    expect(isRandomDrawRecord(traceBid, "ai_turn_plan_selection")).toBe(true);
    expect(
      isRandomHistory(
        1,
        [{ ...traceBid, domain: "ai_turn_plan_selection" }],
        "ai_turn_plan_selection",
      ),
    ).toBe(true);

    expect(
      isRandomHistory(1, [{ ...draw, counter: 1 }], "ai_turn_plan_selection"),
    ).toBe(false);
    expect(isRandomHistory(2, [draw], "ai_turn_plan_selection")).toBe(false);
    expect(isRandomHistory(0, undefined, "ai_turn_plan_selection")).toBe(false);
    expect(isRandomHistory(0, [], "engine")).toBe(true);
    for (const value of [-1, 1, Infinity, NaN])
      expect(
        isRandomDrawRecord({ ...draw, value }, "ai_turn_plan_selection"),
      ).toBe(false);
  });

  it.each(
    (["engine", "ai_turn_plan_selection"] as const).flatMap((domain) =>
      [0, 1, 2].map((missingIndex) => ({ domain, missingIndex })),
    ),
  )(
    "rejects a missing $domain record at index $missingIndex",
    ({ domain, missingIndex }) => {
      const purpose: RandomPurpose = domain === "engine" ? [9] : [60, 0, 0, 0];
      const records = Array.from({ length: 3 }, (_, counter) => ({
        counter,
        purpose,
        value: 0.5,
        ...(domain === "ai_turn_plan_selection" ? { domain } : {}),
      }));
      expect(isRandomHistory(3, records, domain)).toBe(true);
      delete records[missingIndex];
      expect(isRandomCursor(3, records, domain)).toBe(missingIndex !== 2);
      expect(isRandomHistory(3, records, domain)).toBe(false);
    },
  );

  it("binds private quote contexts with an unambiguous fixed-width fingerprint", () => {
    expect(randomContextFingerprint(["a:b", "c"])).not.toBe(
      randomContextFingerprint(["a", "b:c"]),
    );
    expect(randomContextFingerprint(["a", 1])).not.toBe(
      randomContextFingerprint(["a", "1"]),
    );
    expect(randomContextFingerprint(["a", 1])).toBe(
      randomContextFingerprint(["a", 1]),
    );
    expect(randomContextFingerprint(["a", 1])).toBeGreaterThanOrEqual(0);
    expect(randomContextFingerprint(["a", 1])).toBeLessThanOrEqual(0xffffffff);
  });
});
