import assert from "node:assert/strict";
import { describe, it } from "node:test";
import type { CorpStrategicInput } from "../../packages/ai/src/plans/corp-strategy-choice.ts";
import type { CorpPositionOutlook } from "../../packages/ai/src/plans/corp-position-search.ts";
import { inspectLinearEndings } from "../../packages/ai/src/simulation/corp-linear-comparison.ts";
import {
  scoreLinearWindow,
  type LinearWindowScore,
} from "./corp-linear-full-evaluation.mts";
import {
  observeLinearGaps,
  summarizeLinearGaps,
  type BoundGaps,
} from "./corp-linear-gaps.mts";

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

type Offer = CorpStrategicInput["alternatives"][number];
function withOffer(x: CorpStrategicInput, i: number, patch: Partial<Offer>) {
  return {
    ...x,
    alternatives: x.alternatives.map((a, n) =>
      n === i ? { ...a, ...patch } : a,
    ),
  };
}
function withoutOutlook(x: CorpStrategicInput, i: number): CorpStrategicInput {
  return {
    ...x,
    alternatives: x.alternatives.map((a, n) => {
      if (n !== i) return a;
      const { outlook: _outlook, ...rest } = a;
      return rest;
    }),
  };
}
function withOutlook(
  x: CorpStrategicInput,
  i: number,
  patch: Partial<NonNullable<Offer["outlook"]>>,
) {
  return withOffer(x, i, {
    outlook: { ...x.alternatives[i]!.outlook!, ...patch },
  });
}
function inspect(x: CorpStrategicInput) {
  // A malformed partial offer is rejected earlier by the reference
  // evaluator. Exercise its diagnostic taxonomy directly against the
  // original endpoint inspector, not via a fabricated successful game.
  if (x.alternatives.some((offer) => !offer.outlook)) {
    const original = inspectLinearEndings(x);
    assert(original && !original.basic.rows);
    const reason = original.basic.reason as LinearWindowScore["reason"];
    const reference = x.alternatives.map(() => 0);
    return observeLinearGaps(x, {
      reference,
      used: reference,
      reason,
      linearApplied: false,
      referenceLeaders: [],
      usedLeaders: [],
    });
  }
  return observeLinearGaps(x, scoreLinearWindow(x, true));
}
function bind(
  x: CorpStrategicInput,
  index: number,
  orderedChar = "b",
): BoundGaps {
  const observation = inspect(x);
  return {
    index,
    inputHash: "a".repeat(64),
    offerHash: orderedChar.repeat(64),
    firstReason: observation.firstReason,
    observation,
  };
}
describe("observe in the original comparison without changing its decision", () => {
  it("reports all indices and pairwise rankings for a complete window", () => {
    const x = input();
    const score = scoreLinearWindow(x, true);
    const r = observeLinearGaps(x, score);
    assert.deepEqual(
      r.rows.map((o) => o.index),
      [0, 1],
    );
    assert.deepEqual(r.issues, []);
    assert.equal(r.firstReason, null);
    const referenceGap = score.reference[0]! - score.reference[1]!;
    const usedGap = score.used[0]! - score.used[1]!;
    assert.deepEqual(
      r.ranking && [
        r.ranking.reversedPairs,
        r.ranking.tieChanges,
        r.ranking.gapChangedPairs,
      ],
      [
        Number(referenceGap * usedGap < 0),
        Number((referenceGap === 0) !== (usedGap === 0)),
        Number(referenceGap !== usedGap),
      ],
    );
    const changed = observeLinearGaps(x, {
      reference: [1, 0],
      used: [0, 1],
      reason: null,
      linearApplied: true,
      referenceLeaders: [0],
      usedLeaders: [1],
    });
    assert.deepEqual(changed.ranking, {
      reversedPairs: 1,
      tieChanges: 0,
      gapChangedPairs: 1,
    });
    const tied = observeLinearGaps(x, {
      reference: [1, 1],
      used: [0, 1],
      reason: null,
      linearApplied: true,
      referenceLeaders: [0, 1],
      usedLeaders: [1],
    });
    assert.deepEqual(tied.ranking, {
      reversedPairs: 0,
      tieChanges: 1,
      gapChangedPairs: 1,
    });
  });
  it("separates a single unknown draw from missing evidence and search limits", () => {
    const base = input();
    const draw = withOffer(
      withOutlook(base, 1, { stop: "information_boundary", steps: [] }),
      1,
      {
        forecast: {
          steps: [{ use: "draw_card" }],
        } as unknown as Offer["forecast"],
      },
    );
    assert.deepEqual(inspect(draw).issues, ["unknown_draw"]);
    assert.equal(inspect(draw).firstReason, "incomplete");
    const hollow = withoutOutlook(base, 0);
    assert.deepEqual(inspect(hollow).issues, ["missing_outlook"]);
    const limited = withOutlook(base, 0, { stop: "budget", limited: true });
    assert.deepEqual(inspect(limited).issues, ["limited_search"]);
    const unavailable = withOutlook(base, 0, { stop: "outside_forecast" });
    assert.deepEqual(inspect(unavailable).issues, ["outside_forecast"]);
  });
  it("does not mistake unreachable later metrics for additional confirmed failures", () => {
    const x = input(),
      end = x.alternatives[1]!.outlook!.after;
    const { horizon: _horizon, ...unmeasured } = end;
    const absent = {
      ...unmeasured,
      attack: null,
      futureBudget: false,
      free: -1,
    };
    const stop = withOutlook(x, 1, { stop: "no_successor", after: absent });
    assert.deepEqual(inspect(stop).issues, ["other_unfinished"]);
    const partial = withOutlook(x, 1, { after: absent });
    assert.deepEqual(inspect(partial).issues, [
      "missing_attack",
      "negative_free",
    ]);
    assert.equal(inspect(partial).rows[1]?.checks, "endpoint_incomplete");
  });
  it("preserves order-driven first reason and reports overlap, not alternate scores", () => {
    const x = withOutlook(withoutOutlook(input(), 0), 1, {
      limited: true,
    });
    const y = { ...x, alternatives: [...x.alternatives].reverse() };
    assert.deepEqual(inspect(x).issues, ["limited_search", "missing_outlook"]);
    assert.equal(inspect(x).firstReason, "missing_outlook");
    assert.equal(inspect(y).firstReason, "limited");
    assert.deepEqual(
      inspect(y).rows.map((r) => r.issues),
      [["limited_search"], ["missing_outlook"]],
    );
    assert.strictEqual(inspect(x).ranking, null);
    assert.throws(() => scoreLinearWindow(x, true), /incomplete_comparison/);
  });
  it("distinguishes scope by role/provider and counts causes once per decision", () => {
    const x = withOffer(
      withOffer(input(), 0, { role: "control" as Offer["role"] }),
      1,
      { provider: "control" as Offer["provider"] },
    );
    const y = withOutlook(input(), 1, { limited: true });
    const z = withoutOutlook(y, 0);
    const b = [bind(x, 1), bind(y, 2), bind(z, 3), bind(input(), 4)];
    const { counts } = summarizeLinearGaps(b, b);
    assert.equal(counts.comparisons, 4);
    assert.equal(counts.complete, 1);
    assert.deepEqual(
      { ...counts.reasons },
      { outside_scope: 1, limited: 1, missing_outlook: 1 },
    );
    assert.deepEqual(
      { ...counts.causeCounts },
      {
        provider_scope: { alone: 0, together: 1 },
        role_scope: { alone: 0, together: 1 },
        limited_search: { alone: 1, together: 1 },
        missing_outlook: { alone: 0, together: 1 },
      },
    );
  });
  it("rejects wrongly bound decision, ordered offer, first reason or duplicate indexes", () => {
    const x = bind(input(), 3),
      y = bind(input(), 4);
    for (const bad of [
      { ...x, index: 4 },
      { ...x, offerHash: "c".repeat(64) },
      { ...x, inputHash: "c".repeat(64) },
      { ...x, firstReason: "limited" as const },
    ]) {
      assert.throws(
        () => summarizeLinearGaps([x], [bad]),
        /corp_linear_gaps:receipt_/,
      );
    }
    assert.throws(() => summarizeLinearGaps([x, x], [x, x]), /receipt_index/);
    assert.throws(() => summarizeLinearGaps([x, y], [x]), /receipt_count/);
  });
  it("does not request later cards, actual choice or winner", () => {
    const x = input();
    for (const key of ["drawnCard", "selected", "winner", "stateAfter"])
      Object.defineProperty(x, key, {
        enumerable: true,
        get() {
          throw Error(key);
        },
      });
    assert.deepEqual(inspect(x).issues, []);
  });
});
