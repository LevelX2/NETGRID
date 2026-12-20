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
import { hashState } from "../packages/engine/src/index.ts";
import type {
  AiDecisionInput,
  GameState,
} from "../packages/shared/src/index.ts";
import type {
  CorpStrategyBatch,
  CorpStrategicInput,
} from "../packages/ai/src/simulation";
import { play } from "./corp-linear-full-dev01.mts";
import {
  inspectOperationBoundary,
  operationBoundaryRun,
  safeOperationPrefix,
} from "./lib/corp-operation-boundary.mts";

const indices = [87, 88] as const;
const fullHash =
  "166e0b1805839273369f246da41999a48aee3853d19d6a245f2a9c9e2e44ffbd";
const gapsHash =
  "d190b51c9991fb6ad815b0516b8b2faf184221d38483f8fc81044fe7768697eb";
const hash = (data: unknown) =>
  createHash("sha256").update(JSON.stringify(data)).digest("hex");
function read<T>(path: string, expected: string) {
  const bytes = readFileSync(path);
  assert.equal(
    createHash("sha256").update(bytes).digest("hex"),
    expected,
    "corp_operation_bound:input_hash",
  );
  return JSON.parse(bytes.toString("utf8")) as T;
}
function save(path: string, data: unknown) {
  const fd = openSync(path, "wx", 0o600);
  try {
    writeFileSync(fd, JSON.stringify(data, null, 2) + "\n");
    fsyncSync(fd);
  } finally {
    closeSync(fd);
  }
}
type Run = ReturnType<typeof play>;
type Window = CorpStrategyBatch["windows"][number];
const [output, fullPath, gapsPath, ...rest] = process.argv.slice(2);
assert(
  output && fullPath && gapsPath && !rest.length,
  "corp_operation_bound:usage OUTPUT FULL_JSON GAPS_JSON",
);
const full = read<
  Pick<Run, "start" | "deckBindings"> & {
    arms: Array<Run["metrics"] & { arm: string; repetition: number }>;
  }
>(fullPath, fullHash);
const gaps = read<{
  metrics: Run["metrics"];
  diagnostics: {
    rows: Array<{
      actionIndex: number;
      firstReason: string;
      rows: Array<{
        index: number;
        role: string;
        provider: string;
        stop: string;
      }>;
    }>;
  };
}>(gapsPath, gapsHash);
const l1 = full.arms.find((a) => a.arm === "L" && a.repetition === 1);
assert(
  l1 && l1.actions === 141 && l1.replay && l1.finalHash === "fnv1a:c2bca51d",
);
assert(!existsSync(output), "corp_operation_bound:already_saved");
save(output + ".attempt", {
  schema: operationBoundaryRun,
  start: full.start,
  deckBindings: full.deckBindings,
  fullHash,
  gapsHash,
});
const important = (i: number) => indices.some((n) => n === i);
const captures = new Map<
    number,
    { input: AiDecisionInput; stateBefore: GameState }
  >(),
  choices = new Map<number, Window>(),
  offers = new Map<number, CorpStrategicInput>();
