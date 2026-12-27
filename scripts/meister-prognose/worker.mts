import assert from "node:assert/strict";
import {
  readFileSync,
  writeFileSync,
  existsSync,
  mkdirSync,
  linkSync,
} from "node:fs";
import { join } from "node:path";
import { hash } from "../corp-paired-decks.mts";
import { design, catalog } from "./design.mts";
import { capture, predictors } from "./capture.mts";

const [, file, mode, limit, lane, count] = process.argv;
assert(file && mode);
const out = join(process.cwd(), "docs/Berichte/Projekt-Meister/Prognose", mode);
const output = join(out, "results");
mkdirSync(output, { recursive: true });
const manifest = {
  ...design(),
  predictors,
  runtime: process.version,
  bundle: hash(readFileSync(file, "utf8")),
};
const binding = hash(manifest);
const ledger = join(out, "manifest.json");
function publish(path: string, value: unknown) {
  const temp = path + "." + process.pid + "." + Date.now() + ".tmp";
  writeFileSync(temp, JSON.stringify(value) + "\n", { flag: "wx" });
  linkSync(temp, path);
}
if (!limit) {
  if (existsSync(ledger))
    assert.equal(hash(JSON.parse(readFileSync(ledger, "utf8"))), binding);
  else publish(ledger, manifest);
  console.log("Bound", binding);
} else {
  assert(count && lane);
  assert.equal(hash(JSON.parse(readFileSync(ledger, "utf8"))), binding);
  const games =
    limit === "check"
      ? manifest.checks
      : manifest.starts.filter((s) => {
          const tail = s.id.slice(-3);
          const late = s.split === "final" || s.split === "known";
          return (
            limit.startsWith("final-") === late &&
            Number(tail) <=
              Number(limit.split("-").pop()) *
                (s.split === "known" ? 0.1 : s.split === "train" ? 0.5 : 0.2)
          );
        });
  const decks = catalog();
  for (let i = Number(lane); i < games.length; i += Number(count)) {
    const start = games[i]!;
    const path = join(output, start.id + ".json");
    if (existsSync(path)) {
      const saved = JSON.parse(readFileSync(path, "utf8"));
      assert.equal(saved.binding, binding);
      assert.equal(saved.start, hash(start));
      assert.equal(saved.checksum, hash(saved.result));
      continue;
    }
    const result = capture(start, decks);
    publish(path, {
      binding,
      start: hash(start),
      checksum: hash(result),
      result,
    });
    console.log(
      start.id,
      result.trace.actions,
      result.seconds.toFixed(2),
      result.rssKiB,
    );
  }
}
