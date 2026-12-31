import assert from "node:assert/strict";
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { gzipSync, gunzipSync } from "node:zlib";
import { hash } from "../corp-paired-decks.mts";
import { type Manifest } from "./design.mts";
import { type Run, type Method } from "./capture.mts";

export function save(folder: string, plan: Manifest, game: Run) {
  const data = { plan: plan.digest, game };
  const bytes = gzipSync(JSON.stringify({ ...data, digest: hash(data) }), {
    level: 3,
  });
  writeFileSync(
    join(folder, game.start.id + "-" + game.method + ".json.gz"),
    bytes,
    { flag: "wx" },
  );
}
export function read(
  folder: string,
  plan: Manifest,
  i: number,
  method: Method,
) {
  const deal = plan.starts[i]!;
  assert(deal.order.includes(method));
  const file = join(folder, deal.start.id + "-" + method + ".json.gz");
  const { digest, ...data } = JSON.parse(
    gunzipSync(readFileSync(file)).toString("utf8"),
  );
  assert.equal(hash(data), digest);
  assert.equal(data.plan, plan.digest);
  const g: Run = data.game;
  assert.deepEqual(g.start, deal.start);
  assert(g.method === method && g.details === plan.details && g.result.replay);
  assert.equal(g.journal.length, g.result.actions);
  assert.equal(g.journal.at(-1)?.state, g.result.hash);
  assert(
    g.result.kind === "game_result" ||
      (g.result.kind === "action_limit" && g.journal.length === plan.limit),
  );
  return g;
}

export function paired(a: Run, b: Run) {
  assert.deepEqual(a.start, b.start);
  let paired = 0;
  for (const [i, x] of a.journal.entries()) {
    const y = b.journal[i];
    assert(
      y &&
        y.side === x.side &&
        y.input === x.input &&
        y.memory === x.memory &&
        y.random === x.random,
      "meister:prefix:" + i,
    );
    const left = a.windows.find((w) => w.index === i),
      right = b.windows.find((w) => w.index === i);
    assert.equal(!!left, !!right);
    if (left && right) {
      if (left.type !== "end_turn" || right.type !== "end_turn") paired++;
      const proof = (row: typeof left) => ({
        action: row.action,
        executor: row.executor,
        root: row.root,
        need: row.need,
        resolution: row.resolution,
        binding: row.choice?.bindings[row.choice.selected],
        reason: row.choice?.competition?.reason,
        block: row.choice?.block,
        selected: row.choice?.selected,
        reference: row.choice?.reference,
      });
      const l = proof(left),
        r = proof(right);
      const samePlan =
        l.executor === r.executor &&
        l.root === r.root &&
        l.need === r.need &&
        hash(l.resolution) === hash(r.resolution) &&
        l.binding?.candidate === r.binding?.candidate &&
        l.binding?.plan === r.binding?.plan &&
        l.binding?.step === r.binding?.step &&
        l.binding?.invocation === r.binding?.invocation;
      if (x.step !== y.step || x.after !== y.after || !samePlan)
        return {
          paired,
          first: {
            index: i,
            kind:
              x.action !== y.action
                ? "action"
                : x.binding !== y.binding || !samePlan
                  ? "binding"
                  : x.after !== y.after
                    ? "memory"
                    : "effect",
            memoryChanges: Object.keys({ ...x.saved, ...y.saved }).filter(
              (key) => x.saved?.[key] !== y.saved?.[key],
            ),
            left: l,
            right: r,
          },
        };
    }
    assert(
      x.step === y.step && x.after === y.after,
      "meister:non_main_change:" + i,
    );
  }
  assert.equal(a.result.actions, b.result.actions);
  assert.equal(a.result.hash, b.result.hash);
  return { paired, first: null };
}
