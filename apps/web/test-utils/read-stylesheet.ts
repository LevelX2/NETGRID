import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";

/** Read the same ordered local imports that the Web build includes. */
export function readStylesheet(file: URL | string): string {
  const url = typeof file === "string" ? pathToFileURL(resolve(file)) : file;
  return readImports(url, new Set());
}

function readImports(url: URL, ancestors: ReadonlySet<string>): string {
  if (ancestors.has(url.href))
    throw new Error(`Circular stylesheet import: ${url.href}`);
  const next = new Set(ancestors).add(url.href);
  return readFileSync(url, "utf8").replace(
    /^@import\s+["']([^"']+)["'];/gm,
    (_match, specifier: string) => readImports(new URL(specifier, url), next),
  );
}
