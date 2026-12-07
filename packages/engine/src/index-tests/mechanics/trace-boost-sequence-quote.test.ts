import { expect, it } from "vitest";
import { getPlayerView, buildMatchPlayerOffer, hashState } from "../../index";
import {
  main,
  startAgenda,
  select,
  replayMatches,
} from "../../../../../tests/maintenance-window/direction-finding-hub/fixture";
import { scoreCorpAgendaForTest } from "../../test-fixtures/mechanic-smoke-fixtures";

it("quotes the captured sequence through the same payment owner as real optional boosts", () => {
  const f = startAgenda(main(3)),
    before = hashState(f.state),
    q = getPlayerView(f.state, "corp").trace!.startBoostQuote!;
  expect(q.sequence).toMatchObject({
    complete: true,
    baseAfterAllBoosts: q.baseBefore + 9,
    baseAfterRemainingBoosts: q.baseBefore + 6,
  });
  expect(
    getPlayerView(f.state, "runner").trace!.startBoostQuote,
  ).toBeUndefined();
  expect(
    JSON.stringify(buildMatchPlayerOffer(getPlayerView(f.state, "corp"))),
  ).not.toContain("startBoostQuote");
  expect(hashState(f.state)).toBe(before);
  let state = f.state;
  for (let n = 0; n < 3; n++) state = select(state, "boost");
  expect(state.trace?.baseStrengthBonus).toBe(9);
  expect(f.sources.every((id) => state.cardInstances[id]!.maintenance)).toBe(
    true,
  );
  replayMatches(f.initial, state);
});

it("keeps a source-cost reward response explicitly unknown without asserted sequence totals", () => {
  const f = main(2);
  scoreCorpAgendaForTest(f.state, 638);
  const started = startAgenda(f),
    before = hashState(started.state);
  expect(
    getPlayerView(started.state, "corp").trace!.startBoostQuote!.sequence,
  ).toEqual({ complete: false, reason: "source_cost_response_required" });
  expect(hashState(started.state)).toBe(before);
});
