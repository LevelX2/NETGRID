import assert from "node:assert/strict";
import { test } from "node:test";
import type { CorpPositionOutlook } from "../../packages/ai/src/plans/corp-position-search.ts";
import { compareLinearEndings } from "../../packages/ai/src/simulation/corp-linear-comparison.ts";
import {
  compareNativeEndpoints,
  evidenceAtExactProtectionTarget,
  isolatedTieOrder,
} from "./corp-linear-tie.mts";

const risk = {
  hq: 1,
  rd: 0.5,
  remote: 0,
  rez: 2,
  maximum: 0,
  exposure: 0,
  terminal: false,
};
const start: CorpPositionOutlook["before"] = {
  points: 0,
  runnerPoints: 2,
  cash: 5,
  free: 3,
  clicks: 1,
  agendas: 0,
  progress: 0,
  nextTurn: 0,
  secondTurn: 0,
  ice: 1,
  activeIce: 1,
  pressureHQ: 0,
  overload: 0,
  attack: risk,
  window: "measured",
  futureBudget: true,
  horizon: { draws: 8, nextPoints: 0, secondPoints: 0 },
};
const outlook = (
  after: Partial<CorpPositionOutlook["after"]> = {},
): CorpPositionOutlook => ({
  before: start,
  after: { ...start, clicks: 0, ...after },
  steps: [],
  unlocked: [],
  nodes: 1,
  limited: false,
  stop: "turn_complete",
});
const offer = (o: CorpPositionOutlook) => ({
  role: "defense" as const,
  provider: "defense" as const,
  outlook: o,
});

test("different visible cash and central access can leave every consumed linear term equal", () => {
  const funded = outlook({ cash: 7, free: 5 });
  const cheapIce = outlook({
    cash: 4,
    free: 2,
    ice: 2,
    attack: { ...risk, hq: 0.25 },
  });
  const result = compareLinearEndings(7, [offer(funded), offer(cheapIce)], 0);
  assert(result.rows);
  const [a, b] = result.rows;
  assert.equal(a?.total, -3);
  assert.equal(b?.total, -3);
  assert.deepEqual(a?.components, b?.components);
  assert.equal(a?.components.liquidity, 0);
  assert.equal(a?.components.exposure, 0);
  // There are no exposed agenda points here. Central visit probability alone
  // is not a native tie criterion for two offers without the exact cover binding.
  assert.deepEqual(
    compareNativeEndpoints({ outlook: cheapIce }, { outlook: funded }),
    { reason: "equal", delta: 0 },
  );
});

test("known risk or a real reserve transition can already separate equal-looking offers", () => {
  const exposed = outlook({
    cash: 3,
    free: 1,
    attack: { ...risk, exposure: 1, maximum: 1 },
  });
  const safe = outlook({ cash: 4, free: 2 });
  const result = compareLinearEndings(7, [offer(exposed), offer(safe)], 0);
  assert(result.rows);
  const [bad, good] = result.rows;
  assert.equal(bad?.components.liquidity, -1);
  assert.equal(bad?.components.exposure, -13);
  assert.equal(good?.components.liquidity, 0);
  assert.equal(good?.components.exposure, 0);
  assert.equal(
    compareNativeEndpoints({ outlook: safe }, { outlook: exposed }).reason,
    "maximum_risk",
  );
});

test("an independent exact payable threshold separates funds after protection; missing projection cannot", () => {
  const three = outlook({ cash: 5, free: 3 }),
    four = outlook({ cash: 6, free: 4 });
  assert.equal(evidenceAtExactProtectionTarget(three, 4)?.funded, false);
  assert.equal(evidenceAtExactProtectionTarget(four, 4)?.funded, true);
  assert.equal(evidenceAtExactProtectionTarget(three, 3)?.funded, true);
  assert.equal(evidenceAtExactProtectionTarget(four, 3)?.funded, true);
  assert.equal(evidenceAtExactProtectionTarget(four, 0), null);
  assert.equal(
    evidenceAtExactProtectionTarget({ ...four, limited: true }, 4),
    null,
  );
  assert.equal(
    evidenceAtExactProtectionTarget(outlook({ attack: null }), 4),
    null,
  );
});

test("equal native consequences keep the bound incumbent on an index permutation", () => {
  const entries = [1, 2, 3, 4].map((free) => ({ outlook: outlook({ free }) }));
  const scores = [-3, -3, -3, -3];
  for (const order of [
    [0, 1, 2, 3],
    [3, 2, 1, 0],
    [1, 0, 3, 2],
  ]) {
    const verdict = isolatedTieOrder(entries, scores, 2, order);
    assert.equal(verdict.byValue, 2);
    assert.equal(verdict.afterTie, 2);
    assert(verdict.ties.every((t) => t.criterion === "equal"));
  }
  assert.throws(() => isolatedTieOrder(entries, scores, 2, [0, 0, 1, 2]));
});

test("below-max incumbency falls back to the first tied best entry, not a secretly preferred ICE", () => {
  const entries = [6, 6, 8, 7].map((free) => ({ outlook: outlook({ free }) }));
  const scores = [2, 2, -2, -3];
  assert.equal(isolatedTieOrder(entries, scores, 2, [0, 1, 2, 3]).afterTie, 0);
  assert.equal(isolatedTieOrder(entries, scores, 2, [1, 0, 3, 2]).afterTie, 1);
});
