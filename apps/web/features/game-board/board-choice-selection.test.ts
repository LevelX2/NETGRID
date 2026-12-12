import { it, expect } from "vitest";
import { reconcileBoardSelection } from "./board-choice-selection";
it("preserves selection order and drops options that are no longer offered", () => {
  const selected = {
    choiceId: "choice",
    selectedOptionIds: ["last", "removed", "first"],
  };
  expect(
    reconcileBoardSelection(selected, "choice", new Set(["first", "last"]))
      ?.selectedOptionIds,
  ).toEqual(["last", "first"]);
});
it("does not transfer selections when an offer ends or the identifier type changes", () => {
  const selected = { choiceId: "choice", selectedOptionIds: ["1"] };
  expect(reconcileBoardSelection(selected, undefined, new Set())).toBeNull();
  expect(
    reconcileBoardSelection(selected, "choice", new Set([1]))
      ?.selectedOptionIds,
  ).toEqual([]);
  expect(
    reconcileBoardSelection(selected, "new", new Set(["1"]))?.selectedOptionIds,
  ).toEqual([]);
});
