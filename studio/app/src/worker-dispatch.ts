import { studioAssetWorkspace } from "./asset-workspace.ts";
import { productionWait } from "./production-queue.ts";
import { assignCheckout } from "./production-pool.ts";
import {
  isProductionOrder,
  type BasicDesignSession,
  type BasicDesignState,
} from "./basic-design.ts";
import type { Run, Task } from "./contracts.ts";
import type { AgentInput } from "./adapter.ts";
import { hash } from "./sources.ts";
import { ensure } from "./validation.ts";
import {
  localWorkerFailure,
  obsoleteReview,
  AUTO_SET_REVIEW_OBJECTIVE,
} from "./worker-policy.ts";
import { startWorkerAttempt } from "./worker-input.ts";
import type { State, StudioStore } from "./store.ts";
type Context = Pick<
  StudioStore,
  | "workflow"
  | "readMeta"
  | "production"
  | "redundantProjectMetaReview"
  | "dependsTransitivelyOn"
  | "acceptedProjectTask"
  | "projectSetReviewIsCurrent"
  | "chargeTime"
  | "event"
  | "assertBudget"
  | "enqueue"
  | "workflowTask"
  | "writeMeta"
  | "now"
  | "taskDispatchPriority"
  | "globalReviewReady"
  | "taskCard"
  | "sourceRevisionIsCurrent"
  | "validSubmissionCount"
  | "bundle"
> &
  Parameters<typeof startWorkerAttempt>[0];
