import {
  chooseAiAction,
  maestroDecisionOptions,
  type MaestroQuote,
  exportAiRuntimeCheckpoint,
  releaseAiMatchRuntime,
  restoreAiRuntimeCheckpoint,
  runAiDecisionInputJob,
  type AiDecisionInputJob,
  type AiDecisionInputWithDeckCapabilities,
  type AiRuntimeCheckpointV1,
} from "@netgrid/ai";
import type { AiDecision } from "@netgrid/shared";
import { aiFailureSite } from "./ai-failure-site";
import { getPriority, setPriority } from "node:os";
import {
  parentPort,
  receiveMessageOnPort,
  type MessagePort,
} from "node:worker_threads";

export const AI_DECISION_WORKER_ROLE = "netgrid-ai-decision";
export const AI_DECISION_WORKER_READY = "netgrid-ai-decision-ready";

type RuntimeOptions = NonNullable<Parameters<typeof chooseAiAction>[1]>;
export type LiveAiQuotes = Required<
  Pick<
    RuntimeOptions,
    | "quoteCorpPunishRoute"
    | "quoteRandomizedIceInstallSelection"
    | "quoteRandomizedTurnPlanSelection"
    | "quoteRandomizedTraceBidSelection"
  >
> & { quoteMaestro?: MaestroQuote };

export type LiveAiQuoteRequest = {
  [Name in keyof LiveAiQuotes]-?: {
    kind: "quote";
    name: Name;
    input: Parameters<NonNullable<LiveAiQuotes[Name]>>[0];
  };
}[keyof LiveAiQuotes];

type PrivateMaestroProbe = NonNullable<RuntimeOptions["corpAgendaProbe"]>;
type PrivateMaestroStrategy = NonNullable<PrivateMaestroProbe["strategy"]>;
// A trial is scoped to the local server process, including its worker pool.
// Neither clients nor the deck can choose the evaluation policy.
export function localMaestroTrial(env: NodeJS.ProcessEnv) {
  const value = env.NETGRID_MAESTRO_TRIAL;
  if (env.NETGRID_DEPLOYMENT_PROFILE !== "local" || value === undefined)
    return "A";
  if (value === "A" || value === "B" || value === "C" || value === "D")
    return value;
  throw Error("invalid_NETGRID_MAESTRO_TRIAL");
}

export type PrivateMaestroReceipt = {
  trial?: ReturnType<typeof localMaestroTrial>;
  matchId: string | undefined;
  decisionId: string;
  stateVersion: number;
  selectedActionId: string | undefined;
  selectionKind: AiDecision["selectionKind"];
  independentActions: PrivateMaestroStrategy["independentActions"];
  search: PrivateMaestroStrategy["search"];
  resolution: PrivateMaestroProbe["resolution"];
  projects: PrivateMaestroProbe["projects"];
  regular: NonNullable<AiDecision["decisionDebug"]>["planFirstDecision"];
};
export type LiveAiDecision = AiDecision & {
  privateMaestroReceipt?: PrivateMaestroReceipt;
};

export function chooseLiveAiAction(
  input: AiDecisionInputWithDeckCapabilities,
  { quoteMaestro, ...quotes }: LiveAiQuotes,
  persistTacticalPlanMemory: boolean,
  choose = chooseAiAction,
): LiveAiDecision {
  const trial = quoteMaestro && input.profileId === "corp-maestro-v0.1-hard"
    ? localMaestroTrial(process.env) : "A";
  const options = quoteMaestro
    ? maestroDecisionOptions(input, quoteMaestro, (corpAgendaProbe) =>
        choose(input, {
          ...quotes,
          persistTacticalPlanMemory: false,
          corpAgendaProbe,
        }),
        trial,
      )
    : {};
  const decision = choose(input, {
    ...quotes,
    ...options,
    persistTacticalPlanMemory,
  });
  const probe = options.corpAgendaProbe;
  if (!probe) return decision;
  return {
    ...decision,
    privateMaestroReceipt: structuredClone({
      ...(trial !== "A" ? { trial } : {}),
      matchId: input.matchId,
      decisionId: input.decisionId,
      stateVersion: input.playerView.stateVersion,
      selectedActionId: decision.actionId,
      selectionKind: decision.selectionKind,
      independentActions: probe.strategy?.independentActions,
      search: probe.strategy?.search,
      resolution: probe.resolution,
      projects: probe.projects,
      regular: decision.decisionDebug?.planFirstDecision,
    }),
  };
}

/** Builds the side-filtered input from the authoritative state. This step
 * belongs to the server. It ends before any planner code runs. */
export type AiInputWorkerJob = {
  kind: "input";
  job: AiDecisionInputJob;
  port: MessagePort;
};

