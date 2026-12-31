import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { appendFileSync, existsSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { hash } from "../corp-paired-decks.mts";
import { freeze, load, source, modes, type Phase } from "./design.mts";
import { play } from "./capture.mts";
import { paired, read, save } from "./pair.mts";

const [operation, folder, count, argument, prior] = process.argv.slice(2);
assert(folder && count);
if (operation === "plan") {
  assert(argument && Object.hasOwn(modes, argument));
  freeze(folder, argument as Phase, Number(count), prior);
} else {
  const plan = load(folder);
  function confirm() {
    assert.equal(hash(source()), plan.version, "meister:source_changed");
  }
  confirm();
  function file(i: number) {
    return join(folder!, plan.starts[i]!.start.id + ".json");
  }
  if (operation === "pair") {
    const i = Number(count),
      deal = plan.starts[i]!;
    const runs = deal.order.map((method) => {
      const g = play(deal.start, method, plan.details, plan.limit, (step) => {
        appendFileSync(
          file(i) + ".progress",
          JSON.stringify({
            method,
            step,
            heap: process.memoryUsage().heapUsed,
            time: Date.now(),
          }) + "\n",
        );
      });
      save(folder, plan, g);
      confirm();
      return read(folder, plan, i, method);
    });
    const [left, right] = modes[plan.phase].map(
      (m) => runs.find((r) => r.method === m)!,
    );
    const record = {
      plan: plan.digest,
      id: deal.start.id,
      ...paired(left!, right!),
      result: runs.map((g) => ({ method: g.method, ...g.result })),
    };
    writeFileSync(file(i), JSON.stringify(record), { flag: "wx" });
    console.log(
      "OK",
      i + 1,
      record.first?.index ?? "same",
      record.result.map((r) => [
        r.method,
        r.actions,
        r.kind,
        Math.round(r.ms / 1000),
      ]),
    );
  } else {
    assert.equal(operation, "run");
    const workers = Number(count);
    assert(Number.isInteger(workers) && workers >= 1 && workers <= 6);
    const limit = argument === undefined ? plan.pairs : Number(argument);
    assert(Number.isInteger(limit) && limit > 0 && limit <= plan.pairs);
    const script = fileURLToPath(import.meta.url);
    const queue = plan.starts
      .map((_, i) => i)
      .slice(0, limit)
      .filter((i) => !existsSync(file(i)));
    const stop = join(folder, "STOP.json");
    assert(
      !existsSync(stop),
      "Investigate the failed start before a new revision",
    );
    let failed = false;
    const run = async () => {
      while (!failed && queue.length) {
        const i = queue.shift()!;
        console.log("START", i + 1, new Date().toISOString());
        const child = spawn(
          process.execPath,
          [...process.execArgv, script, "pair", folder, String(i)],
          { windowsHide: true, stdio: ["ignore", "inherit", "pipe"] },
        );
        let errors = "";
        child.stderr!.on("data", (b) => {
          errors += String(b);
        });
        const exit = await new Promise<number | null>((resolve) =>
          child.once("close", resolve),
        );
        if (exit !== 0 || !existsSync(file(i))) {
          const record = { index: i + 1, plan: plan.digest, exit, errors };
          writeFileSync(file(i) + ".failure", JSON.stringify(record), {
            flag: "wx",
          });
          if (!failed)
            writeFileSync(stop, JSON.stringify(record), { flag: "wx" });
          failed = true;
          console.error("STOP", i + 1, errors.slice(0, 1400));
        }
      }
    };
    await Promise.all(Array.from({ length: workers }, run));
    assert(!failed);
    confirm();
  }
}
