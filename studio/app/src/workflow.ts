import type { Task, WorkerResult } from "./contracts.ts";
import { MAX_PROPOSAL_BODY_CHARACTERS } from "./contracts.ts";
import type {
  ArtifactRevision,
  DesignRevisionDecision,
  IndependentlyAcceptedPlan,
  SetProject,
} from "./set-project.ts";
import {
  DESIGN_TEXT_LIMITS,
  validateSetArtifactContent,
  type SetArtifactContent,
} from "./set-project.ts";
import {
  assessWorkPlan,
  WORK_PLAN_LIMITS,
  type WorkPlan,
  type WorkPlanContext,
  type WorkPlanAssessment,
} from "./work-plan.ts";
import { StudioError, ensure } from "./validation.ts";
import type {
  WorkReserveProgram,
  WorkReserveState,
  reserveTemplates,
} from "./work-reserve.ts";

export type ProjectStatus =
  | "active"
  | "paused"
  | "attention"
  | "design_ready"
  | "cancelled";
export type ProjectAction = "structure" | "planning" | "work" | "final_review";
export type WorkPlanEnvelope = {
  kind: "work_plan";
  plan: WorkPlan;
};
export type ArtifactEnvelope = {
  kind: "set_artifact_batch";
  artifacts: {
    predecessorRevisionId: string | null;
    content: SetArtifactContent;
  }[];
};
type ContentVerdict = "commit" | "return" | "block";
export type IssueResolution = {
  issueId: string;
  decision: "resolved" | "open";
  revisionHashes: string[];
  evidence: string;
};
export type ContentEnvelope = {
  kind: "design_revision_commits";
  revisionDecisions: {
    taskId: string;
    inputHash: string;
    revisionId: string;
    revisionHash: string;
    decision: ContentVerdict;
    reason: string;
  }[];
  planDecisions: {
    taskId: string;
    inputHash: string;
    planHash: string;
    decision: ContentVerdict;
    reason: string;
  }[];
};
export type WorkflowTask = {
  projectId: string;
  kind:
    | "structure"
    | "planning"
    | "reserve"
    | "design"
    | "review"
    | "final_review";
  reserveCandidate?: WorkReserveProgram;
  reserveProgram?: WorkReserveProgram;
  reserveProgramHash?: string;
  reservePackageKey?: string;
  reserveReturn?: {
    revisions: {
      revisionId: string;
      revisionHash: string;
      authorInputHash: string;
    }[];
    reason: string;
  };
  baseSetRevision: number;
  targetIds: string[];
  proposedRevisionIds: string[];
  predecessorRevisionIds: string[];
  designAttempts: number;
  reviewedRevisionHashes: string[];
  reviewedSlotHashes: Record<string, string>;
  plan: WorkPlanEnvelope | null;
  planHash: string | null;
  issueResolutions: IssueResolution[];
};
export type WorkflowIssue = {
  id: string;
  taskId: string;
  roleId: string;
  targets: string[];
  revisionHashes: string[];
  message: string;
  open: boolean;
  resolution: null | {
    decision: "resolved" | "open";
    taskId: string;
    inputHash: string;
    roleId: string;
    sessionId: string;
    reviewerTaskId: string | null;
    reviewerSessionId: string | null;
    revisionHashes: string[];
    evidence: string;
  };
};
export type ProjectWorkflow = {
  workReserve?: WorkReserveState;
  schemaVersion: 1;
  projectId: string;
  status: ProjectStatus;
  reason: string | null;
  sourceRunId: string;
  runId: string;
  action: ProjectAction;
  concurrency: number;
  targetSlots: number;
  slotRange: { min: number; max: number };
  macroEvidence: {
    historical: true;
    runId: string;
    setBrief: { title: string; body: string; hash: string; sourcePath: string };
    tasks: {
      id: string;
      roleId: string;
      inputHash: string;
      result: WorkerResult;
      acceptance: Task["acceptance"];
    }[];
  };
  pendingDecisions: DesignRevisionDecision[];
  acceptedPlan: {
    envelope: WorkPlanEnvelope;
    proof: IndependentlyAcceptedPlan;
    ownerReviewStateHash: string;
  } | null;
  issues: WorkflowIssue[];
  roundBaselineDigest: string | null;
};
export type SetProjectSnapshot = {
  project: SetProject;
  status: ProjectStatus;
  reason: string | null;
  sourceRunId: string;
  runId: string | null;
  action: ProjectAction;
  artifacts: ArtifactRevision[];
  counts: { slots: number; cards: number; open: number };
  issues: WorkflowIssue[];
};
export type ProjectAgentContext = {
  reserveCandidate?: {
    program: WorkReserveProgram;
    templates: typeof reserveTemplates;
  };
  project: SetProject;
  action: ProjectAction;
  taskKind: WorkflowTask["kind"] | "acceptance";
  targetIds: string[];
  artifacts: ArtifactRevision[];
  proposals: ArtifactRevision[];
  predecessors: ArtifactRevision[];
  issues: WorkflowIssue[];
  planning: WorkPlanContext;
  issueResolutionScope: {
    resolvableIssueIds: string[];
    contextualIssueIds: string[];
    rule: string;
  };
  macroEvidence: ProjectWorkflow["macroEvidence"] | null;
  reviewTargets: {
    taskId: string;
    inputHash: string;
    revisionIds: string[];
    planHash: string | null;
    reserveProgramHash?: string | null;
  }[];
  protocol: string;
  assignmentTarget: { preferred: number; min: number; max: number };
  designDefaults: { body: string; hash: string; sourcePath: string };
  designersUsed: string[];
  reviewCoverage: {
    artifactId: string;
    revisionHash: string;
    passedRoles: string[];
  }[];
};

