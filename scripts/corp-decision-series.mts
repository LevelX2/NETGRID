import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { readGame, series } from "./lib/corp-decision-series.mts";
import { renderSeries } from "./lib/corp-decision-series-markdown.mts";

const dirs = process.argv.slice(2);
assert(
  dirs.length >= 2,
  "usage: tsx scripts/corp-decision-series.mts <Oldboy directory> <Maestro H directory> [...]",
);
const report = series(
  dirs.map((dir) =>
    readGame(
      JSON.parse(readFileSync(join(dir, "Entscheidungen.json"), "utf8")),
    ),
  ),
);
const markdown = renderSeries(report);
const parent = resolve("docs/Berichte/Projekt-Meister/Phase-2");
mkdirSync(parent, { recursive: true });
const output = mkdtempSync(join(parent, "B1-"));
writeFileSync(join(output, "Serie.json"), JSON.stringify(report), {
  flag: "wx",
});
writeFileSync(join(output, "Bericht.md"), markdown, { flag: "wx" });
console.log(output);
