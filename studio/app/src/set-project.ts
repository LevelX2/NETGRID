import { createHash, randomUUID } from "node:crypto";
import type { DatabaseSync } from "node:sqlite";
import type { LocaleText } from "./contracts.ts";
import { StudioError } from "./validation.ts";
import {
  assessWorkPlan,
  type WorkKind,
  type WorkPlan,
  type WorkPlanBinding,
  type WorkPlanContext,
} from "./work-plan.ts";

export type DesignActor = {
  taskId: string;
  inputHash: string;
  roleId: string;
  sessionId: string;
};
/** Technical CardType values from packages/shared/src/index.ts; this design
 * phase excludes identity. Editorial Nodes/Preps remain asset/event. */
export type SetDesignCardType =
  | "agenda"
  | "ice"
  | "asset"
  | "upgrade"
  | "operation"
  | "program"
  | "hardware"
  | "resource"
  | "event";
export type DesignCharacteristics = {
  installCost: number | null;
  rezCost: number | null;
  playCost: number | null;
  trashCost: number | null;
  memoryCost: number | null;
  advancementRequirement: number | null;
  agendaPoints: number | null;
  strength:
    | null
    | { kind: "fixed"; value: number }
    | { kind: "variable_design"; note: string };
  subtypes: string[];
  unique: boolean;
};
export type SetProjectSettings = {
  title: { de: string; en: string };
  goal: string;
  binding: {
    setBriefHash: string;
    defaultsHash: string;
    /** Original project-source digest. Actual instructions and sources are
     * recorded in each task input; process updates do not revise card content. */
    sourceRevision: string;
  };
  allowedKinds: WorkKind[];
  phase: "structure" | "cards" | "consolidation" | "theory_review";
};
export type SetProject = SetProjectSettings & {
  schemaVersion: 1;
  id: string;
  version: number;
  setRevision: number;
  artifactHeads: Record<string, string>;
  lastCheckpointId: string | null;
};
export type SetSlot = {
  id: string;
  state: "active" | "retired";
  side: "corp" | "runner";
  cardType: SetDesignCardType;
  rarity: "common" | "uncommon" | "rare";
  function: string;
  complexityTarget: string;
  deckIdeas: string[];
};
export type SetArtifactContent =
  | { kind: "set_skeleton"; slots: SetSlot[] }
  | {
      kind: "set_rules";
      texts: { de: LocaleText; en: LocaleText };
      designNotes: string;
    }
  | {
      kind: "card";
      slotId: string;
      side: "corp" | "runner";
      cardType: SetDesignCardType;
      characteristics: DesignCharacteristics;
      texts: { de: LocaleText; en: LocaleText };
      designNotes: string;
    };
export const DESIGN_TEXT_LIMITS = Object.freeze({
  title: 160,
  subtitle: 250,
  rulesText: 30000,
  designNotes: 12000,
});
export type ArtifactRevision = {
  id: string;
  projectId: string;
  artifactId: string;
  predecessorRevisionId: string | null;
  baseRevisionId: string | null;
  baseSetRevision: number;
  binding: SetProjectSettings["binding"];
  author: DesignActor;
  content: SetArtifactContent;
  /** Deterministic assembly of separately reviewed new slots. The original
   * decision remains bound to reviewedRevisionId, not this aggregate. */
  assembly?: {
    kind: "independent_slot_additions";
    reviewedRevisionId: string;
    currentRevisionId: string;
  };
  hash: string;
};
export type SetProjectCatalogEntry = {
  project: SetProject;
  artifacts: readonly ArtifactRevision[];
};
export type DesignRevisionDecision = {
  kind: "design_revision_commit";
  revisionId: string;
  revisionHash: string;
  authorInputHash: string;
  reviewer: DesignActor;
  decision: "commit" | "return" | "block";
  reason: string;
};
export type RecordedDesignDecision = DesignRevisionDecision & {
  id: string;
  projectId: string;
  scope: "design_only";
};
export type IndependentlyAcceptedPlan = {
  kind: "work_plan_commit";
  planHash: string;
  author: DesignActor;
  reviewer: DesignActor;
  reason: string;
};
export type SetCheckpoint = {
  projectId: string;
  checkpointId: string;
  setRevision: number;
  planHash: string;
  ownerReviewStateHash: string;
  plan: WorkPlan;
  independentlyAcceptedPlan: IndependentlyAcceptedPlan;
  nextRoundId: string;
  /** A reservation for the owner; does not execute or authorize a product gate. */
  scope: "design_only";
};

const WORK_KINDS = {
  theory: true,
  documentation: true,
  illustration: true,
  playtest: true,
  implementation: true,
} satisfies Record<WorkKind, true>;
export const CARD_TYPES: Record<
  "corp" | "runner",
  readonly SetDesignCardType[]
