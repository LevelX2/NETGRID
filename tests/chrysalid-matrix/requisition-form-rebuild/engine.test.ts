import { expect, it } from "vitest";
import {
  toCorpTurnFromRunnerMain,
  toRunnerTurnFromCorpMain,
} from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import { getPlayerView } from "../../../packages/engine/src/index";
import {
  archives,
  assertReplay,
  choose,
  hasPlay,
  opened,
  scenario,
} from "./fixture";

it("requires a successful Archives run from the current Runner turn", () => {
  const f = scenario();
  expect(hasPlay(f.state, f.source)).toBe(false);
  const success = archives(f.state);
  expect(success.runnerTurnRunHistory?.current).toContain("archives");
  expect(hasPlay(success, f.source)).toBe(true);
  assertReplay(f.state, success);
  const next = toRunnerTurnFromCorpMain(toCorpTurnFromRunnerMain(success));
  expect(hasPlay(next, f.source)).toBe(false);
});

it("caps different Forts at five; rejects same-Fort, duplicate, and stale slots", () => {
  const f = opened();
  expect(f.opened.runner.credits).toBe(f.success.runner.credits - 2);
  const choice = f.opened.pendingChoice!;
  expect(choice.maxSelections).toBe(5);
  const options = getPlayerView(f.opened, "runner").pendingChoice!.options;
  expect(getPlayerView(f.opened, "corp").pendingChoice).toBeUndefined();
  expect(
    JSON.stringify(getPlayerView(f.opened, "runner").pendingChoice),
  ).not.toContain(f.ice);
  const pair = options.filter((o) => o.metadata?.targetServerId === "r1");
  expect(pair).toHaveLength(2);
  expect(() =>
    choose(
      f.opened,
      pair.map((o) => o.id),
    ),
  ).toThrow();
  expect(() => choose(f.opened, [pair[0]!.id, pair[0]!.id])).toThrow();
  const distinct = [
    ...new Map(options.map((o) => [o.metadata?.targetServerId, o.id])).values(),
  ];
  expect(distinct).toHaveLength(6);
  expect(() => choose(f.opened, distinct)).toThrow();
  const stale = structuredClone(f.opened);
  stale.cardInstances[f.ice]!.rezzed = true;
  const ice = pair.find((o) => o.metadata?.optionKind === "ice")!;
  expect(() => choose(stale, [ice.id])).toThrow(/slot_changed|Ungültig/);
});

it("allows no selection or exact root and ICE slots without exposing their neighbours", () => {
  const f = opened();
  const options = getPlayerView(f.opened, "runner").pendingChoice!.options;
  const root = options.find((o) => o.metadata?.optionKind === "root")!;
  const rd = options.find((o) => o.metadata?.targetServerId === "rd")!;
  const after = choose(f.opened, [root.id, rd.id]);
  const review = getPlayerView(after, "runner").publicEvents.find(
    (e) => e.publicPayload.scopedFortExposureResolved === true,
  )?.publicPayload;
  expect(review?.scopedFortExposureCount).toBe(2);
  expect(review?.publicRevealDefinitionIds).toBe("1001,435");
  expect(
    getPlayerView(after, "runner").servers.find((s) => s.id === "r1")?.ice[0]
      ?.known,
  ).toBe(false);
  const zero = choose(f.opened, []);
  expect(zero.pendingChoice).toBeUndefined();
  expect(
    getPlayerView(zero, "runner").publicEvents.at(-1)?.publicPayload
      .scopedFortExposureCount,
  ).toBe(0);
  assertReplay(f.state, zero);
  assertReplay(f.state, after);
});
