import assert from "node:assert/strict";
import type { CorpStrategicInput } from "../../packages/ai/src/plans/corp-strategy-choice.ts";
import type { LinearWindowScore } from "./corp-linear-full-evaluation.mts";

const allowed = new Set(["score", "remote", "defense", "economy"]);
type Offer = CorpStrategicInput["alternatives"][number];
type Issue =
  | "role_scope"
  | "provider_scope"
  | "missing_outlook"
  | "limited_search"
  | "unknown_draw"
  | "information_boundary"
  | "outside_forecast"
  | "pending_resolution"
  | "projection_unavailable"
  | "depth_limit"
  | "other_unfinished"
  | "terminal"
  | "missing_attack"
  | "unmeasured_window"
  | "negative_free"
  | "future_budget"
  | "missing_horizon"
  | "zero_draw_horizon";
type Gate = "single" | "outside_portfolio";
type OfferGaps = {
  index: number;
  role: string;
  provider: string;
  stop: string | null;
  issues: Issue[];
  checks:
    | "no_preview"
    | "endpoint_not_reached"
    | "endpoint_incomplete"
    | "endpoint_checked";
};

function observeOffer(offer: Offer, index: number, target: number): OfferGaps {
  const { role, provider, outlook } = offer;
  const issues: Issue[] = [];
  if (!allowed.has(role)) issues.push("role_scope");
  if (!allowed.has(provider)) issues.push("provider_scope");
  const row: OfferGaps = {
    index,
    role,
    provider,
    stop: null,
    issues,
    checks: "no_preview",
  };
  if (!outlook) {
    issues.push("missing_outlook");
    return row;
  }
  row.stop = outlook.stop;
  if (outlook.limited) issues.push("limited_search");
  const after = outlook.after;
  if (
    outlook.stop === "game_over" ||
    after.points >= target ||
    after.runnerPoints >= target
  ) {
    issues.push("terminal");
    row.checks = "endpoint_not_reached";
    return row;
  }
  if (outlook.stop !== "turn_complete") {
    switch (outlook.stop) {
      case "information_boundary":
        issues.push(
          !outlook.steps.length && offer.forecast.steps[0]?.use === "draw_card"
            ? "unknown_draw"
            : "information_boundary",
        );
        break;
      case "outside_forecast":
      case "pending_resolution":
      case "depth_limit":
        issues.push(outlook.stop);
        break;
      case "invalid_action_binding":
      case "native_action_rejected":
        issues.push("projection_unavailable");
        break;
      case "budget":
        if (!outlook.limited) issues.push("projection_unavailable");
        break;
      default:
        issues.push("other_unfinished");
    }
    row.checks = "endpoint_not_reached";
    return row;
  }
  if (!after.attack) issues.push("missing_attack");
  if (after.window !== "measured") issues.push("unmeasured_window");
  if (after.free < 0) issues.push("negative_free");
  // Later conditions are only diagnostic at a verified measured endpoint.
  if (!after.attack || after.window !== "measured" || after.free < 0) {
    row.checks = "endpoint_incomplete";
    return row;
  }
  row.checks = "endpoint_checked";
  if (!after.futureBudget) issues.push("future_budget");
  if (!after.horizon) issues.push("missing_horizon");
  else if (!after.horizon.draws) issues.push("zero_draw_horizon");
  return row;
}

function firstReason(rows: OfferGaps[], gate: Gate | null) {
  if (gate) return gate;
  if (
    rows.some(
      (r) =>
        r.issues.includes("role_scope") || r.issues.includes("provider_scope"),
    )
  )
    return "outside_scope";
  for (const r of rows) {
    const x = new Set(r.issues);
    if (x.has("missing_outlook")) return "missing_outlook";
    if (x.has("limited_search")) return "limited";
    if (x.has("terminal")) return "terminal";
    if (
      x.has("unknown_draw") ||
      x.has("information_boundary") ||
      x.has("other_unfinished") ||
      x.has("outside_forecast") ||
      x.has("pending_resolution") ||
      x.has("projection_unavailable") ||
      x.has("depth_limit") ||
      x.has("missing_attack") ||
      x.has("unmeasured_window") ||
      x.has("negative_free")
    )
      return "incomplete";
    if (
      x.has("future_budget") ||
      x.has("missing_horizon") ||
      x.has("zero_draw_horizon")
    )
      return "missing_horizon";
  }
  return null;
}

function relation(a: number, b: number) {
  return a === b ? 0 : a > b ? 1 : -1;
}

