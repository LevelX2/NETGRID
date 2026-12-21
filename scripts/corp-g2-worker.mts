import assert from "node:assert/strict";
import { createHash, randomUUID } from "node:crypto";
import {
  readFileSync,
  writeFileSync,
  lstatSync,
  linkSync,
  unlinkSync,
} from "node:fs";
import { basename, dirname, isAbsolute, relative, sep } from "node:path";
import { gzipSync } from "node:zlib";
import {
  playG2,
  selectG2,
  type G2Start,
  type Target,
} from "./corp-g2-native.mts";
import { makeG2Evaluator, type G2FrozenModel } from "./corp-g2-fit.mts";

type Request = {
  start: G2Start;
  lane: "A" | "B" | "T" | "C" | "C0";
  target?: Target;
  model?: G2FrozenModel;
  manifestSha256: string;
  output: string;
  repository: string;
};
const input = JSON.parse(readFileSync(0, "utf8")) as Request;
const rel = relative(input.repository, input.output);
assert(
  isAbsolute(input.output) && rel.startsWith(".." + sep),
  "g2:worker_data_not_private",
);
const parent = lstatSync(dirname(input.output));
assert(
  parent.isDirectory() && (parent.mode & 0o077) === 0,
  "g2:worker_output_owner_only",
);
assert(
  /^[a-z0-9_-]+\.json\.gz$/.test(basename(input.output)),
  "g2:worker_output_name",
);
const started = performance.now();
try {
  const scorer = input.model
    ? makeG2Evaluator(input.model, input.manifestSha256, input.lane === "C0")
    : undefined;
  const game = playG2(input.start, input.lane, input.target, scorer);
  const bytes = gzipSync(JSON.stringify(game), { level: 3 });
  const tmp = input.output + "." + randomUUID();
  writeFileSync(tmp, bytes, { flag: "wx", mode: 0o600, flush: true });
  // No overwrite, even after an interrupted controller.
  linkSync(tmp, input.output);
  unlinkSync(tmp);
  const seconds = (performance.now() - started) / 1000;
  console.log(
    JSON.stringify({
      ok: true,
      seconds,
      artifact: {
        file: basename(input.output),
        sha256: createHash("sha256").update(bytes).digest("hex"),
        size: bytes.length,
      },
      result: game.result,
      selection: input.lane === "B" && !input.model ? selectG2(game) : null,
    }),
  );
} catch (e) {
  console.log(
    JSON.stringify({
      ok: false,
      seconds: (performance.now() - started) / 1000,
      maxRssKiB: process.resourceUsage().maxRSS,
      error:
        e instanceof Error
          ? { name: e.name, message: e.message }
          : { name: "unknown", message: "non-error exception" },
    }),
  );
}
