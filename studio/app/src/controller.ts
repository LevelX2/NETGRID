import { existsSync, readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import {
  WorkerFailure,
  type AgentAdapter,
  type AgentInput,
} from "./adapter.ts";
import type { Task, SubmissionRepair } from "./contracts.ts";
import { observeSdkUsage } from "./execution.ts";
import { StudioStore } from "./store.ts";
import { StudioError } from "./validation.ts";
import { basicDesignCapacity } from "./basic-design-capacity.ts";
import { stagesForProduction } from "./production-contract.ts";
import {
  commitSharedStage,
  prepareSharedStage,
  readSharedStageOutput,
} from "./shared-production.ts";
import { WorkerDeadline } from "./worker-deadline.ts";
import {
  withProductionSource,
  type ProductionSourceWait,
} from "./production-code-rebase.ts";
import { checkWorker, recoverWorker } from "./production-pool.ts";
import {
  cleanupLayout,
  recoverLayout,
  prepareProduction,
  verifyProduction,
  cleanupProduction,
} from "./production-runtime.ts";

export function workerTimeLimitMs(task: {
  roleId: string;
  basicDesign?: {
    kind: string;
    productionStage?: string;
    targetIds?: string[];
  };
  workflow?: { kind: string; targetIds: string[] };
}): number {
  if (task.basicDesign?.kind === "production")
    return (
      (task.basicDesign.productionStage === "implementation" ? 90 : 20) * 60000
    );
  if (
    task.basicDesign &&
    ["perspective", "integration"].includes(task.basicDesign.kind) &&
    task.basicDesign.targetIds?.length
  )
    return (
      basicDesignCapacity(task.basicDesign.targetIds.length).timeLimitMinutes *
      60000
    );
  return 45 * 60000;
}

export class StudioController {
  store: StudioStore;
  adapter: AgentAdapter;
  repository: string;
  active = new Map<string, AbortController>();
  timer: ReturnType<typeof setInterval> | null = null;
  onChange: () => void;
  onActivity?: (taskId: string, message: string) => void;
  stopped = false;
  fatal: Error | null = null;
  environmentSources: { path: string; body: string }[];
  constructor(
    store: StudioStore,
    adapter: AgentAdapter,
    repository: string,
    onChange: () => void = () => {},
  ) {
    this.store = store;
    this.adapter = adapter;
    this.repository = repository;
    this.onChange = onChange;
    const directory = path.join(this.repository, "studio/app/src");
    this.environmentSources = readdirSync(directory)
      .filter((name) => name.endsWith(".ts") || name.endsWith(".mjs"))
      .sort()
      .map((name) => ({
        path: `studio/app/src/${name}`,
        body: readFileSync(path.join(directory, name), "utf8"),
      }));
  }
  environment(): unknown {
    const state = this.store.snapshot();
    return {
      controller: state.controller,
      run: state.run,
      tasks: state.tasks.map((t) => ({
        id: t.id,
        roleId: t.roleId,
        status: t.status,
        attempt: t.attempt,
        createdAt: t.createdAt,
        startedAt: t.startedAt,
        error: t.error,
        usage: t.usage,
      })),
      events: state.events.slice(0, 70),
      capabilities: state.capabilities,
      sources: this.environmentSources,
    };
  }
  start(): void {
    this.timer = setInterval(() => {
      try {
        this.tick();
      } catch (error) {
        this.fatal = error instanceof Error ? error : new Error(String(error));
        this.stopped = true;
        if (this.timer) clearInterval(this.timer);
        const reason = new StudioError(
          "CONTROLLER_FAILED",
          `Studio-Controller gestoppt: ${this.fatal.message}`,
          500,
        );
        reason.cause = this.fatal;
        for (const signal of this.active.values()) signal.abort(reason);
        const diagnostic = this.fatal as Error & {
          code?: string;
          errcode?: number;
          errstr?: string;
        };
        console.error(
          JSON.stringify({
            code: "CONTROLLER_FAILED",
            message: this.fatal.message,
            diagnostic: {
              name: diagnostic.name,
              code: diagnostic.code,
              errcode: diagnostic.errcode,
              errstr: diagnostic.errstr,
              stack: diagnostic.stack,
            },
          }),
        );
        this.onChange();
      }
    }, 1000);
    this.tick();
  }
  private quietRevision = -1;
  private nextScan = 0;
  tick(): void {
    if (this.stopped) return;
    this.store.heartbeat();
    // Domain writes wake dispatch. Leases and worker deadlines remain independent.
    if (
      this.quietRevision === this.store.dispatchRevision &&
      performance.now() < this.nextScan
    )
      return;
    const before = this.store.dispatchRevision;
    this.store.advanceProject();
    const current = this.store.executionState();
    for (const [id, signal] of this.active)
      if (!current.tasks.some((t) => t.id === id && t.status === "running"))
        signal.abort();
    for (
      let slot = this.active.size;
      slot <
      (current.run?.limits.concurrency ?? 0) +
        (this.store.production?.workerRoot &&
        !current.exclusiveReview &&
        current.run?.limits.concurrency === 3
          ? 1
          : 0);
      slot++
    ) {
      const claim = this.store.claim(() => this.environment());
      if (!claim) break;
      const { task, input } = claim;
      const token = task.attemptToken!;
      const abort = new AbortController();
      this.active.set(task.id, abort);
      const timeLimitMs = workerTimeLimitMs(task);
      const deadline = new WorkerDeadline(timeLimitMs, () =>
        abort.abort(
          new StudioError(
            "TASK_TIMEOUT",
            `Zeitfenster des Agentenauftrags nach ${timeLimitMs / 60000} Minuten überschritten (Rolle: ${task.roleId}).`,
          ),
        ),
      );
      const stage = input.basicDesign?.production;
      const run = () =>
        this.executeTask(task, input, token, abort, deadline.waitingForSource);
      // A shared stage owns the checkout until its commit. Isolated workers
      // take this same queue only when validating and publishing their result.
      const done = (
        stage?.sharedWorkspace
          ? withProductionSource(
              stage.sourceRepository,
              run,
              deadline.waitingForSource,
            )
          : run()
      )
        .catch((error) => {
          if (!this.store.closed) this.store.fail(task.id, token, error);
        })
        .finally(() => {
          deadline.dispose();
          this.active.delete(task.id);
          this.quietRevision = -1;
          if (!this.store.closed) this.onChange();
        });
      // The promise is retained until completion; errors in persistence are fatal to this controller.
      void done.catch((error) => {
        this.fatal = error instanceof Error ? error : new Error(String(error));
        this.stopped = true;
        console.error(
          JSON.stringify({
            code: "RESULT_PERSISTENCE_FAILED",
            message: this.fatal.message,
          }),
        );
      });
    }
    if (
      !this.active.size &&
      this.store.dispatchRevision === before &&
      !current.running &&
      !current.tasks.some((t) => t.status === "running")
    ) {
      this.quietRevision = before;
      this.nextScan = Infinity;
    } else if (
      current.exclusiveReview &&
      this.store.dispatchRevision === before &&
      current.run?.limits.maxMinutes === null &&
      this.active.size > 0 &&
      !current.tasks.some(
        (t) =>
          t.runId === current.run?.id &&
          t.status === "queued" &&
          t.retryAt !== undefined,
      )
    ) {
      // Only a result or command can unblock the remaining review dependencies.
      this.quietRevision = before;
      this.nextScan = Infinity;
    } else if (
      this.store.production?.workerRoot &&
      this.store.dispatchRevision === before &&
      current.run?.limits.maxMinutes === null &&
      current.tasks.some(
        (task) =>
          (task.status === "running" || task.status === "queued") &&
          task.basicDesign?.kind === "production",
      )
    ) {
      this.quietRevision = before;
      this.nextScan = performance.now() + 5000;
    }
    this.onChange();
  }
  async clearLayout(input: AgentInput) {
    try {
      await cleanupLayout(input.basicDesign!.production!);
    } catch (error) {
      this.store.productionCleanupProblem(
        input.basicDesign!.sessionId,
        error instanceof Error ? error.message : String(error),
      );
    }
  }
  async executeTask(
    task: Task,
    input: AgentInput,
    token: string,
    abort: AbortController,
    sourceWait?: ProductionSourceWait,
  ): Promise<void> {
    let sessionId = task.sessionId;
    let repair: SubmissionRepair | undefined;
    const production = input.basicDesign?.stage === "production";
    if (production) {
      this.store.assertProductionCurrent(task.id, token);
      const stage = input.basicDesign!.production!;
      if (
        (stage.workerSlot || stage.parallel) &&
        (stage.stage !== "layout" || stage.privateLayout) &&
        existsSync(
          path.join(
            stage.jobDirectory,
            stage.stage !== "illustration"
              ? "worker-output.json"
              : "shared-illustration.json",
          ),
        )
      ) {
        const saved = await withProductionSource(
          stage.sourceRepository,
          async () => {
            abort.signal.throwIfAborted();
            this.store.assertProductionCurrent(task.id, token);
            if (stage.stage === "illustration") {
              const target = {
                ...stage,
                workspace: stage.sourceRepository,
                sharedWorkspace: true as const,
              };
              prepareSharedStage(
                target,
                input.basicDesign!.approval!.decisionHash!,
              );
              return readSharedStageOutput(target);
            }
            if (stage.privateLayout)
              return recoverLayout(
                stage,
                input.basicDesign!.approval!.decisionHash!,
              );
            checkWorker(stage);
            return recoverWorker(
              stage,
              input.basicDesign!.approval!.decisionHash!,
            );
          },
          sourceWait,
        );
        if (saved) {
          this.store.finish(task.id, token, saved);
          if (stage.privateLayout) await this.clearLayout(input);
          return;
        }
      }
      await prepareProduction(input, abort.signal, sourceWait);
      this.store.assertProductionCurrent(task.id, token);
      if (input.basicDesign?.production?.sharedWorkspace) {
        const saved = readSharedStageOutput(input.basicDesign.production);
        if (saved) {
          this.store.finish(task.id, token, saved);
          return;
        }
      }
      this.store.updateWorker(
        task.id,
        token,
        "activity",
        "Gebundener Produktionscheckout vorbereitet.",
      );
    }
    while (true) {
      if (abort.signal.aborted) throw abort.signal.reason;
      try {
        const output = await this.adapter.execute(
          input,
          sessionId,
          {
            session: (id) => {
              if (this.stopped)
                throw new StudioError(
                  "CONTROLLER_STOPPING",
                  "Controller wird beendet.",
                );
              if (sessionId && id !== sessionId)
                throw new StudioError(
                  "AGENT_SESSION_MISMATCH",
                  "Technische Wiedereinreichung darf die gebundene Agentensitzung nicht wechseln.",
                  502,
                );
              sessionId = id;
              this.store.updateWorker(task.id, token, "session", id);
              this.onChange();
            },
            activity: (message) => {
              if (this.stopped)
                throw new StudioError(
                  "CONTROLLER_STOPPING",
                  "Controller wird beendet.",
                );
              this.store.updateWorker(task.id, token, "activity", message);
              this.onActivity?.(task.id, message);
            },
          },
          abort.signal,
          repair,
        );
        try {
          if (production)
            output.productionEvidence = await verifyProduction(
              input,
              output,
              abort.signal,
              () => this.store.assertProductionCurrent(task.id, token),
              (message) => {
                this.store.updateWorker(task.id, token, "activity", message);
                this.onActivity?.(task.id, message);
              },
              sourceWait,
            );
          if (input.basicDesign?.production?.sharedWorkspace) {
            this.store.assertProductionCurrent(task.id, token);
            commitSharedStage(input.basicDesign.production, output);
          }
          this.store.finish(task.id, token, output);
          if (input.basicDesign?.production?.privateLayout)
            await this.clearLayout(input);
          if (
            production &&
            !input.basicDesign!.production!.sharedWorkspace &&
            !input.basicDesign!.production!.workerSlot &&
            !input.basicDesign!.production!.parallel &&
            stagesForProduction(input.basicDesign!.production!).at(-1) ===
              input.basicDesign!.production!.stage
          ) {
            try {
              cleanupProduction(
                input.basicDesign!.production!,
                input.basicDesign!.sessionId,
              );
            } catch (error) {
              this.store.productionCleanupProblem(
                input.basicDesign!.sessionId,
                error instanceof Error ? error.message : String(error),
              );
            }
          }
        } catch (error) {
          // A rejected result still consumed its completed SDK turn. Fencing
          // remains in store.fail, so stale attempts cannot mutate a new one.
          let usage = null;
          let diagnostic = null;
          try {
            usage = observeSdkUsage({
              input_tokens: output.usage?.input,
              cached_input_tokens: output.usage?.cached,
              output_tokens: output.usage?.output,
            });
          } catch (usageError) {
            diagnostic = {
              code:
                usageError instanceof StudioError
                  ? usageError.code
                  : "INVALID_USAGE",
              message:
                usageError instanceof Error
                  ? usageError.message
                  : String(usageError),
            };
          }
          throw new WorkerFailure(
            error,
            usage,
            diagnostic,
            output.rawResponse
              ? {
                  response: output.rawResponse,
                  execution: output.execution ?? null,
                }
              : null,
          );
        }
        return;
      } catch (error) {
        const original = error instanceof WorkerFailure ? error.cause : error;
        if (
          abort.signal.aborted &&
          abort.signal.reason instanceof StudioError &&
          original instanceof Error &&
          original.name === "AbortError" &&
          original.cause === abort.signal.reason
        )
          throw new WorkerFailure(
            abort.signal.reason,
            error instanceof WorkerFailure ? error.observedUsage : null,
            error instanceof WorkerFailure ? error.usageDiagnostic : null,
            error instanceof WorkerFailure ? error.submission : null,
          );
        if (
          this.stopped ||
          abort.signal.aborted ||
          !(error instanceof WorkerFailure)
        )
          throw error;
        let next;
        try {
          next = this.store.rejectSubmission(
            task.id,
            token,
            error,
            (repair?.correction ?? 0) + 1,
          );
        } catch (bindingError) {
          throw new WorkerFailure(
            bindingError,
            error.observedUsage,
            error.usageDiagnostic,
            error.submission,
          );
        }
        if (!next) throw error;
        if (next.kind === "blocked") return;
        repair = next.repair;
        this.onChange();
      }
    }
  }
  async stop(): Promise<void> {
    this.stopped = true;
    if (this.timer) clearInterval(this.timer);
    for (const abort of this.active.values())
      abort.abort(
        new StudioError("CONTROLLER_STOPPING", "Controller wird beendet."),
      );
    const deadline = Date.now() + 10000;
    while (this.active.size && Date.now() < deadline)
      await new Promise((resolve) => setTimeout(resolve, 30));
    this.store.close();
  }
}
