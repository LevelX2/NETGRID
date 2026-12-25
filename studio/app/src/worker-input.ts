import { checkoutName, readConflictFiles } from "./production-pool.ts";
import { randomUUID } from "node:crypto";
import { performance } from "node:perf_hooks";
import { layoutCommand } from "./production-runtime.ts";
import { studioAssetWorkspace } from "./asset-workspace.ts";
import { sourceIntegrationContext } from "./production-source-integration.ts";
import { syncDesignCardStatus } from "./basic-design-cards.ts";
import {
  basicProtocol,
  basicRoleFocus,
  assertBasicApproval,
  BASIC_DESIGN_DIRECTION,
  type BasicDesignSession,
} from "./basic-design.ts";
import path from "node:path";
import type { Run, Task } from "./contracts.ts";
import type { AgentInput } from "./adapter.ts";
import { hash } from "./sources.ts";
import { AUTHORING_SOURCE_INSTRUCTION } from "./authoring-sources.ts";
import { buildReviewEvidence } from "./review-evidence.ts";
import { type ProjectWorkflow } from "./workflow.ts";
import { ensure, StudioError } from "./validation.ts";

import type { State, StudioStore } from "./store.ts";
type Context = Pick<
  StudioStore,
  | "returnedPlanSource"
  | "iso"
  | "now"
  | "rejectedSubmissions"
  | "projectInput"
  | "bundle"
  | "projectOverview"
  | "referenceCorpus"
  | "bindProductionDefinition"
  | "production"
  | "projects"
  | "basicDesignState"
  | "designDefaults"
  | "basicTargets"
  | "catalog"
  | "reviewInput"
  | "referenceInput"
  | "projectAttention"
  | "chargeTime"
  | "writeMeta"
  | "event"
  | "findTask"
  | "storedResultEvidence"
  | "db"
  | "holdReview"
