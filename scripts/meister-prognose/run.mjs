import assert from "node:assert/strict";
import { mkdirSync, readFileSync, existsSync } from "node:fs";
import { join } from "node:path";
import { folder, evidence } from "./evidence.mjs";
import { execFileSync, spawn } from "node:child_process";
import { buildSync } from "esbuild";

const [, , series, step, concurrency = "2"] = process.argv;
const out = folder(series);
const worker = join(out, "capture.cjs");
if (step === "freeze") {
  assert(!existsSync(out), "use a fresh directory");
  const base = "644be6a61cfdc8fc1fdc27315fd1c509f0441c99";
  execFileSync(
    "git",
    [
      "diff",
      "--exit-code",
      base,
      "--",
      "packages",
      "data/decks",
      "scripts/corp-paired-decks.mts",
      "pnpm-lock.yaml",
    ],
    { stdio: "inherit" },
  );
  mkdirSync(out, { recursive: true });
  buildSync({
    entryPoints: ["scripts/meister-prognose/worker.mts"],
    platform: "node",
    bundle: true,
    format: "cjs",
    target: "node24",
    outfile: worker,
    logLevel: "silent",
  });
  execFileSync(process.execPath, [worker, series], { stdio: "inherit" });
} else {
  assert.match(step, /^(check|(final-)?(200|500|1000))$/);
  assert.match(concurrency, /^[1-4]$/);
  if (step !== "check") evidence(out, "check");
  if (step.startsWith("final-")) {
    const decision = JSON.parse(
      readFileSync(join(out, "decision.json"), "utf8"),
    );
    assert.equal("final-" + decision.limit, step);
  }
  const n =
    step === "check" ? Math.min(Number(concurrency), 2) : Number(concurrency);
  const statuses = await Promise.all(
    Array.from(
      { length: n },
      (_, i) =>
        new Promise((resolve, reject) => {
          const child = spawn(
            process.execPath,
            [worker, series, step, String(i), String(n)],
            { windowsHide: true, stdio: "inherit" },
          );
          child.on("error", reject);
          child.on("exit", resolve);
        }),
    ),
  );
  assert(
    statuses.every((code) => code === 0),
    "failed capture worker",
  );
  const checked = evidence(out, step);
  console.log(
    checked.binding,
    checked.games.length,
    "validated including controls",
  );
}
