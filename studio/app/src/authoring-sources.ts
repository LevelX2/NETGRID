import { createHash } from "node:crypto";
import { readFileSync, realpathSync } from "node:fs";
import path from "node:path";
import { ensure, StudioError } from "./validation.ts";

export const authoringCatalogPath =
  "docs/architecture/card-rules/card-authoring-sources.json";
export const AUTHORING_SOURCE_INSTRUCTION =
  "Gemeinsame Informationsgrundlage für normale Kartenarbeit und Studio: sourceContexts enthält den Katalog card-authoring-sources.json und dessen vollständige Design-, Regel-, Set- und Rahmenvorgaben aus dem Quellrepository. Lies die für deine Phase passenden Quellen. Aktuelle CardSpecs führen Kartenregeln und Werte; Rahmen/Symbole/Layout verwenden die dort benannten gemeinsamen Renderquellen. Ein Grunddesignauftrag bleibt bei Skizzen, auch wenn Rahmenvorgaben bereitstehen. Fehlende oder widersprüchliche Quellen konkret melden; ältere Pilottexte ersetzen keine aktuellen Vorgaben.";
export type AuthoringDocument = {
  group: "design" | "set" | "rules" | "layout";
  sourcePath: string;
  body: string;
  hash: string;
};
export type AuthoringCatalog = {
  schemaVersion: "netgrid-card-authoring-sources-v1";
  documents: { group: AuthoringDocument["group"]; path: string }[];
  rendering: {
    frames: string;
    renderer: string;
    dependencies: string[];
    artworkDirectory: string;
    artworkManifests: string[];
  };
};
const sha = (body: string | Buffer) =>
  createHash("sha256").update(body).digest("hex");
function read(repository: string, relative: string): Buffer {
  try {
    return readFileSync(path.join(repository, relative));
  } catch (error) {
    throw new StudioError(
      "CARD_AUTHORING_SOURCE_MISSING",
      `Gemeinsame Kartenquelle fehlt oder ist nicht lesbar: ${relative}. ${error instanceof Error ? error.message : String(error)}`,
      422,
    );
  }
}
const relativePath = (value: unknown): value is string =>
  typeof value === "string" &&
  value.length > 0 &&
  !path.isAbsolute(value) &&
  !value.includes("\\") &&
  !/[\r\n\0]/.test(value) &&
  !value.split("/").some((part) => !part || part === "." || part === "..");
export function readAuthoringCatalog(repository: string): AuthoringCatalog {
  return parseAuthoringCatalog(
    read(repository, authoringCatalogPath).toString("utf8"),
  );
}
export function parseAuthoringCatalog(body: string): AuthoringCatalog {
  let value: AuthoringCatalog;
  try {
    value = JSON.parse(body);
  } catch (error) {
    if (error instanceof StudioError) throw error;
    throw new StudioError(
      "CARD_AUTHORING_CATALOG_INVALID",
      "Der gemeinsame Kartenquellenkatalog ist kein gültiges JSON.",
      422,
    );
  }
  ensure(
    value?.schemaVersion === "netgrid-card-authoring-sources-v1" &&
      Array.isArray(value.documents) &&
      value.documents.length > 0 &&
      value.documents.every(
        (entry) =>
          entry &&
          ["design", "set", "rules", "layout"].includes(entry.group) &&
          relativePath(entry.path),
      ) &&
      ["design", "set", "rules", "layout"].every((group) =>
        value.documents.some((entry) => entry.group === group),
      ) &&
      relativePath(value.rendering?.frames) &&
      relativePath(value.rendering?.renderer) &&
      Array.isArray(value.rendering?.dependencies) &&
      value.rendering.dependencies.every(relativePath) &&
      relativePath(value.rendering?.artworkDirectory) &&
      Array.isArray(value.rendering?.artworkManifests) &&
      value.rendering.artworkManifests.length > 0 &&
      value.rendering.artworkManifests.every(relativePath),
    "CARD_AUTHORING_CATALOG_INVALID",
    "Der gemeinsame Katalog benötigt eindeutige Dokument-, Rahmen-, Renderer- und Bildquellen.",
    422,
  );
  const paths = [
    authoringCatalogPath,
    ...value.documents.map((entry) => entry.path),
    ...renderingSourcePaths(value),
    ...value.rendering.artworkManifests,
  ];
  ensure(
    new Set(paths).size === paths.length,
    "CARD_AUTHORING_CATALOG_INVALID",
    "Eine gemeinsame Kartenquelle ist mehrfach eingetragen.",
    422,
  );
  return value;
}
export function renderingSourcePaths(catalog: AuthoringCatalog): string[] {
  return [
    catalog.rendering.frames,
    catalog.rendering.renderer,
    ...catalog.rendering.dependencies,
  ];
}
export function loadAuthoringSources(repository: string) {
  const root = realpathSync(repository);
  const catalog = readAuthoringCatalog(root);
  const catalogBody = read(root, authoringCatalogPath)
    .toString("utf8")
    .replace(/\r\n/g, "\n");
  const manifest = [{ path: authoringCatalogPath, hash: sha(catalogBody) }];
  const documents: AuthoringDocument[] = catalog.documents.map((entry) => {
    const body = read(root, entry.path).toString("utf8").replace(/\r\n/g, "\n");
    ensure(
      body.trim(),
      "CARD_AUTHORING_SOURCE_EMPTY",
      `Gemeinsame Kartenquelle ist leer: ${entry.path}.`,
      422,
    );
    const hash = sha(body);
    manifest.push({ path: entry.path, hash });
    return { group: entry.group, sourcePath: entry.path, body, hash };
  });
  for (const relative of [
    ...renderingSourcePaths(catalog),
    ...catalog.rendering.artworkManifests,
  ])
    manifest.push({ path: relative, hash: sha(read(root, relative)) });
  return { repository: root, catalog, catalogBody, documents, manifest };
}
