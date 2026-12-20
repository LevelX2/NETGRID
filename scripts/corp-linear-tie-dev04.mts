import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";
import { runCommandProbe } from "./corp-linear-command-probe-dev03.mts";
import {
  compareCommonPrefix,
  type LinearActionProof,
} from "./lib/corp-linear-full-evaluation.mts";
import { type RecordSlot } from "./lib/corp-linear-command-probe.mts";
import {
  classifyTiePairs,
  compareNativeEndpoints,
  describeTie,
  isolatedTieOrder,
  tieEntries,
  tieRun,
} from "./lib/corp-linear-tie.mts";

const bindingSha =
  "66bad327faa5cc463c63e5215378ba4f6c45b6e1493cf6e9ca4c7a5fa498fe8c";
const index = 21;
const actionLimit = 22;
type Arm = "B" | "L";
type PublishedTarget = Pick<
  RecordSlot["target"],
  | "beforeVersion"
  | "afterVersion"
  | "beforeHash"
  | "afterHash"
  | "type"
  | "afterLegalTypes"
  | "offers"
  | "commandCount"
  | "block"
  | "plannerSelection"
>;
type PublishedCase = {
  caseId: string;
  index: number;
  prefix: number;
  scores: Record<Arm, number[]>;
  leaders: Record<Arm, number[]>;
  B: PublishedTarget;
  L: PublishedTarget;
};

function verifyBoundResult(
  record: RecordSlot,
  published: PublishedCase,
  arm: Arm,
) {
  assert.equal(record.caseId, published.caseId, "corp_tie:case");
  assert.equal(record.binding.index, published.index, "corp_tie:index");
  assert.equal(record.proofs.length, actionLimit, "corp_tie:action_limit");
  assert(record.replay, "corp_tie:replay");
  const actual = record.target;
  const expected = published[arm];
  for (const key of [
    "beforeVersion",
    "beforeHash",
    "offers",
    "commandCount",
    "block",
    "plannerSelection",
    "type",
    "afterVersion",
    "afterHash",
    "afterLegalTypes",
  ] as const)
    assert.deepEqual(actual[key], expected[key], `corp_tie:${arm}:${key}`);
  const evaluation = record.proofs[index]?.call;
  assert(evaluation, "corp_tie:recorded_scores");
  assert.deepEqual(
    evaluation.used,
    published.scores[arm],
    `corp_tie:${arm}:scores`,
  );
  assert.deepEqual(
    evaluation.usedLeaders,
    published.leaders[arm],
    `corp_tie:${arm}:leaders`,
  );
}
function publishedResult(path: string) {
  const bytes = readFileSync(path);
  assert.equal(
    createHash("sha256").update(bytes).digest("hex"),
    bindingSha,
    "corp_tie:publication_hash",
  );
  const data = JSON.parse(bytes.toString("utf8")) as { cases: PublishedCase[] };
  const entry = data.cases.find((x) => x.caseId === "KEIN-AGENDA");
  assert(
    entry && entry.index === index && entry.prefix === index,
    "corp_tie:wrong_case",
  );
  return entry;
}

