import { availableParallelism, totalmem } from "node:os";

// A reused worker can grow beyond two GiB. Three on eight GiB lost a worker.
export function reusedTestWorkers() {
  return Math.max(
    1,
    Math.min(4, availableParallelism(), Math.floor(totalmem() / 3.5 / 2 ** 30)),
  );
}
