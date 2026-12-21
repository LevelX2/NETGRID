import {
  localWorkerFailure,
  obsoleteReview,
  AUTO_SET_REVIEW_OBJECTIVE,
} from "./worker-policy.ts";
import { claimRun } from "./worker-dispatch.ts";
import { basicControl } from "./basic-design-commands.ts";
import { applyStudioCommand } from "./studio-commands.ts";
import {
  diagnoseProductionQueue,
  resetProductionObservation,
} from "./production-queue.ts";
import * as basicDesignOrders from "./basic-design-orders.ts";
import * as productionOrders from "./production-orders.ts";
import * as projectAcceptance from "./project-acceptance.ts";
import * as studioInspection from "./studio-inspection.ts";
import * as workerAcceptance from "./worker-acceptance.ts";
import { checkoutName } from "./production-pool.ts";
import { DatabaseSync } from "node:sqlite";
import { reviewMaterials } from "./review-numbers.ts";
import { CardEditions, projectSets, type Edition } from "./card-editions.ts";
import {
  startSetReview,
  workspace,
  archive,
  designOptions,
} from "./studio-workspace.ts";
import { randomUUID } from "node:crypto";
import { isDeepStrictEqual } from "node:util";
import { performance } from "node:perf_hooks";
import { mkdirSync } from "node:fs";
import { approveDesignCard } from "./basic-design-release.ts";
import { type ProductionStage } from "./production-contract.ts";
import {
  registeredCardDefinitionIds,
  registeredSetPrintings,
} from "./normal-card-implementations.ts";
import {
  originalCardImport,
  validatePersonalSourceImage,
  verifyOriginalCardSource,
} from "./source-set-production.ts";
import {
  linkDesignCards,
  publishDesignCards,
  syncDesignCardStatus,
} from "./basic-design-cards.ts";
import {
  basicDesignControlHash,
  isProductionOrder,
  basicBody,
  basicSketches,
  basicDraft,
  assertBasicApproval,
  elaboratedCards,
  type BasicDesignSession,
  type BasicDesignState,
  type BasicTarget,
  type BasicTask,
} from "./basic-design.ts";
import path from "node:path";
import type {
  Card,
  Command,
  CommandResult,
  Limits,
  Role,
  Run,
  RunDetail,
  Snapshot,
  StudioEvent,
  Task,
  SubmissionRejection,
  SubmissionRepair,
  UsageCoverage,
  StoredResultEvidence,
  ReturnedPlanSource,
} from "./contracts.ts";
import type { AgentInput, WorkerOutput } from "./adapter.ts";
import { WorkerFailure } from "./adapter.ts";
import {
  ProductionCheckFailure,
  ProductionMergeConflict,
  sharedCheckFailures,
  bindBlockedChecks,
} from "./production-checks.ts";
import { type ObservedUsage } from "./execution.ts";
import { hash, type SourceBundle } from "./sources.ts";
import { resolveReviewEvidence } from "./review-evidence.ts";
import {
  selectCardReferences,
  referenceMetadataForInput,
  type CardReferenceCorpus,
  type CardReferenceRequest,
} from "./reference-cards.ts";
import {
  SetProjectRepository,
  validateSetArtifactContent,
  type ArtifactRevision,
  type DesignActor,
  type SetCheckpoint,
} from "./set-project.ts";
import {
  workPlanEnvelope,
  contentEnvelope,
  assessProjectPlan,
  targetsFor,
  protocolFor,
  designerRoles,
  cardReviewRoles,
  canResolveIssue,
  type ProjectWorkflow,
  type ProjectAction,
  type WorkflowTask,
  type SetProjectSnapshot,
  type ProjectAgentContext,
} from "./workflow.ts";
import {
  assessWorkPlan,
  assertWorkPlanContext,
  type WorkPlanContext,
} from "./work-plan.ts";
import { assertClaimedContentPayload } from "./project-submission-payload.ts";
import {
  reserveCandidate,
  reserveDigest,
  reserveTemplates,
  reservePackageTasks,
  type WorkReserveProgram,
} from "./work-reserve.ts";
import {
  ensure,
  StudioError,
  textValue,
  validateResult,
} from "./validation.ts";
import {
  reviewRecommendations,
  loadReviewEdits,
  type ReviewDecision,
} from "./review-recommendations.ts";
export type State = {
  recommendationDecisions?: Record<string, ReviewDecision>;
  previousRuns?: Run[];
  schemaVersion: 2;
  revision: number;
  cards: Card[];
  roles: Role[];
  run: Run | null;
  tasks: Task[];
  chargedAt: number | null;
  sourceRevision: string;
};
type Owner = {
  generation: string;
  pid: number;
  heartbeatAt: string;
  expiresAt: number;
};
type RuntimeSourceEquivalence = {
  from: string;
  to: string;
  sourceHash: string;
  rolesHash: string;
  at: string;
  scope?: "basic-design";
};
const finished = new Set([
  "submitted",
  "accepted",
  "changes_requested",
  "failed",
  "cancelled",
  "stale",
]);

