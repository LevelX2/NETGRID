import { describe, expect, expectTypeOf, it } from "vitest";
import {
  choiceOptionPresentationForEngineKey,
  choiceOptionServerForEngineKey,
  type MatchActionSubmission,
  type OfferedChoiceOption,
  type OfferedChoiceRequirement,
  type OfferedLegalAction,
} from "./match-offer-contracts";

describe("match choice server targets", () => {
  it("projects only canonical server IDs from engine choice keys", () => {
    expect(choiceOptionServerForEngineKey("fort_r12")).toBe("r12");
    expect(choiceOptionServerForEngineKey("r1")).toBe("r1");
    expect(choiceOptionServerForEngineKey("fort_hq")).toBe("hq");
    expect(choiceOptionServerForEngineKey("new_remote")).toBe("new_remote");
    expect(choiceOptionServerForEngineKey("fort_r01")).toBeUndefined();
    expect(choiceOptionServerForEngineKey("fort_r0")).toBeUndefined();
    expect(
      choiceOptionServerForEngineKey("fort_r9007199254740992"),
    ).toBeUndefined();
  });
});

describe("numbered match offers", () => {
  it.each([
    ["bid_3", "bid", undefined],
    ["agenda_example", "card", undefined],
    ["redirect_r12", "redirect", undefined],
    ["fort_archives", undefined, "archives"],
    ["fort_new_remote", undefined, "new_remote"],
    ["fort_fort_hq", undefined, undefined],
    ["Fort_hq", undefined, undefined],
    ["unknown_option", undefined, undefined],
  ] as const)(
    "derives presentation and server target independently from %s",
    (key, presentation, server) => {
      expect(choiceOptionPresentationForEngineKey(key)).toBe(presentation);
      expect(choiceOptionServerForEngineKey(key)).toBe(server);
    },
  );

  it("keeps offer numbers, optional choice amounts and both versions in their own fields", () => {
    expectTypeOf<OfferedLegalAction["actionId"]>().toEqualTypeOf<number>();
    expectTypeOf<OfferedChoiceOption["id"]>().toEqualTypeOf<number>();
    expectTypeOf<OfferedChoiceRequirement["optionIds"]>().toEqualTypeOf<
      number[]
    >();
    expectTypeOf<MatchActionSubmission>().toMatchTypeOf<{
      matchId: string;
      clientKnownStateVersion: number;
      clientKnownMatchVersion: number;
      actionId: number;
    }>();
    expectTypeOf<
      NonNullable<MatchActionSubmission["selectedChoices"]>
    >().toMatchTypeOf<{
      choiceId: number;
      selectedOptionIds: number[];
      selectedOptionAmounts?: number[];
    }>();
  });
});
