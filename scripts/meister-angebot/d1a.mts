import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { load, folder, series, controls, run } from "./source.mts";
import { maestroPlanCompetition } from "../../packages/ai/src/runtime/maestro";
import { hash } from "../corp-paired-decks.mts";
import { save, read } from "../meister-c3/development.mts";
import { compareDecisionControls } from "../lib/corp-decision-control.mts";

type Data = ReturnType<typeof run>;
type Window = Data["windows"][number];
function offers(w: Window) {
  const d = w.decision;
  return (
    d?.options.map((o) => {
      const row = d.competition?.rows?.find((r) => r.index === o.index);
      const price = row && { ...row, index: undefined };
      return {
        key: hash(o.binding),
        action: o.binding.action,
        price: price ?? null,
      };
    }) ?? []
  );
}
function bind(data: Data, trial: Data) {
  assert.equal(data.config, trial.config);
  assert.equal(data.id, trial.id);
  assert(trial.replay && trial.maestro);
  assert(!data.competition && data.maestro);
  assert.deepEqual(trial.competition, {
    ...maestroPlanCompetition,
    earlierAgenda: true,
  });
  const split = data.audit.steps.findIndex(
    (v, i) => v !== trial.audit.steps[i],
  );
  if (split === -1) {
    compareDecisionControls(data.audit, trial.audit);
    assert.equal(data.final, trial.final);
  }
  const changes = [];
  for (const [k, w] of trial.windows.entries()) {
    if (split >= 0 && w.index > split) break;
    const old = data.windows[k]!;
    assert.equal(old.index, w.index);
    assert.equal(old.version, w.version);
    assert.equal(
      data.audit.windows[k]!.executed.input,
      trial.audit.windows[k]!.executed.input,
    );
    const before = offers(old),
      after = offers(w);
    const lost = before.filter((a) => !after.some((b) => a.key === b.key));
    const receipts = before.filter((a) =>
      after.some((b) => a.key === b.key && hash(a.price) !== hash(b.price)),
    );
    const repriced = receipts.filter((a) =>
      after.some((b) => a.key === b.key && a.price?.total !== b.price?.total),
    );
    const added = after.filter((a) => !before.some((b) => a.key === b.key));
    const changed = old.execution.action !== w.execution.action;
    const former = old.decision?.competition?.reason,
      now = w.decision?.competition?.reason;
    if (
      !added.length &&
      !lost.length &&
      !receipts.length &&
      !changed &&
      former === now
    )
      continue;
    const extra = added.map((a) => {
      const h = w.candidates.find(
        (x) => x.score?.additional && x.action === a.action,
      );
      assert(h && h.beforeScoreTrial?.feasible === false && w.clicks > 1);
      return { ...a, initial: h.beforeScoreTrial, score: h.score };
    });
    changes.push({
      id: w.index,
      clicks: w.clicks,
      before,
      extra,
      lost,
      receipts,
      repriced,
      former,
      now,
      old: old.execution.action,
      played: w.execution.action,
      changed,
      lostChange: former === "change" && now !== "change",
    });
  }
  return { id: data.id, split, changes };
}
const [mode, name, ...chosen] = process.argv.slice(2);
assert(
  (mode === "run" || mode === "check") && name && /^[a-z0-9-]+$/.test(name),
);
const ids = [...series, ...controls];
if (chosen.length)
  assert(mode === "run" && chosen.every((id) => ids.includes(id)));
for (const id of chosen.length ? chosen : ids) {
  const base = load(id);
  const path = folder + "/" + name + "-" + id + ".json";
  if (mode === "run") {
    const trial = run(id, true, true, true);
    const revision = execFileSync("git", ["rev-parse", "HEAD"], {
      encoding: "utf8",
    }).trim();
    save(path, { revision, base: base.digest, digest: hash(trial), trial });
  }
  const saved = read(path);
  assert.equal(saved.base, base.digest);
  assert.equal(saved.digest, hash(saved.trial));
  const summary = bind(base.data, saved.trial);
  console.log(
    id,
    summary.split,
    summary.changes
      .map((c) => [
        c.id,
        c.extra.map((x) => [x.action, x.price?.total]),
        c.lost.length,
        c.receipts.length,
        c.repriced.length,
        c.former,
        c.now,
        c.changed,
        c.lostChange,
      ])
      .map((v) => JSON.stringify(v)),
  );
}
