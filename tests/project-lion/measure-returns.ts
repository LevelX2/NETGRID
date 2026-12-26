// node --import tsx tests/project-lion/measure-returns.ts
import { readFileSync } from "node:fs";
import assert from "node:assert/strict";
import ts from "typescript";
import type { GameState } from "../../packages/shared/src/index";
import { validateGameState, hashState } from "../../packages/engine/src/index";
import {
  apply,
  setCardCounterForTest,
  toCorpTurnFromRunnerMain,
  toRunnerTurnFromCorpMain,
} from "../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import { answer, markerFixture, start, steps } from "./marker-fixture";
import { paidReturnFixture } from "./paid-return-fixture";

const file = "packages/shared/src/game-state.ts";
const tree = ts.createSourceFile(
  file,
  readFileSync(file, "utf8"),
  ts.ScriptTarget.Latest,
);
const declaration = tree.statements.find(
  (s) => ts.isTypeAliasDeclaration(s) && s.name.text === "GameState",
);
assert(
  declaration &&
    ts.isTypeAliasDeclaration(declaration) &&
    ts.isTypeLiteralNode(declaration.type),
);
const fields = declaration.type.members.filter(ts.isPropertySignature);
const optional = fields.filter((f) => f.questionToken);
console.log(
  "GameState",
  fields.length,
  optional.length,
  optional.filter((f) => f.name.getText(tree).startsWith("pending")).length,
);

function bytes(value: unknown) {
  assert.notEqual(value, undefined);
  return Buffer.byteLength(JSON.stringify(value), "utf8");
}

function snapshot(
  label: string,
  s: GameState,
  values: Record<string, unknown>,
) {
  const restored = JSON.parse(JSON.stringify(s)) as GameState;
  assert.deepEqual(validateGameState(restored).errors, []);
  assert.equal(hashState(restored), hashState(s));
  console.log(
    label,
    JSON.stringify(
      Object.fromEntries(
        Object.entries(values).map(([field, value]) => [field, bytes(value)]),
      ),
    ),
  );
}
function closed(s: GameState) {
  snapshot("closed", s, {});
  for (const field of [
    s.pendingChoice,
    s.executionStack,
    s.run?.startDamage,
    s.pendingFirstDamageRewards,
    s.pendingAddTagContinuation,
    s.pendingTagDamageReactions,
    s.pendingCorpCreditGainReplacement,
    s.pendingRunEndCreditRewards,
    s.pendingMaintenanceEntryCreditRewards,
    s.pendingRunTagReceiptRemoval,
    s.eventModificationWindow,
    s.replacementWindow,
    s.runnerDrawSequence,
    s.imminentEvent,
  ])
    assert.equal(field, undefined);
}

const tax = markerFixture({
  count: 0,
  hand: 2,
  ice: false,
  tax: true,
  agendas: [724, 724],
  hardware: 340,
});
const receipt = answer(
  apply(tax, "runner", (a) => a.type === "draw_card"),
  "take_tag",
);
const pending = receipt.pendingAddTagContinuation;
assert(pending?.kind === "runner_draw_tax");
snapshot("tax", receipt, {
  resolving: receipt.pendingTagDamageReactions?.resolving,
  receiptPublished: pending.receiptPublished,
});
const first = answer(receipt, "pass");
snapshot("reward", first, {
  tagReturn: first.pendingFirstDamageRewards?.tagReturn,
  reward: first.pendingFirstDamageRewards,
});
closed(steps(first, "draw", "pay_credit", "pass"));

const turn = markerFixture({
  count: 0,
  hand: 4,
  ice: false,
  tax: true,
  agendas: [724],
});
setCardCounterForTest(turn, turn.runner.identity, "trace_tag_counter", 1);
const earned = toRunnerTurnFromCorpMain(toCorpTurnFromRunnerMain(turn));
const parent = earned.pendingFirstDamageRewards!.tagReturn!;
assert(parent.continuation?.kind === "runner_start_turn");
snapshot("runnerStart", earned, {
  tagReturn: parent,
  receivedTags: parent.continuation.receivedTags,
});
closed(steps(earned, "draw", "take_tag"));

const paid = paidReturnFixture().state;
assert(paid.pendingFirstDamageRewards && paid.pendingCorpCreditGainReplacement);
assert.equal(paid.pendingChoice?.side, "corp");
assert.equal(paid.pendingRunEndCreditRewards?.suspendedChoice?.side, "runner");
snapshot("income", paid, {
  parked: paid.pendingRunEndCreditRewards?.suspendedChoice,
});
const resumed = steps(paid, "redirect_1", "redirect_0");
snapshot("resumed", resumed, { choice: resumed.pendingChoice });
closed(answer(resumed, "draw"));

const initial = markerFixture({ hand: 5, agendas: [64], copies: 0 });
setCardCounterForTest(initial, initial.runner.identity, "mastiff", 1);
const id = initial.corp.scoreArea[0]!;
const order = start(initial);
const pdca = answer(order, "marker_cerberus");
const repeat = answer(pdca, `replace_${id}_0`);
for (const [label, state] of [
  ["order", order],
  ["pdca", pdca],
  ["again", repeat],
] as const) {
  snapshot(label, state, {
    startDamage: state.run?.startDamage,
    choice: state.pendingChoice,
    ...(state.executionStack && {
      stack: state.executionStack,
      event: state.imminentEvent,
    }),
  });
}
closed(steps(repeat, "marker_mastiff", `replace_${id}_1`, `replace_${id}_0`));