>;
export function startWorkerAttempt(
  store: Context,
  state: State,
  run: Run,
  task: Task,
  {
    tasks,
    workflow,
    basic,
    sharedOwner,
    role,
    card,
    leadRetry,
    environment,
  }: {
    tasks: Task[];
    workflow: ProjectWorkflow | null;
    basic: BasicDesignSession | undefined;
    sharedOwner: string | null;
    role: State["roles"][number];
    card: ReturnType<StudioStore["taskCard"]>;
    leadRetry: Task["leadRetry"];
    environment: unknown;
  },
): { task: Task; input: AgentInput } | null {
  const returnedPlan = store.returnedPlanSource(state, task);
  delete task.retryAt;
  task.attempt++;
  // No historical attempt exists for a preserved queued first assignment.
  task.sourceRevision = state.sourceRevision;
  task.attemptToken = randomUUID();
  task.status = "running";
  task.acceptance = null;
  task.startedAt = store.iso();
  task.updatedAt = store.iso();
  task.lastActivityAt = store.iso();
  task.usage = null;
  task.submissionRejections = 0;
  delete task.submissionBlock;
  delete task.usageEvidence;
  task.usageDiagnostic = null;
  if (task.execution) task.execution.observed = null;
  task.leaseUntil = new Date(store.now() + 30000).toISOString();
  state.chargedAt ??= store.now();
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
            submissionRejections: store.rejectedSubmissions(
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
      ? { project: store.projectInput(state, task, workflow) }
      : {}),
    reviewEvidence: null,
    ...(task.execution ? { execution: task.execution.requested } : {}),
    setBrief: store.bundle.setBrief,
    sourceContexts: run.assessment
      ? []
      : [
          ...store.bundle.authoringSources.map((rule) => ({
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
    setOverview: run.assessment
      ? []
      : task.workflow
        ? store.projectOverview(state, workflow!, task)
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
    framework: store.bundle.framework,
    titles:
      role.id === "naming-editor" ||
      (task.workflow && role.id === "set-reviewer")
        ? {
            registry: store.referenceCorpus
              ? { field: "referenceCardIndex" }
              : store.bundle.titles,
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
    environment: run.assessment
      ? null
      : role.id === "studio-quality"
        ? typeof environment === "function"
          ? environment()
          : environment
        : {
            sourceManifest: store.bundle.manifest.filter(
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
      store.bindProductionDefinition(basic);
    let newSlotTargets: string[] | undefined;
    if (
      store.production &&
      basic.purpose === "card_elaboration" &&
      (basic.set.kind === "existing" || basic.set.production)
    ) {
      const project = store.projects.getProject(basic.set.id);
      const skeletonId = project.artifactHeads["set-skeleton"];
      const skeleton = skeletonId
        ? store.projects.getArtifactRevision(skeletonId).content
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
      const workerRoot = store.production?.workerRoot;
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
    if (
      assigned &&
      studioAssetWorkspace(assigned.sourceRepository).mode === "draft"
    ) {
      if (task.basicDesign.productionStage === "illustration")
        assigned.workspace = path.join(assigned.jobDirectory, "illustration");
      if (task.basicDesign.productionStage === "layout") {
        assigned.workspace = assigned.sourceRepository;
        delete assigned.privateLayout;
      }
    }
    const integration =
      task.basicDesign.kind === "production" &&
      task.basicDesign.productionStage === "implementation" &&
      !assigned!.sharedWorkspace
        ? sourceIntegrationContext(assigned!)
        : undefined;
    const assetMode = assigned
      ? studioAssetWorkspace(assigned.sourceRepository).mode
      : "git";
    input.basicDesign = {
      ...(newSlotTargets ? { newSlotTargets } : {}),
      ...(basic.production?.skeletonRevision &&
      task.basicDesign.kind === "specialist"
        ? {
            newSlotProposal: structuredClone(basic.production.skeletonRevision),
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
              layoutCommand:
                assetMode !== "packages" &&
                (task.basicDesign.productionStage === "layout" ||
                  assetMode === "git")
                  ? layoutCommand(assigned!)
                  : [],
              ...(integration ? { sourceIntegration: integration } : {}),
            },
          }
        : {}),
      elaborations: ["specialist", "production"].includes(task.basicDesign.kind)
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
      relatedOrders: store
        .basicDesignState()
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
        : `${input.basicDesign.protocol}\nDeine konkrete fachliche Rolle:\n${basicRoleFocus(task.roleId)}\nAllgemeine Designrichtung, soweit sie diesem konkreten Phasenauftrag nicht widerspricht:\n${store.designDefaults?.body ?? BASIC_DESIGN_DIRECTION}`;
    input.framework =
      "Phasenauftrag und Freigabe gemäß basicDesign und instructions.";
    input.setBrief = {
      title: basic.set.title,
      body: basic.set.brief,
      hash: hash(basic.set.brief),
      sourcePath:
        basic.set.kind === "existing"
          ? store.bundle.setBrief.sourcePath
          : `basic-design:${basic.set.id}`,
    };
    const setTargets =
      task.basicDesign.kind === "production"
        ? basic.scope.targets.filter((t) =>
            task.basicDesign!.targetIds.includes(t.id),
          )
        : basic.edition
          ? store
              .catalog(basic.edition)
              .cards.filter((c) => c.setId === basic.editionSet)
              .map((c) => ({
                id: c.id,
                title: c.title,
                side: c.side,
                seed: JSON.stringify(c),
              }))
          : store.basicTargets(basic.set.id).targets;
    input.setOverview = setTargets.map((target) => ({
      id: target.id,
      title: target.title,
      side: target.side ?? "offen",
      group: basic.set.id,
      body: target.seed,
    }));
    input.sourceContexts = store.bundle.authoringSources.map((rule) => ({
      group: rule.group,
      sourcePath: rule.sourcePath,
      body: rule.body,
    }));
    input.inspirationCards =
      task.basicDesign.kind === "production"
        ? null
        : state.cards.map(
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
    if (run.assessment) {
      const assessment = run.assessment;
      Object.assign(input, store.reviewInput(assessment));
      input.assessment = assessment;
      input.instructions =
        task.objective +
        " Nutze die gebundenen CardSpecs und die zur Frage passenden Quellen aus sourceContexts. Dokumentiere konkrete Belege und offene Fragen.";
      input.framework =
        "Theoretische Setprüfung am gebundenen Kartenstand. Keine Änderungen oder Freigaben.";
      input.setBrief = {
        title: assessment.title,
        sourcePath: "edition:" + assessment.edition,
        body: assessment.objective,
        hash: hash(assessment.objective),
      };
      input.referenceCardSelection = {
        status: "not_configured",
        reason:
          "Alle Karten des Auftragsstands stehen in setOverview und comparisons.",
      };
    } else if (
      task.basicDesign?.kind === "production" &&
      task.basicDesign.productionStage !== "implementation"
    ) {
      input.referenceCardSelection = {
        status: "not_configured",
        reason:
          "Illustration und Layout verwenden die freigegebene Karte und ihre Bildquellen.",
      };
    } else Object.assign(input, store.referenceInput(task, input));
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
      store.projectAttention(
        state,
        workflow,
        `${error.code}: ${error.message}`,
      );
    else {
      store.chargeTime(state);
      run.status = "attention";
      run.reason = `${error.code}: ${error.message}`;
      if (task.basicDesign) {
        const data = store.basicDesignState();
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
        store.writeMeta("basic-design", data);
      }
    }
    store.event(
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
        const target = store.findTask(state, dependency.id);
        return {
          ...dependency,
          resultEvidence: store.storedResultEvidence(target, dependency.result),
        };
      });
      const originals = task.reviewOf.map((id) => {
        const target = store.findTask(state, id);
        const saved = store.db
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
      if (!(error instanceof StudioError) || !error.code.startsWith("REVIEW_"))
        throw error;
      task.attempt--;
      task.status = "failed";
      task.startedAt = null;
      task.attemptToken = null;
      task.leaseUntil = null;
      task.error = { code: error.code, message: error.message };
      store.holdReview(state, task, error.message);
      store.event(
        "task.input_blocked",
        task.id,
        `${error.code}: ${error.message}`,
      );
      return null;
    }
  }
  task.inputHash = hash(JSON.stringify(input));
  input.task.inputHash = task.inputHash;
  store.db
    .prepare("INSERT INTO inputs(taskId,attempt,value) VALUES(?,?,?)")
    .run(task.id, task.attempt, JSON.stringify(input));
  store.event(
    "task.started",
    task.id,
    `${role.id}: Versuch ${task.attempt} gestartet.`,
  );
  return { task: structuredClone(task), input };
}
