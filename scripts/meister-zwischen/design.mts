import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { randomUUID } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { design, hash, prepare } from "../corp-paired-decks.mts";
import type { Method } from "./capture.mts";

const git = (...args: string[]) =>
  execFileSync("git", args, { encoding: "utf8", windowsHide: true }).trimEnd();

export function source() {
  const paths = [
    "packages",
    "scripts/meister-zwischen",
    "scripts/meister-c3",
    "scripts/corp-paired-decks.mts",
    "scripts/lib/corp-decision-control.mts",
    "data/decks/standard-deck-catalog-1.0.0.json",
  ];
  const files = [
    ...new Set(
      [
        git("diff", "--name-only", "HEAD", "--", ...paths),
        git("ls-files", "--others", "--exclude-standard", "--", ...paths),
      ]
        .flatMap((v) => v.split("\n"))
        .filter(
          (n) =>
            n &&
            !n.includes(".test.") &&
            !n.includes(".test-support.") &&
            /\.(?:[cm]?ts|json)$/.test(n),
        ),
    ),
  ].sort();
  return {
    base: git("rev-parse", "HEAD"),
    files: files.map((name) => ({
      name,
      text: existsSync(name) ? readFileSync(name, "utf8") : null,
    })),
  };
}

export const modes = {
  count: ["reference", "uniform"],
  reach: ["pre_stage_2", "uniform"],
  compare: ["pre_stage_2", "uniform"],
} as const satisfies Record<string, readonly Method[]>;
export type Phase = keyof typeof modes;
export function designStarts(phase: Phase, pairs: number, salt: string) {
  assert(Object.hasOwn(modes, phase) && Number.isInteger(pairs) && pairs > 0);
  const pool = design().starts.filter((s) => s.phase === "training");
  const pairings = [
    ...new Map(
      pool.map((s) => [
        s.corp + "/" + s.runner,
        { corp: s.corp, runner: s.runner },
      ]),
    ).values(),
  ];
  assert.equal(pairings.length, 32);
  const lists = [...new Set(pairings.flatMap((x) => [x.corp, x.runner]))];
  const decks = Object.fromEntries(
    lists.map((id) => [id, prepare(id).snapshot]),
  );
  const starts = Array.from({ length: pairs }, (_, i) => {
    const { corp, runner } = pairings[i % pairings.length]!;
    const id =
      "meister-" +
      phase +
      "-" +
      salt.slice(0, 8) +
      "-" +
      String(i + 1).padStart(3, "0");
    const order: Method[] = [...modes[phase]];
    if ((i + Math.floor(i / pairings.length)) % 2) order.reverse();
    return {
      start: {
        id,
        corp,
        runner,
        corpHash: decks[corp]!.deckHash,
        runnerHash: decks[runner]!.deckHash,
        seed: hash([salt, id, "engine"]),
        simulationRngSeed: hash([salt, id, "ai"]),
      },
      order,
    };
  });
  assert.equal(new Set(starts.map((d) => d.start.seed)).size, pairs);
  return {
    phase,
    salt,
    pairs,
    decks,
    starts,
    limit: 600,
    details: phase !== "compare",
    format: "unlimited",
    difficulty: "hard",
    incomplete: "keep_prefix_separate",
    technicalFailure: "stop_both_arms",
  };
}

function manifest(phase: Phase, pairs: number, salt: string, version: string) {
  const plan = { ...designStarts(phase, pairs, salt), version };
  return { ...plan, digest: hash(plan) };
}
export type Manifest = ReturnType<typeof manifest>;
export function load(folder: string): Manifest {
  const { digest, ...p } = JSON.parse(
    readFileSync(join(folder, "plan.json"), "utf8"),
  ) as Manifest;
  assert.equal(hash(p), digest);
  assert.equal(
    hash(JSON.parse(readFileSync(join(folder, "source.json"), "utf8"))),
    p.version,
  );
  return { ...p, digest };
}
export function freeze(
  folder: string,
  phase: Phase,
  pairs: number,
  from?: string,
) {
  const code = source(),
    version = hash(code),
    previous = from ? load(from) : undefined;
  const plan = manifest(phase, pairs, previous?.salt ?? randomUUID(), version);
  if (previous) {
    assert.equal(previous.phase, phase);
    assert.deepEqual(previous.starts, plan.starts);
  }
  mkdirSync(folder, { recursive: true });
  for (const [file, data] of [
    ["source", code],
    ["plan", plan],
  ] as const) {
    writeFileSync(join(folder, file + ".json"), JSON.stringify(data), {
      flag: "wx",
    });
  }
  console.log(phase, pairs, plan.digest, version);
}
