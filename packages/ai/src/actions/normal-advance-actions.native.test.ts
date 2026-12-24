import { expect, it } from "vitest";
import { getLegalActions, getPlayerView, hashState, replayEvents } from "@netgrid/engine";
import {
  apply,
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
  const expectedSubsets = ["", f.sources[0]!, f.sources[1]!, [...f.sources].sort().join(",")];
  const chosenKey = (ids: unknown) => String(ids).split(",").filter(Boolean).sort().join(",");
  expect(variants).toHaveLength(expectedSubsets.length);
  expect(new Set(variants.map(a => chosenKey(a.payload?.normalAdvanceSelectedSourceIds))))
    .toEqual(new Set(expectedSubsets));
  expect(variants.every(a => a.source === f.target)).toBe(true);
  const deferred = view.legalActions.find(
    (a) =>
      a.type === "advance_card" &&
      a.source === f.target &&
      a.payload?.normalAdvanceSelectedSourceIds === undefined,
  )!;
  const input = nativeInput(f.state, "corp");
  for (const actions of [input.legalActions, input.playerView.legalActions]) {
    const deferredOffer = actions.find((a) => a.actionId === deferred.actionId);
    expect(deferredOffer?.source).toBe(f.target);
    expect(deferredOffer?.expiresAtStateVersion).toBe(f.state.stateVersion);
    expect(
      actions.some((a) =>
        variants.some((variant) => variant.actionId === a.actionId),
      ),
    ).toBe(false);
  }
  const freshView = getPlayerView(f.state, "corp");
  expect(new Set(freshView.legalActions.filter(a => a.payload?.normalAdvanceSelectedSourceIds !== undefined)
    .map(a => chosenKey(a.payload?.normalAdvanceSelectedSourceIds)))).toEqual(new Set(expectedSubsets));

  const before = structuredClone(f.state);
  const markerBefore = before.cardInstances[f.target]!.advancementCounters;
  const offered = input.legalActions.find(a => a.actionId === deferred.actionId)!;
  let next = apply(f.state, offered);
  expect(next.cardInstances[f.target]!.advancementCounters).toBe(markerBefore + 1);
  expect(next.corp.credits).toBe(before.corp.credits - 1);
  expect(next.corp.clicks).toBe(before.corp.clicks - 1);
  const firstSource = next.pendingChoice?.sourceCardInstanceId;
  expect(f.sources).toContain(firstSource);
  const firstChoice = next.pendingChoice!;
  const firstOffer = getLegalActions(next,"corp").find(a => a.type === "resolve_choice")!;
  next = apply(next, firstOffer, {choiceId:firstChoice.choiceId, selectedOptionIds:["pay"]});
  expect(next.cardInstances[f.target]!.advancementCounters).toBe(markerBefore + 2);
  expect(next.corp.credits).toBe(before.corp.credits - 3);
  const secondSource = next.pendingChoice?.sourceCardInstanceId;
  expect(f.sources).toContain(secondSource);
  expect(secondSource).not.toBe(firstSource);
  const secondChoice = next.pendingChoice!;
  const secondOffer = getLegalActions(next,"corp").find(a => a.type === "resolve_choice")!;
  next = apply(next, secondOffer, {choiceId:secondChoice.choiceId, selectedOptionIds:["decline"]});
  expect(next.cardInstances[f.target]!.advancementCounters).toBe(markerBefore + 2);
  expect(next.corp.credits).toBe(before.corp.credits - 3);
  expect(next.corp.clicks).toBe(before.corp.clicks - 1);
  expect(next.pendingChoice).toBeUndefined();
  const replay = replayEvents(before,next.eventLog.slice(before.eventLog.length));
  expect(replay.ok).toBe(true);
  if(replay.ok) expect(hashState(replay.state)).toBe(hashState(next));
});

it("rejects an incomplete deferred offer rather than substituting a preselected payment", () => {
  const f = fixture(1);
  const variants = getPlayerView(f.state, "corp").legalActions.filter(
    (a) => a.payload?.normalAdvanceSelectedSourceIds !== undefined,
  );
  expect(() => deferredNormalAdvanceActions(variants)).toThrow(
    "normal_advance_deferred_offer_missing",
  );
  const actualDeferred = getPlayerView(f.state, "corp").legalActions.find(
    a => a.type === "advance_card" && a.source === f.target &&
      a.payload?.normalAdvanceSelectedSourceIds === undefined,
  )!;
  expect(() => deferredNormalAdvanceActions([
    ...variants, {...actualDeferred, source: "other-agenda-instance"},
  ])).toThrow("normal_advance_deferred_offer_missing");
});
