import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { resolve } from "node:path";
import { build } from "esbuild";
import {
  classicFormatProfile,
  createDeckSnapshot,
} from "../../packages/decks/src/index.ts";
import {
  DEFAULT_TRACE_RULES_PROFILE,
  CURRENT_RULES_BASELINE,
} from "../../packages/shared/src/index.ts";
import { RUNTIME_CARDS } from "../../packages/ai/src/ai-hints.ts";
import {
  performanceListHash,
  measurementVersion,
  sides,
} from "../../packages/ai/src/deck-performance.ts";

export const root = resolve(import.meta.dirname, "../..");
const git = (...args) =>
  execFileSync("git", args, {
    cwd: root,
    windowsHide: true,
    encoding: "utf8",
  }).trim();
export const primary = resolve(
  git("rev-parse", "--path-format=absolute", "--git-common-dir"),
  "..",
);
export const digest = (value) =>
  createHash("sha256")
    .update(Buffer.isBuffer(value) ? value : JSON.stringify(value))
    .digest("hex");
export function check(ok, code) {
  if (!ok) throw Error(code);
}
const catalog = JSON.parse(
  readFileSync(
    resolve(root, "data/decks/standard-deck-catalog-1.0.0.json"),
    "utf8",
  ),
);
const field = JSON.parse(
  readFileSync(new URL("./referenz-01.json", import.meta.url), "utf8"),
);
const keys =
  "schemaVersion id field runner corp revision rulesFormatId agendaPointsToWin runnerDifficulty corpDifficulty seedSet stages maxActions workers priority purpose storage timeoutSeconds reserveMiB resumeAtLogon".split(
    " ",
  );
const integer = (n, max) => Number.isSafeInteger(n) && n > 0 && n <= max;
export const validId = (id) =>
  typeof id === "string" &&
  /^[a-z0-9][a-z0-9_-]{0,62}$/.test(id) &&
  !/^(con|prn|aux|nul|com[0-9]|lpt[0-9])$/.test(id);