const run = play(
  "L",
  1,
  (index, input) => {
    if (important(index)) offers.set(index, input);
  },
  {
    afterApplied(snapshot) {
      if (important(snapshot.actionIndex))
        captures.set(snapshot.actionIndex, snapshot);
    },
    window(window) {
      if (important(window.index)) choices.set(window.index, window);
    },
  },
);
assert.deepEqual(run.start, full.start, "corp_operation_bound:start");
assert.deepEqual(
  run.deckBindings,
  full.deckBindings,
  "corp_operation_bound:decks",
);
for (const k of [
  "actions",
  "replay",
  "termination",
  "finalHash",
  "winner",
  "commandSequenceSha256",
  "stateSequenceSha256",
  "evidenceSha256",
] as const) {
  assert.equal(run.metrics[k], l1[k], "corp_operation_bound:L1:" + k);
  assert.equal(
    run.metrics[k],
    gaps.metrics[k],
    "corp_operation_bound:gaps:" + k,
  );
}
assert.deepEqual(run.metrics.points, l1.points);
const rows = indices.map((index) => {
  const historical = gaps.diagnostics.rows.find((r) => r.actionIndex === index);
  const old = historical?.rows.filter((r) => r.stop === "information_boundary");
  assert(old?.length === 1 && historical?.firstReason === "incomplete");
  const i = old[0]!.index,
    w = choices.get(index),
    snapshot = captures.get(index),
    o = offers.get(index);
  const c = w?.domain?.search.strategicChoice;
  assert(c && snapshot && o && w, "corp_operation_bound:missing_bound_frame");
  const { input, stateBefore } = snapshot;
  assert.equal(hashState(stateBefore), run.proofs[index]?.stateBefore);
  const version = input.playerView.stateVersion;
  assert.equal(version, c.version);
  assert.equal(w.before.stateVersion, version);
  assert.equal(c.index, index);
  assert.equal(hash(o), run.proofs[index]?.call?.inputHash);
  assert.equal(hash(c.options), run.proofs[index]?.call?.offerHash);
  const offer = c.options[i],
    binding = c.bindings[i];
  assert(offer && binding && offer.outlook?.stop === "information_boundary");
  assert.equal(offer.role, old[0]!.role);
  assert.equal(offer.provider, old[0]!.provider);
  const action = input.legalActions.find((a) => a.actionId === binding.action);
  assert(
    action?.type === "play_operation",
    "corp_operation_bound:unconfirmed_operation_root",
  );
  const diagnosis = inspectOperationBoundary(
    stateBefore,
    input,
    action,
    offer.outlook.steps.length,
    offer.outlook.stop,
  );
  assert(diagnosis, "corp_operation_bound:unconfirmed_first_step");
  const cash = c.options.flatMap((alternative, j) => {
    const a = input.legalActions.find(
      (a) => a.actionId === c.bindings[j]?.action,
    );
    const step = alternative.outlook?.steps[0];
    if (a?.type !== "gain_credit" || step?.type !== "gain_credit") return [];
    return [
      {
        index: j,
        visible: safeOperationPrefix(input, { version, action: a }),
        afterKnownClick: { credits: step.cashAfter, clicks: step.clicksAfter },
        outlookStop: alternative.outlook?.stop ?? null,
      },
    ];
  });
  return {
    index,
    version,
    offerIndex: i,
    role: offer.role,
    provider: offer.provider,
    bindingStatus: "current_unique",
    plannedPrefixSteps: offer.outlook.steps.map((s) => s.type),
    recordedStop: offer.outlook.stop,
    firstConfirmedCause: diagnosis.firstConfirmedCause,
    safe: diagnosis.safe,
    comparisonCash: cash,
    otherLegalBasicCredit: input.legalActions.flatMap((a) =>
      a.type === "gain_credit" &&
      !cash.some((x) => c.bindings[x.index]?.action === a.actionId)
        ? [safeOperationPrefix(input, { version, action: a })]
        : [],
    ),
    // Optional opaque definition equivalence only; never export the instance.
    privateDefinition:
      input.playerView.own.gripOrHq.find(
        (card) => card.instanceId === action.source,
      )?.definitionId ?? null,
  };
});
const sameDefinition =
  rows[0]!.privateDefinition !== null &&
  rows[0]!.privateDefinition === rows[1]!.privateDefinition;
const safeRows = rows.map(({ privateDefinition: _, ...row }) => row);
save(output, {
  schema: operationBoundaryRun,
  sameDefinition,
  rows: safeRows,
  verified: {
    actions: run.metrics.actions,
    replay: run.metrics.replay,
    finalHash: run.metrics.finalHash,
    commands: run.metrics.commandSequenceSha256,
    states: run.metrics.stateSequenceSha256,
    evidence: run.metrics.evidenceSha256,
    elapsedMs: run.metrics.elapsedMs,
  },
});
console.log(
  JSON.stringify({
    diagnostic: operationBoundaryRun,
    verified: true,
    actions: run.metrics.actions,
    classified: safeRows.filter((r) => r.firstConfirmedCause).length,
  }),
);
