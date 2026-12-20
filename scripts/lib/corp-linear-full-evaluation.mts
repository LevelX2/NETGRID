import assert from "node:assert/strict";
import { evaluateDeterministicCorpStrategy } from "../../packages/ai/src/plans/corp-strategy-evaluation.ts";
import type { CorpStrategicInput } from "../../packages/ai/src/plans/corp-strategy-choice.ts";
import { inspectLinearEndings } from "../../packages/ai/src/simulation/corp-linear-comparison.ts";

const reasons = [
  "single",
  "outside_scope",
  "missing_outlook",
  "limited",
  "terminal",
  "incomplete",
  "missing_horizon",
] as const;
type BasicAbstention = (typeof reasons)[number];
export type LinearAbstention = BasicAbstention | "outside_portfolio";
type BasicInspection = {
  reason: string | null;
  rows: readonly { index: number; total: number }[] | null;
};
type Inspect = (input: CorpStrategicInput) => { basic: BasicInspection } | null;

export type LinearWindowScore = {
  reference: readonly number[];
  used: readonly number[];
  reason: LinearAbstention | null;
  linearApplied: boolean;
  referenceLeaders: number[];
  usedLeaders: number[];
};

function exactScores(values: readonly number[], length: number, tag: string) {
  assert(Array.isArray(values) && values.length === length && length > 0, tag);
  for (let i = 0; i < length; i++)
    assert(Object.hasOwn(values, i) && Number.isFinite(values[i]), tag);
}

function leaders(scores: readonly number[]) {
  // Keep the planner's exact equality and preserve its own reference tie-break.
  // inspectLinearEndings' approximate diagnostic ties are not selection authority.
  const max = Math.max(...scores);
  return scores.flatMap((score, i) => (score === max ? [i] : []));
}

export function scoreLinearWindow(
  input: CorpStrategicInput,
  useLinear: boolean,
  inspect: Inspect = inspectLinearEndings,
): LinearWindowScore {
  const count = input.alternatives.length;
  const reference = evaluateDeterministicCorpStrategy(input);
  exactScores(reference, count, "corp_linear_full:reference_values");
  const referenceLeaders = leaders(reference);
  const defer = (reason: LinearAbstention | null): LinearWindowScore => ({
    reference,
    used: reference,
    reason,
    linearApplied: false,
    referenceLeaders,
    usedLeaders: [...referenceLeaders],
  });
  if (!useLinear) return defer(null);

  const observed = inspect(input);
  if (observed === null) {
    assert(!input.portfolio, "corp_linear_full:missing_portfolio_inspection");
    return defer("outside_portfolio");
  }
  const { rows, reason } = observed.basic;
  if (rows === null) {
    assert(
      reasons.includes(reason as BasicAbstention),
      "corp_linear_full:unknown_abstention",
    );
    return defer(reason as BasicAbstention);
  }
  assert(
    reason === null && Array.isArray(rows) && rows.length === count,
    "corp_linear_full:incomplete_linear_values",
  );
  const used = Array.from({ length: count }, (_, i) => {
    const row = rows[i];
    assert(
      Object.hasOwn(rows, i) &&
        row &&
        row.index === i &&
        Number.isFinite(row.total),
      "corp_linear_full:invalid_linear_row",
    );
    return row.total;
  });
  return {
    reference,
    used,
    reason: null,
    linearApplied: true,
    referenceLeaders,
    usedLeaders: leaders(used),
  };
}

export type LinearCallProof = LinearWindowScore & {
  inputHash: string;
  offerHash: string;
  selected?: number;
};

export type LinearActionProof = {
  index: number;
  command: string;
  input: string;
  legal: string;
  stateBefore: string;
  stateAfter: string;
  randomness: string;
  history: string;
  side: "corp" | "runner";
  type: string;
  call?: LinearCallProof;
};

function sameList(a: readonly number[], b: readonly number[]) {
  return a.length === b.length && a.every((value, i) => value === b[i]);
}

function validateCall(c: LinearCallProof) {
  const count = c.reference.length;
  exactScores(c.reference, count, "corp_linear_full:proof_reference");
  exactScores(c.used, count, "corp_linear_full:proof_used");
  assert(c.inputHash && c.offerHash, "corp_linear_full:proof_call_binding");
  assert(
    sameList(c.referenceLeaders, leaders(c.reference)) &&
      sameList(c.usedLeaders, leaders(c.used)),
    "corp_linear_full:proof_leaders",
  );
  assert(
    c.selected === undefined ||
      (Number.isSafeInteger(c.selected) &&
        c.selected >= 0 &&
        c.selected < count),
    "corp_linear_full:proof_selection",
  );
  assert(
    c.linearApplied ? c.reason === null : sameList(c.reference, c.used),
    "corp_linear_full:proof_application",
  );
}

