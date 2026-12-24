import assert from "node:assert/strict";
import test from "node:test";
import { withProductionSource } from "../src/production-code-rebase.ts";
import {
  WorkerDeadline,
  type WorkerDeadlineClock,
} from "../src/worker-deadline.ts";

class Clock implements WorkerDeadlineClock {
  time = 0;
  sequence = 0;
  timers = new Map<number, { at: number; callback: () => void }>();
  now = () => this.time;
  schedule = (callback: () => void, delayMs: number) => {
    const id = ++this.sequence;
    this.timers.set(id, { at: this.time + delayMs, callback });
    return () => {
      this.timers.delete(id);
    };
  };
  advance(ms: number): void {
    const target = this.time + ms;
    while (true) {
      const next = [...this.timers].sort((a, b) => a[1].at - b[1].at)[0];
      if (!next || next[1].at > target) break;
      this.time = next[1].at;
      this.timers.delete(next[0]);
      next[1].callback();
    }
    this.time = target;
  }
}
const minute = 60_000;
const deferred = () => {
  let resolve!: () => void;
  const promise = new Promise<void>((done) => {
    resolve = done;
  });
  return { promise, resolve };
};

test("layout preserves its twenty-minute work budget while queued behind code verification", async () => {
  const clock = new Clock(),
    releaseCode = deferred();
  const codeEntered = deferred();
  const code = withProductionSource("deadline-layout-source", async () => {
    codeEntered.resolve();
    await releaseCode.promise;
  });
  await codeEntered.promise;
  const abort = new AbortController();
  const deadline = new WorkerDeadline(
    20 * minute,
    () => abort.abort("expired"),
    clock,
  );
  clock.advance(5 * minute);
  const layoutEntered = deferred(),
    releaseLayout = deferred();
  const layout = withProductionSource(
    "deadline-layout-source",
    async () => {
      layoutEntered.resolve();
      await releaseLayout.promise;
    },
    deadline.waitingForSource,
  );
  clock.advance(60 * minute);
  assert.equal(
    abort.signal.aborted,
    false,
    "another task's verification is not layout work",
  );
  assert.equal(clock.timers.size, 0);
  releaseCode.resolve();
  await code;
  await layoutEntered.promise;
  clock.advance(15 * minute - 1);
  assert.equal(abort.signal.aborted, false);
  clock.advance(1);
  assert.equal(
    abort.signal.reason,
    "expired",
    "the first five minutes remain charged",
  );
  releaseLayout.resolve();
  await layout;
  deadline.dispose();
  assert.equal(clock.timers.size, 0);
});

test("waiting does not renew consumed work across multiple source acquisitions", () => {
  const clock = new Clock();
  let expired = 0;
  const deadline = new WorkerDeadline(20 * minute, () => expired++, clock);
  clock.advance(7 * minute);
  deadline.waitingForSource(true);
  clock.advance(40 * minute);
  assert.equal(expired, 0, "queued time may not consume work budget");
  deadline.waitingForSource(false);
  clock.advance(6 * minute);
  deadline.waitingForSource(true);
  clock.advance(40 * minute);
  assert.equal(expired, 0, "queued time may not consume work budget");
  deadline.waitingForSource(false);
  clock.advance(7 * minute - 1);
  assert.equal(expired, 0, "the last work millisecond is still available");
  clock.advance(1);
  assert.equal(expired, 1);
  clock.advance(100 * minute);
  assert.equal(expired, 1);
});

test("completed and interrupted tasks dispose both running and suspended deadlines", () => {
  for (const waiting of [false, true]) {
    const clock = new Clock();
    let expired = false;
    const deadline = new WorkerDeadline(
      20 * minute,
      () => (expired = true),
      clock,
    );
    if (waiting) deadline.waitingForSource(true);
    deadline.dispose();
    deadline.waitingForSource(false);
    clock.advance(100 * minute);
    assert.equal(expired, false);
    assert.equal(clock.timers.size, 0);
  }
});

test("a failed wait observer cannot let later source work bypass the current owner", async () => {
  const release = deferred(),
    entered = deferred();
  const first = withProductionSource("deadline-observer-source", async () => {
    entered.resolve();
    await release.promise;
  });
  await entered.promise;
  const error = new Error("observer failed");
  let invalidWork = false,
    thirdWork = false;
  const second = withProductionSource(
    "deadline-observer-source",
    async () => {
      invalidWork = true;
    },
    () => {
      throw error;
    },
  );
  const rejected = assert.rejects(second, (failure) => failure === error);
  const third = withProductionSource("deadline-observer-source", async () => {
    thirdWork = true;
  });
  await Promise.resolve();
  assert.equal(thirdWork, false);
  release.resolve();
  await Promise.all([first, rejected, third]);
  assert.equal(invalidWork, false);
  assert.equal(thirdWork, true);
});
