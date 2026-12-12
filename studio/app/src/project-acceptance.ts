import { performance } from "node:perf_hooks";
import type { Task } from "./contracts.ts";
import type { WorkerOutput } from "./adapter.ts";
import { MAX_PROPOSAL_BODY_CHARACTERS } from "./contracts.ts";
import { hash } from "./sources.ts";
import {
  artifactEnvelope,
  workPlanEnvelope,
  contentEnvelope,
  assessProjectPlan,
  issueEnvelope,
  designerRoles,
  cardReviewRoles,
  canResolveIssue,
  type ProjectWorkflow,
} from "./workflow.ts";
import {
  assertedProjectPayload,
  invalidProjectPayload,
} from "./project-submission-payload.ts";
import {
  reserveCandidate,
  assessReserveProgram,
  reserveDigest,
  reserveTemplates,
} from "./work-reserve.ts";
import { ensure, StudioError } from "./validation.ts";
import type { State, StudioStore } from "./store.ts";
type Context = Pick<
  StudioStore,
  | "projects"
  | "validateReserveSource"
  | "reserveSkeleton"
  | "projectPlanContext"
  | "projectHeads"
  | "readReserveReturn"
  | "actor"
  | "event"
  | "findTask"
  | "projectReviewDigest"
  | "projectAttention"
  | "resolveReserveFeedback"
  | "saveWorkflow"
  | "startedGlobalReview"
  | "db"
  | "bindReturnedAssignment"
  | "acceptedProjectTask"
  | "projectSnapshot"
  | "currentSlotHashes"
  | "hasCurrentCardReview"
