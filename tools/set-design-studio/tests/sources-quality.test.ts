import assert from "node:assert/strict";
import {
  mkdtempSync,
  mkdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { test } from "node:test";
import { hash, importSources, ruleContractPaths } from "../src/sources.ts";

const repository = fileURLToPath(new URL("../../..", import.meta.url));

test("Studio bindet die vollständigen aktuellen Mechanikregeln aus dem Quellcheckout", () => {
  const bundle = importSources(repository);
  assert.equal(bundle.ruleContracts.length, 2);
  for (const sourcePath of ruleContractPaths) {
    const body = readFileSync(
      path.join(repository, sourcePath),
      "utf8",
    ).replace(/\r\n/g, "\n");
    const rule = bundle.ruleContracts.find(
      (entry) => entry.sourcePath === sourcePath,
    )!;
    assert.equal(rule.body, body);
    assert.equal(rule.hash, hash(body));
    assert.ok(
      bundle.manifest.some(
        (entry) => entry.path === sourcePath && entry.hash === rule.hash,
      ),
    );
  }
});

test("Fehlende gemeinsame Mechanikregel verhindert den Quellenimport", (t) => {
  const directory = mkdtempSync(path.join(tmpdir(), "netgrid-studio-rules-"));
  t.after(() => {
    assert.equal(path.dirname(path.resolve(directory)), path.resolve(tmpdir()));
    rmSync(directory, { recursive: true });
  });
  const framework = path.join(
    directory,
    "docs/architecture/card-rules/custom-expansion-design-framework.md",
  );
  mkdirSync(path.dirname(framework), { recursive: true });
  writeFileSync(
    framework,
    "Ein isolierter Quellenimport ohne Mechanikvertrag.",
  );
  assert.throws(() => importSources(directory), { code: "ENOENT" });
});