/** The planner job carries only the side-filtered input. */
export type AiDecisionWorkerJob = {
  kind: "decision";
  input: AiDecisionInputWithDeckCapabilities;
  runtime: AiRuntimeCheckpointV1;
  port: MessagePort;
  signal: SharedArrayBuffer;
  persistTacticalPlanMemory: boolean;
  maestro?: true;
};

export type AiDecisionWorkerResult = {
  decision: LiveAiDecision;
  runtime: AiRuntimeCheckpointV1;
};

export type AiDecisionWorkerMessage =
  | LiveAiQuoteRequest
  | {
      kind: "result";
      value: AiDecisionWorkerResult | AiDecisionInputWithDeckCapabilities;
    }
  | { kind: "error"; error: unknown };

export function runAiDecisionWorker(): void {
  if (!parentPort) throw new Error("ai_decision_worker_parent_missing");
  // Linux PRIO_PROCESS with id 0 targets the calling thread. process.pid
  // would change the server's main thread instead.
  if (process.platform === "linux")
    setPriority(0, Math.min(19, getPriority(0) + 5));
  parentPort.on("message", (job: AiDecisionWorkerJob | AiInputWorkerJob) =>
    job.kind === "input" ? runInputJob(job) : runJob(job),
  );
  parentPort.postMessage(AI_DECISION_WORKER_READY);
}

export function transferableAiDecisionError(error: unknown): unknown {
  // Structured cloning of Error retains its message but drops the fields
  // used by the private plan-resolution diagnostic.
  const details =
    error instanceof Error
      ? {
          ...error,
          name: error.name,
          message: error.message,
          failureSite: aiFailureSite(error),
        }
      : error;
  try {
    return structuredClone(details);
  } catch {
    return {
      name: "AiDecisionWorkerProtocolError",
      message: "ai_decision_error_not_serializable",
    };
  }
}

function runInputJob({ job, port }: AiInputWorkerJob): void {
  try {
    port.postMessage({
      kind: "result",
      value: runAiDecisionInputJob(job),
    } satisfies AiDecisionWorkerMessage);
  } catch (error) {
    port.postMessage({
      kind: "error",
      error: transferableAiDecisionError(error),
    } satisfies AiDecisionWorkerMessage);
  } finally {
    // Neither the state nor its derived memory outlives this step.
    releaseAiMatchRuntime(job.state.matchId);
    port.close();
  }
}

function runJob(job: AiDecisionWorkerJob): void {
  const { input, runtime, port } = job;
  const signal = new Int32Array(job.signal);
  const request = <Name extends keyof LiveAiQuotes>(
    name: Name,
    input: Parameters<NonNullable<LiveAiQuotes[Name]>>[0],
  ): ReturnType<NonNullable<LiveAiQuotes[Name]>> => {
    // Quotes run against the admitted state held by the server. The live
    // planner uses synchronous quotes, so only this worker waits here.
    Atomics.store(signal, 0, 0);
    port.postMessage({ kind: "quote", name, input });
    Atomics.wait(signal, 0, 0);
    const reply = receiveMessageOnPort(port)?.message as
      | {
          kind: "quote-result";
          value: ReturnType<NonNullable<LiveAiQuotes[Name]>>;
        }
      | { kind: "quote-error"; error: unknown }
      | undefined;
    if (!reply) throw new Error("ai_decision_worker_quote_missing");
    if (reply.kind === "quote-error") throw reply.error;
    return reply.value;
  };
  try {
    const deckSnapshotId = input.ownDeckSnapshot?.deckSnapshotId;
    if (!deckSnapshotId)
      throw new Error("ai_decision_worker_deck_snapshot_missing");
    restoreAiRuntimeCheckpoint(input, deckSnapshotId, runtime, {
      preserveLiveCommitment: true,
    });
    const decision = chooseLiveAiAction(
      input,
      {
        ...(job.maestro
          ? { quoteMaestro: (query) => request("quoteMaestro", query) }
          : {}),
        quoteCorpPunishRoute: (input) => request("quoteCorpPunishRoute", input),
        quoteRandomizedIceInstallSelection: (input) =>
          request("quoteRandomizedIceInstallSelection", input),
        quoteRandomizedTurnPlanSelection: (input) =>
          request("quoteRandomizedTurnPlanSelection", input),
        quoteRandomizedTraceBidSelection: (input) =>
          request("quoteRandomizedTraceBidSelection", input),
      },
      job.persistTacticalPlanMemory,
    );
    const value: AiDecisionWorkerResult = {
      decision,
      runtime: exportAiRuntimeCheckpoint(input, deckSnapshotId),
    };
    port.postMessage({
      kind: "result",
      value,
    } satisfies AiDecisionWorkerMessage);
  } catch (error) {
    port.postMessage({
      kind: "error",
      error: transferableAiDecisionError(error),
    } satisfies AiDecisionWorkerMessage);
  } finally {
    if (input.matchId) releaseAiMatchRuntime(input.matchId);
    port.close();
  }
}