const DESIGNERS = [
  "designer-systems",
  "designer-experience",
  "designer-world",
] as const;
export const designerRoles: readonly string[] = DESIGNERS;
export const cardReviewRoles = [
  "rules-editor",
  "naming-editor",
  "balance-reviewer",
] as const;
/** Shared by input production and the rejecting gate; issue text cannot widen scope. */
export function canResolveIssue(task: Task, issue: WorkflowIssue): boolean {
  const meta = task.workflow;
  if (!meta) return false;
  return issue.targets.length === 0
    ? task.roleId === "set-reviewer" &&
        meta.targetIds.length === 0 &&
        ["review", "final_review"].includes(meta.kind)
    : task.roleId === issue.roleId &&
        issue.targets.every((id) => meta.targetIds.includes(id));
}
const object = (
  value: unknown,
  keys: readonly string[],
): Record<string, unknown> => {
  ensure(
    value !== null && typeof value === "object" && !Array.isArray(value),
    "PROJECT_ENVELOPE_INVALID",
    "Workflow-Envelope benötigt ein JSON-Objekt.",
    422,
  );
  ensure(
    Object.keys(value).length === keys.length &&
      keys.every((key) => Object.hasOwn(value, key)),
    "PROJECT_ENVELOPE_INVALID",
    "Workflow-Envelope enthält unerwartete oder fehlende Felder.",
    422,
  );
  return value as Record<string, unknown>;
};
const text = (value: unknown, max = 6000): string => {
  ensure(
    typeof value === "string" && value.trim().length > 0 && value.length <= max,
    "PROJECT_ENVELOPE_INVALID",
    "Konkreter gebundener Workflowtext fehlt.",
    422,
  );
  return value;
};
const list = (value: unknown): unknown[] => {
  ensure(
    Array.isArray(value),
    "PROJECT_ENVELOPE_INVALID",
    "Workflow-Liste fehlt.",
    422,
  );
  return value;
};
const verdict = (value: unknown): ContentVerdict => {
  ensure(
    ["commit", "return", "block"].includes(value as string),
    "PROJECT_ENVELOPE_INVALID",
    "Explizite Inhaltsentscheidung fehlt.",
    422,
  );
  return value as ContentVerdict;
};
function body(result: WorkerResult): Record<string, unknown> {
  ensure(
    result.proposal,
    "PROJECT_ENVELOPE_MISSING",
    "Gebundenes Workflow-JSON in proposal.body fehlt.",
    422,
  );
  ensure(
    result.proposal.body.length <= MAX_PROPOSAL_BODY_CHARACTERS,
    "PROJECT_ENVELOPE_MISSING",
    `Gebundenes Workflow-JSON hat ${result.proposal.body.length} Zeichen und überschreitet die Grenze von ${MAX_PROPOSAL_BODY_CHARACTERS} Zeichen.`,
    422,
  );
  try {
    const value: unknown = JSON.parse(result.proposal.body);
    ensure(
      value && typeof value === "object" && !Array.isArray(value),
      "PROJECT_ENVELOPE_INVALID",
      "Workflow-JSON benötigt eine Objekthülle.",
      422,
    );
    return value as Record<string, unknown>;
  } catch (error) {
    if (error instanceof StudioError) throw error;
    throw new StudioError(
      "PROJECT_ENVELOPE_INVALID",
      "proposal.body enthält kein gültiges Workflow-JSON.",
      422,
    );
  }
}
export function artifactEnvelope(result: WorkerResult): ArtifactEnvelope {
  const value = object(body(result), ["kind", "artifacts"]);
  ensure(
    value.kind === "set_artifact_batch",
    "PROJECT_ENVELOPE_INVALID",
    "set_artifact_batch erwartet.",
    422,
  );
  const artifacts = list(value.artifacts).map((entry, index) => {
    const item = object(entry, ["predecessorRevisionId", "content"]);
    let content: SetArtifactContent;
    try {
      content = validateSetArtifactContent(item.content);
    } catch (error) {
      // This boundary owns only the newly authored payload, never stored
      // project/source evidence. Do not globally reclassify SetProject errors.
      if (
        !(error instanceof StudioError) ||
        error.status !== 422 ||
        !error.code.startsWith("SET_PROJECT_")
      )
        throw error;
      throw new StudioError(
        "PROJECT_ENVELOPE_INVALID",
        `proposal.body.artifacts[${index}].content: ${error.code}: ${error.message}`,
        422,
      );
    }
    return {
      predecessorRevisionId:
        item.predecessorRevisionId === null
          ? null
          : text(item.predecessorRevisionId, 160),
      content,
    };
  });
  ensure(
    artifacts.length >= 1 && artifacts.length <= 3,
    "PROJECT_BATCH_SIZE",
    "Ein Kartenauftrag liefert ein bis drei konkrete Artefakte.",
    422,
  );
  return { kind: "set_artifact_batch", artifacts };
}
export function workPlanEnvelope(result: WorkerResult): WorkPlanEnvelope {
  const value = object(body(result), ["kind", "plan"]);
  ensure(
    value.kind === "work_plan",
    "PROJECT_ENVELOPE_INVALID",
    "work_plan erwartet.",
    422,
  );
  return {
    kind: "work_plan",
    plan: value.plan as WorkPlan,
  };
}
export function contentEnvelope(result: WorkerResult): ContentEnvelope {
  const value = object(body(result), [
    "kind",
    "revisionDecisions",
    "planDecisions",
  ]);
  ensure(
    value.kind === "design_revision_commits",
    "PROJECT_ENVELOPE_INVALID",
    "design_revision_commits erwartet.",
    422,
  );
  return {
    kind: "design_revision_commits",
    revisionDecisions: list(value.revisionDecisions).map((entry) => {
      const item = object(entry, [
        "taskId",
        "inputHash",
        "revisionId",
        "revisionHash",
        "decision",
        "reason",
      ]);
      return {
        taskId: text(item.taskId, 160),
        inputHash: text(item.inputHash, 128),
        revisionId: text(item.revisionId, 160),
        revisionHash: text(item.revisionHash, 64),
        decision: verdict(item.decision),
        reason: text(item.reason),
      };
    }),
    planDecisions: list(value.planDecisions).map((entry) => {
      const item = object(entry, [
        "taskId",
        "inputHash",
        "planHash",
        "decision",
        "reason",
      ]);
      return {
        taskId: text(item.taskId, 160),
        inputHash: text(item.inputHash, 128),
        planHash: text(item.planHash, 64),
        decision: verdict(item.decision),
        reason: text(item.reason),
      };
    }),
  };
}
export function issueEnvelope(result: WorkerResult): IssueResolution[] {
  const value = object(body(result), ["kind", "revisionHashes", "resolutions"]);
  ensure(
    value.kind === "set_issue_resolutions",
    "PROJECT_ENVELOPE_INVALID",
    "set_issue_resolutions erwartet.",
    422,
  );
  const revisionHashes = list(value.revisionHashes)
    .map((value) => text(value, 64))
    .sort();
  ensure(
    revisionHashes.length > 0 &&
      new Set(revisionHashes).size === revisionHashes.length &&
      revisionHashes.every((hash) => /^[a-f0-9]{64}$/.test(hash)),
    "PROJECT_ISSUE_HASHES",
    "Lösungsentscheidung benötigt eindeutige gebundene aktuelle Revisionshashes.",
    422,
  );
  const resolutions = list(value.resolutions).map((entry) => {
    const item = object(entry, ["issueId", "decision", "evidence"]);
    ensure(
      item.decision === "resolved" || item.decision === "open",
      "PROJECT_ISSUE_DECISION",
      "Expliziter fachlicher Erledigungsstand fehlt.",
      422,
    );
    return {
      issueId: text(item.issueId, 64),
      decision: item.decision as "resolved" | "open",
      revisionHashes,
      evidence: text(item.evidence, 4000),
    };
  });
  ensure(
    new Set(resolutions.map((resolution) => resolution.issueId)).size ===
      resolutions.length,
    "PROJECT_ISSUE_DUPLICATE",
    "Ein Befund darf pro Fachreview nur einmal entschieden werden.",
    422,
  );
  return resolutions;
}
export function targetsFor(envelope: WorkPlanEnvelope, key: string): string[] {
  const task = envelope.plan.tasks.find((task) => task.key === key)!;
  return [...task.targetIds];
}
export function assessProjectPlan(
  envelope: WorkPlanEnvelope,
  context: WorkPlanContext,
): WorkPlanAssessment {
  const assessed = assessWorkPlan(envelope.plan, context);
  for (const task of assessed.plan.tasks) {
    const targets = targetsFor(envelope, task.key);
    if (designerRoles.includes(task.roleId))
      ensure(
        targets.length >= 1 &&
          targets.length <= 3 &&
          targets.every((id) => context.cardIds.includes(id)),
        "PROJECT_PLAN_TARGETS",
        `${task.key} (${task.roleId}): Designer benötigen ein bis drei explizite Kartenziele; globale Fachprüfungen ersetzen keine gezielten Pflichtprüfungen.`,
        422,
      );
    if (task.roleId === "coordinator")
      ensure(
        targets.length === 1 &&
          ["set-skeleton", "set-rules"].includes(targets[0]!),
        "PROJECT_PLAN_TARGETS",
        `${task.key}: Setautoren benötigen genau ein ausdrückliches Ziel set-skeleton oder set-rules.`,
        422,
      );
  }
  const designs = assessed.plan.tasks.filter((task) =>
    designerRoles.includes(task.roleId),
  );
  const setAuthorTargets = assessed.plan.tasks
    .filter((task) => task.roleId === "coordinator")
    .flatMap((task) => task.targetIds);
  ensure(
    new Set(setAuthorTargets).size === setAuthorTargets.length,
    "PROJECT_PLAN_TARGET_COLLISION",
    "Parallele Setautoren dürfen denselben Vertrag oder dasselbe Gerüst nicht konkurrierend ersetzen.",
    422,
  );
  ensure(
    designs.length > 0 ||
      assessed.plan.tasks.some((task) =>
        [...cardReviewRoles, "coordinator"].includes(task.roleId),
      ),
    "PROJECT_PLAN_NO_PROGRESS",
    "Arbeitsplan benötigt konkrete Kartenarbeit, Gerüstpflege oder gezielte Fachprüfung.",
    422,
  );
  const designTargets = designs.flatMap((task) =>
    targetsFor(envelope, task.key),
  );
  ensure(
    new Set(designTargets).size === designTargets.length,
    "PROJECT_PLAN_TARGET_COLLISION",
    "Parallele Autorenpakete dürfen denselben Kartenhead nicht konkurrierend ersetzen.",
    422,
  );
  const authors = [
    ...designs,
    ...assessed.plan.tasks.filter(
      (task) =>
        task.roleId === "coordinator" && task.targetIds.includes("set-rules"),
    ),
  ];
  for (const design of authors)
    for (const target of targetsFor(envelope, design.key))
      for (const role of cardReviewRoles) {
        const covered = assessed.plan.tasks.some(
          (task) =>
            task.roleId === role &&
            targetsFor(envelope, task.key).includes(target) &&
            task.dependsOn.includes(design.key),
        );
        ensure(
          covered,
          "PROJECT_PLAN_REVIEW_GAP",
          `Für ${target} fehlt die abhängige ${role}-Prüfung.`,
          422,
        );
      }
  ensure(
    assessed.status === "proposal_ready",
    "PROJECT_PLAN_BLOCKED",
    assessed.blockers.map((blocker) => blocker.reason).join(" "),
    409,
  );
  return assessed;
}
export function protocolFor(
  kind: WorkflowTask["kind"] | "acceptance",
  targetIds: readonly string[] = [],
): string {
  if (kind === "structure" && targetIds.includes("set-rules"))
    return `Liefere proposal.body als JSON {kind:'set_artifact_batch',artifacts:[{predecessorRevisionId,content:{kind:'set_rules',texts:{de:{title,subtitle,rulesText},en:{title,subtitle,rulesText}},designNotes}}]}. Genau der globale Vertrag set-rules, keine Slots oder Karten. Nutze den aktuellen set-rules-Head als predecessorRevisionId, beim ersten Entwurf null. Beide Sprachfassungen müssen vollständig und mechanisch gleich sein; subtitle=null, falls keiner geführt wird. Definiere Kosten, Timing, Zustandswechsel, Zonenwechsel und Interaktionen aus den gebundenen Karten und Quellen; keine bisherigen Hypothesen als beschlossene Regel ausgeben. designNotes nennt Geltungsbereich, Entscheidungen und offene Folgen. Der vollständige Vertrag wird unabhängig angenommen und anschließend global auf Setkonsistenz geprüft. Eine Vertragsänderung entwertet die bisherigen gezielten Fachpässe; keine Engine- oder Balancefreigabe. Das gesamte proposal.body bleibt innerhalb von ${MAX_PROPOSAL_BODY_CHARACTERS} Zeichen, ohne Abschneiden. localizations bleibt null.`;
  if (kind === "reserve")
    return `Prüfe den ausdrücklich vorbereiteten project.reserveCandidate mit seinen festen Design-/Reviewtemplates gegen das unabhängig angenommene Setgerüst und den Setbrief. Liefere das vollständige geprüfte Programm als proposal.body-JSON {kind:'design_work_reserve',binding,packages:[{key,roleId,targetIds}]}. Bindung unverändert übernehmen; alle bereitgestellten freien Targets genau einmal, je Paket 1..3 Karten derselben Seite/desselben Typs, höchstens32Pakete und alle drei Designerperspektiven bei mindestens drei Paketen. Keine Artefaktübernahme oder Spiel-/Enginefreigabe. Bei Schwächen konkrete Befunde und revise/blocked; ein Programm ist erst nach gesonderter unabhängiger Inhaltsannahme ausführbar. Maximal ${MAX_PROPOSAL_BODY_CHARACTERS} Zeichen, keine vollständigen Kartenregeln in diesem Auftrag.`;
  if (kind === "structure")
    return `Liefere proposal.body als JSON {kind:'set_artifact_batch',artifacts:[{predecessorRevisionId:null,content:{kind:'set_skeleton',slots:[...]}}]}. Nutze project.assignmentTarget für bevorzugten Umfang und begründeten zulässigen Bereich. Kompakte stabile Slots, keine vollständigen Regeltexte. Jeder Slot: id,state:'active',side,cardType,rarity,function,complexityTarget,deckIdeas. Technische CardTypes asset/event, keine node/prep/identity. Kurze Funktions-/Komplexitätstexte und Deckideenreferenzen halten das Gesamtpaket innerhalb von ${MAX_PROPOSAL_BODY_CHARACTERS} Zeichen. Nutze die historisch angenommene Makrogerüst-Runde samt Originalbrief als Entwurfseingabe und gleiche sie ausdrücklich mit aktuellem Setbrief/Defaults ab; normale Common-/Uncommon-/Rare-Funktionen gehören dazu. Bei Überarbeitung verwende den gebundenen predecessorRevisionId.`;
  if (kind === "planning")
    return `Liefere proposal.body als JSON {kind:'work_plan',plan:{binding,tasks:[{key,roleId,targetIds,kind:'theory'|'documentation',objective,acceptanceCriteria,dependsOn}]}}. Verwende exakt project.planning.binding. 1..${WORK_PLAN_LIMITS.tasks} konkrete Aufgaben; für diesen Plan sind bis zu ${MAX_PROPOSAL_BODY_CHARACTERS} Zeichen in proposal.body erlaubt. Designer-Systeme, Spielerlebnis und Welt über den Projektverlauf beteiligen; Wesentliche offene Setbefunde zuerst oder mit ihren passenden Anker-/Kombinationspaketen bearbeiten; normale Funktionen und fehlende aktive Slots bleiben Pflicht. Pro Designerjob 1..3 explizite Karten; targetIds ist die einzige Zielquelle: [] für global, [id] für Einzelkarte, 1..3 IDs für Kartenpakete. Je Designpaket abhängige rules-editor- (Regeln und DE/EN-Semantik), naming-editor- und balance-reviewer-Aufträge (ausschließlich theoretischer Balance-/Deckbeitrag) mit denselben Targets. Fehlende aktuelle Fachreviews darfst du gezielt ohne erneuten Designauftrag nachholen. Globale Setprüfung wird notfalls vom Controller ergänzt. Keine frei geplanten review-acceptance-Jobs, Bilder, Codeausführung oder Partien. Leerer Plan oder Wiederholung ohne fachlichen Fortschritt ist kein Abschluss. Durchgesetzte Feldgrenzen: key und dependsOn-Eintrag höchstens ${WORK_PLAN_LIMITS.key} Zeichen, key-Muster ${WORK_PLAN_LIMITS.keyPattern}; roleId höchstens ${WORK_PLAN_LIMITS.roleId}, jede targetId höchstens ${WORK_PLAN_LIMITS.targetId} Zeichen. objective benötigt konkreten nicht leeren Text mit höchstens ${WORK_PLAN_LIMITS.objective} Zeichen. acceptanceCriteria enthält 1..${WORK_PLAN_LIMITS.criteria} eindeutige nicht leere Kriterien mit je höchstens ${WORK_PLAN_LIMITS.criterion} Zeichen. targetIds und dependsOn enthalten keine Duplikate. dependsOn verweist nur auf andere key-Werte dieses Plans, ohne Selbstbezug oder Zyklus. Alle sieben Aufgabenfelder und beide Planfelder sind exakt erforderlich; keine zusätzlichen Felder. Die drei binding-Felder sind unveränderte SHA-256-Hashes mit je 64 Hexzeichen. Keine Targets oder fachlichen Kriterien zum Einhalten der Grenzen streichen; bei echter Beleglücke konkret blocked.`;
  if (kind === "design")
    return `Liefere proposal.body als JSON {kind:'set_artifact_batch',artifacts:[{predecessorRevisionId,content:{kind:'card',slotId,side,cardType,characteristics,texts:{de:{title,subtitle,rulesText},en:{title,subtitle,rulesText}},designNotes}}]}. Nur die expliziten targetIds, maximal drei Karten. characteristics: installCost,rezCost,playCost,trashCost,memoryCost,advancementRequirement,agendaPoints jeweils nichtnegative Ganzzahl oder null; strength:null|{kind:'fixed',value}|{kind:'variable_design',note}; subtypes[] und unique:boolean. Zahlenheader einmal sprachneutral. Prüfe passende Subtypen anhand der Setdesign-Defaults. Prüfe bei Upgrades insbesondere Leittechnik (control_system) und Zugriffsschutz (access_control) anhand von Funktion und Timing. Begründe bei jeder Agenda die gewählten IDs oder die bewusst leere Liste in designNotes und benenne konkrete Rabatte, Wertungsgrenzen und Runner-Folgen aus dem gebundenen Kartenpool. Feldgrenzen pro Karte: title höchstens ${DESIGN_TEXT_LIMITS.title}, subtitle höchstens ${DESIGN_TEXT_LIMITS.subtitle} Zeichen oder null, rulesText je Sprache höchstens ${DESIGN_TEXT_LIMITS.rulesText}, designNotes höchstens ${DESIGN_TEXT_LIMITS.designNotes} Zeichen. title und designNotes benötigen konkreten nicht leeren Text. Beide Regeltexte dürfen gemeinsam leer sein, wenn fachlich wirklich leer. Das gesamte proposal.body einschließlich JSON-Hülle bleibt innerhalb von ${MAX_PROPOSAL_BODY_CHARACTERS} Zeichen; alle Targets und fachlichen Kriterien bleiben vollständig. Eltern/Vorgänger aus übernommenen oder zurückgegebenen Artefakten übernehmen. Keine Gates oder Ausführungsbehauptungen. localizations bleibt null, da jede Kartenrevision beide Sprachen selbst enthält.`;
  if (kind === "acceptance")
    return "Neben reviewDecisions ist für Artefakt-/Plan-Autorenleistung eine AUSDRÜCKLICHE Inhaltsentscheidung nötig. proposal.body ist JSON {kind:'design_revision_commits',revisionDecisions:[{taskId,inputHash,revisionId,revisionHash,decision:'commit'|'return'|'block',reason}],planDecisions:[{taskId,inputHash,planHash,decision,reason}]}. Bei reviewDecisions.accept oder changes_requested jedes Artefaktziel vollständig entscheiden; changes_requested verlangt return oder block, nie commit. Bei accept darf die Inhaltsentscheidung trotzdem return/block sein. Nur die expliziten project.reviewTargets. Ein fachlicher Rückgabegrund ist return, fehlende Prüfgrundlage block. Bei reviewDecisions.blocked wegen fehlender Originalnachweise darfst du diese Inhaltsentscheidungen auslassen: das ist kein Autorenfehler. Keine Actor-Metadaten erfinden; der Controller bindet sie aus gespeicherten Tasks. Commit gilt nur design_only und nur bei angenommener Prüfleistung. Wenn kein Ziel Artefakte/Plan besitzt, proposal=null. Reviewleistungsannahme allein übernimmt nichts.";
  return "Prüfe den gebundenen kanonischen Stand und die expliziten Vorschläge aus project.proposals. Berichte konkrete Änderungen/Befunde. Prüfe bei Kartenentwürfen die Subtypwahl und ihre Regelanschlüsse, bei Agenden einschließlich Reduktion des Entwicklungsbedarfs und Folgen einer Wertung oder eines Diebstahls; keine Dateien, Produktgates, Bilder oder Partien ausführen. Normalerweise proposal=null. Zum ausdrücklichen Belegen einer offenen Befunderledigung: proposal.body als JSON {kind:'set_issue_resolutions',revisionHashes:[...],resolutions:[{issueId,decision:'resolved'|'open',evidence}]}. Binde jede IssueID und sämtliche tatsächlich geprüften aktuellen Revisionshashes aus project.artifacts/project.proposals (pro artifactId gilt der Vorschlag, sonst der Head; bei targetIds nur diese Karten). evidence nennt die konkret nachgearbeitete Regel, das Ankerdossier, Kombistellung oder Namenspaar samt Fundort. Lokale Befunde darf nur dieselbe Fachrolle mit allen betroffenen Slots entscheiden; globale Makrobefunde nur ein globaler set-reviewer mit sämtlichen geprüften Heads, niemals ein Teilkartenpass. resolved erfordert pass; bloßer pass schließt keinen Befund. Keine eigenmächtigen Artefaktübernahmen. not_evaluated ist keine Setfreigabe.";
}
