import {
  assignCheckout,
  checkoutName,
  readConflictFiles,
} from "./production-pool.ts";
import { DatabaseSync } from "node:sqlite";
import { randomUUID } from "node:crypto";
import { isDeepStrictEqual } from "node:util";
import { performance } from "node:perf_hooks";
import { mkdirSync, readFileSync } from "node:fs";
import {
  assertSharedProductionRepository,
  type SavedProductionWork,
} from "./shared-production.ts";
import { approveDesignCard } from "./basic-design-release.ts";
import { basicDesignAdditionScope } from "./basic-design-additions.ts";
import { rebindProductionRepository } from "./production-repository.ts";
import { relocateStudioStorage } from "./storage-relocation.ts";
import {
  productionStages,
  stagesForProduction,
  type ProductionStage,
} from "./production-contract.ts";
import { layoutCommand } from "./production-runtime.ts";
import { sourceIntegrationContext } from "./production-source-integration.ts";
import {
  normalCardImplementations,
  registeredCardDefinitionIds,
  registeredSetPrintings,
} from "./normal-card-implementations.ts";
import {
  originalCardImport,
  sourceSetProduction,
  validatePersonalSourceImage,
  verifyOriginalCardSource,
} from "./source-set-production.ts";
import {
  designCards,
  linkDesignCards,
  publishDesignCards,
  syncDesignCardStatus,
} from "./basic-design-cards.ts";
import {
  basicDesignRoles,
  basicDesignControlHash,
  isProductionOrder,
  basicCardTypes,
  basicBody,
  basicSketches,
  basicDraft,
  basicProtocol,
  basicPlanningDetails,
  basicRoleFocus,
  assertBasicApproval,
  elaboratedCards,
  BASIC_DESIGN_DIRECTION,
  type BasicDesignSession,
  type BasicDesignState,
  type BasicTarget,
  type BasicSelection,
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
  LeadRetryDirective,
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
import { MAX_PROPOSAL_BODY_CHARACTERS } from "./contracts.ts";
import { reconcileFirstAttemptUsage, type ObservedUsage } from "./execution.ts";
import { hash, type SourceBundle } from "./sources.ts";
import { AUTHORING_SOURCE_INSTRUCTION } from "./authoring-sources.ts";
import {
  buildReviewEvidence,
  resolveReviewEvidence,
} from "./review-evidence.ts";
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
  type SetArtifactContent,
  type SetCheckpoint,
} from "./set-project.ts";
import {
  artifactEnvelope,
  workPlanEnvelope,
  contentEnvelope,
  assessProjectPlan,
  targetsFor,
  protocolFor,
  issueEnvelope,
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
import {
  assertedProjectPayload,
  assertClaimedContentPayload,
  invalidProjectPayload,
} from "./project-submission-payload.ts";
import {
  reserveCandidate,
  assessReserveProgram,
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
  isRepairableSubmissionError,
} from "./validation.ts";

type State = {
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
// Only errors emitted by a single SDK turn, its proven input capacity or deadline
// are local. Unknown errors and source/input/lease/evidence failures stay hard
// stops; never infer safety from a provider message or an AGENT_* prefix.
const localWorkerErrorCodes = new Set([
  "AGENT_TURN_FAILED",
  "AGENT_STREAM_ERROR",
  "INCOMPLETE_AGENT_TURN",
  "AGENT_INPUT_TOO_LARGE",
  "TASK_TIMEOUT",
]);
function wholeSetInput(targetIds: readonly string[]): boolean {
  return (
    targetIds.length === 0 ||
    targetIds.some((id) => id === "set-rules" || id === "set-skeleton")
  );
}
function localWorkerFailure(task: Task): boolean {
  return (
    task.status === "failed" &&
    task.error !== null &&
    localWorkerErrorCodes.has(task.error.code)
  );
}
function obsoleteReview(task: Task): boolean {
  return (
    (task.roleId === "review-acceptance" &&
      task.status === "stale" &&
      task.error?.code === "REVIEW_TARGET_CHANGED") ||
    (task.roleId === "set-reviewer" &&
      task.status === "stale" &&
      task.error?.code === "PROJECT_REVIEW_SUPERSEDED" &&
      task.supersededSetReview?.kind === "unplanned_macro_review" &&
      !!task.supersededSetReview.requiredTaskId &&
      !!task.supersededSetReview.requiredInputHash)
  );
}
export const AUTO_SET_REVIEW_OBJECTIVE =
  "Prüfe die Gesamtlinie des Kandidatenpools gegen den Setbrief und die nicht überschriebenen globalen Designvorgaben. Benenne Ergänzung, Lücken, Dopplungen, Funktionskarten, prägende Deckideen und Raritätsstruktur. Prüfe konkrete Setabweichungen an ihrem begründeten Zweck; erfinde keine zusätzlichen Quoten.";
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
    this.production = options.production ?? null;
    this.dataDirectory = path.dirname(path.resolve(file));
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
  private writeEncodedMeta(key: string, value: string): void {
    if (key !== "owner") this.dispatchRevision++;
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
  basicTargets(setId?: string): {
    set: BasicDesignSession["set"];
    targets: BasicTarget[];
  } {
    const workflow = this.workflow();
    const data = this.basicDesignState();
    const known = data.sessions.filter((session) => session.set.id === setId);
    if (setId && known[0]?.set.kind === "new") {
      const targets = new Map<string, BasicTarget>();
      for (const card of designCards(data).filter(
        (card) => card.setId === setId,
      )) {
        targets.set(card.targetId, structuredClone(card.target));
        const sketch = card.current?.sketch;
        if (sketch) {
          const elaboration = card.elaboration;
          const seed = JSON.stringify({
            sketch,
            elaboration: elaboration ?? null,
          });
          targets.set(sketch.targetId, {
            id: sketch.targetId,
            title:
              elaboration?.kind === "card"
                ? elaboration.texts.de.title
                : sketch.workingTitle,
            side: sketch.side,
            cardType: sketch.cardType,
            seed,
            sourceHash: hash(seed),
          });
        }
      }
      return { set: known[0].set, targets: [...targets.values()] };
    }
    ensure(
      workflow && (!setId || workflow.projectId === setId),
      "BASIC_DESIGN_SET_UNKNOWN",
      "Das gewählte Set ist nicht vorhanden.",
      404,
    );
    const project = this.projects.getProject(workflow.projectId);
    const heads = this.projectHeads(workflow);
    const skeleton = heads.find(
      (head) => head.content.kind === "set_skeleton",
    )?.content;
    ensure(
      skeleton?.kind === "set_skeleton",
      "BASIC_DESIGN_EMPTY_SELECTION",
      "Für diesen Setauftrag fehlt ein aktives Kartengerüst.",
      422,
    );
    const targets = skeleton.slots
      .filter((slot) => slot.state === "active")
      .map((slot): BasicTarget => {
        const card = heads.find(
          (head) => head.artifactId === `card:${slot.id}`,
        );
        return {
          id: `card:${slot.id}`,
          title:
            card?.content.kind === "card"
              ? card.content.texts.de.title
              : slot.id,
          side: slot.side,
          cardType: slot.cardType,
          seed: JSON.stringify({ slot, card: card?.content ?? null }),
          sourceHash: hash(
            JSON.stringify({ slot, cardHash: card?.hash ?? null }),
          ),
        };
      });
    const canonicalSeeds = new Map(
      targets.map((target) => [target.id, target.seed]),
    );
    for (const record of designCards(data).filter(
      (card) => card.setId === project.id,
    )) {
      if (!targets.some((target) => target.id === record.targetId))
        targets.push(structuredClone(record.target));
      const sketch = record.current?.sketch;
      if (!sketch) continue;
      const target = targets.find((entry) => entry.id === sketch.targetId);
      if (!target) continue;
      const elaboration = record.elaboration;
      const seed = JSON.stringify({
        canonical: canonicalSeeds.get(target.id),
        sketch,
        elaboration: elaboration ?? null,
      });
      Object.assign(target, {
        title:
          elaboration?.kind === "card"
            ? elaboration.texts.de.title
            : sketch.workingTitle,
        seed,
        sourceHash: hash(seed),
        side: sketch.side,
        cardType: sketch.cardType,
      });
    }
    return {
      set: {
        kind: "existing",
        id: project.id,
        title: project.title.de,
        brief: this.bundle.setBrief.body,
      },
      targets,
    };
  }
  invalidateBasicApprovals(
    data: BasicDesignState,
    session: BasicDesignSession,
  ): void {
    const selected = new Set(session.scope.targetIds);
    for (const prior of data.sessions)
      if (prior.set.id === session.set.id && prior.approval)
        prior.approval.activeTargetIds = prior.approval.activeTargetIds.filter(
          (id) => !selected.has(id),
        );
    for (const card of designCards(data))
      if (card.setId === session.set.id && selected.has(card.targetId))
        card.approval = null;
  }
  /** Work requests retain their links; only the newest request executes a card. */
  reconcileBasicScopes(state: State, data: BasicDesignState): void {
    for (const order of data.sessions) {
      order.linkedTargetIds ??= [...order.scope.targetIds];
      const remaining = order.scope.targetIds.filter((id) =>
        designCards(data).some(
          (card) =>
            card.setId === order.set.id &&
            card.targetId === id &&
            card.currentOrderId === order.id,
        ),
      );
      if (remaining.length === order.scope.targetIds.length) continue;
      delete order.resumeRequested;
      const oldDraft = order.latestDraft;
      order.scope = {
        selector: { kind: "cards", targetIds: remaining },
        targetIds: remaining,
        targets: order.scope.targets.filter((target) =>
          remaining.includes(target.id),
        ),
      };
      order.latestDraft =
        oldDraft && remaining.length
          ? basicDraft(
              oldDraft.iteration,
              oldDraft.summary,
              oldDraft.cards.filter((card) =>
                remaining.includes(card.targetId),
              ),
            )
          : null;
      if (order.approval) {
        order.approval.activeTargetIds = order.approval.activeTargetIds.filter(
          (id) => remaining.includes(id),
        );
        if (order.latestDraft) {
          order.approval.sourceDraftHash ??= order.approval.draftHash;
          order.approval.draftHash = order.latestDraft.hash;
        }
      }
      for (const entry of order.elaborations.filter(
        (entry) => entry.draftHash === oldDraft?.hash,
      )) {
        entry.sourceDraftHash ??= entry.draftHash;
        entry.draftHash = order.latestDraft?.hash ?? entry.draftHash;
        entry.cards = entry.cards.filter(
          (card) =>
            card.kind === "card" && remaining.includes(`card:${card.slotId}`),
        );
      }
      const unfinished = state.tasks.filter(
        (task) =>
          task.runId === order.runId &&
          !["accepted", "cancelled"].includes(task.status),
      );
      for (const task of unfinished) {
        task.status = "cancelled";
        task.attemptToken = null;
        task.leaseUntil = null;
      }
      if (!remaining.length) {
        order.status = "superseded";
        order.reason =
          "Alle Karten werden inzwischen in neueren Aufträgen bearbeitet. Verknüpfungen und frühere Fassungen bleiben an den Karten erhalten.";
      } else if (unfinished.length) {
        if (
          order.approval &&
          order.latestDraft &&
          remaining.every((id) => order.approval!.activeTargetIds.includes(id))
        ) {
          order.needsElaboration = true;
          order.status = "paused";
          order.reason =
            "Die übrigen Karten bleiben freigegeben. Ihre Ausarbeitung kann mit dem verkleinerten Arbeitsumfang direkt fortgesetzt werden.";
        } else {
          order.needsIteration = true;
          order.status = "attention";
          order.reason =
            "Der Arbeitsumfang wurde geändert. Die verbleibenden Karten benötigen eine neue Designrunde auf ihrem gemeinsamen aktuellen Stand.";
        }
      }
      syncDesignCardStatus(data, order);
    }
  }
  selectBasicOrder(
    state: State,
    data: BasicDesignState,
    order: BasicDesignSession,
    activate = true,
  ): void {
    ensure(
      order.status !== "superseded",
      "BASIC_DESIGN_ORDER_CLOSED",
      "Dieser Auftrag hat keine aktuell zu bearbeitenden Karten mehr.",
      409,
    );
    if (activate && order.runId && state.run?.id !== order.runId) {
      ensure(
        state.run?.status !== "running",
        "BASIC_DESIGN_BUSY",
        "Laufende Arbeit vor dem Auftragswechsel pausieren.",
        409,
      );
      const selected = state.previousRuns?.find(
        (run) => run.id === order.runId,
      );
      ensure(
        selected,
        "BASIC_DESIGN_RUN_MISSING",
        "Der Arbeitsblock dieses Designauftrags fehlt.",
        409,
      );
      state.previousRuns = (state.previousRuns ?? []).filter(
        (run) => run.id !== order.runId && run.id !== state.run?.id,
      );
      if (state.run) state.previousRuns.push(structuredClone(state.run));
      state.run = structuredClone(selected);
    }
    data.currentId = order.id;
  }
  assertBasicTargetsIdle(
    state: State,
    data: BasicDesignState,
    setId: string,
    targetIds: string[],
  ): void {
    ensure(
      !state.tasks.some(
        (task) =>
          task.status === "running" &&
          task.basicDesign &&
          data.sessions.some(
            (order) =>
              order.id === task.basicDesign!.sessionId &&
              order.set.id === setId,
          ) &&
          task.basicDesign.targetIds.some((id) => targetIds.includes(id)),
      ),
      "BASIC_DESIGN_CARD_BUSY",
      "Für mindestens eine ausgewählte Karte läuft bereits ein Auftrag. Andere Grunddesignkarten bleiben bearbeitbar; diese Karte erst nach dessen Ergebnis überarbeiten.",
      409,
    );
  }
  requestBasicIteration(
    state: State,
    session: BasicDesignSession,
    directives: string,
    data: BasicDesignState,
  ): void {
    delete session.resumeRequested;
    this.assertBasicTargetsIdle(
      state,
      data,
      session.set.id,
      session.scope.targetIds,
    );
    const activeWork =
      state.run?.status === "running" ||
      state.tasks.some((task) => task.status === "running");
    if (!activeWork || state.run?.id === session.runId) {
      this.basicIteration(state, session, directives, data);
      return;
    }
    if (session.status !== "design_queued")
      this.basicRun(state, session, "designing", true);
    session.status = "design_queued";
    session.directives = directives;
    session.needsIteration = true;
    session.needsElaboration = false;
    session.approval = null;
    session.returnToBasic = null;
    delete session.production;
    session.reason =
      "Grunddesignrunde eingeplant; die laufende Arbeit an anderen Karten wird fortgesetzt.";
    this.event(
      "basic_design.iteration_queued",
      null,
      `${session.title}: neue Grunddesignrunde mit ihren Direktiven gespeichert und eingereiht.`,
    );
  }
  basicRun(
    state: State,
    session: BasicDesignSession,
    phase: "designing" | "elaborating",
    queued = false,
  ): void {
    this.chargeTime(state);
    const replaced = this.executionRuns(state).find(
      (run) => run.id === session.runId,
    );
    if (replaced?.status === "running") {
      ensure(
        !state.tasks.some(
          (task) => task.runId === replaced.id && task.status === "running",
        ),
        "BASIC_DESIGN_CARD_BUSY",
        "Die vorherige Kartenrunde besitzt noch einen laufenden Worker.",
        409,
      );
      replaced.status = "cancelled";
      replaced.reason = "Durch eine neue gebundene Kartenrunde ersetzt.";
    }
    const background = !queued && state.run?.status === "running";
    if (state.run && !queued && !background) {
      state.previousRuns ??= [];
      state.previousRuns = state.previousRuns.filter(
        (run) => run.id !== state.run!.id,
      );
      state.previousRuns.push(structuredClone(state.run));
    }
    session.runId = randomUUID();
    session.status = queued ? "queued" : phase;
    if (!queued) session.reason = null;
    const run: Run = {
      id: session.runId,
      name: `${session.set.title} · ${phase === "designing" ? "Basisdesign" : "Ausarbeitung"}`,
      status: queued ? "paused" : "running",
      createdAt: this.iso(),
      startedAt: queued ? null : this.iso(),
      activeMs: 0,
      limits: {
        concurrency: 3,
        maxTasks: 100,
        maxMinutes: null,
        tokenBudget: null,
      },
      usage: { input: 0, cached: 0, output: 0 },
      reason: null,
    };
    if (queued || background) {
      state.previousRuns ??= [];
      state.previousRuns.push(run);
      return;
    }
    state.run = run;
    state.chargedAt = this.now();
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
    const binding: BasicTask = {
      sessionId: session.id,
      iteration: session.iteration,
      kind,
      ...(productionStage ? { productionStage } : {}),
      targetIds,
      draftHash: ["elaboration", "specialist", "production"].includes(kind)
        ? session.latestDraft!.hash
        : null,
      ...(session.approval?.decisionHash &&
      ["elaboration", "specialist", "production"].includes(kind)
        ? { approvalHash: session.approval.decisionHash }
        : {}),
    };
    const task = this.enqueue(
      state,
      {
        roleId,
        cardId: null,
        objective: basicProtocol(binding),
        dependsOn,
      },
      false,
      this.executionRun(state, session.runId),
    );
    task.basicDesign = binding;
    return task;
  }
  basicIteration(
    state: State,
    session: BasicDesignSession,
    directives: string,
    data: BasicDesignState,
  ): void {
    const cards = designCards(data);
    const sketches = session.scope.targetIds.map(
      (id) =>
        cards.find(
          (card) => card.setId === session.set.id && card.targetId === id,
        )?.current?.sketch,
    );
    const inputDraft =
      sketches.length && sketches.every(Boolean)
        ? session.latestDraft &&
          isDeepStrictEqual(session.latestDraft.cards, sketches)
          ? structuredClone(session.latestDraft)
          : basicDraft(
              session.iteration,
              "Gemeinsamer aktueller Kartenstand vor dieser Designrunde.",
              sketches as NonNullable<(typeof sketches)[number]>[],
            )
        : null;
    session.iteration++;
    session.directives = directives;
    session.approval = null;
    session.returnToBasic = null;
    session.needsIteration = false;
    session.needsElaboration = false;
    delete session.resumeRequested;
    delete session.production;
    this.basicRun(state, session, "designing");
    const designers = basicDesignRoles.map((role) =>
      this.basicTask(
        state,
        session,
        "perspective",
        role,
        session.scope.targetIds,
      ),
    );
    const coordinator = this.basicTask(
      state,
      session,
      "integration",
      "coordinator",
      session.scope.targetIds,
      designers.map((task) => task.id),
    );
    session.iterations.push({
      number: session.iteration,
      directives,
      taskIds: [...designers.map((task) => task.id), coordinator.id],
      perspectives: [],
      draft: null,
      decision: null,
      inputDraft,
    });
    this.event(
      "basic_design.iteration_started",
      null,
      `${session.set.title}: Iteration ${session.iteration}, ${session.scope.targetIds.length} fixierte Kartenziele. ${directives}`,
    );
  }
  enqueueBasicElaboration(state: State, order: BasicDesignSession): void {
    for (let offset = 0; offset < order.scope.targetIds.length; offset += 3) {
      const targets = order.scope.targetIds.slice(offset, offset + 3);
      const author = this.basicTask(
        state,
        order,
        "elaboration",
        "coordinator",
        targets,
      );
      for (const role of [
        "rules-editor",
        "naming-editor",
        ...(order.purpose === "card_elaboration"
          ? order.set.originalImport
            ? ["implementation"]
            : ["art-director", "implementation"]
          : []),
      ])
        this.basicTask(state, order, "specialist", role, targets, [author.id]);
    }
  }
  assertProductionCurrent(taskId: string, token: string): void {
    const state = this.readMeta<State>("state")!;
    const task = state.tasks.find((task) => task.id === taskId);
    const data = this.basicDesignState();
    const session = data.sessions.find(
      (order) => order.id === task?.basicDesign?.sessionId,
    );
    ensure(
      task?.status === "running" &&
        task.attemptToken === token &&
        session &&
        session.runId === task.runId &&
        session.production &&
        designCards(data).some(
          (card) =>
            card.currentOrderId === session.id &&
            card.approval?.decisionHash === task.basicDesign?.approvalHash,
        ),
      "PRODUCTION_TASK_STALE",
      "Die Produktionsfreigabe wurde inzwischen ersetzt oder der Auftrag angehalten.",
      409,
    );
    assertBasicApproval(
      session,
      task.basicDesign!.draftHash,
      task.basicDesign!.approvalHash,
    );
  }
  bindProductionDefinition(session: BasicDesignSession): void {
    const production = session.production!;
    const data = this.basicDesignState();
    const sourceCard = session.set.production?.cards.find(
      (card) => card.targetId === production.artifact.artifactId,
    );
    if (!production.setId) {
      const sets = new Set(
        normalCardImplementations(
          production.sourceRepository,
          this.projects
            .catalog()
            .find((entry) => entry.project.id === session.set.id)?.artifacts ??
            [],
          { kind: "all_studio_sets" },
        ).records.map((card) => card.setId),
      );
      ensure(
        session.set.production || sets.size === 1,
        "PRODUCTION_SET_UNBOUND",
        "Produktion benötigt eine eindeutige registrierte Setbindung.",
        409,
      );
      production.setId = session.set.production?.setId ?? [...sets][0]!;
    }
    ensure(
      !session.set.production ||
        (sourceCard && production.setId === session.set.production.setId),
      "PRODUCTION_SET_UNBOUND",
      "Originalkarte gehört nicht zur gebundenen Setdruckfassung.",
      409,
    );
    const existing = normalCardImplementations(
      production.sourceRepository,
      [production.artifact],
      { kind: "set", setId: production.setId },
    ).records[0];
    const originalReservations = data.sessions
      .filter(
        (order) =>
          !order.sourceOrderId &&
          order.set.originalImport?.repository === production.sourceRepository,
      )
      .flatMap((order) => {
        const scope = order.set.production!;
        return scope.cards
          .filter(
            (card) =>
              order.set.id !== session.set.id ||
              card.targetId !== production.artifact.artifactId,
          )
          .map((card) => ({ setId: scope.setId, card }));
      });
    const reserved = [
      ...data.sessions.flatMap((other) =>
        other.id !== session.id &&
        other.production?.sourceRepository === production.sourceRepository &&
        (other.set.id !== session.set.id ||
          other.production.artifact.artifactId !==
            production.artifact.artifactId) &&
        other.production.definitionId !== undefined
          ? [other.production.definitionId]
          : [],
      ),
      ...originalReservations.map(({ card }) => card.definitionId),
    ];
    if (production.definitionId === undefined)
      production.definitionId =
        existing?.cardDefinitionId ??
        sourceCard?.definitionId ??
        Math.max(
          ...registeredCardDefinitionIds(production.sourceRepository),
          ...reserved,
        ) + 1;
    ensure(
      Number.isSafeInteger(production.definitionId) &&
        production.definitionId > 0 &&
        !reserved.includes(production.definitionId) &&
        (!sourceCard || sourceCard.definitionId === production.definitionId) &&
        (existing ||
          !registeredCardDefinitionIds(production.sourceRepository).includes(
            production.definitionId,
          )) &&
        (!existing || existing.cardDefinitionId === production.definitionId),
      "PRODUCTION_DEFINITION_CONFLICT",
      `Definition-ID ${production.definitionId} ist nicht eindeutig an diese Karte gebunden.`,
      409,
    );
    const printings = registeredSetPrintings(
      production.sourceRepository,
      production.setId,
    );
    const registeredPrinting = printings.find(
      (printing) => printing.definitionId === existing?.cardDefinitionId,
    );
    const otherPrintings = data.sessions
      .filter(
        (other) =>
          other.id !== session.id &&
          other.production?.sourceRepository === production.sourceRepository &&
          other.production.artifact.artifactId !==
            production.artifact.artifactId,
      )
      .flatMap((other) =>
        other.production!.printing ? [other.production!.printing!] : [],
      );
    if (!production.printing) {
      if (registeredPrinting)
        production.printing = {
          printingId: registeredPrinting.printingId,
          collectorNumber: registeredPrinting.collectorNumber,
        };
      else if (sourceCard)
        production.printing = structuredClone(sourceCard.printing);
      else {
        ensure(
          production.setId === "maintenance-window",
          "PRODUCTION_PRINTING_UNBOUND",
          "Neue Karten anderer Sets benötigen eine ausdrücklich gebundene Druckfassung.",
          409,
        );
        ensure(
          production.artifact.content.kind === "card",
          "PRODUCTION_BINDING_MISSING",
          "Druckfassung benötigt eine gebundene Karte.",
          409,
        );
        const prefix =
          production.artifact.content.side === "corp" ? "MW-C" : "MW-R";
        const numbers = [...printings, ...otherPrintings].flatMap(
          (printing) => {
            const number = new RegExp(`^${prefix}(\\d+)$`).exec(
              printing.collectorNumber,
            );
            return number ? [Number(number[1])] : [];
          },
        );
        const collectorNumber =
          prefix + String(Math.max(0, ...numbers) + 1).padStart(2, "0");
        production.printing = {
          collectorNumber,
          printingId: "maintenance_window_" + collectorNumber.toLowerCase(),
        };
      }
    }
    ensure(
      ![
        ...printings.filter(
          (printing) => printing.definitionId !== production.definitionId,
        ),
        ...otherPrintings,
        ...originalReservations
          .filter(({ setId }) => setId === production.setId)
          .map(({ card }) => card.printing),
      ].some(
        (printing) =>
          printing.printingId === production.printing!.printingId ||
          printing.collectorNumber === production.printing!.collectorNumber,
      ),
      "PRODUCTION_PRINTING_CONFLICT",
      "Printing-ID oder Sammlernummer ist bereits an eine andere Karte gebunden.",
      409,
    );
    const storedProduction = data.sessions.find(
      (other) => other.id === session.id,
    )!.production!;
    storedProduction.definitionId = production.definitionId;
    storedProduction.printing = production.printing;
    storedProduction.setId = production.setId;
    this.writeMeta("basic-design", data);
  }
  productionCleanupProblem(sessionId: string, message: string): void {
    this.transaction(() => {
      const data = this.basicDesignState(),
        session = data.sessions.find((order) => order.id === sessionId)!;
      ensure(
        session?.production,
        "PRODUCTION_BINDING_MISSING",
        "Produktionsauftrag für die Bereinigung fehlt.",
        409,
      );
      session.production.cleanupProblem = message;
      syncDesignCardStatus(data, session);
      this.writeMeta("basic-design", data);
      this.event(
        "basic_design.cleanup_failed",
        null,
        `Produktionsdateien sind übernommen; Arbeitskopie bleibt wegen eines konkreten Bereinigungsfehlers erhalten: ${message}`,
      );
    });
  }
  beginBasicProduction(state: State, session: BasicDesignSession): void {
    const run = this.executionRun(state, session.runId);
    const production = session.production!;
    const reviewer = state.tasks.find(
      (task) =>
        task.runId === session.runId &&
        task.roleId === "rules-editor" &&
        task.status === "accepted",
    )!;
    const project = this.projects.getProject(session.set.id);
    this.projects.applyDesignDecisions(
      project.id,
      project.setRevision,
      [
        ...(production.skeletonRevision ? [production.skeletonRevision] : []),
        production.artifact,
      ].map((revision) => ({
        kind: "design_revision_commit",
        revisionId: revision.id,
        revisionHash: revision.hash,
        authorInputHash: revision.author.inputHash,
        reviewer: {
          taskId: reviewer.id,
          inputHash: reviewer.inputHash,
          roleId: reviewer.roleId,
          sessionId: reviewer.sessionId,
        },
        decision: "commit",
        reason:
          "Menschlich freigegebene Karte samt Hinweis nach konkreter Regelprüfung zur automatischen Umsetzung übernommen.",
      })),
    );
    let dependencies = state.tasks
      .filter((task) => task.runId === session.runId)
      .map((task) => task.id);
    for (const stage of stagesForProduction(production)) {
      const task = this.basicTask(
        state,
        session,
        "production",
        stage === "implementation" ? "implementation" : "art-director",
        session.scope.targetIds,
        dependencies,
        stage,
      );
      dependencies = [task.id];
    }
    session.status = "producing";
    session.reason = production.personalImage
      ? "Regelumsetzung einschließlich KI und persönlichem Originalbild läuft automatisch weiter."
      : "Regelumsetzung, Illustration und Kartenlayout laufen automatisch weiter.";
    run.status = "running";
    run.name = `${session.set.title} · Umsetzung`;
    state.chargedAt = this.now();
    this.event(
      "basic_design.production_started",
      null,
      `${session.title}: automatische Produktion der gebundenen Kartenrevision ${production.artifact.hash} gestartet.`,
    );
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
    assertSharedProductionRepository(this.bundle.repository);
    ensure(
      this.production?.sharedWorkspace,
      "PRODUCTION_NOT_CONFIGURED",
      "Gemeinsame Produktion fehlt.",
      409,
    );
    const runtimeRepository = this.production.runtimeRepository;
    return this.transaction((state) => {
      ensure(
        orderIds.length &&
          new Set(orderIds).size === orderIds.length &&
          !state.tasks.some((task) => task.status === "running"),
        "PRODUCTION_ADOPTION_BUSY",
        "Eindeutige Aufträge und ein untätiger Controller sind für den Wechsel erforderlich.",
        409,
      );
      const data = this.basicDesignState();
      const titles: string[] = [];
      for (const id of orderIds) {
        const session = data.sessions.find((order) => order.id === id);
        const production = session?.production;
        ensure(
          session &&
            production &&
            !production.sharedWorkspace &&
            ["paused", "attention"].includes(session.status) &&
            !production.results.length,
          "PRODUCTION_ADOPTION_INVALID",
          `Auftrag ${id} besitzt keinen offenen Produktionsstand für die Übernahme.`,
          409,
        );
        assertBasicApproval(
          session,
          session.latestDraft?.hash,
          session.approval?.decisionHash,
        );
        const pending = state.tasks.filter(
          (task) =>
            task.runId === session.runId &&
            task.basicDesign?.kind === "production" &&
            task.status !== "accepted",
        );
        ensure(
          pending.length,
          "PRODUCTION_ADOPTION_INVALID",
          `Auftrag ${id} besitzt keine offenen Produktionsstufen.`,
          409,
        );
        const oldRecord = JSON.parse(
          readFileSync(path.join(production.jobDirectory, "job.json"), "utf8"),
        ) as {
          artifactHash: string;
          approvalHash: string;
          workspace: string;
          headMergeConflict?: { from: string; originalTree: string };
        };
        const conflict = oldRecord.headMergeConflict;
        ensure(
          conflict &&
            oldRecord.artifactHash === production.artifact.hash &&
            oldRecord.approvalHash === session.approval?.decisionHash &&
            path.resolve(oldRecord.workspace) ===
              path.resolve(production.workspace),
          "PRODUCTION_ADOPTION_EVIDENCE",
          `Auftrag ${id} benötigt seinen unveränderten gesicherten Autorenbaum.`,
          409,
        );
        const savedWork: SavedProductionWork = {
          base: conflict.from,
          tree: conflict.originalTree,
        };
        production.savedWork = savedWork;
        production.workspace = this.bundle.repository;
        production.sourceRepository = this.bundle.repository;
        production.runtimeRepository = runtimeRepository;
        production.sharedWorkspace = true;
        delete production.sourceIntegration;
        for (const task of pending) {
          task.status = "queued";
          task.sourceRevision = state.sourceRevision;
          task.roleRevision = state.roles.find(
            (role) => role.id === task.roleId,
          )!.revision;
          task.inputCardHash = this.taskCard(state, task)?.hash ?? null;
          task.sessionId = null;
          task.attemptToken = null;
          task.leaseUntil = null;
          task.error = null;
          task.updatedAt = this.iso();
          delete task.leadRetry;
          delete task.submissionBlock;
          if (task.execution) task.execution.observed = null;
        }
        const run = this.executionRun(state, session.runId);
        session.status = "producing";
        run.status = "running";
        const reason =
          "Gesicherte Vorarbeit für die gemeinsame Produktion eingereiht.";
        run.reason = session.reason = reason;
        syncDesignCardStatus(data, session);
        this.event(
          "production.saved_work_queued",
          null,
          `${session.title}: ${reason}`,
        );
        titles.push(session.title ?? id);
      }
      this.writeMeta("basic-design", data);
      return titles;
    });
  }
  private productionControlHash(data: BasicDesignState) {
    return hash(
      JSON.stringify([
        !!data.productionPaused,
        data.sessions
          .filter(isProductionOrder)
          .map((o) => [
            basicDesignControlHash(o),
            o.status,
            !!o.resumeRequested,
          ]),
      ]),
    );
  }
  private controlProduction(
    state: State,
    data: BasicDesignState,
    pause: boolean,
  ) {
    const orders = data.sessions.filter(isProductionOrder);
    const runs = new Map(this.executionRuns(state).map((r) => [r.id, r]));
    const work = (order: BasicDesignSession) =>
      state.tasks.filter((t) => t.runId === order.runId);
    if (pause) {
      this.chargeTime(state);
      data.productionPaused = true;
      for (const order of orders) {
        const run = runs.get(order.runId);
        delete order.resumeRequested;
        if (
          !run ||
          run.status !== "running" ||
          !["producing", "elaborating"].includes(order.status)
        )
          continue;
        order.status = run.status = "paused";
        run.reason = order.reason =
          "Produktion pausiert. Laufende Schritte dürfen ihre Ergebnisse speichern.";
        syncDesignCardStatus(data, order);
      }
      this.writeMeta("production-stall", null);
    } else {
      ensure(
        !orders.some((o) => work(o).some((t) => t.status === "running")),
        "PRODUCTION_DRAINING",
        "Die laufenden Produktionsschritte zuerst abschließen lassen.",
        409,
      );
      delete data.productionPaused;
      for (const order of orders) {
        const run = runs.get(order.runId);
        const tasks = work(order);
        if (
          order.status !== "paused" ||
          run?.status !== "paused" ||
          order.needsIteration ||
          order.needsElaboration ||
          order.returnToBasic ||
          !tasks.length ||
          tasks.some((t) => !["queued", "accepted"].includes(t.status))
        )
          continue;
        this.resumeBasicOrder(state, data, order);
        syncDesignCardStatus(data, order);
      }
    }
    this.writeMeta("basic-design", data);
    this.event(
      pause ? "production.paused" : "production.resumed",
      null,
      pause
        ? "Neue Produktionsschritte gesperrt."
        : "Produktion freigegeben. Fehler bleiben zur Einzelprüfung gesperrt.",
    );
  }
  assertBasicResumable(state: State, session: BasicDesignSession): void {
    const tasks = state.tasks.filter((task) => task.runId === session.runId);
    ensure(
      !session.needsIteration &&
        !session.needsElaboration &&
        ["paused", "attention"].includes(session.status) &&
        tasks.length > 0 &&
        tasks.every(
          (task) =>
            ["queued", "accepted"].includes(task.status) ||
            ((session.production?.workerSlot || session.production?.parallel) &&
              task.status === "running" &&
              task.basicDesign?.kind === "production" &&
              task.basicDesign.productionStage !== "layout"),
        ),
      "BASIC_DESIGN_BUSY",
      "Offene Fehler zuerst ausdrücklich wiederholen; nur pausierte Arbeit fortsetzen.",
      409,
    );
  }
  resumeBasicOrder(
    state: State,
    data: BasicDesignState,
    session: BasicDesignSession,
  ): void {
    this.assertBasicResumable(state, session);
    this.selectBasicOrder(
      state,
      data,
      session,
      state.run?.status !== "running",
    );
    const run = this.executionRun(state, session.runId);
    const tasks = state.tasks.filter((task) => task.runId === session.runId);
    session.status = tasks.some(
      (task) => task.basicDesign?.kind === "production",
    )
      ? "producing"
      : tasks.some((task) =>
            ["elaboration", "specialist"].includes(
              task.basicDesign?.kind ?? "",
            ),
          )
        ? "elaborating"
        : "designing";
    for (const task of tasks.filter((task) => task.status === "queued")) {
      const role = state.roles.find((role) => role.id === task.roleId)!;
      const lead = task.leadRetry;
      if (lead)
        ensure(
          lead.taskId === task.id &&
            lead.from?.attempt === task.attempt &&
            lead.from.inputHash === task.inputHash &&
            lead.from.validSubmissions === this.validSubmissionCount(task.id) &&
            lead.to?.attempt === task.attempt + 1 &&
            lead.to.sourceRevision === task.sourceRevision &&
            lead.to.roleRevision === task.roleRevision &&
            lead.to.inputCardHash === task.inputCardHash,
          "LEAD_RETRY_BINDING_CHANGED",
          "Die noch nicht ausgeführte Leitungsentscheidung besitzt widersprüchliche Ursprungs- oder Zielbindungen.",
          409,
        );
      task.sourceRevision = state.sourceRevision;
      task.roleRevision = role.revision;
      // Bind the new attempt only. Completed attempts retain their execution evidence.
      if (
        task.execution?.requested.model !== role.execution?.model ||
        task.execution?.requested.reasoningEffort !==
          role.execution?.reasoningEffort
      )
        task.sessionId = null;
      if (role.execution)
        task.execution = {
          requested: structuredClone(role.execution),
          observed: null,
        };
      else delete task.execution;
      // Explicit resumption adopts current inputs for the still unclaimed
      // next attempt. Keep the original decision and prior attempt intact.
      if (lead)
        task.leadRetry = {
          ...lead,
          to: {
            ...lead.to,
            sourceRevision: task.sourceRevision,
            roleRevision: task.roleRevision,
          },
        };
    }
    run.status = "running";
    state.chargedAt = this.now();
    session.reason = null;
    run.reason = null;
    delete session.resumeRequested;
    this.event(
      "basic_design.resumed",
      null,
      `${session.title}: Arbeit fortgesetzt.`,
    );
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
    const data = this.basicDesignState();
    if (command === "import_original_cards") {
      this.importOriginalCards(data, p);
      this.writeMeta("basic-design", data);
      return;
    }
    let current = data.sessions.find(
      (session) =>
        session.id ===
        (typeof p.sessionId === "string"
          ? p.sessionId
          : ["start", "pause", "cancel"].includes(command)
            ? this.basicDesignForRun(state.run?.id)?.id
            : data.currentId),
    );
    if (
      current?.resumeRequested &&
      current.runId !== state.run?.id &&
      ["pause", "cancel"].includes(command)
    ) {
      const run = state.previousRuns?.find((run) => run.id === current.runId);
      ensure(
        run,
        "BASIC_DESIGN_RUN_MISSING",
        "Der vorgemerkte Arbeitsblock fehlt.",
        409,
      );
      delete current.resumeRequested;
      current.status = "paused";
      current.reason =
        p.reason === undefined
          ? "Wiederaufnahme zurückgenommen; Auftrag bleibt angehalten."
          : textValue(p.reason, "Pausengrund", 6000);
      run.status = command === "cancel" ? "cancelled" : "paused";
      run.reason = current.reason;
      if (command === "cancel")
        for (const task of state.tasks.filter(
          (task) => task.runId === current.runId && task.status === "queued",
        ))
          task.status = "cancelled";
      syncDesignCardStatus(data, current);
      this.writeMeta("basic-design", data);
      this.event(
        "basic_design.resume_cancelled",
        null,
        `${current.title}: ${current.reason}`,
      );
      return;
    }
    if (
      command === "start" &&
      current &&
      (current.runId !== state.run?.id ||
        current.production?.workerSlot ||
        current.production?.parallel) &&
      (state.run?.status === "running" ||
        state.tasks.some((task) => task.status === "running"))
    ) {
      if (current.needsElaboration) {
        assertBasicApproval(
          current,
          current.latestDraft?.hash,
          current.approval?.decisionHash,
        );
        current.needsElaboration = false;
        this.basicRun(state, current, "elaborating");
        this.enqueueBasicElaboration(state, current);
        this.event(
          "basic_design.elaboration_started",
          null,
          `${current.title}: Kartenausarbeitung gestartet.`,
        );
      } else this.resumeBasicOrder(state, data, current);
      syncDesignCardStatus(data, current);
      this.writeMeta("basic-design", data);
      return;
    }
    const independentCommand = [
      "start_basic_design",
      "select_basic_design",
      "add_basic_design_cards",
      "iterate_basic_design",
      "complete_basic_design_details",
      "approve_basic_design",
    ].includes(command);
    ensure(
      !state.tasks.some(
        (task) => task.runId === state.run?.id && task.status === "running",
      ) ||
        independentCommand ||
        ["pause", "cancel"].includes(command),
      "BASIC_DESIGN_BUSY",
      "Aktive Aufträge zuerst bis zum Ergebnis auslaufen lassen.",
      409,
    );
    if (command === "revise_basic_design_card_text") {
      const production = current?.production;
      const previous = production?.artifact;
      ensure(
        current?.approval &&
          previous?.content.kind === "card" &&
          production &&
          state.run?.id === current.runId &&
          !current.returnToBasic &&
          p.artifactHash === previous.hash &&
          !production.editorialProposal,
        "EDITORIAL_REVISION_UNAVAILABLE",
        "Textkorrekturen benötigen die aktuelle freigegebene Karte ohne offene mechanische Änderung.",
        409,
      );
      if (
        !state.tasks.some(
          (task) =>
            task.runId === current.runId &&
            task.basicDesign?.kind === "production",
        )
      ) {
        ensure(
          state.tasks
            .filter((task) => task.runId === current.runId)
            .every((task) => task.status === "accepted"),
          "EDITORIAL_REVISION_UNAVAILABLE",
          "Die ursprünglichen Fachprüfungen müssen zuerst abgeschlossen sein.",
          409,
        );
        this.beginBasicProduction(state, current);
      }
      const layout = productionStages
        .map((stage) =>
          state.tasks.find(
            (task) =>
              task.runId === current.runId &&
              task.basicDesign?.productionStage === stage,
          ),
        )
        .find((task) => task && task.status !== "accepted");
      ensure(
        layout && ["queued", "failed", "stale"].includes(layout.status),
        "EDITORIAL_REVISION_UNAVAILABLE",
        "Offene Produktion zuerst beenden; fertige Karten benötigen einen neuen Arbeitsauftrag.",
        409,
      );
      ensure(
        Object.keys(p).every((key) =>
          [
            "sessionId",
            "artifactHash",
            "rulesText",
            "reason",
            "editorSessionId",
          ].includes(key),
        ) &&
          p.rulesText &&
          typeof p.rulesText === "object" &&
          !Array.isArray(p.rulesText) &&
          Object.keys(p.rulesText).sort().join("|") === "de|en",
        "INVALID_INPUT",
        "Nur vollständige deutsche und englische Regeltexte dürfen redaktionell geändert werden.",
        422,
      );
      const rules = p.rulesText as Record<string, unknown>;
      const content = structuredClone(previous.content);
      for (const locale of ["de", "en"] as const)
        content.texts[locale].rulesText = textValue(
          rules[locale],
          `${locale}-Regeltext`,
          30000,
        );
      const reason = textValue(p.reason, "Redaktionelle Begründung", 6000);
      const project = this.projects.getProject(previous.projectId);
      const proposed = this.projects.proposeArtifact(project.id, {
        expectedSetRevision: project.setRevision,
        predecessorRevisionId: previous.id,
        author: {
          taskId: `chat:${randomUUID()}`,
          inputHash: hash(JSON.stringify(p)),
          roleId: "coordinator",
          sessionId: p.editorSessionId,
        },
        content,
      });
      const review = this.basicTask(
        state,
        current,
        "specialist",
        "rules-editor",
        current.scope.targetIds,
        [],
      );
      review.objective = `Prüfe ausschließlich diese redaktionelle Kürzung unabhängig gegen die bisherige Fassung UND den unveränderten menschlich freigegebenen Grundentwurf. Zahlen, Kosten, Quellen, Zeitpunkt, gemeinsame Marker, Kopienstapelung, Persistenz und Verbrauch dürfen sich nicht ändern. Allgemeine Regelerläuterungen dürfen in den Designnotizen verbleiben. pass und outcome complete nur bei vollständig gleichbedeutendem DE/EN-Text; sonst verdict revise mit konkretem Textbefund. Keine erneute menschliche Freigabe und keine Regeländerung. ${JSON.stringify({ reason, previous: previous.content.texts, proposed: proposed.content.kind === "card" ? proposed.content.texts : null, proposedHash: proposed.hash })}`;
      production.editorialProposal = {
        artifact: structuredClone(proposed),
        reason,
        reviewTaskId: review.id,
      };
      if (layout.attempt > 0 && layout.startedAt)
        this.recordFailedOutcome(layout);
      layout.status = "queued";
      layout.error = null;
      layout.result = null;
      layout.sessionId = null;
      delete layout.leadRetry;
      delete layout.submissionBlock;
      layout.dependsOn.push(review.id);
      layout.sourceRevision = state.sourceRevision;
      layout.roleRevision = state.roles.find(
        (role) => role.id === layout.roleId,
      )!.revision;
      current.status = "producing";
      current.reason =
        "Regelredaktion prüft den gekürzten Drucktext; Grunddesignfreigabe bleibt erhalten.";
      state.run.status = "running";
      state.run.reason = current.reason;
      state.chargedAt = this.now();
      syncDesignCardStatus(data, current);
      this.writeMeta("basic-design", data);
      this.event("basic_design.editorial_proposed", review.id, current.reason);
      return;
    }
    if (command === "reconcile_basic_design") {
      ensure(
        state.run?.status !== "running",
        "BASIC_DESIGN_BUSY",
        "Laufende Arbeit vor der Bestandsbereinigung pausieren.",
        409,
      );
      if (!data.cards) {
        data.cards = [];
        for (const order of data.sessions) {
          linkDesignCards(data, order);
          for (const iteration of order.iterations) {
            if (iteration.inputDraft === undefined) {
              const original = this.db
                .prepare(
                  "SELECT value FROM inputs WHERE taskId=? ORDER BY attempt LIMIT 1",
                )
                .get(iteration.taskIds[0] ?? "") as
                | { value: string }
                | undefined;
              if (original) {
                const context = (JSON.parse(original.value) as AgentInput)
                  .basicDesign;
                ensure(
                  context?.sessionId === order.id &&
                    context.iteration === iteration.number,
                  "BASIC_DESIGN_INPUT_MISSING",
                  "Ursprüngliche Eingabe dieser Designrunde ist nicht korrekt gebunden.",
                  409,
                );
                iteration.inputDraft = context.previousDraft;
              } else {
                ensure(
                  iteration.number === 1,
                  "BASIC_DESIGN_INPUT_MISSING",
                  "Ursprüngliche Eingabe einer späteren Designrunde fehlt.",
                  409,
                );
                iteration.inputDraft = null;
              }
            }
            if (iteration.draft)
              publishDesignCards(
                data,
                order,
                iteration.draft.cards,
                this.iso(),
                `Übernommene Designrunde ${iteration.number}`,
                iteration.number,
              );
          }
          if (order.latestDraft)
            publishDesignCards(
              data,
              order,
              order.latestDraft.cards,
              this.iso(),
              "Zuletzt vorgelegter Entwurf dieses Auftrags",
            );
          syncDesignCardStatus(data, order);
        }
      }
      if (p.titles !== undefined) {
        ensure(
          p.titles && typeof p.titles === "object" && !Array.isArray(p.titles),
          "INVALID_INPUT",
          "Auftragstitel als Zuordnung von ID zu Titel angeben.",
          422,
        );
        for (const [id, title] of Object.entries(
          p.titles as Record<string, unknown>,
        )) {
          const order = data.sessions.find((order) => order.id === id);
          ensure(
            order,
            "BASIC_DESIGN_NOT_FOUND",
            "Auftrag für die Umbenennung fehlt.",
            404,
          );
          order.title = textValue(title, "Auftragstitel", 160);
        }
      }
      this.reconcileBasicScopes(state, data);
      this.writeMeta("basic-design", data);
      this.event(
        "basic_design.cards_reconciled",
        null,
        `${designCards(data).length} gemeinsame Karteneinträge mit Auftragsverknüpfungen und getrennten früheren Fassungen.`,
      );
      return;
    }
    designCards(data);
    if (command !== "start_basic_design" && typeof p.sessionId === "string") {
      ensure(
        current,
        "BASIC_DESIGN_NOT_FOUND",
        "Designauftrag nicht gefunden.",
        404,
      );
      this.selectBasicOrder(
        state,
        data,
        current,
        ["start", "pause", "cancel"].includes(command) &&
          state.run?.status !== "running",
      );
    }
    if (command === "select_basic_design") {
      this.writeMeta("basic-design", data);
      return;
    }
    if (command === "start_basic_design") {
      ensure(
        state.run?.status !== "running" ||
          Boolean(this.basicDesignForRun(state.run.id)),
        "BASIC_DESIGN_BUSY",
        "Der laufende allgemeine Setarbeitsblock muss vor einem neuen Grunddesign auslaufen. Unabhängige Grunddesign- und Kartenumsetzungsaufträge können eingereiht werden.",
        409,
      );
      let set: BasicDesignSession["set"],
        targets: BasicTarget[],
        selector: BasicSelection;
      if (p.newSet) {
        ensure(
          !p.selection &&
            !p.setId &&
            typeof p.newSet === "object" &&
            !Array.isArray(p.newSet),
          "INVALID_INPUT",
          "Neues Set oder bestehende Auswahl eindeutig angeben.",
          422,
        );
        const value = p.newSet as Record<string, unknown>;
        const setId = `basic-set-${randomUUID()}`;
        set = {
          kind: "new",
          id: setId,
          title: textValue(value.title, "Setname", 160),
          brief: textValue(value.brief, "Setbrief", 30000),
        };
        const seeds = value.seeds ?? [];
        ensure(
          Array.isArray(seeds) && seeds.length <= 80,
          "BASIC_DESIGN_EMPTY_SELECTION",
          "Höchstens 80 Arbeitsideen angeben; ein neuer Setauftrag darf zunächst ohne Karten beginnen.",
          422,
        );
        targets = seeds.map((seed, index) => ({
          id: `card:${setId}-${index + 1}`,
          title: `Arbeitsidee ${index + 1}`,
          side: null,
          cardType: null,
          seed: textValue(seed, "Arbeitsidee", 6000),
          sourceHash: null,
        }));
        if (value.production !== undefined) {
          ensure(
            this.production && this.designDefaults,
            "PRODUCTION_UNAVAILABLE",
            "Originalkartenimport benötigt den aktiven Produktionscontroller.",
            409,
          );
          const production = sourceSetProduction(
            value.production,
            this.bundle.repository,
            targets.length,
          );
          set.production = production;
          targets = targets.map((target, index) => {
            const card = production.cards[index]!;
            return {
              ...target,
              id: card.targetId,
              title: card.title,
              side: card.side,
              cardType: card.cardType,
              sourceHash: hash(target.seed),
            };
          });
          this.projects.createProject(set.id, {
            title: { de: set.title, en: set.title },
            goal: set.brief,
            binding: {
              setBriefHash: hash(set.brief),
              defaultsHash: this.designDefaults.hash,
              sourceRevision: this.semanticSourceRevision(),
            },
            allowedKinds: ["theory", "documentation", "implementation"],
            phase: "cards",
          });
        }
        selector = { kind: "seeds" };
      } else {
        const catalog = this.basicTargets(
          p.setId === undefined ? undefined : textValue(p.setId, "Set-ID", 160),
        );
        set = catalog.set;
        ensure(
          !data.sessions.some(
            (order) => order.set.id === set.id && order.set.originalImport,
          ),
          "ORIGINAL_CARD_DESIGN_UNAVAILABLE",
          "Dieses Studio-Projekt ist an Originalfassungen gebunden.",
          409,
        );
        ensure(
          p.selection &&
            typeof p.selection === "object" &&
            !Array.isArray(p.selection),
          "BASIC_DESIGN_EMPTY_SELECTION",
          "Kartenauswahl fehlt.",
          422,
        );
        const value = p.selection as Record<string, unknown>;
        if (value.kind === "additions") {
          ({ targets, selector } = basicDesignAdditionScope(set.id, value));
          textValue(p.directives, "Auftragstext", 12000);
        } else if (value.kind === "seeds") {
          ensure(
            Array.isArray(value.seeds) &&
              value.seeds.length > 0 &&
              value.seeds.length <= 80,
            "BASIC_DESIGN_EMPTY_SELECTION",
            "Eine bis 80 zusätzliche Kartenideen angeben.",
            422,
          );
          targets = value.seeds.map((seed) => {
            ensure(
              seed &&
                typeof seed === "object" &&
                !Array.isArray(seed) &&
                ["corp", "runner"].includes(seed.side) &&
                basicCardTypes.includes(seed.cardType) &&
                (seed.side === "corp"
                  ? ["agenda", "ice", "asset", "upgrade", "operation"]
                  : ["program", "hardware", "resource", "event"]
                ).includes(seed.cardType),
              "BASIC_DESIGN_SCOPE_MISMATCH",
              "Zusätzliche Kartenideen benötigen eine Seite und einen Kartentyp.",
              422,
            );
            return {
              id: `card:${set.id}-idea-${randomUUID()}`,
              title: textValue(seed.title, "Arbeitstitel", 160),
              side: seed.side,
              cardType: seed.cardType,
              seed: textValue(seed.seed, "Arbeitsidee", 6000),
              sourceHash: null,
            };
          });
          selector = { kind: "seeds" };
        } else if (value.kind === "cards") {
          ensure(
            Array.isArray(value.targetIds) &&
              value.targetIds.every((id) => typeof id === "string") &&
              new Set(value.targetIds).size === value.targetIds.length,
            "BASIC_DESIGN_EMPTY_SELECTION",
            "Eindeutige Kartenziele angeben.",
            422,
          );
          const ids = value.targetIds as string[];
          ensure(
            ids.every((id) =>
              catalog.targets.some((target) => target.id === id),
            ),
            "BASIC_DESIGN_SCOPE_MISMATCH",
            "Mindestens ein ausgewähltes Kartenziel existiert nicht im gewählten Set.",
            422,
          );
          selector = { kind: "cards", targetIds: [...ids] };
          targets = ids.map(
            (id) => catalog.targets.find((target) => target.id === id)!,
          );
        } else if (value.kind === "type") {
          const cardType = textValue(value.cardType, "Kartentyp", 80);
          selector = { kind: "type", cardType };
          targets = catalog.targets.filter(
            (target) => target.cardType === cardType,
          );
        } else {
          ensure(
            value.kind === "all",
            "INVALID_INPUT",
            "Unbekannte Kartenauswahl.",
            422,
          );
          selector = { kind: "all" };
          targets = catalog.targets;
        }
      }
      ensure(
        targets.length > 0 || Boolean(p.newSet),
        "BASIC_DESIGN_EMPTY_SELECTION",
        "Die Auswahl enthält keine Karten.",
        422,
      );
      ensure(
        p.directives === undefined ||
          (typeof p.directives === "string" && p.directives.length <= 12000),
        "INVALID_INPUT",
        "Optionale Designanweisungen müssen Text mit höchstens 12000 Zeichen sein.",
        422,
      );
      const directives =
        typeof p.directives === "string" ? p.directives.trim() : "";
      this.assertBasicTargetsIdle(
        state,
        data,
        set.id,
        targets.map((target) => target.id),
      );
      const workflow = this.workflow();
      if (
        workflow &&
        !["cancelled", "design_ready"].includes(workflow.status)
      ) {
        workflow.status = "paused";
        workflow.reason =
          "Bisheriger Arbeitsblock für den ausdrücklich beauftragten Basisdesignzyklus ausgesetzt; bisherige Karten und Nachweise bleiben erhalten.";
        this.saveWorkflow(workflow);
      }
      const session: BasicDesignSession = {
        id: randomUUID(),
        title:
          p.title === undefined
            ? selector.kind === "additions"
              ? `${set.title} · ${targets.length} neue Karten`
              : targets.length === 1
                ? `${targets[0]!.title} überarbeiten`
                : `${set.title} · Grunddesign`
            : textValue(p.title, "Auftragstitel", 160),
        runId: "",
        set,
        scope: {
          selector,
          targets: structuredClone(targets),
          targetIds: targets.map((target) => target.id),
        },
        status: "designing",
        directives,
        iteration: 0,
        latestDraft: null,
        iterations: [],
        approval: null,
        approvalHistory: [],
        reason: null,
        elaborations: [],
        specialistReports: [],
        returnToBasic: null,
      };
      linkDesignCards(data, session);
      this.invalidateBasicApprovals(data, session);
      data.sessions.push(session);
      data.currentId = session.id;
      this.reconcileBasicScopes(state, data);
      if (targets.length)
        this.requestBasicIteration(state, session, directives, data);
      else {
        const queued =
          state.run?.status === "running" ||
          state.tasks.some((task) => task.status === "running");
        this.basicRun(state, session, "designing", queued);
        session.status = "paused";
        session.reason =
          "Setauftrag angelegt. Erste Kartenideen können im Chat ergänzt werden; noch keine Karten oder Designaufgaben angelegt.";
        if (!queued) {
          state.run!.status = "paused";
          state.run!.reason = session.reason;
        }
      }
      syncDesignCardStatus(data, session);
    } else {
      ensure(
        current &&
          (state.run?.id === current.runId ||
            independentCommand ||
            (["start", "pause", "cancel"].includes(command) &&
              this.executionRuns(state).some(
                (run) => run.id === current.runId,
              ))),
        "BASIC_DESIGN_NOT_FOUND",
        "Kein aktueller Basisdesignzyklus vorhanden.",
        409,
      );
      if (command === "add_basic_design_cards") {
        ensure(
          current.iteration === 0 &&
            current.scope.targetIds.length === 0 &&
            current.set.kind === "new",
          "BASIC_DESIGN_SCOPE_MISMATCH",
          "Erste Kartenideen können einem neuen Setauftrag ohne Karten zugeordnet werden.",
          409,
        );
        ensure(
          Array.isArray(p.seeds) && p.seeds.length > 0 && p.seeds.length <= 80,
          "BASIC_DESIGN_EMPTY_SELECTION",
          "Eine bis 80 Kartenideen angeben.",
          422,
        );
        current.scope.targets = p.seeds.map((seed, index) => ({
          id: `card:${current.set.id}-${index + 1}`,
          title: `Arbeitsidee ${index + 1}`,
          side: null,
          cardType: null,
          seed: textValue(seed, "Arbeitsidee", 6000),
          sourceHash: null,
        }));
        current.scope.targetIds = current.scope.targets.map(
          (target) => target.id,
        );
        current.linkedTargetIds = [...current.scope.targetIds];
        linkDesignCards(data, current);
        this.requestBasicIteration(state, current, current.directives, data);
      } else if (["start", "pause", "cancel"].includes(command)) {
        if (command === "start" && current.needsElaboration) {
          assertBasicApproval(
            current,
            current.latestDraft?.hash,
            current.approval?.decisionHash,
          );
          current.needsElaboration = false;
          this.basicRun(state, current, "elaborating");
          this.enqueueBasicElaboration(state, current);
        } else if (command === "start") {
          this.resumeBasicOrder(state, data, current);
        } else {
          delete current.resumeRequested;
          this.chargeTime(state);
          const run = this.executionRun(state, current.runId);
          run.status = command === "cancel" ? "cancelled" : "paused";
          current.status = "paused";
          current.reason =
            p.reason === undefined
              ? "Basisdesign angehalten; Entwürfe und Ergebnisse bleiben erhalten."
              : textValue(p.reason, "Pausengrund", 6000);
          run.reason = current.reason;
          if (command === "cancel")
            for (const task of state.tasks.filter(
              (task) =>
                task.runId === current.runId &&
                ["running", "queued"].includes(task.status),
            )) {
              task.status = "cancelled";
              task.attemptToken = null;
              task.leaseUntil = null;
            }
        }
      } else {
        ensure(
          !current.set.originalImport ||
            !["iterate_basic_design", "complete_basic_design_details"].includes(
              command,
            ),
          "ORIGINAL_CARD_DESIGN_UNAVAILABLE",
          "Diese Kartenfassung ist an das Original gebunden.",
          409,
        );
        ensure(
          p.sessionId === current.id &&
            p.draftHash === (current.latestDraft?.hash ?? null) &&
            (current.latestDraft || command === "iterate_basic_design"),
          "BASIC_DESIGN_STALE_APPROVAL",
          "Dieser Entwurf wurde inzwischen ersetzt. Aktuelle Fassung neu prüfen.",
          409,
        );
        for (const card of designCards(data).filter(
          (card) =>
            current!.latestDraft &&
            card.currentOrderId === current!.id &&
            card.current,
        ))
          ensure(
            current.latestDraft?.cards.some(
              (sketch) =>
                sketch.targetId === card.targetId &&
                isDeepStrictEqual(sketch, card.current!.sketch),
            ),
            "BASIC_DESIGN_CARD_CHANGED",
            "Der Auftrag muss den gemeinsamen aktuellen Kartenstand verwenden.",
            409,
          );
        if (command === "complete_basic_design_details") {
          const draft = current.latestDraft!;
          ensure(
            ["awaiting_approval", "design_queued"].includes(current.status) &&
              !current.approval,
            "BASIC_DESIGN_APPROVAL_REQUIRED",
            "Planungsdetails werden am noch nicht freigegebenen Grundentwurf ergänzt.",
            409,
          );
          ensure(
            Array.isArray(p.cards) &&
              p.cards.length > 0 &&
              new Set(p.cards.map((card) => card?.targetId)).size ===
                p.cards.length &&
              p.cards.every((card) =>
                current.scope.targetIds.includes(card?.targetId),
              ),
            "BASIC_DESIGN_SCOPE_MISMATCH",
            "Planungsdetails müssen eindeutige Ziele dieses Entwurfs benennen.",
            422,
          );
          ensure(
            p.cards.every((card) =>
              Object.keys(card).every((field) =>
                [
                  "targetId",
                  "workingTitle",
                  "workingTitleEn",
                  "nameRationale",
                  "proposedRulesText",
                  "comparisons",
                ].includes(field),
              ),
            ),
            "INVALID_INPUT",
            "Planungsdetails ergänzen Arbeitstitel, Namensherleitung, voraussichtlichen Kartentext und Vergleichskarten; Änderungen der Mechanik gehören in die Designrunde.",
            422,
          );
          this.assertBasicTargetsIdle(
            state,
            data,
            current.set.id,
            p.cards.map((card) => card.targetId),
          );
          const updates = new Map(
            // This command supplements the review display; mechanics use the design loop.
            p.cards.map((card) => [
              card.targetId,
              {
                ...basicPlanningDetails(
                  {
                    ...draft.cards.find(
                      (sketch) => sketch.targetId === card.targetId,
                    ),
                    ...card,
                  },
                  this.referenceCorpus?.cards ?? [],
                ),
                ...(card.workingTitle === undefined
                  ? {}
                  : {
                      workingTitle: textValue(
                        card.workingTitle,
                        "Deutscher Arbeitstitel",
                        160,
                      ),
                    }),
              },
            ]),
          );
          const previousHash = draft.hash;
          const replacements = new Map<string, string>();
          for (const card of draft.cards) {
            const details = updates.get(card.targetId);
            if (!details) continue;
            if (
              details.workingTitle &&
              details.workingTitle !== card.workingTitle
            )
              replacements.set(card.workingTitle, details.workingTitle);
            if (
              card.workingTitleEn &&
              details.workingTitleEn !== card.workingTitleEn
            )
              replacements.set(card.workingTitleEn, details.workingTitleEn);
          }
          // Explicit grammatical forms keep German name references readable
          // when a former single noun becomes a phrase. These are editorial
          // references to an identified renamed card, not new card effects.
          ensure(
            p.nameReferenceEdits === undefined ||
              Array.isArray(p.nameReferenceEdits),
            "INVALID_INPUT",
            "Namensverweise benötigen eine Liste.",
            422,
          );
          const currentText = [
            draft.summary,
            ...draft.cards.flatMap((card) => [
              card.effect,
              card.workingValues,
              card.function,
              card.strengths,
              card.weaknesses,
              card.nameRationale ?? "",
              card.proposedRulesText ?? "",
              ...(card.comparisons ?? []).flatMap((comparison) => [
                comparison.similarity,
                comparison.difference,
              ]),
            ]),
          ].join("\n");
          for (const edit of p.nameReferenceEdits ?? []) {
            const original = draft.cards.find(
              (card) => card.targetId === edit?.targetId,
            );
            const changed = updates.get(edit?.targetId);
            const from = textValue(edit?.from, "Bisheriger Namensverweis", 500);
            const to = textValue(edit?.to, "Neuer Namensverweis", 500);
            ensure(
              original &&
                changed &&
                (from.includes(original.workingTitle) ||
                  (original.workingTitleEn &&
                    from.includes(original.workingTitleEn))) &&
                (to.includes(changed.workingTitle ?? original.workingTitle) ||
                  to.includes(changed.workingTitleEn)) &&
                currentText.includes(from),
              "BASIC_DESIGN_NAME_REFERENCE_INVALID",
              "Namenskorrektur benötigt einen vorhandenen Verweis auf die gebundene umbenannte Karte.",
              422,
            );
            replacements.set(from, to);
          }
          // Protect already updated names from matching a shorter old title,
          // for example Airlock inside the new title Inner Airlock.
          for (const card of draft.cards) {
            const details = updates.get(card.targetId);
            for (const title of [
              details?.workingTitle,
              details?.workingTitleEn,
            ])
              if (title && !replacements.has(title))
                replacements.set(title, title);
          }
          const escaped = [...replacements.keys()]
            .sort((a, b) => b.length - a.length)
            .map((title) => title.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"));
          const reference = escaped.length
            ? new RegExp(
                `(?<![\\p{L}\\p{N}_])(?:${escaped.join("|")})(?![\\p{L}\\p{N}_])`,
                "gu",
              )
            : null;
          const rename = (text: string) =>
            reference
              ? text.replace(reference, (matched) => replacements.get(matched)!)
              : text;
          current.latestDraft = basicDraft(
            current.iteration,
            rename(draft.summary),
            draft.cards.map((card) => {
              const details = updates.get(card.targetId);
              const updated = { ...card, ...details };
              for (const field of [
                "effect",
                "workingValues",
                "function",
                "strengths",
                "weaknesses",
              ] as const)
                updated[field] = rename(updated[field]);
              if (updated.nameRationale)
                updated.nameRationale = rename(updated.nameRationale);
              if (updated.proposedRulesText)
                updated.proposedRulesText = rename(updated.proposedRulesText);
              if (updated.comparisons)
                updated.comparisons = updated.comparisons.map((comparison) => ({
                  ...comparison,
                  similarity: rename(comparison.similarity),
                  difference: rename(comparison.difference),
                }));
              return updated;
            }),
          );
          publishDesignCards(
            data,
            current,
            current.latestDraft.cards,
            this.iso(),
            "Arbeitstitel, Motiv, Kartentext oder Vergleichsbelege im Chat ergänzt",
          );
          this.event(
            "basic_design.details_updated",
            null,
            `Arbeitstitel, Namensherleitung, voraussichtlichen Kartentext oder belegte Vergleichskarten ergänzt: ${previousHash} → ${current.latestDraft.hash}. Eigene Namensverweise aktualisiert; Mechanik und Werte unverändert.`,
          );
        } else if (command === "iterate_basic_design") {
          current.set = this.basicTargets(current.set.id).set;
          this.invalidateBasicApprovals(data, current);
          this.requestBasicIteration(
            state,
            current,
            textValue(p.directives, "Überarbeitungsanweisungen", 12000),
            data,
          );
        } else {
          ensure(
            command === "approve_basic_design" &&
              current.status === "awaiting_approval",
            "BASIC_DESIGN_APPROVAL_REQUIRED",
            "Nur ein zur menschlichen Prüfung vorgelegter Basisentwurf kann freigegeben werden.",
            409,
          );
          ensure(
            Array.isArray(p.targetIds) &&
              p.targetIds.length === current.scope.targetIds.length &&
              new Set(p.targetIds).size === current.scope.targetIds.length &&
              current.scope.targetIds.every((id) =>
                (p.targetIds as unknown[]).includes(id),
              ),
            "BASIC_DESIGN_STALE_APPROVAL",
            "Freigabe muss genau die angezeigte fixierte Kartenmenge binden.",
            409,
          );
          const approval = {
            draftHash: current.latestDraft!.hash,
            targetIds: [...current.scope.targetIds],
            activeTargetIds: [...current.scope.targetIds],
            approvedAt: this.iso(),
          };
          if (this.production) {
            current.approvalHistory.push(structuredClone(approval));
            const cards = designCards(data).filter(
              (card) =>
                card.setId === current!.set.id &&
                current!.scope.targetIds.includes(card.targetId),
            );
            for (const card of cards)
              this.releaseBasicCard(state, data, {
                setId: card.setId,
                targetId: card.targetId,
                versionHash: card.current!.hash,
              });
            this.writeMeta("basic-design", data);
            return;
          }
          current.approval = approval;
          current.approvalHistory.push(structuredClone(approval));
          const queued =
            (state.run?.status === "running" ||
              state.tasks.some((task) => task.status === "running")) &&
            state.run?.id !== current.runId;
          this.basicRun(state, current, "elaborating", queued);
          current.needsElaboration = queued;
          if (!queued) this.enqueueBasicElaboration(state, current);
          this.event(
            "basic_design.human_approved",
            null,
            `Menschliche Freigabe des exakten Entwurfs ${approval.draftHash}: ${approval.targetIds.join(", ")}.`,
          );
        }
      }
      syncDesignCardStatus(data, current);
    }
    this.writeMeta("basic-design", data);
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
    const meta = task.workflow!;
    const project = this.projects.getProject(workflow.projectId);
    if (meta.kind === "reserve") {
      ensure(
        meta.reserveCandidate,
        "PROJECT_RESERVE_SOURCE",
        "Gebundener Vorratsvorschlag fehlt.",
        409,
      );
      this.validateReserveSource(workflow, meta.reserveCandidate);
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
      const skeleton = this.reserveSkeleton(workflow)!;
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
        assessProjectPlan(envelope, this.projectPlanContext(state, workflow)),
      );
      const slots = this.projectHeads(workflow).flatMap((artifact) =>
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
      this.readReserveReturn(state, task, result, workflow);
      if (result.verdict === "revise") return;
    }
    if (!["structure", "design"].includes(meta.kind)) {
      meta.issueResolutions = result.proposal ? issueEnvelope(result) : [];
      this.validateIssueResolutions(task, workflow, result.verdict);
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
      const skeleton = this.projectHeads(workflow).find(
        (revision) => revision.content.kind === "set_skeleton",
      )?.content;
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
          .map((id) => this.projects.getArtifactRevision(id))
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
          JSON.stringify(this.projects.getArtifactRevision(head).content) !==
            JSON.stringify(artifact.content),
        "PROJECT_NO_CONTENT_PROGRESS",
        "Unveränderte Karten-/Gerüstfassung ist keine neue fachliche Version.",
        422,
      );
      return this.projects.proposeArtifact(workflow.projectId, {
        expectedSetRevision: meta.baseSetRevision,
        predecessorRevisionId: artifact.predecessorRevisionId,
        author: this.actor(task),
        content: artifact.content,
      });
    });
    meta.proposedRevisionIds = revisions.map((revision) => revision.id);
    meta.designAttempts++;
    this.event(
      "project.artifact_proposed",
      task.id,
      `${revisions.length} gebundene Entwurfsfassung(en) vorgelegt; keine Inhaltsübernahme oder Produktfreigabe.`,
    );
  }
  finishProjectAcceptance(
    state: State,
    reviewer: Task,
    output: WorkerOutput["result"],
    workflow: ProjectWorkflow,
  ): void {
    const targets = reviewer.reviewOf.map((id) => this.findTask(state, id));
    if (targets.some((target) => target.workflow?.kind === "reserve")) {
      this.finishReserveAcceptance(state, reviewer, output, workflow, targets);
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
        envelope.planDecisions.some(
          (decision) => decision.taskId === target.id,
        ),
    );
    const revisionIds = decidedTargets.flatMap(
      (target) => target.workflow!.proposedRevisionIds,
    );
    const planTasks = decidedTargets.filter((target) => target.workflow!.plan);
    ensure(
      envelope.revisionDecisions.length === revisionIds.length &&
        new Set(
          envelope.revisionDecisions.map((decision) => decision.revisionId),
        ).size === revisionIds.length &&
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
      if (
        performance.decision === "blocked" &&
        !decidedTargets.includes(target)
      )
        continue;
      let returned = false,
        blocked = false;
      const reasons: string[] = [];
      for (const revisionId of meta.proposedRevisionIds) {
        const decision = envelope.revisionDecisions.find(
          (decision) => decision.revisionId === revisionId,
        )!;
        const revision = this.projects.getArtifactRevision(revisionId);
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
          (decision.decision !== "commit" ||
            performance.decision === "accept") &&
            (performance.decision !== "blocked" ||
              decision.decision === "block"),
          "PROJECT_REVIEW_NOT_ACCEPTED",
          "Zurückgegebene Prüfleistung darf keinen Inhalt übernehmen.",
          422,
        );
        const bound = {
          kind: "design_revision_commit" as const,
          revisionId,
          revisionHash: revision.hash,
          authorInputHash: target.inputHash,
          reviewer: this.actor(reviewer),
          decision: decision.decision,
          reason: decision.reason,
        };
        // applyDesignDecisions also checks independent actor/task/role/session.
        if (decision.decision === "commit")
          workflow.pendingDecisions.push(bound);
        else
          this.projects.applyDesignDecisions(
            workflow.projectId,
            this.projects.getProject(workflow.projectId).setRevision,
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
        const author = this.actor(target),
          independent = this.actor(reviewer);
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
          assessProjectPlan(
            meta.plan,
            this.projectPlanContext(state, workflow),
          );
          workflow.acceptedPlan = {
            envelope: meta.plan,
            proof: {
              kind: "work_plan_commit",
              planHash: meta.planHash!,
              author,
              reviewer: independent,
              reason: decision.reason,
            },
            ownerReviewStateHash: this.projectReviewDigest(workflow),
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
        this.projectAttention(
          state,
          workflow,
          `Inhaltsübernahme blockiert: ${reasons.join(" ")}`,
        );
      } else if (returned)
        this.returnProjectAuthor(state, target, workflow, reasons.join(" "));
    }
    this.resolveReserveFeedback(state, workflow);
    this.saveWorkflow(workflow);
  }
  finishReserveAcceptance(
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
    this.validateReserveSource(workflow, meta.reserveProgram);
    assessReserveProgram(
      meta.reserveProgram,
      meta.reserveCandidate,
      this.reserveSkeleton(workflow)!,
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
      const author = this.actor(target),
        independent = this.actor(reviewer);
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
      if (this.startedGlobalReview(state, workflow))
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
      this.event(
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
      this.returnProjectAuthor(state, target, workflow, decision.reason);
    } else {
      this.projectAttention(
        state,
        workflow,
        `Vorratsprogramm blockiert: ${decision.reason}`,
      );
    }
    this.saveWorkflow(workflow);
  }
  validSubmissionCount(taskId: string): number {
    const { count } = this.db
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
  authorSubmissionCount(taskId: string): number {
    const count = this.validSubmissionCount(taskId);
    ensure(
      count > 0,
      "AUTHOR_SUBMISSION_EVIDENCE_MISSING",
      "Die vorgelegte Autorenleistung benötigt einen gespeicherten Ergebnisnachweis.",
      409,
    );
    return count;
  }
  returnProjectAuthor(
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
    if (this.authorSubmissionCount(task.id) >= 3) {
      task.status = "changes_requested";
      this.projectAttention(
        state,
        workflow,
        `Nach drei Autorenfassungen weiterhin konkrete Inhaltsrückgabe: ${reason}`,
      );
      return;
    }
    this.bindReturnedAssignment(state, task);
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
      this.bindReturnedAssignment(state, dependency);
      dependency.status = "queued";
      dependency.result = null;
      dependency.acceptance = null;
      dependency.attemptToken = null;
      dependency.leaseUntil = null;
      dependency.error = null;
    }
    this.event(
      "project.content_returned",
      task.id,
      `Automatische gezielte Überarbeitung durch ursprüngliche Autorenrolle: ${reason}`,
    );
  }
  collectProjectIssues(workflow: ProjectWorkflow, task: Task): void {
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
  validateIssueResolutions(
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
  applyIssueResolutions(workflow: ProjectWorkflow, task: Task): void {
    this.validateIssueResolutions(task, workflow);
    const author = this.actor(task);
    ensure(
      this.acceptedProjectTask(task),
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
      this.event(
        "project.issue_decided",
        task.id,
        `${issue.id}: ${resolution.decision} · ${resolution.evidence}`,
      );
    }
  }
  projectReadyForFinal(
    state: State,
    workflow: ProjectWorkflow,
    allowGlobalIssues = false,
  ): boolean {
    const snapshot = this.projectSnapshot()!;
    if (
      !snapshot.counts.slots ||
      snapshot.counts.slots !== snapshot.counts.cards ||
      snapshot.counts.slots < workflow.slotRange.min ||
      snapshot.counts.slots > workflow.slotRange.max ||
      workflow.issues.some(
        (issue) =>
          issue.open && (!allowGlobalIssues || issue.targets.length > 0),
      )
    )
      return false;
    const accepted = state.tasks.filter(
      (task) =>
        task.workflow?.projectId === workflow.projectId &&
        this.acceptedProjectTask(task),
    );
    if (
      !designerRoles.every((role) =>
        accepted.some(
          (task) => task.roleId === role && task.workflow!.kind === "design",
        ),
      )
    )
      return false;
    const active = this.projects.planningState(
      workflow.projectId,
      this.projectReviewDigest(workflow),
    ).cardIds;
    const slots = this.currentSlotHashes(workflow);
    return snapshot.artifacts
      .filter(
        (artifact) =>
          artifact.content.kind === "card" &&
          active.includes(artifact.artifactId),
      )
      .every((artifact) =>
        cardReviewRoles.every((role) =>
          this.hasCurrentCardReview(
            accepted,
            role,
            artifact,
            slots.get(artifact.artifactId),
          ),
        ),
      );
  }
  projectProgressDigest(state: State, workflow: ProjectWorkflow): string {
    const heads = this.projectHeads(workflow);
    const accepted = state.tasks.filter(
      (task) =>
        task.workflow?.projectId === workflow.projectId &&
        this.acceptedProjectTask(task),
    );
    const slots = this.currentSlotHashes(workflow);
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
            (head) =>
              head.content.kind === "card" && slots.has(head.artifactId),
          )
          .map((head) => ({
            id: head.artifactId,
            hash: head.hash,
            passedRoles: cardReviewRoles.filter((role) =>
              this.hasCurrentCardReview(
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
  /** One durable transition in the existing owner transaction; no second loop.
   * Checkpoint reservation, next Run and Tasks either commit together or not at all. */
  advanceProject(): boolean {
    const run = this.readMeta<State>("state")?.run;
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
    const activeTasks = tasks.filter(
      (task) => task.status === "running",
    ).length;
    let unmeasuredAttempts = 0;
    let partialAttempts = 0;
    if (tasks.length) {
      const rows = this.db
        .prepare(
          `SELECT i.taskId,i.attempt,o.value FROM inputs i LEFT JOIN outputs o ON o.taskId=i.taskId AND o.attempt=i.attempt WHERE i.taskId IN (${tasks.map(() => "?").join(",")})`,
        )
        .all(...tasks.map((task) => task.id)) as {
        taskId: string;
        attempt: number;
        value: string | null;
      }[];
      for (const row of rows) {
        if (
          tasks.some(
            (task) =>
              task.id === row.taskId &&
              task.attempt === row.attempt &&
              task.status === "running",
          )
        )
          continue;
        const outcome =
          row.value === null
            ? null
            : (JSON.parse(row.value) as {
                status?: string;
                usage?: Task["usage"];
                usageEvidence?: Task["usageEvidence"];
              });
        if (!outcome?.usage) unmeasuredAttempts++;
        else if (
          outcome.status === "failed" &&
          outcome.usageEvidence?.complete !== true
        )
          partialAttempts++;
      }
    }
    return {
      complete:
        activeTasks === 0 && unmeasuredAttempts === 0 && partialAttempts === 0,
      activeTasks,
      unmeasuredAttempts,
      partialAttempts,
    };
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
        this.writeEncodedMeta("state", serialized);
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
  /** Internal execution state; no card, project or history projections. */
  executionState(): Pick<Snapshot, "revision" | "run" | "tasks"> {
    const state = this.readMeta<State>("state");
    const owner = this.readMeta<Owner>("owner");
    ensure(state && owner, "STATE_MISSING", "Studiostand fehlt.", 500);
    this.projectExecutionLiveness(state, owner);
    return { revision: state.revision, run: state.run, tasks: state.tasks };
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
    const state = this.readMeta<State>("state");
    ensure(state, "STATE_MISSING", "Studiostand fehlt.", 500);
    const run =
      state.run?.id === id
        ? state.run
        : state.previousRuns?.find((candidate) => candidate.id === id);
    ensure(
      run,
      "UNKNOWN_RUN",
      "Für diesen Lauf ist kein gespeicherter Laufdatensatz vorhanden.",
      404,
    );
    const tasks = state.tasks.filter((task) => task.runId === id);
    let firstInput: string | undefined;
    for (const task of tasks) {
      const row = this.db
        .prepare(
          "SELECT value FROM inputs WHERE taskId=? ORDER BY attempt LIMIT 1",
        )
        .get(task.id) as { value: string } | undefined;
      if (row) {
        firstInput = row.value;
        break;
      }
    }
    return {
      usageCoverage: this.usageCoverage(tasks),
      run,
      tasks,
      setBrief: firstInput
        ? (JSON.parse(firstInput) as AgentInput).setBrief
        : null,
    };
  }
  /** Read model only: no historical input/brief/usage packages on card refresh. */
  projectCardReviews(projectId: string): Task[] {
    this.projects.getProject(projectId);
    const state = this.readMeta<State>("state");
    ensure(state, "STATE_MISSING", "Studiostand fehlt.", 500);
    return structuredClone(
      state.tasks.filter(
        (task) =>
          task.workflow?.projectId === projectId &&
          task.roleId === "rules-editor" &&
          task.status === "accepted" &&
          task.result,
      ),
    );
  }
  limits(value: unknown): Limits {
    ensure(
      value && typeof value === "object" && !Array.isArray(value),
      "INVALID_LIMITS",
      "Laufgrenzen fehlen.",
    );
    const input = value as Record<string, unknown>;
    for (const [key, min, max] of [
      ["concurrency", 1, 6],
      ["maxTasks", 1, 100],
      ["maxMinutes", 1, 2880],
    ] as const) {
      ensure(
        Number.isInteger(input[key]) &&
          Number(input[key]) >= min &&
          Number(input[key]) <= max,
        "INVALID_LIMITS",
        `${key}: Ganzzahl zwischen ${min} und ${max} erforderlich.`,
      );
    }
    ensure(
      input.tokenBudget === null ||
        (Number.isInteger(input.tokenBudget) && Number(input.tokenBudget) > 0),
      "INVALID_LIMITS",
      "tokenBudget muss null oder eine positive Ganzzahl sein.",
    );
    return input as unknown as Limits;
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
      if (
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
        recordCommand.run(key, signature, state.revision + 1);
        return;
      }
      let boundControl = false;
      if (
        input.command === "start_basic_design" &&
        p.versionHash !== undefined
      ) {
        const selection = p.selection as
          | { kind?: unknown; targetIds?: unknown }
          | undefined;
        ensure(
          p.newSet === undefined &&
            typeof p.setId === "string" &&
            selection?.kind === "cards" &&
            Array.isArray(selection.targetIds) &&
            selection.targetIds.length === 1 &&
            typeof selection.targetIds[0] === "string",
          "BASIC_DESIGN_SCOPE_MISMATCH",
          "Ein Änderungswunsch zur Kartenfassung benötigt genau eine Karte im gewählten Set.",
          422,
        );
        const [targetId] = selection.targetIds;
        const data = this.basicDesignState();
        const card = designCards(data).find(
          (entry) => entry.setId === p.setId && entry.targetId === targetId,
        );
        ensure(
          typeof p.versionHash === "string" &&
            card?.current?.hash === p.versionHash &&
            card.status === "awaiting_approval" &&
            !card.approval &&
            data.sessions.some(
              (order) =>
                order.id === card.currentOrderId &&
                order.status === "awaiting_approval",
            ),
          "BASIC_DESIGN_STALE_REVISION",
          "Die Kartenfassung hat sich geändert oder steht nicht mehr zur Freigabe. Bitte den aktuellen Entwurf prüfen.",
          409,
        );
        textValue(p.directives, "Änderungswunsch", 12000);
        boundControl = true;
      }
      if (
        ["start", "pause", "cancel", "select_basic_design"].includes(
          input.command,
        ) &&
        p.expectedOrderHash !== undefined
      ) {
        const order = this.basicDesignState().sessions.find(
          (session) => session.id === p.sessionId,
        );
        ensure(
          order && p.expectedOrderHash === basicDesignControlHash(order),
          "BASIC_DESIGN_CONTROL_CHANGED",
          "Die Fassung dieses Auftrags hat sich geändert. Arbeitsumfang und Freigabe erneut prüfen.",
          409,
        );
        boundControl = true;
      }
      if (
        input.command === "retry" &&
        (p.expectedInputHash !== undefined || p.expectedAttempt !== undefined)
      ) {
        const task = state.tasks.find((task) => task.id === p.taskId);
        ensure(
          task &&
            typeof p.expectedInputHash === "string" &&
            p.expectedInputHash === task.inputHash &&
            p.expectedAttempt === task.attempt,
          "TASK_RETRY_BINDING_CHANGED",
          "Der betroffene Arbeitsversuch oder seine Eingabefassung hat sich geändert. Ergebnis vor der Wiederholung erneut prüfen.",
          409,
        );
        boundControl = true;
      }
      ensure(
        input.command === "approve_basic_design_card" ||
          boundControl ||
          input.expectedRevision === state.revision,
        "REVISION_CONFLICT",
        "Der Studiostand hat sich geändert. Bitte aktualisieren und den Befehl erneut prüfen.",
        409,
      );
      if (input.command === "approve_basic_design_card") {
        const data = this.basicDesignState();
        const order = this.releaseBasicCard(state, data, p);
        this.writeMeta("basic-design", data);
        const card = designCards(data).find(
          (entry) => entry.currentOrderId === order.id,
        );
        ensure(
          card?.approval,
          "APPROVAL_PROJECTION_MISSING",
          "Die freigegebene Karte fehlt im Arbeitsstand.",
          500,
        );
        const orders = data.sessions
          .filter(
            (entry) =>
              entry.id === order.id || entry.id === order.sourceOrderId,
          )
          .map((entry) => ({
            ...entry,
            controlHash: basicDesignControlHash(entry),
          }));
        cardApproval = { card, orders };
        recordCommand.run(key, signature, state.revision + 1);
        return;
      }
      if (input.command === "start" || input.command === "retry") {
        const data = this.basicDesignState();
        if (data.productionPaused) {
          const runId =
            input.command === "retry"
              ? state.tasks.find((t) => t.id === p.taskId)?.runId
              : state.run?.id;
          const target = data.sessions.find((o) =>
            input.command === "start" && typeof p.sessionId === "string"
              ? o.id === p.sessionId
              : o.runId === runId,
          );
          ensure(
            !target || !isProductionOrder(target),
            "PRODUCTION_PAUSED",
            "Zuerst die zentrale Produktionspause aufheben.",
            409,
          );
        }
      }
      const workflow = this.workflow();
      const basic = this.basicDesignForRun(state.run?.id);
      const basicOwnsRun = Boolean(basic && basic.runId === state.run?.id);
      const targetBasic =
        typeof p.sessionId === "string" &&
        this.basicDesignState().sessions.some(
          (session) => session.id === p.sessionId,
        );
      if (input.command === "relocate_studio_storage") {
        ensure(
          this.production,
          "PRODUCTION_NOT_CONFIGURED",
          "Produktionspfade fehlen.",
          409,
        );
        const data = this.basicDesignState();
        const result = relocateStudioStorage(
          data,
          state.tasks,
          { ...this.production, dataDirectory: this.dataDirectory },
          p,
          this.iso(),
        );
        this.writeMeta("basic-design", data);
        this.event(
          "studio.storage_relocated",
          null,
          `${result.orders} Produktionsbindungen umgezogen: ${result.reason}`,
        );
      } else if (input.command === "rebind_production_repository") {
        const data = this.basicDesignState();
        const rebound = rebindProductionRepository(
          data,
          state.tasks,
          this.bundle.repository,
          p,
          this.iso(),
        );
        this.writeMeta("basic-design", data);
        this.event(
          "production.repository_rebound",
          null,
          `${rebound.orders.length} Kartenproduktionen → ${rebound.repository}: ${rebound.reason}`,
        );
      } else if (
        [
          "start_basic_design",
          "import_original_cards",
          "reconcile_basic_design",
          "select_basic_design",
          "add_basic_design_cards",
          "iterate_basic_design",
          "complete_basic_design_details",
          "revise_basic_design_card_text",
          "approve_basic_design",
        ].includes(input.command) ||
        ((basicOwnsRun || targetBasic) &&
          ["start", "pause", "cancel"].includes(input.command))
      )
        this.basicControl(state, input.command, p);
      else if (
        basicOwnsRun &&
        !["retry", "comment", "reconcile_usage"].includes(input.command)
      )
        throw new StudioError(
          "BASIC_DESIGN_OWNS_WORKSPACE",
          "Der Basisdesignzyklus besitzt diesen Arbeitsblock. Seine explizite Entwurfsfreigabe und Ausarbeitung verwenden die Basisdesignbefehle.",
          409,
        );
      else if (input.command === "create_project") this.createProject(state, p);
      else if (
        [
          "start_project",
          "pause_project",
          "cancel_project",
          "set_project_concurrency",
        ].includes(input.command)
      )
        this.projectControl(state, input.command, p);
      else if (
        workflow &&
        workflow.runId === state.run?.id &&
        ["start", "pause", "cancel"].includes(input.command) &&
        !["cancelled", "design_ready"].includes(workflow.status)
      )
        this.projectControl(state, `${input.command}_project`, p);
      else if (input.command === "create_run") {
        ensure(
          !workflow || ["cancelled", "design_ready"].includes(workflow.status),
          "PROJECT_OWNS_WORKSPACE",
          "Offener Setauftrag besitzt den Arbeitsbereich; zuerst pausieren/abbrechen und fachlich klären.",
          409,
        );
        ensure(
          !state.run ||
            ["review_ready", "cancelled"].includes(state.run.status),
          "RUN_NOT_CLOSED",
          "Vor einem neuen Lauf den bisherigen Lauf abschließen oder abbrechen.",
          409,
        );
        if (state.run) {
          state.previousRuns ??= [];
          state.previousRuns.push(state.run);
        }
        state.run = {
          id: randomUUID(),
          name: textValue(p.name, "Laufname", 160),
          status: "ready",
          createdAt: this.iso(),
          startedAt: null,
          activeMs: 0,
          limits: this.limits(p.limits),
          usage: { input: 0, cached: 0, output: 0 },
          reason: null,
        };
        if (
          p.seedCardId !== undefined &&
          p.seedCardId !== null &&
          p.seedCardId !== ""
        ) {
          const id = textValue(p.seedCardId, "Pilotkarte", 80);
          const designers = [
            "designer-systems",
            "designer-experience",
            "designer-world",
          ].map(
            (roleId) =>
              this.enqueue(state, {
                roleId,
                cardId: id,
                objective:
                  "Prüfe diesen bestehenden Kandidaten unabhängig aus deiner Designperspektive. Liefere konkrete Verbesserungen oder begründe seine Eignung.",
              }).id,
          );
          const rules = this.enqueue(state, {
            roleId: "rules-editor",
            cardId: id,
            objective:
              "Prüfe Regelpräzision und die unabhängigen Designbefunde. Benenne eine konkrete nächste Überarbeitung.",
            dependsOn: designers,
          });
          const names = this.enqueue(state, {
            roleId: "naming-editor",
            cardId: id,
            objective:
              "Prüfe Titel, Bedeutung, Motiv und lokale Namenskollisionen. Beurteile die Eignung für den Kartentyp.",
          });
          const lead = this.enqueue(state, {
            roleId: "coordinator",
            cardId: id,
            objective:
              "Führe die vorliegenden Reviews zu einer begründeten Überarbeitungsvorlage zusammen. Weise verbleibende Streitpunkte und fehlende Nachweise aus.",
            dependsOn: [rules.id, names.id],
          });
          const setReview = this.enqueue(state, {
            roleId: "set-reviewer",
            cardId: null,
            objective:
              "Prüfe den gesamten aktuellen Kandidatenpool gegen den Setbrief und die nicht überschriebenen globalen Designvorgaben: Motiv, Ergänzung, Funktionskarten, prägende Deckideen, Raritätsstruktur, Lücken, Dopplungen, Namen und Bildrichtung. Berücksichtige begründete konkrete Setabweichungen; erfinde keine zusätzlichen Quoten. Ordne die neue Einzelkartenarbeit in dieses Gesamtbild ein.",
            dependsOn: [lead.id],
          });
          this.enqueue(state, {
            roleId: "studio-quality",
            cardId: null,
            objective:
              "Prüfe diesen tatsächlichen Ablauf und die gelieferten Quellen der Studioimplementierung. Suche konkrete Fehler oder Verbesserungspotenzial in Übergaben, Revisionen, Monitoring und Aufwand. Liefere priorisierte, belegte Vorschläge.",
            dependsOn: [setReview.id],
          });
        }
        this.event("run.created", null, `Lauf angelegt: ${state.run.name}`);
      } else {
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
                  (t.status === "submitted" &&
                    t.roleId !== "review-acceptance")),
            ),
            "NO_QUEUED_TASKS",
            "Keine offenen ausführbaren Aufgaben vorhanden.",
            409,
          );
          this.assertBudget(state);
          run.status = "running";
          run.startedAt ??= this.iso();
          run.reason = null;
          state.chargedAt = this.now();
          this.event(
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
          this.chargeTime(state);
          run.status = "paused";
          run.reason =
            p.reason === undefined
              ? "Manuell pausiert; aktive Aufträge laufen bis zum Ergebnis aus."
              : textValue(p.reason, "Pausengrund", 6000);
          this.event("run.paused", null, run.reason);
        } else if (input.command === "cancel") {
          this.chargeTime(state);
          run.status = "cancelled";
          run.reason =
            p.reason === undefined
              ? "Manuell abgebrochen."
              : textValue(p.reason, "Abbruchgrund", 6000);
          for (const task of state.tasks.filter(
            (t) =>
              t.runId === run.id && ["queued", "running"].includes(t.status),
          )) {
            task.status = "cancelled";
            task.attemptToken = null;
            task.leaseUntil = null;
            task.updatedAt = this.iso();
          }
          this.event("run.cancelled", null, run.reason);
        } else if (input.command === "enqueue") {
          ensure(
            !workflow || workflow.runId !== run.id,
            "PROJECT_AUTONOMOUS_PLAN",
            "Setauftragsarbeit entsteht ausschließlich aus dem unabhängig angenommenen Folgeplan.",
            409,
          );
          this.enqueue(state, p);
          if (run.status === "review_ready") run.status = "ready";
        } else if (input.command === "retry") {
          const task =
            p.sessionId === undefined
              ? this.findTask(state, p.taskId)
              : state.tasks.find(
                  (task) =>
                    task.id === p.taskId &&
                    task.basicDesign?.sessionId === p.sessionId &&
                    this.basicDesignState().sessions.some(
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
            this.acceptedProjectTask(task) &&
            ["blocked", "not_evaluated"].includes(task.result?.verdict ?? "");
          const blockedReview =
            task.roleId === "review-acceptance" &&
            task.status === "submitted" &&
            task.result?.verdict === "blocked" &&
            task.reviewOf.length > 0 &&
            task.result.reviewDecisions.length === task.reviewOf.length &&
            new Set(
              task.result.reviewDecisions.map((decision) => decision.taskId),
            ).size === task.reviewOf.length &&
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
          const validSubmissions = this.validSubmissionCount(task.id);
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
              !this.db
                .prepare("SELECT 1 FROM inputs WHERE taskId=? AND attempt=?")
                .get(task.id, task.attempt + 1),
              "RETURNED_PLAN_ALREADY_CLAIMED",
              "Für den nächsten Planversuch existiert bereits ein Originalclaim.",
              409,
            );
            ensure(
              this.returnedPlanSource(state, task),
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
          if (unresolvedExpert) this.validateUnresolvedExpertRetry(state, task);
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
          if (
            task.status === "failed" &&
            task.attempt > 0 &&
            task.startedAt !== null
          )
            this.recordFailedOutcome(task);
          ensure(
            !state.tasks.some(
              (t) =>
                t.roleId !== "review-acceptance" &&
                (unresolvedExpert
                  ? this.dependsTransitivelyOn(state.tasks, t, task.id)
                  : t.dependsOn.includes(task.id)) &&
                ["running", "submitted", "accepted"].includes(t.status),
            ),
            "DEPENDENT_RESULT_EXISTS",
            "Abhängige Arbeit zuerst prüfen; Wiederholung würde vorhandene Befunde entwerten.",
            409,
          );
          const newCardHash = this.taskCard(state, task)?.hash ?? null;
          if (task.workflow && workflow?.runId === task.runId) {
            const meta = task.workflow;
            workflow.pendingDecisions = workflow.pendingDecisions.filter(
              (decision) =>
                !meta.proposedRevisionIds.includes(decision.revisionId),
            );
            if (meta.proposedRevisionIds.length)
              meta.predecessorRevisionIds = [...meta.proposedRevisionIds];
            meta.proposedRevisionIds = [];
            meta.plan = null;
            meta.planHash = null;
            meta.issueResolutions = [];
            meta.reviewedRevisionHashes = [];
            meta.reviewedSlotHashes = {};
            meta.baseSetRevision = this.projects.getProject(
              workflow.projectId,
            ).setRevision;
            if (workflow.acceptedPlan?.proof.author.taskId === task.id)
              workflow.acceptedPlan = null;
            this.saveWorkflow(workflow);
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
            (task.sourceRevision !== state.sourceRevision &&
              !continuingBasicDesign)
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
          task.roleRevision = state.roles.find(
            (r) => r.id === task.roleId,
          )!.revision;
          task.updatedAt = this.iso();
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
            this.event(
              "task.lead_retry_authorized",
              task.id,
              `Studioleitung beauftragt Versuch ${task.attempt + 1} nach ${validSubmissions} gültigen Fassungen: ${leadReason}`,
              task.cardId,
            );
          }
          this.event(
            "task.retry",
            task.id,
            "Explizite Wiederholung eingeplant; vorherige Sitzung und Eingabebindung bleiben nachvollziehbar.",
          );
        } else if (input.command === "reconcile_usage") {
          const task = this.findTask(state, p.taskId);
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
          this.recordFailedUsage(state, task, observation);
          this.recordFailedOutcome(task);
        } else if (input.command === "review") {
          const task = this.findTask(state, p.taskId);
          ensure(
            !task.workflow,
            "PROJECT_INDEPENDENT_REVIEW_REQUIRED",
            "Setaufträge verwenden unabhängige Agentenannahme samt ausdrücklicher Inhaltsentscheidung; manuelle Prüfleistungsannahme übernimmt keine Fassungen.",
            409,
          );
          ensure(
            ["submitted", "accepted", "changes_requested"].includes(
              task.status,
            ),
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
          task.status =
            p.decision === "accept" ? "accepted" : "changes_requested";
          task.updatedAt = this.iso();
          if (p.decision === "changes_requested") {
            const invalidated = new Set([task.id]);
            let changed = true;
            while (changed) {
              changed = false;
              for (const dependent of state.tasks.filter(
                (t) => t.runId === run.id,
              ))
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
                dependent.updatedAt = this.iso();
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
          this.event(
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
          this.event(
            "user.comment",
            null,
            textValue(p.text, "Kommentar", 6000),
            p.cardId as string | null,
          );
        } else throw new StudioError("UNKNOWN_COMMAND", "Unbekannter Befehl.");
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
    const row = this.db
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
        new Set(evidence.map((entry) => entry.taskId)).size ===
          evidence.length &&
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
        const target = this.findTask(state, entry.taskId);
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
          this.sourceRevisionIsCurrent(target, state.sourceRevision) &&
            this.sourceRevisionIsCurrent(reviewer, state.sourceRevision),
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
        this.storedResultEvidence(target, target.result);
        return [entry.taskId, target];
      }),
    );
  }
  reviewDecisionTargets(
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
    const claimedTargets = this.reviewClaimTargets(state, reviewer);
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
  applyAcceptance(
    state: State,
    reviewer: Task,
    decisions: WorkerOutput["result"]["reviewDecisions"],
  ): void {
    const targets = this.reviewDecisionTargets(state, reviewer, decisions);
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
      target.updatedAt = this.iso();
      if (decision.decision === "accept") target.status = "accepted";
      else if (decision.decision === "blocked") {
        this.chargeTime(state);
        state.run!.status = "attention";
        state.run!.reason = `Unabhängige Abnahme benötigt eine korrigierte Prüfgrundlage: ${decision.reason}`;
        this.event(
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
            descendant.updatedAt = this.iso();
            descendant.error = {
              code: "DEPENDENCY_REJECTED",
              message:
                "Eine Voraussetzung wurde mit konkretem Überarbeitungsauftrag zurückgegeben.",
            };
          }
        if (this.authorSubmissionCount(target.id) < 3) {
          if (
            !target.workflow ||
            (!target.workflow.proposedRevisionIds.length &&
              !target.workflow.plan)
          )
            this.bindReturnedAssignment(state, target);
          target.status = "queued";
          // The explicit project-content decision below may hold a missing
          // basis for independent re-review instead of asking the author to
          // change valid content. Keep that original result until it decides.
          if (
            !target.workflow ||
            (!target.workflow.proposedRevisionIds.length &&
              !target.workflow.plan)
          )
            target.result = null;
          target.attemptToken = null;
          target.leaseUntil = null;
          this.event(
            "task.revision_queued",
            target.id,
            `Unabhängige Rückgabe an ursprünglichen Bearbeiter: ${decision.reason}`,
            target.cardId,
          );
        } else {
          this.chargeTime(state);
          state.run!.status = "attention";
          state.run!.reason = `Nach drei Autorenfassungen weiterhin Überarbeitung nötig: ${decision.reason}`;
          this.event(
            "task.revision_limit",
            target.id,
            state.run!.reason,
            target.cardId,
          );
        }
      }
      this.event(
        "task.independent_review",
        target.id,
        `${decision.decision === "accept" ? "Unabhängig angenommen" : decision.decision === "blocked" ? "Prüfgrundlage unzureichend" : "Überarbeitung verlangt"}: ${decision.reason}`,
        target.cardId,
      );
    }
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
  private idleSince?: number;
  private diagnoseQueue(
    state: State,
    data: BasicDesignState,
    dispatched: boolean,
  ) {
    if (!this.production?.workerRoot) return;
    const running = state.tasks.filter((t) => t.status === "running");
    const busy = running.filter(
      (t) => t.basicDesign?.productionStage !== "illustration",
    ).length;
    const partial = running.length > 0;
    const ready =
      partial &&
      busy < Math.min(3, state.run?.limits.concurrency ?? 0) &&
      state.tasks.some(
        (t) =>
          t.status === "queued" &&
          t.basicDesign?.productionStage === "implementation" &&
          data.sessions.some(
            (o) =>
              o.runId === t.runId &&
              o.status === "producing" &&
              o.production?.sharedWorkspace &&
              !o.production.savedWork &&
              !o.production.personalImage,
          ) &&
          t.dependsOn.every((id) =>
            state.tasks.some((d) => d.id === id && d.status === "accepted"),
          ),
      );
    const pending =
      dispatched || data.productionPaused || (partial && !ready)
        ? []
        : data.sessions.filter(
            (o) =>
              o.production && ["producing", "attention"].includes(o.status),
          );
    const prior = this.readMeta<string>("production-stall");
    if (
      !pending.length ||
      state.tasks.some(
        (t) =>
          t.status === "queued" &&
          t.retryAt &&
          t.retryAt > this.now() &&
          pending.some((o) => o.runId === t.runId),
      )
    ) {
      delete this.idleSince;
      if (prior) this.writeMeta("production-stall", null);
      return;
    }
    this.idleSince ??= this.now();
    if (this.now() - this.idleSince < 60000) return;
    const blocked = pending.flatMap((o) =>
      state.tasks
        .filter(
          (t) =>
            t.runId === o.runId &&
            (t.status === "failed" || t.status === "stale"),
        )
        .map((t) => o.title + " (" + (t.error?.code ?? t.status) + ")"),
    );
    const reason =
      (partial
        ? `Seit mindestens einer Minute sind nur ${busy} von ${state.run?.limits.concurrency} Plätzen belegt, obwohl Codeaufträge warten. `
        : "Seit mindestens einer Minute kein ausführbarer Produktionsschritt. ") +
      (blocked.length
        ? blocked.join(", ")
        : "Belegungen und Abhängigkeiten prüfen.");
    if (prior !== reason) {
      this.writeMeta("production-stall", reason);
      this.event(
        partial ? "production.underutilized" : "production.stalled",
        null,
        reason,
      );
    }
  }
  claim(environment: unknown): { task: Task; input: AgentInput } | null {
    return this.transaction((state) => {
      const limit = state.run?.limits.concurrency ?? 0;
      const running = state.tasks.filter((task) => task.status === "running");
      const extraArt = this.production?.workerRoot && limit === 3;
      if (running.length >= limit + (extraArt ? 1 : 0)) return null;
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
            (a, b) => runningCount(a) - runningCount(b) || risk(a) - risk(b),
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
          this.diagnoseQueue(state, data, true);
          return selected;
        }
      }
      this.diagnoseQueue(state, data, false);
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
    if (run.status !== "running") return null;
    if (data.productionPaused && basic && isProductionOrder(basic)) return null;
    const workflow = this.workflow();
    if (workflow && workflow.runId === run.id && workflow.status !== "active")
      return null;
    const basicRun = basic?.runId === run.id;
    if (basicRun && basic.returnToBasic) return null;
    const sharedOwner = this.readMeta<string>("shared-production-owner");
    if (
      basicRun &&
      basic.status === "producing" &&
      basic.production?.sharedWorkspace &&
      !this.production?.workerRoot &&
      sharedOwner &&
      !state.tasks.some(
        (task) => task.runId === run.id && task.id === sharedOwner,
      )
    )
      return null;
    const requiresSetReview =
      !basicRun && (!workflow || workflow.runId !== run.id);
    const tasks = state.tasks.filter(
      (t) => t.runId === run.id && !this.redundantProjectMetaReview(state, t),
    );
    // A technical submission block follows the dependency graph, never an
    // unrelated job. Re-evaluate it after an explicit retry/acceptance.
    for (const candidate of tasks.filter((t) => t.status === "queued")) {
      const blocked = tasks.find(
        (source) =>
          source.submissionBlock?.taskId === source.id &&
          this.dependsTransitivelyOn(tasks, candidate, source.id),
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
          this.acceptedProjectTask(task) &&
          this.projectSetReviewIsCurrent(state, task, workflow!),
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
      this.chargeTime(state);
      run.status = "review_ready";
      run.reason =
        "Alle Aufträge und die erforderliche aktuelle Setprüfung liegen vor; fachliche Annahme und Folgeauftrag stehen aus.";
      this.event("run.checkpoint", null, run.reason);
      return null;
    }
    try {
      this.assertBudget(state, run);
    } catch (error) {
      this.chargeTime(state);
      run.status = "paused";
      run.reason = (error as Error).message;
      this.event("run.limit", null, run.reason);
      return null;
    }
    if (
      tasks.filter((t) => t.status === "running").length >=
      run.limits.concurrency
    )
      return null;
    if (
      designTasks.length > 0 &&
      requiresSetReview &&
      designTasks.every((t) => t.status === "accepted") &&
      !currentSetReview
    ) {
      if (tasks.length >= run.limits.maxTasks) {
        this.chargeTime(state);
        run.status = "attention";
        run.reason =
          "Die gemeinsame Setprüfung steht aus; die Auftragsgrenze lässt sie nicht zu. Folgeauftrag mit ausreichendem Umfang erforderlich.";
        this.event("run.checkpoint", null, run.reason);
        return null;
      }
      tasks.push(
        this.enqueue(state, {
          roleId: "set-reviewer",
          cardId: null,
          objective: AUTO_SET_REVIEW_OBJECTIVE,
          dependsOn: designTasks.map((t) => t.id),
          ...(workflow?.runId === run.id
            ? { workflow: this.workflowTask(workflow, "review") }
            : {}),
        }),
      );
    }
    // Art can get ahead of code. Never change a dependency of an already
    // claimed stage, an original image or a shared recovery.
    const pool =
      this.production?.workerRoot &&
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
    const layout = tasks.find(
      (t) => t.basicDesign?.productionStage === "layout",
    );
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
          [code, art, layout].every(
            (t) => t.status === "queued" && !t.attempt,
          )))
    ) {
      if (!pool.workerSlot) {
        art.dependsOn = [...code.dependsOn];
        layout.dependsOn = [code.id, art.id];
      }
      pool.parallel = true;
      if (code.status === "accepted") delete pool.workerSlot;
      this.writeMeta("basic-design", data);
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
    const capacityWait = state.tasks
      .filter(
        (t) =>
          t.status === "queued" &&
          t.retryAt &&
          t.retryAt > this.now() &&
          byActiveRun(t),
      )
      .map((t) => t.execution?.requested.model)
      .filter(Boolean);
    function byActiveRun(t: Task) {
      return data.sessions.some(
        (o) => o.runId === t.runId && o.status === "producing",
      );
    }
    const available = (t: Task) => {
      if (t.retryAt && t.retryAt > this.now()) return false;
      if (!pool?.parallel) return true;
      if (
        t.execution?.requested.model &&
        capacityWait.includes(t.execution.requested.model)
      )
        return false;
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
      return t === art
        ? !illustrating
        : runningStages.length - illustrating < 3;
    };
    let task = [...tasks]
      .sort(
        (a, b) => this.taskDispatchPriority(a) - this.taskDispatchPriority(b),
      )
      .find(
        (t) =>
          t.status === "queued" &&
          available(t) &&
          (!workflow || this.globalReviewReady(state, workflow, t)) &&
          t.dependsOn.every((id) =>
            tasks.some(
              (d) =>
                d.id === id &&
                (d.status === "accepted" ||
                  (t.roleId === "review-acceptance" &&
                    d.status === "submitted")),
            ),
          ),
      );
    if (
      !basicRun &&
      (!task || (workflow?.workReserve && this.taskDispatchPriority(task) > 1))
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
          this.chargeTime(state);
          run.status = "attention";
          run.reason =
            "Unabhängige Review-Abnahme benötigt weitere Auftragskapazität; keine ungeprüfte Annahme.";
          this.event("run.checkpoint", null, run.reason);
          return null;
        }
        const cardIds = new Set(pending.map((t) => t.cardId));
        task = this.enqueue(
          state,
          {
            roleId: "review-acceptance",
            cardId: cardIds.size === 1 ? pending[0]!.cardId : null,
            objective:
              "Prüfe die expliziten reviewOf-Ergebnisse unabhängig gegen ihren Auftrag, ihre gebundenen ursprünglichen Inputs in reviewEvidence und ihre Belege. Entscheide pro Ziel accept oder changes_requested mit konkreten Schwächen, Belegen und einem prüfbaren Überarbeitungsziel. Bei fehlender Prüfgrundlage entscheide blocked; das ist kein Autorenfehler. Bestätige nur die Prüfleistung, keine Produktfreigabe.",
            dependsOn: pending.map((t) => t.id),
            reviewOf: pending.map((t) => t.id),
            ...(workflow?.runId === run.id
              ? { workflow: this.workflowTask(workflow, "review") }
              : {}),
          },
          true,
        );
        tasks.push(task);
      }
    }
    if (!task) {
      if (tasks.some((t) => t.status === "queued" && !available(t)))
        return null;
      if (!tasks.some((t) => t.status === "running")) {
        this.chargeTime(state);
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
                      this.dependsTransitivelyOn(tasks, candidate, id),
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
              this.event(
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
        this.event("run.checkpoint", null, run.reason);
      }
      return null;
    }
    const running = state.tasks.filter((t) => t.status === "running");
    const illustrating = (t: Task) =>
      t.basicDesign?.productionStage === "illustration";
    if (
      this.production?.workerRoot &&
      state.run?.limits.concurrency === 3 &&
      (illustrating(task)
        ? running.some(illustrating)
        : running.filter((t) => !illustrating(t)).length >= 3)
    )
      return null;
    const role = state.roles.find((r) => r.id === task.roleId)!;
    const card = this.taskCard(state, task);
    if (
      !this.sourceRevisionIsCurrent(task, state.sourceRevision) ||
      task.roleRevision !== role.revision ||
      task.inputCardHash !== (card?.hash ?? null)
    ) {
      task.status = "stale";
      task.error = {
        code: "INPUT_CHANGED",
        message: "Karten- oder Rollenfassung seit Auftragserstellung geändert.",
      };
      this.event("task.stale", task.id, task.error.message);
      return null;
    }
    const leadRetry = task.leadRetry;
    const validSubmissions = this.validSubmissionCount(task.id);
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
      this.event("task.stale", task.id, task.error.message);
      return null;
    }
    if (
      task.basicDesign?.kind === "production" &&
      this.production?.sharedWorkspace
    ) {
      ensure(
        basic?.production?.sharedWorkspace &&
          basic.production.workspace === this.bundle.repository,
        "PRODUCTION_WORKTREE_REBIND_REQUIRED",
        "Dieser Auftrag benötigt die Bindung an den gemeinsamen Produktionsworktree.",
        409,
      );
      const production = basic.production;
      if (production.parallel && task === code && !production.workerSlot) {
        ensure(free, "PRODUCTION_NO_SLOT", "Kein freier Code-Worker.", 409);
        const slot = free;
        assignCheckout(production, slot, data.sessions);
        this.writeMeta("basic-design", data);
        this.event(
          "production.worker_assigned",
          task.id,
          `Studio-Worker ${slot} für ${basic.title} reserviert (${production.workerCheckout}).`,
        );
      }
      if (task === code && production.workerSlot)
        task.productionWorkerSlot = production.workerSlot;
      if (!production.parallel) {
        if (sharedOwner && sharedOwner !== task.id) return null;
        this.writeMeta("shared-production-owner", task.id);
      }
    }
    const returnedPlan = this.returnedPlanSource(state, task);
    delete task.retryAt;
    task.attempt++;
    // No historical attempt exists for a preserved queued first assignment.
    task.sourceRevision = state.sourceRevision;
    task.attemptToken = randomUUID();
    task.status = "running";
    task.acceptance = null;
    task.startedAt = this.iso();
    task.updatedAt = this.iso();
    task.lastActivityAt = this.iso();
    task.usage = null;
    task.submissionRejections = 0;
    delete task.submissionBlock;
    delete task.usageEvidence;
    task.usageDiagnostic = null;
    if (task.execution) task.execution.observed = null;
    task.leaseUntil = new Date(this.now() + 30000).toISOString();
    state.chargedAt ??= this.now();
    const dependencies = task.dependsOn.map((id) => {
      const dependency = tasks.find((t) => t.id === id)!;
      return {
        id,
        roleId: dependency.roleId,
        objective: dependency.objective,
        roleDescription: state.roles.find((r) => r.id === dependency.roleId)!
          .description,
        inputHash: dependency.inputHash,
        result: dependency.result,
        // Only the independent performance reader audits technical repair
        // turns. Specialists work from the accepted current result, while
        // every rejected original remains in SQL and in its own review.
        ...(task.roleId === "review-acceptance"
          ? {
              submissionRejections: this.rejectedSubmissions(
                dependency.id,
                dependency.attempt,
              ),
            }
          : {}),
      };
    });
    const input: AgentInput = {
      inspirationCards: task.workflow
        ? state.cards.map(
            ({ id, title, side, group, sourcePath, hash, body }) => ({
              id,
              title,
              side,
              group,
              sourcePath,
              hash,
              body,
            }),
          )
        : null,
      referenceCardIndex: null,
      referenceCardFacts: null,
      referenceCardSelection: {
        status: "not_configured",
        reason: "Referenzquellen werden vor der Vergabe gebunden.",
      },
      ...(workflow?.runId === run.id && task.workflow
        ? { project: this.projectInput(state, task, workflow) }
        : {}),
      reviewEvidence: null,
      ...(task.execution ? { execution: task.execution.requested } : {}),
      setBrief: this.bundle.setBrief,
      sourceContexts: [
        ...this.bundle.authoringSources.map((rule) => ({
          group: rule.group,
          sourcePath: rule.sourcePath,
          body: rule.body,
        })),
        ...new Map(
          state.cards.map((c) => [
            c.group,
            {
              group: task.workflow
                ? `imported-inspiration:${c.group}`
                : c.group,
              sourcePath: c.sourcePath,
              body: c.context,
            },
          ]),
        ).values(),
      ],
      setOverview: task.workflow
        ? this.projectOverview(state, workflow!, task)
        : state.cards.map((c) => ({
            id: c.id,
            title: c.title,
            side: c.side,
            group: c.group,
            body: c.body,
          })),
      task: {
        id: task.id,
        objective: task.objective,
        attempt: task.attempt,
        inputHash: "",
        reviewOf: task.reviewOf,
        roleRevision: task.roleRevision,
        sourceRevision: task.sourceRevision,
      },
      feedback: task.reviewFeedback,
      ...(leadRetry ? { leadRetry: structuredClone(leadRetry) } : {}),
      ...(returnedPlan ? { returnedPlan } : {}),
      role: role.id,
      instructions: role.instructions,
      card:
        task.workflow && card
          ? {
              id: card.id,
              hash: card.hash,
              artifactRef: card.content
                ? { field: "project.artifacts", artifactId: card.id }
                : null,
              slotRef: {
                field: "project.artifacts",
                artifactId: "set-skeleton",
                slotId: card.id.slice(5),
              },
            }
          : card,
      framework: this.bundle.framework,
      titles:
        role.id === "naming-editor" ||
        (task.workflow && role.id === "set-reviewer")
          ? {
              registry: this.referenceCorpus
                ? { field: "referenceCardIndex" }
                : this.bundle.titles,
              candidates: task.workflow
                ? { field: "setOverview" }
                : state.cards.map((c) => ({
                    id: c.id,
                    title: c.title,
                  })),
              ...(task.workflow
                ? {
                    importedInspirations: state.cards.map((card) => ({
                      id: card.id,
                      names: {
                        de: card.texts.de
                          ? {
                              title: card.texts.de.title,
                              subtitle: card.texts.de.subtitle,
                            }
                          : null,
                        en: card.texts.en
                          ? {
                              title: card.texts.en.title,
                              subtitle: card.texts.en.subtitle,
                            }
                          : null,
                      },
                      sourcePath: card.sourcePath,
                    })),
                    projectCandidates: {
                      fields: ["project.artifacts", "project.proposals"],
                      kind: "card",
                      precedence: "proposal_per_artifactId",
                    },
                  }
                : {}),
            }
          : null,
      dependencies,
      environment:
        role.id === "studio-quality"
          ? typeof environment === "function"
            ? environment()
            : environment
          : {
              sourceManifest: this.bundle.manifest.filter(
                (m) => !m.path.startsWith("packages/cards/"),
              ),
            },
    };
    if (task.basicDesign) {
      ensure(
        basic &&
          basic.id === task.basicDesign.sessionId &&
          basic.iteration === task.basicDesign.iteration,
        "BASIC_DESIGN_TASK_STALE",
        "Basisdesignauftrag gehört nicht zur aktuellen Iteration.",
        409,
      );
      if (
        ["elaboration", "specialist", "production"].includes(
          task.basicDesign.kind,
        )
      )
        assertBasicApproval(
          basic,
          task.basicDesign.draftHash,
          task.basicDesign.approvalHash,
        );
      const previous = basic.set.originalImport
        ? basic.latestDraft
        : basic.iterations.find(
            (entry) => entry.number === task.basicDesign!.iteration,
          )?.inputDraft;
      ensure(
        previous !== undefined,
        "BASIC_DESIGN_INPUT_MISSING",
        "Die gebundene gemeinsame Eingangsfassung fehlt.",
        409,
      );
      if (
        task.basicDesign.kind === "production" &&
        task.basicDesign.productionStage === "implementation"
      )
        this.bindProductionDefinition(basic);
      let newSlotTargets: string[] | undefined;
      if (
        this.production &&
        basic.purpose === "card_elaboration" &&
        (basic.set.kind === "existing" || basic.set.production)
      ) {
        const project = this.projects.getProject(basic.set.id);
        const skeletonId = project.artifactHeads["set-skeleton"];
        const skeleton = skeletonId
          ? this.projects.getArtifactRevision(skeletonId).content
          : { kind: "set_skeleton" as const, slots: [] };
        ensure(
          skeleton.kind === "set_skeleton",
          "BASIC_DESIGN_INPUT_MISSING",
          "Bestehendes Setgerüst fehlt.",
          409,
        );
        newSlotTargets = task.basicDesign.targetIds.filter(
          (targetId) =>
            !skeleton.slots.some((slot) => `card:${slot.id}` === targetId),
        );
      }
      const assigned = basic.production ? { ...basic.production } : undefined;
      if (
        assigned?.parallel &&
        task.basicDesign.kind === "production" &&
        sharedOwner !== task.id
      ) {
        const workerRoot = this.production?.workerRoot;
        ensure(
          workerRoot,
          "PRODUCTION_SLOT_INVALID",
          "Die gespeicherte Arbeitskopie ist nicht eingerichtet.",
          409,
        );
        delete assigned.sharedWorkspace;
        if (task.basicDesign.productionStage === "illustration")
          assigned.workspace = path.join(assigned.jobDirectory, "illustration");
        else if (task.basicDesign.productionStage === "layout") {
          assigned.privateLayout = true;
          assigned.jobDirectory = path.join(assigned.jobDirectory, "layout");
          assigned.workspace = path.join(
            workerRoot,
            "studio-layout-" + basic.id,
            "NETGRID",
          );
        } else {
          ensure(
            assigned.workerSlot && [1, 2, 3].includes(assigned.workerSlot),
            "PRODUCTION_SLOT_INVALID",
            "Ungültiger Worker.",
            409,
          );
          assigned.workspace = path.join(
            workerRoot,
            checkoutName(assigned),
            "NETGRID",
          );
          if (task.checkRepair) assigned.requiredCheck = task.checkRepair.args;
          const conflicts = readConflictFiles(assigned);
          if (conflicts) assigned.conflictFiles = conflicts;
        }
      }
      const integration =
        task.basicDesign.kind === "production" &&
        task.basicDesign.productionStage === "implementation" &&
        !assigned!.sharedWorkspace
          ? sourceIntegrationContext(assigned!)
          : undefined;
      input.basicDesign = {
        ...(newSlotTargets ? { newSlotTargets } : {}),
        ...(basic.production?.skeletonRevision &&
        task.basicDesign.kind === "specialist"
          ? {
              newSlotProposal: structuredClone(
                basic.production.skeletonRevision,
              ),
            }
          : {}),
        sessionId: basic.id,
        iteration: basic.iteration,
        stage: task.basicDesign.kind,
        set: basic.set,
        scope: basic.scope,
        targetIds: task.basicDesign.targetIds,
        directives: basic.directives,
        previousDraft: previous,
        approvedDraft: ["elaboration", "specialist", "production"].includes(
          task.basicDesign.kind,
        )
          ? basic.latestDraft
          : null,
        approval: ["elaboration", "specialist", "production"].includes(
          task.basicDesign.kind,
        )
          ? basic.approval
          : null,
        ...(task.basicDesign.kind === "production"
          ? {
              production: {
                ...assigned!,
                stage: task.basicDesign.productionStage!,
                layoutCommand: layoutCommand(assigned!),
                ...(integration ? { sourceIntegration: integration } : {}),
              },
            }
          : {}),
        elaborations: ["specialist", "production"].includes(
          task.basicDesign.kind,
        )
          ? basic.elaborations.filter(
              (entry) =>
                entry.draftHash === task.basicDesign!.draftHash &&
                (task.basicDesign!.kind === "production" ||
                  task.dependsOn.includes(entry.taskId)),
            )
          : [],
        protocol:
          basicProtocol(task.basicDesign) +
          (task.checkRepair ? "\n" + task.checkRepair.hint : ""),
        relatedOrders: this.basicDesignState()
          .sessions.filter(
            (order) =>
              order.set.id === basic.set.id &&
              (order.linkedTargetIds ?? order.scope.targetIds).some((id) =>
                task.basicDesign!.targetIds.includes(id),
              ),
          )
          .map((order) => ({
            id: order.id,
            title: order.title ?? order.set.title,
            directives: order.directives,
            targetIds: (order.linkedTargetIds ?? order.scope.targetIds).filter(
              (id) => task.basicDesign!.targetIds.includes(id),
            ),
          })),
      };
      input.instructions =
        task.basicDesign.kind === "production"
          ? input.basicDesign.protocol
          : `${input.basicDesign.protocol}\nDeine konkrete fachliche Rolle:\n${basicRoleFocus(task.roleId)}\nAllgemeine Designrichtung, soweit sie diesem konkreten Phasenauftrag nicht widerspricht:\n${this.designDefaults?.body ?? BASIC_DESIGN_DIRECTION}`;
      input.framework = input.basicDesign.protocol;
      input.setBrief = {
        title: basic.set.title,
        body: basic.set.brief,
        hash: hash(basic.set.brief),
        sourcePath:
          basic.set.kind === "existing"
            ? this.bundle.setBrief.sourcePath
            : `basic-design:${basic.set.id}`,
      };
      input.setOverview = this.basicTargets(basic.set.id).targets.map(
        (target) => ({
          id: target.id,
          title: target.title,
          side: target.side ?? "offen",
          group: basic.set.id,
          body: target.seed,
        }),
      );
      input.sourceContexts = this.bundle.authoringSources.map((rule) => ({
        group: rule.group,
        sourcePath: rule.sourcePath,
        body: rule.body,
      }));
      input.inspirationCards = state.cards.map(
        ({ id, title, side, group, sourcePath, hash, body }) => ({
          id,
          title,
          side,
          group,
          sourcePath,
          hash,
          body,
        }),
      );
      input.feedback = basic.directives;
    }
    if (task.basicDesign)
      input.instructions += "\n" + AUTHORING_SOURCE_INSTRUCTION;
    try {
      Object.assign(input, this.referenceInput(task, input));
    } catch (error) {
      if (
        !(error instanceof StudioError) ||
        !error.code.startsWith("REFERENCE_CARDS_")
      )
        throw error;
      task.attempt--;
      task.status = "failed";
      task.startedAt = null;
      task.attemptToken = null;
      task.leaseUntil = null;
      task.error = { code: error.code, message: error.message };
      if (workflow && task.workflow)
        this.projectAttention(
          state,
          workflow,
          `${error.code}: ${error.message}`,
        );
      else {
        this.chargeTime(state);
        run.status = "attention";
        run.reason = `${error.code}: ${error.message}`;
        if (task.basicDesign) {
          const data = this.basicDesignState();
          const session = data.sessions.find(
            (entry) =>
              entry.id === task.basicDesign!.sessionId &&
              entry.runId === task.runId,
          );
          ensure(
            session,
            "BASIC_DESIGN_TASK_STALE",
            "Referenzblock gehört nicht zum aktuellen Basisdesignauftrag.",
            409,
          );
          session.status = "attention";
          session.reason = run.reason;
          syncDesignCardStatus(data, session);
          this.writeMeta("basic-design", data);
        }
      }
      this.event(
        "task.input_blocked",
        task.id,
        `${error.code}: ${error.message}`,
      );
      return null;
    }
    if (task.roleId === "review-acceptance") {
      try {
        input.dependencies = dependencies.map((dependency) => {
          if (!task.reviewOf.includes(dependency.id)) return dependency;
          const target = this.findTask(state, dependency.id);
          return {
            ...dependency,
            resultEvidence: this.storedResultEvidence(
              target,
              dependency.result,
            ),
          };
        });
        const originals = task.reviewOf.map((id) => {
          const target = this.findTask(state, id);
          const saved = this.db
            .prepare("SELECT value FROM inputs WHERE taskId=? AND attempt=?")
            .get(id, target.attempt) as { value: string } | undefined;
          ensure(
            saved,
            "REVIEW_ORIGINAL_INPUT_MISSING",
            `Abnahmeziel ${id}: gespeicherter Originalinput für Versuch ${target.attempt} fehlt.`,
            409,
          );
          let original: Record<string, unknown>;
          try {
            original = JSON.parse(saved.value) as Record<string, unknown>;
          } catch {
            throw new StudioError(
              "REVIEW_ORIGINAL_INPUT_INVALID_JSON",
              `Abnahmeziel ${id}: gespeicherter Originalinput ist kein gültiges JSON.`,
              409,
            );
          }
          return {
            taskId: id,
            inputHash: target.inputHash,
            input: original,
          };
        });
        const sharedFields = Object.fromEntries(
          Object.entries(input).filter(([field]) => field !== "reviewEvidence"),
        );
        input.reviewEvidence = buildReviewEvidence(sharedFields, originals, [
          "project",
          "referenceCardFacts",
          "titles",
          "instructions",
          "setOverview",
          "referenceCardSelection",
        ]);
      } catch (error) {
        if (
          !(error instanceof StudioError) ||
          !error.code.startsWith("REVIEW_")
        )
          throw error;
        task.attempt--;
        task.status = "failed";
        task.startedAt = null;
        task.attemptToken = null;
        task.leaseUntil = null;
        task.error = { code: error.code, message: error.message };
        this.holdReview(state, task, error.message);
        this.event(
          "task.input_blocked",
          task.id,
          `${error.code}: ${error.message}`,
        );
        return null;
      }
    }
    task.inputHash = hash(JSON.stringify(input));
    input.task.inputHash = task.inputHash;
    this.db
      .prepare("INSERT INTO inputs(taskId,attempt,value) VALUES(?,?,?)")
      .run(task.id, task.attempt, JSON.stringify(input));
    this.event(
      "task.started",
      task.id,
      `${role.id}: Versuch ${task.attempt} gestartet.`,
    );
    return { task: structuredClone(task), input };
  }
  updateWorker(
    taskId: string,
    token: string,
    kind: "session" | "activity",
    value: string,
  ): void {
    this.transaction((state) => {
      const task = this.findTask(state, taskId);
      ensure(
        task.status === "running" && task.attemptToken === token,
        "STALE_ATTEMPT",
        "Überholter Agentenversuch.",
        409,
      );
      if (kind === "session") task.sessionId = value;
      task.lastActivityAt = this.iso();
      task.updatedAt = this.iso();
      this.event(`task.${kind}`, taskId, value);
    });
  }
  dependsTransitivelyOn(tasks: Task[], task: Task, targetId: string): boolean {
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
  rejectedSubmissions(taskId: string, attempt: number): SubmissionRejection[] {
    return (
      this.db
        .prepare(
          "SELECT value FROM submission_rejections WHERE taskId=? AND attempt=? ORDER BY submission",
        )
        .all(taskId, attempt) as { value: string }[]
    ).map((row) => JSON.parse(row.value) as SubmissionRejection);
  }
  /** null: not a repairable submission; blocked: locally finished, no second usage booking. */
  rejectSubmission(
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
    return this.transaction((state) => {
      const task = this.findTask(state, taskId);
      ensure(
        task.status === "running" && task.attemptToken === token,
        "STALE_ATTEMPT",
        "Überholte technische Wiedereinreichung verweigert.",
        409,
      );
      const role = state.roles.find(
        (candidate) => candidate.id === task.roleId,
      );
      ensure(
        task.sourceRevision === state.sourceRevision &&
          role?.revision === task.roleRevision &&
          task.inputCardHash === (this.taskCard(state, task)?.hash ?? null),
        "INPUT_CHANGED",
        "Technische Korrektur darf keine geänderte Fachgrundlage übernehmen.",
        409,
      );
      const workflow = this.workflow();
      if (task.workflow)
        ensure(
          workflow?.runId === task.runId &&
            workflow.projectId === task.workflow.projectId &&
            this.projects.getProject(workflow.projectId).setRevision ===
              task.workflow.baseSetRevision,
          "PROJECT_PARENT_DRIFT",
          "Setgrundlage hat sich vor technischer Korrektur verändert.",
          409,
        );
      if (error.code === "REVIEW_DECISION_HASH_MISMATCH")
        this.reviewClaimTargets(state, task);
      if (task.workflow && workflow)
        this.projectSubmissionClaim(state, task, workflow);
      // Without a bound session/execution this is an infrastructure failure,
      // never permission to start a fresh agent with a guessed context.
      if (
        !task.sessionId ||
        (task.execution &&
          (!error.submission!.execution ||
            error.submission!.execution.source !==
              "codex-session-turn-context" ||
            error.submission!.execution.model !==
              task.execution.requested.model ||
            error.submission!.execution.reasoningEffort !==
              task.execution.requested.reasoningEffort))
      )
        return null;
      const previous = this.rejectedSubmissions(task.id, task.attempt);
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
        at: this.iso(),
        inputHash: task.inputHash,
        sessionId: task.sessionId,
        response: error.submission!.response,
        diagnostic: { code: error.code, message: error.message },
        usage: error.observedUsage!,
        execution: error.submission!.execution,
        correctionRequested: previous.length < 2,
      };
      this.db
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
      this.recordFailedUsage(state, task, rejection.usage);
      task.submissionRejections = rejection.submission;
      this.event(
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
      task.updatedAt = this.iso();
      this.recordFailedOutcome(task);
      this.event("task.submission_blocked", task.id, task.error.message);
      return { kind: "blocked" };
    });
  }
  finish(taskId: string, token: string, output: WorkerOutput): void {
    this.transaction((state) => {
      const task = this.findTask(state, taskId);
      validateResult(output.result, Boolean(task.basicDesign));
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
      task.result = output.result;
      task.usage = {
        input: (task.usage?.input ?? 0) + output.usage.input,
        cached: (task.usage?.cached ?? 0) + output.usage.cached,
        output: (task.usage?.output ?? 0) + output.usage.output,
      };
      task.usageEvidence = { source: "sdk_turn", complete: true };
      task.status =
        task.basicDesign || this.projectExpertReview(task)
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
    task.updatedAt = this.iso();
    const run = this.executionRun(state, task.runId);
    run.usage.input += observation.usage.input;
    run.usage.cached += observation.usage.cached;
    run.usage.output += observation.usage.output;
    this.event(
      "task.usage_observed",
      task.id,
      `Versuch ${task.attempt}: ${JSON.stringify(observation)}`,
      task.cardId,
    );
  }
  recordFailedOutcome(
    task: Task,
    submission: WorkerFailure["submission"] = null,
  ): void {
    const row = this.db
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
      submissionRejections: this.rejectedSubmissions(task.id, task.attempt),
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
      this.db
        .prepare("UPDATE outputs SET value=? WHERE taskId=? AND attempt=?")
        .run(value, task.id, task.attempt);
    } else
      this.db
        .prepare("INSERT INTO outputs(taskId,attempt,value) VALUES(?,?,?)")
        .run(task.id, task.attempt, value);
  }
  holdReview(state: State, task: Task, reason: string): void {
    this.chargeTime(state);
    if (state.run!.status !== "paused") state.run!.status = "attention";
    state.run!.reason = `Abnahme ${task.id} benötigt eine korrigierte Infrastruktur oder Prüfgrundlage: ${reason}`;
    this.event("run.review_blocked", task.id, state.run!.reason, task.cardId);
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
