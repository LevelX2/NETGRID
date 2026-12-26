import type {
  AiDecisionInputJob,
  AiDecisionInputWithDeckCapabilities,
  AiRuntimeCheckpointV1,
} from "@netgrid/ai";
import { MessageChannel, type MessagePort, Worker } from "node:worker_threads";
import {
  AI_DECISION_WORKER_READY,
  AI_DECISION_WORKER_ROLE,
  transferableAiDecisionError,
  type AiDecisionWorkerJob,
  type AiDecisionWorkerMessage,
  type AiDecisionWorkerResult,
  type AiInputWorkerJob,
  type LiveAiQuoteRequest,
  type LiveAiQuotes,
} from "./ai-decision-worker";

type WithoutChannel<Job> = Omit<Job, "port" | "signal">;
type QueuedJob = {
  message:
    | WithoutChannel<AiDecisionWorkerJob>
    | WithoutChannel<AiInputWorkerJob>;
  quotes?: LiveAiQuotes;
  resolve: (
    result: AiDecisionWorkerResult | AiDecisionInputWithDeckCapabilities,
  ) => void;
  reject: (error: unknown) => void;
};

type Slot = {
  worker: Worker;
  startup: Promise<{ ready: true } | { ready: false; error: unknown }>;
  fail?: (error: unknown) => void;
};

/** A worker runs one of two separate steps. The input step reads the
 * authoritative state and returns the side-filtered input. The planner step
 * gets only that input and live memory. The main thread owns the state,
 * produces rule quotes, and commits moves. */
export class AiDecisionWorkerPool {
  readonly #slots = new Set<Slot>();
  readonly #pending: QueuedJob[] = [];
  #closed = false;

  constructor(private readonly size: number) {
    if (!Number.isSafeInteger(size) || size < 1)
      throw new Error("invalid_ai_decision_worker_count");
  }

  async warmUp(): Promise<void> {
    if (this.#closed) throw new Error("ai_decision_worker_pool_closed");
    const slot = this.#slots.values().next().value ?? this.startWorker();
    const startup = await slot.startup;
    if (!startup.ready) throw startup.error;
    if (!slot.fail) slot.worker.unref();
  }

  buildInput(
    job: AiDecisionInputJob,
  ): Promise<AiDecisionInputWithDeckCapabilities> {
    return this.enqueue({ kind: "input", job });
  }

  choose(
    input: AiDecisionInputWithDeckCapabilities,
    runtime: AiRuntimeCheckpointV1,
    quotes: LiveAiQuotes,
    persistTacticalPlanMemory = true,
  ): Promise<AiDecisionWorkerResult> {
    return this.enqueue(
      {
        kind: "decision",
        input,
        runtime,
        persistTacticalPlanMemory,
        ...(quotes.quoteMaestro ? { maestro: true } : {}),
      },
      quotes,
    );
  }

  // The worker answers each job kind with exactly one result type.
  private enqueue<
    Result extends AiDecisionWorkerResult | AiDecisionInputWithDeckCapabilities,
  >(message: QueuedJob["message"], quotes?: LiveAiQuotes): Promise<Result> {
    return new Promise((resolve, reject) => {
      if (this.#closed)
        return reject(new Error("ai_decision_worker_pool_closed"));
      this.#pending.push({
        message,
        ...(quotes ? { quotes } : {}),
        resolve: (result) => resolve(result as Result),
        reject,
      });
      this.dispatch();
    });
  }