function snapshot(id, side, profile) {
  const d = catalog.decks.find((row) => row.standardDeckId === id);
  check(d?.side === side && d.status === "active", "lab_deck_" + side);
  const s = createDeckSnapshot(
    {
      ...d,
      deckId: id,
      deckVersion: d.version,
      createdAt: catalog.curatedAt,
      updatedAt: catalog.curatedAt,
      formatProfileId: profile.profileId,
      formatProfileVersion: profile.version,
    },
    { profile, cardsById: RUNTIME_CARDS, requireAiSupported: true },
    { rulesBaselineId: profile.rulesBaselineIds[0] },
  );
  check(s.validation.ok, "lab_deck_invalid_" + id);
  return { snapshot: s, listHash: performanceListHash(s) };
}
export function plan(input) {
  check(
    input?.schemaVersion === 1 &&
      Object.keys(input).every((k) => keys.includes(k)),
    "lab_config",
  );
  check(validId(input.id) && validId(input.seedSet), "lab_id");
  check(
    input.resumeAtLogon === undefined ||
      typeof input.resumeAtLogon === "boolean",
    "lab_logon_config",
  );
  check(
    input.storage === "isolated" &&
      input.workers === 1 &&
      input.priority === "belowNormal" &&
      ["selfplay", "reference", "diagnostic"].includes(input.purpose),
    "lab_mode",
  );
  check(
    integer(input.maxActions, 20000) &&
      integer(input.agendaPointsToWin, 100) &&
      integer(input.timeoutSeconds ?? 1800, 86400) &&
      integer(input.reserveMiB ?? 512, 1048576),
    "lab_limit",
  );
  check(
    Array.isArray(input.stages) &&
      input.stages.length > 0 &&
      input.stages.every(
        (n, i, a) => integer(n, 10000) && (!i || n > a[i - 1]),
      ),
    "lab_stages",
  );
  check(
    input.field === undefined ||
      (input.field === "referenz-01" &&
        !("runner" in input || "corp" in input)),
    "lab_field",
  );
  check(
    ["revised_constructed", "unlimited", "one_fifteenth"].includes(
      input.rulesFormatId,
    ),
    "lab_format",
  );
  const profile = classicFormatProfile(input.rulesFormatId);
  const lists = input.field ? field : input;
  const decks = {},
    profiles = {};
  for (const side of sides) {
    const difficulty = input[side + "Difficulty"];
    check(["easy", "normal", "hard"].includes(difficulty), "lab_difficulty");
    profiles[side] = side + "-ai-v0.9-" + difficulty;
    check(
      Array.isArray(lists[side]) && integer(lists[side].length, 200),
      "lab_lists",
    );
    decks[side] = lists[side].map((spec) => {
      const d = snapshot(input.field ? spec.id : spec, side, profile);
      if (input.field)
        check(
          spec.version === d.snapshot.deckVersion &&
            spec.listHash === d.listHash,
          "lab_field_changed_" + spec.id,
        );
      return d;
    });
    check(
      new Set(decks[side].map((d) => d.listHash)).size === lists[side].length,
      "lab_duplicate_list",
    );
  }
  const size = decks.runner.length * decks.corp.length;
  check(size * input.stages.at(-1) <= 100000, "lab_too_many_games");
  const revision = git("rev-parse", "HEAD");
  check(
    input.revision === "HEAD" || input.revision === revision,
    "lab_revision",
  );
  check(
    !git(
      "status",
      "--porcelain",
      "--untracked-files=normal",
      "--",
      "packages",
      "data",
      "pnpm-lock.yaml",
      "tsconfig.base.json",
    ),
    "lab_uncommitted_sources",
  );
  const cfg = {
    resumeAtLogon: process.platform === "win32" && root === primary,
    timeoutSeconds: 1800,
    reserveMiB: 512,
    ...input,
    revision,
  };
  return {
    cfg,
    matchIdVersion: 2,
    size,
    decks,
    profiles,
    buildNumber: git("rev-list", "--count", "HEAD"),
    node: process.version,
    lock: digest(readFileSync(resolve(root, "pnpm-lock.yaml"))),
    baseline: CURRENT_RULES_BASELINE,
    trace: DEFAULT_TRACE_RULES_PROFILE,
    measurementVersion,
    formatRevision: profile.version,
  };
}
export function slot(p, n) {
  check([1, 2].includes(p.matchIdVersion), "lab_match_id_version");
  const b = Math.floor(n / p.size) + 1,
    r = Math.floor((n % p.size) / p.decks.corp.length),
    c = n % p.decks.corp.length;
  const key = "b" + b + "-r" + (r + 1) + "-c" + (c + 1);
  const seed = "deck-lab-1-" + digest([p.cfg.seedSet, key]);
  return {
    n,
    key,
    b,
    r,
    c,
    seed,
    simulationRngSeed: seed + ":sim-rng",
    matchId:
      p.matchIdVersion === 1
        ? "lab:" + seed
        : "lab:" + digest(["deck-lab-match-v2", p.cfg.seedSet, key]),
  };
}
export function config(p, x) {
  const {
    runnerDifficulty,
    corpDifficulty,
    agendaPointsToWin,
    rulesFormatId,
    maxActions,
  } = p.cfg;
  return {
    replayPolicy: p.cfg.purpose === "selfplay" ? "sample" : "always",
    runnerDifficulty,
    corpDifficulty,
    agendaPointsToWin,
    rulesFormatId,
    maxActions,
    runnerProfileId: p.profiles.runner,
    corpProfileId: p.profiles.corp,
    runnerControllerMode: "current_candidate",
    corpControllerMode: "current_candidate",
    seed: x.seed,
    matchId: x.matchId,
    simulationRngSeed: x.simulationRngSeed,
    deckSnapshots: {
      runner: p.decks.runner[x.r].snapshot,
      corp: p.decks.corp[x.c].snapshot,
    },
  };
}
export async function bundle() {
  const output = await build({
    absWorkingDir: root,
    entryPoints: ["scripts/deck-lab/game.mjs"],
    bundle: true,
    format: "esm",
    platform: "node",
    target: "node24",
    write: false,
    logLevel: "silent",
    banner: {
      js: "import {createRequire as createLabRequire} from 'node:module'; const require=createLabRequire(import.meta.url);",
    },
  });
  return Buffer.from(output.outputFiles[0].contents);
}
