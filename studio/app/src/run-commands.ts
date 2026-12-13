import type { Command, LeadRetryDirective } from "./contracts.ts";
import { reconcileFirstAttemptUsage } from "./execution.ts";
import { hash } from "./sources.ts";
import { cardReviewRoles, type ProjectWorkflow } from "./workflow.ts";
import { ensure, StudioError, textValue } from "./validation.ts";

import type { State, StudioStore } from "./store.ts";
type Context = Pick<
  StudioStore,
  | "assertBudget"
  | "iso"
  | "now"
  | "event"
  | "chargeTime"
  | "enqueue"
  | "findTask"
  | "basicDesignState"
  | "acceptedProjectTask"
  | "validSubmissionCount"
  | "db"
  | "returnedPlanSource"
  | "validateUnresolvedExpertRetry"
  | "recordFailedOutcome"
  | "dependsTransitivelyOn"
  | "taskCard"
  | "projects"
  | "saveWorkflow"
  | "recordFailedUsage"
>;
export function applyRunCommand(
  store: Context,
  state: State,
  input: Command,
  p: Record<string, unknown>,
  workflow: ProjectWorkflow | null,
  key: string,
) {
  const run = state.run;
  ensure(run, "NO_RUN", "Zuerst einen Lauf anlegen.", 409);
  if (input.command === "start") {
    ensure(
      ["ready", "paused", "attention"].includes(run.status),
      "RUN_STATE",
      "Lauf kann in diesem Zustand nicht gestartet werden.",
      409,
    );
    ensure(
      state.tasks.some(
        (t) =>
          t.runId === run.id &&
          (t.status === "queued" ||
            (t.status === "submitted" && t.roleId !== "review-acceptance")),
      ),
      "NO_QUEUED_TASKS",
      "Keine offenen ausführbaren Aufgaben vorhanden.",
      409,
    );
    store.assertBudget(state);
    run.status = "running";
    run.startedAt ??= store.iso();
    run.reason = null;
    state.chargedAt = store.now();
    store.event(
      "run.started",
      null,
      "Lauf gestartet beziehungsweise fortgesetzt.",
    );
  } else if (input.command === "pause") {
    ensure(
      run.status === "running",
      "RUN_STATE",
      "Nur ein laufender Lauf kann pausiert werden.",
      409,
    );
    store.chargeTime(state);
    run.status = "paused";
    run.reason =
      p.reason === undefined
        ? "Manuell pausiert; aktive Aufträge laufen bis zum Ergebnis aus."
        : textValue(p.reason, "Pausengrund", 6000);
    store.event("run.paused", null, run.reason);
  } else if (input.command === "cancel") {
    store.chargeTime(state);
    run.status = "cancelled";
    run.reason =
      p.reason === undefined
        ? "Manuell abgebrochen."
        : textValue(p.reason, "Abbruchgrund", 6000);
    for (const task of state.tasks.filter(
      (t) => t.runId === run.id && ["queued", "running"].includes(t.status),
    )) {
      task.status = "cancelled";
      task.attemptToken = null;
      task.leaseUntil = null;
      task.updatedAt = store.iso();
    }
    store.event("run.cancelled", null, run.reason);
  } else if (input.command === "enqueue") {
    ensure(
      !workflow || workflow.runId !== run.id,
      "PROJECT_AUTONOMOUS_PLAN",
      "Setauftragsarbeit entsteht ausschließlich aus dem unabhängig angenommenen Folgeplan.",
      409,
    );
    store.enqueue(state, p);
    if (run.status === "review_ready") run.status = "ready";
  } else if (input.command === "retry") {
    const task =
      p.sessionId === undefined
        ? store.findTask(state, p.taskId)
        : state.tasks.find(
            (task) =>
              task.id === p.taskId &&
              task.basicDesign?.sessionId === p.sessionId &&
              store
                .basicDesignState()
                .sessions.some(
                  (session) =>
                    session.id === p.sessionId &&
                    session.runId === task.runId &&
                    session.status !== "superseded",
                ),
          );
    ensure(
      task,
      "UNKNOWN_TASK",
      "Unbekannter Auftrag für diese Designaufgabe.",
    );
    ensure(
      !task.supersededSetReview,
      "PROJECT_REVIEW_SUPERSEDED",
      "Dieser nachgewiesene ungeplante Doppelauftrag wird nicht erneut vergeben; der gebundene Projektreview bleibt der Prüfauftrag.",
      409,
    );
    const unresolvedExpert =
      cardReviewRoles.some((role) => role === task.roleId) &&
      task.workflow?.kind === "review" &&
      task.workflow.targetIds.length > 0 &&
      store.acceptedProjectTask(task) &&
      ["blocked", "not_evaluated"].includes(task.result?.verdict ?? "");
    const blockedReview =
      task.roleId === "review-acceptance" &&
      task.status === "submitted" &&
      task.result?.verdict === "blocked" &&
      task.reviewOf.length > 0 &&
      task.result.reviewDecisions.length === task.reviewOf.length &&
      new Set(task.result.reviewDecisions.map((decision) => decision.taskId))
        .size === task.reviewOf.length &&
      task.result.reviewDecisions.every((decision) => {
        const target = state.tasks.find(
          (entry) => entry.id === decision.taskId,
        );
        return (
          task.reviewOf.includes(decision.taskId) &&
          decision.decision === "blocked" &&
          target?.status === "submitted" &&
          target.inputHash === decision.inputHash &&
          target.acceptance?.reviewerTaskId === task.id &&
          target.acceptance.decision === "blocked"
        );
      });
    const returnedQueuedPlan =
      task.status === "queued" &&
      task.roleId === "coordinator" &&
      task.workflow?.kind === "planning" &&
      task.attempt > 0 &&
      p.leadReason !== undefined;
    ensure(
      ["failed", "stale", "changes_requested"].includes(task.status) ||
        blockedReview ||
        unresolvedExpert ||
        returnedQueuedPlan,
      "TASK_STATE",
      "Nur offene Fehler, Rückgaben, unveränderte blockierte Abnahmen oder ausdrücklich neu beauftragte offene Fachprüfungen können wiederholt werden.",
      409,
    );
    const validSubmissions = store.validSubmissionCount(task.id);
    const leadReason =
      p.leadReason === undefined
        ? undefined
        : textValue(p.leadReason, "Leitungsbegründung", 6000);
    if (returnedQueuedPlan) {
      ensure(
        !task.leadRetry,
        "LEAD_RETRY_ALREADY_PENDING",
        "Dieser wartende Plan besitzt bereits eine gebundene Leitungsentscheidung für den nächsten Versuch.",
        409,
      );
      ensure(
        task.acceptance &&
          task.reviewFeedback &&
          task.result === null &&
          task.sessionId === null &&
          task.attemptToken === null &&
          task.leaseUntil === null,
        "TASK_STATE",
        "Nur ein noch ungeclaimter unabhängig zurückgegebener Koordinatorplan erhält diesen neuen Leitungszuschnitt.",
        409,
      );
      ensure(
        !store.db
          .prepare("SELECT 1 FROM inputs WHERE taskId=? AND attempt=?")
          .get(task.id, task.attempt + 1),
        "RETURNED_PLAN_ALREADY_CLAIMED",
        "Für den nächsten Planversuch existiert bereits ein Originalclaim.",
        409,
      );
      ensure(
        store.returnedPlanSource(state, task),
        "PLAN_REWORK_SOURCE_INVALID",
        "Die neue Leitungsentscheidung benötigt die unveränderte unabhängig zurückgegebene Originalvorlage.",
        409,
      );
    }
    ensure(
      !unresolvedExpert || leadReason !== undefined,
      "EXPERT_RETRY_REASON_REQUIRED",
      "Eine gültig angenommene offene Fachprüfung benötigt eine ausdrückliche Leitungsbegründung mit der neu verfügbaren Prüfgrundlage.",
      409,
    );
    if (unresolvedExpert) store.validateUnresolvedExpertRetry(state, task);
    ensure(
      validSubmissions < 3 || leadReason !== undefined,
      "LEAD_RETRY_REASON_REQUIRED",
      "Nach drei gültigen Autorenfassungen benötigt ein weiterer Auftrag eine ausdrückliche Leitungsbegründung.",
      409,
    );
    const pendingLead =
      task.leadRetry && task.leadRetry.to.attempt > task.attempt
        ? task.leadRetry
        : null;
    ensure(
      !pendingLead ||
        (pendingLead.taskId === task.id &&
          pendingLead.to.attempt === task.attempt + 1 &&
          pendingLead.from.attempt === task.attempt &&
          pendingLead.from.inputHash === task.inputHash &&
          pendingLead.from.validSubmissions === validSubmissions),
      "LEAD_RETRY_BINDING_CHANGED",
      "Die noch nicht ausgeführte Leitungsentscheidung besitzt widersprüchliche Ursprungsbindungen.",
      409,
    );
    const priorBinding: LeadRetryDirective["from"] = pendingLead
      ? structuredClone(pendingLead.from)
      : {
          attempt: task.attempt,
          inputHash: task.inputHash,
          sourceRevision: task.sourceRevision,
          roleRevision: task.roleRevision,
          inputCardHash: task.inputCardHash,
          validSubmissions,
        };
    if (task.status === "failed" && task.attempt > 0 && task.startedAt !== null)
      store.recordFailedOutcome(task);
    ensure(
      !state.tasks.some(
        (t) =>
          t.roleId !== "review-acceptance" &&
          (unresolvedExpert
            ? store.dependsTransitivelyOn(state.tasks, t, task.id)
            : t.dependsOn.includes(task.id)) &&
          ["running", "submitted", "accepted"].includes(t.status),
      ),
      "DEPENDENT_RESULT_EXISTS",
      "Abhängige Arbeit zuerst prüfen; Wiederholung würde vorhandene Befunde entwerten.",
      409,
    );
    const newCardHash = store.taskCard(state, task)?.hash ?? null;
    if (task.workflow && workflow?.runId === task.runId) {
      const meta = task.workflow;
      workflow.pendingDecisions = workflow.pendingDecisions.filter(
        (decision) => !meta.proposedRevisionIds.includes(decision.revisionId),
      );
      if (meta.proposedRevisionIds.length)
        meta.predecessorRevisionIds = [...meta.proposedRevisionIds];
      meta.proposedRevisionIds = [];
      meta.plan = null;
      meta.planHash = null;
      meta.issueResolutions = [];
      meta.reviewedRevisionHashes = [];
      meta.reviewedSlotHashes = {};
      meta.baseSetRevision = store.projects.getProject(
        workflow.projectId,
      ).setRevision;
      if (workflow.acceptedPlan?.proof.author.taskId === task.id)
        workflow.acceptedPlan = null;
      store.saveWorkflow(workflow);
    }
    const currentRole = state.roles.find((r) => r.id === task.roleId)!;
    const newRoleRevision = currentRole.revision;
    // A designer may revise its own working ideas against a fresh input.
    // This is a new bound attempt, not acceptance of an older result.
    // Expert reviews and changes of role still require a new session.
    const continuingBasicDesign = Boolean(
      task.basicDesign &&
      ["perspective", "integration"].includes(task.basicDesign.kind),
    );
    if (
      leadReason !== undefined ||
      blockedReview ||
      task.inputCardHash !== newCardHash ||
      task.roleRevision !== newRoleRevision ||
      (task.sourceRevision !== state.sourceRevision && !continuingBasicDesign)
    ) {
      task.sessionId = null;
      if (currentRole.execution)
        task.execution = {
          requested: structuredClone(currentRole.execution),
          observed: null,
        };
    }
    task.status = "queued";
    delete task.retryAt;
    delete task.capacityFailures;
    delete task.leadRetry;
    delete task.submissionBlock;
    task.error = null;
    task.result = null;
    task.inputCardHash = newCardHash;
    task.sourceRevision = state.sourceRevision;
    task.roleRevision = state.roles.find((r) => r.id === task.roleId)!.revision;
    task.updatedAt = store.iso();
    if (leadReason !== undefined) {
      task.leadRetry = {
        kind: "explicit_lead_retry",
        commandId: key,
        taskId: task.id,
        authorizedAt: task.updatedAt,
        reason: leadReason,
        from: priorBinding,
        to: {
          attempt: task.attempt + 1,
          sourceRevision: task.sourceRevision,
          roleRevision: task.roleRevision,
          inputCardHash: task.inputCardHash,
        },
      };
      store.event(
        "task.lead_retry_authorized",
        task.id,
        `Studioleitung beauftragt Versuch ${task.attempt + 1} nach ${validSubmissions} gültigen Fassungen: ${leadReason}`,
        task.cardId,
      );
    }
    store.event(
      "task.retry",
      task.id,
      "Explizite Wiederholung eingeplant; vorherige Sitzung und Eingabebindung bleiben nachvollziehbar.",
    );
  } else if (input.command === "reconcile_usage") {
    const task = store.findTask(state, p.taskId);
    ensure(
      task.status === "failed" &&
        task.attempt === 1 &&
        task.sessionId &&
        task.startedAt,
      "USAGE_RECONCILIATION_NOT_ALLOWED",
      "Nur der erste fehlgeschlagene Aufruf mit belegter Sitzung und Startzeit kann abgeglichen werden.",
      409,
    );
    ensure(
      task.usage === null,
      "USAGE_ALREADY_RECORDED",
      "Für diesen Versuch sind bereits Mengen erfasst; keine doppelte Buchung.",
      409,
    );
    const observation = reconcileFirstAttemptUsage(
      task.sessionId,
      task.startedAt,
    );
    store.recordFailedUsage(state, task, observation);
    store.recordFailedOutcome(task);
  } else if (input.command === "review") {
    const task = store.findTask(state, p.taskId);
    ensure(
      !task.workflow,
      "PROJECT_INDEPENDENT_REVIEW_REQUIRED",
      "Setaufträge verwenden unabhängige Agentenannahme samt ausdrücklicher Inhaltsentscheidung; manuelle Prüfleistungsannahme übernimmt keine Fassungen.",
      409,
    );
    ensure(
      ["submitted", "accepted", "changes_requested"].includes(task.status),
      "TASK_STATE",
      "Nur vorgelegte Ergebnisse können angenommen oder zurückgegeben werden.",
      409,
    );
    ensure(
      p.decision === "accept" || p.decision === "changes_requested",
      "INVALID_INPUT",
      "Ungültige Reviewentscheidung.",
    );
    const comment = textValue(p.comment, "Reviewbegründung", 6000);
    task.reviewFeedback = comment;
    task.acceptance = null;
    task.status = p.decision === "accept" ? "accepted" : "changes_requested";
    task.updatedAt = store.iso();
    if (p.decision === "changes_requested") {
      const invalidated = new Set([task.id]);
      let changed = true;
      while (changed) {
        changed = false;
        for (const dependent of state.tasks.filter((t) => t.runId === run.id))
          if (
            !invalidated.has(dependent.id) &&
            dependent.dependsOn.some((id) => invalidated.has(id))
          ) {
            invalidated.add(dependent.id);
            changed = true;
          }
      }
      for (const dependent of state.tasks)
        if (
          dependent.id !== task.id &&
          dependent.roleId !== "review-acceptance" &&
          invalidated.has(dependent.id) &&
          dependent.status !== "cancelled"
        ) {
          dependent.status = "stale";
          dependent.attemptToken = null;
          dependent.leaseUntil = null;
          dependent.updatedAt = store.iso();
          dependent.error = {
            code: "DEPENDENCY_REJECTED",
            message:
              "Vorausgesetztes Review wurde zurückgegeben; Folgeergebnis neu prüfen.",
          };
        }
      if (run.status === "review_ready") {
        run.status = "attention";
        run.reason = "Review zurückgegeben; Folgeaufträge sind veraltet.";
      }
    }
    store.event(
      "task.review",
      task.id,
      `${task.status === "accepted" ? "Review angenommen" : "Überarbeitung verlangt"}: ${comment}`,
    );
  } else if (input.command === "comment") {
    ensure(
      p.cardId === null || state.cards.some((c) => c.id === p.cardId),
      "UNKNOWN_CARD",
      "Unbekannte Karte.",
    );
    store.event(
      "user.comment",
      null,
      textValue(p.text, "Kommentar", 6000),
      p.cardId as string | null,
    );
  } else throw new StudioError("UNKNOWN_COMMAND", "Unbekannter Befehl.");
}
