import assert from "node:assert/strict";
import { mkdirSync } from "node:fs";
import { hash } from "../corp-paired-decks.mts";
import { starts, file, read, save } from "../meister-c3/development.mts";
import { play, verifyPair } from "./paired.mts";

const folder = "docs/Berichte/Projekt-Meister/Gegenwege";
const [job, name] = process.argv.slice(2);
assert(job === "anchor" || job === "fresh");
assert(name && /^[a-z0-9-]+$/.test(name));
const out = folder + "/" + name;
mkdirSync(folder, { recursive: true });
mkdirSync(out);
const pool = starts();
const planned =
  job === "anchor"
    ? [pool[37]!]
    : [6, 4, 7].map((n) => {
        const id = "meister-pairs-v1-" + n;
        return {
          ...pool[n - 1]!,
          id,
          seed: hash([id, "game"]),
          simulationRngSeed: hash([id, "ai"]),
        };
      });
save(out + "/manifest.json", {
  planned,
  selection:
    job === "anchor"
      ? "C3 38/121"
      : "first free H change, stop after first pair",
});
for (const start of planned) {
  const base = out + "/" + start.id;
  const a = play(start, {
    kind: "discover",
    ...(job === "anchor" ? { at: 121 } : {}),
    lock(choice) {
      save(base + "-before.json", { start, choice });
    },
  });
  save(base + "-H.json", a);
  if (!a.choice) {
    console.log(start.id, "no free change", a.result.seconds);
    continue;
  }
  if (job === "anchor") {
    const old = read(file(start));
    assert.equal(hash(old.audit), hash(a.audit), "C3:changed_control");
    assert.equal(old.result.final, a.result.final);
  }
  const b = play(start, {
    kind: "retain",
    expected: read(base + "-before.json").choice,
  });
  assert(b.choice);
  verifyPair(a, b);
  save(base + "-retained.json", b);
  console.log(
    start.id,
    a.choice.index,
    a.executed.executed.type,
    b.executed.executed.type,
    a.result,
    b.result,
  );
  break;
}
