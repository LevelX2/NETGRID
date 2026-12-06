import { expect, it } from "vitest";
import { getPlayerView } from "@netgrid/engine";
import {
  fixture,
  nativeInput,
} from "../../../../tests/maintenance-window/prefabrication-line/fixture";
import { deferredNormalAdvanceActions } from "./normal-advance-actions";

it("keeps the existing post-marker domain choices before DTO sanitization and planning fingerprints", () => {
  const f = fixture(2);
  const view = getPlayerView(f.state, "corp");
  const variants = view.legalActions.filter(
    (a) => a.payload?.normalAdvanceSelectedSourceIds !== undefined,
  );
  expect(variants).toHaveLength(4);
  const deferred = view.legalActions.find(
    (a) =>
      a.type === "advance_card" &&
      a.source === f.target &&
      a.payload?.normalAdvanceSelectedSourceIds === undefined,
  )!;
  const input = nativeInput(f.state, "corp");
  for (const actions of [input.legalActions, input.playerView.legalActions]) {
    expect(actions.some((a) => a.actionId === deferred.actionId)).toBe(true);
    expect(
      actions.some((a) =>
        variants.some((variant) => variant.actionId === a.actionId),
      ),
    ).toBe(false);
  }
  expect(view.legalActions).toContain(variants[0]);
});

it("rejects an incomplete deferred offer rather than substituting a preselected payment", () => {
  const f = fixture(1);
  const variants = getPlayerView(f.state, "corp").legalActions.filter(
    (a) => a.payload?.normalAdvanceSelectedSourceIds !== undefined,
  );
  expect(() => deferredNormalAdvanceActions(variants)).toThrow(
    "normal_advance_deferred_offer_missing",
  );
});