>;
export function finishProjectAuthor(
  store: Context,
  state: State,
  task: Task,
  result: WorkerOutput["result"],
  workflow: ProjectWorkflow,
): void {
  const meta = task.workflow!;
  const project = store.projects.getProject(workflow.projectId);
  if (meta.kind === "reserve") {
    ensure(
      meta.reserveCandidate,
      "PROJECT_RESERVE_SOURCE",
      "Gebundener Vorratsvorschlag fehlt.",
      409,
    );
    store.validateReserveSource(workflow, meta.reserveCandidate);
    ensure(
      result.proposal &&
        result.proposal.body.length <= MAX_PROPOSAL_BODY_CHARACTERS,
      "PROJECT_RESERVE_INVALID",
      `Vollständiges Vorratsprogramm mit höchstens ${MAX_PROPOSAL_BODY_CHARACTERS} Zeichen erforderlich.`,
      422,
    );
    let value: unknown;
    try {
      value = JSON.parse(result.proposal.body);
    } catch {
      throw new StudioError(
        "PROJECT_RESERVE_INVALID",
        "Vorratsprogramm ist kein gültiges JSON.",
        422,
      );
    }
    const skeleton = store.reserveSkeleton(workflow)!;
    meta.reserveProgram = assertedProjectPayload("proposal.body", () =>
      assessReserveProgram(value, meta.reserveCandidate!, skeleton),
    );
    meta.reserveProgramHash = reserveDigest(meta.reserveProgram);
    return;
  }
  ensure(
    meta.baseSetRevision === project.setRevision,
    "PROJECT_PARENT_DRIFT",
    "Auftragsstand wurde seit Vergabe fachlich verändert.",
    409,
  );
  if (meta.kind === "planning") {
    const envelope = workPlanEnvelope(result);
    const assessment = assertedProjectPayload("proposal.body.plan", () =>
      assessProjectPlan(envelope, store.projectPlanContext(state, workflow)),
    );
    const slots = store
      .projectHeads(workflow)
      .flatMap((artifact) =>
        artifact.content.kind === "set_skeleton" ? artifact.content.slots : [],
      );
    for (const planned of assessment.plan.tasks) {
      const groups = planned.targetIds
        .filter((id) => id.startsWith("card:"))
        .map((id) => {
          const slot = slots.find((slot) => `card:${slot.id}` === id);
          ensure(
            slot,
            "PROJECT_PLAN_SLOT_UNBOUND",
            "Gezielter Auftrag benötigt einen gebundenen Kartenplatz.",
            409,
          );
          return `${slot.side}:${slot.cardType}`;
        });
      if (new Set(groups).size > 1)
        invalidProjectPayload(
          `${planned.key}: Kartenpaket nach Seite und technischem Kartentyp aufteilen; globale Kombinationen separat prüfen.`,
        );
    }
    // Persist the normalized plan that was actually assessed. The batch map
    // remains part of the original input/output evidence and later validation.
    meta.plan = { ...envelope, plan: assessment.plan };
    meta.planHash = assessment.planHash;
    return;
  }
  if (
    meta.reservePackageKey &&
    cardReviewRoles.some((role) => role === task.roleId)
  ) {
    store.readReserveReturn(state, task, result, workflow);
    if (result.verdict === "revise") return;
  }
  if (!["structure", "design"].includes(meta.kind)) {
    meta.issueResolutions = result.proposal ? issueEnvelope(result) : [];
    validateIssueResolutions(task, workflow, result.verdict);
    return;
  }
  const envelope = artifactEnvelope(result);
  if (meta.kind === "structure") {
    const expectedKind = meta.targetIds.includes("set-rules")
      ? "set_rules"
      : "set_skeleton";
    if (
      envelope.artifacts.length !== 1 ||
      envelope.artifacts[0]!.content.kind !== expectedKind
    )
      invalidProjectPayload(
        `proposal.body.artifacts: Setauftrag benötigt genau ein ${expectedKind}-Artefakt.`,
      );
    const skeleton = envelope.artifacts[0]!.content;
    if (skeleton.kind === "set_skeleton") {
      const active = skeleton.slots.filter(
        (slot) => slot.state === "active",
      ).length;
      if (active < workflow.slotRange.min || active > workflow.slotRange.max)
        invalidProjectPayload(
          "proposal.body.artifacts: Gerüstumfang liegt außerhalb des beauftragten Bereichs.",
        );
    }
  } else {
    const ids = envelope.artifacts
      .map((artifact) =>
        artifact.content.kind === "card"
          ? `card:${artifact.content.slotId}`
          : "set-skeleton",
      )
      .sort();
    if (JSON.stringify(ids) !== JSON.stringify([...meta.targetIds].sort()))
      invalidProjectPayload(
        "proposal.body.artifacts: Kartenfassungen müssen genau die ursprünglichen targetIds abdecken.",
      );
    const skeleton = store
      .projectHeads(workflow)
      .find((revision) => revision.content.kind === "set_skeleton")?.content;
    ensure(
      skeleton?.kind === "set_skeleton",
      "PROJECT_SUBMISSION_SOURCE_INVALID",
      "Gebundenes Setgerüst fehlt.",
      409,
    );
    for (const artifact of envelope.artifacts) {
      const content = artifact.content;
      ensure(
        content.kind === "card",
        "PROJECT_SUBMISSION_SOURCE_INVALID",
        "Gebundenes Kartenziel fehlt.",
        409,
      );
      const slot = skeleton.slots.find((slot) => slot.id === content.slotId);
      ensure(
        slot?.state === "active",
        "PROJECT_SUBMISSION_SOURCE_INVALID",
        "Gebundener aktiver Slot fehlt.",
        409,
      );
      if (content.side !== slot.side || content.cardType !== slot.cardType)
        invalidProjectPayload(
          "proposal.body.artifacts.content: Seite und technischer Kartentyp müssen dem unveränderten gebundenen Slot entsprechen.",
        );
    }
  }
  const revisions = envelope.artifacts.map((artifact) => {
    const key =
      artifact.content.kind === "card"
        ? `card:${artifact.content.slotId}`
        : artifact.content.kind === "set_rules"
          ? "set-rules"
          : "set-skeleton";
    const prior =
      meta.predecessorRevisionIds
        .map((id) => store.projects.getArtifactRevision(id))
        .find((revision) => revision.artifactId === key)?.id ??
      project.artifactHeads[key] ??
      null;
    if (artifact.predecessorRevisionId !== prior)
      invalidProjectPayload(
        "proposal.body.artifacts.predecessorRevisionId: Exakten ursprünglich gebundenen Vorgänger übernehmen.",
      );
    const head = project.artifactHeads[key];
    ensure(
      !head ||
        JSON.stringify(store.projects.getArtifactRevision(head).content) !==
          JSON.stringify(artifact.content),
      "PROJECT_NO_CONTENT_PROGRESS",
      "Unveränderte Karten-/Gerüstfassung ist keine neue fachliche Version.",
      422,
    );
    return store.projects.proposeArtifact(workflow.projectId, {
      expectedSetRevision: meta.baseSetRevision,
      predecessorRevisionId: artifact.predecessorRevisionId,
      author: store.actor(task),
      content: artifact.content,
    });
  });
  meta.proposedRevisionIds = revisions.map((revision) => revision.id);
  meta.designAttempts++;
  store.event(
    "project.artifact_proposed",
    task.id,
    `${revisions.length} gebundene Entwurfsfassung(en) vorgelegt; keine Inhaltsübernahme oder Produktfreigabe.`,
  );
}
export function finishProjectAcceptance(
  store: Context,
  state: State,
  reviewer: Task,
  output: WorkerOutput["result"],
  workflow: ProjectWorkflow,
): void {
  const targets = reviewer.reviewOf.map((id) => store.findTask(state, id));
  if (targets.some((target) => target.workflow?.kind === "reserve")) {
    finishReserveAcceptance(store, state, reviewer, output, workflow, targets);
    return;
  }
  const substantive = targets.filter(
    (target) =>
      target.workflow &&
      (target.workflow.proposedRevisionIds.length || target.workflow.plan),
  );
  const envelope = output.proposal
    ? contentEnvelope(output)
    : {
        kind: "design_revision_commits" as const,
        revisionDecisions: [],
        planDecisions: [],
      };
  const decidedTargets = substantive.filter(
    (target) =>
      output.reviewDecisions.find((decision) => decision.taskId === target.id)
        ?.decision !== "blocked" ||
      envelope.revisionDecisions.some(
        (decision) => decision.taskId === target.id,
      ) ||
      envelope.planDecisions.some((decision) => decision.taskId === target.id),
  );
  const revisionIds = decidedTargets.flatMap(
    (target) => target.workflow!.proposedRevisionIds,
  );
  const planTasks = decidedTargets.filter((target) => target.workflow!.plan);
  ensure(
    envelope.revisionDecisions.length === revisionIds.length &&
      new Set(envelope.revisionDecisions.map((decision) => decision.revisionId))
        .size === revisionIds.length &&
      envelope.revisionDecisions.every((decision) =>
        revisionIds.includes(decision.revisionId),
      ) &&
      envelope.planDecisions.length === planTasks.length &&
      new Set(envelope.planDecisions.map((decision) => decision.taskId))
        .size === planTasks.length,
    "PROJECT_CONTENT_DECISION_MISSING",
    "Reviewleistungsannahme ersetzt keine vollständige ausdrückliche Inhaltsentscheidung über jedes gebundene Artefakt und jeden Plan.",
    422,
  );
  for (const target of substantive) {
    const meta = target.workflow!;
    const performance = output.reviewDecisions.find(
      (decision) => decision.taskId === target.id,
    );
    ensure(
      performance,
      "PROJECT_REVIEW_UNBOUND",
      "Explizite Prüfleistungentscheidung fehlt.",
      422,
    );
    // Missing review evidence is a reviewer/infrastructure hold, not an
    // author revision. Its explicit blocked decision is already persisted by
    // applyAcceptance; no fabricated content decision is required.
    if (performance.decision === "blocked" && !decidedTargets.includes(target))
      continue;
    let returned = false,
      blocked = false;
    const reasons: string[] = [];
    for (const revisionId of meta.proposedRevisionIds) {
      const decision = envelope.revisionDecisions.find(
        (decision) => decision.revisionId === revisionId,
      )!;
      const revision = store.projects.getArtifactRevision(revisionId);
      ensure(
        decision.taskId === target.id &&
          decision.inputHash === target.inputHash &&
          decision.revisionHash === revision.hash &&
          revision.author.taskId === target.id &&
          revision.author.inputHash === target.inputHash,
        "PROJECT_REVIEW_HASH_MISMATCH",
        "Inhaltsentscheidung gehört nicht zur vorgelegten Autorenrevision.",
        409,
      );
      ensure(
        (decision.decision !== "commit" || performance.decision === "accept") &&
          (performance.decision !== "blocked" || decision.decision === "block"),
        "PROJECT_REVIEW_NOT_ACCEPTED",
        "Zurückgegebene Prüfleistung darf keinen Inhalt übernehmen.",
        422,
      );
      const bound = {
        kind: "design_revision_commit" as const,
        revisionId,
        revisionHash: revision.hash,
        authorInputHash: target.inputHash,
        reviewer: store.actor(reviewer),
        decision: decision.decision,
        reason: decision.reason,
      };
      // applyDesignDecisions also checks independent actor/task/role/session.
      if (decision.decision === "commit") workflow.pendingDecisions.push(bound);
      else
        store.projects.applyDesignDecisions(
          workflow.projectId,
          store.projects.getProject(workflow.projectId).setRevision,
          [bound],
        );
      returned ||= decision.decision === "return";
      blocked ||= decision.decision === "block";
      reasons.push(decision.reason);
    }
    if (meta.plan) {
      const decision = envelope.planDecisions.find(
        (decision) => decision.taskId === target.id,
      );
      ensure(
        decision &&
          decision.inputHash === target.inputHash &&
          decision.planHash === meta.planHash,
        "PROJECT_REVIEW_HASH_MISMATCH",
        "Planinhaltsentscheidung gehört nicht zum vorgelegten Planhash.",
        409,
      );
      const author = store.actor(target),
        independent = store.actor(reviewer);
      ensure(
        performance.decision !== "blocked" || decision.decision === "block",
        "PROJECT_REVIEW_NOT_ACCEPTED",
        "Fehlende Prüfgrundlage darf keine Autorenrückgabe oder Planübernahme erzeugen.",
        422,
      );
      ensure(
        author.roleId !== independent.roleId &&
          author.sessionId !== independent.sessionId &&
          author.taskId !== independent.taskId,
        "PROJECT_SELF_REVIEW",
        "Planannahme benötigt eine unabhängige Rolle und Sitzung.",
        422,
      );
      if (decision.decision === "commit") {
        ensure(
          performance.decision === "accept",
          "PROJECT_REVIEW_NOT_ACCEPTED",
          "Zurückgegebene Planleistung darf keine Folgerunde starten.",
          422,
        );
        assessProjectPlan(meta.plan, store.projectPlanContext(state, workflow));
        workflow.acceptedPlan = {
          envelope: meta.plan,
          proof: {
            kind: "work_plan_commit",
            planHash: meta.planHash!,
            author,
            reviewer: independent,
            reason: decision.reason,
          },
          ownerReviewStateHash: store.projectReviewDigest(workflow),
        };
      }
      returned ||= decision.decision === "return";
      blocked ||= decision.decision === "block";
      reasons.push(decision.reason);
    }
    if (blocked) {
      workflow.pendingDecisions = workflow.pendingDecisions.filter(
        (decision) => !meta.proposedRevisionIds.includes(decision.revisionId),
      );
      target.status = "submitted";
      store.projectAttention(
        state,
        workflow,
        `Inhaltsübernahme blockiert: ${reasons.join(" ")}`,
      );
    } else if (returned)
      returnProjectAuthor(store, state, target, workflow, reasons.join(" "));
  }
  store.resolveReserveFeedback(state, workflow);
  store.saveWorkflow(workflow);
}
export function finishReserveAcceptance(
  store: Context,
  state: State,
  reviewer: Task,
  output: WorkerOutput["result"],
  workflow: ProjectWorkflow,
  targets: Task[],
): void {
  ensure(
    targets.length === 1 && targets[0]!.workflow?.kind === "reserve",
    "PROJECT_RESERVE_INVALID",
    "Vorratsannahme benötigt genau ein gebundenes Programmziel.",
    422,
  );
  const target = targets[0]!,
    meta = target.workflow!;
  const performance = output.reviewDecisions.find(
    (decision) => decision.taskId === target.id,
  );
  ensure(
    performance,
    "PROJECT_REVIEW_UNBOUND",
    "Unabhängige Programmprüfleistung fehlt.",
    422,
  );
  if (performance.decision === "blocked" && !output.proposal) return;
  ensure(
    output.proposal &&
      meta.reserveProgram &&
      meta.reserveCandidate &&
      meta.reserveProgramHash,
    "PROJECT_RESERVE_INVALID",
    "Ausdrückliche Inhaltsentscheidung und vollständiges Vorratsprogramm fehlen.",
    422,
  );
  let value: unknown;
  try {
    value = JSON.parse(output.proposal.body);
  } catch {
    throw new StudioError(
      "PROJECT_RESERVE_INVALID",
      "Programmannahme benötigt gültiges JSON.",
      422,
    );
  }
  ensure(
    value && typeof value === "object" && !Array.isArray(value),
    "PROJECT_RESERVE_INVALID",
    "Programmentscheidung benötigt ein Objekt.",
    422,
  );
  const decision = value as Record<string, unknown>;
  ensure(
    Object.keys(decision).sort().join("|") ===
      "decision|inputHash|kind|programHash|reason|taskId" &&
      decision.kind === "design_work_reserve_decision" &&
      ["commit", "return", "block"].includes(String(decision.decision)) &&
      typeof decision.reason === "string" &&
      decision.reason.trim().length > 0 &&
      decision.reason.length <= 6000,
    "PROJECT_RESERVE_INVALID",
    "Programmentscheidung besitzt unzulässige Felder oder keinen konkreten Grund.",
    422,
  );
  ensure(
    decision.taskId === target.id &&
      decision.inputHash === target.inputHash &&
      decision.programHash === meta.reserveProgramHash,
    "PROJECT_REVIEW_HASH_MISMATCH",
    "Programmentscheidung gehört nicht zum gebundenen Originalprogramm.",
    409,
  );
  const reserve = workflow.workReserve;
  ensure(
    reserve?.authorTaskId === target.id,
    "PROJECT_RESERVE_SOURCE",
    "Programm gehört nicht zum aktuellen Vorratsauftrag.",
    409,
  );
  store.validateReserveSource(workflow, meta.reserveProgram);
  assessReserveProgram(
    meta.reserveProgram,
    meta.reserveCandidate,
    store.reserveSkeleton(workflow)!,
  );
  if (decision.decision === "commit") {
    ensure(
      performance.decision === "accept" &&
        output.verdict === "pass" &&
        target.result?.verdict === "pass",
      "PROJECT_REVIEW_NOT_ACCEPTED",
      "Vorratsfreigabe benötigt positive unabhängige Prüfleistung und positive Programmbewertung.",
      422,
    );
    const author = store.actor(target),
      independent = store.actor(reviewer);
    ensure(
      author.taskId !== independent.taskId &&
        author.roleId !== independent.roleId &&
        author.sessionId !== independent.sessionId,
      "PROJECT_SELF_REVIEW",
      "Vorratsfreigabe benötigt eine andere Rolle und belegte Sitzung.",
      422,
    );
    reserve.status = "approved";
    reserve.program = meta.reserveProgram;
    reserve.programHash = meta.reserveProgramHash;
    reserve.approval = {
      author,
      reviewer: independent,
      reason: decision.reason,
    };
    if (store.startedGlobalReview(state, workflow))
      reserve.releaseAfterRunId = workflow.runId;
    // The programme is finite. Reserve enough task records for each explicit
    // package, its expert reviews/independent acceptances and bounded returns.
    state.run!.limits.maxTasks = Math.max(
      state.run!.limits.maxTasks,
      state.tasks.filter((task) => task.runId === workflow.runId).length +
        reserve.program.packages.length *
          reserveTemplates.taskAllowancePerPackage +
        16,
    );
    store.event(
      "project.reserve_approved",
      target.id,
      `${reserve.program.packages.length} explizite Kartenpakete unabhängig angenommen; Programm ${reserve.programHash}.`,
    );
  } else if (decision.decision === "return") {
    ensure(
      performance.decision !== "blocked",
      "PROJECT_REVIEW_NOT_ACCEPTED",
      "Fehlende Prüfgrundlage ist keine fachliche Rückgabe.",
      422,
    );
    returnProjectAuthor(store, state, target, workflow, decision.reason);
  } else {
    store.projectAttention(
      state,
      workflow,
      `Vorratsprogramm blockiert: ${decision.reason}`,
    );
  }
  store.saveWorkflow(workflow);
}
export function validSubmissionCount(store: Context, taskId: string): number {
  const { count } = store.db
    .prepare(
      "SELECT COUNT(*) AS count FROM outputs WHERE taskId=? AND json_type(value,'$.result')='object'",
    )
    .get(taskId) as { count: number };
  ensure(
    Number.isSafeInteger(count) && count >= 0,
    "AUTHOR_SUBMISSION_EVIDENCE_INVALID",
    "Gespeicherte Einreichungszahl ist ungültig.",
    409,
  );
  return count;
}
export function authorSubmissionCount(store: Context, taskId: string): number {
  const count = validSubmissionCount(store, taskId);
  ensure(
    count > 0,
    "AUTHOR_SUBMISSION_EVIDENCE_MISSING",
    "Die vorgelegte Autorenleistung benötigt einen gespeicherten Ergebnisnachweis.",
    409,
  );
  return count;
}
export function returnProjectAuthor(
  store: Context,
  state: State,
  task: Task,
  workflow: ProjectWorkflow,
  reason: string,
): void {
  const meta = task.workflow!;
  workflow.pendingDecisions = workflow.pendingDecisions.filter(
    (decision) => !meta.proposedRevisionIds.includes(decision.revisionId),
  );
  meta.predecessorRevisionIds = [...meta.proposedRevisionIds];
  meta.proposedRevisionIds = [];
  meta.plan = null;
  meta.planHash = null;
  task.reviewFeedback = reason;
  if (authorSubmissionCount(store, task.id) >= 3) {
    task.status = "changes_requested";
    store.projectAttention(
      state,
      workflow,
      `Nach drei Autorenfassungen weiterhin konkrete Inhaltsrückgabe: ${reason}`,
    );
    return;
  }
  store.bindReturnedAssignment(state, task);
  task.status = "queued";
  task.result = null;
  task.attemptToken = null;
  task.leaseUntil = null;
  // Results that relied on a rejected proposal must be recomputed, while the
  // original independent decision itself remains historical evidence.
  const descendants = new Set([task.id]);
  let changed = true;
  while (changed) {
    changed = false;
    for (const dependency of state.tasks.filter(
      (candidate) =>
        candidate.runId === task.runId &&
        candidate.roleId !== "review-acceptance",
    ))
      if (
        !descendants.has(dependency.id) &&
        dependency.dependsOn.some((id) => descendants.has(id))
      ) {
        descendants.add(dependency.id);
        changed = true;
      }
  }
  for (const dependency of state.tasks.filter(
    (candidate) => candidate.id !== task.id && descendants.has(candidate.id),
  )) {
    store.bindReturnedAssignment(state, dependency);
    dependency.status = "queued";
    dependency.result = null;
    dependency.acceptance = null;
    dependency.attemptToken = null;
    dependency.leaseUntil = null;
    dependency.error = null;
  }
  store.event(
    "project.content_returned",
    task.id,
    `Automatische gezielte Überarbeitung durch ursprüngliche Autorenrolle: ${reason}`,
  );
}
export function collectProjectIssues(
  workflow: ProjectWorkflow,
  task: Task,
): void {
  if (!task.result) return;
  const targets = task.workflow?.targetIds ?? [];
  const hashes = task.workflow?.reviewedRevisionHashes ?? [];
  const actionable = task.result.findings.filter(
    (finding) => finding.severity !== "idea",
  );
  const messages = actionable.map(
    (finding) =>
      `${finding.severity}: ${finding.observation}\nBeleg: ${finding.evidence}\nÜberarbeitung: ${finding.recommendation}`,
  );
  if (task.result.verdict !== "pass" && !messages.length)
    messages.push(
      `${task.result.verdict}: ${task.result.summary}\n${task.result.nextStep}`,
    );
  for (const message of messages) {
    const id = hash(
      JSON.stringify({ role: task.roleId, targets, hashes, message }),
    );
    const existing = workflow.issues.find((issue) => issue.id === id);
    if (existing) {
      existing.open = true;
      existing.taskId = task.id;
    } else
      workflow.issues.push({
        id,
        taskId: task.id,
        roleId: task.roleId,
        targets: [...targets],
        revisionHashes: [...hashes],
        message,
        open: true,
        resolution: null,
      });
  }
}
export function validateIssueResolutions(
  task: Task,
  workflow: ProjectWorkflow,
  verdict = task.result?.verdict,
): void {
  const meta = task.workflow!;
  for (const resolution of meta.issueResolutions) {
    const issue = workflow.issues.find(
      (issue) => issue.id === resolution.issueId,
    );
    ensure(
      issue?.open,
      "PROJECT_ISSUE_UNBOUND",
      "Lösungsentscheidung gehört nicht zu einem offenen gebundenen Befund.",
      422,
    );
    ensure(
      canResolveIssue(task, issue),
      "PROJECT_ISSUE_SCOPE",
      `Befund ${issue.id} ist für diesen Auftrag nicht auflösbar: Befundrolle=${issue.roleId}, targets=${JSON.stringify(issue.targets)}; Auftrag=${task.roleId}/${meta.kind}, targetIds=${JSON.stringify(meta.targetIds)}. Globale Befunde benötigen eine ausdrückliche globale Setprüfung; lokale Befunde dieselbe Fachrolle und alle betroffenen Slots. Kontext ist keine Erledigungsbefugnis.`,
      422,
    );
    ensure(
      resolution.decision !== "resolved" || verdict === "pass",
      "PROJECT_ISSUE_NOT_PASSED",
      "Revise/blocked/not_evaluated ist kein Erledigungsnachweis.",
      422,
    );
    ensure(
      JSON.stringify(resolution.revisionHashes) ===
        JSON.stringify([...meta.reviewedRevisionHashes].sort()),
      "PROJECT_ISSUE_HASH_MISMATCH",
      "Lösungsentscheidung muss sämtliche tatsächlich geprüften aktuellen Head-/Vorschlagshashes ausdrücklich binden.",
      409,
    );
  }
}
export function applyIssueResolutions(
  store: Context,
  workflow: ProjectWorkflow,
  task: Task,
): void {
  validateIssueResolutions(task, workflow);
  const author = store.actor(task);
  ensure(
    store.acceptedProjectTask(task),
    "PROJECT_ISSUE_REVIEW_MISSING",
    "Befunderledigung benötigt eine gültig eingereichte unabhängige Fachprüfung.",
    409,
  );
  for (const resolution of task.workflow!.issueResolutions) {
    const issue = workflow.issues.find(
      (issue) => issue.id === resolution.issueId,
    )!;
    issue.open = resolution.decision !== "resolved";
    issue.resolution = {
      decision: resolution.decision,
      taskId: author.taskId,
      inputHash: author.inputHash,
      roleId: author.roleId,
      sessionId: author.sessionId,
      reviewerTaskId: task.acceptance?.reviewerTaskId ?? null,
      reviewerSessionId: task.acceptance?.reviewerSessionId ?? null,
      revisionHashes: [...resolution.revisionHashes],
      evidence: resolution.evidence,
    };
    store.event(
      "project.issue_decided",
      task.id,
      `${issue.id}: ${resolution.decision} · ${resolution.evidence}`,
    );
  }
}
export function projectReadyForFinal(
  store: Context,
  state: State,
  workflow: ProjectWorkflow,
  allowGlobalIssues = false,
): boolean {
  const snapshot = store.projectSnapshot()!;
  if (
    !snapshot.counts.slots ||
    snapshot.counts.slots !== snapshot.counts.cards ||
    snapshot.counts.slots < workflow.slotRange.min ||
    snapshot.counts.slots > workflow.slotRange.max ||
    workflow.issues.some(
      (issue) => issue.open && (!allowGlobalIssues || issue.targets.length > 0),
    )
  )
    return false;
  const accepted = state.tasks.filter(
    (task) =>
      task.workflow?.projectId === workflow.projectId &&
      store.acceptedProjectTask(task),
  );
  if (
    !designerRoles.every((role) =>
      accepted.some(
        (task) => task.roleId === role && task.workflow!.kind === "design",
      ),
    )
  )
    return false;
  const active = store.projects.planningState(
    workflow.projectId,
    store.projectReviewDigest(workflow),
  ).cardIds;
  const slots = store.currentSlotHashes(workflow);
  return snapshot.artifacts
    .filter(
      (artifact) =>
        artifact.content.kind === "card" &&
        active.includes(artifact.artifactId),
    )
    .every((artifact) =>
      cardReviewRoles.every((role) =>
        store.hasCurrentCardReview(
          accepted,
          role,
          artifact,
          slots.get(artifact.artifactId),
        ),
      ),
    );
}
export function projectProgressDigest(
  store: Context,
  state: State,
  workflow: ProjectWorkflow,
): string {
  const heads = store.projectHeads(workflow);
  const accepted = state.tasks.filter(
    (task) =>
      task.workflow?.projectId === workflow.projectId &&
      store.acceptedProjectTask(task),
  );
  const slots = store.currentSlotHashes(workflow);
  return hash(
    JSON.stringify({
      heads: heads.map((head) => [head.artifactId, head.hash]),
      issues: workflow.issues
        .map((issue) => ({
          id: issue.id,
          open: issue.open,
          resolution: issue.resolution
            ? {
                decision: issue.resolution.decision,
                revisionHashes: issue.resolution.revisionHashes,
              }
            : null,
        }))
        .sort((a, b) => a.id.localeCompare(b.id)),
      coverage: heads
        .filter(
          (head) => head.content.kind === "card" && slots.has(head.artifactId),
        )
        .map((head) => ({
          id: head.artifactId,
          hash: head.hash,
          passedRoles: cardReviewRoles.filter((role) =>
            store.hasCurrentCardReview(
              accepted,
              role,
              head,
              slots.get(head.artifactId),
            ),
          ),
        })),
      designers: designerRoles.filter((role) =>
        accepted.some(
          (task) => task.roleId === role && task.workflow!.kind === "design",
        ),
      ),
    }),
  );
}
