import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import {
  closeSync,
  existsSync,
  fsyncSync,
  openSync,
  readFileSync,
  writeFileSync,
} from "node:fs";
import type { CorpStrategicInput } from "../packages/ai/src/plans/corp-strategy-choice.ts";
import type { LinearCallProof } from "./lib/corp-linear-full-evaluation.mts";
import { play } from "./corp-linear-full-dev01.mts";
import {
  observeLinearGaps,
  summarizeLinearGaps,
  type BoundGaps,
} from "./lib/corp-linear-gaps.mts";

const schema = "corp-linear-gaps-dev02";
const referenceHash =
  "166e0b1805839273369f246da41999a48aee3853d19d6a245f2a9c9e2e44ffbd";
function save(path: string, value: unknown) {
  const fd = openSync(path, "wx", 0o600);
  try {
    writeFileSync(fd, JSON.stringify(value) + "\n");
    fsyncSync(fd);
  } finally {
    closeSync(fd);
  }
}

const [output, referencePath, mode, ...extra] = process.argv.slice(2);
assert(
  output &&
    referencePath &&
    (mode === undefined || mode === "--resume-analysis") &&
    extra.length === 0,
  "corp_linear_gaps:usage OUTPUT REFERENCE_JSON",
);
const bytes = readFileSync(referencePath);
assert.equal(
  createHash("sha256").update(bytes).digest("hex"),
  referenceHash,
  "corp_linear_gaps:reference_hash",
);
const reference = JSON.parse(bytes.toString("utf8")) as Pick<
  ReturnType<typeof play>,
  "start" | "deckBindings"
> & {
  arms: Array<
    ReturnType<typeof play>["metrics"] & { arm: string; repetition: number }
  >;
};
const l1 = reference.arms.find((x) => x.arm === "L" && x.repetition === 1);
assert(
  l1 &&
    l1.replay &&
    l1.termination === "game_result" &&
    l1.actions === 141 &&
    l1.finalHash === "fnv1a:c2bca51d",
  "corp_linear_gaps:reference_record",
);
assert(!existsSync(output), "corp_linear_gaps:already_saved");
type Captured = {
  index: number;
  input: CorpStrategicInput;
  call: LinearCallProof;
};
type SlimRun = Pick<
  ReturnType<typeof play>,
  "start" | "deckBindings" | "metrics"
> & {
  receipts: Array<{ index: number; call: LinearCallProof }>;
};
const proofPath = output + ".private-inputs";
let observations: Captured[];
let run: SlimRun;
if (mode === "--resume-analysis") {
  const recovered = JSON.parse(readFileSync(proofPath, "utf8")) as {
    schema: string;
    referenceHash: string;
    observations: Captured[];
    run: SlimRun;
  };
  assert(
    recovered.schema === schema && recovered.referenceHash === referenceHash,
    "corp_linear_gaps:recover_binding",
  );
  ({ observations, run } = recovered);
} else {
  assert(!existsSync(proofPath), "corp_linear_gaps:private_proof_exists");
  save(output + ".attempt", {
    schema,
    referenceHash,
    start: reference.start,
    deckBindings: reference.deckBindings,
  });
  observations = [];
  const completed = play("L", 1, (index, input, call) => {
    observations.push({
      index,
      input: structuredClone(input),
      call: { ...call },
    });
  });
  run = {
    start: completed.start,
    deckBindings: completed.deckBindings,
    metrics: completed.metrics,
    receipts: completed.proofs.flatMap((p) => {
      if (!p.call) return [];
      const { selected: _selectedNotUsed, ...call } = p.call;
      return [{ index: p.index, call }];
    }),
  };
}
const m = run.metrics;
assert.deepEqual(run.start, reference.start, "corp_linear_gaps:start");
assert.deepEqual(
  run.deckBindings,
  reference.deckBindings,
  "corp_linear_gaps:decks",
);
for (const k of [
  "actions",
  "replay",
  "termination",
  "winner",
  "error",
  "finalHash",
  "commandSequenceSha256",
  "stateSequenceSha256",
  "evidenceSha256",
  "free",
  "confirmed",
  "linear",
  "changedLeaders",
  "changedValues",
] as const) {
  assert.equal(m[k], l1[k], "corp_linear_gaps:" + k);
}
assert.deepEqual(m.abstentions, l1.abstentions, "corp_linear_gaps:abstentions");
assert.deepEqual(m.points, l1.points, "corp_linear_gaps:points");
// A local, private predecision checkpoint is not a game log. It is
// deliberately separate from the aggregate and is never published.
if (mode !== "--resume-analysis")
  save(proofPath, { schema, referenceHash, observations, run });
const receipts = run.receipts.map(({ index, call }) => ({
  index,
  inputHash: call.inputHash,
  offerHash: call.offerHash,
  firstReason: call.reason,
}));
const observed: BoundGaps[] = observations.map(({ index, input, call }) => {
  const hash = (value: unknown) =>
    createHash("sha256").update(JSON.stringify(value)).digest("hex");
  assert.equal(hash(input), call.inputHash, "corp_linear_gaps:captured_input");
  assert.equal(
    hash(input.alternatives),
    call.offerHash,
    "corp_linear_gaps:captured_offers",
  );
  const receipt = run.receipts.find((r) => r.index === index);
  assert(receipt, "corp_linear_gaps:captured_receipt");
  assert.deepEqual(call, receipt.call, "corp_linear_gaps:captured_scores");
  return {
    index,
    inputHash: call.inputHash,
    offerHash: call.offerHash,
    firstReason: call.reason,
    observation: observeLinearGaps(input, call),
  };
});
const diagnostics = summarizeLinearGaps(observed, receipts);
assert.equal(diagnostics.counts.comparisons, m.confirmed);
assert.equal(diagnostics.counts.complete, m.linear);
assert.deepEqual({ ...diagnostics.counts.reasons }, m.abstentions);
save(output, { schema, referenceHash, metrics: m, diagnostics });
console.log(
  JSON.stringify({
    schema,
    verified: true,
    actions: m.actions,
    replay: m.replay,
    finalHash: m.finalHash,
    counts: diagnostics.counts,
  }),
);
