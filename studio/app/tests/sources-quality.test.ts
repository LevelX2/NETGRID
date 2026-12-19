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
import { hash, importSources, loadRoles } from "../src/sources.ts";
import {
  authoringCatalogPath,
  loadAuthoringSources,
  readAuthoringCatalog,
  renderingSourcePaths,
} from "../src/authoring-sources.ts";

const repository = fileURLToPath(new URL("../../..", import.meta.url));

test("Die Koordination nutzt Sol mit hoher Denkintensität, die technische Prüfung bleibt getrennt", () => {
  const roles = loadRoles(repository);
  const execution = (id: string) =>
    roles.find((role) => role.id === id)!.execution!;
  assert.equal(execution("coordinator").model, "gpt-6.1-sol");
  assert.equal(execution("coordinator").reasoningEffort, "high");
  assert.equal(execution("balance-reviewer").model, "gpt-6-astra");
  assert.equal(execution("rules-editor").model, "gpt-6-astra");
});
test("Normale Kartenarbeit und Studio erhalten dieselben vollständigen Regeln, Rahmenvorgaben und Quellenhashes", () => {
  const normal = loadAuthoringSources(repository);
  const studio = importSources(repository);
  assert.ok(normal.documents.some((entry) => entry.group === "rules"));
  assert.ok(normal.documents.some((entry) => entry.group === "layout"));
  for (const document of normal.documents) {
    assert.deepEqual(
      studio.authoringSources.find(
        (entry) => entry.sourcePath === document.sourcePath,
      ),
      document,
    );
    assert.equal(
      document.body,
      readFileSync(path.join(repository, document.sourcePath), "utf8").replace(
        /\r\n/g,
        "\n",
      ),
    );
    assert.equal(document.hash, hash(document.body));
  }
  for (const source of normal.manifest)
    assert.deepEqual(
      studio.manifest.find((entry) => entry.path === source.path),
      source,
    );
  assert.equal(
    studio.setBrief.sourcePath,
    path.join(repository, "docs/set-design/sets/maintenance-window/brief.md"),
  );
  assert.equal(
    studio.setBrief.body,
    normal.documents.find((entry) => entry.group === "set")!.body,
  );
});

test("Fehlende gemeinsame Rahmenquelle scheitert mit ihrem konkreten Pfad; geänderte Quellen ändern die Bindung", (t) => {
  const directory = mkdtempSync(
    path.join(tmpdir(), "netgrid-authoring-sources-"),
  );
  t.after(() => {
    assert.equal(path.dirname(path.resolve(directory)), path.resolve(tmpdir()));
    rmSync(directory, { recursive: true });
  });
  const write = (relative: string, body: string) => {
    const file = path.join(directory, relative);
    mkdirSync(path.dirname(file), { recursive: true });
    writeFileSync(file, body);
  };
  const catalog = readAuthoringCatalog(repository);
  write(authoringCatalogPath, JSON.stringify(catalog));
  for (const document of catalog.documents)
    write(document.path, `Gebundene Quelle: ${document.path}`);
  const rendering = renderingSourcePaths(catalog);
  for (const file of [
    ...rendering.slice(1),
    ...catalog.rendering.artworkManifests,
  ])
    write(file, "Eigene gebundene Quelle.");
  assert.throws(
    () => loadAuthoringSources(directory),
    (error: unknown) =>
      (error as { code?: string }).code === "CARD_AUTHORING_SOURCE_MISSING" &&
      (error as Error).message.includes(catalog.rendering.frames),
  );
  write(catalog.rendering.frames, "Freigegebener eigener Rahmen.");
  const before = loadAuthoringSources(directory);
  write(catalog.rendering.frames, "Überarbeiteter eigener Rahmen.");
  const after = loadAuthoringSources(directory);
  assert.notEqual(
    before.manifest.find((entry) => entry.path === catalog.rendering.frames)!
      .hash,
    after.manifest.find((entry) => entry.path === catalog.rendering.frames)!
      .hash,
  );
});

test("Das gemeinsame Renderbündel enthält alle direkt verwendeten lokalen Rahmen- und Symbolmodule", () => {
  const catalog = readAuthoringCatalog(repository);
  const sources = new Set(renderingSourcePaths(catalog));
  for (const source of sources) {
    const body = readFileSync(path.join(repository, source), "utf8");
    for (const match of body.matchAll(/from\s*["'](\.[^"']+)["']/g)) {
      const target = path.posix.normalize(
        path.posix.join(path.posix.dirname(source), match[1]!),
      );
      if (target.startsWith("scripts/lib/") && target.endsWith(".mjs"))
        assert.ok(
          sources.has(target),
          `${source}: verwendete Renderquelle fehlt im gemeinsamen Katalog: ${target}`,
        );
    }
  }
});
