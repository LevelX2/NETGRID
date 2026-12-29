import assert from "node:assert/strict";
import { describe, it } from "node:test";
import type { CorpStrategicInput } from "../../packages/ai/src/plans/corp-strategy-choice.ts";
import type { CorpPositionOutlook } from "../../packages/ai/src/plans/corp-position-search.ts";
import { inspectLinearEndings } from "../../packages/ai/src/simulation/corp-linear-comparison.ts";
import {
  compareCommonPrefix,
  scoreLinearWindow,
  summarizeLinearCalls,
  type LinearActionProof,
  type LinearCallProof,
  type LinearWindowScore,
} from "./corp-linear-full-evaluation.mts";

function input(incomplete = false): CorpStrategicInput {
  const board: CorpPositionOutlook["before"] = {
    points: 2,
    runnerPoints: 2,
    cash: 5,
    free: 5,
    clicks: 1,
    agendas: 0,
    progress: 0,
    nextTurn: 0,
    secondTurn: 0,
    ice: 0,
    activeIce: 0,
    pressureHQ: 0,
    overload: 0,
    futureBudget: true,
    window: "measured",
    horizon: { draws: 10, nextPoints: 0, secondPoints: 0 },
    attack: {
      hq: 0,
      rd: 0,
      remote: 0,
      rez: 0,
      exposure: 0,
      maximum: 0,
      terminal: false,
    },
  };
  const features: CorpStrategicInput["context"]["position"] = {
    turnSerial: 5,
    clicks: 1,
    corpCredits: 5,
    installRezOnlyCredits: 0,
    runnerCredits: 2,
    corpPoints: 2,
    runnerPoints: 2,
    hqCards: 2,
    hqAgendas: 0,
    hqIce: 1,
    hqOperations: 1,
    rdCards: 10,
    remoteForts: 1,
    installedAgendas: 0,
    ice: 0,
    rezzedIce: 0,
    runnerHandSize: 4,
    runnerTags: 0,
    visibleRigCards: 0,
    visibleBreakers: 0,
    runnerRunStarts: 0,
    runnerEventPlays: 0,
    runnerInstalls: 0,
    centralPressureEvents: 0,
    remotePressureEvents: 0,
    installedCardsKnownToRunner: 0,
    hqPressure: 0,
    rdPressure: 0,
    remotePressure: 0,
    remoteEventShare: null,
  };
  const outlook = (i: number): CorpPositionOutlook => ({
    before: board,
    after: { ...board, points: 2 + i, clicks: 0 },
    steps: [],
    unlocked: [],
    nodes: 1,
    limited: false,
    stop: i === 1 && incomplete ? "information_boundary" : "turn_complete",
  });
  // This test double models the real comparator's consumed fields, not legal
  // commands or owner offers. Native action proof tests are independent.
  return {
    schema: "corp-strategy-options-v2",
    portfolio: true,
    context: {
      pointsToWin: 7,
      position: features,
      tools: [],
      deck: {
        automatic: { primary: [], secondary: [], opportunities: [] },
        reviewed: null,
        external: null,
      },
      intent: {
        active: "corp.protect",
        phase: "play",
        decisions: 0,
        reserve: {
          kind: "credits",
          required: 2,
          available: 5,
          satisfied: true,
        },
      },
    },
    alternatives: [
      { role: "economy", provider: "economy", outlook: outlook(0) },
      { role: "score", provider: "score", outlook: outlook(1) },
    ],
  } as unknown as CorpStrategicInput;
}

function call(score: LinearWindowScore, selected?: number): LinearCallProof {
  return {
    ...score,
    inputHash: "evaluator-input-hash",
    offerHash: "ordered-offer-hash",
    ...(selected === undefined ? {} : { selected }),
  };
}
function proof(
  index: number,
  patch: Partial<LinearActionProof> = {},
): LinearActionProof {
  return {
    index,
    command: "command-" + index,
    input: "input-" + index,
    legal: "legal-" + index,
    stateBefore: "state-" + index,
    stateAfter: "state-" + (index + 1),
    randomness: "random-" + index,
    history: "history-" + index,
    side: "corp",
    type: "gain_credit",
    ...patch,
  };
}
const replace = (totals: number[]) => () => ({
  basic: {
    reason: null,
    rows: totals.map((total, index) => ({ total, index })),
  },
});