function wholeSetInput(targetIds: readonly string[]): boolean {
  return (
    targetIds.length === 0 ||
    targetIds.some((id) => id === "set-rules" || id === "set-skeleton")
  );
}
export { AUTO_SET_REVIEW_OBJECTIVE } from "./worker-policy.ts";
export class StudioStore {
  db: DatabaseSync;
  bundle: SourceBundle;
  now: () => number;
  generation = randomUUID();
  pid: number;
  closed = false;
  production: {
    runtimeRepository: string;
    workspaceRoot: string;
    sharedWorkspace?: true;
    workerRoot?: string;
  } | null;
  dataDirectory: string;
  readonly reviewEdits: ReturnType<typeof loadReviewEdits>;
  projects: SetProjectRepository;
  designDefaults: { body: string; hash: string; sourcePath: string } | null;
  projectTarget: {
    preferred: number;
    min: number;
    max: number;
    setBriefHash: string;
  } | null;
  semanticRoles: { id: string; instructions: string }[];
  private readonly loadedRoleRevisions: ReadonlyMap<string, string>;
  editions?: CardEditions;
  referenceCorpus: CardReferenceCorpus | null;
  referenceIndex: AgentInput["referenceCardIndex"];
  constructor(
    file: string,
    bundle: SourceBundle,
    roles: Role[],
    options: {
      now?: () => number;
      pid?: number;
      runtimeRevision?: string;
      editionRepository?: string;
      production?: {
        runtimeRepository: string;
        workspaceRoot: string;
        sharedWorkspace?: true;
        workerRoot?: string;
      };
      cardReferences?: CardReferenceCorpus;
      designDefaults?: { body: string; hash: string; sourcePath: string };
      projectTarget?: {
        preferred: number;
        min: number;
        max: number;
        setBriefHash: string;
      };
    } = {},
  ) {
    this.bundle = bundle;
    if (options.editionRepository)
      this.editions = new CardEditions(options.editionRepository);
    this.production = options.production ?? null;
    this.dataDirectory = path.dirname(path.resolve(file));
    this.reviewEdits = loadReviewEdits(this.dataDirectory);
    this.loadedRoleRevisions = new Map(
      roles.map((role) => [role.id, role.revision]),
    );
    this.now = options.now ?? Date.now;
    this.pid = options.pid ?? process.pid;
    this.designDefaults = options.designDefaults ?? null;
    this.projectTarget = options.projectTarget ?? null;
    this.semanticRoles = roles
      .map((role) => ({ id: role.id, instructions: role.instructions }))
      .sort((a, b) => a.id.localeCompare(b.id));
    this.referenceCorpus = options.cardReferences ?? null;
    this.referenceIndex = null;
    if (this.referenceCorpus) {
      const corpus = this.referenceCorpus;
      const manifest = new Map(
        bundle.manifest.map((source) => [
          source.path.replace(/\\/g, "/"),
          source.hash,
        ]),
      );
      const titles = bundle.titles.filter(
        (title) =>
          !corpus.scope.excludedSources.includes(
            title.sourcePath.replace(/\\/g, "/"),
          ),
      );
      ensure(
        path.resolve(corpus.repository) === path.resolve(bundle.repository) &&
          corpus.cards.length === corpus.index.length &&
          corpus.index.length === titles.length &&
          corpus.cards.every(
            (card) =>
              manifest.get(card.source.path) === card.source.hash &&
              titles.some(
                (title) =>
                  title.sourcePath.replace(/\\/g, "/") === card.source.path &&
                  title.title === card.title,
              ),
          ),
        "REFERENCE_CARDS_BINDING_MISMATCH",
        "Gedruckter CardSpec-Korpus gehört nicht zum exakt gebundenen SourceBundle.",
        409,
      );
      const selected = selectCardReferences(corpus, {
        targetSlots: [],
        textSources: [],
      });
      this.referenceIndex = Object.freeze({
        corpusHash: corpus.hash,
        index: selected.index,
      });
    }
    mkdirSync(path.dirname(file), { recursive: true });
    this.db = new DatabaseSync(file);
    this.db.exec(
      "CREATE TABLE IF NOT EXISTS card_editions (digest TEXT PRIMARY KEY, value TEXT NOT NULL)",
    );
    this.projects = new SetProjectRepository(this.db);
    this.db.exec(
      "PRAGMA journal_mode=WAL; PRAGMA busy_timeout=5000; CREATE TABLE IF NOT EXISTS meta (key TEXT PRIMARY KEY, value TEXT NOT NULL); CREATE TABLE IF NOT EXISTS events (id INTEGER PRIMARY KEY AUTOINCREMENT, at TEXT NOT NULL, type TEXT NOT NULL, taskId TEXT, cardId TEXT, message TEXT NOT NULL); CREATE TABLE IF NOT EXISTS inputs (taskId TEXT NOT NULL, attempt INTEGER NOT NULL, value TEXT NOT NULL, PRIMARY KEY(taskId,attempt)); CREATE TABLE IF NOT EXISTS outputs (taskId TEXT NOT NULL, attempt INTEGER NOT NULL, value TEXT NOT NULL, PRIMARY KEY(taskId,attempt)); CREATE TABLE IF NOT EXISTS commands (id TEXT PRIMARY KEY, signature TEXT NOT NULL, revision INTEGER NOT NULL);",
    );
    this.db.exec(
      "CREATE TABLE IF NOT EXISTS submission_rejections (taskId TEXT NOT NULL, attempt INTEGER NOT NULL, submission INTEGER NOT NULL, value TEXT NOT NULL, PRIMARY KEY(taskId,attempt,submission))",
    );
    try {
      this.db.exec("BEGIN IMMEDIATE");
      this.projects.initializeSchema();
      const previous = this.readMeta<Owner>("owner");
      let previousAlive = false;
      if (previous) {
        try {
          process.kill(previous.pid, 0);
          previousAlive = true;
        } catch (error) {
          if ((error as NodeJS.ErrnoException).code !== "ESRCH") throw error;
        }
      }
      ensure(
        !previous || !previousAlive || previous.expiresAt <= this.now(),
        "CONTROLLER_OWNED",
        `Ein Controller besitzt diese Datenbank noch (PID ${previous?.pid}).`,
        409,
      );
      const sourceRevision = hash(
        JSON.stringify({
          manifest: bundle.manifest,
          setBrief: bundle.setBrief.hash,
          runtime: options.runtimeRevision ?? "test-fixture",
        }),
      );
      const saved = this.readMeta<State>("state");
      ensure(
        !saved || saved.schemaVersion === 2,
        "STUDIO_SCHEMA_CHANGED",
        "Studioprototyp verwendet ein neues Datenmodell. Vorherigen Prüfstand sichern und eine frische lokale Datenbank verwenden; keine automatische Migration.",
        409,
      );
      const state = saved ?? {
        schemaVersion: 2,
        revision: 0,
        cards: [],
        roles: [],
        run: null,
        tasks: [],
        chargedAt: null,
        sourceRevision,
      };
      if (saved && previous)
        this.chargeTime(state, this.ownerHeartbeatTime(previous));
      // A runtime release does not invalidate a completed theoretical result.
      // Preserve the original task/input/output; certify only exact unchanged
      // source material, separately from each result's own role revision and
      // from the runtime lease/attempt. Another role's execution profile is
      // not a change to these sources.
      const priorSources = this.readMeta<SourceBundle>("sources");
      const priorWorkflow = this.workflow();
      const projectSourcesCurrent = priorWorkflow
        ? this.projects.getProject(priorWorkflow.projectId).binding
            .sourceRevision === this.semanticSourceRevision()
        : !this.designDefaults;
      const currentBasic = this.basicDesign();
      const basicSourcesCurrent = Boolean(
        currentBasic && currentBasic.runId === saved?.run?.id,
      );
      if (
        saved &&
        saved.sourceRevision !== sourceRevision &&
        priorSources &&
        JSON.stringify(priorSources) === JSON.stringify(bundle) &&
        (projectSourcesCurrent || basicSourcesCurrent)
      ) {
        const proof: RuntimeSourceEquivalence = {
          from: saved.sourceRevision,
          to: sourceRevision,
          sourceHash: hash(JSON.stringify(bundle)),
          rolesHash: hash(JSON.stringify(roles)),
          at: this.iso(),
          ...(!projectSourcesCurrent ? { scope: "basic-design" as const } : {}),
        };
        const proofs =
          this.readMeta<RuntimeSourceEquivalence[]>(
            "runtime-source-equivalences",
          ) ?? [];
        if (
          !proofs.some(
            (entry) =>
              entry.from === proof.from &&
              entry.to === proof.to &&
              entry.scope === proof.scope,
          )
        ) {
          proofs.push(proof);
          this.writeMeta("runtime-source-equivalences", proofs);
          this.event(
            "controller.runtime_sources_retained",
            null,
            `Runtimewechsel ${proof.from} → ${proof.to}: bytegleiche Fachquellen belegt. Jede Ergebnisrolle wird gesondert geprüft; Originale bleiben unverändert und aktive Versuche werden nicht wiederaufgenommen.`,
          );
        }
      }
      for (const task of state.tasks)
        if (task.status === "running") {
          task.status = "stale";
          task.error = {
            code: "CONTROLLER_INTERRUPTED",
            message: "Controller unterbrochen. Ergebnis wurde nicht bestätigt.",
          };
          task.attemptToken = null;
          task.leaseUntil = null;
          task.updatedAt = this.iso();
          if ((task.submissionRejections ?? 0) > 0) {
            if (task.usageEvidence) task.usageEvidence.complete = false;
            task.usageDiagnostic = {
              code: "SUBMISSION_REPAIR_INTERRUPTED",
              message:
                "Unterbrochene technische Korrektur: gebuchte Turns bleiben erhalten; Verbrauch des folgenden Turns ist nicht vollständig belegt.",
            };
          }
          if (
            task.basicDesign?.kind === "production" ||
            (task.submissionRejections ?? 0) > 0
          )
            this.recordFailedOutcome(task);
        }
      state.cards = bundle.cards.map((card) => {
        const previousCard = state.cards.find((c) => c.id === card.id);
        return {
          ...card,
          revision: previousCard
            ? previousCard.revision + (previousCard.hash !== card.hash ? 1 : 0)
            : 1,
        };
      });
      state.roles = roles;
      if (
        this.production?.sharedWorkspace &&
        priorSources?.repository === bundle.repository &&
        this.readMeta<string>("runtime-revision") === options.runtimeRevision
      ) {
        // A shared production can have changed its own source files before
        // shutdown. Approval/role bindings still hold; the stage record fences
        // the actual Git head before execution resumes.
        const activeSharedRuns = new Set(
          this.basicDesignState()
            .sessions.filter(
              (session) =>
                session.status === "producing" &&
                session.production?.sharedWorkspace &&
                session.production.workspace === bundle.repository,
            )
            .map((session) => session.runId),
        );
        for (const task of state.tasks)
          if (
            activeSharedRuns.has(task.runId) &&
            task.basicDesign?.kind === "production" &&
            (task.status === "queued" ||
              task.error?.code === "CONTROLLER_INTERRUPTED" ||
              task.error?.code === "CONTROLLER_STOPPING") &&
            this.loadedRoleIsCurrent(task) &&
            task.inputCardHash === (this.taskCard(state, task)?.hash ?? null)
          )
            task.sourceRevision = sourceRevision;
      }
      for (const task of state.tasks)
        if (
          task.runId === state.run?.id &&
          // Completed assessments remain bound to their saved edition across runtime updates.
          !(
            state.run?.assessment &&
            state.run.status === "review_ready" &&
            task.status === "accepted" &&
            task.result
          ) &&
          !(task.supersededSetReview && obsoleteReview(task)) &&
          // A completed project report keeps its original inputs and meaning.
          // Current card/rule hashes decide whether it still covers the work;
          // reloading process instructions does not erase that completed work.
          !(
            (task.workflow || task.basicDesign) &&
            task.result &&
            ["submitted", "accepted"].includes(task.status)
          ) &&
          !((task.workflow || task.basicDesign) && task.status === "queued") &&
          !(
            task.workflow &&
            task.roleId === "review-acceptance" &&
            task.status === "submitted" &&
            task.result
          ) &&
          !["cancelled", "failed"].includes(task.status) &&
          (!this.sourceRevisionIsCurrent(task, sourceRevision) ||
            roles.find((r) => r.id === task.roleId)?.revision !==
              task.roleRevision ||
            task.inputCardHash !== (this.taskCard(state, task)?.hash ?? null))
        ) {
          task.status = "stale";
          task.attemptToken = null;
          task.leaseUntil = null;
          task.updatedAt = this.iso();
          task.error = {
            code: "SOURCE_CHANGED",
            message:
              "Gebundene Entwurfsquellen oder Rollen wurden geändert. Vorliegende Ergebnisse sind keine aktuellen Nachweise.",
          };
        }
      state.sourceRevision = sourceRevision;
      const projectWorkflow = this.workflow();
      if (
        projectWorkflow &&
        !["cancelled", "design_ready"].includes(projectWorkflow.status)
      ) {
        projectWorkflow.status = "paused";
        projectWorkflow.reason =
          "Controller neu geladen; ausdrücklich mit aktuellen Arbeitsvorgaben fortsetzen. Karten, Regeln und Fachberichte bleiben erhalten.";
        if (
          state.run?.id === projectWorkflow.runId &&
          state.run.status === "running"
        )
          state.run.status = "paused";
        this.saveWorkflow(projectWorkflow);
      }
      const basicData = this.basicDesignState();
      bindBlockedChecks(this.dataDirectory, basicData, state.tasks);
      for (const basicSession of basicData.sessions.filter((session) =>
        ["designing", "elaborating", "producing"].includes(session.status),
      )) {
        const run = this.executionRun(state, basicSession.runId);
        if (
          basicSession.status === "producing" &&
          run.status === "running" &&
          this.recoverProduction(state, basicData, basicSession)
        )
          continue;
        run.status = "paused";
        const wasProducing = basicSession.status === "producing";
        basicSession.status = "paused";
        basicSession.reason = wasProducing
          ? "Produktionsbindung hat sich geändert. Auftrag prüfen und ausdrücklich fortsetzen."
          : "Controller neu geladen; Basisdesign ausdrücklich fortsetzen. Bisherige Entwürfe und Freigaben bleiben gebunden.";
        run.reason = basicSession.reason;
        if (basicData.cards) syncDesignCardStatus(basicData, basicSession);
        this.writeMeta("basic-design", basicData);
      }
      if (
        state.run?.status === "running" &&
        !basicData.sessions.some(
          (session) =>
            session.runId === state.run?.id && session.status === "producing",
        )
      ) {
        state.run.status = "paused";
        state.run.reason =
          "Nach Unterbrechung pausiert; gespeicherten Stand prüfen und fortsetzen.";
      }
      if (
        state.run?.status === "review_ready" &&
        state.tasks.some(
          (t) => t.runId === state.run!.id && t.status === "stale",
        )
      ) {
        state.run.status = "attention";
        state.run.reason =
          "Quellen geändert; veraltete Aufträge ausdrücklich neu prüfen.";
      }
      state.chargedAt = null;
      state.revision++;
      this.writeMeta("state", state);
      this.writeMeta("sources", bundle);
      this.writeMeta("runtime-revision", options.runtimeRevision ?? null);
      resetProductionObservation(this);
      this.writeMeta("owner", this.owner());
      this.event(
        "controller.started",
        null,
        "Studio geladen; Eingaben und Rollenrevisionen gebunden.",
      );
      this.db.exec("COMMIT");
    } catch (error) {
      if (this.db.isTransaction) this.db.exec("ROLLBACK");
      this.db.close();
      throw error;
    }
  }
  iso(): string {
    return new Date(this.now()).toISOString();
  }
  owner(): Owner {
    return {
      generation: this.generation,
      pid: this.pid,
      heartbeatAt: this.iso(),
      expiresAt: this.now() + 15000,
    };
  }
  readMeta<T>(key: string): T | null {
    const row = this.db
      .prepare("SELECT value FROM meta WHERE key=?")
      .get(key) as { value: string } | undefined;
    return row ? (JSON.parse(row.value) as T) : null;
  }
  writeMeta(key: string, value: unknown): void {
    this.writeEncodedMeta(key, JSON.stringify(value));
  }
  // Monotonic invalidation within this controller. Heartbeats only update owner.
  dispatchRevision = 0;
  private writeEncodedMeta(key: string, value: string, wake = true): void {
    if (wake && key !== "owner") this.dispatchRevision++;
    this.db
      .prepare(
        "INSERT INTO meta(key,value) VALUES(?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value",
      )
      .run(key, value);
  }
  workflow(): ProjectWorkflow | null {
    const workflow = this.readMeta<ProjectWorkflow>("set-project-workflow");
    ensure(
      !workflow || workflow.schemaVersion === 1,
      "PROJECT_WORKFLOW_SCHEMA",
      "Unbekannte Projektworkflowfassung; keine automatische Migration.",
      409,
    );
    return workflow;
  }
  saveWorkflow(workflow: ProjectWorkflow): void {
    this.writeMeta("set-project-workflow", workflow);
  }
  basicDesignState(): BasicDesignState {
    return (
      this.readMeta<BasicDesignState>("basic-design") ?? {
        currentId: null,
        sessions: [],
        cards: [],
      }
    );
  }
  basicDesign(): BasicDesignSession | null {
    const data = this.basicDesignState();
    return (
      data.sessions.find((session) => session.id === data.currentId) ?? null
    );
  }
  basicDesignForRun(runId: string | undefined): BasicDesignSession | null {
    if (!runId) return null;
    return (
      this.basicDesignState().sessions.find(
        (session) => session.runId === runId,
      ) ?? null
    );
  }
  executionRuns(state: State): Run[] {
    return [...(state.run ? [state.run] : []), ...(state.previousRuns ?? [])];
  }
  executionRun(state: State, runId: string): Run {
    const run = this.executionRuns(state).find((run) => run.id === runId);
    ensure(run, "EXECUTION_RUN_MISSING", `Arbeitsblock ${runId} fehlt.`, 409);
    return run;
  }
  focusExecutionRun(state: State, runId: string): void {
    this.chargeTime(state);
    const run = this.executionRun(state, runId);
    state.previousRuns = this.executionRuns(state).filter(
      (other) => other.id !== runId,
    );
    state.run = run;
  }
  catalog(mode: unknown): Edition {
    ensure(
      this.editions,
      "CARD_CATALOG_UNAVAILABLE",
      "Kein Kartenregister eingerichtet.",
      409,
    );
    if (mode === "main") return this.editions.current();
    if (mode === "development")
      return this.editions.current(
        this.basicDesignState(),
        this.workflow()?.projectId,
      );
    ensure(
      typeof mode === "string" && /^[a-f0-9]{64}$/.test(mode),
      "INVALID_INPUT",
      "Kartenstand fehlt.",
      422,
    );
    const row = this.db
      .prepare("SELECT value FROM card_editions WHERE digest=?")
      .get(mode) as { value: string } | undefined;
    ensure(row, "CARD_EDITION_UNKNOWN", "Dieser Auftragsstand fehlt.", 404);
    return JSON.parse(row.value) as Edition;
  }
  bindReview(edition: Edition, setId: string) {
    ensure(
      this.editions,
      "CARD_CATALOG_UNAVAILABLE",
      "Kein Kartenregister eingerichtet.",
      409,
    );
    // Materialize the exact Git inputs before queuing any work, atomically
    // with the command. History and retries do not need a live checkout.
    const key = "set-review:" + edition.digest + ":" + setId;
    if (!this.db.prepare("SELECT 1 FROM meta WHERE key=?").get(key))
      this.writeMeta(key, reviewMaterials(edition, setId, this.editions));
  }
  reviewInput(assessment: NonNullable<Run["assessment"]>) {
    const data = this.readMeta<ReturnType<typeof reviewMaterials>>(
      "set-review:" + assessment.edition + ":" + assessment.setId,
    );
    ensure(
      data &&
        data.reviewStats.edition === assessment.edition &&
        data.reviewStats.setId === assessment.setId &&
        data.setOverview.length === assessment.count,
      "CARD_EDITION_CHANGED",
      "Unvollständiger Prüfstand.",
      409,
    );
    return data;
  }
  saveEdition(edition: Edition) {
    this.db
      .prepare("INSERT OR IGNORE INTO card_editions(digest,value) VALUES(?,?)")
      .run(edition.digest, JSON.stringify(edition));
  }
  basicTargets(setId?: string): {
    set: BasicDesignSession["set"];
    targets: BasicTarget[];
    edition?: string;
    editionSet?: string;
  } {
    if (this.editions) {
      const workflowId = this.workflow()?.projectId,
        id = setId ?? workflowId,
        data = this.basicDesignState();
      const mapped = id && projectSets(data, workflowId).get(id);
      if (mapped) {
        const pool = this.editions.current(data, workflowId);
        const set = pool.sets.find((s) => s.id === mapped);
        if (set && id) {
          const known = data.sessions.find((o) => o.set.id === id);
          const project = known?.set ?? {
            kind: "existing" as const,
            id,
            title: set.title,
            brief: this.bundle.setBrief.body,
          };
          const targets = pool.cards
            .filter((c) => c.setId === mapped)
            .map((c) => ({
              id: c.id,
              title: c.title,
              ...(c.definitionId ? { definitionId: c.definitionId } : {}),
              side: c.side,
              cardType: c.cardType,
              seed: JSON.stringify(c),
              sourceHash: c.digest,
            }));
          this.saveEdition(pool);
          return {
            set: project,
            targets,
            edition: pool.digest,
            editionSet: mapped,
          };
        }
      }
    }
    return basicDesignOrders.basicTargets(this, setId);
  }
  invalidateBasicApprovals(
    data: BasicDesignState,
    session: BasicDesignSession,
  ): void {
    return basicDesignOrders.invalidateBasicApprovals(data, session);
  }
  /** Work requests retain their links; only the newest request executes a card. */
  reconcileBasicScopes(state: State, data: BasicDesignState): void {
    return basicDesignOrders.reconcileBasicScopes(state, data);
  }
  selectBasicOrder(
    state: State,
    data: BasicDesignState,
    order: BasicDesignSession,
    activate = true,
  ): void {
    return basicDesignOrders.selectBasicOrder(state, data, order, activate);
  }
  assertBasicTargetsIdle(
    state: State,
    data: BasicDesignState,
    setId: string,
    targetIds: string[],
  ): void {
    return basicDesignOrders.assertBasicTargetsIdle(
      state,
      data,
      setId,
      targetIds,
    );
  }
  requestBasicIteration(
    state: State,
    session: BasicDesignSession,
    directives: string,
    data: BasicDesignState,
  ): void {
    return basicDesignOrders.requestBasicIteration(
      this,
      state,
      session,
      directives,
      data,
    );
  }
  basicRun(
    state: State,
    session: BasicDesignSession,
    phase: "designing" | "elaborating",
    queued = false,
  ): void {
    return basicDesignOrders.basicRun(this, state, session, phase, queued);
  }
  basicTask(
    state: State,
    session: BasicDesignSession,
    kind: BasicTask["kind"],
    roleId: string,
    targetIds: string[],
    dependsOn: string[] = [],
    productionStage?: ProductionStage,
  ): Task {
    return basicDesignOrders.basicTask(
      this,
      state,
      session,
      kind,
      roleId,
      targetIds,
      dependsOn,
      productionStage,
    );
  }
  basicIteration(
    state: State,
    session: BasicDesignSession,
    directives: string,
    data: BasicDesignState,
  ): void {
    return basicDesignOrders.basicIteration(
      this,
      state,
      session,
      directives,
      data,
    );
  }
  enqueueBasicElaboration(state: State, order: BasicDesignSession): void {
    return basicDesignOrders.enqueueBasicElaboration(this, state, order);
  }
  assertProductionCurrent(taskId: string, token: string): void {
    return productionOrders.assertProductionCurrent(this, taskId, token);
  }
  bindProductionDefinition(session: BasicDesignSession): void {
    return productionOrders.bindProductionDefinition(this, session);
  }
  productionCleanupProblem(sessionId: string, message: string): void {
    return productionOrders.productionCleanupProblem(this, sessionId, message);
  }
  beginBasicProduction(state: State, session: BasicDesignSession): void {
    return productionOrders.beginBasicProduction(this, state, session);
  }
  private recoverProduction(
    state: State,
    data: BasicDesignState,
    session: BasicDesignSession,
  ): boolean {
    const pending = state.tasks.filter(
      (task) => task.runId === session.runId && task.status !== "accepted",
    );
    const interrupted = pending.filter(
      (task) =>
        (task.status === "stale" &&
          task.error?.code === "CONTROLLER_INTERRUPTED") ||
        (task.status === "failed" &&
          task.error?.code === "CONTROLLER_STOPPING"),
    );
    if (
      pending.some(
        (task) => task.status === "failed" && !interrupted.includes(task),
      )
    ) {
      this.advanceBasicSession(state, data, session);
      return true;
    }
    if (
      session.production?.sourceRepository !== this.bundle.repository ||
      pending.some(
        (task) =>
          task.basicDesign?.kind !== "production" ||
          (task.status !== "queued" && !interrupted.includes(task)) ||
          task.sourceRevision !== state.sourceRevision ||
          !this.loadedRoleIsCurrent(task) ||
          task.inputCardHash !== (this.taskCard(state, task)?.hash ?? null),
      )
    )
      return false;
    for (const task of interrupted) {
      task.status = "queued";
      task.error = null;
      task.updatedAt = this.iso();
      // A one-attempt directive from the interrupted claim stays in its input.
      delete task.leadRetry;
      this.event(
        "task.production_resumed",
        task.id,
        "Unterbrochene Kartenproduktion für den nächsten Versuch eingereiht.",
        task.cardId,
      );
    }
    return true;
  }
  adoptSharedProductionOrders(orderIds: string[]): string[] {
    return productionOrders.adoptSharedProductionOrders(this, orderIds);
  }
  private productionControlHash(data: BasicDesignState) {
    return productionOrders.productionControlHash(data);
  }
  private controlProduction(
    state: State,
    data: BasicDesignState,
    pause: boolean,
  ) {
    return productionOrders.controlProduction(this, state, data, pause);
  }
  assertBasicResumable(state: State, session: BasicDesignSession): void {
    return productionOrders.assertBasicResumable(state, session);
  }
  resumeBasicOrder(
    state: State,
    data: BasicDesignState,
    session: BasicDesignSession,
  ): void {
    return productionOrders.resumeBasicOrder(this, state, data, session);
  }
  importOriginalCards(
    data: BasicDesignState,
    payload: Record<string, unknown>,
  ): void {
    ensure(
      this.production && this.designDefaults,
      "PRODUCTION_UNAVAILABLE",
      "Originalkartenimport benötigt den aktiven Produktionscontroller.",
      409,
    );
    const repository = this.bundle.repository;
    const { title, brief, production, targets, sketches } = originalCardImport(
      payload,
      repository,
    );
    const registeredDefinitions = new Set(
      registeredCardDefinitionIds(repository),
    );
    const registeredPrintings = registeredSetPrintings(
      repository,
      production.setId,
    );
    const sourceOrders = data.sessions.filter(
      (order) => !order.sourceOrderId && order.set.production,
    );
    for (const card of production.cards) {
      ensure(
        !registeredDefinitions.has(card.definitionId) &&
          !data.sessions.some(
            (order) =>
              order.production?.sourceRepository === repository &&
              order.production.definitionId === card.definitionId,
          ) &&
          !sourceOrders.some(
            (order) =>
              (!order.set.originalImport ||
                order.set.originalImport.repository === repository) &&
              order.set.production!.cards.some(
                (existing) => existing.definitionId === card.definitionId,
              ),
          ),
        "PRODUCTION_DEFINITION_CONFLICT",
        `${card.title}: Definition-ID ${card.definitionId} ist bereits vergeben.`,
        409,
      );
      const samePrinting = (existing: typeof card.printing) =>
        existing.printingId === card.printing.printingId ||
        existing.collectorNumber === card.printing.collectorNumber;
      ensure(
        !registeredPrintings.some(samePrinting) &&
          !sourceOrders.some(
            (order) =>
              order.set.production!.setId === production.setId &&
              (!order.set.originalImport ||
                order.set.originalImport.repository === repository) &&
              order.set.production!.cards.some((existing) =>
                samePrinting(existing.printing),
              ),
          ) &&
          !data.sessions.some(
            (order) =>
              order.production?.sourceRepository === repository &&
              order.production.setId === production.setId &&
              order.production.printing &&
              samePrinting(order.production.printing),
          ),
        "PRODUCTION_PRINTING_CONFLICT",
        `${card.title}: Druckkennung oder Sammlernummer ist bereits vergeben.`,
        409,
      );
    }
    const setId = `basic-set-${randomUUID()}`;
    const order: BasicDesignSession = {
      id: randomUUID(),
      title,
      runId: "",
      set: {
        kind: "new",
        id: setId,
        title,
        brief,
        production,
        originalImport: { repository },
      },
      scope: {
        selector: { kind: "seeds" },
        targetIds: targets.map((target) => target.id),
        targets,
      },
      status: "awaiting_approval",
      directives:
        "Originaltitel, Werte, Rarität und Regelwirkung sind verbindlich. Formuliere bedeutungsgleiche DE-/EN-Regeltexte und verwende das gebundene persönliche Originalbild.",
      iteration: 0,
      latestDraft: basicDraft(0, "Originalfassungen zur Freigabe", sketches),
      iterations: [],
      approval: null,
      approvalHistory: [],
      reason:
        "Kartendrucke und Dateihashes geprüft. Vergleiche die angezeigten Regeln und Werte mit dem Original und gib die gewünschte Fassung zur Umsetzung frei.",
      elaborations: [],
      specialistReports: [],
      returnToBasic: null,
    };
    this.projects.createProject(setId, {
      title: { de: title, en: title },
      goal: brief,
      binding: {
        setBriefHash: hash(brief),
        defaultsHash: this.designDefaults.hash,
        sourceRevision: this.semanticSourceRevision(),
      },
      allowedKinds: ["theory", "documentation", "implementation"],
      phase: "cards",
    });
    data.sessions.push(order);
    data.currentId = order.id;
    linkDesignCards(data, order);
    publishDesignCards(
      data,
      order,
      sketches,
      this.iso(),
      "Geprüfte Originalfassung",
    );
    this.event(
      "original_cards.ready_for_approval",
      null,
      `${title}: ${targets.length} Originalfassungen liegen zur Freigabe vor.`,
    );
  }
  basicControl(
    state: State,
    command: string,
    p: Record<string, unknown>,
  ): void {
    basicControl(this, state, command, p);
  }
  releaseBasicCard(
    state: State,
    data: BasicDesignState,
    payload: Record<string, unknown>,
  ): BasicDesignSession {
    const order = approveDesignCard(data, payload, this.iso());
    if (order.set.originalImport) {
      const repository = this.bundle.repository;
      ensure(
        order.set.originalImport.repository === repository,
        "ORIGINAL_IMPORT_REPOSITORY_CHANGED",
        "Originalkarten im gebundenen Quellcheckout freigeben.",
        409,
      );
      const source = order.latestDraft!.cards[0]!.originalSource!;
      const binding = order.set.production!.cards.find(
        (card) => card.targetId === order.scope.targetIds[0],
      )!;
      verifyOriginalCardSource(repository, source);
      validatePersonalSourceImage(repository, binding.personalImage);
      ensure(
        !registeredCardDefinitionIds(repository).includes(binding.definitionId),
        "PRODUCTION_DEFINITION_CONFLICT",
        `Definition-ID ${binding.definitionId} ist inzwischen vergeben.`,
        409,
      );
      ensure(
        !registeredSetPrintings(repository, order.set.production!.setId).some(
          (printing) =>
            printing.printingId === binding.printing.printingId ||
            printing.collectorNumber === binding.printing.collectorNumber,
        ),
        "PRODUCTION_PRINTING_CONFLICT",
        `${binding.title}: Druckkennung oder Sammlernummer ist inzwischen vergeben.`,
        409,
      );
    }
    this.reconcileBasicScopes(state, data);
    const queued =
      !!data.productionPaused ||
      state.run?.status === "running" ||
      state.tasks.some((task) => task.status === "running");
    this.basicRun(state, order, "elaborating", queued);
    if (!queued) {
      data.currentId = order.id;
      order.needsElaboration = false;
      this.enqueueBasicElaboration(state, order);
    }
    syncDesignCardStatus(data, order);
    this.event(
      "basic_design.card_approved",
      null,
      `${order.title}: Fassung und Hinweis gemeinsam freigegeben (${order.approval!.decisionHash}).${order.approval!.note ? ` Hinweis: ${order.approval!.note}` : ""}${queued ? " Ausarbeitung eingereiht." : " Ausarbeitung gestartet."}`,
    );
    return order;
  }
  finishBasicDesign(
    state: State,
    task: Task,
    result: WorkerOutput["result"],
    productionEvidence?: WorkerOutput["productionEvidence"],
  ): void {
    const binding = task.basicDesign!;
    const data = this.basicDesignState();
    const session = data.sessions.find(
      (entry) => entry.id === binding.sessionId,
    );
    ensure(
      session &&
        session.id === binding.sessionId &&
        session.runId === task.runId &&
        session.iteration === binding.iteration &&
        task.sessionId,
      "BASIC_DESIGN_TASK_STALE",
      "Ergebnis gehört nicht zur aktuellen gebundenen Basisdesigniteration.",
      409,
    );
    const original = this.db
      .prepare("SELECT value FROM inputs WHERE taskId=? AND attempt=?")
      .get(task.id, task.attempt) as { value: string } | undefined;
    const input = original ? (JSON.parse(original.value) as AgentInput) : null;
    ensure(
      input?.basicDesign?.sessionId === session.id &&
        input.basicDesign.iteration === session.iteration &&
        input.task.inputHash === task.inputHash &&
        input.basicDesign.stage === binding.kind,
      "BASIC_DESIGN_TASK_STALE",
      "Ursprünglicher Basisdesigninput oder seine Bindung fehlt.",
      409,
    );
    const body = basicBody(result);
    const iteration = session.iterations.at(-1)!;
    const targets = session.scope.targets.filter((target) =>
      binding.targetIds.includes(target.id),
    );
    if (binding.kind === "perspective" || binding.kind === "integration") {
      ensure(
        body.kind === `basic_design_${binding.kind}`,
        "BASIC_DESIGN_OUTPUT_INVALID",
        "Falsche Art des Basisdesignvorschlags.",
        422,
      );
      const cards = basicSketches(
        body.cards,
        targets,
        input.referenceCardFacts ?? [],
      );
      if (binding.kind === "perspective")
        iteration.perspectives.push({
          roleId: task.roleId,
          taskId: task.id,
          summary: textValue(body.summary, "Perspektivenbericht", 8000),
          cards,
        });
      else {
        const sessions = iteration.perspectives.map(
          (entry) =>
            state.tasks.find((task) => task.id === entry.taskId)?.sessionId,
        );
        ensure(
          iteration.perspectives.length === 3 &&
            new Set(iteration.perspectives.map((entry) => entry.roleId))
              .size === 3 &&
            sessions.every(Boolean) &&
            new Set([...sessions, task.sessionId]).size === 4,
          "BASIC_DESIGN_PERSPECTIVES_MISSING",
          "Integration benötigt drei unabhängige Perspektiven und eine eigene Sitzung.",
          409,
        );
        ensure(
          body.next === "iterate" || body.next === "ready_for_human",
          "BASIC_DESIGN_OUTPUT_INVALID",
          "Integration muss nächste Iteration oder menschliche Prüfung benennen.",
          422,
        );
        const draft = basicDraft(session.iteration, body.summary, cards);
        if (body.next === "iterate") {
          const directives = textValue(
            body.directives,
            "Konkrete nächste Designfrage",
            12000,
          );
          ensure(
            !session.latestDraft ||
              JSON.stringify(session.latestDraft.cards) !==
                JSON.stringify(cards),
            "BASIC_DESIGN_NO_PROGRESS",
            "Eine weitere automatische Iteration benötigt einen konkret veränderten Entwurf.",
            409,
          );
          session.directives = directives;
        }
        iteration.draft = draft;
        iteration.decision = body.next;
        session.latestDraft = draft;
        publishDesignCards(
          data,
          session,
          cards,
          this.iso(),
          `Zusammengeführter Entwurf aus Runde ${session.iteration}`,
        );
      }
    } else {
      assertBasicApproval(session, binding.draftHash, binding.approvalHash);
      ensure(
        !session.approval?.decisionHash ||
          body.approvalHash === binding.approvalHash,
        "BASIC_DESIGN_STALE_APPROVAL",
        "Ausarbeitung muss die Freigabe einschließlich des menschlichen Hinweises binden.",
        409,
      );
      ensure(
        body.approvedDraftHash === binding.draftHash &&
          ["complete", "requires_basic_design"].includes(String(body.outcome)),
        "BASIC_DESIGN_APPROVAL_REQUIRED",
        "Ausarbeitung und Fachbericht müssen die menschlich freigegebene Entwurfsfassung binden.",
        409,
      );
      const reason = textValue(body.reason, "Ausarbeitungsbegründung", 12000);
      if (body.outcome === "requires_basic_design") {
        ensure(
          !session.set.originalImport,
          "ORIGINAL_CARD_RULE_CONFLICT",
          reason,
          422,
        );
        session.returnToBasic = [session.returnToBasic, reason]
          .filter(Boolean)
          .join("\n");
      } else if (binding.kind === "elaboration") {
        ensure(
          body.kind === "basic_design_elaboration",
          "BASIC_DESIGN_OUTPUT_INVALID",
          "Ausarbeitungsvorschlag fehlt.",
          422,
        );
        session.elaborations.push({
          taskId: task.id,
          draftHash: binding.draftHash!,
          cards: elaboratedCards(
            body,
            targets,
            session.latestDraft!,
            session.approval?.note,
          ),
        });
        if (this.production && session.purpose === "card_elaboration") {
          const project = this.projects.getProject(session.set.id);
          const content = session.elaborations.at(-1)!.cards[0]!;
          const original = session.set.originalImport
            ? session.latestDraft!.cards[0]!.originalSource
            : undefined;
          if (original) {
            const originalTitle = session.latestDraft!.cards[0]!.workingTitle;
            ensure(
              content.kind === "card" &&
                content.texts.de.title === originalTitle &&
                content.texts.en.title === originalTitle &&
                isDeepStrictEqual(
                  content.characteristics,
                  original.characteristics,
                ),
              "ORIGINAL_CARD_CONTENT_CHANGED",
              `${originalTitle}: Titel und Werte müssen der freigegebenen Originalfassung entsprechen.`,
              422,
            );
          }
          const author = {
            taskId: task.id,
            inputHash: task.inputHash,
            roleId: task.roleId,
            sessionId: task.sessionId,
          };
          const newTargets = input.basicDesign.newSlotTargets ?? [];
          ensure(
            (body.newSlots === undefined && newTargets.length === 0) ||
              (Array.isArray(body.newSlots) &&
                body.newSlots.length === newTargets.length),
            "BASIC_DESIGN_OUTPUT_INVALID",
            "Für jeden gebundenen neuen Kartenplatz werden vollständige Slotangaben benötigt; andere Plätze bleiben unverändert.",
            422,
          );
          let skeletonRevision: ArtifactRevision | undefined;
          if (newTargets.length) {
            const additions = validateSetArtifactContent({
              kind: "set_skeleton",
              slots: body.newSlots,
            });
            ensure(
              additions.kind === "set_skeleton",
              "BASIC_DESIGN_OUTPUT_INVALID",
              "Neue Kartenplätze fehlen.",
            );
            ensure(
              additions.slots.every(
                (slot) =>
                  newTargets.includes(`card:${slot.id}`) &&
                  slot.state === "active" &&
                  session.latestDraft!.cards.some(
                    (sketch) =>
                      sketch.targetId === `card:${slot.id}` &&
                      sketch.side === slot.side &&
                      sketch.cardType === slot.cardType &&
                      (!original || slot.rarity === original.rarity),
                  ),
              ),
              "BASIC_DESIGN_OUTPUT_INVALID",
              "Neue Kartenplätze müssen exakt die freigegebenen IDs, Seiten und Kartentypen verwenden.",
              422,
            );
            const skeletonId = project.artifactHeads["set-skeleton"];
            const skeleton = skeletonId
              ? this.projects.getArtifactRevision(skeletonId).content
              : { kind: "set_skeleton" as const, slots: [] };
            ensure(
              skeleton.kind === "set_skeleton",
              "BASIC_DESIGN_OUTPUT_INVALID",
              "Bestehendes Setgerüst fehlt.",
            );
            skeletonRevision = this.projects.proposeArtifact(project.id, {
              expectedSetRevision: project.setRevision,
              predecessorRevisionId: skeletonId ?? null,
              author,
              content: {
                kind: "set_skeleton",
                slots: [...skeleton.slots, ...additions.slots],
              },
            });
          }
          const artifact = this.projects.proposeArtifact(
            project.id,
            {
              expectedSetRevision: project.setRevision,
              predecessorRevisionId:
                project.artifactHeads[
                  `card:${content.kind === "card" ? content.slotId : ""}`
                ] ?? null,
              author,
              content,
            },
            skeletonRevision?.id,
          );
          session.production = {
            // The built-in project is Wartungsfenster; imported source sets
            // carry their own explicit canonical binding from project creation.
            setId: session.set.production?.setId ?? "maintenance-window",
            ...(session.set.production
              ? {
                  personalImage: structuredClone(
                    session.set.production.cards.find(
                      (card) => card.targetId === artifact.artifactId,
                    )!.personalImage,
                  ),
                }
              : {}),
            artifact: structuredClone(artifact),
            ...(skeletonRevision ? { skeletonRevision } : {}),
            ...(this.production.sharedWorkspace
              ? { workspace: this.bundle.repository, sharedWorkspace: true }
              : {
                  workspace: path.join(
                    this.production.workspaceRoot,
                    `studio-production-${session.id}`,
                  ),
                }),
            dataDirectory: this.dataDirectory,
            jobDirectory: path.join(this.dataDirectory, "jobs", session.id),
            sourceRepository: this.bundle.repository,
            runtimeRepository: this.production.runtimeRepository,
            results: [],
          };
        }
      }
      if (binding.kind === "production") {
        ensure(
          body.kind === "basic_design_production" &&
            body.stage === binding.productionStage &&
            body.outcome === "complete" &&
            session.production &&
            productionEvidence &&
            productionEvidence.stage === binding.productionStage &&
            productionEvidence.artifactHash ===
              session.production.artifact.hash &&
            productionEvidence.approvalHash === binding.approvalHash,
          "PRODUCTION_RESULT_INVALID",
          "Gebundenes tatsächliches Produktionsergebnis fehlt.",
          422,
        );
        if (
          binding.productionStage === "implementation" &&
          session.production.workerSlot
        ) {
          this.event(
            "production.worker_released",
            task.id,
            "Code übernommen. Worker " +
              session.production.workerSlot +
              " ist frei.",
          );
          session.production.parallel = true;
          delete session.production.workerSlot;
          delete session.production.workerCheckout;
        }
        session.production.results.push({
          stage: binding.productionStage!,
          taskId: task.id,
          summary: reason,
          files: productionEvidence!.files,
          checks: body.checks as { args: string[] }[],
          ...(productionEvidence?.sourceIntegration
            ? { sourceIntegration: productionEvidence.sourceIntegration }
            : {}),
        });
        if (productionEvidence?.faces)
          session.production.faces = productionEvidence.faces;
        if (this.readMeta<string>("shared-production-owner") === task.id)
          this.writeMeta("shared-production-owner", null);
      }
      if (binding.kind === "specialist") {
        ensure(
          body.kind === "basic_design_specialist",
          "BASIC_DESIGN_OUTPUT_INVALID",
          "Gebundener Fachbericht fehlt.",
          422,
        );
        const editorial = session.production?.editorialProposal;
        if (editorial?.reviewTaskId === task.id) {
          ensure(
            body.outcome === "complete" && result.verdict === "pass",
            "EDITORIAL_REVIEW_FAILED",
            "Die Textkürzung ist noch nicht gleichbedeutend geprüft.",
            422,
          );
          const revision = editorial.artifact;
          const project = this.projects.getProject(revision.projectId);
          this.projects.applyDesignDecisions(project.id, project.setRevision, [
            {
              kind: "design_revision_commit",
              revisionId: revision.id,
              revisionHash: revision.hash,
              authorInputHash: revision.author.inputHash,
              reviewer: {
                taskId: task.id,
                inputHash: task.inputHash,
                roleId: task.roleId,
                sessionId: task.sessionId,
              },
              decision: "commit",
              reason,
            },
          ]);
          const production = session.production!;
          (production.editorialRevisions ??= []).push({
            previous: structuredClone(production.artifact),
            currentHash: revision.hash,
            reason: editorial.reason,
            reviewTaskId: task.id,
          });
          production.artifact = structuredClone(revision);
          session.elaborations.push({
            taskId: revision.author.taskId,
            draftHash: binding.draftHash!,
            cards: [structuredClone(revision.content)],
          });
          delete production.editorialProposal;
          this.event(
            "basic_design.editorial_accepted",
            task.id,
            "Redaktioneller Drucktext unabhängig angenommen; freigegebene Mechanik und Entscheidung bleiben unverändert.",
          );
        }
        session.specialistReports.push({
          taskId: task.id,
          roleId: task.roleId,
          draftHash: binding.draftHash!,
          result: structuredClone(result),
        });
      }
    }
    syncDesignCardStatus(data, session);
    this.writeMeta("basic-design", data);
  }
  advanceBasicDesign(): boolean {
    return this.transaction((state) => {
      const data = this.basicDesignState();
      let changed = false;
      for (const session of [...data.sessions]) {
        if (data.productionPaused && isProductionOrder(session)) continue;
        if (["designing", "elaborating", "producing"].includes(session.status))
          changed = this.advanceBasicSession(state, data, session) || changed;
      }
      // The first reviewed slot creates a new set's skeleton. Further cards may
      // elaborate in parallel once that real common base has been committed.
      const canElaborate = (order: BasicDesignSession) =>
        !order.set.production ||
        Boolean(
          this.projects.getProject(order.set.id).artifactHeads["set-skeleton"],
        ) ||
        !data.sessions.some(
          (other) =>
            other.id !== order.id &&
            other.set.id === order.set.id &&
            other.status === "elaborating",
        );
      const pendingOrders = data.productionPaused
        ? data.sessions.filter((o) => !isProductionOrder(o))
        : data.sessions;
      const queued =
        pendingOrders.find((order) => order.resumeRequested) ??
        pendingOrders.find(
          (order) => order.status === "design_queued" && order.needsIteration,
        ) ??
        pendingOrders.find(
          (order) =>
            order.status === "queued" &&
            order.needsElaboration &&
            canElaborate(order),
        );
      if (
        queued &&
        state.tasks.filter((task) => task.status === "running").length < 3
      ) {
        if (queued.resumeRequested) this.resumeBasicOrder(state, data, queued);
        else if (queued.status === "design_queued")
          this.basicIteration(state, queued, queued.directives, data);
        else {
          assertBasicApproval(
            queued,
            queued.latestDraft?.hash,
            queued.approval?.decisionHash,
          );
          queued.needsElaboration = false;
          this.basicRun(state, queued, "elaborating");
          this.enqueueBasicElaboration(state, queued);
          this.event(
            "basic_design.elaboration_started",
            null,
            queued.title + ": eingereihte Kartenausarbeitung gestartet.",
          );
        }
        syncDesignCardStatus(data, queued);
        changed = true;
      }
      if (changed) this.writeMeta("basic-design", data);
      if (state.run?.status !== "running") {
        const next = this.executionRuns(state).find(
          (run) => run.status === "running" && this.basicDesignForRun(run.id),
        );
        if (next) this.focusExecutionRun(state, next.id);
      }
      return changed;
    });
  }
  advanceBasicSession(
    state: State,
    data: BasicDesignState,
    session: BasicDesignSession,
  ): boolean {
    const run = this.executionRun(state, session.runId);
    if (run.status !== "running") return false;
    const tasks = state.tasks.filter((task) => task.runId === session.runId);
    if (tasks.some((task) => ["failed", "stale"].includes(task.status))) {
      session.status = "attention";
      session.reason = tasks
        .filter((task) => task.error)
        .map(
          (task) =>
            `${task.roleId}: ${task.error!.code}: ${task.error!.message}`,
        )
        .join("\n");
      run.status = "attention";
      run.reason = session.reason;
    } else if (
      session.returnToBasic &&
      !tasks.some((task) => task.status === "running")
    ) {
      for (const task of tasks.filter((task) => task.status === "queued"))
        task.status = "cancelled";
      this.invalidateBasicApprovals(data, session);
      this.basicIteration(state, session, session.returnToBasic, data);
    } else if (
      tasks.length &&
      tasks.every((task) => task.status === "accepted")
    ) {
      this.chargeTime(state);
      run.status = "review_ready";
      if (
        session.status === "designing" &&
        session.iterations.at(-1)!.decision === "iterate"
      )
        this.basicIteration(state, session, session.directives, data);
      else {
        if (session.status === "elaborating" && session.production) {
          const previousState = structuredClone(state),
            previousSession = structuredClone(session);
          this.db.exec("SAVEPOINT begin_card_production");
          try {
            this.beginBasicProduction(state, session);
            this.db.exec("RELEASE begin_card_production");
          } catch (error) {
            if (this.db.isTransaction)
              this.db.exec(
                "ROLLBACK TO begin_card_production; RELEASE begin_card_production",
              );
            Object.assign(state, previousState);
            Object.assign(session, previousSession);
            session.status = "attention";
            session.reason = `Produktionsübergabe fehlgeschlagen: ${error instanceof Error ? error.message : String(error)}`;
            const restoredRun = this.executionRun(state, session.runId);
            restoredRun.status = "attention";
            restoredRun.reason = session.reason;
            this.event("basic_design.production_blocked", null, session.reason);
          }
          syncDesignCardStatus(data, session);
          this.writeMeta("basic-design", data);
          return true;
        }
        session.status =
          session.status === "designing"
            ? "awaiting_approval"
            : session.status === "producing"
              ? "implemented"
              : "elaborated";
        session.reason =
          session.status === "awaiting_approval"
            ? "Konkreter Basisentwurf liegt zur menschlichen Freigabe vor. Ausarbeitung bleibt gesperrt."
            : session.status === "implemented"
              ? session.production?.sharedWorkspace
                ? "Karte im gemeinsamen Arbeitsstand fertig. Übernahme nach main erfolgt auf ausdrücklichen Auftrag."
                : session.production?.personalImage
                  ? "Regelumsetzung einschließlich KI geprüft und lokal integriert; Originalbild in der persönlichen Collection hinterlegt. Karte ist regulär im Kartenpool registriert."
                  : "Regelumsetzung geprüft und lokal integriert; Illustration und vollständige DE/EN-Kartenbilder vorhanden. Karte ist regulär im Kartenpool registriert."
              : "Ausarbeitung und beauftragte Fachberichte liegen vor.";
        run.reason = session.reason;
        this.event("basic_design.checkpoint", null, session.reason);
      }
    } else return false;
    syncDesignCardStatus(data, session);
    this.writeMeta("basic-design", data);
    return true;
  }
  semanticSourceRevision(): string {
    return hash(
      JSON.stringify({
        manifest: this.bundle.manifest,
        framework: this.bundle.framework,
        setBrief: this.bundle.setBrief.hash,
        defaults: this.designDefaults?.hash ?? null,
        roles: this.semanticRoles,
      }),
    );
  }
  private loadedRoleIsCurrent(task: Task): boolean {
    const revision = this.loadedRoleRevisions.get(task.roleId);
    return (
      typeof revision === "string" &&
      revision.length > 0 &&
      revision === task.roleRevision
    );
  }
  sourceRevisionIsCurrent(task: Task, revision: string): boolean {
    // Completed project work is bound to its original input and actual card /
    // rule revisions. New process instructions do not invalidate that report.
    if (
      task.workflow &&
      task.result &&
      ["submitted", "accepted"].includes(task.status)
    )
      return true;
    // Use the roles actually loaded at startup, never a persisted old roster.
    // This also applies when a profile changes without a runtime hash change.
    if (!this.loadedRoleIsCurrent(task)) return false;
    if (task.sourceRevision === revision) return true;
    // This role reviews the actual runtime/code, not only card-design sources.
    if (task.roleId === "studio-quality") return false;
    if (
      !["submitted", "accepted"].includes(task.status) &&
      !(task.status === "queued" && task.attempt === 0)
    )
      return false;
    return this.runtimeSourceRevisionsEquivalent(
      task.sourceRevision,
      revision,
      Boolean(task.basicDesign),
    );
  }
  projectExpertReview(task: Task): boolean {
    return (
      !!task.workflow &&
      ["review", "final_review"].includes(task.workflow.kind) &&
      (task.roleId === "set-reviewer" ||
        cardReviewRoles.some((role) => role === task.roleId))
    );
  }
  acceptedProjectTask(task: Task): boolean {
    return (
      task.status === "accepted" &&
      (task.acceptance?.decision === "accept" ||
        (this.projectExpertReview(task) &&
          task.acceptance === null &&
          !!task.result &&
          !!task.sessionId))
    );
  }
  runtimeSourceRevisionsEquivalent(
    from: string,
    to: string,
    basicDesign = false,
  ): boolean {
    if (from === to) return true;
    const sourceHash = hash(JSON.stringify(this.bundle));
    const proofs = (
      this.readMeta<RuntimeSourceEquivalence[]>(
        "runtime-source-equivalences",
      ) ?? []
    )
      // rolesHash records the roster observed when the source proof was made;
      // it is not authorization for a different result role. Callers bind that
      // role independently (centrally in sourceRevisionIsCurrent for results).
      .filter(
        (proof) =>
          proof.sourceHash === sourceHash &&
          (proof.scope !== "basic-design" || basicDesign),
      );
    const reached = new Set([from]);
    for (let changed = true; changed; ) {
      changed = false;
      for (const proof of proofs)
        if (reached.has(proof.from) && !reached.has(proof.to)) {
          reached.add(proof.to);
          changed = true;
        }
    }
    return reached.has(to);
  }
  bindReturnedAssignment(state: State, task: Task): void {
    const role = state.roles.find((entry) => entry.id === task.roleId);
    const workflow = this.workflow();
    ensure(
      role &&
        (task.workflow ||
          (role.revision === task.roleRevision &&
            this.loadedRoleIsCurrent(task))) &&
        task.inputCardHash === (this.taskCard(state, task)?.hash ?? null) &&
        (task.roleId !== "studio-quality" ||
          task.sourceRevision === state.sourceRevision) &&
        (task.workflow ||
          this.runtimeSourceRevisionsEquivalent(
            task.sourceRevision,
            state.sourceRevision,
          )) &&
        (!task.workflow || workflow?.projectId === task.workflow.projectId),
      "INPUT_CHANGED",
      "Unabhängige Rückgabe besitzt keine unveränderte fachliche Quellen-, Rollen- und Kartenbindung.",
      409,
    );
    // A new authorized assignment, never a rewrite of its stored prior attempt.
    task.sourceRevision = state.sourceRevision;
    task.roleRevision = role.revision;
    task.sessionId = null;
    delete task.leadRetry;
    if (role.execution)
      task.execution = {
        requested: structuredClone(role.execution),
        observed: null,
      };
    else delete task.execution;
  }
  /** A source-limited review is valid work, not a failed card author. Reopen
   * only that review after an explicit lead decision and an unchanged proof. */
  validateUnresolvedExpertRetry(state: State, task: Task): void {
    if (this.projectExpertReview(task) && task.acceptance === null) {
      this.projectSubmissionClaim(state, task, this.workflow()!, true);
      this.storedResultEvidence(task, task.result);
      return;
    }
    const invalid = () =>
      new StudioError(
        "EXPERT_RETRY_BINDING_CHANGED",
        "Die angenommene offene Fachprüfung besitzt keine unveränderte Original-, Quellen-, Revisions- und unabhängige Abnahmebindung.",
        409,
      );
    const check = (condition: unknown) => {
      if (!condition) throw invalid();
    };
    const originalInput = (entry: Task): AgentInput => {
      const row = this.db
        .prepare("SELECT value FROM inputs WHERE taskId=? AND attempt=?")
        .get(entry.id, entry.attempt) as { value: string } | undefined;
      check(row);
      let input: AgentInput;
      try {
        input = JSON.parse(row!.value) as AgentInput;
      } catch {
        throw invalid();
      }
      check(
        input?.task?.id === entry.id &&
          input.task.attempt === entry.attempt &&
          input.task.inputHash === entry.inputHash &&
          input.task.objective === entry.objective &&
          isDeepStrictEqual(input.task.reviewOf, entry.reviewOf) &&
          input.role === entry.roleId &&
          hash(
            JSON.stringify({
              ...input,
              task: { ...input.task, inputHash: "" },
            }),
          ) === entry.inputHash,
      );
      return input;
    };
    const role = state.roles.find((role) => role.id === task.roleId);
    const workflow = this.workflow();
    const meta = task.workflow!;
    check(
      role?.revision === task.roleRevision &&
        this.sourceRevisionIsCurrent(task, state.sourceRevision) &&
        task.inputCardHash === (this.taskCard(state, task)?.hash ?? null) &&
        workflow?.projectId === meta.projectId &&
        workflow.runId === task.runId,
    );
    const input = originalInput(task);
    check(
      input.instructions === role!.instructions &&
        input.project?.taskKind === "review" &&
        isDeepStrictEqual(input.project.targetIds, meta.targetIds) &&
        Array.isArray(input.dependencies),
    );
    const dependencies = input.dependencies as {
      id: string;
      inputHash: string;
      result: Task["result"];
    }[];
    check(
      isDeepStrictEqual(
        dependencies.map((entry) => entry.id),
        task.dependsOn,
      ),
    );
    for (const entry of dependencies) {
      const parent = this.findTask(state, entry.id);
      check(
        parent.status === "accepted" &&
          parent.inputHash === entry.inputHash &&
          parent.inputCardHash ===
            (this.taskCard(state, parent)?.hash ?? null) &&
          this.sourceRevisionIsCurrent(parent, state.sourceRevision) &&
          parent.roleRevision ===
            state.roles.find((role) => role.id === parent.roleId)?.revision &&
          isDeepStrictEqual(parent.result, entry.result),
      );
      originalInput(parent);
      this.storedResultEvidence(parent, entry.result);
    }
    const current = new Map(
      [
        ...this.projectHeads(workflow!),
        ...this.projectProposals(state, workflow!),
      ].map((revision) => [revision.artifactId, revision]),
    );
    const original = new Map(
      [...input.project!.artifacts, ...input.project!.proposals].map(
        (revision) => [revision.artifactId, revision],
      ),
    );
    const slots = this.currentSlotHashes(
      workflow!,
      this.projectProposals(state, workflow!),
    );
    check(
      isDeepStrictEqual(
        [...meta.reviewedRevisionHashes].sort(),
        meta.targetIds.map((id) => current.get(id)?.hash).sort(),
      ) &&
        meta.targetIds.every(
          (id) =>
            current.has(id) &&
            isDeepStrictEqual(current.get(id), original.get(id)) &&
            meta.reviewedSlotHashes[id] === slots.get(id),
        ),
    );
    for (const id of meta.targetIds) {
      const revision = original.get(id)!;
      const author = state.tasks.find(
        (entry) => entry.id === revision.author.taskId,
      );
      check(
        author?.status === "accepted" &&
          author.inputHash === revision.author.inputHash &&
          author.roleId === revision.author.roleId &&
          author.sessionId === revision.author.sessionId &&
          task.roleId !== author.roleId &&
          task.sessionId &&
          author.sessionId &&
          task.sessionId !== author.sessionId,
      );
    }
    this.storedResultEvidence(task, task.result);
    // The specialist already reviewed another author's exact revision. Its
    // validated original result needs no second model to review that review.
    if (this.projectExpertReview(task) && task.acceptance === null) return;
    const acceptance = task.acceptance!;
    const reviewer = this.findTask(state, acceptance.reviewerTaskId);
    check(
      reviewer.roleId === "review-acceptance" &&
        reviewer.status === "submitted" &&
        reviewer.roleRevision ===
          state.roles.find((role) => role.id === reviewer.roleId)?.revision &&
        acceptance.reviewerRoleId === reviewer.roleId &&
        reviewer.sessionId === acceptance.reviewerSessionId &&
        task.sessionId &&
        reviewer.sessionId &&
        task.sessionId !== reviewer.sessionId &&
        this.sourceRevisionIsCurrent(reviewer, state.sourceRevision),
    );
    this.storedResultEvidence(reviewer, reviewer.result);
    const reviewerInput = originalInput(reviewer);
    check(
      reviewerInput.instructions ===
        state.roles.find((role) => role.id === reviewer.roleId)?.instructions,
    );
    const decisions = reviewer.result!.reviewDecisions.filter(
      (entry) => entry.taskId === task.id,
    );
    check(
      reviewer.reviewOf.includes(task.id) &&
        decisions.length === 1 &&
        decisions.every(
          (decision) =>
            decision.inputHash === task.inputHash &&
            decision.decision === "accept" &&
            decision.reason === acceptance.reason,
        ) &&
        isDeepStrictEqual(
          resolveReviewEvidence(
            reviewerInput as unknown as Record<string, unknown>,
            reviewerInput.reviewEvidence!,
            task.id,
          ),
          input,
        ),
    );
  }
  storedResultEvidence(
    task: Task,
    delivered: Task["result"],
  ): StoredResultEvidence {
    const row = this.db
      .prepare("SELECT value FROM outputs WHERE taskId=? AND attempt=?")
      .get(task.id, task.attempt) as { value: string } | undefined;
    ensure(
      row,
      "REVIEW_ORIGINAL_RESULT_MISSING",
      `Abnahmeziel ${task.id}: gespeichertes Originalergebnis fehlt.`,
      409,
    );
    let saved: WorkerOutput;
    try {
      saved = JSON.parse(row.value) as WorkerOutput;
    } catch {
      throw new StudioError(
        "REVIEW_ORIGINAL_RESULT_INVALID",
        "Gespeichertes Originalergebnis ist kein gültiges JSON.",
        409,
      );
    }
    ensure(
      delivered && saved && isDeepStrictEqual(saved.result, delivered),
      "REVIEW_ORIGINAL_RESULT_MISMATCH",
      `Abnahmeziel ${task.id}: ausgeliefertes Ergebnis stimmt nicht mit dem gespeicherten Original überein.`,
      409,
    );
    let rawResponse: StoredResultEvidence["rawResponse"] = {
      status: "not_recorded",
    };
    if (saved.rawResponse !== undefined) {
      let raw: unknown;
      try {
        raw = JSON.parse(saved.rawResponse);
      } catch {
        throw new StudioError(
          "REVIEW_ORIGINAL_RAW_INVALID",
          "Gespeicherte Rohantwort ist kein gültiges Ergebnis-JSON.",
          409,
        );
      }
      ensure(
        isDeepStrictEqual(raw, saved.result),
        "REVIEW_ORIGINAL_RAW_MISMATCH",
        `Abnahmeziel ${task.id}: Rohantwort und gespeichertes Ergebnis widersprechen sich.`,
        409,
      );
      rawResponse = {
        status: "recorded_and_matches",
        hash: hash(saved.rawResponse),
      };
    }
    return {
      kind: "exact_stored_worker_result",
      taskId: task.id,
      attempt: task.attempt,
      inputHash: task.inputHash,
      resultHash: hash(JSON.stringify(saved.result)),
      rawResponse,
    };
  }
  /** The last independent return is an input source, not a new retry grant. */
  returnedPlanSource(state: State, task: Task): ReturnedPlanSource | undefined {
    if (
      task.roleId !== "coordinator" ||
      task.workflow?.kind !== "planning" ||
      task.attempt === 0 ||
      !task.reviewFeedback
    )
      return undefined;
    const invalid = () =>
      new StudioError(
        "PLAN_REWORK_SOURCE_INVALID",
        "Die zurückgegebene Planvorlage besitzt keine unveränderte Original-, Ergebnis- und unabhängige Rückgabebindung.",
        409,
      );
    const check = (value: unknown) => {
      if (!value) throw invalid();
    };
    try {
      const row = this.db
        .prepare(
          "SELECT taskId,attempt,value FROM outputs WHERE taskId=? AND attempt=?",
        )
        .get(task.id, task.attempt) as
        | { taskId: string; attempt: number; value: string }
        | undefined;
      check(row);
      const saved = JSON.parse(row!.value) as WorkerOutput;
      // A failed SDK turn has no completed plan to revise. Its explicit
      // recovery remains governed by the ordinary retry/leadRetry contract.
      if (!saved.result) {
        check(!task.acceptance);
        return undefined;
      }
      check(
        row!.taskId === task.id &&
          row!.attempt === task.attempt &&
          task.acceptance &&
          task.acceptance.decision !== "blocked" &&
          this.loadedRoleIsCurrent(task),
      );
      const originalInput = (entry: Task): AgentInput => {
        const stored = this.db
          .prepare("SELECT value FROM inputs WHERE taskId=? AND attempt=?")
          .get(entry.id, entry.attempt) as { value: string } | undefined;
        check(stored);
        const input = JSON.parse(stored!.value) as AgentInput;
        check(
          input.task.id === entry.id &&
            input.task.attempt === entry.attempt &&
            input.task.inputHash === entry.inputHash &&
            input.task.objective === entry.objective &&
            input.role === entry.roleId &&
            input.project?.project.id === task.workflow!.projectId &&
            isDeepStrictEqual(input.task.reviewOf, entry.reviewOf) &&
            Array.isArray(input.dependencies) &&
            isDeepStrictEqual(
              input.dependencies.map((dep: { id: string }) => dep.id).sort(),
              [...entry.dependsOn].sort(),
            ) &&
            hash(
              JSON.stringify({
                ...input,
                task: { ...input.task, inputHash: "" },
              }),
            ) === entry.inputHash &&
            input.instructions ===
              state.roles.find((role) => role.id === entry.roleId)
                ?.instructions &&
            this.loadedRoleIsCurrent(entry) &&
            this.runtimeSourceRevisionsEquivalent(
              entry.sourceRevision,
              state.sourceRevision,
            ),
        );
        return input;
      };
      const original = originalInput(task);
      check(original.project?.taskKind === "planning");
      const evidence = this.storedResultEvidence(task, saved.result);
      const plan = workPlanEnvelope(saved.result);
      const assessment = assessProjectPlan(plan, original.project!.planning);
      const acceptance = task.acceptance!;
      const reviewer = this.findTask(state, acceptance.reviewerTaskId);
      check(
        reviewer.roleId === "review-acceptance" &&
          reviewer.status === "submitted" &&
          reviewer.sessionId &&
          reviewer.sessionId === acceptance.reviewerSessionId &&
          reviewer.roleId === acceptance.reviewerRoleId &&
          this.sourceRevisionIsCurrent(reviewer, state.sourceRevision),
      );
      this.storedResultEvidence(reviewer, reviewer.result);
      const readerInput = originalInput(reviewer);
      const delivered = (
        readerInput.dependencies as {
          id: string;
          result: Task["result"];
          resultEvidence?: StoredResultEvidence;
        }[]
      ).find((dep) => dep.id === task.id);
      check(
        reviewer.reviewOf.includes(task.id) &&
          delivered &&
          isDeepStrictEqual(delivered.result, saved.result) &&
          isDeepStrictEqual(delivered.resultEvidence, evidence) &&
          JSON.stringify(
            resolveReviewEvidence(
              readerInput as unknown as Record<string, unknown>,
              readerInput.reviewEvidence!,
              task.id,
            ),
          ) === JSON.stringify(original),
      );
      const performance = reviewer.result!.reviewDecisions.filter(
        (decision) => decision.taskId === task.id,
      );
      const decisions = contentEnvelope(reviewer.result!);
      const returned = decisions.planDecisions.filter(
        (decision) => decision.taskId === task.id,
      );
      check(
        performance.length === 1 &&
          performance[0]!.inputHash === task.inputHash &&
          performance[0]!.decision === acceptance.decision &&
          performance[0]!.reason === acceptance.reason &&
          returned.length === 1 &&
          returned[0]!.inputHash === task.inputHash &&
          returned[0]!.planHash === assessment.planHash &&
          returned[0]!.decision === "return" &&
          returned[0]!.reason === task.reviewFeedback,
      );
      const lead = original.leadRetry;
      if (lead)
        check(
          lead.kind === "explicit_lead_retry" &&
            lead.taskId === task.id &&
            lead.to.attempt === task.attempt &&
            lead.from.attempt === task.attempt - 1 &&
            typeof lead.reason === "string" &&
            lead.reason.trim().length > 0,
        );
      return {
        kind: "exact_returned_work_plan",
        source: {
          taskId: task.id,
          attempt: task.attempt,
          inputHash: task.inputHash,
          outputHash: hash(row!.value),
          resultHash: evidence.resultHash,
          planHash: assessment.planHash,
          reviewerSessionId: reviewer.sessionId!,
          reviewerTaskId: reviewer.id,
          reviewerInputHash: reviewer.inputHash,
        },
        planBody: saved.result.proposal!.body,
        historicalLeadReason: lead?.reason ?? null,
        authority: "historical_context_only",
      };
    } catch {
      throw invalid();
    }
  }
  projectHeads(workflow: ProjectWorkflow): ArtifactRevision[] {
    return Object.entries(
      this.projects.getProject(workflow.projectId).artifactHeads,
    )
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([, id]) => this.projects.getArtifactRevision(id));
  }
  projectProposals(
    state: State,
    workflow: ProjectWorkflow,
  ): ArtifactRevision[] {
    return state.tasks
      .filter(
        (task) =>
          task.runId === workflow.runId &&
          task.workflow?.projectId === workflow.projectId &&
          ["submitted", "accepted"].includes(task.status),
      )
      .flatMap((task) =>
        task.workflow!.proposedRevisionIds.map((id) =>
          this.projects.getArtifactRevision(id),
        ),
      );
  }
  projectInputProposals(
    state: State,
    workflow: ProjectWorkflow,
    task: Task,
  ): ArtifactRevision[] {
    const proposals = this.projectProposals(state, workflow);
    if (task.roleId !== "review-acceptance") return proposals;
    const selected = new Set<string>();
    for (const id of task.reviewOf) {
      const target = this.findTask(state, id);
      for (const revisionId of target.workflow?.proposedRevisionIds ?? [])
        selected.add(revisionId);
      if (
        !target.workflow ||
        !["review", "final_review"].includes(target.workflow.kind)
      )
        continue;
      const saved = this.db
        .prepare("SELECT value FROM inputs WHERE taskId=? AND attempt=?")
        .get(target.id, target.attempt) as { value: string } | undefined;
      ensure(
        saved,
        "REVIEW_ORIGINAL_INPUT_MISSING",
        `Abnahmeziel ${id}: gespeicherter Originalinput fehlt.`,
        409,
      );
      let original: AgentInput;
      try {
        original = JSON.parse(saved.value) as AgentInput;
      } catch {
        throw new StudioError(
          "REVIEW_ORIGINAL_INPUT_INVALID_JSON",
          `Abnahmeziel ${id}: gespeicherter Originalinput ist kein gültiges JSON.`,
          409,
        );
      }
      ensure(
        original?.task?.id === target.id &&
          original.task.inputHash === target.inputHash &&
          hash(
            JSON.stringify({
              ...original,
              task: { ...original.task, inputHash: "" },
            }),
          ) === target.inputHash,
        "REVIEW_EVIDENCE_INPUT_HASH_MISMATCH",
        `Abnahmeziel ${id}: ursprüngliche Eingabe wurde verändert.`,
        409,
      );
      ensure(
        original.project &&
          original.project.taskKind === target.workflow.kind &&
          isDeepStrictEqual(
            original.project.targetIds,
            target.workflow.targetIds,
          ),
        "REVIEW_ORIGINAL_SCOPE_CHANGED",
        `Abnahmeziel ${id}: ursprünglicher Prüfzuschnitt wurde verändert.`,
        409,
      );
      for (const revision of original.project.proposals)
        if (
          !original.project.targetIds.length ||
          original.project.targetIds.includes(revision.artifactId)
        ) {
          ensure(
            target.workflow.reviewedRevisionHashes.includes(revision.hash),
            "REVIEW_ORIGINAL_SCOPE_CHANGED",
            `Abnahmeziel ${id}: ursprüngliche geprüfte Revision ist nicht mehr gebunden.`,
            409,
          );
          selected.add(revision.id);
        }
      const rules = [...original.project.proposals]
        .reverse()
        .find((revision) => revision.content.kind === "set_rules");
      if (rules) {
        const originalSlots = Object.fromEntries(
          [
            ...this.currentSlotHashes(
              workflow,
              original.project.proposals,
              original.project.artifacts,
            ),
          ].filter(
            ([id]) =>
              !original.project!.targetIds.length ||
              original.project!.targetIds.includes(id),
          ),
        );
        ensure(
          isDeepStrictEqual(target.workflow.reviewedSlotHashes, originalSlots),
          "REVIEW_ORIGINAL_SCOPE_CHANGED",
          `Abnahmeziel ${id}: ursprüngliche Karten-/Regelvertragsbindung wurde verändert.`,
          409,
        );
        selected.add(rules.id);
      }
    }
    // A performance review owns its authors' proposals and the actual reviewed
    // alternatives. Concurrent unrelated drafts remain in their own packages;
    // every historical original input is still provided through reviewEvidence.
    return proposals.filter((revision) => selected.has(revision.id));
  }
  projectOverview(
    state: State,
    workflow: ProjectWorkflow,
    task: Task,
  ): AgentInput["setOverview"] {
    const heads = this.projectHeads(workflow);
    const overlays = new Map(
      heads.map((artifact) => [artifact.artifactId, artifact]),
    );
    const proposals = this.projectInputProposals(state, workflow, task);
    for (const artifact of proposals)
      overlays.set(artifact.artifactId, artifact);
    const skeleton = overlays.get("set-skeleton")?.content;
    if (skeleton?.kind !== "set_skeleton") return [];
    return skeleton.slots
      .filter((slot) => slot.state === "active")
      .map((slot) => {
        const revision = overlays.get(`card:${slot.id}`);
        return {
          id: `card:${slot.id}`,
          title:
            revision?.content.kind === "card"
              ? `${revision.content.texts.de.title} / ${revision.content.texts.en.title}`
              : slot.id,
          side: slot.side,
          group:
            revision &&
            proposals.some((proposal) => proposal.id === revision.id)
              ? "project-proposal"
              : "project-canonical",
          body: JSON.stringify({
            slot,
            revisionId: revision?.id ?? null,
            revisionHash: revision?.hash ?? null,
            artifactRef: revision
              ? {
                  field: proposals.some(
                    (proposal) => proposal.id === revision.id,
                  )
                    ? "project.proposals"
                    : "project.artifacts",
                  revisionId: revision.id,
                }
              : null,
          }),
        };
      });
  }
  projectSnapshot(): SetProjectSnapshot | null {
    const workflow = this.workflow();
    if (!workflow) return null;
    const artifacts = this.projectHeads(workflow);
    const skeleton = artifacts.find(
      (artifact) => artifact.content.kind === "set_skeleton",
    );
    const slots =
      skeleton?.content.kind === "set_skeleton"
        ? skeleton.content.slots.filter((slot) => slot.state === "active")
        : [];
    const activeSlotIds = new Set(slots.map((slot) => slot.id));
    return {
      project: this.projects.getProject(workflow.projectId),
      status: workflow.status,
      reason: workflow.reason,
      sourceRunId: workflow.sourceRunId,
      runId: workflow.runId,
      action: workflow.action,
      artifacts,
      counts: {
        slots: slots.length,
        cards: artifacts.filter(
          (artifact) =>
            artifact.content.kind === "card" &&
            activeSlotIds.has(artifact.content.slotId),
        ).length,
        open: workflow.issues.filter((issue) => issue.open).length,
      },
      issues: workflow.issues,
    };
  }
  currentSlotHashes(
    workflow: ProjectWorkflow,
    proposals: ArtifactRevision[] = [],
    originalHeads?: readonly ArtifactRevision[],
  ): Map<string, string> {
    const head = (artifactId: string): ArtifactRevision | null => {
      if (originalHeads)
        return (
          originalHeads.find(
            (revision) => revision.artifactId === artifactId,
          ) ?? null
        );
      const id = this.projects.getProject(workflow.projectId).artifactHeads[
        artifactId
      ];
      return id ? this.projects.getArtifactRevision(id) : null;
    };
    const skeleton =
      [...proposals]
        .reverse()
        .find((revision) => revision.content.kind === "set_skeleton")
        ?.content ?? head("set-skeleton")?.content;
    const rules =
      [...proposals]
        .reverse()
        .find((revision) => revision.content.kind === "set_rules") ??
      head("set-rules");
    ensure(
      !rules ||
        (rules.projectId === workflow.projectId &&
          rules.artifactId === "set-rules" &&
          rules.content.kind === "set_rules"),
      "PROJECT_RULES_CORRUPT",
      "Der gemeinsame Regelvertrag besitzt keine gültige Projekt-/Artefaktbindung.",
      409,
    );
    return new Map(
      skeleton?.kind === "set_skeleton"
        ? skeleton.slots
            .filter((slot) => slot.state === "active")
            .map((slot) => [
              `card:${slot.id}`,
              hash(
                JSON.stringify(
                  rules ? { slot, rulesRevisionHash: rules.hash } : slot,
                ),
              ),
            ])
        : [],
    );
  }
  hasCurrentCardReview(
    accepted: Task[],
    role: string,
    artifact: ArtifactRevision,
    slotHash: string | undefined,
  ): boolean {
    return (
      !!slotHash &&
      accepted.some(
        (task) =>
          task.roleId === role &&
          task.result?.verdict === "pass" &&
          task.workflow!.reviewedRevisionHashes.includes(artifact.hash) &&
          task.workflow!.targetIds.includes(artifact.artifactId) &&
          task.workflow!.reviewedSlotHashes[artifact.artifactId] === slotHash,
      )
    );
  }
  projectSetReviewIsCurrent(
    state: State,
    task: Task,
    workflow: ProjectWorkflow,
  ): boolean {
    return (
      task.workflow?.baseSetRevision ===
        this.projects.getProject(workflow.projectId).setRevision &&
      this.projectSetReviewMatchesArtifacts(
        task,
        workflow,
        this.projectProposals(state, workflow),
      )
    );
  }
  projectSetReviewMatchesArtifacts(
    task: Task,
    workflow: ProjectWorkflow,
    proposals: ArtifactRevision[] = [],
  ): boolean {
    const meta = task.workflow;
    if (
      task.roleId !== "set-reviewer" ||
      task.cardId !== null ||
      meta?.projectId !== workflow.projectId ||
      meta.targetIds.length !== 0 ||
      !["review", "final_review"].includes(meta.kind)
    )
      return false;
    return this.projectReviewMatchesArtifacts(task, workflow, proposals);
  }
  projectReviewMatchesArtifacts(
    task: Task,
    workflow: ProjectWorkflow,
    proposals: ArtifactRevision[] = [],
  ): boolean {
    const meta = task.workflow;
    if (
      !this.projectExpertReview(task) ||
      meta?.projectId !== workflow.projectId
    )
      return false;
    const revisions = new Map(
      [...this.projectHeads(workflow), ...proposals].map((revision) => [
        revision.artifactId,
        revision,
      ]),
    );
    const selected = [...revisions.values()].filter(
      (revision) =>
        !meta.targetIds.length || meta.targetIds.includes(revision.artifactId),
    );
    return (
      meta.targetIds.every((id) => revisions.has(id)) &&
      isDeepStrictEqual(
        [...meta.reviewedRevisionHashes].sort(),
        selected.map((revision) => revision.hash).sort(),
      ) &&
      isDeepStrictEqual(
        meta.reviewedSlotHashes,
        Object.fromEntries(
          [...this.currentSlotHashes(workflow, proposals)].filter(
            ([id]) => !meta.targetIds.length || meta.targetIds.includes(id),
          ),
        ),
      )
    );
  }
  redundantProjectMetaReview(state: State, task: Task): boolean {
    return (
      task.roleId === "review-acceptance" &&
      task.status === "cancelled" &&
      task.reviewOf.length > 0 &&
      task.reviewOf.every((id) => {
        const target = this.findTask(state, id);
        return (
          this.projectExpertReview(target) && this.acceptedProjectTask(target)
        );
      })
    );
  }
  resumeProjectReviews(state: State, workflow: ProjectWorkflow): void {
    for (const task of state.tasks.filter(
      (task) =>
        task.runId === workflow.runId &&
        task.status === "submitted" &&
        this.projectExpertReview(task),
    )) {
      // These are already delivered reports, not new executions on old inputs.
      // Validate the original stored report and its actual current subjects.
      this.storedResultEvidence(task, task.result);
      validateResult(task.result, Boolean(task.basicDesign));
      this.projectSubmissionClaim(state, task, workflow, true);
      task.status = "accepted";
      task.acceptance = null;
      task.updatedAt = this.iso();
      this.event(
        "task.accepted",
        task.id,
        `Bereits eingereichte unabhängige Fachprüfung direkt übernommen: ${task.result!.verdict}.`,
      );
    }
    for (const task of state.tasks.filter(
      (task) =>
        task.runId === workflow.runId &&
        task.roleId === "review-acceptance" &&
        ["queued", "failed", "stale"].includes(task.status) &&
        task.reviewOf.length &&
        task.reviewOf.every((id) => {
          const target = this.findTask(state, id);
          return (
            this.projectExpertReview(target) && this.acceptedProjectTask(target)
          );
        }),
    )) {
      task.status = "cancelled";
      task.updatedAt = this.iso();
      this.event(
        "task.cancelled",
        task.id,
        "Die unabhängigen Fachreviews sind bereits übernommen; ihre zusätzliche Meta-Abnahme entfällt.",
      );
    }
  }
  /** Explicit resume repairs only an unplanned duplicate emitted by the old
   * generic run scheduler. The planned reader and all original rows survive. */
  supersedeUnplannedSetReview(state: State, workflow: ProjectWorkflow): void {
    if (workflow.action !== "work") return;
    const candidates = state.tasks.filter(
      (task) =>
        task.runId === workflow.runId &&
        task.roleId === "set-reviewer" &&
        task.workflow?.kind === "review" &&
        task.workflow.targetIds.length === 0 &&
        task.status === "failed" &&
        !task.result &&
        task.reviewOf.length === 0 &&
        task.objective === AUTO_SET_REVIEW_OBJECTIVE,
    );
    if (!candidates.length) return;
    const rows = this.db
      .prepare(
        "SELECT value,context FROM set_project_checkpoints WHERE project_id=?",
      )
      .all(workflow.projectId) as { value: string; context: string }[];
    const reservations = rows
      .map((row) => ({
        checkpoint: JSON.parse(row.value) as SetCheckpoint,
        context: JSON.parse(row.context) as WorkPlanContext,
      }))
      .filter(({ checkpoint }) => checkpoint.nextRoundId === workflow.runId);
    ensure(
      reservations.length === 1,
      "PROJECT_REVIEW_SUPERSESSION_UNPROVEN",
      "Kein eindeutiger unabhängig angenommener Rundenplan für den doppelten Review.",
      409,
    );
    const { checkpoint, context } = reservations[0]!;
    const assessment = assessWorkPlan(checkpoint.plan, context);
    ensure(
      checkpoint.scope === "design_only" &&
        checkpoint.projectId === workflow.projectId &&
        assessment.planHash === checkpoint.planHash &&
        checkpoint.independentlyAcceptedPlan.planHash === checkpoint.planHash,
      "PROJECT_REVIEW_SUPERSESSION_UNPROVEN",
      "Gespeicherter Rundenplan ist nicht unverändert gebunden.",
      409,
    );
    const objectives = checkpoint.plan.tasks
      .filter(
        (task) => task.roleId === "set-reviewer" && task.targetIds.length === 0,
      )
      .map(
        (task) =>
          `${task.objective}\nPrüfkriterien:\n${task.acceptanceCriteria.map((criterion) => `- ${criterion}`).join("\n")}`,
      );
    const readBoundInput = (task: Task) => {
      const row = this.db
        .prepare("SELECT value FROM inputs WHERE taskId=? AND attempt=?")
        .get(task.id, task.attempt) as { value: string } | undefined;
      ensure(
        row,
        "PROJECT_REVIEW_SUPERSESSION_UNPROVEN",
        "Originalclaim des Setreviews fehlt.",
        409,
      );
      const input = JSON.parse(row.value) as AgentInput;
      ensure(
        input?.task?.id === task.id &&
          input.task.attempt === task.attempt &&
          input.task.inputHash === task.inputHash &&
          input.task.objective === task.objective &&
          input.role === task.roleId &&
          input.project?.project.id === workflow.projectId &&
          isDeepStrictEqual(input.task.reviewOf, task.reviewOf) &&
          Array.isArray(input.dependencies) &&
          isDeepStrictEqual(
            input.dependencies
              .map((dependency: { id: string }) => dependency.id)
              .sort(),
            [...task.dependsOn].sort(),
          ) &&
          hash(
            JSON.stringify({
              ...input,
              task: { ...input.task, inputHash: "" },
            }),
          ) === task.inputHash &&
          // Historical failed readers are not runnable under a new runtime.
          // This proof only preserves/discards the obsolete branch; it must
          // establish exact source equivalence without authorizing a retry.
          this.runtimeSourceRevisionsEquivalent(
            task.sourceRevision,
            state.sourceRevision,
          ) &&
          task.roleRevision ===
            state.roles.find((role) => role.id === task.roleId)?.revision &&
          this.loadedRoleIsCurrent(task) &&
          input.instructions ===
            state.roles.find((role) => role.id === task.roleId)?.instructions,
        "PROJECT_REVIEW_SUPERSESSION_UNPROVEN",
        "Originalclaim, Quellen oder tatsächlicher Setprüfstand sind verändert.",
        409,
      );
      return input;
    };
    const readClaim = (task: Task) => {
      const input = readBoundInput(task);
      ensure(
        input.project!.targetIds.length === 0 &&
          this.projectSetReviewIsCurrent(state, task, workflow),
        "PROJECT_REVIEW_SUPERSESSION_UNPROVEN",
        "Der ursprüngliche Reader bindet nicht den aktuellen vollständigen Setstand.",
        409,
      );
      const hashes = [
        ...new Map(
          [...input.project!.artifacts, ...input.project!.proposals].map(
            (revision) => [revision.artifactId, revision.hash],
          ),
        ).values(),
      ].sort();
      ensure(
        isDeepStrictEqual(
          hashes,
          [...task.workflow!.reviewedRevisionHashes].sort(),
        ),
        "PROJECT_REVIEW_SUPERSESSION_UNPROVEN",
        "Gespeicherter Claim belegt nicht den aktuellen vollständigen Setstand.",
        409,
      );
      return input;
    };
    const proof = checkpoint.independentlyAcceptedPlan;
    const planner = state.tasks.find(
      (task) => task.id === proof.author?.taskId,
    );
    const reviewer = state.tasks.find(
      (task) => task.id === proof.reviewer?.taskId,
    );
    ensure(
      planner &&
        reviewer &&
        planner.runId === checkpoint.checkpointId &&
        reviewer.runId === checkpoint.checkpointId &&
        planner.workflow?.kind === "planning" &&
        planner.workflow.projectId === workflow.projectId &&
        planner.roleId === "coordinator" &&
        reviewer.roleId === "review-acceptance" &&
        planner.status === "accepted" &&
        ["submitted", "accepted"].includes(reviewer.status) &&
        planner.sessionId &&
        reviewer.sessionId &&
        planner.sessionId !== reviewer.sessionId &&
        isDeepStrictEqual(proof.author, this.actor(planner)) &&
        isDeepStrictEqual(proof.reviewer, this.actor(reviewer)) &&
        planner.acceptance?.decision === "accept" &&
        planner.acceptance.reviewerTaskId === reviewer.id &&
        planner.acceptance.reviewerRoleId === reviewer.roleId &&
        planner.acceptance.reviewerSessionId === reviewer.sessionId &&
        reviewer.reviewOf.includes(planner.id),
      "PROJECT_REVIEW_SUPERSESSION_UNPROVEN",
      "Plancommit besitzt keine unveränderten unabhängigen gespeicherten Autoren-/Abnahmeakteure.",
      409,
    );
    const plannerInput = readBoundInput(planner);
    const reviewerInput = readBoundInput(reviewer);
    this.storedResultEvidence(planner, planner.result);
    this.storedResultEvidence(reviewer, reviewer.result);
    const originalPlan = workPlanEnvelope(planner.result!);
    const originalAssessment = assessWorkPlan(originalPlan.plan, context);
    const originalCommit = contentEnvelope(reviewer.result!);
    const planDecisions = originalCommit.planDecisions.filter(
      (decision) => decision.taskId === planner.id,
    );
    const performance = reviewer.result!.reviewDecisions.filter(
      (decision) => decision.taskId === planner.id,
    );
    ensure(
      originalAssessment.planHash === checkpoint.planHash &&
        isDeepStrictEqual(originalAssessment.plan, checkpoint.plan) &&
        isDeepStrictEqual(planner.workflow.plan, {
          kind: "work_plan",
          plan: originalAssessment.plan,
        }) &&
        planner.workflow.planHash === checkpoint.planHash &&
        reviewerInput.reviewEvidence &&
        isDeepStrictEqual(
          resolveReviewEvidence(
            reviewerInput as unknown as Record<string, unknown>,
            reviewerInput.reviewEvidence,
            planner.id,
          ),
          plannerInput,
        ) &&
        planDecisions.length === 1 &&
        planDecisions[0]!.decision === "commit" &&
        planDecisions[0]!.inputHash === planner.inputHash &&
        planDecisions[0]!.planHash === checkpoint.planHash &&
        planDecisions[0]!.reason === proof.reason &&
        performance.length === 1 &&
        performance[0]!.inputHash === planner.inputHash &&
        performance[0]!.decision === "accept" &&
        performance[0]!.reason === planner.acceptance.reason,
      "PROJECT_REVIEW_SUPERSESSION_UNPROVEN",
      "Plan- und Leistungsannahme sind nicht durch ihre exakten gespeicherten Originalinputs und Inhaltsentscheide belegt.",
      409,
    );
    // Re-run the repository owner's shape/actor/independence and idempotency
    // contract against its existing checkpoint; this must reserve nothing new.
    ensure(
      this.projects.recordCheckpoint(
        workflow.projectId,
        {
          checkpointId: checkpoint.checkpointId,
          expectedSetRevision: checkpoint.setRevision,
          ownerReviewStateHash: checkpoint.ownerReviewStateHash,
          plan: checkpoint.plan,
          independentlyAcceptedPlan: proof,
        },
        { roles: context.roles, capabilities: context.capabilities },
      ).replayed,
      "PROJECT_REVIEW_SUPERSESSION_UNPROVEN",
      "Ursprünglicher Checkpoint wurde nicht als unveränderte bestehende Reservation bestätigt.",
      409,
    );
    for (const task of candidates) {
      // An explicitly planned task is never discarded, even if its wording
      // happens to equal the generic scheduler's objective.
      if (objectives.includes(task.objective)) continue;
      readClaim(task);
      const required = state.tasks.find(
        (candidate) =>
          candidate.runId === workflow.runId &&
          candidate.id !== task.id &&
          objectives.includes(candidate.objective) &&
          ["running", "submitted", "accepted"].includes(candidate.status) &&
          this.projectSetReviewIsCurrent(state, candidate, workflow),
      );
      ensure(
        required,
        "PROJECT_REVIEW_SUPERSESSION_UNPROVEN",
        "Der tatsächlich geplante unabhängige Setreview liegt nicht für denselben aktuellen Kartenstand vor.",
        409,
      );
      readClaim(required);
      const failure = this.db
        .prepare("SELECT value FROM outputs WHERE taskId=? AND attempt=?")
        .get(task.id, task.attempt) as { value: string } | undefined;
      ensure(
        failure && !JSON.parse(failure.value).result && task.error,
        "PROJECT_REVIEW_SUPERSESSION_UNPROVEN",
        "Ein vorhandenes fachliches Ergebnis darf nicht als technisches Duplikat entwertet werden.",
        409,
      );
      task.supersededSetReview = {
        kind: "unplanned_macro_review",
        requiredTaskId: required.id,
        requiredInputHash: required.inputHash,
        checkpointId: checkpoint.checkpointId,
        originalError: { ...task.error },
      };
      task.status = "stale";
      task.attemptToken = null;
      task.leaseUntil = null;
      task.updatedAt = this.iso();
      task.error = {
        code: "PROJECT_REVIEW_SUPERSEDED",
        message: `Ungeplanter doppelter Makroreview; der gebundene Projektreview ${required.id} prüft exakt denselben vollständigen Kartenstand. Originalfehler und Antwort bleiben gespeichert; keine Annahme oder erneute Vergabe.`,
      };
      this.event("task.review_superseded", task.id, task.error.message);
    }
  }
  taskCard(
    state: State,
    task: Pick<Task, "cardId" | "workflow">,
  ): { id: string; hash: string; [key: string]: unknown } | null {
    if (task.cardId === null) return null;
    if (!task.workflow)
      return state.cards.find((card) => card.id === task.cardId) ?? null;
    const project = this.projects.getProject(task.workflow.projectId);
    const head = project.artifactHeads[task.cardId];
    if (head) {
      const revision = this.projects.getArtifactRevision(head);
      return {
        id: task.cardId,
        hash: revision.hash,
        content: revision.content,
        revisionId: revision.id,
      };
    }
    const skeletonId = project.artifactHeads["set-skeleton"];
    const skeleton = skeletonId
      ? this.projects.getArtifactRevision(skeletonId).content
      : null;
    const slot =
      skeleton?.kind === "set_skeleton"
        ? skeleton.slots.find(
            (slot) =>
              `card:${slot.id}` === task.cardId && slot.state === "active",
          )
        : null;
    return slot
      ? { id: task.cardId, hash: hash(JSON.stringify(slot)), slot }
      : null;
  }
  projectReviewDigest(workflow: ProjectWorkflow): string {
    // Only substantive issue/revision evidence, never heartbeat, usage, queue or
    // the acceptance of the very plan being bound.
    return hash(
      JSON.stringify(
        workflow.issues
          .map((issue) => ({
            roleId: issue.roleId,
            targets: issue.targets,
            revisionHashes: issue.revisionHashes,
            message: issue.message,
            open: issue.open,
            resolution: issue.resolution
              ? {
                  decision: issue.resolution.decision,
                  revisionHashes: issue.resolution.revisionHashes,
                  evidence: issue.resolution.evidence,
                }
              : null,
          }))
          .sort((a, b) => JSON.stringify(a).localeCompare(JSON.stringify(b))),
      ),
    );
  }
  projectPlanContext(state: State, workflow: ProjectWorkflow): WorkPlanContext {
    return {
      ...this.projects.planningState(
        workflow.projectId,
        this.projectReviewDigest(workflow),
      ),
      roles: state.roles.map((role) => ({
        id: role.id,
        executable: role.executable,
      })),
      capabilities: [
        {
          id: "reviews",
          available: true,
          reason: "Lesende theoretische Designarbeit",
        },
        { id: "art", available: false, reason: "Kein Bildadapter angebunden" },
        {
          id: "playtests",
          available: false,
          reason: "Kein Spieladapter für Entwurfskarten angebunden",
        },
        {
          id: "implementation",
          available: false,
          reason: "Kein Umsetzungsadapter autorisiert",
        },
      ],
      allowedKinds: this.projects.getProject(workflow.projectId).allowedKinds,
    };
  }
  workflowTask(
    workflow: ProjectWorkflow,
    kind: WorkflowTask["kind"],
    targetIds: string[] = [],
  ): WorkflowTask {
    return {
      projectId: workflow.projectId,
      kind,
      baseSetRevision: this.projects.getProject(workflow.projectId).setRevision,
      targetIds,
      proposedRevisionIds: [],
      predecessorRevisionIds: [],
      designAttempts: 0,
      reviewedRevisionHashes: [],
      reviewedSlotHashes: {},
      plan: null,
      planHash: null,
      issueResolutions: [],
    };
  }
  actor(task: Task): DesignActor {
    ensure(
      task.sessionId && task.inputHash,
      "PROJECT_ACTOR_UNBOUND",
      "Artefakt-/Planhandlung benötigt gespeicherte Sitzung und Originalinput.",
      422,
    );
    return {
      taskId: task.id,
      inputHash: task.inputHash,
      roleId: task.roleId,
      sessionId: task.sessionId,
    };
  }
  reserveSkeleton(workflow: ProjectWorkflow): ArtifactRevision | null {
    return (
      this.projectHeads(workflow).find(
        (revision) => revision.content.kind === "set_skeleton",
      ) ?? null
    );
  }
  startedGlobalReview(state: State, workflow: ProjectWorkflow): boolean {
    return state.tasks.some(
      (task) =>
        task.runId === workflow.runId &&
        task.roleId === "set-reviewer" &&
        task.workflow?.targetIds.length === 0 &&
        ["running", "submitted", "accepted"].includes(task.status),
    );
  }
  validateReserveSource(
    workflow: ProjectWorkflow,
    program: WorkReserveProgram,
  ): void {
    const project = this.projects.getProject(workflow.projectId);
    const skeleton = this.reserveSkeleton(workflow);
    ensure(
      skeleton?.content.kind === "set_skeleton" &&
        program.binding.projectId === project.id &&
        program.binding.setBriefHash === project.binding.setBriefHash &&
        program.binding.sourceRevision === project.binding.sourceRevision &&
        program.binding.skeletonRevisionId === skeleton.id &&
        program.binding.skeletonHash === skeleton.hash &&
        program.binding.templateHash === reserveDigest(reserveTemplates) &&
        Object.entries(program.binding.slotHashes).every(([id, slotHash]) => {
          const slot =
            skeleton.content.kind === "set_skeleton"
              ? skeleton.content.slots.find(
                  (slot) => `card:${slot.id}` === id && slot.state === "active",
                )
              : null;
          return slot && hash(JSON.stringify(slot)) === slotHash;
        }),
      "PROJECT_RESERVE_SOURCE_DRIFT",
      "Freigegebener Vorrat gehört nicht mehr zu Brief, Quellen, Setgerüst, Slots oder Templates. Keine stille Neubindung.",
      409,
    );
  }
  ensureWorkReserve(state: State, workflow: ProjectWorkflow): void {
    if (
      workflow.workReserve ||
      workflow.action !== "work" ||
      state.run?.status !== "running"
    )
      return;
    const skeleton = this.reserveSkeleton(workflow);
    if (!skeleton) return;
    if (
      state.tasks.some(
        (task) =>
          task.runId === workflow.runId && task.workflow?.kind === "structure",
      )
    )
      return;
    const project = this.projects.getProject(workflow.projectId);
    const occupied = new Set(Object.keys(project.artifactHeads));
    for (const task of state.tasks.filter(
      (task) =>
        task.runId === workflow.runId &&
        designerRoles.includes(task.roleId) &&
        task.status !== "cancelled",
    ))
      for (const id of task.workflow?.targetIds ?? []) occupied.add(id);
    const candidate = reserveCandidate(
      project.id,
      project.binding.setBriefHash,
      project.binding.sourceRevision,
      skeleton,
      occupied,
    );
    // A separate programme is worthwhile only with three independent packages.
    // Once approved, its final one/two packages are still dispatched normally.
    if (!candidate || candidate.packages.length < 3) return;
    const task = this.enqueue(state, {
      roleId: "coordinator",
      cardId: null,
      objective:
        "Prüfe und konkretisiere den vorbereiteten dauerhaften Entwurfsvorrat für sämtliche ausdrücklich gelieferten freien Slots. Vorhandene Aufträge bleiben bestehen. Prüfe Paketbildung, alle drei Designperspektiven und die verbindlichen Fachreviewtemplates. Liefere das vollständig gebundene Programm, keine Kartenregeln und keine Ausführungsfreigabe. Seine gesonderte unabhängige Annahme ist erforderlich.",
      workflow: {
        ...this.workflowTask(workflow, "reserve"),
        reserveCandidate: candidate,
      },
    });
    workflow.workReserve = {
      authorTaskId: task.id,
      status: "preparing",
      program: null,
      programHash: null,
      approval: null,
      dispatches: [],
      releaseAfterRunId: this.startedGlobalReview(state, workflow)
        ? workflow.runId
        : null,
    };
    this.saveWorkflow(workflow);
    this.event(
      "project.reserve_proposed",
      task.id,
      `${candidate.packages.length} explizite Pakete zur unabhängigen Programmprüfung vorbereitet; noch keine Vergabe aus diesem Vorrat.`,
    );
  }
  fillWorkReserve(state: State, workflow: ProjectWorkflow): void {
    const reserve = workflow.workReserve;
    if (
      !reserve ||
      reserve.status !== "approved" ||
      !reserve.program ||
      !reserve.approval ||
      reserve.releaseAfterRunId === workflow.runId ||
      state.run?.status !== "running" ||
      this.startedGlobalReview(state, workflow)
    )
      return;
    const remaining = reserve.program.packages.filter(
      (pack) =>
        !reserve.dispatches.some(
          (dispatch) => dispatch.packageKey === pack.key,
        ),
    );
    // Dispatched packages keep their evidence and completion gates, but an
    // exhausted programme no longer authorizes work against the current source.
    if (!remaining.length) return;
    this.validateReserveSource(workflow, reserve.program);
    const current = state.tasks.filter((task) => task.runId === workflow.runId);
    if (
      !reserve.dispatches.some((dispatch) => dispatch.runId === workflow.runId)
    ) {
      state.run.limits.maxTasks = Math.max(
        state.run.limits.maxTasks,
        current.length +
          remaining.length * reserveTemplates.taskAllowancePerPackage +
          16,
      );
    }
    let open = reserve.dispatches.filter(
      (dispatch) =>
        dispatch.runId === workflow.runId &&
        !this.reservePackageComplete(state, dispatch.taskIds),
    ).length;
    for (const author of current.filter(
      (task) =>
        designerRoles.includes(task.roleId) &&
        !task.workflow?.reservePackageKey &&
        task.status !== "cancelled",
    )) {
      const experts = current.filter(
        (task) =>
          cardReviewRoles.some((role) => role === task.roleId) &&
          task.dependsOn.includes(author.id),
      );
      if (
        author.status !== "accepted" ||
        experts.some((task) => task.status !== "accepted")
      )
        open++;
    }
    const project = this.projects.getProject(workflow.projectId);
    for (const pack of remaining) {
      if (open >= reserveTemplates.maxOpenPackages) break;
      ensure(
        pack.targetIds.every(
          (id) =>
            !project.artifactHeads[id] &&
            !current.some(
              (task) =>
                designerRoles.includes(task.roleId) &&
                task.status !== "cancelled" &&
                task.workflow?.targetIds.includes(id),
            ),
        ),
        "PROJECT_RESERVE_TARGET_COLLISION",
        "Ein Vorratspaket darf keinen belegten Head oder bereits vergebenen Zielplatz nochmals beanspruchen.",
        409,
      );
      const context = this.projectPlanContext(state, workflow);
      const assessed = assessProjectPlan(
        {
          kind: "work_plan",
          plan: { binding: context.binding, tasks: reservePackageTasks(pack) },
        },
        context,
      );
      const ids = new Map<string, string>();
      for (const key of assessed.order) {
        const planned = assessed.plan.tasks.find((task) => task.key === key)!;
        const task = this.enqueue(state, {
          roleId: planned.roleId,
          cardId: planned.targetIds.length === 1 ? planned.targetIds[0] : null,
          objective: `${planned.objective}\nPrüfkriterien:\n${planned.acceptanceCriteria.map((criterion) => `- ${criterion}`).join("\n")}`,
          dependsOn: planned.dependsOn.map((key) => ids.get(key)!),
          workflow: {
            ...this.workflowTask(
              workflow,
              designerRoles.includes(planned.roleId) ? "design" : "review",
              [...planned.targetIds],
            ),
            reservePackageKey: `${reserve.programHash}:${pack.key}`,
          },
        });
        ids.set(key, task.id);
        current.push(task);
      }
      reserve.dispatches.push({
        packageKey: pack.key,
        runId: workflow.runId,
        taskIds: [...ids.values()],
      });
      this.event(
        "project.reserve_dispatched",
        reserve.authorTaskId,
        `${pack.key}: ${pack.roleId}, Targets ${pack.targetIds.join(", ")}; ausdrücklich angenommenes Programm ${reserve.programHash}.`,
      );
      open++;
    }
    this.saveWorkflow(workflow);
  }
  globalReviewReady(
    state: State,
    workflow: ProjectWorkflow,
    task: Task,
  ): boolean {
    if (
      task.roleId !== "set-reviewer" ||
      !task.workflow ||
      task.workflow.targetIds.length ||
      workflow.action !== "work"
    )
      return true;
    const reserve = workflow.workReserve;
    if (
      reserve &&
      reserve.releaseAfterRunId !== workflow.runId &&
      (reserve.status === "preparing" ||
        reserve.program?.packages.some(
          (pack) =>
            !reserve.dispatches.some(
              (dispatch) => dispatch.packageKey === pack.key,
            ),
        ))
    )
      return false;
    if (
      reserve?.dispatches.some(
        (dispatch) =>
          dispatch.runId === workflow.runId &&
          !this.reservePackageComplete(state, dispatch.taskIds),
      )
    )
      return false;
    return state.tasks
      .filter(
        (other) =>
          other.runId === workflow.runId &&
          other.id !== task.id &&
          other.roleId !== "set-reviewer" &&
          other.roleId !== "review-acceptance" &&
          other.roleId !== "studio-quality",
      )
      .every((other) => other.status === "accepted");
  }
  ensureProjectSetReview(state: State, workflow: ProjectWorkflow): void {
    if (
      workflow.action !== "work" ||
      state.tasks.some(
        (task) =>
          task.runId === workflow.runId &&
          task.roleId === "set-reviewer" &&
          task.workflow?.projectId === workflow.projectId &&
          task.workflow.targetIds.length === 0 &&
          !obsoleteReview(task),
      )
    )
      return;
    // This is the project's mandatory checkpoint review, not the manual-run
    // macro scheduler. globalReviewReady waits for every assigned expert and
    // reserve package; projectInput then binds the complete current set once.
    this.enqueue(state, {
      roleId: "set-reviewer",
      cardId: null,
      objective:
        "Prüfe den vollständigen aktuellen Projektbestand vor der gemeinsamen Inhaltsübernahme: alle aktiven Slots, kanonischen Karten und aktuellen Vorschläge, DE/EN-Header/-Texte, gezielte Fachreviewabdeckung, Motiv und Funktionskarten, Raritäten, Deckideen, Komplexität und offene Pflichtbefunde. Kontext ist keine Befunderledigung; ausdrücklich bezeugte Entscheidungen benötigen aktuelle Revisionshashes. Keine Engine-, Bild- oder Partiefreigabe behaupten.",
      workflow: this.workflowTask(workflow, "review"),
    });
  }
  reservePackageComplete(state: State, taskIds: string[]): boolean {
    return taskIds.every((id) => {
      const task = state.tasks.find((task) => task.id === id);
      return (
        task?.status === "accepted" &&
        (!cardReviewRoles.some((role) => role === task.roleId) ||
          task.result?.verdict === "pass")
      );
    });
  }
  readReserveReturn(
    state: State,
    task: Task,
    result: WorkerOutput["result"],
    workflow: ProjectWorkflow,
  ): void {
    const meta = task.workflow!;
    delete meta.reserveReturn;
    if (result.verdict !== "revise") return;
    ensure(
      result.proposal,
      "PROJECT_RESERVE_REWORK_INVALID",
      "Revise benötigt die ausdrücklich gebundene Inhaltsrückgabe in proposal.body.",
      422,
    );
    let value: unknown;
    try {
      value = JSON.parse(result.proposal.body);
    } catch {
      throw new StudioError(
        "PROJECT_RESERVE_REWORK_INVALID",
        "Inhaltsrückgabe ist kein gültiges JSON.",
        422,
      );
    }
    ensure(
      value && typeof value === "object" && !Array.isArray(value),
      "PROJECT_RESERVE_REWORK_INVALID",
      "Inhaltsrückgabe benötigt eine Objekthülle.",
      422,
    );
    const data = value as Record<string, unknown>;
    ensure(
      Object.keys(data).sort().join("|") === "kind|reason|revisions" &&
        data.kind === "design_revision_returns" &&
        Array.isArray(data.revisions) &&
        typeof data.reason === "string" &&
        data.reason.trim().length > 0 &&
        data.reason.length <= 6000,
      "PROJECT_RESERVE_REWORK_INVALID",
      "Explizite gebundene Revisionsrückgabe und konkreter Grund fehlen.",
      422,
    );
    const author = state.tasks.find(
      (other) =>
        other.runId === task.runId &&
        other.workflow?.kind === "design" &&
        other.workflow.reservePackageKey === meta.reservePackageKey,
    );
    ensure(
      author?.status === "accepted",
      "PROJECT_RESERVE_REWORK_BINDING",
      "Rückgabe benötigt die tatsächlich geprüfte angenommene Autorenfassung.",
      409,
    );
    const revisions = author.workflow!.proposedRevisionIds.map((id) =>
      this.projects.getArtifactRevision(id),
    );
    ensure(
      data.revisions.length === revisions.length &&
        new Set(data.revisions.map((item) => item?.revisionId)).size ===
          revisions.length,
      "PROJECT_RESERVE_REWORK_BINDING",
      "Rückgabe muss genau die geprüften Paketrevisionen binden.",
      409,
    );
    for (const item of data.revisions) {
      const revision = revisions.find(
        (revision) => revision.id === item?.revisionId,
      );
      ensure(
        item &&
          typeof item === "object" &&
          Object.keys(item).sort().join("|") ===
            "authorInputHash|revisionHash|revisionId" &&
          revision &&
          revision.hash === item.revisionHash &&
          revision.author.inputHash === item.authorInputHash &&
          meta.reviewedRevisionHashes.includes(revision.hash) &&
          meta.targetIds.includes(revision.artifactId),
        "PROJECT_RESERVE_REWORK_BINDING",
        "Rückgabe verweist auf fremde oder ungeprüfte Autoren-/Revisionshashes.",
        409,
      );
    }
    meta.reserveReturn = {
      revisions: data.revisions as NonNullable<
        WorkflowTask["reserveReturn"]
      >["revisions"],
      reason: data.reason,
    };
  }
  resolveReserveFeedback(state: State, workflow: ProjectWorkflow): void {
    const reserve = workflow.workReserve;
    if (!reserve || reserve.status !== "approved") return;
    reserve.holds ??= {};
    for (const dispatch of reserve.dispatches.filter(
      (dispatch) => dispatch.runId === workflow.runId,
    )) {
      const tasks = dispatch.taskIds.map((id) => this.findTask(state, id));
      const author = tasks.find((task) => task.workflow?.kind === "design")!;
      const experts = tasks.filter((task) =>
        cardReviewRoles.some((role) => role === task.roleId),
      );
      if (
        author.status !== "accepted" ||
        !experts.every((task) => task.status === "accepted")
      )
        continue;
      const missing = experts.filter(
        (task) => !["pass", "revise"].includes(task.result?.verdict ?? ""),
      );
      if (missing.length) {
        const reason = `${dispatch.packageKey}: fehlende Prüfgrundlage bei ${missing.map((task) => task.roleId).join(", ")}. ${missing.map((task) => task.result?.summary).join(" ")}`;
        if (reserve.holds[dispatch.packageKey] !== reason)
          this.event("project.reserve_held", author.id, reason);
        reserve.holds[dispatch.packageKey] = reason;
        state.run!.reason = `Lokaler Nachweisblock im Arbeitsvorrat: ${reason} Andere freigegebene Pakete dürfen weiterarbeiten.`;
        continue;
      }
      delete reserve.holds[dispatch.packageKey];
      const returned = experts.find(
        (task) => task.result?.verdict === "revise",
      );
      if (!returned) continue;
      ensure(
        returned.workflow?.reserveReturn,
        "PROJECT_RESERVE_REWORK_BINDING",
        "Angenommenes revise besitzt keine ausdrückliche Inhaltsrückgabe.",
        409,
      );
      const request = returned.workflow.reserveReturn;
      const decisions = request.revisions.map((revision) => ({
        kind: "design_revision_commit" as const,
        revisionId: revision.revisionId,
        revisionHash: revision.revisionHash,
        authorInputHash: revision.authorInputHash,
        reviewer: this.actor(returned),
        decision: "return" as const,
        reason: request.reason,
      }));
      this.projects.applyDesignDecisions(
        workflow.projectId,
        this.projects.getProject(workflow.projectId).setRevision,
        decisions,
      );
      const feedback = experts
        .map(
          (task) =>
            `${task.roleId}: ${task.result!.summary}\n${task.result!.nextStep}`,
        )
        .join("\n\n");
      this.returnProjectAuthor(state, author, workflow, feedback);
      for (const expert of experts) delete expert.workflow!.reserveReturn;
      this.event(
        "project.reserve_rework_requested",
        author.id,
        `Unabhängig angenommene ausdrückliche Inhaltsrückgabe aus ${returned.id}; dasselbe Autorenpaket erhält Vorrang.`,
      );
    }
    if (
      !Object.keys(reserve.holds).length &&
      state.run?.reason?.startsWith("Lokaler Nachweisblock im Arbeitsvorrat:")
    )
      state.run.reason = null;
  }
  taskDispatchPriority(task: Task): number {
    if (
      task.workflow?.kind === "design" &&
      (task.workflow.predecessorRevisionIds.length || task.reviewFeedback)
    )
      return 0;
    if (task.roleId === "review-acceptance") return 1;
    if (cardReviewRoles.some((role) => role === task.roleId)) return 2;
    if (task.workflow?.kind === "reserve") return 3;
    if (task.roleId === "set-reviewer") return 5;
    return 4;
  }
  projectAttention(
    state: State,
    workflow: ProjectWorkflow,
    reason: string,
  ): void {
    if (!["paused", "cancelled"].includes(workflow.status))
      workflow.status = "attention";
    workflow.reason = reason;
    if (state.run?.id === workflow.runId && state.run.status !== "cancelled") {
      this.chargeTime(state);
      state.run.status = workflow.status === "paused" ? "paused" : "attention";
      state.run.reason = reason;
    }
    this.saveWorkflow(workflow);
    this.event("project.attention", null, reason);
  }
  createProject(state: State, payload: Record<string, unknown>): void {
    const existing = this.workflow();
    ensure(
      !existing || ["cancelled", "design_ready"].includes(existing.status),
      "PROJECT_EXISTS",
      "Ein offener Setauftrag besitzt den Arbeitsbereich bereits.",
      409,
    );
    ensure(
      this.designDefaults &&
        this.designDefaults.hash === hash(this.designDefaults.body) &&
        this.designDefaults.sourcePath,
      "PROJECT_DEFAULTS_MISSING",
      "Führende Designvorgaben fehlen oder widersprechen ihrem Hash.",
      409,
    );
    ensure(
      [
        ...designerRoles,
        ...cardReviewRoles,
        "coordinator",
        "set-reviewer",
        "review-acceptance",
      ].every((id) =>
        state.roles.some((role) => role.id === id && role.executable),
      ),
      "PROJECT_ROLE_UNAVAILABLE",
      "Setauftrag benötigt die drei Designer, Regeln/Namen/theoretische Balance, Koordination, Gesamtprüfung und unabhängige Annahme als ausführbare Rollen.",
      409,
    );
    const target = this.projectTarget;
    ensure(
      target &&
        target.setBriefHash === this.bundle.setBrief.hash &&
        Number.isSafeInteger(target.preferred) &&
        Number.isSafeInteger(target.min) &&
        Number.isSafeInteger(target.max) &&
        target.min >= 1 &&
        target.min <= target.preferred &&
        target.preferred <= target.max,
      "PROJECT_TARGET_UNBOUND",
      "Setumfang benötigt die exakt gebundene Ownerfestlegung aus dem aktuellen Setbrief.",
      409,
    );
    ensure(
      !state.run ||
        ["review_ready", "attention", "cancelled"].includes(state.run.status),
      "RUN_NOT_CLOSED",
      "Die bestehende Runde muss vor dem Setauftrag einen Checkpoint erreichen.",
      409,
    );
    ensure(
      !state.tasks.some(
        (task) =>
          task.runId === state.run?.id &&
          ["queued", "running"].includes(task.status),
      ),
      "PROJECT_PREVIOUS_WORK_ACTIVE",
      "Vor der Projektanlage bestehende vorgemerkte/laufende Arbeit auslaufen lassen oder ausdrücklich abbrechen.",
      409,
    );
    const runId = textValue(payload.macroRunId, "Makrogerüst-Runde", 160);
    const sourceRun = [state.run, ...(state.previousRuns ?? [])].find(
      (run) => run?.id === runId,
    );
    ensure(
      sourceRun && sourceRun.status !== "cancelled",
      "PROJECT_MACRO_MISSING",
      "Makrogerüst-Runde ist nicht als angenommene Eingabe verfügbar.",
      409,
    );
    const originalTasks = state.tasks.filter(
      (task) =>
        task.runId === runId &&
        [...designerRoles, "set-reviewer"].includes(task.roleId),
    );
    const chosen = state.tasks.filter(
      (task) =>
        task.runId === runId &&
        task.roleId !== "review-acceptance" &&
        task.acceptance?.decision === "accept" &&
        task.result &&
        (task.status === "accepted" ||
          (task.status === "stale" && task.error?.code === "SOURCE_CHANGED")),
    );
    ensure(
      [...designerRoles, "set-reviewer"].every((role) =>
        chosen.some((task) => task.roleId === role),
      ),
      "PROJECT_MACRO_NOT_ACCEPTED",
      "Makrogerüst benötigt die drei unabhängig angenommenen Designerleistungen und eine globale Setprüfung; inhaltliche Befunde bleiben Pflichtarbeit.",
      409,
    );
    let originalBrief: AgentInput["setBrief"] | null = null;
    for (const task of chosen as Task[]) {
      const reviewer = state.tasks.find(
        (candidate) => candidate.id === task.acceptance!.reviewerTaskId,
      );
      ensure(
        reviewer?.roleId === "review-acceptance" &&
          reviewer.sessionId === task.acceptance!.reviewerSessionId &&
          reviewer.sessionId !== task.sessionId &&
          reviewer.result?.reviewDecisions.some(
            (decision) =>
              decision.taskId === task.id &&
              decision.inputHash === task.inputHash &&
              decision.decision === "accept",
          ),
        "PROJECT_MACRO_PROVENANCE",
        "Makrogerüst besitzt keinen unabhängigen originalgebundenen Annahmenachweis.",
        409,
      );
      const row = this.db
        .prepare("SELECT value FROM inputs WHERE taskId=? AND attempt=?")
        .get(task.id, task.attempt) as { value: string } | undefined;
      ensure(
        row,
        "PROJECT_MACRO_INPUT_MISSING",
        "Originalinput der angenommenen Makroleistung fehlt.",
        409,
      );
      const input = JSON.parse(row.value) as AgentInput;
      ensure(
        input.task.inputHash === task.inputHash &&
          hash(
            JSON.stringify({
              ...input,
              task: { ...input.task, inputHash: "" },
            }),
          ) === task.inputHash &&
          (!originalBrief || originalBrief.hash === input.setBrief.hash),
        "PROJECT_MACRO_PROVENANCE",
        "Makroinputs sind nicht eindeutig an denselben historischen Setbrief und den unveränderten Originalinput gebunden.",
        409,
      );
      originalBrief = input.setBrief;
    }
    ensure(
      chosen.some(
        (task) => task.roleId === "set-reviewer" && task.cardId === null,
      ),
      "PROJECT_MACRO_SET_REVIEW",
      "Makrogerüst benötigt eine globale Setprüfung; revise ist keine Inhaltsfreigabe und wird als Pflichtarbeit übernommen.",
      409,
    );
    const concurrency = payload.concurrency ?? 3;
    ensure(
      Number.isInteger(concurrency) &&
        Number(concurrency) >= 1 &&
        Number(concurrency) <= 6,
      "INVALID_LIMITS",
      "Setauftragsparallelität muss 1 bis 6 betragen.",
    );
    const project = this.projects.createProject(randomUUID(), {
      title: payload.title,
      goal: payload.goal,
      binding: {
        setBriefHash: this.bundle.setBrief.hash,
        defaultsHash: this.designDefaults.hash,
        sourceRevision: this.semanticSourceRevision(),
      },
      allowedKinds: ["theory", "documentation"],
      phase: "structure",
    });
    const workflow: ProjectWorkflow = {
      schemaVersion: 1,
      projectId: project.id,
      status: "paused",
      reason: "Setauftrag angelegt; ausdrücklicher Start steht aus.",
      sourceRunId: runId,
      runId: "",
      action: "structure",
      concurrency: Number(concurrency),
      targetSlots: target.preferred,
      slotRange: { min: target.min, max: target.max },
      macroEvidence: {
        historical: true,
        runId,
        setBrief: originalBrief!,
        tasks: (chosen as Task[]).map((task) => ({
          id: task.id,
          roleId: task.roleId,
          inputHash: task.inputHash,
          result: task.result!,
          acceptance: task.acceptance,
        })),
      },
      pendingDecisions: [],
      acceptedPlan: null,
      issues: [],
      roundBaselineDigest: null,
    };
    for (const task of chosen) this.collectProjectIssues(workflow, task);
    this.newProjectRound(state, workflow, "structure");
    this.enqueue(state, {
      roleId: "coordinator",
      cardId: null,
      objective:
        "Überführe das historisch angenommene Makrogerüst in einen kompakten stabilen Slotbestand. Gleiche Originalannahmen ausdrücklich mit aktuellem Setbrief und Designvorgaben ab. Keine vollständigen Kartenregeln in diesem Auftrag.",
      workflow: this.workflowTask(workflow, "structure"),
    });
    this.saveWorkflow(workflow);
    this.event(
      "project.created",
      null,
      "Dauerhafter Setauftrag mit historisch gebundenem Makrogerüst angelegt; Entwurfsumfang bleibt design_only.",
    );
  }
  newProjectRound(
    state: State,
    workflow: ProjectWorkflow,
    action: ProjectAction,
    id: string = randomUUID(),
  ): void {
    if (state.run) {
      state.previousRuns ??= [];
      state.previousRuns.push(structuredClone(state.run));
    }
    state.run = {
      id,
      name: `${this.projects.getProject(workflow.projectId).title.de} · ${action}`,
      status: workflow.status === "active" ? "running" : "ready",
      createdAt: this.iso(),
      startedAt: workflow.status === "active" ? this.iso() : null,
      activeMs: 0,
      limits: {
        concurrency: workflow.concurrency,
        maxTasks: 100,
        maxMinutes: null,
        tokenBudget: null,
      },
      usage: { input: 0, cached: 0, output: 0 },
      reason: null,
    };
    workflow.runId = id;
    workflow.action = action;
    workflow.acceptedPlan = null;
    workflow.roundBaselineDigest =
      action === "work" ? this.projectProgressDigest(state, workflow) : null;
    state.chargedAt = workflow.status === "active" ? this.now() : null;
    this.event(
      "project.round_created",
      null,
      `Kontrollierter Arbeitsblock ${action}; keine Token- oder Tagesgrenze.`,
    );
  }
  projectControl(
    state: State,
    command: string,
    payload: Record<string, unknown>,
  ): void {
    const workflow = this.workflow();
    ensure(
      workflow && state.run?.id === workflow.runId,
      "NO_PROJECT",
      "Kein aktueller Setauftrag vorhanden.",
      409,
    );
    ensure(
      !["cancelled", "design_ready"].includes(workflow.status),
      "PROJECT_STATE",
      "Dieser Setauftrag ist bereits beendet.",
      409,
    );
    if (command === "set_project_concurrency") {
      ensure(
        Number.isInteger(payload.concurrency) &&
          Number(payload.concurrency) >= 1 &&
          Number(payload.concurrency) <= 6,
        "INVALID_LIMITS",
        "Setauftragsparallelität muss 1 bis 6 betragen.",
      );
      workflow.concurrency = Number(payload.concurrency);
      state.run.limits.concurrency = workflow.concurrency;
      this.saveWorkflow(workflow);
      this.event(
        "project.concurrency_changed",
        null,
        `Parallelität auf ${workflow.concurrency} gesetzt; laufende Aufträge dürfen auslaufen.`,
      );
      return;
    }
    if (command === "start_project") {
      ensure(
        ["paused", "attention"].includes(workflow.status),
        "PROJECT_STATE",
        "Nur pausierte oder geklärte Setaufträge können ausdrücklich gestartet werden.",
        409,
      );
      this.resumeProjectReviews(state, workflow);
      // A queued assignment has no new execution yet. The explicit resume
      // adopts current inputs in this same round, without another plan/review
      // cycle merely because process instructions or normal sources changed.
      for (const task of state.tasks.filter(
        (task) => task.runId === workflow.runId && task.status === "queued",
      )) {
        const role = state.roles.find((role) => role.id === task.roleId)!;
        task.sourceRevision = state.sourceRevision;
        task.roleRevision = role.revision;
        task.inputCardHash = this.taskCard(state, task)?.hash ?? null;
        task.sessionId = null;
        if (role.execution)
          task.execution = {
            requested: structuredClone(role.execution),
            observed: null,
          };
        else delete task.execution;
        if (task.leadRetry)
          task.leadRetry = {
            ...task.leadRetry,
            to: {
              attempt: task.attempt + 1,
              sourceRevision: task.sourceRevision,
              roleRevision: task.roleRevision,
              inputCardHash: task.inputCardHash,
            },
          };
      }
      this.supersedeUnplannedSetReview(state, workflow);
      ensure(
        !state.tasks.some(
          (task) =>
            task.runId === workflow.runId &&
            ["failed", "stale", "changes_requested"].includes(task.status) &&
            !localWorkerFailure(task) &&
            !obsoleteReview(task),
        ),
        "PROJECT_TASKS_UNRESOLVED",
        "Fehlgeschlagene oder veraltete Aufträge zuerst konkret klären und ausdrücklich wiederholen.",
        409,
      );
      workflow.status = "active";
      workflow.reason = null;
      if (state.run.status !== "review_ready") state.run.status = "running";
      state.run.startedAt ??= this.iso();
      state.run.reason = null;
      state.chargedAt = this.now();
    } else {
      this.chargeTime(state);
      const cancel = command === "cancel_project";
      workflow.status = cancel ? "cancelled" : "paused";
      workflow.reason =
        payload.reason === undefined
          ? cancel
            ? "Setauftrag ausdrücklich abgebrochen."
            : "Setauftrag pausiert; aktive Arbeit darf auslaufen, keine neue Vergabe."
          : textValue(payload.reason, "Grund", 6000);
      state.run.status = cancel ? "cancelled" : "paused";
      state.run.reason = workflow.reason;
      if (cancel)
        for (const task of state.tasks.filter(
          (task) =>
            task.runId === workflow.runId &&
            ["queued", "running"].includes(task.status),
        )) {
          task.status = "cancelled";
          task.attemptToken = null;
          task.leaseUntil = null;
          task.updatedAt = this.iso();
        }
    }
    this.saveWorkflow(workflow);
    this.event(
      `project.${workflow.status}`,
      null,
      workflow.reason ?? "Setauftrag ausdrücklich gestartet.",
    );
  }
  projectInput(
    state: State,
    task: Task,
    workflow: ProjectWorkflow,
  ): ProjectAgentContext {
    const proposals = this.projectInputProposals(state, workflow, task);
    const artifacts = this.projectHeads(workflow);
    const targets = task.workflow?.targetIds ?? [];
    const currentSlots = this.currentSlotHashes(workflow, proposals);
    const reviewed = new Map(
      artifacts.map((artifact) => [artifact.artifactId, artifact]),
    );
    for (const artifact of proposals)
      reviewed.set(artifact.artifactId, artifact);
    if (
      task.workflow &&
      ["review", "final_review"].includes(task.workflow.kind)
    ) {
      task.workflow.reviewedRevisionHashes = [...reviewed.values()]
        .filter(
          (artifact) =>
            !targets.length || targets.includes(artifact.artifactId),
        )
        .map((artifact) => artifact.hash)
        .sort();
      task.workflow.reviewedSlotHashes = Object.fromEntries(
        [...this.currentSlotHashes(workflow, proposals)].filter(
          ([id]) => !targets.length || targets.includes(id),
        ),
      );
    }
    const accepted = state.tasks.filter(
      (candidate) =>
        candidate.workflow?.projectId === workflow.projectId &&
        this.acceptedProjectTask(candidate),
    );
    return {
      ...(task.workflow?.reserveCandidate
        ? {
            reserveCandidate: {
              program: task.workflow.reserveCandidate,
              templates: reserveTemplates,
            },
          }
        : {}),
      project: this.projects.getProject(workflow.projectId),
      action: workflow.action,
      taskKind:
        task.roleId === "review-acceptance"
          ? "acceptance"
          : task.workflow!.kind,
      targetIds: targets,
      artifacts,
      proposals,
      predecessors: (task.workflow?.predecessorRevisionIds ?? []).map((id) =>
        this.projects.getArtifactRevision(id),
      ),
      issues: workflow.issues.filter((issue) => issue.open),
      issueResolutionScope: {
        resolvableIssueIds: workflow.issues
          .filter((issue) => issue.open && canResolveIssue(task, issue))
          .map((issue) => issue.id),
        contextualIssueIds: workflow.issues
          .filter((issue) => issue.open && !canResolveIssue(task, issue))
          .map((issue) => issue.id),
        rule: "Nur resolvableIssueIds dürfen in diesem Auftrag entschieden werden. targets:[] bedeutet global, unabhängig vom Wortlaut. Kontextuelle Befunde bleiben offen; ein Teilaspekt erlaubt keine Umdeutung oder Erledigung des ganzen Befunds.",
      },
      planning: this.projectPlanContext(state, workflow),
      macroEvidence:
        workflow.action === "structure" || wholeSetInput(targets)
          ? workflow.macroEvidence
          : null,
      reviewTargets: task.reviewOf.map((id) => {
        const target = this.findTask(state, id);
        return {
          taskId: id,
          inputHash: target.inputHash,
          revisionIds: target.workflow?.proposedRevisionIds ?? [],
          planHash: target.workflow?.planHash ?? null,
          reserveProgramHash: target.workflow?.reserveProgramHash ?? null,
        };
      }),
      protocol:
        (task.roleId === "review-acceptance" &&
        task.reviewOf.length === 1 &&
        this.findTask(state, task.reviewOf[0]).workflow?.kind === "reserve"
          ? "Prüfe das exakt gebundene Vorratsprogramm und seine festen Templates in reviewEvidence unabhängig. Neben der eigenen reviewDecisions-Entscheidung liefere proposal.body als JSON {kind:'design_work_reserve_decision',taskId,inputHash,programHash,decision:'commit'|'return'|'block',reason}. Commit nur bei positiver angenommener Prüfleistung und bestandenem Programm; keine Actor-/Sitzungsdaten erfinden. Fehlende Quellen bedeuten block. Die Annahme erlaubt nur die ausdrücklich genannten Designpakete mit ihren verbindlichen Fachreviews, keine Karten-/Engine-/Spiel-/Balancefreigabe."
          : task.workflow?.reservePackageKey &&
              cardReviewRoles.some((role) => role === task.roleId)
            ? "Prüfe die ausdrücklich gebundene neue Autorenfassung dieses Vorratspakets. " +
              reserveTemplates.returnContract
            : protocolFor(
                task.roleId === "review-acceptance"
                  ? "acceptance"
                  : task.workflow!.kind,
                targets,
              )) +
        (task.roleId !== "review-acceptance" &&
        task.workflow!.kind === "planning"
          ? " Jeder gezielte Auftrag bündelt höchstens drei Karten desselben technischen Kartentyps und derselben Seite. Teile typübergreifende Entwürfe und Fachprüfungen in mehrere Aufträge; zusätzliche globale Regel-, Namens- und Balanceprüfungen mit targetIds:[] dürfen Kombinationen oder gemeinsame Leitlinien betrachten. Pro Designpaket bleiben abhängige gezielte Regeln/DEEN-, Namens- und theoretische Balanceprüfungen für alle Kartenziele Pflicht; ein globaler pass ersetzt sie nicht. So bleiben die vollständigen Altset-Vergleichsbestände im Kontext der unabhängig prüfenden Modelle. Dies ist ein technischer Auftragszuschnitt, keine Einschränkung von Setthemen oder Kartenwechselwirkungen."
          : "") +
        (task.roleId !== "review-acceptance" &&
        task.workflow!.kind === "planning"
          ? " Setweite Dokumentziele stehen getrennt unter project.planning.artifactIds. Ein coordinator-Auftrag benennt genau set-skeleton oder set-rules. Der zweisprachige gemeinsame Regelvertrag set-rules benötigt eigene abhängige rules-editor-, naming-editor- und balance-reviewer-Aufträge mit demselben Dokumentziel. Diese Aufträge liefern keine Karten. Eine Vertragsänderung macht bisherige gezielte Fachpässe ungültig; gezielte Nachprüfungen müssen auf die neue gemeinsame Fassung gebunden sein."
          : ""),
      assignmentTarget: {
        preferred: workflow.targetSlots,
        ...workflow.slotRange,
      },
      designDefaults: this.designDefaults!,
      designersUsed: [
        ...new Set(
          accepted
            .filter((candidate) => candidate.workflow!.kind === "design")
            .map((candidate) => candidate.roleId),
        ),
      ],
      reviewCoverage: [...reviewed.values()]
        .filter(
          (artifact) =>
            artifact.content.kind === "card" &&
            currentSlots.has(artifact.artifactId),
        )
        .map((artifact) => ({
          artifactId: artifact.artifactId,
          revisionHash: artifact.hash,
          passedRoles: cardReviewRoles.filter((role) =>
            this.hasCurrentCardReview(
              accepted,
              role,
              artifact,
              currentSlots.get(artifact.artifactId),
            ),
          ),
        })),
    };
  }
  referenceInput(
    task: Task,
    input: AgentInput,
  ): Pick<
    AgentInput,
    "referenceCardIndex" | "referenceCardFacts" | "referenceCardSelection"
  > {
    const corpus = this.referenceCorpus;
    if (!corpus)
      return {
        referenceCardIndex: null,
        referenceCardFacts: null,
        referenceCardSelection: {
          status: "not_configured",
          reason:
            "Gedruckter CardSpec-Korpus ist für diesen Store ausdrücklich nicht konfiguriert; keine Altset-Regel-/Kostenbelege bereitgestellt.",
        },
      };
    if (task.roleId === "review-acceptance")
      return {
        referenceCardIndex: this.referenceIndex,
        referenceCardFacts: null,
        referenceCardSelection: {
          status: "original_review_evidence",
          corpusHash: corpus.hash,
          reason:
            "Ausschließlich exakte ursprüngliche Referenzfelder der Abnahmeziele aus reviewEvidence; keine aktuellen Ersatzfakten.",
        },
      };
    const project = input.project;
    const targetIds = task.workflow?.targetIds ?? [];
    const wholeSet = wholeSetInput(targetIds);
    const skeleton = project?.artifacts.find(
      (artifact) => artifact.content.kind === "set_skeleton",
    )?.content;
    const slots =
      skeleton?.kind === "set_skeleton"
        ? skeleton.slots.filter((slot) => slot.state === "active")
        : [];
    const targetSlots: CardReferenceRequest["targetSlots"] = input.basicDesign
      ? input.basicDesign.scope.targets
          .filter((target) => input.basicDesign!.targetIds.includes(target.id))
          .flatMap((target) => {
            const sketch = (
              input.basicDesign!.approvedDraft ??
              input.basicDesign!.previousDraft
            )?.cards.find((card) => card.targetId === target.id);
            const side = target.side ?? sketch?.side;
            const cardType = target.cardType ?? sketch?.cardType;
            return side && cardType
              ? [{ id: target.id.slice(5), side, cardType }]
              : [];
          })
      : targetIds
          .filter((id) => id.startsWith("card:"))
          .map((id) => {
            const slot = slots.find((slot) => `card:${slot.id}` === id);
            ensure(
              slot,
              "REFERENCE_CARDS_SLOT_UNBOUND",
              `Gedruckte Vergleichstypen benötigen einen gebundenen aktiven Slot: ${id}.`,
              409,
            );
            return { id: slot.id, side: slot.side, cardType: slot.cardType };
          });
    const textSources: { label: string; text: string }[] = [];
    const append = (label: string, value: unknown): void => {
      if (typeof value === "string") {
        if (value.trim()) textSources.push({ label, text: value });
      } else if (Array.isArray(value))
        value.forEach((item, index) => append(`${label}[${index}]`, item));
      else if (value && typeof value === "object")
        for (const [key, item] of Object.entries(value))
          append(`${label}.${key}`, item);
    };
    append("task.objective", task.objective);
    append("task.feedback", input.feedback);
    append("setBrief.body", input.setBrief.body);
    if (
      targetSlots.some((slot) => slot.cardType === "agenda") ||
      input.basicDesign?.scope.targets.some(
        (target) =>
          input.basicDesign!.targetIds.includes(target.id) &&
          target.cardType === null &&
          target.side !== "runner",
      )
    ) {
      append(
        "Agenda-Subtypen: Wechselwirkungen im Kartenpool",
        "Executive Extraction, Genetics-Visionary Acquisition, Artificial Security Directors, Networked Center, Research Bunker, Weapons Depot, Desperate Competitor, Deal with Militech, Hot Tip for WNS, Terrorist Reprisal, Live News Feed.",
      );
    }
    if (input.basicDesign)
      for (const card of input.setOverview)
        append(`setOverview:${card.id}`, card.body);
    for (const card of input.inspirationCards ?? [])
      append(`inspirationCards:${card.id}.body`, card.body);
    if (project) {
      const activeIds = new Set(slots.map((slot) => `card:${slot.id}`));
      append("project.goal", project.project.goal);
      for (const [collection, artifacts] of [
        ["artifacts", project.artifacts],
        ["proposals", project.proposals],
        ["predecessors", project.predecessors],
      ] as const) {
        for (const artifact of artifacts) {
          const content = artifact.content;
          const prefix = `project.${collection}:${artifact.id}`;
          if (content.kind === "card") {
            if (
              wholeSet
                ? activeIds.has(artifact.artifactId) ||
                  collection === "predecessors"
                : targetIds.includes(artifact.artifactId)
            ) {
              append(`${prefix}.texts`, content.texts);
              append(`${prefix}.designNotes`, content.designNotes);
            }
          } else if (content.kind === "set_skeleton")
            for (const slot of content.slots.filter(
              (slot) =>
                slot.state === "active" &&
                (wholeSet || targetIds.includes(`card:${slot.id}`)),
            )) {
              append(`${prefix}.slot:${slot.id}.function`, slot.function);
              append(
                `${prefix}.slot:${slot.id}.complexityTarget`,
                slot.complexityTarget,
              );
              append(`${prefix}.slot:${slot.id}.deckIdeas`, slot.deckIdeas);
            }
          else {
            append(`${prefix}.texts`, content.texts);
            append(`${prefix}.designNotes`, content.designNotes);
          }
        }
      }
      for (const issue of project.issues.filter(
        (issue) =>
          wholeSet ||
          !issue.targets.length ||
          issue.targets.some((id) => targetIds.includes(id)),
      ))
        append(`project.issue:${issue.id}`, issue.message);
      for (const macro of project.macroEvidence?.tasks ?? [])
        append(`project.macro:${macro.id}`, macro.result);
    } else append("card", input.card);
    if (Array.isArray(input.dependencies))
      for (const [index, dependency] of input.dependencies.entries())
        if (dependency && typeof dependency === "object") {
          const value = dependency as { objective?: unknown; result?: unknown };
          append(`dependencies[${index}].objective`, value.objective);
          append(`dependencies[${index}].result`, value.result);
        }
    const selection = selectCardReferences(corpus, {
      targetScope:
        task.basicDesign &&
        ["perspective", "integration"].includes(task.basicDesign.kind)
          ? "basic_design"
          : "focused",
      targetSlots,
      textSources,
    });
    return {
      referenceCardIndex: this.referenceIndex,
      referenceCardFacts: selection.cards,
      referenceCardSelection: {
        status: "selected",
        ...referenceMetadataForInput(selection),
      },
    };
  }
  /** Verify immutable evidence before classifying any new project payload. */
  projectSubmissionClaim(
    state: State,
    task: Task,
    workflow: ProjectWorkflow,
    completedReview = false,
  ): AgentInput {
    const original = (owner: Task): AgentInput => {
      const row = this.db
        .prepare("SELECT value FROM inputs WHERE taskId=? AND attempt=?")
        .get(owner.id, owner.attempt) as { value: string } | undefined;
      ensure(
        row,
        "PROJECT_SUBMISSION_CLAIM_MISSING",
        "Originalclaim fehlt.",
        409,
      );
      let input: AgentInput;
      try {
        input = JSON.parse(row.value) as AgentInput;
      } catch {
        throw new StudioError(
          "PROJECT_SUBMISSION_CLAIM_INVALID",
          "Originalclaim ist kein gültiges JSON.",
          409,
        );
      }
      ensure(
        input.role === owner.roleId &&
          input.task?.id === owner.id &&
          input.task.attempt === owner.attempt &&
          input.task.objective === owner.objective &&
          input.task.inputHash === owner.inputHash &&
          input.task.roleRevision === owner.roleRevision &&
          input.task.sourceRevision === owner.sourceRevision &&
          isDeepStrictEqual(input.task.reviewOf, owner.reviewOf) &&
          Array.isArray(input.dependencies) &&
          isDeepStrictEqual(
            input.dependencies.map((dependency) => dependency.id),
            owner.dependsOn,
          ) &&
          hash(
            JSON.stringify({
              ...input,
              task: { ...input.task, inputHash: "" },
            }),
          ) === owner.inputHash,
        "PROJECT_SUBMISSION_CLAIM_CHANGED",
        "Originalclaim und gebundener Auftrag widersprechen sich.",
        409,
      );
      return input;
    };
    const current = (owner: Task) => {
      ensure(
        (((completedReview || owner !== task) &&
          owner.workflow &&
          owner.result &&
          ["submitted", "accepted"].includes(owner.status)) ||
          (this.sourceRevisionIsCurrent(owner, state.sourceRevision) &&
            state.roles.find((role) => role.id === owner.roleId)?.revision ===
              owner.roleRevision)) &&
          owner.inputCardHash === (this.taskCard(state, owner)?.hash ?? null),
        "INPUT_CHANGED",
        "Quellen-, Rollen- oder Kartenbindung wurde seit dem Claim geändert.",
        409,
      );
      this.actor(owner);
    };
    current(task);
    const input = original(task);
    // Preserve the existing strict obsolete-reader diagnosis before generic
    // dependency checks; this never rebinds a reader to a new target.
    const reviewTargets =
      task.roleId === "review-acceptance"
        ? this.reviewClaimTargets(state, task)
        : undefined;
    const meta = task.workflow!;
    const claimed = input.project;
    const project = this.projects.getProject(workflow.projectId);
    ensure(
      claimed &&
        meta.projectId === workflow.projectId &&
        claimed.project.id === project.id &&
        claimed.taskKind ===
          (task.roleId === "review-acceptance" ? "acceptance" : meta.kind) &&
        isDeepStrictEqual(claimed.targetIds, meta.targetIds) &&
        isDeepStrictEqual(
          claimed.predecessors.map((revision) => revision.id),
          meta.predecessorRevisionIds,
        ) &&
        isDeepStrictEqual(claimed.project.binding, project.binding),
      "PROJECT_SUBMISSION_CLAIM_CHANGED",
      "Projekt-, Target- oder Elternbindung widerspricht dem Originalclaim.",
      409,
    );
    if (meta.kind === "reserve") {
      ensure(
        meta.reserveCandidate &&
          isDeepStrictEqual(
            claimed.reserveCandidate?.program,
            meta.reserveCandidate,
          ),
        "PROJECT_RESERVE_SOURCE_DRIFT",
        "Der ursprüngliche Vorratscandidate wurde geändert.",
        409,
      );
      this.validateReserveSource(workflow, meta.reserveCandidate);
    } else
      ensure(
        completedReview
          ? isDeepStrictEqual(
              claimed.project.artifactHeads,
              project.artifactHeads,
            ) &&
              this.projectReviewMatchesArtifacts(
                task,
                workflow,
                this.projectProposals(state, workflow),
              )
          : meta.baseSetRevision === project.setRevision &&
              claimed.project.setRevision === project.setRevision &&
              isDeepStrictEqual(
                claimed.project.artifactHeads,
                project.artifactHeads,
              ),
        "PROJECT_PARENT_DRIFT",
        "Setrevision oder Elternheads wurden seit dem Claim geändert.",
        409,
      );
    for (const revision of [
      ...claimed.artifacts,
      ...claimed.proposals,
      ...claimed.predecessors,
    ])
      ensure(
        isDeepStrictEqual(
          this.projects.getArtifactRevision(revision.id),
          revision,
        ),
        "PROJECT_SUBMISSION_REVISION_CHANGED",
        "Eine ursprüngliche Artefakt-/Elternrevision wurde geändert.",
        409,
      );
    if (this.projectExpertReview(task)) {
      const reviewed = new Map(
        [...claimed.artifacts, ...claimed.proposals].map((revision) => [
          revision.artifactId,
          revision,
        ]),
      );
      const hashes = [...reviewed.values()]
        .filter(
          (revision) =>
            !claimed.targetIds.length ||
            claimed.targetIds.includes(revision.artifactId),
        )
        .map((revision) => revision.hash)
        .sort();
      const slots = Object.fromEntries(
        [
          ...this.currentSlotHashes(
            workflow,
            claimed.proposals,
            claimed.artifacts,
          ),
        ].filter(
          ([id]) => !claimed.targetIds.length || claimed.targetIds.includes(id),
        ),
      );
      ensure(
        isDeepStrictEqual(meta.reviewedRevisionHashes, hashes) &&
          isDeepStrictEqual(meta.reviewedSlotHashes, slots),
        "PROJECT_SUBMISSION_REVIEW_BINDING_CHANGED",
        "Die Fachprüfung bindet nicht mehr genau ihre ursprünglichen Kartenfassungen und gemeinsamen Regeln.",
        409,
      );
    }
    ensure(
      Array.isArray(input.dependencies),
      "PROJECT_SUBMISSION_CLAIM_INVALID",
      "Ursprüngliche Abhängigkeiten fehlen.",
      409,
    );
    const currentClaimRevisions = new Map(
      [...claimed.artifacts, ...claimed.proposals].map((revision) => [
        revision.id,
        revision,
      ]),
    );
    for (const dependency of input.dependencies as {
      id: string;
      roleId: string;
      inputHash: string;
      result: Task["result"];
    }[]) {
      const owner = this.findTask(state, dependency.id);
      current(owner);
      original(owner);
      ensure(
        ["submitted", "accepted"].includes(owner.status) &&
          owner.roleId === dependency.roleId &&
          owner.inputHash === dependency.inputHash &&
          isDeepStrictEqual(owner.result, dependency.result),
        "PROJECT_SUBMISSION_TARGET_CHANGED",
        "Ein ursprünglich bereitgestelltes Zielresultat wurde geändert.",
        409,
      );
      this.storedResultEvidence(owner, owner.result);
      // Only receipts from this dependency's current input. Historical parent
      // revisions are not rebound to a later attempt of the same task.
      const authored = [...currentClaimRevisions.values()].filter(
        (revision) =>
          revision.author.taskId === owner.id &&
          revision.author.inputHash === owner.inputHash,
      );
      ensure(
        isDeepStrictEqual(
          authored.map((revision) => revision.id).sort(),
          [...(owner.workflow?.proposedRevisionIds ?? [])].sort(),
        ) &&
          authored.every((revision) =>
            isDeepStrictEqual(revision.author, this.actor(owner)),
          ),
        "PROJECT_SUBMISSION_AUTHOR_CHANGED",
        "Ursprüngliche Autorenrevision und aktuelle Rollen-/Input-/Sitzungsbindung widersprechen sich.",
        409,
      );
      if (meta.kind === "review" && authored.length)
        ensure(
          task.roleId !== owner.roleId && task.sessionId !== owner.sessionId,
          "PROJECT_SUBMISSION_AUTHOR_NOT_INDEPENDENT",
          "Fachprüfung und tatsächlich geprüfter Karten-/Gerüstautor benötigen unabhängige Rollen und Sitzungen.",
          409,
        );
    }
    if (meta.kind === "planning") {
      const context = this.projectPlanContext(state, workflow);
      assertWorkPlanContext(context);
      ensure(
        isDeepStrictEqual(context, claimed.planning),
        "PROJECT_SUBMISSION_CONTEXT_CHANGED",
        "Der ursprüngliche Planungs-/Reviewkontext wurde geändert.",
        409,
      );
    }
    if (task.roleId === "review-acceptance") {
      const targets = reviewTargets!;
      for (const reference of claimed.reviewTargets) {
        const owner = targets.get(reference.taskId);
        ensure(
          owner &&
            reference.inputHash === owner.inputHash &&
            isDeepStrictEqual(
              reference.revisionIds,
              owner.workflow?.proposedRevisionIds ?? [],
            ) &&
            reference.planHash === (owner.workflow?.planHash ?? null) &&
            reference.reserveProgramHash ===
              (owner.workflow?.reserveProgramHash ?? null),
          "PROJECT_SUBMISSION_TARGET_CHANGED",
          "Ursprüngliche Inhaltsziele/Plan-/Programmhashes wurden geändert.",
          409,
        );
        for (const id of reference.revisionIds) {
          const revision = claimed.proposals.find(
            (revision) => revision.id === id,
          );
          ensure(
            revision && isDeepStrictEqual(revision.author, this.actor(owner)),
            "PROJECT_SUBMISSION_REVISION_CHANGED",
            "Originalrevision und Autoren-/Sitzungsnachweis widersprechen sich.",
            409,
          );
        }
        if (owner.workflow?.plan) {
          const source = original(owner);
          ensure(
            source.project,
            "PROJECT_SUBMISSION_SOURCE_INVALID",
            "Ursprünglicher Planungskontext fehlt.",
            409,
          );
          const assessment = assessProjectPlan(
            workPlanEnvelope(owner.result!),
            source.project.planning,
          );
          ensure(
            assessment.planHash === owner.workflow.planHash &&
              isDeepStrictEqual(assessment.plan, owner.workflow.plan.plan),
            "PROJECT_SUBMISSION_SOURCE_INVALID",
            "Gespeicherter Plan widerspricht seinem Originalergebnis.",
            409,
          );
        }
        if (owner.workflow?.reserveProgram) {
          const source = original(owner);
          ensure(
            owner.workflow.reserveCandidate &&
              isDeepStrictEqual(
                source.project?.reserveCandidate?.program,
                owner.workflow.reserveCandidate,
              ) &&
              reserveDigest(owner.workflow.reserveProgram) ===
                reference.reserveProgramHash,
            "PROJECT_SUBMISSION_SOURCE_INVALID",
            "Gespeichertes Vorratsprogramm widerspricht seiner Originalbindung.",
            409,
          );
          this.validateReserveSource(workflow, owner.workflow.reserveCandidate);
        }
      }
      ensure(
        claimed.reviewTargets.length === targets.size &&
          new Set(claimed.reviewTargets.map((target) => target.taskId)).size ===
            targets.size,
        "PROJECT_SUBMISSION_TARGET_CHANGED",
        "Ursprüngliche Inhaltszielmenge wurde geändert.",
        409,
      );
    }
    return input;
  }
  finishProjectAuthor(
    state: State,
    task: Task,
    result: WorkerOutput["result"],
    workflow: ProjectWorkflow,
  ): void {
    return projectAcceptance.finishProjectAuthor(
      this,
      state,
      task,
      result,
      workflow,
    );
  }
  finishProjectAcceptance(
    state: State,
    reviewer: Task,
    output: WorkerOutput["result"],
    workflow: ProjectWorkflow,
  ): void {
    return projectAcceptance.finishProjectAcceptance(
      this,
      state,
      reviewer,
      output,
      workflow,
    );
  }
  finishReserveAcceptance(
    state: State,
    reviewer: Task,
    output: WorkerOutput["result"],
    workflow: ProjectWorkflow,
    targets: Task[],
  ): void {
    return projectAcceptance.finishReserveAcceptance(
      this,
      state,
      reviewer,
      output,
      workflow,
      targets,
    );
  }
  validSubmissionCount(taskId: string): number {
    return projectAcceptance.validSubmissionCount(this, taskId);
  }
  authorSubmissionCount(taskId: string): number {
    return projectAcceptance.authorSubmissionCount(this, taskId);
  }
  returnProjectAuthor(
    state: State,
    task: Task,
    workflow: ProjectWorkflow,
    reason: string,
  ): void {
    return projectAcceptance.returnProjectAuthor(
      this,
      state,
      task,
      workflow,
      reason,
    );
  }
  collectProjectIssues(workflow: ProjectWorkflow, task: Task): void {
    return projectAcceptance.collectProjectIssues(workflow, task);
  }
  validateIssueResolutions(
    task: Task,
    workflow: ProjectWorkflow,
    verdict = task.result?.verdict,
  ): void {
    return projectAcceptance.validateIssueResolutions(task, workflow, verdict);
  }
  applyIssueResolutions(workflow: ProjectWorkflow, task: Task): void {
    return projectAcceptance.applyIssueResolutions(this, workflow, task);
  }
  projectReadyForFinal(
    state: State,
    workflow: ProjectWorkflow,
    allowGlobalIssues = false,
  ): boolean {
    return projectAcceptance.projectReadyForFinal(
      this,
      state,
      workflow,
      allowGlobalIssues,
    );
  }
  projectProgressDigest(state: State, workflow: ProjectWorkflow): string {
    return projectAcceptance.projectProgressDigest(this, state, workflow);
  }
  /** One durable transition in the existing owner transaction; no second loop.
   * Checkpoint reservation, next Run and Tasks either commit together or not at all. */
  advanceProject(): boolean {
    const run = this.readMeta<State>("state")?.run;
    if (run?.assessment && run.status === "running") return false;
    const basic = this.basicDesignForRun(run?.id);
    if (
      (basic && basic.runId === run?.id) ||
      this.basicDesignState().sessions.some((session) =>
        ["designing", "elaborating", "producing"].includes(session.status),
      ) ||
      (run?.status === "review_ready" &&
        this.workflow()?.status !== "active" &&
        this.basicDesignState().sessions.some(
          (order) =>
            order.resumeRequested ||
            ["queued", "design_queued"].includes(order.status),
        ))
    )
      return this.advanceBasicDesign();
    try {
      return this.transaction((state) => {
        const workflow = this.workflow();
        if (!workflow || workflow.status !== "active") return false;
        ensure(
          state.run?.id === workflow.runId,
          "PROJECT_RUN_DRIFT",
          "Setauftrag und aktuelle Runde widersprechen sich.",
          409,
        );
        if (state.run.status === "attention") {
          this.projectAttention(
            state,
            workflow,
            state.run.reason ?? "Runde benötigt konkrete Klärung.",
          );
          return true;
        }
        if (state.run.status === "paused") {
          workflow.status = "paused";
          workflow.reason = state.run.reason;
          this.saveWorkflow(workflow);
          return true;
        }
        if (workflow.action === "work" && state.run.status === "running") {
          this.ensureProjectSetReview(state, workflow);
          this.ensureWorkReserve(state, workflow);
          this.fillWorkReserve(state, workflow);
        }
        if (state.run.status !== "review_ready") return false;
        const tasks = state.tasks.filter(
          (task) =>
            task.runId === workflow.runId &&
            task.roleId !== "review-acceptance" &&
            !obsoleteReview(task),
        );
        ensure(
          tasks.length && tasks.every((task) => this.acceptedProjectTask(task)),
          "PROJECT_INDEPENDENT_REVIEW_MISSING",
          "Folgerunden benötigen übernommene Autorenleistungen und gültige unabhängige Fachprüfungen.",
          409,
        );
        if (workflow.action === "planning") {
          const accepted = workflow.acceptedPlan;
          ensure(
            accepted,
            "PROJECT_PLAN_NOT_COMMITTED",
            "Planleistung wurde angenommen, aber Planinhalt nicht unabhängig übernommen.",
            409,
          );
          const context = this.projectPlanContext(state, workflow);
          const assessment = assessProjectPlan(accepted.envelope, context);
          ensure(
            accepted.ownerReviewStateHash ===
              this.projectReviewDigest(workflow) &&
              accepted.proof.planHash === assessment.planHash,
            "PROJECT_PLAN_PARENT_DRIFT",
            "Fachlicher Stand hat sich seit unabhängiger Planannahme verändert.",
            409,
          );
          const reservation = this.projects.recordCheckpoint(
            workflow.projectId,
            {
              checkpointId: workflow.runId,
              expectedSetRevision: this.projects.getProject(workflow.projectId)
                .setRevision,
              ownerReviewStateHash: accepted.ownerReviewStateHash,
              plan: accepted.envelope.plan,
              independentlyAcceptedPlan: accepted.proof,
            },
            { roles: context.roles, capabilities: context.capabilities },
          );
          const envelope = accepted.envelope;
          this.newProjectRound(
            state,
            workflow,
            "work",
            reservation.checkpoint.nextRoundId,
          );
          const ids = new Map<string, string>();
          for (const key of assessment.order) {
            const planned = envelope.plan.tasks.find(
              (task) => task.key === key,
            )!;
            const kind: WorkflowTask["kind"] = designerRoles.includes(
              planned.roleId,
            )
              ? "design"
              : planned.roleId === "coordinator"
                ? "structure"
                : "review";
            const task = this.enqueue(state, {
              roleId: planned.roleId,
              cardId:
                planned.targetIds.length === 1 &&
                planned.targetIds[0]!.startsWith("card:")
                  ? planned.targetIds[0]
                  : null,
              objective: `${planned.objective}\nPrüfkriterien:\n${planned.acceptanceCriteria.map((criterion) => `- ${criterion}`).join("\n")}`,
              dependsOn: planned.dependsOn.map((key) => ids.get(key)!),
              workflow: this.workflowTask(
                workflow,
                kind,
                targetsFor(envelope, key),
              ),
            });
            ids.set(key, task.id);
          }
          this.ensureProjectSetReview(state, workflow);
          this.saveWorkflow(workflow);
          return true;
        }
        // This work block has already had a full independent set review.
        // Capture it while its original set revision and proposals are current;
        // after committing, compare the actual heads rather than a phase name.
        const completedSetReview =
          workflow.action === "work"
            ? tasks.find(
                (task) =>
                  task.result?.verdict === "pass" &&
                  this.sourceRevisionIsCurrent(task, state.sourceRevision) &&
                  this.projectSetReviewIsCurrent(state, task, workflow),
              )
            : undefined;
        const proposed = tasks.flatMap(
          (task) => task.workflow?.proposedRevisionIds ?? [],
        );
        ensure(
          proposed.length === workflow.pendingDecisions.length &&
            proposed.every((id) =>
              workflow.pendingDecisions.some(
                (decision) =>
                  decision.revisionId === id && decision.decision === "commit",
              ),
            ),
          "PROJECT_CONTENT_NOT_COMMITTED",
          "Checkpoint benötigt die ausdrücklich angenommene aktuelle Inhaltsfassung jedes Artefakts.",
          409,
        );
        if (workflow.pendingDecisions.length)
          this.projects.applyDesignDecisions(
            workflow.projectId,
            this.projects.getProject(workflow.projectId).setRevision,
            workflow.pendingDecisions,
          );
        workflow.pendingDecisions = [];
        for (const task of tasks) this.collectProjectIssues(workflow, task);
        const issueTasks = tasks.filter(
          (task) => task.workflow!.issueResolutions.length,
        );
        const issueIds = issueTasks.flatMap((task) =>
          task.workflow!.issueResolutions.map(
            (resolution) => resolution.issueId,
          ),
        );
        ensure(
          new Set(issueIds).size === issueIds.length,
          "PROJECT_ISSUE_DECISION_CONFLICT",
          "Ein gemeinsamer Checkpoint kann denselben Befund nicht mehrfach entscheiden.",
          409,
        );
        for (const task of issueTasks)
          this.applyIssueResolutions(workflow, task);
        if (workflow.action === "work")
          ensure(
            workflow.roundBaselineDigest &&
              workflow.roundBaselineDigest !==
                this.projectProgressDigest(state, workflow),
            "PROJECT_NO_SUBSTANTIVE_PROGRESS",
            "Arbeitsblock liefert bei unveränderten Heads/Befunden/benötigten Fachprüfungen keinen fachlichen Fortschritt; keine weitere bezahlte Wiederholungsrunde.",
            409,
          );
        this.saveWorkflow(workflow);
        if (workflow.action === "final_review") {
          const current = this.projects.getProject(workflow.projectId);
          const hashes = this.projectHeads(workflow)
            .map((revision) => revision.hash)
            .sort();
          const review = tasks.find(
            (task) =>
              task.roleId === "set-reviewer" &&
              task.workflow?.kind === "final_review" &&
              task.workflow.baseSetRevision === current.setRevision &&
              JSON.stringify(task.workflow.reviewedRevisionHashes) ===
                JSON.stringify(hashes),
          );
          ensure(
            review,
            "PROJECT_FINAL_REVIEW_STALE",
            "Die vorgelegte Schlussprüfung bindet nicht mehr den aktuellen Setstand und seine Heads; ausdrücklich neu prüfen.",
            409,
          );
          if (
            review?.result?.verdict === "pass" &&
            this.projectReadyForFinal(state, workflow)
          ) {
            workflow.status = "design_ready";
            workflow.reason =
              "Vollständiger theoretischer Setentwurf mit aktueller unabhängiger Gesamtprüfung. Bilder, Engineumsetzung und Partien bleiben offene Fähigkeiten.";
            this.saveWorkflow(workflow);
            this.event("project.design_ready", null, workflow.reason);
            return true;
          }
          if (
            review?.result?.verdict === "pass" &&
            workflow.issues.some((issue) => issue.open)
          ) {
            this.projectAttention(
              state,
              workflow,
              "PROJECT_GLOBAL_ISSUES_OPEN: Gesamtpass ersetzt keine ausdrücklichen bezeugten Lösungsentscheidungen für offene Pflichtbefunde.",
            );
            return true;
          }
        }
        const project = this.projects.getProject(workflow.projectId);
        if (project.phase === "structure")
          this.projects.reviseProject(project.id, project.version, {
            title: project.title,
            goal: project.goal,
            binding: project.binding,
            allowedKinds: project.allowedKinds,
            phase: "cards",
          });
        const reserveRemaining =
          workflow.workReserve?.status === "approved" &&
          workflow.workReserve.program?.packages.some(
            (pack) =>
              !workflow.workReserve!.dispatches.some(
                (dispatch) => dispatch.packageKey === pack.key,
              ),
          );
        if (
          completedSetReview &&
          !reserveRemaining &&
          !workflow.issues.some((issue) => issue.open) &&
          this.projectReadyForFinal(state, workflow) &&
          this.projectSetReviewMatchesArtifacts(completedSetReview, workflow)
        ) {
          workflow.status = "design_ready";
          workflow.reason =
            "Vollständiger theoretischer Setentwurf; die unabhängige Gesamtprüfung dieser unveränderten Fassung liegt bereits vor. Bilder, Engineumsetzung und Partien bleiben eigene Arbeit.";
          this.saveWorkflow(workflow);
          this.event(
            "project.design_ready",
            completedSetReview.id,
            workflow.reason,
          );
        } else if (reserveRemaining) {
          this.newProjectRound(state, workflow, "work");
          this.fillWorkReserve(state, workflow);
          this.ensureProjectSetReview(state, workflow);
        } else if (
          workflow.action !== "final_review" &&
          this.projectReadyForFinal(state, workflow, true)
        ) {
          this.newProjectRound(state, workflow, "final_review");
          this.enqueue(state, {
            roleId: "set-reviewer",
            cardId: null,
            objective:
              "Prüfe abschließend ausschließlich den gesamten aktuellen kanonischen Setbestand: alle aktiven Slots und vollständigen DE/EN-Kartenheader/-texte, Regeln, Namen/Titelregistry, Motiv/Gesamtlinie, Funktionskarten, Raritäten, Deckideen, Komplexität und alle übernommenen offenen Makrobefunde. pass nur bei theoretisch vollständigem konsistentem Entwurf; keine Engine-/Bild-/Partiebehauptung.",
            workflow: this.workflowTask(workflow, "final_review"),
          });
        } else {
          this.newProjectRound(state, workflow, "planning");
          this.enqueue(state, {
            roleId: "coordinator",
            cardId: null,
            objective:
              "Plane die nächste kleine ausführbare Designrunde gegen den NACH Inhaltsübernahme aktuellen Projektstand. Bearbeite fehlende aktive Slots und offene Pflichtbefunde; beteilige alle drei Designerrollen über den Verlauf. Kartenpakete maximal drei mit abhängiger Regel- und Namensprüfung. Bereits vollständige Karten nur bei konkretem Änderungsgrund überarbeiten. Fehlende aktuelle Fachreviews gezielt nachholen. Bilder/Engine/Partien sind nicht verfügbar.",
            workflow: this.workflowTask(workflow, "planning"),
          });
        }
        this.saveWorkflow(workflow);
        return true;
      });
    } catch (error) {
      if (!(error instanceof StudioError)) throw error;
      this.transaction((state) => {
        const workflow = this.workflow();
        if (workflow && workflow.status === "active")
          this.projectAttention(
            state,
            workflow,
            `${error.code}: ${error.message}`,
          );
      });
      return true;
    }
  }
  usageCoverage(tasks: Task[]): UsageCoverage {
    return studioInspection.usageCoverage(this, tasks);
  }
  event(
    type: string,
    taskId: string | null,
    message: string,
    cardId: string | null = null,
  ): void {
    this.db
      .prepare(
        "INSERT INTO events(at,type,taskId,cardId,message) VALUES(?,?,?,?,?)",
      )
      .run(this.iso(), type, taskId, cardId, message);
  }
  transaction<T>(operation: (state: State) => T, bump = true): T {
    return this.ownedTransaction(operation, bump);
  }
  private ownedTransaction<T>(
    operation: (state: State) => T,
    bump: boolean,
    wake = true,
  ): T {
    return this.ownedDatabaseTransaction(() => {
      const saved = this.db
        .prepare("SELECT value FROM meta WHERE key='state'")
        .get() as { value: string } | undefined;
      const state = saved ? (JSON.parse(saved.value) as State) : null;
      ensure(state, "STATE_MISSING", "Studiostand fehlt.", 500);
      const owner = this.readMeta<Owner>("owner");
      ensure(owner, "STATE_MISSING", "Controllerbindung fehlt.", 500);
      // Measure from the lightweight heartbeat before a domain changes run
      // status. Pure clock projections never dirty the persisted state.
      this.projectExecutionLiveness(state, owner);
      const before = JSON.stringify(state);
      const lastEvent = (
        this.db.prepare("SELECT MAX(id) AS id FROM events").get() as {
          id: number | null;
        }
      ).id;
      const result = operation(state);
      if (this.executionRuns(state).some((run) => run.status === "running")) {
        if (state.chargedAt === null) state.chargedAt = this.now();
      } else state.chargedAt = null;
      const nextEvent = (
        this.db.prepare("SELECT MAX(id) AS id FROM events").get() as {
          id: number | null;
        }
      ).id;
      let serialized = JSON.stringify(state);
      const changed = before !== serialized;
      const revisionChanged = bump && (changed || lastEvent !== nextEvent);
      if (revisionChanged) {
        state.revision++;
        serialized = JSON.stringify(state);
      }
      if (changed || revisionChanged)
        this.writeEncodedMeta("state", serialized, wake);
      return result;
    }, "mutation");
  }
  private ownedDatabaseTransaction<T>(
    operation: () => T,
    kind: "mutation" | "heartbeat",
  ): T {
    const started = performance.now();
    let phaseStarted = started;
    type Phase = "lock" | "work" | "commit";
    let phase: Phase = "lock";
    const timings: Partial<Record<Phase, number>> = {};
    const mark = (next: Phase) => {
      const time = performance.now();
      timings[phase] = Math.round(time - phaseStarted);
      phaseStarted = time;
      phase = next;
    };
    let renewedExpiry: number | null = null;
    let committed = false;
    let begun = false;
    try {
      this.db.exec("BEGIN IMMEDIATE");
      begun = true;
      mark("work");
      const owner = this.readMeta<Owner>("owner");
      ensure(
        owner?.generation === this.generation && owner.expiresAt > 0,
        "LOST_CONTROLLER_LEASE",
        "Controller-Lease verloren; Mutation verweigert.",
        409,
      );
      // Expiration lets a successor contend; it does not replace this
      // generation. Reacquire under the writer lock before domain work.
      // A slow COMMIT must not revoke an owner that nobody has replaced.
      if (owner.expiresAt <= this.now()) this.writeMeta("owner", this.owner());
      const result = operation();
      const currentOwner = this.readMeta<Owner>("owner");
      ensure(
        currentOwner?.generation === this.generation,
        "LOST_CONTROLLER_LEASE",
        "Controllerbindung während der Transaktion geändert.",
        409,
      );
      // The write lock fences successors. Stamp liveness after the potentially
      // large data write, preserving an explicit close's released owner.
      if (currentOwner.expiresAt !== 0) {
        const renewed = this.owner();
        renewedExpiry = renewed.expiresAt;
        this.writeMeta("owner", renewed);
      }
      mark("commit");
      this.db.exec("COMMIT");
      timings.commit = Math.round(performance.now() - phaseStarted);
      committed = true;
      return result;
    } catch (error) {
      if (begun && this.db.isTransaction) this.db.exec("ROLLBACK");
      throw error;
    } finally {
      const durationMs = Math.round(performance.now() - started);
      if (durationMs >= 1000) {
        if (timings[phase] === undefined)
          timings[phase] = Math.round(performance.now() - phaseStarted);
        console.error(
          JSON.stringify({
            code: "STUDIO_SYNC_TRANSACTION_SLOW",
            pid: this.pid,
            durationMs,
            kind,
            timings,
            committed,
            leaseRemainingMsAfterCommit:
              committed && renewedExpiry !== null
                ? renewedExpiry - this.now()
                : null,
            callsite: new Error().stack?.split("\n").slice(1, 5),
            heapUsed: process.memoryUsage().heapUsed,
          }),
        );
      }
    }
  }
  private exclusiveReview(state: State) {
    return (
      !!state.run?.assessment &&
      state.run.status === "running" &&
      !(state.previousRuns ?? []).some((run) => run.status === "running")
    );
  }
  /** Internal execution state; no card, project or history projections. */
  executionState(): Pick<Snapshot, "revision" | "run" | "tasks"> & {
    running: boolean;
    exclusiveReview: boolean;
  } {
    const state = this.readMeta<State>("state");
    const owner = this.readMeta<Owner>("owner");
    ensure(state && owner, "STATE_MISSING", "Studiostand fehlt.", 500);
    this.projectExecutionLiveness(state, owner);
    return {
      revision: state.revision,
      run: state.run,
      tasks: state.tasks,
      running: this.executionRuns(state).some((r) => r.status === "running"),
      exclusiveReview: this.exclusiveReview(state),
    };
  }
  workspace() {
    return workspace(this);
  }
  archive(kind: string | null, page: number) {
    return archive(this.basicDesignState(), kind, page);
  }
  designOptions() {
    return designOptions(this);
  }
  snapshot(): Snapshot {
    const state = this.readMeta<State>("state");
    const owner = this.readMeta<Owner>("owner");
    const basicData = this.basicDesignState();
    ensure(state && owner, "STATE_MISSING", "Studiostand fehlt.", 500);
    this.projectExecutionLiveness(state, owner);
    const events = this.db
      .prepare("SELECT * FROM events ORDER BY id DESC LIMIT 200")
      .all() as StudioEvent[];
    const visibleRuns = new Set([
      state.run?.id,
      ...basicData.sessions
        .filter((session) =>
          [
            "designing",
            "elaborating",
            "producing",
            "paused",
            "attention",
          ].includes(session.status),
        )
        .map((session) => session.runId),
    ]);
    return {
      basicDesign:
        basicData.sessions.find(
          (session) => session.id === basicData.currentId,
        ) ?? null,
      basicDesignCards: basicData.cards ?? [],
      productionPaused: !!basicData.productionPaused,
      sharedCheckFailures: sharedCheckFailures(basicData, state.tasks),
      productionControlHash: this.productionControlHash(basicData),
      productionWorkerModels: [1, 2, 3].flatMap((slot) => {
        const latest = state.tasks
          .filter(
            (t) => t.productionWorkerSlot === slot && t.execution?.observed,
          )
          .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))[0];
        return latest?.execution?.observed
          ? [
              {
                slot,
                observed: latest.execution.observed,
                at: latest.updatedAt,
              },
            ]
          : [];
      }),
      basicDesignOrders: basicData.sessions.map((session) => ({
        ...session,
        controlHash: basicDesignControlHash(session),
      })),
      basicDesignNeedsReconciliation: basicData.cards === undefined,
      ...(this.readMeta<string>("production-stall")
        ? { productionStall: this.readMeta<string>("production-stall")! }
        : {}),
      sharedProductionOwnerTaskId: this.readMeta<string>(
        "shared-production-owner",
      ),
      setProject: this.projectSnapshot(),
      usageCoverage: this.usageCoverage(
        state.tasks.filter((task) => task.runId === state.run?.id),
      ),
      recommendations: reviewRecommendations(state),
      previousRuns: state.previousRuns ?? [],
      revision: state.revision,
      serverTime: this.iso(),
      controller: {
        online: owner.expiresAt > this.now(),
        pid: owner.pid,
        generation: owner.generation,
        heartbeatAt: owner.heartbeatAt,
      },
      sourceRepository: this.bundle.repository,
      setBrief: this.bundle.setBrief,
      roles: state.roles.map((role) => ({ ...role, instructions: "" })),
      cards: state.cards.map((card) => {
        const gates = { ...card.gates };
        const current = state.tasks.filter(
          (task) =>
            task.cardId === card.id &&
            task.inputCardHash === card.hash &&
            this.sourceRevisionIsCurrent(task, state.sourceRevision) &&
            ["submitted", "accepted"].includes(task.status) &&
            task.result,
        );
        for (const [key, roleId] of [
          ["rules", "rules-editor"],
          ["names", "naming-editor"],
          ["balance", "balance-reviewer"],
        ] as const) {
          const task = current.filter((task) => task.roleId === roleId).at(-1);
          if (task)
            gates[key] =
              `${task.status === "accepted" ? "Review angenommen" : "Review vorgelegt"} · ${task.result!.verdict}${key === "balance" ? " · keine Spielevidence" : ""}`;
        }
        return { ...card, gates };
      }),
      run: state.run,
      tasks: state.tasks.filter((t) => visibleRuns.has(t.runId)),
      events,
      capabilities: [
        {
          id: "reviews",
          name: "Agentenreviews",
          available: true,
          reason: "Codex SDK, strukturierte Ergebnisse, lesende Fachagenten",
        },
        {
          id: "art",
          name: "Neue Illustrationen",
          available: !!this.production,
          reason: this.production
            ? "Eigene Illustration nach Kartenfreigabe über das native Bildwerkzeug; passende vorhandene Motive werden geprüft und weiterverwendet."
            : "Ausführender Bildpfad in dieser Testumgebung nicht konfiguriert.",
        },
        {
          id: "playtests",
          name: "Partien mit neuen Karten",
          available: false,
          reason: "Kandidaten noch nicht in der Engine implementiert.",
        },
        {
          id: "implementation",
          name: "Autonome Codeänderungen",
          available: !!this.production,
          reason: this.production
            ? "Freigegebene Einzelkarten: isolierter Checkout, tatsächliche Tests, lokale Codeübernahme und DE/EN-Kartenlayout."
            : "Ausführender Kartenpfad in dieser Testumgebung nicht konfiguriert.",
        },
      ],
    };
  }
  runDetail(id: string): RunDetail {
    return studioInspection.runDetail(this, id);
  }
  /** Read model only: no historical input/brief/usage packages on card refresh. */
  projectCardReviews(projectId: string): Task[] {
    return studioInspection.projectCardReviews(this, projectId);
  }
  limits(value: unknown): Limits {
    return studioInspection.limits(value);
  }
  command(input: Command): number {
    return this.commandResult(input).revision;
  }

  commandResult(input: Command): CommandResult {
    ensure(
      input && typeof input === "object",
      "INVALID_COMMAND",
      "Befehl fehlt.",
    );
    const key = textValue(input.idempotencyKey, "Befehlskennung", 160);
    const signature = hash(
      JSON.stringify({ command: input.command, payload: input.payload }),
    );
    const previous = this.db
      .prepare("SELECT signature,revision FROM commands WHERE id=?")
      .get(key) as { signature: string; revision: number } | undefined;
    if (previous) {
      ensure(
        previous.signature === signature,
        "IDEMPOTENCY_CONFLICT",
        "Befehlskennung mit anderem Inhalt wiederverwendet.",
        409,
      );
      return { revision: previous.revision, replayed: true };
    }
    let cardApproval: CommandResult["cardApproval"];
    const recordCommand = this.db.prepare(
      "INSERT INTO commands(id,signature,revision) VALUES(?,?,?)",
    );
    this.transaction((state) => {
      const p = input.payload;
      ensure(
        p && typeof p === "object" && !Array.isArray(p),
        "INVALID_INPUT",
        "Befehlsdaten fehlen.",
      );
      if (input.command === "start_set_review") {
        startSetReview(this, state, p);
      } else if (
        input.command === "pause_production" ||
        input.command === "resume_production"
      ) {
        const data = this.basicDesignState();
        ensure(
          p.expectedProductionHash === this.productionControlHash(data),
          "PRODUCTION_CONTROL_CHANGED",
          "Auftragsliste geändert. Produktionsstatus erneut prüfen.",
          409,
        );
        this.controlProduction(
          state,
          data,
          input.command === "pause_production",
        );
      } else {
        cardApproval = applyStudioCommand(this, state, input, p, key);
      }
      recordCommand.run(key, signature, state.revision + 1);
    });
    return {
      revision: this.executionState().revision,
      ...(cardApproval ? { cardApproval } : {}),
    };
  }
  findTask(state: State, id: unknown): Task {
    const task = state.tasks.find(
      (t) =>
        t.id === id &&
        (t.runId === state.run?.id ||
          (t.basicDesign &&
            this.basicDesignState().sessions.some(
              (session) =>
                session.id === t.basicDesign!.sessionId &&
                session.runId === t.runId &&
                session.status !== "superseded",
            ))),
    );
    ensure(task, "UNKNOWN_TASK", "Unbekannter Auftrag.");
    return task;
  }
  reviewClaimTargets(state: State, reviewer: Task): Map<string, Task> {
    return workerAcceptance.reviewClaimTargets(this, state, reviewer);
  }
  reviewDecisionTargets(
    state: State,
    reviewer: Task,
    decisions: WorkerOutput["result"]["reviewDecisions"],
  ) {
    return workerAcceptance.reviewDecisionTargets(
      this,
      state,
      reviewer,
      decisions,
    );
  }
  applyAcceptance(
    state: State,
    reviewer: Task,
    decisions: WorkerOutput["result"]["reviewDecisions"],
  ): void {
    return workerAcceptance.applyAcceptance(this, state, reviewer, decisions);
  }
  enqueue(
    state: State,
    p: Record<string, unknown>,
    automaticAcceptance = false,
    run = state.run,
  ): Task {
    ensure(run, "NO_RUN", "Lauf fehlt.");
    ensure(
      !["cancelled"].includes(run.status),
      "RUN_STATE",
      "Abgebrochener Lauf kann keine Aufgaben annehmen.",
      409,
    );
    ensure(
      state.tasks.filter((t) => t.runId === run.id).length <
        run.limits.maxTasks,
      "TASK_LIMIT",
      "Auftragsgrenze erreicht.",
      409,
    );
    const role = state.roles.find((r) => r.id === p.roleId);
    ensure(role, "UNKNOWN_ROLE", "Unbekannte Rolle.");
    ensure(
      role.executable,
      "ROLE_NOT_AVAILABLE",
      "Diese Rolle ist im aktuellen Ausführungspfad nicht verfügbar.",
      409,
    );
    ensure(
      role.id !== "review-acceptance" || automaticAcceptance,
      "AUTOMATIC_ROLE",
      "Die unabhängige Review-Abnahme wird für konkrete eingereichte Ergebnisse automatisch beauftragt.",
      409,
    );
    const workflowTask = p.workflow as WorkflowTask | undefined;
    const card = this.taskCard(state, {
      cardId: p.cardId as string | null,
      ...(workflowTask ? { workflow: workflowTask } : {}),
    });
    ensure(p.cardId === null || card, "UNKNOWN_CARD", "Unbekannte Karte.");
    const dependencies = p.dependsOn ?? [];
    ensure(
      Array.isArray(dependencies) &&
        dependencies.length <= 100 &&
        dependencies.every(
          (id) =>
            typeof id === "string" &&
            state.tasks.some((t) => t.id === id && t.runId === run.id),
        ),
      "INVALID_DEPENDENCIES",
      "Abhängigkeiten müssen bestehende Aufträge desselben Laufs sein.",
    );
    const task: Task = {
      ...(workflowTask ? { workflow: structuredClone(workflowTask) } : {}),
      ...(role.execution
        ? {
            execution: {
              requested: structuredClone(role.execution),
              observed: null,
            },
          }
        : {}),
      id: randomUUID(),
      runId: run.id,
      roleId: role.id,
      cardId: card?.id ?? null,
      objective: textValue(p.objective, "Auftrag"),
      status: "queued",
      dependsOn: dependencies as string[],
      reviewOf: automaticAcceptance ? (p.reviewOf as string[]) : [],
      acceptance: null,
      attempt: 0,
      inputHash: "",
      inputCardHash: card?.hash ?? null,
      roleRevision: role.revision,
      sourceRevision: state.sourceRevision,
      attemptToken: null,
      leaseUntil: null,
      sessionId: null,
      createdAt: this.iso(),
      startedAt: null,
      updatedAt: this.iso(),
      lastActivityAt: null,
      result: null,
      error: null,
      reviewFeedback: null,
      usage: null,
    };
    state.tasks.push(task);
    this.event("task.queued", task.id, `${role.id}: ${task.objective}`);
    return task;
  }
  private ownerHeartbeatTime(owner: Owner): number {
    const time = Date.parse(owner.heartbeatAt);
    ensure(
      Number.isFinite(time),
      "CONTROLLER_CLOCK_INVALID",
      "Gemessener Controller-Heartbeat fehlt oder ist ungültig.",
      500,
    );
    return time;
  }
  private projectExecutionLiveness(state: State, owner: Owner): void {
    const heartbeat = this.ownerHeartbeatTime(owner);
    this.chargeTime(state, heartbeat);
    for (const task of state.tasks)
      if (task.status === "running")
        task.leaseUntil = new Date(heartbeat + 30000).toISOString();
  }
  chargeTime(state: State, now = this.now()): void {
    const runs = this.executionRuns(state).filter(
      (run) => run.status === "running",
    );
    if (state.chargedAt !== null)
      for (const run of runs)
        run.activeMs += Math.max(0, now - state.chargedAt);
    state.chargedAt = runs.length ? now : null;
  }
  assertBudget(state: State, run = state.run!): void {
    if (run.limits.tokenBudget !== null) {
      const coverage = this.usageCoverage(
        state.tasks.filter((task) => task.runId === run.id),
      );
      ensure(
        coverage.unmeasuredAttempts === 0 && coverage.partialAttempts === 0,
        "TOKEN_USAGE_INCOMPLETE",
        "Aufrufversuche sind nicht vollständig vermessen. Ein numerisch begrenzter Lauf kann bis zur Klärung nicht fortgesetzt werden.",
        409,
      );
    }
    const owner = this.readMeta<Owner>("owner");
    ensure(owner, "STATE_MISSING", "Controllerbindung fehlt.", 500);
    const activeMs =
      run.activeMs +
      (run.status === "running" && state.chargedAt !== null
        ? Math.max(0, this.ownerHeartbeatTime(owner) - state.chargedAt)
        : 0);
    ensure(
      run.limits.maxMinutes === null ||
        activeMs < run.limits.maxMinutes * 60000,
      "TIME_LIMIT",
      "Laufzeitgrenze erreicht.",
      409,
    );
    ensure(
      run.limits.tokenBudget === null ||
        run.usage.input + run.usage.output < run.limits.tokenBudget,
      "TOKEN_LIMIT",
      "Gemessene Tokengrenze erreicht; laufende Aufträge können noch Verbrauch melden.",
      409,
    );
  }
  heartbeat(): void {
    // Both renewal and mutations reacquire an unchanged generation under the
    // writer lock. A successor's generation always fences the previous owner.
    this.ownedDatabaseTransaction(() => {}, "heartbeat");
  }
  private parkFailedImplementations(state: State, data: BasicDesignState) {
    if (!this.production?.workerRoot || data.productionPaused) return;
    const failed = new Map(
      state.tasks
        .filter(
          (t) =>
            t.status === "failed" &&
            t.basicDesign?.productionStage === "implementation",
        )
        .map((t) => [t.runId, t]),
    );
    let changed = false;
    for (const order of data.sessions) {
      const p = order.production;
      const task = failed.get(order.runId);
      if (
        !p?.parallel ||
        !p.workerSlot ||
        !task ||
        task.basicDesign?.sessionId !== order.id ||
        order.status === "implemented" ||
        p.results.some((r) => r.stage === "implementation")
      )
        continue;
      const slot = p.workerSlot;
      p.workerCheckout = checkoutName(p);
      task.productionWorkerSlot = slot;
      delete p.workerSlot;
      changed = true;
      this.event(
        "production.worker_parked",
        task.id,
        `${order.title} wartet auf Klärung. Arbeitskopie ${p.workerCheckout} bleibt gebunden. Platz ${slot} ist frei.`,
      );
    }
    if (changed) this.writeMeta("basic-design", data);
  }
  claim(environment: unknown): { task: Task; input: AgentInput } | null {
    return this.transaction((state) => {
      const limit = state.run?.limits.concurrency ?? 0;
      const running = state.tasks.filter((task) => task.status === "running");
      const review = this.exclusiveReview(state);
      const extraArt = !review && this.production?.workerRoot && limit === 3;
      if (running.length >= limit + (extraArt ? 1 : 0)) return null;
      // A set assessment has no production orders, worker slots or layout queue.
      // Scope the shared scheduler to these four tasks, without loading the archive.
      if (state.run && review)
        return this.claimRun(
          state,
          state.run,
          environment,
          { currentId: null, sessions: [] },
          undefined,
        );
      // One snapshot per dispatch, even with many queued cards.
      const data = this.basicDesignState();
      this.parkFailedImplementations(state, data);
      const byRun = new Map(data.sessions.map((order) => [order.runId, order]));
      const runningCount = (run: Run) =>
        state.tasks.filter(
          (task) => task.runId === run.id && task.status === "running",
        ).length;
      const runs = this.executionRuns(state)
        .filter(
          (run) =>
            run.status === "running" &&
            (run.id === state.run?.id || byRun.has(run.id)),
        )
        .sort(
          (a, b) =>
            runningCount(a) - runningCount(b) ||
            a.createdAt.localeCompare(b.createdAt),
        );
      // Rank only fresh implementation slots, preserving all other positions
      // (including conflict recovery, layout, design and independent art).
      if (this.production?.workerRoot) {
        const activeCards = running
          .filter((t) => t.basicDesign?.productionStage === "implementation")
          .map((t) => byRun.get(t.runId)?.production?.artifact.content)
          .filter((c) => c?.kind === "card");
        if (activeCards.length) {
          const candidates = runs.filter((r) => {
            const o = byRun.get(r.id);
            return (
              o?.status === "producing" &&
              o.production?.sharedWorkspace &&
              !o.production.workerSlot &&
              !o.production.savedWork &&
              !o.production.personalImage &&
              o.production.artifact.content.kind === "card" &&
              state.tasks.some(
                (t) =>
                  t.runId === r.id &&
                  t.basicDesign?.productionStage === "implementation" &&
                  t.status === "queued" &&
                  !t.attempt,
              )
            );
          });
          const occupied = new Set(
            running
              .filter(
                (t) => t.basicDesign?.productionStage === "implementation",
              )
              .flatMap((t) => {
                const order = byRun.get(t.runId);
                return order
                  ? [...productionOrders.productionPaths(order)]
                  : [];
              }),
          );
          const overlap = new Map(
            candidates.map((run) => [
              run.id,
              [...productionOrders.productionPaths(byRun.get(run.id)!)].filter(
                (file) => occupied.has(file),
              ).length,
            ]),
          );
          const risk = (run: Run) => {
            const card = byRun.get(run.id)!.production!.artifact.content;
            return card.kind === "card"
              ? activeCards.reduce(
                  (sum, c) =>
                    sum +
                    Number(c.side === card.side) +
                    2 * Number(c.cardType === card.cardType),
                  0,
                )
              : 0;
          };
          // Prefer independent work without holding a slot idle if only similar cards remain.
          const ranked = [...candidates].sort(
            (a, b) =>
              runningCount(a) - runningCount(b) ||
              overlap.get(a.id)! - overlap.get(b.id)! ||
              risk(a) - risk(b),
          );
          const positions = new Set(candidates);
          let index = 0;
          for (const [i, run] of runs.entries())
            if (positions.has(run)) runs[i] = ranked[index++]!;
        }
      }
      for (const run of runs) {
        const selected = this.claimRun(
          state,
          run,
          environment,
          data,
          byRun.get(run.id),
        );
        if (selected) {
          if (this.production?.workerRoot) resetProductionObservation(this);
          return selected;
        }
      }
      if (this.production?.workerRoot)
        diagnoseProductionQueue(this, state, data);
      return null;
    });
  }
  claimRun(
    state: State,
    run: Run,
    environment: unknown,
    data: BasicDesignState,
    basic: BasicDesignSession | undefined,
  ): { task: Task; input: AgentInput } | null {
    return claimRun(this, state, run, environment, data, basic);
  }
  updateWorker(
    taskId: string,
    token: string,
    kind: "session" | "activity",
    value: string,
  ): void {
    // Progress is persisted, but does not change the dispatch graph.
    this.ownedTransaction(
      (state) => {
        const task = this.findTask(state, taskId);
        ensure(
          task.status === "running" && task.attemptToken === token,
          "STALE_ATTEMPT",
          "Überholter Agentenversuch.",
          409,
        );
        if (kind === "session") {
          if (this.executionRun(state, task.runId).assessment)
            ensure(
              !state.tasks.some(
                (t) =>
                  t.runId === task.runId &&
                  t.id !== task.id &&
                  t.sessionId === value,
              ),
              "REVIEW_SESSION_CONFLICT",
              "Die vier Prüfaufträge benötigen getrennte Sitzungen.",
              409,
            );
          task.sessionId = value;
        }
        task.lastActivityAt = this.iso();
        task.updatedAt = this.iso();
        this.event(`task.${kind}`, taskId, value);
      },
      kind !== "activity",
      kind !== "activity",
    );
  }
  dependsTransitivelyOn(tasks: Task[], task: Task, targetId: string): boolean {
    return workerAcceptance.dependsTransitivelyOn(tasks, task, targetId);
  }
  rejectedSubmissions(taskId: string, attempt: number): SubmissionRejection[] {
    return workerAcceptance.rejectedSubmissions(this, taskId, attempt);
  }
  /** null: not a repairable submission; blocked: locally finished, no second usage booking. */
  rejectSubmission(
    taskId: string,
    token: string,
    error: WorkerFailure,
    submission = 1,
  ): { kind: "repair"; repair: SubmissionRepair } | { kind: "blocked" } | null {
    return workerAcceptance.rejectSubmission(
      this,
      taskId,
      token,
      error,
      submission,
    );
  }
  finish(taskId: string, token: string, output: WorkerOutput): void {
    this.transaction((state) => {
      const task = this.findTask(state, taskId);
      validateResult(
        output.result,
        Boolean(task.basicDesign),
        Boolean(this.executionRun(state, task.runId).assessment),
      );
      ensure(
        task.status === "running" && task.attemptToken === token,
        "STALE_ATTEMPT",
        "Verspätetes oder doppeltes Agentenergebnis zurückgewiesen.",
        409,
      );
      const card = this.taskCard(state, task);
      const role = state.roles.find((r) => r.id === task.roleId);
      ensure(
        task.inputCardHash === (card?.hash ?? null) &&
          role?.revision === task.roleRevision,
        "INPUT_CHANGED",
        "Ergebnis gehört zu einer überholten Eingabefassung.",
        409,
      );
      ensure(
        output.usage && typeof output.usage === "object",
        "INVALID_USAGE",
        "Verbrauchsdaten fehlen.",
        422,
      );
      for (const key of ["input", "cached", "output"] as const)
        ensure(
          Number.isSafeInteger(output.usage[key]) && output.usage[key] >= 0,
          "INVALID_USAGE",
          `Verbrauchsdaten ${key} fehlen oder sind ungültig.`,
          422,
        );
      ensure(
        output.usage.cached <= output.usage.input,
        "INVALID_USAGE",
        "Cachetokens überschreiten die Eingabetokens.",
        422,
      );
      if (task.execution) {
        ensure(
          output.execution &&
            output.execution.source === "codex-session-turn-context" &&
            output.execution.model === task.execution.requested.model &&
            output.execution.reasoningEffort ===
              task.execution.requested.reasoningEffort,
          "EXECUTION_MISMATCH",
          "Beobachtetes Modell oder Reasoning stimmt nicht mit dem gebundenen Auftrag überein.",
          422,
        );
        task.execution.observed = structuredClone(output.execution);
      }
      const workflow = this.workflow();
      let projectClaim: AgentInput | undefined;
      if (task.basicDesign)
        this.finishBasicDesign(
          state,
          task,
          output.result,
          output.productionEvidence,
        );
      if (task.workflow) {
        ensure(
          workflow?.runId === task.runId &&
            workflow.projectId === task.workflow.projectId,
          "PROJECT_TASK_UNBOUND",
          "Ergebnis gehört nicht zur aktuellen Setauftragsrunde.",
          409,
        );
        projectClaim = this.projectSubmissionClaim(state, task, workflow);
      }
      if (task.roleId === "review-acceptance" && projectClaim) {
        // Check every independent decision before inspecting the new body.
        this.reviewDecisionTargets(state, task, output.result.reviewDecisions);
        assertClaimedContentPayload(projectClaim, output.result);
      }
      if (task.roleId === "review-acceptance")
        this.applyAcceptance(state, task, output.result.reviewDecisions);
      else
        ensure(
          output.result.reviewDecisions.length === 0,
          "UNAUTHORIZED_REVIEW_DECISION",
          "Fachagenten dürfen keine Abnahmeentscheidungen einschleusen.",
          422,
        );
      if (task.workflow) {
        ensure(
          workflow?.runId === task.runId &&
            workflow.projectId === task.workflow.projectId,
          "PROJECT_TASK_UNBOUND",
          "Ergebnis gehört nicht zur aktuellen Setauftragsrunde.",
          409,
        );
        if (task.roleId === "review-acceptance")
          this.finishProjectAcceptance(state, task, output.result, workflow);
        else this.finishProjectAuthor(state, task, output.result, workflow);
      }
      if (this.executionRun(state, task.runId).assessment) {
        ensure(
          task.sessionId &&
            output.result.proposal === null &&
            output.result.localizations === null,
          "SET_REVIEW_INVALID",
          "Die Setprüfung benötigt eine eigene Sitzung und einen reinen Bericht.",
          422,
        );
      }
      task.result = output.result;
      task.usage = {
        input: (task.usage?.input ?? 0) + output.usage.input,
        cached: (task.usage?.cached ?? 0) + output.usage.cached,
        output: (task.usage?.output ?? 0) + output.usage.output,
      };
      task.usageEvidence = { source: "sdk_turn", complete: true };
      task.status =
        task.basicDesign ||
        this.executionRun(state, task.runId).assessment ||
        this.projectExpertReview(task)
          ? "accepted"
          : "submitted";
      task.attemptToken = null;
      task.leaseUntil = null;
      task.updatedAt = this.iso();
      this.db
        .prepare("INSERT INTO outputs(taskId,attempt,value) VALUES(?,?,?)")
        .run(
          task.id,
          task.attempt,
          JSON.stringify({
            ...output,
            usage: task.usage,
            submissionRejections: this.rejectedSubmissions(
              task.id,
              task.attempt,
            ),
          }),
        );
      const run = this.executionRun(state, task.runId);
      run.usage.input += output.usage.input;
      run.usage.cached += output.usage.cached;
      run.usage.output += output.usage.output;
      this.event("task.submitted", task.id, output.result.summary);
      if (task.status === "accepted")
        this.event(
          "task.accepted",
          task.id,
          task.basicDesign
            ? `Basisdesignleistung gespeichert: ${output.result.verdict}. Keine menschliche Entwurfsfreigabe.`
            : `Unabhängige Fachprüfung direkt übernommen: ${output.result.verdict}. Befunde und Überarbeitungen bleiben maßgeblich.`,
        );
    });
  }
  fail(taskId: string, token: string, error: unknown): void {
    this.transaction((state) => {
      const task = state.tasks.find((candidate) => candidate.id === taskId);
      ensure(task, "UNKNOWN_TASK", "Unbekannter Auftrag.");
      if (
        (!task.basicDesign && task.runId !== state.run?.id) ||
        task.status !== "running" ||
        task.attemptToken !== token
      )
        return;
      const message = (error instanceof Error ? error.message : String(error))
        .replace(/Bearer\s+\S+/gi, "Bearer [redigiert]")
        .slice(0, 8000);
      task.error = {
        code: error instanceof StudioError ? error.code : "WORKER_FAILED",
        message,
      };
      task.status = "failed";
      task.attemptToken = null;
      task.leaseUntil = null;
      task.updatedAt = this.iso();
      this.event("task.failed", task.id, `${task.error.code}: ${message}`);
      const check = error instanceof WorkerFailure ? error.cause : error;
      if (check instanceof ProductionCheckFailure && check.tests.length) {
        task.error.failedTests = check.tests;
        for (const issue of sharedCheckFailures(
          this.basicDesignState(),
          state.tasks,
        )) {
          if (issue.workers.some((w) => w.taskId === task.id))
            this.event(
              "production.shared_test_failure",
              task.id,
              "Gemeinsamer Testfehler bei " +
                issue.workers
                  .map((w) => "Worker " + w.slot + " (" + w.title + ")")
                  .join(", ") +
                " · " +
                issue.test,
            );
        }
      }
      if (error instanceof WorkerFailure) {
        task.usageDiagnostic = error.usageDiagnostic;
        if (error.observedUsage)
          this.recordFailedUsage(state, task, error.observedUsage);
        else if (task.usageEvidence) task.usageEvidence.complete = false;
      }
      this.recordFailedOutcome(
        task,
        error instanceof WorkerFailure ? error.submission : null,
      );
      if (
        task.roleId === "review-acceptance" &&
        task.error.code === "REVIEW_TARGET_CHANGED"
      ) {
        task.status = "stale";
        this.event(
          "task.review_stale",
          task.id,
          "Originalclaim bleibt erhalten; geändertes Abnahmeziel benötigt einen neu gebundenen Reader.",
        );
        return;
      }
      // Persist failed usage and the original input before a fresh, bounded attempt.
      if (
        task.basicDesign?.kind === "production" &&
        this.production?.workerRoot &&
        this.executionRun(state, task.runId).status === "running" &&
        !task.submissionRejections &&
        !task.leadRetry &&
        this.validSubmissionCount(task.id) < 3
      ) {
        const waits = [30000, 120000, 300000];
        const delay = waits[task.capacityFailures ?? 0];
        const capacity =
          task.error.code === "AGENT_STREAM_ERROR" &&
          /selected model is at capacity/i.test(message) &&
          delay !== undefined;
        const data = this.basicDesignState();
        const order = data.sessions.find(
          (o) => o.id === task.basicDesign!.sessionId && o.runId === task.runId,
        );
        const production = order?.production;
        const eligible =
          task.basicDesign.productionStage === "implementation" &&
          !data.productionPaused &&
          order?.status === "producing" &&
          production?.parallel &&
          production.workerSlot;
        const conflict =
          eligible &&
          check instanceof ProductionMergeConflict &&
          (task.conflictKeys?.length ?? (task.conflictRetry ? 1 : 0)) < 2 &&
          !task.conflictKeys?.includes(check.key) &&
          (!task.conflictRetry || !!task.conflictKeys);
        const hint =
          eligible &&
          !task.checkRepair &&
          check instanceof ProductionCheckFailure
            ? check.repairHint(production.jobDirectory)
            : undefined;
        const repair =
          hint && check instanceof ProductionCheckFailure && check.args
            ? { hint, args: check.args }
            : undefined;
        if (capacity || conflict || repair) {
          if (capacity)
            task.capacityFailures = (task.capacityFailures ?? 0) + 1;
          else if (conflict) {
            (task.conflictKeys ??= []).push(check.key);
            task.conflictRetry = true;
          } else if (repair) task.checkRepair = repair;
          task.retryAt = this.now() + (capacity ? delay! : 0);
          task.status = "queued";
          task.sessionId = null;
          task.error = null;
          this.event(
            capacity
              ? "production.retry_scheduled"
              : repair
                ? "production.check_repair"
                : "production.conflict_assigned",
            task.id,
            capacity
              ? "Modell ausgelastet. Nächster Versuch ab " +
                  new Date(task.retryAt).toISOString()
              : repair
                ? "Prüffehler zur einmaligen Korrektur an denselben Worker übergeben."
                : "Konflikt zur fachlichen Auflösung an denselben Worker übergeben.",
          );
          return;
        }
      }
      if (localWorkerFailure(task)) return;
      if (task.roleId === "review-acceptance")
        this.holdReview(state, task, message);
      const workflow = this.workflow();
      if (task.workflow && workflow?.runId === task.runId)
        this.projectAttention(
          state,
          workflow,
          `${task.error.code}: ${message}`,
        );
    });
  }
  recordFailedUsage(
    state: State,
    task: Task,
    observation: ObservedUsage,
  ): void {
    return workerAcceptance.recordFailedUsage(this, state, task, observation);
  }
  recordFailedOutcome(
    task: Task,
    submission: WorkerFailure["submission"] = null,
  ): void {
    return workerAcceptance.recordFailedOutcome(this, task, submission);
  }
  holdReview(state: State, task: Task, reason: string): void {
    return workerAcceptance.holdReview(this, state, task, reason);
  }
  close(): void {
    if (this.closed) return;
    this.transaction((state) => {
      this.chargeTime(state);
      this.writeMeta("owner", { ...this.owner(), expiresAt: 0 });
    }, false);
    this.db.close();
    this.closed = true;
  }
}
