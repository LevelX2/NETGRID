import { expect } from "vitest";
import type { GameState } from "@netgrid/shared";
import { getPlayerView } from "../../index";

export function expectRunnerSearchVisibility(open: GameState) {
  const selections = (
    options: NonNullable<typeof open.pendingChoice>["options"],
  ) =>
    options.map(({ id, value, label, selectable }) => ({
      id,
      value,
      label,
      selectable,
    }));
  expect(
    selections(getPlayerView(open, "runner").pendingChoice!.options),
  ).toEqual(selections(open.pendingChoice!.options));
  expect(getPlayerView(open, "corp").pendingChoice).toBeUndefined();
  expect(
    getPlayerView(open, "corp", { publicTable: true }).pendingChoice,
  ).toBeUndefined();
}
