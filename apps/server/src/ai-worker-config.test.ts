import { once } from "node:events";
import { getPriority } from "node:os";
import { Worker } from "node:worker_threads";
import { expect, it } from "vitest";
import { aiWorkerConfig, linuxWorkerResources } from "./ai-worker-config";

const MiB = 1024 ** 2;
const select = (cpus: number, memoryMiB = 4096, override?: string) =>
  aiWorkerConfig(override, () => ({ cpus, bytes: memoryMiB * MiB }));

it("selects the CPU tiers and caps automatic parallelism", () => {
  expect([1, 2, 3, 4, 5, 6, 32].map((n) => select(n).workers)).toEqual([
    1, 1, 2, 2, 2, 4, 4,
  ]);
  expect(select(3)).toMatchObject({ reason: "cpu", cpus: 3 });
});

it("reserves 512 MiB and allows another worker per 350 MiB", () => {
  expect(
    [0, 861, 862, 1211, 1212, 1561, 1562].map((m) => select(8, m).workers),
  ).toEqual([1, 1, 2, 2, 3, 3, 4]);
  expect(select(6, 1100)).toMatchObject({
    reason: "memory",
    availableMiB: 1100,
  });
});

it("allows only explicit positive integer overrides, independent of both limits", () => {
  expect(select(1, 100, "5")).toMatchObject({
    workers: 5,
    reason: "NETGRID_AI_WORKERS",
  });
  expect(select(16, 4096, "1").workers).toBe(1);
  for (const value of ["", "0", "-2", "1.5", "2x", "1e2", "9007199254740992"]) {
    expect(() => select(6, 4096, value)).toThrow("invalid_NETGRID_AI_WORKERS");
  }
});

it("respects nested Linux quotas, affinity and remaining parent memory", () => {
  const files: Record<string, string> = {
    "/proc/self/cgroup": "0::/system.slice/game.service",
    "/sys/fs/cgroup/system.slice/game.service/cpu.max": "350000 100000",
    "/sys/fs/cgroup/system.slice/cpu.max": "600000 100000",
    "/sys/fs/cgroup/system.slice/game.service/memory.max": "max",
    "/sys/fs/cgroup/system.slice/memory.max": String(2048 * MiB),
    "/sys/fs/cgroup/system.slice/memory.current": String(1300 * MiB),
  };
  const limits = (cpus: number) =>
    linuxWorkerResources(cpus, 8 * 1024 * MiB, (path) => files[path]);
  expect(limits(12)).toEqual({ cpus: 3, bytes: 748 * MiB });
  expect(aiWorkerConfig(undefined, () => limits(12))).toMatchObject({
    workers: 1,
    reason: "memory",
  });
  expect(limits(2).cpus).toBe(2);
  files["/sys/fs/cgroup/system.slice/cpu.max"] = "50000 100000";
  expect(limits(12).cpus).toBe(1);
  files["/sys/fs/cgroup/system.slice/cpu.max"] = "max 100000";
  expect(limits(12).cpus).toBe(3);
});

it("rejects incomplete or invalid cgroup limits", () => {
  const limits = (file: string, value: string) => {
    const files: Record<string, string> = {
      "/proc/self/cgroup": "0::/",
      [`/sys/fs/cgroup/${file}`]: value,
    };
    return () => linuxWorkerResources(8, 1024, (path) => files[path]);
  };
  expect(limits("cpu.max", "200000 100000")().cpus).toBe(2);
  expect(limits("cpu.max", "200000 0")).toThrow("invalid_ai_worker_cpu_quota");
  expect(limits("cpu.max", "200000")).toThrow("invalid_ai_worker_cpu_quota");
  expect(limits("memory.max", "1024")).toThrow(
    "invalid_ai_worker_memory_limit",
  );
});

it("reads legacy CPU quotas and leaves unconstrained hosts alone", () => {
  const files: Record<string, string> = {
    "/proc/self/cgroup": "3:memory:/game\n2:cpu,cpuacct:/game",
    "/sys/fs/cgroup/cpu,cpuacct/game/cpu.cfs_quota_us": "200000",
    "/sys/fs/cgroup/cpu,cpuacct/game/cpu.cfs_period_us": "100000",
  };
  expect(linuxWorkerResources(8, 1024, (path) => files[path]).cpus).toBe(2);
  expect(linuxWorkerResources(8, 1024, () => undefined)).toEqual({
    cpus: 8,
    bytes: 1024,
  });
});

it("changes only the Linux AI thread's nice value before it serves jobs", async () => {
  const main = getPriority(process.pid);
  const source = new URL("./ai-decision-worker.ts", import.meta.url).href;
  const script = `import { tsImport } from ${JSON.stringify(import.meta.resolve("tsx/esm/api"))};
    import { getPriority } from "node:os";
    import { parentPort, workerData } from "node:worker_threads";
    const { runAiDecisionWorker } = await tsImport(workerData, workerData);
    const before = getPriority(0);
    runAiDecisionWorker();
    parentPort.postMessage([before, getPriority(0)]);`;
  const worker = new Worker(
    new URL(`data:text/javascript,${encodeURIComponent(script)}`),
    {
      execArgv: [],
      workerData: source,
    },
  );
  try {
    const [ready] = await once(worker, "message");
    const [[before, after]] = await once(worker, "message");
    expect(ready).toBe("netgrid-ai-decision-ready");
    expect(after).toBe(
      process.platform === "linux" ? Math.min(19, before + 5) : before,
    );
    expect(getPriority(process.pid)).toBe(main);
  } finally {
    await worker.terminate();
  }
}, 60_000);