> = {
  corp: ["agenda", "ice", "asset", "upgrade", "operation"],
  runner: ["program", "hardware", "resource", "event"],
};
function reject(code: string, message: string, status = 422): never {
  throw new StudioError(`SET_PROJECT_${code}`, message, status);
}
function check(
  value: unknown,
  code: string,
  message: string,
  status = 422,
): asserts value {
  if (!value) reject(code, message, status);
}
function object(
  value: unknown,
  keys?: readonly string[],
): Record<string, unknown> {
  check(
    value !== null &&
      typeof value === "object" &&
      Object.getPrototypeOf(value) === Object.prototype,
    "INVALID_SHAPE",
    "Gewöhnliches Datenobjekt erforderlich.",
  );
  for (const key of Reflect.ownKeys(value)) {
    const descriptor = Object.getOwnPropertyDescriptor(value, key)!;
    check(
      typeof key === "string" && descriptor.enumerable && "value" in descriptor,
      "INVALID_SHAPE",
      "Nur sichtbare Datenfelder sind erlaubt.",
    );
  }
  if (keys)
    check(
      Object.keys(value).length === keys.length &&
        keys.every((key) => Object.hasOwn(value, key)),
      "INVALID_SHAPE",
      "Unerwartete oder fehlende Felder.",
    );
  return value as Record<string, unknown>;
}
function text(value: unknown, max = 12000, field = "text"): string {
  check(
    typeof value === "string" && value.trim().length > 0 && value.length <= max,
    "INVALID_TEXT",
    `${field}: nicht leerer Text mit höchstens ${max} Zeichen erforderlich; erhalten: ${typeof value === "string" ? `${value.length} Zeichen` : typeof value}.`,
  );
  return value;
}
function id(value: unknown): string {
  const result = text(value, 160);
  check(
    /^[a-zA-Z0-9][a-zA-Z0-9_.:-]*$/.test(result),
    "INVALID_ID",
    "Stabile technische Kennung erforderlich.",
  );
  return result;
}
function digest(value: unknown): string {
  const result = text(value, 64);
  check(
    /^[a-f0-9]{64}$/.test(result),
    "INVALID_HASH",
    "Vollständiger SHA-256-Hash erforderlich.",
  );
  return result;
}
function number(value: unknown): number {
  check(
    typeof value === "number" && Number.isSafeInteger(value) && value >= 0,
    "INVALID_REVISION",
    "Nichtnegative ganzzahlige Revision erforderlich.",
  );
  return value;
}
function list(value: unknown): unknown[] {
  check(
    Array.isArray(value) &&
      Object.getPrototypeOf(value) === Array.prototype &&
      Reflect.ownKeys(value).length === value.length + 1,
    "INVALID_SHAPE",
    "Vollständige Datenliste erforderlich.",
  );
  for (let i = 0; i < value.length; i++) {
    const descriptor = Object.getOwnPropertyDescriptor(value, String(i));
    check(
      descriptor && descriptor.enumerable && "value" in descriptor,
      "INVALID_SHAPE",
      "Listenlücken und Getter sind nicht erlaubt.",
    );
  }
  return value;
}
function choice<T extends string>(value: unknown, allowed: readonly T[]): T {
  check(
    typeof value === "string" && allowed.includes(value as T),
    "INVALID_VALUE",
    "Unbekannter Vertragswert.",
  );
  return value as T;
}
function canonical(value: unknown): string {
  if (Array.isArray(value)) return `[${value.map(canonical).join(",")}]`;
  if (value !== null && typeof value === "object")
    return `{${Object.keys(value)
      .sort()
      .map(
        (key) =>
          `${JSON.stringify(key)}:${canonical((value as Record<string, unknown>)[key])}`,
      )
      .join(",")}}`;
  return JSON.stringify(value);
}
function hash(value: unknown): string {
  return createHash("sha256").update(canonical(value)).digest("hex");
}
function freeze<T>(value: T): T {
  if (value !== null && typeof value === "object") {
    for (const child of Object.values(value)) freeze(child);
    Object.freeze(value);
  }
  return value;
}
function actor(value: unknown): DesignActor {
  const data = object(value, ["taskId", "inputHash", "roleId", "sessionId"]);
  const sessionId = text(data.sessionId, 64);
  check(
    /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(sessionId),
    "INVALID_ACTOR",
    "Beobachtete Codex-Sitzung erforderlich.",
  );
  return {
    taskId: id(data.taskId),
    inputHash: digest(data.inputHash),
    roleId: id(data.roleId),
    sessionId,
  };
}
function independent(author: DesignActor, reviewer: DesignActor): void {
  check(
    author.taskId !== reviewer.taskId &&
      author.roleId !== reviewer.roleId &&
      author.sessionId !== reviewer.sessionId,
    "SELF_APPROVAL",
    "Autor und unabhängiger Abnehmer benötigen unterschiedliche Aufgaben, Rollen und Sitzungen.",
  );
}
function settings(value: unknown): SetProjectSettings {
  const data = object(value, [
    "title",
    "goal",
    "binding",
    "allowedKinds",
    "phase",
  ]);
  const title = object(data.title, ["de", "en"]);
  const binding = object(data.binding, [
    "setBriefHash",
    "defaultsHash",
    "sourceRevision",
  ]);
  const allowedKinds = list(data.allowedKinds).map((kind) =>
    choice(kind, Object.keys(WORK_KINDS) as WorkKind[]),
  );
  check(
    allowedKinds.length > 0 &&
      new Set(allowedKinds).size === allowedKinds.length,
    "INVALID_SCOPE",
    "Arbeitsumfang muss ausdrücklich und ohne doppelte Arbeitsarten vorliegen.",
  );
  return {
    title: { de: text(title.de, 160), en: text(title.en, 160) },
    goal: text(data.goal),
    binding: {
      setBriefHash: digest(binding.setBriefHash),
      defaultsHash: digest(binding.defaultsHash),
      sourceRevision: digest(binding.sourceRevision),
    },
    allowedKinds: allowedKinds.sort(),
    phase: choice(data.phase, [
      "structure",
      "cards",
      "consolidation",
      "theory_review",
    ]),
  };
}
function locale(value: unknown, field: string): LocaleText {
  const data = object(value, ["title", "subtitle", "rulesText"]);
  check(
    typeof data.rulesText === "string" &&
      data.rulesText.length <= DESIGN_TEXT_LIMITS.rulesText,
    "INVALID_TEXT",
    `${field}.rulesText: String mit höchstens ${DESIGN_TEXT_LIMITS.rulesText} Zeichen erforderlich; fachlich leere Regeln sind erlaubt. Erhalten: ${typeof data.rulesText === "string" ? `${data.rulesText.length} Zeichen` : typeof data.rulesText}.`,
  );
  return {
    title: text(data.title, DESIGN_TEXT_LIMITS.title, `${field}.title`),
    subtitle:
      data.subtitle === null
        ? null
        : text(data.subtitle, DESIGN_TEXT_LIMITS.subtitle, `${field}.subtitle`),
    rulesText: data.rulesText,
  };
}
export function validateDesignCharacteristics(
  value: unknown,
): DesignCharacteristics {
  const keys = [
    "installCost",
    "rezCost",
    "playCost",
    "trashCost",
    "memoryCost",
    "advancementRequirement",
    "agendaPoints",
  ] as const;
  const data = object(value, [...keys, "strength", "subtypes", "unique"]);
  const numeric = Object.fromEntries(
    keys.map((key) => [key, data[key] === null ? null : number(data[key])]),
  ) as Pick<DesignCharacteristics, (typeof keys)[number]>;
  let strength: DesignCharacteristics["strength"] = null;
  if (data.strength !== null) {
    check(
      typeof data.strength === "object" &&
        Object.getPrototypeOf(data.strength) === Object.prototype,
      "INVALID_CHARACTERISTICS",
      "characteristics.strength muss null, {kind:'fixed',value:Zahl} oder {kind:'variable_design',note:Text} sein; eine bloße Zahl ist nicht zulässig.",
    );
    const raw = object(data.strength);
    if (raw.kind === "fixed") {
      object(raw, ["kind", "value"]);
      strength = { kind: "fixed", value: number(raw.value) };
    } else {
      object(raw, ["kind", "note"]);
      check(
        raw.kind === "variable_design",
        "INVALID_VALUE",
        "Unbekanntes Entwurfsstärkemodell.",
      );
      strength = { kind: "variable_design", note: text(raw.note, 4000) };
    }
  }
  const subtypes = list(data.subtypes).map((subtype) => id(subtype));
  check(
    new Set(subtypes).size === subtypes.length &&
      typeof data.unique === "boolean",
    "INVALID_CHARACTERISTICS",
    "Eindeutige Subtypen und ausdrücklicher Uniquenesswert erforderlich.",
  );
  return { ...numeric, strength, subtypes, unique: data.unique };
}
export function validateSetArtifactContent(value: unknown): SetArtifactContent {
  const data = object(value);
  if (data.kind === "set_skeleton") {
    object(value, ["kind", "slots"]);
    const slots = list(data.slots).map((value): SetSlot => {
      const slot = object(value, [
        "id",
        "state",
        "side",
        "cardType",
        "rarity",
        "function",
        "complexityTarget",
        "deckIdeas",
      ]);
      const deckIdeas = list(slot.deckIdeas).map((idea) => text(idea, 4000));
      check(
        new Set(deckIdeas).size === deckIdeas.length,
        "DUPLICATE_VALUE",
        "Deckideen dürfen nicht doppelt vorkommen.",
      );
      const side = choice(slot.side, ["corp", "runner"]);
      const slotId = id(slot.id);
      check(
        `card:${slotId}`.length <= 160,
        "INVALID_ID",
        "Slot-ID muss auch als WorkPlan-Kartenkennung innerhalb von 160 Zeichen bleiben.",
      );
      return {
        id: slotId,
        state: choice(slot.state, ["active", "retired"]),
        side,
        cardType: choice(slot.cardType, CARD_TYPES[side]),
        rarity: choice(slot.rarity, ["common", "uncommon", "rare"]),
        function: text(slot.function, 4000),
        complexityTarget: text(slot.complexityTarget, 4000),
        deckIdeas,
      };
    });
    check(
      slots.length > 0 &&
        new Set(slots.map((slot) => slot.id)).size === slots.length,
      "INVALID_SLOTS",
      "Setgerüst benötigt eindeutige stabile Slots.",
    );
    return { kind: "set_skeleton", slots };
  }
  if (data.kind === "set_rules") {
    object(value, ["kind", "texts", "designNotes"]);
    const texts = object(data.texts, ["de", "en"]);
    const de = locale(texts.de, "texts.de");
    const en = locale(texts.en, "texts.en");
    check(
      de.rulesText.trim().length > 0 &&
        en.rulesText.trim().length > 0 &&
        (de.subtitle === null) === (en.subtitle === null),
      "INCOMPLETE_LOCALIZATION",
      "Gemeinsame Setregeln benötigen vollständige DE/EN-Texte und übereinstimmende Untertitelbelegung.",
    );
    return {
      kind: "set_rules",
      texts: { de, en },
      designNotes: text(
        data.designNotes,
        DESIGN_TEXT_LIMITS.designNotes,
        "designNotes",
      ),
    };
  }
  object(value, [
    "kind",
    "slotId",
    "side",
    "cardType",
    "characteristics",
    "texts",
    "designNotes",
  ]);
  check(
    data.kind === "card",
    "INVALID_ARTIFACT",
    "Nur Setgerüst, gemeinsame Setregeln und Kartenfassungen werden unterstützt.",
  );
  const texts = object(data.texts, ["de", "en"]);
  const de = locale(texts.de, "texts.de"),
    en = locale(texts.en, "texts.en");
  check(
    (de.subtitle === null) === (en.subtitle === null),
    "INCOMPLETE_LOCALIZATION",
    "Ein geführter Untertitel muss in beiden Sprachen vorliegen.",
  );
  check(
    (de.rulesText.trim().length === 0) === (en.rulesText.trim().length === 0),
    "INCOMPLETE_LOCALIZATION",
    "Leere Regeln sind nur gemeinsam in DE und EN zulässig.",
  );
  const side = choice(data.side, ["corp", "runner"]);
  return {
    kind: "card",
    slotId: id(data.slotId),
    side,
    cardType: choice(data.cardType, CARD_TYPES[side]),
    characteristics: validateDesignCharacteristics(data.characteristics),
    texts: { de, en },
    designNotes: text(
      data.designNotes,
      DESIGN_TEXT_LIMITS.designNotes,
      "designNotes",
    ),
  };
}
function artifactId(content: SetArtifactContent): string {
  return content.kind === "set_skeleton"
    ? "set-skeleton"
    : content.kind === "set_rules"
      ? "set-rules"
      : `card:${content.slotId}`;
}
function revisionBasis(revision: ArtifactRevision) {
  const { id: _id, hash: _hash, ...basis } = revision;
  return basis;
}

