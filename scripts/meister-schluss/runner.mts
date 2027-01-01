import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";
import { confirmSources, type Sources } from "./admission.mts";
import type { Arm, Deal, Packed } from "./evidence.mts";
import type { Ledger } from "./ledger.mts";

export type Job = {
  revision: string;
  code: Sources;
  deal: Deal;
  remaining: Arm[];
};
export type Execute = (
  job: Job,
  save: (arm: Arm, record: Packed) => void,
  signal: AbortSignal,
) => Promise<void>;

// Isolate the two games of a pair in their own process. Only this parent
// writes evidence. A failed or interrupted child cannot publish a receipt.
export const worker: Execute = (job, save, signal) =>
  new Promise((resolve, reject) => {
    const path = fileURLToPath(new URL("./worker.mts", import.meta.url));
    const child = spawn(process.execPath, ["--import", "tsx", path], {
      serialization: "advanced",
      windowsHide: true,
      stdio: ["ignore", "ignore", "pipe", "ipc"],
    });
    let errors = "",
      acknowledged = false,
      failure: unknown;
    const abort = () => {
      child.kill();
    };
    signal.addEventListener("abort", abort, { once: true });
    child.stderr!.on("data", (chunk) => {
      errors += String(chunk);
    });
    child.on(
      "message",
      (message: { arm: Arm; record: Packed } | { ready: string }) => {
        if (signal.aborted || failure) return;
        try {
          if ("ready" in message) {
            assert(
              !acknowledged && message.ready === job.deal.start.id,
              "meister:worker_handshake",
            );
            acknowledged = true;
            return;
          }
          assert(acknowledged, "meister:missing_worker_handshake");
          save(message.arm, message.record);
          child.send({ saved: message.arm, digest: message.record.digest });
        } catch (e) {
          failure = e;
          abort();
        }
      },
    );
    child.once("error", (err) => {
      failure = err;
    });
    child.once("close", (code) => {
      signal.removeEventListener("abort", abort);
      if (failure || code !== 0 || signal.aborted || !acknowledged)
        reject(failure ?? new Error("meister:worker:" + code + " " + errors));
      else resolve();
    });
    child.send(job);
  });

export async function execute(
  ledger: Ledger,
  workers: number,
  run: Execute,
  progress: (completed: number, n: number) => void,
) {
  assert(
    Number.isSafeInteger(workers) && workers >= 1 && workers <= 3,
    "meister:workers",
  );
  const { priority, next } = ledger.queue();
  const controller = new AbortController();
  const { signal } = controller;
  let completed = ledger.status().completed;
  async function lane(queue: number[]) {
    while (!signal.aborted && queue.length) {
      const n = queue.shift()!;
      try {
        const { gate, draft } = ledger.plan;
        const remaining = ledger.missing(n);
        await run(
          {
            revision: ledger.id,
            code: gate.code,
            deal: draft.starts[n - 1]!,
            remaining,
          },
          (arm, record) => {
            signal.throwIfAborted();
            ledger.save(n, arm, record);
          },
          signal,
        );
        signal.throwIfAborted();
        ledger.seal(n);
        progress(++completed, n);
      } catch (error) {
        if (signal.aborted) return;
        controller.abort(new Error("meister:stopped_at_pair:" + n));
        ledger.stop(n, error);
      }
    }
  }
  // Corrections are checked in isolation before assigning new work.
  await lane(priority);
  await Promise.all(Array.from({ length: workers }, () => lane(next)));
  signal.throwIfAborted();
}

export async function verifyWorker(ledger: Ledger) {
  const { gate, draft } = ledger.plan;
  await worker(
    {
      revision: ledger.id,
      code: gate.code,
      deal: draft.starts[0]!,
      remaining: [],
    },
    () => assert.fail("meister:unexpected_game"),
    new AbortController().signal,
  );
  confirmSources(gate.code);
}
