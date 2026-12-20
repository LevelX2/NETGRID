import assert from "node:assert/strict";
import { isDeepStrictEqual } from "node:util";
import type { CorpStrategicInput } from "../../packages/ai/src/plans/corp-strategy-choice.ts";
import {
  centralCover,
  compareTurnEnds,
  preferEqualTurn,
} from "../../packages/ai/src/plans/corp-position-tie.ts";
import {
  compareLinearEndings,
  inspectLinearEndings,
} from "../../packages/ai/src/simulation/corp-linear-comparison.ts";
import { scoreLinearWindow } from "./corp-linear-full-evaluation.mts";

type Offer = CorpStrategicInput["alternatives"][number];
type Outlook = NonNullable<Offer["outlook"]>;
type Board = Outlook["after"];
type Entry = Parameters<typeof preferEqualTurn>[0][number];

export const tieRun = "corp-linear-tie-dev04";

function scalarPosition(b: Board) {
  return {
    cash: b.cash,
    free: b.free,
    points: b.points,
    runnerPoints: b.runnerPoints,
    clicks: b.clicks,
    overload: b.overload,
    nextTurn: b.nextTurn,
    secondTurn: b.secondTurn,
    horizon: b.horizon ?? null,
    ice: b.ice,
    activeIce: b.activeIce,
    centralLayers: b.centralLayers ?? null,
    risk: b.attack,
  };
}

export function evidenceAtExactProtectionTarget(
  outlook: Outlook,
  target: number,
) {
  // The target here is independently quoted, already net of the protection
  // reserved in free. Never price the same ICE twice or assume an unknown cost.
  const b = outlook.after;
  if (
    !Number.isSafeInteger(target) ||
    target <= 0 ||
    outlook.limited ||
    outlook.stop !== "turn_complete" ||
    b.window !== "measured" ||
    !b.attack ||
    b.free < 0
  )
    return null;
  return {
    fundsAfterProtection: b.free,
    additionalTarget: target,
    funded: b.free >= target,
  };
}

export function describeTie(input: CorpStrategicInput) {
  const observed = inspectLinearEndings(input);
  const recomputed = compareLinearEndings(
    input.context.pointsToWin,
    input.alternatives,
    0,
  );
  assert(observed?.basic.rows && recomputed.rows, "corp_tie:unmeasured");
  assert.deepEqual(
    observed.basic,
    recomputed,
    "corp_tie:public_comparators_disagree",
  );
  const baseline = scoreLinearWindow(input, false);
  const linear = scoreLinearWindow(input, true);
  assert(linear.linearApplied, "corp_tie:evaluator_abstained");
  const rows = observed.basic.rows.map((row, i) => {
    const offer = input.alternatives[i]!;
    const outlook = offer.outlook!;
    const contributions = row.components;
    assert.equal(
      Object.values(contributions).reduce((a, b) => a + b, 0),
      row.total,
    );
    assert.equal(linear.used[i], row.total);
    const before = scalarPosition(outlook.before);
    const after = scalarPosition(outlook.after);
    return {
      index: i,
      role: offer.role,
      provider: offer.provider,
      site: offer.site ?? null,
      investment: offer.investment,
      immediate: {
        credits: offer.immediate.credits,
        clicks: offer.immediate.clicks,
      },
      pricedProtection: offer.protection?.rez ?? null,
      before,
      after,
      projectionIdentical: isDeepStrictEqual(before, after),
      // Report why a visible difference can be neutral; no invented score.
      liquiditySaturated: before.free >= 2 && after.free >= 2,
      balancingContributions:
        Object.values(contributions).some((x) => x > 0) &&
        Object.values(contributions).some((x) => x < 0),
      contributions,
      B: baseline.used[i]!,
      L: row.total,
    };
  });
  return { baseline, linear, origin: observed.basic.origin, rows };
}

type TieRow = ReturnType<typeof describeTie>["rows"][number];

export function classifyTiePairs(rows: readonly TieRow[]) {
  return rows.flatMap((left, i) =>
    rows.slice(i + 1).map((right) => ({
      offers: [left.index, right.index],
      sameShownProjection: isDeepStrictEqual(left.after, right.after),
      sameWeightedContributions: isDeepStrictEqual(
        left.contributions,
        right.contributions,
      ),
      sameScore: left.L === right.L,
      differingBoardFields: (
        Object.keys(left.after) as (keyof TieRow["after"])[]
      ).filter((key) => !isDeepStrictEqual(left.after[key], right.after[key])),
      differentQuotedProtection:
        left.pricedProtection !== right.pricedProtection,
      differentInvestment: left.investment !== right.investment,
    })),
  );
}

export function tieEntries(input: CorpStrategicInput): Entry[] {
  return input.alternatives.map((option) => {
    assert(option.outlook, "corp_tie:missing_outlook");
    const cover = centralCover(option as Parameters<typeof centralCover>[0]);
    return {
      outlook: structuredClone(option.outlook) as Entry["outlook"],
      ...(cover ? { cover } : {}),
    };
  });
}

/** Reindex the entire comparison together, including the native incumbent.
 * This intentionally does not rerun offer production, plan binding or Engine. */
export function isolatedTieOrder(
  entries: readonly Entry[],
  values: readonly number[],
  reference: number,
  order: readonly number[],
) {
  assert(entries.length === values.length && order.length === values.length);
  assert.deepEqual(
    [...order].sort((a, b) => a - b),
    values.map((_, i) => i),
  );
  const options = order.map((i) => entries[i]!);
  const scores = order.map((i) => values[i]!);
  const ref = order.indexOf(reference);
  assert(ref >= 0);
  const top = Math.max(...scores);
  const byValue = scores[ref] === top ? ref : scores.indexOf(top);
  const ties: Parameters<typeof preferEqualTurn>[3] = [];
  const afterTie = preferEqualTurn(options, scores, byValue, ties);
  return {
    byValue: order[byValue]!,
    afterTie: order[afterTie]!,
    ties: ties.map((t) => ({
      ...t,
      incumbent: order[t.incumbent]!,
      challenger: order[t.challenger]!,
    })),
  };
}

export function compareNativeEndpoints(left: Entry, right: Entry) {
  let reason: string | null = null;
  const delta = compareTurnEnds(left, right, (criterion) => {
    reason = criterion;
  });
  return { reason, delta };
}
