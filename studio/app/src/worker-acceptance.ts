import { isDeepStrictEqual } from "node:util";
import type {
  Task,
  SubmissionRejection,
  SubmissionRepair,
} from "./contracts.ts";
import type { AgentInput, WorkerOutput } from "./adapter.ts";
import { WorkerFailure } from "./adapter.ts";
import { type ObservedUsage } from "./execution.ts";
import { hash } from "./sources.ts";
import {
  ensure,
  StudioError,
  isRepairableSubmissionError,
} from "./validation.ts";
import type { State, StudioStore } from "./store.ts";
type Context = Pick<
  StudioStore,
  | "db"
  | "findTask"
  | "sourceRevisionIsCurrent"
  | "storedResultEvidence"
  | "iso"
  | "chargeTime"
  | "event"
  | "authorSubmissionCount"
  | "bindReturnedAssignment"
  | "transaction"
  | "taskCard"
  | "workflow"
  | "projects"
  | "projectSubmissionClaim"
  | "executionRun"
>;
export function reviewClaimTargets(
  store: Context,
  state: State,
  reviewer: Task,
): Map<string, Task> {
  const row = store.db
    .prepare("SELECT value FROM inputs WHERE taskId=? AND attempt=?")
    .get(reviewer.id, reviewer.attempt) as { value: string } | undefined;
  ensure(
    row,
    "REVIEW_CLAIM_MISSING",
    "Gespeicherter Originalclaim der Abnahme fehlt.",
    409,
  );
  let input: AgentInput;
  try {
    input = JSON.parse(row.value) as AgentInput;
  } catch {
    throw new StudioError(
      "REVIEW_CLAIM_INVALID",
      "Gespeicherter Abnahmeclaim ist kein gültiges JSON.",
      409,
    );
  }
  ensure(
    input?.role === "review-acceptance" &&
      input.task?.id === reviewer.id &&
      input.task.attempt === reviewer.attempt &&
      input.task.inputHash === reviewer.inputHash &&
      JSON.stringify(input.task.reviewOf) ===
        JSON.stringify(reviewer.reviewOf) &&
      hash(
        JSON.stringify({ ...input, task: { ...input.task, inputHash: "" } }),
      ) === reviewer.inputHash,
    "REVIEW_CLAIM_HASH_MISMATCH",
    "Gespeicherter Originalclaim und gebundene Abnahme stimmen nicht überein.",
    409,
  );
  const evidence = input.reviewEvidence?.targets;
  ensure(
    Array.isArray(evidence) &&
      evidence.length === reviewer.reviewOf.length &&
      new Set(evidence.map((entry) => entry.taskId)).size === evidence.length &&
      evidence.every((entry) => reviewer.reviewOf.includes(entry.taskId)) &&
      Array.isArray(input.dependencies),
    "REVIEW_CLAIM_TARGETS_INVALID",
    "Originalclaim besitzt keinen eindeutigen vollständigen Zielnachweis.",
    409,
  );
  return new Map(
    evidence.map((entry) => {
      const dependencies = input.dependencies as {
        id: string;
        inputHash: string;
        result: unknown;
      }[];
      ensure(
        dependencies.some(
          (dependency) =>
            dependency.id === entry.taskId &&
            dependency.inputHash === entry.inputHash,
        ),
        "REVIEW_CLAIM_TARGETS_INVALID",
        "Zielhashes im Originalclaim widersprechen sich.",
        409,
      );
      const target = store.findTask(state, entry.taskId);
      ensure(
        target.id !== reviewer.id &&
          target.roleId !== reviewer.roleId &&
          target.roleId !== "review-acceptance",
        "SELF_REVIEW",
        "Eigene Ergebnisse oder weitere Abnahmeentscheidungen dürfen nicht selbst abgenommen werden.",
        422,
      );
      ensure(
        reviewer.sessionId &&
          target.sessionId &&
          reviewer.sessionId !== target.sessionId,
        "REVIEW_SESSION_NOT_INDEPENDENT",
        "Autor und Abnahme benötigen unterschiedliche belegte Agentensitzungen.",
        422,
      );
      ensure(
        store.sourceRevisionIsCurrent(target, state.sourceRevision) &&
          store.sourceRevisionIsCurrent(reviewer, state.sourceRevision),
        "REVIEW_HASH_MISMATCH",
        "Abnahme gehört nicht zum aktuellen gebundenen Quellenstand.",
        409,
      );
      ensure(
        target.status === "submitted" &&
          target.result &&
          target.inputHash === entry.inputHash,
        "REVIEW_TARGET_CHANGED",
        "Abnahmeziel wurde seit dem Originalclaim geändert; keine Korrektur gegen eine neue Zielfassung.",
        409,
      );
      const original = dependencies.find(
        (dependency) => dependency.id === target.id,
      )!;
      ensure(
        isDeepStrictEqual(original.result, target.result),
        "REVIEW_ORIGINAL_RESULT_MISMATCH",
        "Aktuelles Zielergebnis widerspricht dem unveränderten Originalclaim.",
        409,
      );
      store.storedResultEvidence(target, target.result);
      return [entry.taskId, target];
    }),
  );
}
export function reviewDecisionTargets(
  store: Context,
  state: State,
  reviewer: Task,
  decisions: WorkerOutput["result"]["reviewDecisions"],
) {
  ensure(
    reviewer.roleId === "review-acceptance" && reviewer.reviewOf.length > 0,
    "INVALID_REVIEWER",
    "Abnahmeauftrag besitzt keine gültigen Ziele.",
    422,
  );
  ensure(
    decisions.length === reviewer.reviewOf.length &&
      new Set(decisions.map((d) => d.taskId)).size === decisions.length,
    "INCOMPLETE_REVIEW_DECISIONS",
    "Abnahme muss jedes gebundene Ziel genau einmal entscheiden.",
    422,
  );
  const claimedTargets = reviewClaimTargets(store, state, reviewer);
  const targets = decisions.map((decision) => {
    ensure(
      reviewer.reviewOf.includes(decision.taskId),
      "UNBOUND_REVIEW_TARGET",
      "Abnahmeziel gehört nicht zum Auftrag.",
      422,
    );
    const target = claimedTargets.get(decision.taskId)!;
    ensure(
      target.status === "submitted" && target.result,
      "REVIEW_TARGET_CHANGED",
      "Abnahmeziel wurde bereits entschieden oder ist nicht mehr vorgelegt.",
      409,
    );
    ensure(
      decision.inputHash === target.inputHash,
      "REVIEW_DECISION_HASH_MISMATCH",
      `Eingereichte Entscheidung für ${target.id} enthält nicht den unveränderten Claimhash ${target.inputHash}. Übernimm die Kennung exakt aus dependencies und reviewEvidence; keine Entscheidung zu einer anderen Fassung.`,
      422,
    );
    return { target, decision };
  });
  return targets;
}
export function applyAcceptance(
  store: Context,
  state: State,
  reviewer: Task,
  decisions: WorkerOutput["result"]["reviewDecisions"],
): void {
  const targets = reviewDecisionTargets(store, state, reviewer, decisions);
  for (const { target, decision } of targets) {
    if (decision.decision !== "blocked")
      target.reviewFeedback = decision.reason;
    target.acceptance = {
      reviewerTaskId: reviewer.id,
      reviewerRoleId: reviewer.roleId,
      reviewerSessionId: reviewer.sessionId!,
      decision: decision.decision,
      reason: decision.reason,
    };
    target.updatedAt = store.iso();
    if (decision.decision === "accept") target.status = "accepted";
    else if (decision.decision === "blocked") {
      store.chargeTime(state);
      state.run!.status = "attention";
      state.run!.reason = `Unabhängige Abnahme benötigt eine korrigierte Prüfgrundlage: ${decision.reason}`;
      store.event(
        "task.review_blocked",
        target.id,
        state.run!.reason,
        target.cardId,
      );
    } else {
      target.status = "changes_requested";
      const descendants = new Set([target.id]);
      let changed = true;
      while (changed) {
        changed = false;
        for (const t of state.tasks.filter((t) => t.runId === target.runId))
          if (
            t.id !== reviewer.id &&
            !descendants.has(t.id) &&
            t.dependsOn.some((id) => descendants.has(id))
          ) {
            descendants.add(t.id);
            changed = true;
          }
      }
      for (const descendant of state.tasks)
        if (
          descendant.id !== target.id &&
          descendant.id !== reviewer.id &&
          descendant.roleId !== "review-acceptance" &&
          descendants.has(descendant.id) &&
          ["running", "submitted", "accepted"].includes(descendant.status)
        ) {
          descendant.status = "stale";
          descendant.attemptToken = null;
          descendant.leaseUntil = null;
          descendant.updatedAt = store.iso();
          descendant.error = {
            code: "DEPENDENCY_REJECTED",
            message:
              "Eine Voraussetzung wurde mit konkretem Überarbeitungsauftrag zurückgegeben.",
          };
        }
      if (store.authorSubmissionCount(target.id) < 3) {
        if (
          !target.workflow ||
          (!target.workflow.proposedRevisionIds.length && !target.workflow.plan)
        )
          store.bindReturnedAssignment(state, target);
        target.status = "queued";
        // The explicit project-content decision below may hold a missing
        // basis for independent re-review instead of asking the author to
        // change valid content. Keep that original result until it decides.
        if (
          !target.workflow ||
          (!target.workflow.proposedRevisionIds.length && !target.workflow.plan)
        )
          target.result = null;
        target.attemptToken = null;
        target.leaseUntil = null;
        store.event(
          "task.revision_queued",
          target.id,
          `Unabhängige Rückgabe an ursprünglichen Bearbeiter: ${decision.reason}`,
          target.cardId,
        );
      } else {
        store.chargeTime(state);
        state.run!.status = "attention";
        state.run!.reason = `Nach drei Autorenfassungen weiterhin Überarbeitung nötig: ${decision.reason}`;
        store.event(
          "task.revision_limit",
          target.id,
          state.run!.reason,
          target.cardId,
        );
      }
    }
    store.event(
      "task.independent_review",
      target.id,
      `${decision.decision === "accept" ? "Unabhängig angenommen" : decision.decision === "blocked" ? "Prüfgrundlage unzureichend" : "Überarbeitung verlangt"}: ${decision.reason}`,
      target.cardId,
    );
  }
}
export function dependsTransitivelyOn(
  tasks: Task[],
  task: Task,
  targetId: string,
): boolean {
  const visited = new Set<string>();
  const pending = [...task.dependsOn];
  while (pending.length) {
    const id = pending.pop()!;
    if (id === targetId) return true;
    if (visited.has(id)) continue;
    visited.add(id);
    pending.push(
      ...(tasks.find((candidate) => candidate.id === id)?.dependsOn ?? []),
    );
  }
  return false;
}
export function rejectedSubmissions(
  store: Context,
  taskId: string,
  attempt: number,
): SubmissionRejection[] {
  return (
    store.db
      .prepare(
        "SELECT value FROM submission_rejections WHERE taskId=? AND attempt=? ORDER BY submission",
      )
      .all(taskId, attempt) as { value: string }[]
  ).map((row) => JSON.parse(row.value) as SubmissionRejection);
}
export function rejectSubmission(
  store: Context,
  taskId: string,
  token: string,
  error: WorkerFailure,
  submission = 1,
): { kind: "repair"; repair: SubmissionRepair } | { kind: "blocked" } | null {
  if (
    !isRepairableSubmissionError(error) ||
    !error.submission ||
    error.observedUsage?.source !== "sdk_turn" ||
    !error.observedUsage.complete
  )
    return null;
  return store.transaction((state) => {
    const task = store.findTask(state, taskId);
    ensure(
      task.status === "running" && task.attemptToken === token,
      "STALE_ATTEMPT",
      "Überholte technische Wiedereinreichung verweigert.",
      409,
    );
    const role = state.roles.find((candidate) => candidate.id === task.roleId);
    ensure(
      task.sourceRevision === state.sourceRevision &&
        role?.revision === task.roleRevision &&
        task.inputCardHash === (store.taskCard(state, task)?.hash ?? null),
      "INPUT_CHANGED",
      "Technische Korrektur darf keine geänderte Fachgrundlage übernehmen.",
      409,
    );
    const workflow = store.workflow();
    if (task.workflow)
      ensure(
        workflow?.runId === task.runId &&
          workflow.projectId === task.workflow.projectId &&
          store.projects.getProject(workflow.projectId).setRevision ===
            task.workflow.baseSetRevision,
        "PROJECT_PARENT_DRIFT",
        "Setgrundlage hat sich vor technischer Korrektur verändert.",
        409,
      );
    if (error.code === "REVIEW_DECISION_HASH_MISMATCH")
      reviewClaimTargets(store, state, task);
    if (task.workflow && workflow)
      store.projectSubmissionClaim(state, task, workflow);
    // Without a bound session/execution this is an infrastructure failure,
    // never permission to start a fresh agent with a guessed context.
    if (
      !task.sessionId ||
      (task.execution &&
        (!error.submission!.execution ||
          error.submission!.execution.source !== "codex-session-turn-context" ||
          error.submission!.execution.model !==
            task.execution.requested.model ||
          error.submission!.execution.reasoningEffort !==
            task.execution.requested.reasoningEffort))
    )
      return null;
    const previous = rejectedSubmissions(store, task.id, task.attempt);
    ensure(
      previous.length === (task.submissionRejections ?? 0),
      "SUBMISSION_HISTORY_MISMATCH",
      "Einreichungsnachweis und Aufgabenstand widersprechen sich.",
      409,
    );
    ensure(
      submission === previous.length + 1,
      "STALE_SUBMISSION",
      "Verspätete oder doppelte technische Einreichung verweigert.",
      409,
    );
    const rejection: SubmissionRejection = {
      submission: previous.length + 1,
      at: store.iso(),
      inputHash: task.inputHash,
      sessionId: task.sessionId,
      response: error.submission!.response,
      diagnostic: { code: error.code, message: error.message },
      usage: error.observedUsage!,
      execution: error.submission!.execution,
      correctionRequested: previous.length < 2,
    };
    store.db
      .prepare(
        "INSERT INTO submission_rejections(taskId,attempt,submission,value) VALUES(?,?,?,?)",
      )
      .run(
        task.id,
        task.attempt,
        rejection.submission,
        JSON.stringify(rejection),
      );
    // Book each completed SDK turn immediately, also if the next turn aborts.
    recordFailedUsage(store, state, task, rejection.usage);
    task.submissionRejections = rejection.submission;
    store.event(
      "task.submission_rejected",
      task.id,
      `Einreichung ${rejection.submission}: ${error.code}: ${error.message}; ${rejection.correctionRequested ? `technische Korrektur ${rejection.submission}/2, unveränderter Input ${task.inputHash}` : "Korrekturen ausgeschöpft, Auftrag lokal blockiert"}`,
    );
    if (rejection.correctionRequested)
      return {
        kind: "repair",
        repair: {
          correction: rejection.submission,
          maxCorrections: 2,
          rejection,
        },
      };
    task.submissionBlock = {
      taskId: task.id,
      code: error.code,
      message:
        "Zwei technische Korrekturen ausgeschöpft; fachliches Ergebnis nicht eingereicht. " +
        error.message,
    };
    task.error = { code: error.code, message: task.submissionBlock.message };
    task.status = "failed";
    task.attemptToken = null;
    task.leaseUntil = null;
    task.updatedAt = store.iso();
    recordFailedOutcome(store, task);
    store.event("task.submission_blocked", task.id, task.error.message);
    return { kind: "blocked" };
  });
}
export function recordFailedUsage(
  store: Context,
  state: State,
  task: Task,
  observation: ObservedUsage,
): void {
  ensure(
    task.usage === null || (task.submissionRejections ?? 0) > 0,
    "USAGE_ALREADY_RECORDED",
    "Für diesen Versuch ist bereits Verbrauch gebucht.",
    409,
  );
  for (const key of ["input", "cached", "output"] as const)
    ensure(
      Number.isSafeInteger(observation.usage[key]) &&
        observation.usage[key] >= 0,
      "INVALID_USAGE",
      `Ungültiger beobachteter Verbrauch: ${key}.`,
      422,
    );
  ensure(
    observation.usage.cached <= observation.usage.input &&
      ["sdk_turn", "session_counters"].includes(observation.source) &&
      (observation.source === "sdk_turn"
        ? observation.complete === true
        : observation.complete === false),
    "INVALID_USAGE",
    "Beobachtete Verbrauchsquelle oder Vollständigkeit ist ungültig.",
    422,
  );
  const previousComplete = task.usageEvidence?.complete ?? true;
  task.usage = {
    input: (task.usage?.input ?? 0) + observation.usage.input,
    cached: (task.usage?.cached ?? 0) + observation.usage.cached,
    output: (task.usage?.output ?? 0) + observation.usage.output,
  };
  task.usageEvidence = {
    source: observation.source,
    complete: previousComplete && observation.complete,
  };
  task.updatedAt = store.iso();
  const run = store.executionRun(state, task.runId);
  run.usage.input += observation.usage.input;
  run.usage.cached += observation.usage.cached;
  run.usage.output += observation.usage.output;
  store.event(
    "task.usage_observed",
    task.id,
    `Versuch ${task.attempt}: ${JSON.stringify(observation)}`,
    task.cardId,
  );
}
export function recordFailedOutcome(
  store: Context,
  task: Task,
  submission: WorkerFailure["submission"] = null,
): void {
  const row = store.db
    .prepare("SELECT value FROM outputs WHERE taskId=? AND attempt=?")
    .get(task.id, task.attempt) as { value: string } | undefined;
  const value = JSON.stringify({
    status: "failed",
    attempt: task.attempt,
    sessionId: task.sessionId,
    startedAt: task.startedAt,
    inputHash: task.inputHash,
    error: task.error,
    usage: task.usage,
    usageEvidence: task.usageEvidence ?? null,
    usageDiagnostic: task.usageDiagnostic ?? null,
    submissionRejections: rejectedSubmissions(store, task.id, task.attempt),
    rejectedSdkSubmission:
      submission ??
      (row
        ? ((
            JSON.parse(row.value) as {
              rejectedSdkSubmission?: WorkerFailure["submission"];
            }
          ).rejectedSdkSubmission ?? null)
        : null),
  });
  if (row) {
    ensure(
      (JSON.parse(row.value) as { status?: string }).status === "failed",
      "ATTEMPT_OUTCOME_CONFLICT",
      "Ein bestätigtes Ergebnis darf nicht durch einen Fehlernachweis ersetzt werden.",
      409,
    );
    store.db
      .prepare("UPDATE outputs SET value=? WHERE taskId=? AND attempt=?")
      .run(value, task.id, task.attempt);
  } else
    store.db
      .prepare("INSERT INTO outputs(taskId,attempt,value) VALUES(?,?,?)")
      .run(task.id, task.attempt, value);
}
export function holdReview(
  store: Context,
  state: State,
  task: Task,
  reason: string,
): void {
  store.chargeTime(state);
  if (state.run!.status !== "paused") state.run!.status = "attention";
  state.run!.reason = `Abnahme ${task.id} benötigt eine korrigierte Infrastruktur oder Prüfgrundlage: ${reason}`;
  store.event("run.review_blocked", task.id, state.run!.reason, task.cardId);
}
