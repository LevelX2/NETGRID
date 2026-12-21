import type { ImportMessage } from "./catalog";

// The job belongs to the active local profile. Settings tabs can unmount
// during an import without dropping the selected files or losing progress.
export function createPackageImport(owner: string, refresh: () => void) {
  let worker: Worker | undefined;
  let message: ImportMessage | { type: "checking" } | undefined;
  const listeners = new Set<() => void>();
  function publish(next: typeof message) {
    message = next;
    for (const listener of listeners) listener();
  }
  function stop() {
    worker?.terminate();
    worker = undefined;
  }
  function fail() {
    stop();
    publish({ type: "failed", reason: "workerError" });
  }
  function select(files: File[]) {
    if (!files.length || worker) return;
    publish({ type: "checking" });
    try {
      const job = new Worker(new URL("./import.worker.ts", import.meta.url), {
        type: "module",
      });
      worker = job;
      job.onmessage = ({ data }: { data: ImportMessage }) => {
        if (worker !== job) return;
        if (data.type === "complete" || data.type === "failed") stop();
        if (data.type === "complete") refresh();
        publish(data);
      };
      job.onerror = () => {
        if (worker === job) fail();
      };
      job.postMessage({ files, owner });
    } catch {
      fail();
    }
  }
  return {
    subscribe(listener: () => void) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    snapshot: () => message,
    select,
    start() {
      if (!worker || message?.type !== "ready") return;
      publish({ type: "progress", done: 0, total: message.total });
      worker.postMessage("start");
    },
    cancel() {
      stop();
      publish(undefined);
    },
    stop,
  };
}