function compareRanking(score: LinearWindowScore) {
  let reversedPairs = 0,
    tieChanges = 0,
    gapChangedPairs = 0;
  const { reference, used } = score;
  for (let i = 0; i < reference.length; i++) {
    for (let j = i + 1; j < reference.length; j++) {
      const r = relation(reference[i]!, reference[j]!);
      const u = relation(used[i]!, used[j]!);
      if (r !== u && r !== 0 && u !== 0) reversedPairs++;
      if ((r === 0) !== (u === 0)) tieChanges++;
      if (reference[i]! - reference[j]! !== used[i]! - used[j]!)
        gapChangedPairs++;
    }
  }
  return { reversedPairs, tieChanges, gapChangedPairs };
}

// Read only fields supplied to the evaluator before execution. No result or
// chosen index enters this computation. Unoffered/future alternatives are not fitted.
export function observeLinearGaps(
  input: CorpStrategicInput,
  score: LinearWindowScore,
) {
  const count = input.alternatives.length;
  assert(
    score.reference.length === count &&
      score.used.length === count &&
      score.reference.every(Number.isFinite) &&
      score.used.every(Number.isFinite),
    "corp_linear_gaps:score_shape",
  );
  const gate = !input.portfolio
    ? "outside_portfolio"
    : count < 2
      ? "single"
      : null;
  const rows =
    gate === "outside_portfolio"
      ? []
      : input.alternatives.map((offer, i) =>
          observeOffer(offer, i, input.context.pointsToWin),
        );
  assert.equal(
    firstReason(rows, gate),
    score.reason,
    "corp_linear_gaps:official_reason",
  );
  assert.equal(
    score.linearApplied,
    score.reason === null,
    "corp_linear_gaps:application",
  );
  if (!score.linearApplied)
    assert.deepEqual(
      score.used,
      score.reference,
      "corp_linear_gaps:whole_reference",
    );
  const issues = [
    ...new Set([...(gate ? [gate] : []), ...rows.flatMap((r) => r.issues)]),
  ].sort();
  return {
    firstReason: score.reason,
    gate,
    rows,
    issues,
    ranking: score.linearApplied ? compareRanking(score) : null,
  };
}
export type GapObservation = ReturnType<typeof observeLinearGaps>;
export type GapReceipt = {
  index: number;
  inputHash: string;
  offerHash: string;
  firstReason: LinearWindowScore["reason"];
};
export type BoundGaps = GapReceipt & { observation: GapObservation };

// Called only after the baseline runner checked the applied command binding.
export function summarizeLinearGaps(
  observed: readonly BoundGaps[],
  receipts: readonly GapReceipt[],
) {
  assert.equal(
    observed.length,
    receipts.length,
    "corp_linear_gaps:receipt_count",
  );
  const seen = new Set<number>();
  const causeCounts: Record<string, { alone: number; together: number }> =
    Object.create(null);
  const combinations: Record<string, number> = Object.create(null);
  const reasons: Record<string, number> = Object.create(null);
  let complete = 0;
  const rows = observed.map((x, i) => {
    const receipt = receipts[i]!;
    assert(
      Number.isSafeInteger(x.index) && x.index >= 0 && !seen.has(x.index),
      "corp_linear_gaps:receipt_index",
    );
    seen.add(x.index);
    for (const key of [
      "index",
      "inputHash",
      "offerHash",
      "firstReason",
    ] as const)
      assert.equal(x[key], receipt[key], "corp_linear_gaps:receipt_" + key);
    assert(
      /^[a-f0-9]{64}$/.test(x.inputHash) && /^[a-f0-9]{64}$/.test(x.offerHash),
      "corp_linear_gaps:receipt_digest",
    );
    assert.equal(
      x.firstReason,
      x.observation.firstReason,
      "corp_linear_gaps:observation_reason",
    );
    const { issues } = x.observation;
    if (x.firstReason === null) complete++;
    else {
      reasons[x.firstReason] = (reasons[x.firstReason] ?? 0) + 1;
      assert(issues.length > 0, "corp_linear_gaps:unexplained_abstention");
      const key = issues.join("+");
      combinations[key] = (combinations[key] ?? 0) + 1;
      for (const reason of issues) {
        const c = (causeCounts[reason] ??= { alone: 0, together: 0 });
        c[issues.length === 1 ? "alone" : "together"]++;
      }
    }
    return { decision: i + 1, actionIndex: x.index, ...x.observation };
  });
  return {
    rows,
    counts: {
      comparisons: rows.length,
      complete,
      reasons,
      causeCounts,
      combinations,
    },
  };
}