/** No controller, adapter or nested transaction. The caller must own a BEGIN
 * transaction on this same connection and roll it back on any exception.
 * Actor evidence and ownerReviewStateHash must come from stored tasks/reviews,
 * never directly from an untrusted worker or HTTP request.
 *
 * Check getCheckpoint first when atomically adopting a round, then apply its
 * design decisions, recordCheckpoint and create the Run with nextRoundId in
 * that ONE outer transaction. A persisted replay must not dispatch again. */
export class SetProjectRepository {
  readonly db: DatabaseSync;
  constructor(db: DatabaseSync) {
    this.db = db;
  }
  private transaction(): void {
    check(
      this.db.isTransaction,
      "OWNER_TRANSACTION_REQUIRED",
      "Setänderungen benötigen die äußere Owner-Transaktion.",
      409,
    );
  }
  initializeSchema(): void {
    this.transaction();
    this.db.exec(`
      CREATE TABLE IF NOT EXISTS set_project_schema(version INTEGER NOT NULL);
      CREATE TABLE IF NOT EXISTS set_projects(id TEXT PRIMARY KEY,value TEXT NOT NULL);
      CREATE TABLE IF NOT EXISTS set_project_versions(project_id TEXT NOT NULL,version INTEGER NOT NULL,value TEXT NOT NULL,PRIMARY KEY(project_id,version));
      CREATE TABLE IF NOT EXISTS set_artifact_revisions(id TEXT PRIMARY KEY,project_id TEXT NOT NULL,artifact_id TEXT NOT NULL,hash TEXT NOT NULL,value TEXT NOT NULL,UNIQUE(project_id,artifact_id,hash));
      CREATE TABLE IF NOT EXISTS set_design_decisions(id TEXT PRIMARY KEY,project_id TEXT NOT NULL,revision_id TEXT NOT NULL,value TEXT NOT NULL);
      CREATE TABLE IF NOT EXISTS set_project_checkpoints(project_id TEXT NOT NULL,checkpoint_id TEXT NOT NULL,set_revision INTEGER NOT NULL,plan_hash TEXT NOT NULL,value TEXT NOT NULL,context TEXT NOT NULL,PRIMARY KEY(project_id,checkpoint_id),UNIQUE(project_id,set_revision,plan_hash));
    `);
    const rows = this.db
      .prepare("SELECT version FROM set_project_schema")
      .all() as { version: number }[];
    if (!rows.length)
      this.db
        .prepare("INSERT INTO set_project_schema(version) VALUES(1)")
        .run();
    else
      check(
        rows.length === 1 && rows[0]!.version === 1,
        "SCHEMA_VERSION",
        "Unbekanntes Setprojektschema; keine automatische Migration.",
      );
  }
  private save(project: SetProject): SetProject {
    this.db
      .prepare(
        "INSERT INTO set_projects(id,value) VALUES(?,?) ON CONFLICT(id) DO UPDATE SET value=excluded.value",
      )
      .run(project.id, JSON.stringify(project));
    this.db
      .prepare(
        "INSERT INTO set_project_versions(project_id,version,value) VALUES(?,?,?)",
      )
      .run(project.id, project.version, JSON.stringify(project));
    return freeze(project);
  }
  createProject(projectId: string, value: unknown): SetProject {
    this.transaction();
    id(projectId);
    check(
      !this.db.prepare("SELECT id FROM set_projects WHERE id=?").get(projectId),
      "PROJECT_EXISTS",
      "Setauftrag existiert bereits.",
      409,
    );
    return this.save({
      ...settings(value),
      schemaVersion: 1,
      id: projectId,
      version: 1,
      setRevision: 0,
      artifactHeads: {},
      lastCheckpointId: null,
    });
  }
  getProject(projectId: string): SetProject {
    const row = this.db
      .prepare("SELECT value FROM set_projects WHERE id=?")
      .get(id(projectId)) as { value: string } | undefined;
    check(row, "NOT_FOUND", "Setauftrag fehlt.", 404);
    const value = JSON.parse(row.value) as SetProject;
    check(
      value.schemaVersion === 1,
      "SCHEMA_VERSION",
      "Unbekannte Setauftragsfassung.",
    );
    return freeze(value);
  }
  projectHistory(projectId: string): readonly SetProject[] {
    this.getProject(projectId);
    return freeze(
      (
        this.db
          .prepare(
            "SELECT value FROM set_project_versions WHERE project_id=? ORDER BY version",
          )
          .all(projectId) as { value: string }[]
      ).map((row) => JSON.parse(row.value) as SetProject),
    );
  }
  catalog(): readonly SetProjectCatalogEntry[] {
    return freeze(
      (
        this.db.prepare("SELECT id FROM set_projects ORDER BY rowid").all() as {
          id: string;
        }[]
      ).map(({ id }) => {
        const project = this.getProject(id);
        return {
          project,
          artifacts: Object.values(project.artifactHeads).map((revisionId) =>
            this.getArtifactRevision(revisionId),
          ),
        };
      }),
    );
  }
  reviseProject(
    projectId: string,
    expectedVersion: number,
    value: unknown,
  ): SetProject {
    this.transaction();
    const project = this.getProject(projectId);
    check(
      project.version === number(expectedVersion),
      "PROJECT_DRIFT",
      "Setauftrag wurde inzwischen geändert.",
      409,
    );
    return this.save({
      ...project,
      ...settings(value),
      version: project.version + 1,
      setRevision: project.setRevision + 1,
    });
  }
  getArtifactRevision(revisionId: string): ArtifactRevision {
    const row = this.db
      .prepare("SELECT value FROM set_artifact_revisions WHERE id=?")
      .get(id(revisionId)) as { value: string } | undefined;
    check(row, "ARTIFACT_NOT_FOUND", "Artefaktrevision fehlt.", 404);
    const revision = JSON.parse(row.value) as ArtifactRevision;
    check(
      hash(revisionBasis(revision)) === revision.hash,
      "ARTIFACT_CORRUPT",
      "Gespeicherte Artefaktrevision widerspricht ihrem Inhaltshash.",
    );
    return freeze(revision);
  }
  listArtifactRevisions(projectId: string): readonly ArtifactRevision[] {
    this.getProject(projectId);
    return freeze(
      (
        this.db
          .prepare(
            "SELECT id FROM set_artifact_revisions WHERE project_id=? ORDER BY rowid",
          )
          .all(projectId) as { id: string }[]
      ).map((row) => this.getArtifactRevision(row.id)),
    );
  }
  private skeleton(
    project: SetProject,
  ): Extract<SetArtifactContent, { kind: "set_skeleton" }> | null {
    const head = project.artifactHeads["set-skeleton"];
    if (!head) return null;
    const revision = this.getArtifactRevision(head);
    check(
      revision.projectId === project.id &&
        revision.content.kind === "set_skeleton",
      "ARTIFACT_CORRUPT",
      "Setgerüst-Head ist ungültig.",
    );
    return revision.content;
  }
  private validateContent(
    project: SetProject,
    content: SetArtifactContent,
    skeleton = this.skeleton(project),
  ): void {
    if (content.kind === "set_skeleton") {
      for (const old of skeleton?.slots ?? []) {
        const current = content.slots.find((slot) => slot.id === old.id);
        check(
          current &&
            current.side === old.side &&
            current.cardType === old.cardType,
          "SLOT_ID_DRIFT",
          "Bestehende Slot-IDs, Seiten und Kartentypen bleiben erhalten; Streichungen werden als retired geführt.",
          409,
        );
      }
    } else if (content.kind === "card") {
      const slot = skeleton?.slots.find((slot) => slot.id === content.slotId);
      check(
        slot &&
          slot.state === "active" &&
          slot.side === content.side &&
          slot.cardType === content.cardType,
        "SLOT_UNAVAILABLE",
        "Karte benötigt einen aktiven gleichseitigen und gleichartigen Slot im übernommenen Setgerüst.",
      );
    }
  }
  proposeArtifact(
    projectId: string,
    value: unknown,
    skeletonRevisionId?: string,
  ): ArtifactRevision {
    this.transaction();
    const data = object(value, [
      "expectedSetRevision",
      "predecessorRevisionId",
      "author",
      "content",
    ]);
    const project = this.getProject(projectId);
    check(
      number(data.expectedSetRevision) === project.setRevision,
      "SET_DRIFT",
      "Setstand für den Entwurf ist veraltet.",
      409,
    );
    const content = validateSetArtifactContent(data.content);
    const author = actor(data.author);
    let skeleton = this.skeleton(project);
    if (skeletonRevisionId !== undefined) {
      const proposed = this.getArtifactRevision(skeletonRevisionId);
      check(
        content.kind === "card" &&
          proposed.projectId === projectId &&
          proposed.content.kind === "set_skeleton" &&
          proposed.baseSetRevision === project.setRevision &&
          proposed.baseRevisionId ===
            (project.artifactHeads["set-skeleton"] ?? null) &&
          canonical(proposed.binding) === canonical(project.binding) &&
          canonical(proposed.author) === canonical(author),
        "SLOT_PROPOSAL_MISMATCH",
        "Neuer Kartenplatz benötigt das aktuelle Setgerüst desselben gebundenen Autorenauftrags.",
        409,
      );
      skeleton = proposed.content;
    }
    this.validateContent(project, content, skeleton);
    const key = artifactId(content);
    const predecessorRevisionId =
      data.predecessorRevisionId === null
        ? null
        : id(data.predecessorRevisionId);
    const baseRevisionId = project.artifactHeads[key] ?? null;
    if (predecessorRevisionId) {
      const parent = this.getArtifactRevision(predecessorRevisionId);
      check(
        parent.projectId === projectId && parent.artifactId === key,
        "PARENT_DRIFT",
        "Vorgänger gehört nicht zu diesem Artefakt.",
        409,
      );
    } else
      check(
        baseRevisionId === null,
        "PARENT_REQUIRED",
        "Bestehende Karte benötigt eine ausdrückliche Vorgängerrevision.",
      );
    const basis = {
      projectId,
      artifactId: key,
      predecessorRevisionId,
      baseRevisionId,
      baseSetRevision: project.setRevision,
      binding: project.binding,
      author,
      content,
    };
    const contentHash = hash(basis);
    const existing = this.db
      .prepare(
        "SELECT id FROM set_artifact_revisions WHERE project_id=? AND artifact_id=? AND hash=?",
      )
      .get(projectId, key, contentHash) as { id: string } | undefined;
    if (existing) return this.getArtifactRevision(existing.id);
    const revision: ArtifactRevision = {
      ...basis,
      id: randomUUID(),
      hash: contentHash,
    };
    this.db
      .prepare(
        "INSERT INTO set_artifact_revisions(id,project_id,artifact_id,hash,value) VALUES(?,?,?,?,?)",
      )
      .run(
        revision.id,
        projectId,
        key,
        revision.hash,
        JSON.stringify(revision),
      );
    return freeze(revision);
  }
  private assembleIndependentSlots(
    project: SetProject,
    revision: ArtifactRevision,
    cards: ArtifactRevision[],
  ): { revision: ArtifactRevision; cardIds: Set<string> } {
    const currentId = project.artifactHeads["set-skeleton"];
    check(
      revision.content.kind === "set_skeleton" &&
        revision.baseRevisionId &&
        currentId,
      "PARENT_DRIFT",
      "Parallele Kartenplätze benötigen ein gemeinsames ursprüngliches Setgerüst.",
      409,
    );
    const base = this.getArtifactRevision(revision.baseRevisionId);
    const current = this.getArtifactRevision(currentId);
    check(
      base.projectId === project.id &&
        current.projectId === project.id &&
        base.content.kind === "set_skeleton" &&
        current.content.kind === "set_skeleton" &&
        canonical(base.binding) === canonical(project.binding) &&
        canonical(current.binding) === canonical(project.binding),
      "PARENT_DRIFT",
      "Die gemeinsame Bindung des ursprünglichen oder aktuellen Setgerüsts hat sich verändert.",
      409,
    );
    const proposedSlots = revision.content.slots;
    const currentSlots = current.content.slots;
    check(
      base.content.slots.every(
        (slot) =>
          canonical(proposedSlots.find((value) => value.id === slot.id)) ===
            canonical(slot) &&
          canonical(currentSlots.find((value) => value.id === slot.id)) ===
            canonical(slot),
      ),
      "PARENT_DRIFT",
      "Bestehende gemeinsame Kartenplätze wurden verändert; eine neue Inhaltsprüfung ist erforderlich.",
      409,
    );
    const baseIds = new Set(base.content.slots.map((slot) => slot.id));
    const additions = proposedSlots.filter((slot) => !baseIds.has(slot.id));
    check(
      additions.length > 0 &&
        additions.length === cards.length &&
        additions.every(
          (slot) =>
            slot.state === "active" &&
            !currentSlots.some((value) => value.id === slot.id) &&
            cards.some(
              (card) =>
                card.content.kind === "card" &&
                card.content.slotId === slot.id &&
                card.baseRevisionId === null &&
                card.baseSetRevision === revision.baseSetRevision &&
                canonical(card.author) === canonical(revision.author),
            ),
        ),
      "PARENT_DRIFT",
      "Nur getrennte neue Karten mit ihren exakt gebundenen Slotergänzungen dürfen gemeinsam übernommen werden; ein Zielplatz ist bereits belegt oder verändert.",
      409,
    );
    const basis = {
      ...revisionBasis(revision),
      predecessorRevisionId: revision.id,
      baseRevisionId: current.id,
      baseSetRevision: project.setRevision,
      content: {
        kind: "set_skeleton" as const,
        slots: [...currentSlots, ...additions],
      },
      assembly: {
        kind: "independent_slot_additions" as const,
        reviewedRevisionId: revision.id,
        currentRevisionId: current.id,
      },
    };
    return {
      revision: { ...basis, id: randomUUID(), hash: hash(basis) },
      cardIds: new Set(cards.map((card) => card.id)),
    };
  }
  applyDesignDecisions(
    projectId: string,
    expectedSetRevision: number,
    values: unknown,
  ): { project: SetProject; decisions: readonly RecordedDesignDecision[] } {
    this.transaction();
    const project = this.getProject(projectId);
    check(
      number(expectedSetRevision) === project.setRevision,
      "SET_DRIFT",
      "Setstand für die gemeinsame Übernahme ist veraltet.",
      409,
    );
    const decisions = list(values).map((value): RecordedDesignDecision => {
      const data = object(value, [
        "kind",
        "revisionId",
        "revisionHash",
        "authorInputHash",
        "reviewer",
        "decision",
        "reason",
      ]);
      check(
        data.kind === "design_revision_commit",
        "CONTENT_DECISION_REQUIRED",
        "Prüfleistungsannahme ersetzt keine ausdrückliche Designinhaltsentscheidung.",
      );
      const reviewer = actor(data.reviewer),
        revisionId = id(data.revisionId);
      return {
        id: hash({ projectId, revisionId, reviewer }),
        projectId,
        kind: "design_revision_commit",
        scope: "design_only",
        revisionId,
        revisionHash: digest(data.revisionHash),
        authorInputHash: digest(data.authorInputHash),
        reviewer,
        decision: choice(data.decision, ["commit", "return", "block"]),
        reason: text(data.reason),
      };
    });
    check(
      decisions.length > 0,
      "EMPTY_DECISIONS",
      "Konkrete Inhaltsentscheidungen erforderlich.",
    );
    const revisions = decisions.map((decision) =>
      this.getArtifactRevision(decision.revisionId),
    );
    check(
      new Set(revisions.map((revision) => revision.artifactId)).size ===
        revisions.length,
      "DUPLICATE_ARTIFACT",
      "Ein Batch kann nicht mehrere Alternativen desselben Artefakts übernehmen.",
    );
    const proposedSkeleton = revisions.find(
      (revision, index) =>
        decisions[index]!.decision === "commit" &&
        revision.content.kind === "set_skeleton",
    );
    const assembly =
      proposedSkeleton &&
      (proposedSkeleton.baseSetRevision !== project.setRevision ||
        proposedSkeleton.baseRevisionId !==
          (project.artifactHeads["set-skeleton"] ?? null))
        ? this.assembleIndependentSlots(
            project,
            proposedSkeleton,
            revisions.filter(
              (revision, index) =>
                revision.content.kind === "card" &&
                decisions[index]!.decision === "commit",
            ),
          )
        : undefined;
    const adoptedRevisions = revisions.map((revision) =>
      revision === proposedSkeleton && assembly ? assembly.revision : revision,
    );
    const nextSkeleton = adoptedRevisions.find(
      (revision) => revision.content.kind === "set_skeleton",
    )?.content;
    for (let index = 0; index < decisions.length; index++) {
      const decision = decisions[index]!,
        revision = revisions[index]!;
      check(
        revision.projectId === projectId &&
          revision.hash === decision.revisionHash &&
          revision.author.inputHash === decision.authorInputHash,
        "REVIEW_BINDING_MISMATCH",
        "Inhaltsentscheidung ist nicht an diese Originalrevision und ihren Autoreninput gebunden.",
      );
      independent(revision.author, decision.reviewer);
      const previous = this.db
        .prepare(
          "SELECT value FROM set_design_decisions WHERE revision_id=? ORDER BY rowid DESC LIMIT 1",
        )
        .get(revision.id) as { value: string } | undefined;
      check(
        !previous ||
          (JSON.parse(previous.value) as RecordedDesignDecision).decision ===
            "block",
        "REVISION_ALREADY_DECIDED",
        "Diese Revision besitzt bereits eine abschließende Inhaltsentscheidung; Überarbeitung benötigt eine neue Revision.",
        409,
      );
      check(
        !this.db
          .prepare("SELECT id FROM set_design_decisions WHERE id=?")
          .get(decision.id),
        "DECISION_REPLAY",
        "Diese gebundene Reviewentscheidung wurde bereits gespeichert.",
        409,
      );
      if (decision.decision === "commit") {
        const adopted = adoptedRevisions[index]!;
        check(
          (adopted.baseSetRevision === project.setRevision ||
            assembly?.cardIds.has(revision.id)) &&
            canonical(revision.binding) === canonical(project.binding) &&
            adopted.baseRevisionId ===
              (project.artifactHeads[revision.artifactId] ?? null),
          "PARENT_DRIFT",
          "Setbindung oder übernommener Artefaktparent wurde seit Entwurf/Review verändert.",
          409,
        );
        this.validateContent(
          project,
          adopted.content,
          revision.content.kind === "card" &&
            nextSkeleton?.kind === "set_skeleton"
            ? nextSkeleton
            : this.skeleton(project),
        );
      }
    }
    if (assembly)
      this.db
        .prepare(
          "INSERT INTO set_artifact_revisions(id,project_id,artifact_id,hash,value) VALUES(?,?,?,?,?)",
        )
        .run(
          assembly.revision.id,
          projectId,
          assembly.revision.artifactId,
          assembly.revision.hash,
          JSON.stringify(assembly.revision),
        );
    const heads = { ...project.artifactHeads };
    for (let index = 0; index < decisions.length; index++) {
      const decision = decisions[index]!;
      this.db
        .prepare(
          "INSERT INTO set_design_decisions(id,project_id,revision_id,value) VALUES(?,?,?,?)",
        )
        .run(
          decision.id,
          projectId,
          decision.revisionId,
          JSON.stringify(decision),
        );
      if (decision.decision === "commit")
        heads[revisions[index]!.artifactId] = adoptedRevisions[index]!.id;
    }
    const changed = decisions.some(
      (decision) => decision.decision === "commit",
    );
    return freeze({
      project: this.save({
        ...project,
        artifactHeads: heads,
        version: project.version + 1,
        setRevision: project.setRevision + (changed ? 1 : 0),
      }),
      decisions,
    });
  }
  designDecisions(projectId: string): readonly RecordedDesignDecision[] {
    this.getProject(projectId);
    return freeze(
      (
        this.db
          .prepare(
            "SELECT value FROM set_design_decisions WHERE project_id=? ORDER BY rowid",
          )
          .all(projectId) as { value: string }[]
      ).map((row) => JSON.parse(row.value) as RecordedDesignDecision),
    );
  }
  planningState(
    projectId: string,
    ownerReviewStateHash: string,
  ): {
    binding: WorkPlanBinding;
    cardIds: readonly string[];
    artifactIds: readonly string[];
  } {
    const project = this.getProject(projectId);
    digest(ownerReviewStateHash);
    return freeze({
      binding: {
        setBriefHash: project.binding.setBriefHash,
        sourceRevision: project.binding.sourceRevision,
        reviewStateHash: hash({
          settings: {
            title: project.title,
            goal: project.goal,
            binding: project.binding,
            allowedKinds: project.allowedKinds,
            phase: project.phase,
          },
          setRevision: project.setRevision,
          heads: project.artifactHeads,
          decisions: this.designDecisions(projectId),
          ownerReviewStateHash,
        }),
      },
      cardIds: (this.skeleton(project)?.slots ?? [])
        .filter((slot) => slot.state === "active")
        .map((slot) => `card:${slot.id}`)
        .sort(),
      artifactIds: ["set-skeleton", "set-rules"],
    });
  }
  getCheckpoint(projectId: string, checkpointId: string): SetCheckpoint | null {
    const row = this.db
      .prepare(
        "SELECT value FROM set_project_checkpoints WHERE project_id=? AND checkpoint_id=?",
      )
      .get(id(projectId), id(checkpointId)) as { value: string } | undefined;
    return row ? freeze(JSON.parse(row.value) as SetCheckpoint) : null;
  }
  recordCheckpoint(
    projectId: string,
    value: unknown,
    availability: Pick<WorkPlanContext, "roles" | "capabilities">,
  ): { checkpoint: SetCheckpoint; replayed: boolean } {
    this.transaction();
    const data = object(value, [
      "checkpointId",
      "expectedSetRevision",
      "ownerReviewStateHash",
      "plan",
      "independentlyAcceptedPlan",
    ]);
    const checkpointId = id(data.checkpointId),
      expectedSetRevision = number(data.expectedSetRevision),
      ownerReviewStateHash = digest(data.ownerReviewStateHash);
    const proof = object(data.independentlyAcceptedPlan, [
      "kind",
      "planHash",
      "author",
      "reviewer",
      "reason",
    ]);
    check(
      proof.kind === "work_plan_commit",
      "PLAN_DECISION_REQUIRED",
      "Planreadiness ersetzt keine unabhängige Planinhaltsentscheidung.",
    );
    const independentlyAcceptedPlan: IndependentlyAcceptedPlan = {
      kind: "work_plan_commit",
      planHash: digest(proof.planHash),
      author: actor(proof.author),
      reviewer: actor(proof.reviewer),
      reason: text(proof.reason),
    };
    independent(
      independentlyAcceptedPlan.author,
      independentlyAcceptedPlan.reviewer,
    );
    const old = this.db
      .prepare(
        "SELECT value,context FROM set_project_checkpoints WHERE project_id=? AND checkpoint_id=?",
      )
      .get(projectId, checkpointId) as
      | { value: string; context: string }
      | undefined;
    if (old) {
      const checkpoint = JSON.parse(old.value) as SetCheckpoint;
      const assessment = assessWorkPlan(
        data.plan,
        JSON.parse(old.context) as WorkPlanContext,
      );
      check(
        checkpoint.setRevision === expectedSetRevision &&
          checkpoint.ownerReviewStateHash === ownerReviewStateHash &&
          checkpoint.planHash === assessment.planHash &&
          canonical(checkpoint.independentlyAcceptedPlan) ===
            canonical(independentlyAcceptedPlan),
        "CHECKPOINT_CONFLICT",
        "Checkpoint wurde bereits mit anderem Plan, Setstand oder anderer Abnahme gebunden.",
        409,
      );
      return freeze({ checkpoint, replayed: true });
    }
    const project = this.getProject(projectId);
    check(
      project.setRevision === expectedSetRevision,
      "SET_DRIFT",
      "Checkpoint gehört zu einem früheren Setstand.",
      409,
    );
    const current = this.planningState(projectId, ownerReviewStateHash);
    const context: WorkPlanContext = {
      ...availability,
      ...current,
      allowedKinds: project.allowedKinds,
    };
    const assessment = assessWorkPlan(data.plan, context);
    check(
      assessment.status === "proposal_ready",
      "PLAN_BLOCKED",
      "Folgeplan enthält nicht ausführbare oder nicht beauftragte Arbeit.",
    );
    check(
      independentlyAcceptedPlan.planHash === assessment.planHash,
      "PLAN_REVIEW_MISMATCH",
      "Unabhängige Planentscheidung gehört nicht zu diesem Planhash.",
    );
    check(
      !this.db
        .prepare(
          "SELECT checkpoint_id FROM set_project_checkpoints WHERE project_id=? AND set_revision=? AND plan_hash=?",
        )
        .get(projectId, expectedSetRevision, assessment.planHash),
      "DUPLICATE_FOLLOWUP",
      "Dieser Folgeplan ist für denselben Setstand bereits gebunden.",
      409,
    );
    const checkpoint: SetCheckpoint = {
      projectId,
      checkpointId,
      setRevision: expectedSetRevision,
      ownerReviewStateHash,
      planHash: assessment.planHash,
      plan: assessment.plan,
      independentlyAcceptedPlan,
      nextRoundId: randomUUID(),
      scope: "design_only",
    };
    this.db
      .prepare(
        "INSERT INTO set_project_checkpoints(project_id,checkpoint_id,set_revision,plan_hash,value,context) VALUES(?,?,?,?,?,?)",
      )
      .run(
        projectId,
        checkpointId,
        expectedSetRevision,
        assessment.planHash,
        JSON.stringify(checkpoint),
        JSON.stringify(context),
      );
    this.save({
      ...project,
      version: project.version + 1,
      lastCheckpointId: checkpointId,
    });
    return freeze({ checkpoint, replayed: false });
  }
}
