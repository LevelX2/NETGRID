import { spawn } from "node:child_process";
import assert from "node:assert/strict";
const from = Number(process.argv[2]),
  to = Number(process.argv[3]),
  parallel = Number(process.argv[4]);
assert([from, to, parallel].every(Number.isSafeInteger));
assert(from >= 1 && from <= to && to <= 80 && parallel >= 1 && parallel <= 4);
const jobs = Array.from({ length: parallel }, () => [] as number[]);
for (let i = from; i <= to; i++) jobs[(i - from) % parallel]!.push(i);
const codes = await Promise.all(
  jobs.map(
    (indices) =>
      new Promise((resolve, reject) => {
        const child = spawn(
          process.execPath,
          [
            "--import",
            "tsx",
            "scripts/meister-c3/screen.mts",
            "run",
            ...indices.map(String),
          ],
          { stdio: "inherit", windowsHide: true },
        );
        child.on("error", reject);
        child.on("exit", (code) => resolve(code));
      }),
  ),
);
assert(
  codes.every((code) => code === 0),
  JSON.stringify(codes),
);
