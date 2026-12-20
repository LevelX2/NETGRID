import assert from "node:assert/strict";
import { test } from "node:test";
import {
  cases,
  digest,
  pairedResult,
  schema,
  setup,
  slots,
  type RecordSlot,
  type Slot,
} from "./corp-linear-command-probe.mts";
import type { LinearActionProof } from "./corp-linear-full-evaluation.mts";

// Structural fixtures are receipt-validation probes, not simulated games.
function slot(name: Slot): RecordSlot {
  const c = cases.RTO;
  const proofs: LinearActionProof[] = Array.from(
    { length: c.index + 1 },
    (_, i) => ({
      index: i,
      side: "corp",
      type: "gain_credit",
      stateBefore: "state-" + i,
      stateAfter: "state-" + (i + 1),
      input: "input-" + i,
      legal: "legal-" + i,
      command: "cmd-" + i,
      randomness: "rng-" + i,
      history: "evt-" + i,
    }),
  );
  const proof = proofs.at(-1)!;
  return {
    schema,
    caseId: "RTO",
    slot: name,
    binding: {
      ...c,
      simulationRngSeed: c.seed + ":sim-rng",
      matchId: setup.matchId,
      maxActions: c.index + 1,
      deckHashes: ["c", "r"],
    },
    replay: true,
    endHash: proof.stateAfter,
    proofs,
    proofHash: digest(proofs),
    target: {
      beforeVersion: c.index,
      afterVersion: c.index + 1,
      beforeHash: proof.stateBefore,
      afterHash: proof.stateAfter,
      type: proof.type,
      afterLegalTypes: ["end_turn"],
      followed: [],
      offers: [],
      commandCount: 0,
      block: "no_strategic_choice",
      plannerSelection: null,
      receiptBinding: null,
    },
  };
}
test("a confirmed equal prefix with no live offers is not a switch", () => {
  const r = pairedResult(slots.map(slot));
  assert.equal(r.outcome, "no_distinct_free_offer");
  assert.equal(r.prefix, 23);
  assert.equal(r.commandChanged, false);
  assert.equal(r.bindingChanged, false);
});
test("duplicate slots and unconfirmed repeats cannot certify a result", () => {
  assert.throws(
    () => pairedResult(["B1", "L1", "B2", "L1"].map((s) => slot(s as Slot))),
    /unique_slot/,
  );
  const x = slots.map(slot);
  const bad = x[3]!;
  const proofs = bad.proofs.map((p, i) =>
    i ? p : { ...p, command: "changed" },
  );
  x[3] = { ...bad, proofs, proofHash: digest(proofs) };
  assert.throws(() => pairedResult(x), /repeat/);
});
test("equal commands do not excuse a different input or legal offer set before the comparison", () => {
  for (const k of ["input", "legal"] as const) {
    const x = slots.map(slot).map((r) => {
      if (!r.slot.startsWith("L")) return r;
      const proofs = r.proofs.map((p, i) => (i ? p : { ...p, [k]: "wrong" }));
      return { ...r, proofs, proofHash: digest(proofs) };
    });
    assert.throws(() => pairedResult(x), new RegExp("prefix_" + k));
  }
});