export function claimRun(
  store: Context,
  state: State,
  run: Run,
  environment: unknown,
  data: BasicDesignState,
  basic: BasicDesignSession | undefined,
): { task: Task; input: AgentInput } | null {
  if (run.status !== "running") return null;
  if (data.productionPaused && basic && isProductionOrder(basic)) return null;
  const workflow = store.workflow();
  if (workflow && workflow.runId === run.id && workflow.status !== "active")
    return null;
  const basicRun = basic?.runId === run.id;
  if (basicRun && basic.returnToBasic) return null;
  const sharedOwner = store.readMeta<string>("shared-production-owner");
  if (
    basicRun &&
    basic.status === "producing" &&
    basic.production?.sharedWorkspace &&
    !store.production?.workerRoot &&
    sharedOwner &&
    !state.tasks.some(
      (task) => task.runId === run.id && task.id === sharedOwner,
    )
  )
    return null;
  const requiresSetReview =
    !run.assessment && !basicRun && (!workflow || workflow.runId !== run.id);
  const tasks = state.tasks.filter(
    (t) => t.runId === run.id && !store.redundantProjectMetaReview(state, t),
  );
  // A technical submission block follows the dependency graph, never an
  // unrelated job. Re-evaluate it after an explicit retry/acceptance.
  for (const candidate of tasks.filter((t) => t.status === "queued")) {
    const blocked = tasks.find(
      (source) =>
        source.submissionBlock?.taskId === source.id &&
        store.dependsTransitivelyOn(tasks, candidate, source.id),
    );
    if (blocked) candidate.submissionBlock = { ...blocked.submissionBlock! };
    else delete candidate.submissionBlock;
  }
  const designTasks = tasks.filter(
    (t) =>
      t.workflow?.kind !== "reserve" &&
      !["studio-quality", "set-reviewer", "review-acceptance"].includes(
        t.roleId,
      ),
  );
  const coversDesign = (review: Task): boolean => {
    if (
      review.status === "queued" &&
      review.workflow?.projectId === workflow?.projectId &&
      review.workflow?.targetIds.length === 0
    )
      return true;
    const visited = new Set<string>();
    const remaining = [...review.dependsOn];
    while (remaining.length) {
      const id = remaining.pop()!;
      if (visited.has(id)) continue;
      visited.add(id);
      const dependency = tasks.find((t) => t.id === id);
      if (dependency) remaining.push(...dependency.dependsOn);
    }
    return designTasks.every((t) => visited.has(t.id));
  };
  const currentSetReview = tasks.find(
    (t) =>
      t.roleId === "set-reviewer" &&
      t.cardId === null &&
      ["queued", "running", "submitted", "accepted"].includes(t.status) &&
      coversDesign(t),
  );
  const projectReviewRequired =
    workflow?.runId === run.id &&
    ["work", "final_review"].includes(workflow.action);
  const currentProjectReview =
    projectReviewRequired &&
    tasks.some(
      (task) =>
        store.acceptedProjectTask(task) &&
        store.projectSetReviewIsCurrent(state, task, workflow!),
    );
  if (
    tasks.length &&
    tasks.every(
      (t) =>
        obsoleteReview(t) ||
        (t.roleId === "review-acceptance"
          ? ["submitted", "accepted"].includes(t.status) || obsoleteReview(t)
          : t.status === "accepted"),
    ) &&
    (!requiresSetReview || !designTasks.length || currentSetReview) &&
    (!projectReviewRequired || currentProjectReview)
  ) {
    store.chargeTime(state);
    run.status = "review_ready";
    run.reason = run.assessment
      ? "Prüfrunde vorgelegt. Befunde und offene Fragen im Bericht prüfen."
      : "Alle Aufträge und die erforderliche aktuelle Setprüfung liegen vor; fachliche Annahme und Folgeauftrag stehen aus.";
    store.event("run.checkpoint", null, run.reason);
    return null;
  }
  try {
    store.assertBudget(state, run);
  } catch (error) {
    store.chargeTime(state);
    run.status = "paused";
    run.reason = (error as Error).message;
    store.event("run.limit", null, run.reason);
    return null;
  }
  if (
    tasks.filter((t) => t.status === "running").length >= run.limits.concurrency
  )
    return null;
  if (
    designTasks.length > 0 &&
    requiresSetReview &&
    designTasks.every((t) => t.status === "accepted") &&
    !currentSetReview
  ) {
    if (tasks.length >= run.limits.maxTasks) {
      store.chargeTime(state);
      run.status = "attention";
      run.reason =
        "Die gemeinsame Setprüfung steht aus; die Auftragsgrenze lässt sie nicht zu. Folgeauftrag mit ausreichendem Umfang erforderlich.";
      store.event("run.checkpoint", null, run.reason);
      return null;
    }
    tasks.push(
      store.enqueue(state, {
        roleId: "set-reviewer",
        cardId: null,
        objective: AUTO_SET_REVIEW_OBJECTIVE,
        dependsOn: designTasks.map((t) => t.id),
        ...(workflow?.runId === run.id
          ? { workflow: store.workflowTask(workflow, "review") }
          : {}),
      }),
    );
  }
  // Art can get ahead of code. Never change a dependency of an already
  // claimed stage, an original image or a shared recovery.
  const pool =
    store.production?.workerRoot &&
    basicRun &&
    basic.status === "producing" &&
    basic.production?.sharedWorkspace
      ? basic.production
      : undefined;
  const code = tasks.find(
    (t) => t.basicDesign?.productionStage === "implementation",
  );
  const art = tasks.find(
    (t) => t.basicDesign?.productionStage === "illustration",
  );
  const layout = tasks.find((t) => t.basicDesign?.productionStage === "layout");
  if (
    pool &&
    !pool.parallel &&
    !pool.personalImage &&
    !pool.savedWork &&
    code &&
    art &&
    layout &&
    (pool.workerSlot ||
      (!pool.results.length &&
        [code, art, layout].every((t) => t.status === "queued" && !t.attempt)))
  ) {
    if (!pool.workerSlot) {
      art.dependsOn = [...code.dependsOn];
      layout.dependsOn = [code.id, art.id];
    }
    pool.parallel = true;
    if (code.status === "accepted") delete pool.workerSlot;
    store.writeMeta("basic-design", data);
  }
  const runningStages = state.tasks.filter((t) => t.status === "running");
  const free = pool?.parallel
    ? [1, 2, 3].find(
        (n) =>
          !data.sessions.some(
            (o) =>
              o.production?.workerSlot === n &&
              o.status !== "implemented" &&
              !o.production.results.some((r) => r.stage === "implementation"),
          ),
      )
    : undefined;
  const waiting = productionWait(state.tasks, data, store.now());
  const available = (t: Task) => {
    if (waiting(t, !!pool?.parallel)) return false;
    if (!pool?.parallel) return true;
    if (t === code && !pool.workerSlot && !free) return false;
    if (
      t === layout &&
      runningStages.some((a) => a.basicDesign?.productionStage === "layout")
    )
      return false;
    if (state.run?.limits.concurrency !== 3) return true;
    const illustrating = runningStages.filter(
      (a) => a.basicDesign?.productionStage === "illustration",
    ).length;
    return t === art ? !illustrating : runningStages.length - illustrating < 3;
  };
  let task = [...tasks]
    .sort(
      (a, b) => store.taskDispatchPriority(a) - store.taskDispatchPriority(b),
    )
    .find(
      (t) =>
        t.status === "queued" &&
        available(t) &&
        (!workflow || store.globalReviewReady(state, workflow, t)) &&
        t.dependsOn.every((id) =>
          tasks.some(
            (d) =>
              d.id === id &&
              (d.status === "accepted" ||
                (t.roleId === "review-acceptance" && d.status === "submitted")),
          ),
        ),
    );
  if (
    !run.assessment &&
    !basicRun &&
    (!task || (workflow?.workReserve && store.taskDispatchPriority(task) > 1))
  ) {
    const reservedForReview = new Set(
      tasks
        .filter(
          (candidate) =>
            candidate.roleId === "review-acceptance" &&
            (["queued", "running"].includes(candidate.status) ||
              localWorkerFailure(candidate) ||
              (candidate.status === "failed" &&
                candidate.submissionBlock?.taskId === candidate.id)),
        )
        .flatMap((candidate) => candidate.reviewOf),
    );
    const submitted = tasks.filter(
      (t) =>
        t.roleId !== "review-acceptance" &&
        t.status === "submitted" &&
        !reservedForReview.has(t.id),
    );
    // A project review covers one explicit card package. Different type
    // packs retain their full original evidence in separate review jobs.
    const firstWorkflow = submitted[0]?.workflow;
    const pending = submitted
      .filter(
        (candidate) =>
          !firstWorkflow ||
          (Boolean(candidate.workflow?.kind === "reserve") ===
            Boolean(firstWorkflow.kind === "reserve") &&
            candidate.workflow?.projectId === firstWorkflow.projectId &&
            JSON.stringify([...candidate.workflow.targetIds].sort()) ===
              JSON.stringify([...firstWorkflow.targetIds].sort())),
      )
      .slice(0, firstWorkflow?.kind === "reserve" ? 1 : 8);
    if (pending.length) {
      if (tasks.length >= run.limits.maxTasks) {
        store.chargeTime(state);
        run.status = "attention";
        run.reason =
          "Unabhängige Review-Abnahme benötigt weitere Auftragskapazität; keine ungeprüfte Annahme.";
        store.event("run.checkpoint", null, run.reason);
        return null;
      }
      const cardIds = new Set(pending.map((t) => t.cardId));
      task = store.enqueue(
        state,
        {
          roleId: "review-acceptance",
          cardId: cardIds.size === 1 ? pending[0]!.cardId : null,
          objective:
            "Prüfe die expliziten reviewOf-Ergebnisse unabhängig gegen ihren Auftrag, ihre gebundenen ursprünglichen Inputs in reviewEvidence und ihre Belege. Entscheide pro Ziel accept oder changes_requested mit konkreten Schwächen, Belegen und einem prüfbaren Überarbeitungsziel. Bei fehlender Prüfgrundlage entscheide blocked; das ist kein Autorenfehler. Bestätige nur die Prüfleistung, keine Produktfreigabe.",
          dependsOn: pending.map((t) => t.id),
          reviewOf: pending.map((t) => t.id),
          ...(workflow?.runId === run.id
            ? { workflow: store.workflowTask(workflow, "review") }
            : {}),
        },
        true,
      );
      tasks.push(task);
    }
  }
  if (!task) {
    if (tasks.some((t) => t.status === "queued" && !available(t))) return null;
    if (!tasks.some((t) => t.status === "running")) {
      store.chargeTime(state);
      if (
        tasks.length &&
        tasks.every(
          (t) =>
            obsoleteReview(t) ||
            (t.roleId === "review-acceptance"
              ? ["submitted", "accepted"].includes(t.status) ||
                obsoleteReview(t)
              : t.status === "accepted"),
        ) &&
        (!projectReviewRequired || currentProjectReview)
      ) {
        run.status = "review_ready";
        run.reason =
          "Alle Aufträge liegen vor; fachliche Annahme und Folgeauftrag stehen aus.";
      } else {
        const workerFailures = tasks.filter(localWorkerFailure);
        const localBlocks = tasks.filter(
          (candidate) =>
            candidate.submissionBlock?.taskId === candidate.id ||
            localWorkerFailure(candidate),
        );
        // An unavailable acceptance also holds the submitted author's
        // descendants. It is not permission to create a replacement
        // reviewer or to treat that author's result as accepted.
        const blockedIds = localBlocks.flatMap((source) => [
          source.id,
          ...(source.roleId === "review-acceptance" ? source.reviewOf : []),
        ]);
        if (
          localBlocks.length &&
          tasks.every(
            (candidate) =>
              ["submitted", "accepted"].includes(candidate.status) ||
              obsoleteReview(candidate) ||
              localBlocks.includes(candidate) ||
              (candidate.status === "queued" &&
                (candidate.submissionBlock ||
                  blockedIds.some((id) =>
                    store.dependsTransitivelyOn(tasks, candidate, id),
                  ) ||
                  (workflow?.action === "work" &&
                    candidate.roleId === "set-reviewer" &&
                    candidate.workflow?.targetIds.length === 0))),
          )
        ) {
          const reason = workerFailures.length
            ? `Lokale Workerfehler: ${workerFailures.map((candidate) => `${candidate.id} (${candidate.error!.code})`).join(", ")}. Betroffene und abhängige Aufträge warten auf ausdrückliche Klärung; unabhängige Arbeit bleibt freigegeben. Keine automatische Wiederholung, Annahme oder Folgerunde.`
            : `Lokale Einreichungssperre nach ausgeschöpfter technischer Korrektur: ${localBlocks.map((candidate) => candidate.id).join(", ")}. Abhängige Aufträge bleiben in der Queue; keine fachliche Annahme oder automatische neue Runde.`;
          if (run.reason !== reason)
            store.event(
              workerFailures.length
                ? "run.worker_blocked"
                : "run.submission_blocked",
              null,
              reason,
            );
          run.reason = reason;
          return null;
        }
        run.status = "attention";
        const reserveHolds = workflow?.workReserve?.holds;
        run.reason =
          projectReviewRequired &&
          !currentProjectReview &&
          tasks.every(
            (t) =>
              t.status === "accepted" ||
              t.roleId === "review-acceptance" ||
              obsoleteReview(t),
          )
            ? workflow?.action === "final_review"
              ? "PROJECT_FINAL_REVIEW_STALE: Die Schlussprüfung bindet nicht mehr den aktuellen vollständigen Setstand; ausdrücklich neu prüfen."
              : "PROJECT_SET_REVIEW_MISSING: Der aktuelle vollständige Setstand benötigt seine ausdrücklich gebundene unabhängig angenommene Projektgesamtprüfung."
            : reserveHolds && Object.keys(reserveHolds).length
              ? "Fehlende fachliche Prüfgrundlage im Vorrat: " +
                Object.values(reserveHolds).join(" ")
              : "Aufträge sind fehlgeschlagen, zurückgegeben oder warten auf nicht erfüllte Abhängigkeiten.";
      }
      store.event("run.checkpoint", null, run.reason);
    }
    return null;
  }
  const running = state.tasks.filter((t) => t.status === "running");
  const illustrating = (t: Task) =>
    t.basicDesign?.productionStage === "illustration";
  if (
    store.production?.workerRoot &&
    state.run?.limits.concurrency === 3 &&
    (illustrating(task)
      ? running.some(illustrating)
      : running.filter((t) => !illustrating(t)).length >= 3)
  )
    return null;
  const role = state.roles.find((r) => r.id === task.roleId)!;
  const card = store.taskCard(state, task);
  if (
    !store.sourceRevisionIsCurrent(task, state.sourceRevision) ||
    task.roleRevision !== role.revision ||
    task.inputCardHash !== (card?.hash ?? null)
  ) {
    task.status = "stale";
    task.error = {
      code: "INPUT_CHANGED",
      message: "Karten- oder Rollenfassung seit Auftragserstellung geändert.",
    };
    store.event("task.stale", task.id, task.error.message);
    return null;
  }
  const leadRetry = task.leadRetry;
  const validSubmissions = store.validSubmissionCount(task.id);
  if (
    (validSubmissions >= 3 && !leadRetry) ||
    (leadRetry &&
      (leadRetry.kind !== "explicit_lead_retry" ||
        leadRetry.taskId !== task.id ||
        !leadRetry.commandId ||
        typeof leadRetry.reason !== "string" ||
        !leadRetry.reason.trim() ||
        leadRetry.reason.length > 6000 ||
        leadRetry.from?.attempt !== task.attempt ||
        leadRetry.from?.inputHash !== task.inputHash ||
        leadRetry.from?.validSubmissions !== validSubmissions ||
        leadRetry.to?.attempt !== task.attempt + 1 ||
        leadRetry.to?.sourceRevision !== state.sourceRevision ||
        leadRetry.to?.roleRevision !== role.revision ||
        leadRetry.to?.inputCardHash !== (card?.hash ?? null)))
  ) {
    task.status = "stale";
    task.error = {
      code: "LEAD_RETRY_BINDING_CHANGED",
      message:
        "Leitungsentscheidung gehört nicht genau zu diesem Auftrag, Quellenstand und nächsten Versuch.",
    };
    store.event("task.stale", task.id, task.error.message);
    return null;
  }
  let selectedDraftLayout = false;
  if (
    task.basicDesign?.kind === "production" &&
    store.production?.sharedWorkspace
  ) {
    ensure(
      basic?.production?.sharedWorkspace &&
        basic.production.workspace === store.bundle.repository,
      "PRODUCTION_WORKTREE_REBIND_REQUIRED",
      "Dieser Auftrag benötigt die Bindung an den gemeinsamen Produktionsworktree.",
      409,
    );
    const production = basic.production;
    // The chosen package selection is workspace-bound. A layout job cannot
    // implicitly create an unbound Git worktree for its image reads. Use the
    // existing shared-source lock/owner in draft mode; other jobs remain independent.
    selectedDraftLayout =
      task === layout &&
      studioAssetWorkspace(production.sourceRepository).mode === "draft";
    if (selectedDraftLayout && sharedOwner && sharedOwner !== task.id)
      return null;
    if (production.parallel && task === code && !production.workerSlot) {
      ensure(free, "PRODUCTION_NO_SLOT", "Kein freier Code-Worker.", 409);
      const slot = free;
      assignCheckout(production, slot, data.sessions);
      store.writeMeta("basic-design", data);
      store.event(
        "production.worker_assigned",
        task.id,
        `Studio-Worker ${slot} für ${basic.title} reserviert (${production.workerCheckout}).`,
      );
    }
    if (task === code && production.workerSlot)
      task.productionWorkerSlot = production.workerSlot;
    if (!production.parallel || selectedDraftLayout) {
      if (sharedOwner && sharedOwner !== task.id) return null;
      store.writeMeta("shared-production-owner", task.id);
    }
  }
  return startWorkerAttempt(store, state, run, task, {
    tasks,
    workflow,
    basic,
    sharedOwner: selectedDraftLayout ? task.id : sharedOwner,
    role,
    card,
    leadRetry,
    environment,
  });
}
