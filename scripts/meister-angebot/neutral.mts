import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { folder, run, load } from "./source.mts";
import { save, read } from "../meister-c3/development.mts";
import { compareDecisionControls } from "../lib/corp-decision-control.mts";
import { hash } from "../corp-paired-decks.mts";

const [step, label, baseLabel = label] = process.argv.slice(2);
assert(
  (step === "before" || step === "after") &&
    label &&
    baseLabel &&
    /^[a-z0-9-]+$/.test(baseLabel) &&
    /^[a-z0-9-]+$/.test(label),
);
const file = folder + "/" + label;
const revision = execFileSync("git", ["rev-parse", "HEAD"], {
  encoding: "utf8",
}).trim();
const diff = hash(
  execFileSync(
    "git",
    [
      "diff",
      "--no-color",
      "--no-ext-diff",
      "HEAD",
      "--",
      "packages/ai/src/corp",
      "packages/ai/src/runtime",
      "packages/ai/src/plans",
      "scripts/meister-c3/pair.mts",
    ],
    { encoding: "utf8" },
  ).replaceAll("\r\n", "\n"),
);
for (const id of ["fast", "7", "38"]) {
  for (const maestro of [false, true]) {
    const key = id + "-" + (maestro ? "H" : "Oldboy");
    const result = run(id, false, maestro);
    const data = JSON.parse(JSON.stringify(result)) as typeof result;
    if (maestro) compareDecisionControls(load(id).data.audit, data.audit);
    const record = { revision, diff, digest: hash(data), data };
    if (step === "after") {
      const base = read(folder + "/" + baseLabel + "-" + key + "-before.json");
      assert.equal(base.digest, hash(base.data));
      compareDecisionControls(base.data.audit, data.audit);
      assert.deepEqual(base.data, data);
    }
    save(file + "-" + key + "-" + step + ".json", record);
    console.log(step, key, data.actions, data.final, data.replay);
  }
}
