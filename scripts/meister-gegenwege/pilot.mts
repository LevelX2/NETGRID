import assert from "node:assert/strict";
import { execFileSync, fork } from "node:child_process";
import { existsSync, mkdirSync, readFileSync } from "node:fs";
import { freemem } from "node:os";
import { setTimeout as wait } from "node:timers/promises";
import { fileURLToPath } from "node:url";
import { maestroPlanCompetition } from "../../packages/ai/src/simulation";
import { hash } from "../corp-paired-decks.mts";
import { starts, read, save } from "../meister-c3/development.mts";
import { play } from "./paired.mts";
import {
  original,
  runWorld,
  variation,
  verifyOrder,
  validateWorld,
  countWorld,
  type Lock,
  type Run,
  type Order,
} from "./worlds.mts";
import {
  compactAppliedEvidence,
  type AppliedEvidence,
} from "../corp-g2-observation.mts";

export const root = "docs/Berichte/Projekt-Meister/Gegenwege/";
const git = (...args: string[]) =>
  execFileSync("git", args, {
    encoding: "utf8",
    stdio: ["ignore", "pipe", "pipe"],
  });
function code() {
  return {
    revision: git("rev-parse", "HEAD").trim(),
    aiDiff: hash(git("diff", "HEAD", "--", "packages/ai/src")),
    simulator: hash(
      readFileSync("packages/ai/src/simulation/ai-game-simulator.ts", "utf8"),
    ),
    worlds: hash(readFileSync("scripts/meister-gegenwege/worlds.mts", "utf8")),
    h: maestroPlanCompetition,
  };
}

export function design() {
  const planned = starts()
    .slice(0, 8)
    .map((s, i) => {
      const id = "meister-pilot-9-3-v1-" + (i + 1);
      return {
        ...s,
        id,
        seed: hash([id, "game"]),
        simulationRngSeed: hash([id, "ai"]),
      };
    });
  assert.equal(new Set(planned.map((s) => s.corp)).size, 8);
  assert.equal(new Set(planned.map((s) => s.runner)).size, 4);
  for (const s of planned)
    assert.equal(planned.filter((o) => o.runner === s.runner).length, 2);
  return {
    planned,
    groups: [0, 1],
    worlds: [0, 1, 2],
    seconds: 600,
    maxActions: 600,
    selection:
      "First free H change vs original preselection. Different priced commands. No replacement. Screen all eight first.",
    order:
      "Start numbers odd/even in two groups. Original first for all eligible, then variations 1 and 2. Fixed rows by touched card and multiplicity.",
    stop: "No new pair after group wall limit from screening. Finish current pair. No winner at action limit excluded. Count repeated piles once. Stop on integrity or technical error.",
    measures:
      "Per origin from decision to end: Corp wins gained/lost by retaining, actual score_agenda / steal_agenda, installed ICE, ended successful and unsuccessful runs, next plan, time, failures.",
  };
}

export type Effect = AppliedEvidence & { theftEvents: number };
export function measured(lock: Lock, order: Order, retain: boolean) {
  const effects: Effect[] = [];
  const run = runWorld(lock, order, retain, (d) => {
    const fresh = d.stateAfter.eventLog.slice(d.stateBefore.eventLog.length);
    effects.push({
      ...compactAppliedEvidence(d),
      theftEvents: fresh.filter((e) => e.type === "steal_agenda").length,
    });
  });
  return { ...run, effects };
}
export type Measured = ReturnType<typeof measured>;

