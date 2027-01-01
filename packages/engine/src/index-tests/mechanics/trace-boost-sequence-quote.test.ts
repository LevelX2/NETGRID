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

it("keeps all public automatic-success projections aligned with the currently face-up installed source", () => {
  // Native trace opening; the following copies and visibility transitions are
  // deliberately synthetic projection cases, not played installation actions.
  const opened = startAgenda(main(2)).state;
  const source = Object.values(opened.cardInstances).find((card) => card.definitionId === 48)!;
  const a = "u55-a", z = "u55-z";
  const probe = structuredClone(opened);
  const added = (id: string, definitionId: number, faceup: boolean) => {
    probe.runner.rig.resources.push(id);
    probe.cardInstances[id] = {
      ...source, instanceId: id, definitionId,
      zone: { side: "runner", zone: "rig" },
      faceup, rezzed: faceup,
    };
  };
  const check = (automatic: boolean) => {
    const before = hashState(probe);
    const corp = getPlayerView(probe, "corp").trace!;
    const runner = getPlayerView(probe, "runner").trace!;
    expect(corp.startBoostQuote?.automaticSuccess).toBe(automatic);
    expect(runner.startBoostQuote).toBeUndefined();
    expect(hashState(probe)).toBe(before);
    const original = probe.trace!.successEffect;
    for (const [effect, expected] of [
      [{ type: "add_tags_and_lose_credits", tagAmount: 1, creditAmount: 3 }, "automatic_success_bounded_credit_loss"],
      [{ type: "add_tag", amount: 1 }, "automatic_success_fixed_effect"],
    ] as const) {
      probe.trace!.successEffect = effect;
      const snapshot = hashState(probe);
      for (const side of ["corp", "runner"] as const) {
        const view = getPlayerView(probe, side).trace!;
        if (automatic) expect(view.bidEffect).toBe(expected);
        else expect(view.bidEffect).not.toBe(expected);
      }
      expect(hashState(probe)).toBe(snapshot);
    }
    probe.trace!.successEffect = original;
  };
  check(false);
  added(z, 48, false);
  check(false);
  probe.cardInstances[z]!.faceup = true;
  probe.cardInstances[z]!.rezzed = true;
  check(true);
  added(a, 48, false);
  check(true);
  probe.cardInstances[a]!.faceup = true;
  probe.cardInstances[a]!.rezzed = true;
  check(true);
  // Remove the lexicographically first source, then the remaining source.
  probe.runner.rig.resources = probe.runner.rig.resources.filter((id) => id !== a);
  delete probe.cardInstances[a];
  check(true);
  probe.runner.rig.resources = probe.runner.rig.resources.filter((id) => id !== z);
  delete probe.cardInstances[z];
  check(false);
  // Genuinely concealed twins must not change public projection; owner's
  // identity knowledge is allowed, but not the common public certification.
  added(a, 50, false);
  check(false);
  const hiddenCorp = getPlayerView(probe, "corp");
  const hiddenRunnerTrace = getPlayerView(probe, "runner").trace;
  probe.cardInstances[a]!.definitionId = 54;
  check(false);
  expect(getPlayerView(probe, "corp")).toEqual(hiddenCorp);
  expect(getPlayerView(probe, "runner").trace).toEqual(hiddenRunnerTrace);
});
