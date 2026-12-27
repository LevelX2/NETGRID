import assert from "node:assert/strict";
import { init, manifest, save, screen, file } from "./development.mts";
const [operation, ...indices] = process.argv.slice(2);
if (operation === "init") init();
else {
  assert.equal(operation, "run");
  const starts = manifest();
  for (const n of indices.map(Number)) {
    const s = starts[n - 1]!;
    assert(s);
    const before = Date.now();
    const evidence = screen(s);
    save(file(s), evidence);
    console.log(
      "C3",
      n,
      evidence.result.kind,
      evidence.changes.find((c) => c.match)?.index ?? "-",
      Math.round((Date.now() - before) / 1000),
      "s",
    );
  }
}
