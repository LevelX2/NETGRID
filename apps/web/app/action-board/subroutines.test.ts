import type { LegalAction, VisibleCard } from "@netgrid/shared";
import { describe, expect, it } from "vitest";
import { breakSubroutineActionTooltip } from "./subroutines";

const ice: VisibleCard = {
  instanceId: "ice",
  definitionId: 705,
  known: true,
  title: "Hourglass",
  type: "ice",
  effectiveRunQuote: {
    iceInstanceId: "ice",
    iceDefinitionId: 705,
    effectiveStrength: 4,
    subroutines: [
      {
        id: "first",
        type: "set_next_encounter_no_break_subroutines",
        textSource: { definitionId: 705, printedIndex: 0 },
      },
      {
        id: "second",
        type: "set_next_encounter_no_break_subroutines",
        textSource: { definitionId: 705, printedIndex: 1 },
      },
    ],
  },
};
const action: LegalAction = {
  actionId: "break",
  side: "runner",
  type: "break_subroutine",
  label: "Break subroutine 2",
  source: "breaker",
  timingPoint: "run.encounter_ice",
  costs: [],
  targetRequirements: [],
  visibility: "public",
  expiresAtStateVersion: 1,
  payload: { iceId: "ice", subroutineIndex: 1, subroutineId: "second" },
};

describe("break-action tooltips", () => {
  it.each(["→", "->", "[Subroutine]", "*"])(
    "groups multiline %s blocks and excludes independent rules paragraphs",
    (marker) => {
      const card = {
        ...ice,
        rulesText: [
          "When encountered, you may add “→ End the run.”",
          `${marker} Lose one action.`,
          "",
          `${marker} Choose one:`,
          "• Lose credits.",
          "• Add “→ End the run.” to the next ICE.",
          "",
          "Maintenance: 1 action + 2 credits: Remove the overload counter.",
          "",
          "(Overload: no active subroutines.)",
        ].join("\r\n"),
      };
      expect(breakSubroutineActionTooltip(action, card)).toBe(
        "Choose one: • Lose credits. • Add “→ End the run.” to the next ICE.",
      );
      expect(
        breakSubroutineActionTooltip(
          {
            ...action,
            payload: {
              ...action.payload,
              subroutineIndex: 0,
              subroutineId: "first",
            },
          },
          card,
        ),
      ).toBe("Lose one action.");
    },
  );

  it.each([
    "[Subroutine] First effect. [Subroutine] Second effect.",
    "*First effect. *Second effect.",
  ])("retains existing inline and unmarked formats: %s", (rulesText) => {
    expect(breakSubroutineActionTooltip(action, { ...ice, rulesText })).toBe(
      "Second effect.",
    );
  });

  it("diagnoses a missing printed block instead of shifting routine indexes", () => {
    const card = {
      ...ice,
      rulesText: "→ Only one routine.\n\nMaintenance: repair.",
    };
    expect(() => breakSubroutineActionTooltip(action, card)).toThrow(
      "subroutine_tooltip_printed_index_missing",
    );
    expect(
      breakSubroutineActionTooltip(
        {
          ...action,
          payload: {
            ...action.payload,
            subroutineIndex: 0,
            subroutineId: "first",
          },
        },
        card,
      ),
    ).toBe("Only one routine.");
  });
});
