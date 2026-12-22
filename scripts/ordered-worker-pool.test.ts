import { setImmediate } from "node:timers/promises";
import { describe, expect, it } from "vitest";
import { mapWithConcurrencyInOrder } from "./ordered-worker-pool";

// An event-loop turn lets already released jobs and their continuations run;
// only a test opening a gate can let a job complete.
function gate() {
  let open!: () => void;
  const wait = new Promise<void>((resolve) => {
    open = resolve;
  });
  return { wait, open };
}

function controlledJobs(count: number, failing?: number) {
  const values = Array.from({ length: count }, (_, index) => index);
  const gates = values.map(() => gate());
  const started: number[] = [];
  const completed: number[] = [];
  const failed: number[] = [];
  const active = new Set<number>();
  const failure = new Error("worker failed");
  let peak = 0;
  return {
    values,
    gates,
    started,
    completed,
    failed,
    active,
    failure,
    peak: () => peak,
    releaseAll: () => gates.forEach((current) => current.open()),
    run: async (value: number) => {
      started.push(value);
      active.add(value);
      peak = Math.max(peak, active.size);
      try {
        await gates[value]!.wait;
        if (value === failing) {
          failed.push(value);
          throw failure;
        }
        completed.push(value);
        return `result-${value}`;
      } finally {
        active.delete(value);
      }
    },
  };
}

describe("mapWithConcurrencyInOrder", () => {
  it("keeps input order after explicitly finishing work out of order", async () => {
    const jobs = controlledJobs(3);
    const task = mapWithConcurrencyInOrder({
      values: jobs.values,
      run: jobs.run,
      concurrency: 3,
    });
    const drained = task.catch(() => undefined);
    try {
      await setImmediate();
      expect(jobs.started).toEqual([0, 1, 2]);
      jobs.gates[1]!.open();
      await setImmediate();
      expect(jobs.completed).toEqual([1]);
      jobs.gates[2]!.open();
      await setImmediate();
      expect(jobs.completed).toEqual([1, 2]);
      jobs.gates[0]!.open();

      expect(await task).toEqual(["result-0", "result-1", "result-2"]);
      expect(jobs.completed).toEqual([1, 2, 0]);
    } finally {
      jobs.releaseAll();
      await drained;
    }
  });

  it("fills exactly two slots and starts each replacement only when a slot opens", async () => {
    const jobs = controlledJobs(5);
    const task = mapWithConcurrencyInOrder({
      values: jobs.values,
      run: jobs.run,
      concurrency: 2,
    });
    const drained = task.catch(() => undefined);
    try {
      await setImmediate();
      expect(jobs.started).toEqual([0, 1]);
      expect(jobs.active).toEqual(new Set([0, 1]));
      expect(jobs.completed).toEqual([]);

      for (const [finished, replacement, stillActive] of [
        [1, 2, 0],
        [0, 3, 2],
        [2, 4, 3],
      ] as const) {
        jobs.gates[finished]!.open();
        await setImmediate();
        expect(jobs.started).toEqual(jobs.values.slice(0, replacement + 1));
        expect(jobs.active).toEqual(new Set([stillActive, replacement]));
      }

      jobs.gates[3]!.open();
      jobs.gates[4]!.open();
      expect(await task).toHaveLength(5);
      expect(jobs.completed.toSorted()).toEqual(jobs.values);
      expect(jobs.active.size).toBe(0);
      expect(jobs.peak()).toBe(2);
    } finally {
      jobs.releaseAll();
      await drained;
    }
  });

  it("does not settle or start replacement work after a failure while another worker is active", async () => {
    const jobs = controlledJobs(4, 0);
    const task = mapWithConcurrencyInOrder({
      values: jobs.values,
      run: jobs.run,
      concurrency: 2,
    });
    let outcome:
      | { kind: "fulfilled"; value: string[] }
      | { kind: "rejected"; reason: unknown }
      | undefined;
    const drained = task.then(
      (value) => {
        outcome = { kind: "fulfilled", value };
      },
      (reason: unknown) => {
        outcome = { kind: "rejected", reason };
      },
    );
    try {
      await setImmediate();
      expect(jobs.started).toEqual([0, 1]);
      expect(jobs.active).toEqual(new Set([0, 1]));

      // Reject only after both starts are observable. The second task cannot
      // complete until the test opens its gate after observing the failure.
      jobs.gates[0]!.open();
      await setImmediate();
      expect(jobs.failed).toEqual([0]);
      expect(jobs.started).toEqual([0, 1]);
      expect(jobs.active).toEqual(new Set([1]));
      expect(outcome).toBeUndefined();

      jobs.gates[1]!.open();
      await setImmediate();
      expect(jobs.completed).toEqual([1]);
      expect(jobs.started).toEqual([0, 1]);
      expect(jobs.active.size).toBe(0);
      expect(outcome).toEqual({ kind: "rejected", reason: jobs.failure });
    } finally {
      jobs.releaseAll();
      await drained;
    }
  });
});