function play(arm: Arm, output: string, previous: string) {
  const published = publishedResult(previous);
  runCommandProbe("KEIN-AGENDA", arm === "B" ? "B1" : "L1", output + ".proof", {
    run: "corp-linear-tie-dev04",
    observe({ record, input, window }) {
      verifyBoundResult(record, published, arm);
      assert(
        window.observation?.scoring,
        "corp_tie:missing_scoring_observation",
      );
      const { byValue, afterTie, ties, continuation } =
        window.observation.scoring;
      const choice = window.domain?.search.strategicChoice;
      assert(
        choice?.values &&
          !choice.paths &&
          !choice.measuredTrial &&
          !choice.block,
        "corp_tie:unexpected_variant",
      );
      const breakdown = describeTie(input);
      const scores = arm === "L" ? breakdown.linear : breakdown.baseline;
      assert.deepEqual(choice.values, scores.used);
      assert.equal(choice.selected, record.target.plannerSelection);
      const entries = tieEntries(input);
      const replay = isolatedTieOrder(
        entries,
        scores.used,
        choice.reference,
        [0, 1, 2, 3],
      );
      assert.deepEqual(
        replay,
        { byValue, afterTie, ties },
        "corp_tie:isolated_identity",
      );
      const permutations = [
        [3, 2, 1, 0],
        [1, 0, 3, 2],
        [2, 3, 0, 1],
      ].map((order) => ({
        order,
        ...isolatedTieOrder(entries, scores.used, choice.reference, order),
      }));
      const summary = {
        schema: "corp-linear-tie-dev04",
        arm,
        reference: choice.reference,
        byValue,
        afterTie,
        ties,
        continuation: continuation ?? null,
        picked: choice.selected,
        selectionType: record.target.type,
        continuationReviews: record.target.followed,
        board: breakdown.rows,
        // Equality classes only; never export the bound action, root or site IDs.
        bindings: choice.bindings.map((binding, i, all) => ({
          index: i,
          actionClass: all.findIndex(
            (other) => other.action === binding.action,
          ),
          recipientClass: all.findIndex((other) => other.site === binding.site),
          rootClass: all.findIndex((other) => other.root === binding.root),
          fromFront: binding.fromFront,
        })),
        origin: breakdown.origin,
        boundaries: {
          beforeHash: record.target.beforeHash,
          afterHash: record.target.afterHash,
          afterLegalTypes: record.target.afterLegalTypes,
          actions: record.proofs.length,
        },
        strictPairEconomy: compareNativeEndpoints(entries[2]!, entries[3]!),
        permutations,
      };
      writeFileSync(output, JSON.stringify(summary, null, 2) + "\n", {
        flag: "wx",
        mode: 0o600,
      });
      console.log(
        JSON.stringify({
          arm,
          selected: choice.selected,
          afterTie,
          byValue,
          continuation: continuation ?? null,
          reason: ties.map((x) => x.criterion),
        }),
      );
    },
  });
}

function compare(b: string, l: string, previous: string) {
  const published = publishedResult(previous);
  const rec = (path: string) =>
    JSON.parse(readFileSync(path + ".proof", "utf8")) as RecordSlot;
  const B = rec(b),
    L = rec(l);
  verifyBoundResult(B, published, "B");
  verifyBoundResult(L, published, "L");
  assert.deepEqual(B.binding, L.binding, "corp_tie:initial_binding");
  const compare = (
    a: readonly LinearActionProof[],
    b: readonly LinearActionProof[],
  ) => compareCommonPrefix(a, b);
  const pair = compare(B.proofs, L.proofs);
  assert.equal(pair.matchedActions, index, "corp_tie:common_prefix");
  assert.equal(
    pair.firstCommandDifference?.index,
    index,
    "corp_tie:first_difference",
  );
  const summaries = [b, l].map(
    (x) =>
      JSON.parse(readFileSync(x, "utf8")) as {
        board: ReturnType<typeof describeTie>["rows"];
        arm: Arm;
      },
  );
  assert.deepEqual(
    summaries[0]!.board,
    summaries[1]!.board,
    "corp_tie:common_decomposition",
  );
  console.log(
    JSON.stringify({
      caseId: published.caseId,
      actions: actionLimit * 2,
      replayValid: 2,
      ...pair,
      projectionPairs: classifyTiePairs(summaries[0]!.board),
    }),
  );
}

const [mode, first, second, third, ...tail] = process.argv.slice(2);
if (
  mode === "--slot" &&
  (first === "B" || first === "L") &&
  second &&
  third &&
  !tail.length
)
  play(first, second, third);
else if (mode === "--compare" && first && second && third && !tail.length)
  compare(first, second, third);
else
  throw Error(
    "corp_tie:usage --slot B|L PRIVATE_OUTPUT PREVIOUS_JSON | --compare PRIVATE_B PRIVATE_L PREVIOUS_JSON",
  );
