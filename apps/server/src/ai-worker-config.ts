import { readFileSync } from "node:fs";
import { availableParallelism, freemem } from "node:os";
import { posix } from "node:path";

const MiB = 1024 ** 2;
const serverAndFirstWorkerMiB = 512;
const additionalWorkerMiB = 350;

function readController(path: string) {
  try {
    return readFileSync(path, "utf8").trim();
  } catch (error) {
    // A controller need not be mounted or enabled on every ancestor.
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return undefined;
    throw error;
  }
}

function* ancestors(path: string | undefined) {
  if (!path) return;
  let group = posix.resolve("/", path);
  for (;;) {
    yield group.slice(1);
    if (group === "/") return;
    group = posix.dirname(group);
  }
}

function cpuQuota(quota: string | undefined, period: string | undefined) {
  const ratio = Number(quota) / Number(period);
  if (!Number.isFinite(ratio) || ratio <= 0)
    throw new Error("invalid_ai_worker_cpu_quota");
  return ratio;
}

// Node 24 ships different libuv versions. Keep its affinity/parallelism
// estimate and apply the tightest visible quota, including parent slices.
export function linuxWorkerResources(
  cpus: number,
  bytes: number,
  read = readController,
) {
  const groups = read("/proc/self/cgroup") ?? "";
  const unified = /^0::(\/.*)$/m.exec(groups)?.[1];
  for (const group of ancestors(unified)) {
    const dir = posix.join("/sys/fs/cgroup", group);
    const cpu = read(`${dir}/cpu.max`);
    if (cpu !== undefined) {
      const [quota, period] = cpu.split(/\s+/);
      if (quota !== "max") cpus = Math.min(cpus, cpuQuota(quota, period));
    }
    const max = read(`${dir}/memory.max`);
    if (max !== undefined && max !== "max") {
      const current = read(`${dir}/memory.current`);
      bytes = Math.min(bytes, Number(max) - Number(current));
    }
  }
  const legacy = /^\d+:(?:[^:,\n]+,)*cpu(?:,[^:\n]+)?:(\/.*)$/m.exec(
    groups,
  )?.[1];
  for (const group of ancestors(legacy)) {
    for (const mount of ["cpu", "cpu,cpuacct", "cpuacct,cpu"]) {
      const dir = posix.join("/sys/fs/cgroup", mount, group);
      const quota = read(`${dir}/cpu.cfs_quota_us`);
      if (quota === undefined) continue;
      if (quota !== "-1") {
        const period = read(`${dir}/cpu.cfs_period_us`);
        cpus = Math.min(cpus, cpuQuota(quota, period));
      }
      break;
    }
  }
  if (!Number.isFinite(bytes))
    throw new Error("invalid_ai_worker_memory_limit");
  return { cpus: Math.max(1, Math.floor(cpus)), bytes: Math.max(0, bytes) };
}

function workerResources() {
  const cpus = availableParallelism();
  const bytes = Math.min(process.availableMemory(), freemem());
  return process.platform === "linux"
    ? linuxWorkerResources(cpus, bytes)
    : { cpus, bytes };
}

export function aiWorkerConfig(
  override: string | undefined,
  resources = workerResources,
) {
  if (override !== undefined) {
    const workers = Number(override);
    if (!/^[1-9]\d*$/.test(override) || !Number.isSafeInteger(workers))
      throw new Error("invalid_NETGRID_AI_WORKERS");
    return { workers, reason: "NETGRID_AI_WORKERS" };
  }

  const { cpus, bytes } = resources();
  const availableMiB = Math.floor(bytes / MiB);
  const cpuLimit = cpus >= 6 ? 4 : cpus >= 3 ? 2 : 1;
  const memoryLimit =
    1 +
    Math.floor(
      Math.max(0, availableMiB - serverAndFirstWorkerMiB) / additionalWorkerMiB,
    );
  return {
    workers: Math.min(cpuLimit, memoryLimit),
    reason: memoryLimit < cpuLimit ? "memory" : "cpu",
    cpus,
    availableMiB,
  };
}
