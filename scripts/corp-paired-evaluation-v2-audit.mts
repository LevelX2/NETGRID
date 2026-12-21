import {
  play,
  firstDifference,
  assertPrefix,
} from "./corp-paired-evaluation-v2-native.mts";
import { design, hash } from "./corp-paired-decks.mts";
import { readFileSync, readdirSync } from "node:fs";
import assert from "node:assert/strict";
import { isAbsolute } from "node:path";
const old = process.argv[2];
assert(
  old && isAbsolute(old),
  "pass the historical private checkpoint directory",
);
const frozen = JSON.parse(readFileSync(old + "/models.json", "utf8"));
assert.equal(
  hash([frozen.binding, frozen.data]),
  frozen.checksum,
  "model checkpoint seal",
);
const {
  data: { models },
} = frozen;
assert.equal(
  hash(models),
  "b5d03900b4073f64d3661fab5d8d78df69568e3a673820f5ba527a88161d2b0d",
);
let failures = 0;
for (const f of readdirSync(old).filter((f) => /^(known|heldout)-/.test(f))) {
  const seal = JSON.parse(readFileSync(old + "/" + f, "utf8"));
  if (hash([seal.binding, seal.data]) !== seal.checksum) throw Error("seal");
  const r = seal.data.result;
  const failed =
    r.comparisons?.filter((c: { diagnosis?: string }) =>
      c.diagnosis?.startsWith("pair:prefix_offer_binding"),
    ) ?? [];
  if (!failed.length) continue;
  const start = design().starts.find((s) => s.id + ".json" === f)!;
  const a = play(start);
  if (hash(a.summary) !== hash(r.reference))
    throw Error("reference outcome differs");
  for (const c of failed) {
    try {
      const b = play(start, models[c.method]);
      const i = firstDifference(a.actions, b.actions)!;
      assertPrefix(a.actions, b.actions, i);
      const p = (x: ReturnType<typeof play>) =>
        x.receipts.filter(([j]) => j < i);
      const oldHashes = [hash(p(a)), hash(p(b))];
      if (!oldHashes.every((h) => c.diagnosis.includes(h)))
        throw Error("historical diagnostic hash not recreated");
      const fields = new Set();
      const m = new Map(p(b));
      const n = new Map(p(a));
      for (const j of new Set([...m.keys(), ...n.keys()])) {
        const x = n.get(j),
          y = m.get(j);
        if (!x || !y) {
          if (x !== y) fields.add("missing-receipt");
          continue;
        }
        for (const k of new Set([...Object.keys(x), ...Object.keys(y)]))
          if (
            hash((x as Record<string, unknown>)[k] ?? null) !==
            hash((y as Record<string, unknown>)[k] ?? null)
          )
            fields.add(k);
      }
      console.log(
        JSON.stringify({
          start: start.id,
          method: c.method,
          fields: [...fields].sort(),
          historicProof: true,
        }),
      );
    } catch (e) {
      failures++;
      console.log(
        JSON.stringify({
          start: start.id,
          method: c.method,
          issue: e instanceof Error ? e.message : String(e),
        }),
      );
    }
  }
}
if (failures) process.exitCode = 1;