  close(): void {
    this.#closed = true;
    const error = new Error("ai_decision_worker_pool_closed");
    for (const job of this.#pending.splice(0)) job.reject(error);
    for (const slot of this.#slots) {
      slot.fail?.(error);
      void slot.worker.terminate();
    }
    this.#slots.clear();
  }

  private dispatch(): void {
    while (!this.#closed && this.#pending.length > 0) {
      let slot = Array.from(this.#slots).find((candidate) => !candidate.fail);
      if (!slot) {
        if (this.#slots.size === this.size) return;
        try {
          slot = this.startWorker();
        } catch (error) {
          this.#pending.shift()!.reject(error);
          continue;
        }
      }
      this.run(slot, this.#pending.shift()!);
    }
  }

  private startWorker(): Slot {
    let entry = new URL(import.meta.url);
    // Load the decision runtime directly in source mode. The Windows bundle
    // serves as its own worker entrypoint.
    if (entry.pathname.endsWith(".ts")) {
      const loader = import.meta.resolve("tsx/esm/api");
      const source = new URL("./ai-decision-worker.ts", entry).href;
      const bootstrap = `import { tsImport } from ${JSON.stringify(loader)};
const { runAiDecisionWorker } = await tsImport(${JSON.stringify(source)}, ${JSON.stringify(source)});
runAiDecisionWorker();`;
      entry = new URL(`data:text/javascript,${encodeURIComponent(bootstrap)}`);
    }
    const worker = new Worker(entry, {
      execArgv: [],
      workerData: AI_DECISION_WORKER_ROLE,
    });
    const startup = new Promise<Awaited<Slot["startup"]>>((resolve) => {
      const remove = (error: unknown) => {
        resolve({ ready: false, error });
        if (!this.#slots.delete(slot)) return;
        slot.fail?.(error);
        this.dispatch();
      };
      worker.on("error", remove);
      worker.once("exit", (code) =>
        remove(new Error(`ai_decision_worker_exit:${code}`)),
      );
      worker.once("message", (message: unknown) => {
        if (message === AI_DECISION_WORKER_READY) {
          resolve({ ready: true });
        } else {
          void worker.terminate();
          remove(new Error("ai_decision_worker_invalid_startup_message"));
        }
      });
    });
    const slot: Slot = { worker, startup };
    this.#slots.add(slot);
    return slot;
  }

  private run(slot: Slot, job: QueuedJob): void {
    const { port1, port2 } = new MessageChannel();
    const signal = new Int32Array(
      new SharedArrayBuffer(Int32Array.BYTES_PER_ELEMENT),
    );
    const finish = (
      message: Extract<AiDecisionWorkerMessage, { kind: "result" | "error" }>,
    ) => {
      if (!slot.fail) return;
      delete slot.fail;
      port1.close();
      slot.worker.unref();
      if (message.kind === "result") job.resolve(message.value);
      else job.reject(message.error);
      this.dispatch();
    };
    slot.fail = (error) => finish({ kind: "error", error });
    // Ignore events from a finished job if this slot has already been reused.
    const fail = slot.fail;
    port1.once("close", () => {
      if (slot.fail === fail)
        fail(new Error("ai_decision_worker_channel_closed"));
    });
    port1.on("message", (message: AiDecisionWorkerMessage) => {
      if (slot.fail !== fail) return;
      if (message.kind !== "quote") return finish(message);
      answerWorkerQuote(port1, signal, job.quotes, message);
    });
    slot.worker.ref();
    try {
      slot.worker.postMessage(
        (job.message.kind === "input"
          ? { ...job.message, port: port2 }
          : {
              ...job.message,
              port: port2,
              signal: signal.buffer,
            }) satisfies AiDecisionWorkerJob | AiInputWorkerJob,
        [port2],
      );
    } catch (error) {
      port2.close();
      fail(error);
    }
  }
}

export function answerWorkerQuote(
  port: MessagePort,
  signal: Int32Array,
  quotes: LiveAiQuotes | undefined,
  message: LiveAiQuoteRequest,
) {
  try {
    if (!quotes) throw new Error("ai_decision_worker_quote_unexpected");
    port.postMessage({
      kind: "quote-result",
      value: getQuote(quotes, message),
    });
  } catch (error) {
    port.postMessage({
      kind: "quote-error",
      error: transferableAiDecisionError(error),
    });
  } finally {
    Atomics.store(signal, 0, 1);
    Atomics.notify(signal, 0);
  }
}

function getQuote(quotes: LiveAiQuotes, request: LiveAiQuoteRequest) {
  switch (request.name) {
    case "quoteMaestro":
      if (!quotes.quoteMaestro)
        throw Error("ai_decision_worker_maestro_unexpected");
      return quotes.quoteMaestro(request.input);
    case "quoteCorpPunishRoute":
      return quotes.quoteCorpPunishRoute(request.input);
    case "quoteRandomizedIceInstallSelection":
      return quotes.quoteRandomizedIceInstallSelection(request.input);
    case "quoteRandomizedTurnPlanSelection":
      return quotes.quoteRandomizedTurnPlanSelection(request.input);
    case "quoteRandomizedTraceBidSelection":
      return quotes.quoteRandomizedTraceBidSelection(request.input);
  }
}
