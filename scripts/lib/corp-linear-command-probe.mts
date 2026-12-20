import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import {
  compareCommonPrefix,
  type LinearActionProof,
} from "./corp-linear-full-evaluation.mts";

export const schema = "corp-linear-command-probe-dev03" as const;
export const cases = {
  RTO: {
    seed: "2e5cc3f3b27d56eadd01e3f9d191f83c",
    corp: "standard_corp_rent_to_own_war_engine",
    runner: "standard_classic_runner_prep_economy_pressure_2026_07_01",
    index: 22,
  },
  ESCROW: {
    seed: "8d16680c719d25e36c40bdf3095a77fa",
    corp: "standard_corp_neon_escrow",
    runner: "standard_runner_trq25_p2r_1",
    index: 32,
  },
  "KEIN-AGENDA": {
    seed: "b636218e7c29a72be2ed266b24674252",
    corp: "standard_corp_mr96xg94",
    runner: "standard_runner_ice_destruction_runner",
    index: 21,
  },
} as const;
export type Case = keyof typeof cases;
export const slots = ["B1", "L1", "B2", "L2"] as const;
export type Slot = (typeof slots)[number];
export const setup = {
  matchId: "corp-strategic-choice-test",
  corpDifficulty: "hard",
  runnerDifficulty: "hard",
  rulesFormatId: "unlimited",
  agendaPointsToWin: 7,
} as const;

export const digest = (x: unknown) =>
  createHash("sha256").update(JSON.stringify(x)).digest("hex");

export type Target = {
  beforeVersion: number;
  afterVersion: number;
  beforeHash: string;
  afterHash: string;
  type: string;
  afterLegalTypes: string[];
  followed: string[];
  offers: readonly {
    index: number;
    role: string;
    provider: string;
    type: string;
    stop: string | null;
    limited: boolean | null;
  }[];
  commandCount: number;
  block: string | null;
  plannerSelection: number | null;
  receiptBinding: string | null;
};
export type RecordSlot = {
  schema: typeof schema;
  caseId: Case;
  slot: Slot;
  binding: {
    seed: string;
    simulationRngSeed: string;
    matchId: typeof setup.matchId;
    corp: string;
    runner: string;
    index: number;
    maxActions: number;
    deckHashes: readonly string[];
  };
  replay: true;
  endHash: string;
  target: Target;
  proofs: readonly LinearActionProof[];
  proofHash: string;
};

function validate(record: RecordSlot) {
  assert(
    Object.hasOwn(cases, record.caseId) && slots.includes(record.slot),
    "corp_command_probe:unknown_slot",
  );
  const c = cases[record.caseId],
    b = record.binding;
  assert.equal(record.schema, schema);
  assert.equal(record.replay, true);
  assert.equal(b.seed, c.seed);
  assert.equal(b.simulationRngSeed, c.seed + ":sim-rng");
  assert.equal(b.matchId, setup.matchId);
  assert.equal(b.corp, c.corp);
  assert.equal(b.runner, c.runner);
  assert.equal(b.index, c.index);
  assert.equal(b.maxActions, c.index + 1);
  assert.equal(b.deckHashes.length, 2);
  assert.equal(record.proofs.length, b.maxActions);
  assert.equal(digest(record.proofs), record.proofHash);
  const proof = record.proofs.at(-1)!;
  assert.equal(proof.index, c.index);
  assert.equal(proof.side, "corp");
  assert.equal(proof.stateBefore, record.target.beforeHash);
  assert.equal(proof.stateAfter, record.target.afterHash);
  assert.equal(proof.stateAfter, record.endHash);
  assert.equal(proof.type, record.target.type);
  assert(
    record.proofs.slice(0, -1).every((p) => p.call === undefined),
    "corp_command_probe:early_call",
  );
  if (proof.call) {
    assert.equal(proof.call.selected, record.target.plannerSelection);
    assert.equal(proof.call.used.length, record.target.offers.length);
    assert(record.target.receiptBinding);
    assert(record.target.commandCount >= 1);
  }
  assert(
    record.target.offers.every((x, i) => x.index === i),
    "corp_command_probe:offer_index",
  );
}

export function pairedResult(records: readonly RecordSlot[]) {
  assert.equal(records.length, slots.length, "corp_command_probe:slot_count");
  for (const r of records) validate(r);
  const get = (s: Slot) => {
    const m = records.filter((r) => r.slot === s);
    assert.equal(m.length, 1, "corp_command_probe:unique_slot");
    return m[0]!;
  };
  const b = get("B1"),
    l = get("L1"),
    b2 = get("B2"),
    l2 = get("L2");
  for (const x of [l, b2, l2]) {
    assert.equal(x.caseId, b.caseId);
    assert.deepEqual(x.binding, b.binding);
  }
  for (const [x, y] of [
    [b, b2],
    [l, l2],
  ] as const) {
    assert.equal(x.proofHash, y.proofHash, "corp_command_probe:repeat");
    assert.deepEqual(x.target, y.target, "corp_command_probe:repeat_target");
  }
  assert.deepEqual(
    b.target.offers,
    l.target.offers,
    "corp_command_probe:ordered_offers",
  );
  assert.equal(b.target.block, l.target.block, "corp_command_probe:block");
  const prefix = compareCommonPrefix(b.proofs, l.proofs);
  const bc = b.proofs.at(-1)!.call,
    lc = l.proofs.at(-1)!.call;
  if (prefix.firstCommandDifference) {
    assert.equal(
      prefix.firstCommandDifference.index,
      b.binding.index,
      "corp_command_probe:pre_target_difference",
    );
    assert(
      bc && lc && lc.linearApplied && b.target.commandCount > 1,
      "corp_command_probe:unwitnessed_switch",
    );
  }
  const differingFirstCommand = prefix.firstCommandDifference !== null;
  const differingRecipient =
    !differingFirstCommand &&
    b.target.receiptBinding !== null &&
    l.target.receiptBinding !== null &&
    b.target.receiptBinding !== l.target.receiptBinding;
  const outcome = differingFirstCommand
    ? "different_command"
    : differingRecipient
      ? "different_plan_same_command"
      : !bc || b.target.commandCount < 2
        ? "no_distinct_free_offer"
        : !lc?.linearApplied
          ? "unmeasurable"
          : digest(bc.usedLeaders) === digest(lc.usedLeaders)
            ? "same_leaders"
            : "different_leaders_same_binding";
  const { receiptBinding: _b, ...targetB } = b.target;
  const { receiptBinding: _l, ...targetL } = l.target;
  return {
    caseId: b.caseId,
    index: b.binding.index,
    prefix: prefix.matchedActions,
    deterministic: true,
    outcome,
    commandChanged: differingFirstCommand,
    bindingChanged: differingRecipient,
    scores: { B: bc?.used ?? null, L: lc?.used ?? null },
    leaders: { B: bc?.usedLeaders ?? null, L: lc?.usedLeaders ?? null },
    linearReason: lc?.reason ?? null,
    B: targetB,
    L: targetL,
  };
}