export function summarizeLinearCalls(calls: readonly LinearCallProof[]) {
  let linearApplied = 0,
    changedLeaders = 0,
    referenceOnly = 0;
  const abstained: Partial<Record<LinearAbstention, number>> = {};
  for (const call of calls) {
    validateCall(call);
    if (call.linearApplied) linearApplied++;
    else if (call.reason === null) referenceOnly++;
    else abstained[call.reason] = (abstained[call.reason] ?? 0) + 1;
    if (!sameList(call.referenceLeaders, call.usedLeaders)) changedLeaders++;
  }
  return {
    calls: calls.length,
    linearApplied,
    changedLeaders,
    referenceOnly,
    abstained,
  };
}

function binding(p: LinearActionProof, index: number) {
  assert.equal(p.index, index, "corp_linear_full:action_index");
  assert(
    p.command &&
      p.input &&
      p.legal &&
      p.stateBefore &&
      p.stateAfter &&
      p.randomness &&
      p.history &&
      p.type &&
      (p.side === "corp" || p.side === "runner"),
    "corp_linear_full:action_binding",
  );
  if (p.call) {
    assert.equal(p.side, "corp", "corp_linear_full:call_side");
    validateCall(p.call);
  }
}

export function compareCommonPrefix(
  B: readonly LinearActionProof[],
  L: readonly LinearActionProof[],
) {
  let matchedActions = 0;
  let sameCommandWithLeaderChange = 0;
  let sameCommandWithSelectionChange = 0;
  let firstCommandDifference: {
    index: number;
    side: LinearActionProof["side"];
    referenceType: string;
    linearType: string;
    changedLeaders: boolean | null;
    referenceSelected: number | null;
    linearSelected: number | null;
  } | null = null;
  const compared = Math.min(B.length, L.length);
  for (let i = 0; i < compared; i++) {
    const b = B[i]!,
      l = L[i]!;
    binding(b, i);
    binding(l, i);
    if (i) {
      assert.equal(
        b.stateBefore,
        B[i - 1]!.stateAfter,
        "corp_linear_full:reference_chain",
      );
      assert.equal(
        l.stateBefore,
        L[i - 1]!.stateAfter,
        "corp_linear_full:linear_chain",
      );
    }
    for (const key of ["stateBefore", "input", "legal", "side"] as const)
      assert.equal(b[key], l[key], "corp_linear_full:prefix_" + key);
    assert.equal(
      Boolean(b.call),
      Boolean(l.call),
      "corp_linear_full:prefix_call_presence",
    );
    let changedLeaders: boolean | null = null;
    if (b.call && l.call) {
      assert(
        !b.call.linearApplied && b.call.reason === null,
        "corp_linear_full:reference_proof",
      );
      assert.equal(
        b.call.inputHash,
        l.call.inputHash,
        "corp_linear_full:prefix_evaluator_input",
      );
      assert.equal(
        b.call.offerHash,
        l.call.offerHash,
        "corp_linear_full:prefix_offer_order",
      );
      assert(
        sameList(b.call.reference, l.call.reference),
        "corp_linear_full:prefix_reference_values",
      );
      changedLeaders = !sameList(b.call.usedLeaders, l.call.usedLeaders);
    }
    if (b.command !== l.command) {
      firstCommandDifference = {
        index: i,
        side: b.side,
        referenceType: b.type,
        linearType: l.type,
        changedLeaders,
        referenceSelected: b.call?.selected ?? null,
        linearSelected: l.call?.selected ?? null,
      };
      break;
    }
    for (const key of ["stateAfter", "randomness", "history", "type"] as const)
      assert.equal(b[key], l[key], "corp_linear_full:prefix_" + key);
    matchedActions++;
    if (changedLeaders) sameCommandWithLeaderChange++;
    if (
      b.call?.selected !== undefined &&
      l.call?.selected !== undefined &&
      b.call.selected !== l.call.selected
    )
      sameCommandWithSelectionChange++;
  }
  return {
    matchedActions,
    sameCommandWithLeaderChange,
    sameCommandWithSelectionChange,
    firstCommandDifference,
    unmatchedTail: firstCommandDifference
      ? null
      : {
          reference: B.length - matchedActions,
          linear: L.length - matchedActions,
        },
  };
}