async function group(dir: string, slot: number) {
  const manifest = read(dir + "/manifest.json");
  const plan = design();
  assert.equal(hash(manifest.plan), hash(plan), "pilot:manifest");
  assert.equal(hash(manifest.code), hash(code()), "pilot:revision");
  assert(plan.groups.includes(slot));
  const began = performance.now();
  const elapsed = () => (performance.now() - began) / 1000;
  const alive = () =>
    assert(
      !plan.groups.some((n) => existsSync(dir + "/failed-" + n + ".json")),
      "pilot:other_group_failed",
    );
  const locks: Lock[] = [];
  for (const [i, start] of plan.planned.entries()) {
    if (i % 2 !== slot) continue;
    alive();
    const base = dir + "/" + start.id;
    mkdirSync(base);
    const control = play(start, {
      kind: "discover",
      lock(choice) {
        save(base + "/before.json", { start, choice });
      },
      observeBatch(batch) {
        save(
          base + "/offers.json",
          batch.windows.map((w) => ({
            index: w.index,
            kind: w.kind,
            choice: w.domain?.search.strategicChoice ?? null,
          })),
        );
      },
    });
    save(base + "/H.json", control);
    if (control.choice) {
      const lock: Lock = read(base + "/before.json");
      assert.equal(hash(lock), hash({ start, choice: control.choice }));
      locks.push(lock);
    }
    console.log(
      "screened",
      start.id,
      control.choice?.index ?? "no free change",
      elapsed(),
    );
  }
  save(dir + "/ready-" + slot + ".json", { seconds: elapsed() });
  while (!plan.groups.every((n) => existsSync(dir + "/ready-" + n + ".json"))) {
    alive();
    assert(elapsed() < plan.seconds, "pilot:screen_timeout");
    await wait(1000);
  }
  const seen = new Set<string>();
  const records = [];
  const sequence = plan.worlds.flatMap((n) =>
    locks.map((lock) => ({ n, lock })),
  );
  for (const [i, { n, lock }] of sequence.entries()) {
    alive();
    const base = dir + "/" + lock.start.id;
    const path = base + "/" + n;
    const at = elapsed();
    const record = { id: lock.start.id, n, at };
    if (at >= plan.seconds) {
      records.push({ ...record, status: "time_limit" });
      continue;
    }
    const baseline: Run | undefined =
      n === 0 ? undefined : read(base + "/0-H.json");
    const order =
      n === 0
        ? original(lock.start)
        : variation(lock.start, baseline!.touched, n);
    verifyOrder(lock.start, order, baseline?.touched ?? []);
    save(path + "-order.json", order);
    let a: Measured;
    try {
      a = measured(lock, order, false);
    } catch (error) {
      if (
        n > 0 &&
        error instanceof Error &&
        error.message === "origin:missing_decision"
      ) {
        save(dir + "/partial-" + slot + ".json", {
          seconds: elapsed(),
          timing: "worker clock",
          error: error.message,
          stage: "H",
          records: [
            ...records,
            { ...record, status: "failed" },
            ...sequence.slice(i + 1).map(({ lock, n }) => ({
              id: lock.start.id,
              n,
              at: null,
              status: "stopped",
            })),
          ],
        });
      }
      throw error;
    }
    save(path + "-H.json", a);
    if (!baseline)
      assert.equal(
        hash(a.game.audit),
        hash(read(base + "/H.json").audit),
        "pilot:control",
      );
    const b = measured(lock, order, true);
    save(path + "-retained.json", b);
    const changes = validateWorld(lock, order, baseline ?? a, a, b);
    const unique = countWorld(seen, a);
    const terminal = [a, b].every(
      (game) => game.game.result.kind === "game_result",
    );
    const status = !unique ? "duplicate" : terminal ? "valid" : "action_limit";
    const data = { ...record, changes, status, finished: elapsed() };
    records.push(data);
    console.log(data);
  }
  save(dir + "/done-" + slot + ".json", { seconds: elapsed(), records });
}
async function run(dir: string) {
  const free = freemem();
  assert(free >= 6 * 1024 ** 3, "pilot:insufficient_memory");
  mkdirSync(dir);
  const plan = design();
  save(dir + "/manifest.json", { plan, code: code(), free });
  await Promise.all(
    plan.groups.map(
      (slot) =>
        new Promise<void>((resolve, reject) => {
          const worker = fork(
            fileURLToPath(import.meta.url),
            ["group", dir.split("/").at(-1)!, String(slot)],
            { execArgv: ["--import", "tsx"] },
          );
          worker.on("error", reject);
          worker.on("exit", (status) => {
            if (status === 0) resolve();
            else {
              if (!existsSync(dir + "/failed-" + slot + ".json"))
                save(dir + "/failed-" + slot + ".json", { status });
              reject(Error("pilot:group_" + slot + "_failed"));
            }
          });
        }),
    ),
  );
}
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const [mode, name, slot] = process.argv.slice(2);
  assert(name && /^[a-z0-9-]+$/.test(name));
  const dir = root + name;
  if (mode === "run") await run(dir);
  else {
    assert.equal(mode, "group");
    await group(dir, Number(slot));
  }
}
