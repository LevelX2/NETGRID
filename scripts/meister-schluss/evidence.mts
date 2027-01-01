import assert from "node:assert/strict";
import { gzipSync, gunzipSync } from "node:zlib";
import { hash } from "../corp-paired-decks.mts";
import { checkRun } from "../meister-spielvergleich.mts";
import type { Run } from "../meister-zwischen/capture.mts";
import { paired } from "../meister-zwischen/pair.mts";
import { arms, type Schedule } from "./design.mts";
import type { FinalRow } from "./evaluate.mts";

export type Arm = (typeof arms)[number];
export type Deal = Schedule["starts"][number];
export type Packed = { digest: string; payload: Uint8Array };

export function pack(revision: string, game: Run): Packed {
  const data = { revision, game };
  return {
    digest: hash(data),
    payload: gzipSync(JSON.stringify(data), { level: 3 }),
  };
}

export function unpack(
  revision: string,
  deal: Deal,
  arm: Arm,
  record: Packed,
): Run {
  const data = JSON.parse(gunzipSync(record.payload).toString("utf8"));
  assert.equal(hash(data), record.digest, "meister:journal_checksum");
  assert.equal(data.revision, revision, "meister:journal_revision");
  const g: Run = data.game;
  assert.deepEqual(g.start, deal.start, "meister:start");
  assert(g.method === arm && g.details === false, "meister:method");
  checkRun(g, 600);
  assert(
    g.journal.length === g.result.actions &&
      g.journal.at(-1)?.state === g.result.hash,
    "meister:final_state",
  );
  assert(Number.isFinite(g.result.ms) && g.result.ms >= 0, "meister:duration");
  for (const w of g.windows) {
    const { resolution, choice } = w;
    if (resolution.kind === "engine_window") {
      assert(w.kind === "engine_window" && !choice, "meister:engine_window");
      continue;
    }
    // A randomized installation binds the planned offer before the engine
    // selects a concrete action. decisionControl checked the applied action.
    const link = choice?.bindings[choice.selected];
    assert(
      choice?.index === w.index &&
        link?.action === resolution.actionId &&
        link.plan === resolution.planId &&
        (w.kind === "randomized" || resolution.actionId === w.action),
      "meister:choice_binding:" + w.index,
    );
  }
  return g;
}

// The recorded proof always compares prior H to current H even when the
// candidate ran first. Stop comparing decisions as soon as the prefix ends.
export function inspect(
  revision: string,
  deal: Deal,
  records: Record<Arm, Packed>,
) {
  const a = unpack(revision, deal, arms[0], records.pre_stage_2);
  const b = unpack(revision, deal, arms[1], records.reference);
  const { first, paired: pairedMain } = paired(a, b);
  let firstStateIndex: number | null = null;
  for (let i = 0; i < Math.max(a.journal.length, b.journal.length); i++) {
    if (a.journal[i]?.state !== b.journal[i]?.state) {
      firstStateIndex = i;
      break;
    }
  }
  if (firstStateIndex === null) {
    const { ms: _a, ...left } = a.result,
      { ms: _b, ...right } = b.result;
    assert.deepEqual(left, right, "meister:outcome_without_state_change");
  } else {
    assert(
      first && first.index <= firstStateIndex,
      "meister:state_before_first_difference",
    );
  }
  const { id, corp, runner } = deal.start;
  const receipt = {
    revision,
    id,
    journals: deal.order.map((arm) => ({ arm, digest: records[arm].digest })),
    pairedMain,
    first,
    firstStateIndex,
  };
  const elapsed = (g: Run) =>
    g.windows.filter((w) => w.type !== "end_turn").map((w) => w.elapsed);
  const row: FinalRow = {
    id,
    corp,
    runner,
    pre_stage_2: a.result,
    reference: b.result,
    pairedMain,
    firstStateIndex,
    first: first
      ? {
          index: first.index,
          kind: first.kind,
          memoryChanges: first.memoryChanges,
        }
      : null,
    elapsed: { pre_stage_2: elapsed(a), reference: elapsed(b) },
  };
  return { receipt, row };
}