describe("all eligible free windows receive the same scoring rule", () => {
  it("uses the real basic inspector success without the separate reserve branch or adjustment", () => {
    const x = input();
    const inspected = inspectLinearEndings(x);
    assert(inspected?.basic.rows && inspected.separate?.rows);
    const l = scoreLinearWindow(x, true);
    assert.equal(l.linearApplied, true);
    assert.equal(l.reason, null);
    assert.deepEqual(
      l.used,
      inspected.basic.rows.map((r) => r.total),
    );
    assert.deepEqual(
      l.reference,
      scoreLinearWindow(x, false, () => {
        throw Error("reference must not invoke inspector");
      }).used,
    );
  });

  it("handles two consecutive successes without retaining or stopping at the first one", () => {
    const x = input();
    const first = scoreLinearWindow(x, true, replace([12.7, -1]));
    const second = scoreLinearWindow(x, true, replace([-2, 14.5]));
    assert.deepEqual(first.used, [12.7, -1]);
    assert.deepEqual(second.used, [-2, 14.5]);
    assert.deepEqual(first.usedLeaders, [0]);
    assert.deepEqual(second.usedLeaders, [1]);
    assert.equal(
      summarizeLinearCalls([call(first), call(second)]).linearApplied,
      2,
    );
  });

  it("abstains across every offer on an incomplete window and resumes on the next", () => {
    const x = input();
    const first = scoreLinearWindow(x, true, replace([3, 1]));
    const open = scoreLinearWindow(input(true), true);
    const last = scoreLinearWindow(x, true, replace([1, 1]));
    assert.equal(open.reason, "incomplete");
    assert.equal(open.linearApplied, false);
    assert.deepEqual(open.used, open.reference);
    assert.deepEqual(last.usedLeaders, [0, 1]);
    const summary = summarizeLinearCalls([call(first), call(open), call(last)]);
    assert.equal(summary.calls, 3);
    assert.equal(summary.linearApplied, 2);
    assert.deepEqual(summary.abstained, { incomplete: 1 });
    assert.equal(summary.referenceOnly, 0);
    assert.equal(summary.changedLeaders, 2);
  });

  it("keeps the existing exact tie semantics, without treating nearby floats as equal", () => {
    const x = input();
    const a = scoreLinearWindow(x, true, replace([1, 1]));
    const b = scoreLinearWindow(x, true, replace([1, 1 + 1e-10]));
    assert.deepEqual(a.usedLeaders, [0, 1]);
    assert.deepEqual(b.usedLeaders, [1]);
  });

  it("fails closed on absent, reordered, non-finite, sparse, and invalidly abstaining rows", () => {
    const x = input();
    for (const basic of [
      { reason: null, rows: [{ index: 0, total: 1 }] },
      {
        reason: null,
        rows: [
          { index: 1, total: 1 },
          { index: 0, total: 2 },
        ],
      },
      {
        reason: null,
        rows: [
          { index: 0, total: 1 },
          { index: 1, total: Infinity },
        ],
      },
      { reason: null, rows: Array(2) },
      {
        reason: "limited",
        rows: [
          { index: 0, total: 1 },
          { index: 1, total: 2 },
        ],
      },
      { reason: null, rows: null },
      { reason: "unexpected", rows: null },
    ])
      assert.throws(
        () => scoreLinearWindow(x, true, () => ({ basic })),
        /corp_linear_full:/,
      );
    assert.throws(
      () => scoreLinearWindow(x, true, () => null),
      /missing_portfolio_inspection/,
    );
    assert.throws(
      () =>
        scoreLinearWindow(x, true, () => {
          throw Error("producer_error");
        }),
      /producer_error/,
    );
  });
});

describe("B/L command prefix", () => {
  it("does not mistake changed leading offers or a different selected index for a different command", () => {
    const x = input();
    const b = call(scoreLinearWindow(x, false), 1);
    const l = call(scoreLinearWindow(x, true, replace([7, 0])), 0);
    const r = compareCommonPrefix(
      [proof(0, { call: b })],
      [proof(0, { call: l })],
    );
    assert.equal(r.matchedActions, 1);
    assert.equal(r.sameCommandWithLeaderChange, 1);
    assert.equal(r.sameCommandWithSelectionChange, 1);
    assert.equal(r.firstCommandDifference, null);
  });
  it("binds the shared input at the first real command change and never joins later slots", () => {
    const x = input();
    const b = call(scoreLinearWindow(x, false), 1);
    const l = call(scoreLinearWindow(x, true, replace([7, 0])), 0);
    const r = compareCommonPrefix(
      [proof(0), proof(1, { call: b }), proof(44)],
      [
        proof(0),
        proof(1, {
          call: l,
          command: "other",
          type: "draw_card",
          stateAfter: "other",
          history: "other",
          randomness: "other",
        }),
        proof(99),
      ],
    );
    assert.equal(r.matchedActions, 1);
    assert.equal(r.unmatchedTail, null);
    const difference = r.firstCommandDifference;
    assert.deepEqual(
      difference && [
        difference.index,
        difference.side,
        difference.referenceType,
        difference.linearType,
        difference.changedLeaders,
        difference.referenceSelected,
        difference.linearSelected,
      ],
      [1, "corp", "gain_credit", "draw_card", true, 1, 0],
    );
  });
  it("reports an unmatched technical tail separately, not as a command divergence", () => {
    const r = compareCommonPrefix([proof(0)], [proof(0), proof(1)]);
    assert.equal(r.firstCommandDifference, null);
    assert.deepEqual(r.unmatchedTail, { reference: 0, linear: 1 });
  });
  it("fails on input, legal, ordered offer, history, randomness or successor mismatch in the shared prefix", () => {
    const x = input();
    const b = call(scoreLinearWindow(x, false));
    const l = call(scoreLinearWindow(x, true));
    for (const patch of [
      { input: "other" },
      { legal: "other" },
      { stateBefore: "other" },
      { stateAfter: "other" },
      { history: "other" },
      { randomness: "other" },
      { call: { ...l, offerHash: "other" } },
      { call: { ...l, inputHash: "other" } },
    ])
      assert.throws(
        () =>
          compareCommonPrefix(
            [proof(0, { call: b })],
            [proof(0, { call: l, ...patch })],
          ),
        /corp_linear_full:prefix_/,
      );
  });
});
