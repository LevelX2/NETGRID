import { createHash } from "node:crypto";
import { readFileSync, realpathSync } from "node:fs";
import { isAbsolute, relative, resolve } from "node:path";
import {
  createRuntimeCardPool,
  createRuntimeCardsById,
} from "../../packages/catalog/src/index.ts";
import {
  buildEngineDeck,
  createDeckSnapshot,
  validateDeckSnapshot,
  type DeckFormatProfile,
  type DeckSnapshot,
  type EditableDeck,
} from "../../packages/decks/src/index.ts";
import type { DeckDefinition } from "../../packages/shared/src/index.ts";
import ts from "typescript";
import { isDeepStrictEqual } from "node:util";
import { getPublicCardView } from "../../packages/cards/src/server/index.ts";
import { authoredCardSpecByDefinitionId } from "../../packages/cards/src/editor/index.ts";
import { cardSpecSourceRefByDefinitionId } from "../../packages/cards/src/engine/index.ts";

export class PlaytestError extends Error {
  constructor(
    readonly code: string,
    message: string,
  ) {
    super(`${code}: ${message}`);
    this.name = "PlaytestError";
  }
}
export function requireFact(
  condition: unknown,
  code: string,
  message: string,
): asserts condition {
  if (!condition) throw new PlaytestError(code, message);
}
export const sha256 = (value: string | Buffer): string =>
  createHash("sha256").update(value).digest("hex");
export type FileBinding = { path: string; sha256: string };
export type PlaytestCard = {
  artifactId: string;
  revisionId: string;
  artifactHash: string;
  definitionId: number;
  artifactSource: FileBinding;
  spec: FileBinding;
};
/** Versioned, private local execution assignment. No card publication authority. */
export type PlaytestAssignment = {
  schemaVersion: "netgrid.set-design-playtest-assignment.v2";
  jobId: string;
  question: string;
  sourceManifest: FileBinding;
  format: FileBinding & { profileId: string };
  cards: PlaytestCard[];
  seeds: string[];
  excludedDiscoverySeeds: string[];
  maxActions: number;
  ai: {
    mode: "current_candidate";
    difficulty: "hard" | "normal" | "easy";
    runnerProfileId: string;
    corpProfileId: string;
  };
  decks: DeckDefinition[];
  variants: Array<{
    key: string;
    label: string;
    kind: "control" | "candidate";
    runnerDeckId: string;
    corpDeckId: string;
  }>;
};

function record(
  value: unknown,
  keys: string[],
  at: string,
): Record<string, unknown> {
  requireFact(
    value !== null && typeof value === "object" && !Array.isArray(value),
    "ASSIGNMENT_SCHEMA",
    at,
  );
  const result = value as Record<string, unknown>;
  requireFact(
    Object.keys(result).sort().join("|") === [...keys].sort().join("|"),
    "ASSIGNMENT_SCHEMA",
    `${at}: exact keys ${keys.join(",")}`,
  );
  return result;
}
function text(value: unknown, at: string): string {
  requireFact(
    typeof value === "string" &&
      value.trim().length > 0 &&
      value.length <= 20000,
    "ASSIGNMENT_SCHEMA",
    at,
  );
  return value;
}
function positive(value: unknown, at: string): number {
  requireFact(
    Number.isSafeInteger(value) && (value as number) > 0,
    "ASSIGNMENT_SCHEMA",
    at,
  );
  return value as number;
}
function digest(value: unknown, at: string): string {
  requireFact(
    typeof value === "string" && /^[a-f0-9]{64}$/.test(value),
    "ASSIGNMENT_SCHEMA",
    at,
  );
  return value;
}
export function safeRelativePath(value: unknown): string {
  const path = text(value, "path");
  requireFact(
    !isAbsolute(path) &&
      !path.includes("\\") &&
      !path.split("/").some((part) => !part || part === "." || part === "..") &&
      !/[:\r\n\0]/.test(path),
    "UNSAFE_PATH",
    path,
  );
  return path;
}
function binding(value: unknown): FileBinding {
  const ref = record(value, ["path", "sha256"], "file binding");
  return {
    path: safeRelativePath(ref.path),
    sha256: digest(ref.sha256, "sha256"),
  };
}
function stringArray(value: unknown, at: string, allowEmpty = false): string[] {
  requireFact(
    Array.isArray(value) && (allowEmpty || value.length > 0),
    "ASSIGNMENT_SCHEMA",
    at,
  );
  const result = value.map((entry) => text(entry, at));
  requireFact(
    new Set(result).size === result.length,
    "ASSIGNMENT_SCHEMA",
    `${at}: duplicates`,
  );
  return result;
}
function deck(value: unknown, side: "runner" | "corp"): DeckDefinition {
  const data = record(
    value,
    ["id", "name", "side", "identity", "cards"],
    "deck",
  );
  requireFact(
    data.side === side && Array.isArray(data.cards) && data.cards.length > 0,
    "ASSIGNMENT_SCHEMA",
    "deck side/cards",
  );
  const cards = data.cards.map((value) => {
    const entry = record(value, ["id", "quantity"], "deck entry");
    return {
      id: positive(entry.id, "card id"),
      quantity: positive(entry.quantity, "quantity"),
    };
  });
  requireFact(
    new Set(cards.map((card) => card.id)).size === cards.length,
    "DECK_DUPLICATE",
    "one entry per definition",
  );
  return {
    id: text(data.id, "deck id"),
    name: text(data.name, "deck name"),
    side,
    identity: positive(data.identity, "identity"),
    cards,
  };
}

export function parsePlaytestAssignment(value: unknown): PlaytestAssignment {
  const data = record(
    value,
    [
      "schemaVersion",
      "jobId",
      "question",
      "sourceManifest",
      "format",
      "cards",
      "seeds",
      "excludedDiscoverySeeds",
      "maxActions",
      "ai",
      "decks",
      "variants",
    ],
    "assignment",
  );
  requireFact(
    data.schemaVersion === "netgrid.set-design-playtest-assignment.v2",
    "ASSIGNMENT_SCHEMA",
    "schemaVersion",
  );
  const jobId = text(data.jobId, "job id");
  requireFact(
    /^[a-z0-9][a-z0-9-]{2,120}$/.test(jobId),
    "ASSIGNMENT_SCHEMA",
    "safe job id",
  );
  const seeds = stringArray(data.seeds, "seeds"),
    excludedDiscoverySeeds = stringArray(
      data.excludedDiscoverySeeds,
      "excludedDiscoverySeeds",
      true,
    );
  requireFact(
    seeds.every((seed) => !excludedDiscoverySeeds.includes(seed)),
    "DISCOVERY_SEED_REUSED",
    "holdout seeds overlap declared discovery",
  );
  const format = record(data.format, ["path", "sha256", "profileId"], "format");
  requireFact(
    Array.isArray(data.cards) && data.cards.length > 0,
    "ASSIGNMENT_SCHEMA",
    "cards",
  );
  const cards = data.cards.map((value) => {
    const card = record(
      value,
      [
        "artifactId",
        "revisionId",
        "artifactHash",
        "definitionId",
        "artifactSource",
        "spec",
      ],
      "card",
    );
    return {
      artifactId: text(card.artifactId, "artifactId"),
      revisionId: text(card.revisionId, "revisionId"),
      artifactHash: digest(card.artifactHash, "artifactHash"),
      definitionId: positive(card.definitionId, "definitionId"),
      artifactSource: binding(card.artifactSource),
      spec: binding(card.spec),
    };
  });
  requireFact(
    new Set(cards.map((card) => card.definitionId)).size === cards.length,
    "ASSIGNMENT_SCHEMA",
    "duplicate experimental card",
  );
  const ai = record(
    data.ai,
    ["mode", "difficulty", "runnerProfileId", "corpProfileId"],
    "ai",
  );
  requireFact(
    ai.mode === "current_candidate" &&
      ["hard", "normal", "easy"].includes(String(ai.difficulty)),
    "ASSIGNMENT_SCHEMA",
    "AI mode/difficulty",
  );
  requireFact(
    Array.isArray(data.decks) && data.decks.length >= 2,
    "ASSIGNMENT_SCHEMA",
    "explicit linked Runner and Corp decks required",
  );
  const decks = data.decks.map((value) => {
    requireFact(
      value !== null && typeof value === "object" && !Array.isArray(value),
      "ASSIGNMENT_SCHEMA",
      "deck object",
    );
    const side = (value as Record<string, unknown>).side;
    requireFact(
      side === "runner" || side === "corp",
      "ASSIGNMENT_SCHEMA",
      "deck side",
    );
    const result = deck(value, side as "runner" | "corp");
    requireFact(
      /^[a-zA-Z0-9][a-zA-Z0-9_.:-]{0,160}$/.test(result.id),
      "ASSIGNMENT_SCHEMA",
      "safe deck id",
    );
    return result;
  });
  requireFact(
    new Set(decks.map((entry) => entry.id)).size === decks.length,
    "ASSIGNMENT_SCHEMA",
    "duplicate deck id",
  );
  const deckById = new Map(decks.map((entry) => [entry.id, entry]));
  requireFact(
    Array.isArray(data.variants) && data.variants.length >= 2,
    "ASSIGNMENT_SCHEMA",
    "control and candidate required",
  );
  const variants = data.variants.map((value) => {
    const variant = record(
      value,
      ["key", "label", "kind", "runnerDeckId", "corpDeckId"],
      "variant",
    );
    const key = text(variant.key, "variant key");
    requireFact(
      /^[a-z0-9-]+$/.test(key) &&
        ["control", "candidate"].includes(String(variant.kind)),
      "ASSIGNMENT_SCHEMA",
      "variant key/kind",
    );
    const runnerDeckId = text(variant.runnerDeckId, "runnerDeckId");
    const corpDeckId = text(variant.corpDeckId, "corpDeckId");
    requireFact(
      deckById.get(runnerDeckId)?.side === "runner" &&
        deckById.get(corpDeckId)?.side === "corp",
      "VARIANT_DECK_BINDING",
      key,
    );
    return {
      key,
      label: text(variant.label, "variant label"),
      kind: variant.kind as "control" | "candidate",
      runnerDeckId,
      corpDeckId,
    };
  });
  requireFact(
    new Set(variants.map((variant) => variant.key)).size === variants.length &&
      variants.some((variant) => variant.kind === "control") &&
      variants.some((variant) => variant.kind === "candidate"),
    "ASSIGNMENT_SCHEMA",
    "unique variants/control/candidate",
  );
  const referencedDecks = new Set(
    variants.flatMap((variant) => [variant.runnerDeckId, variant.corpDeckId]),
  );
  requireFact(
    decks.every((entry) => referencedDecks.has(entry.id)),
    "VARIANT_DECK_BINDING",
    "unreferenced deck declaration",
  );
  return {
    schemaVersion: data.schemaVersion,
    jobId,
    question: text(data.question, "question"),
    sourceManifest: binding(data.sourceManifest),
    format: {
      ...binding({ path: format.path, sha256: format.sha256 }),
      profileId: text(format.profileId, "profileId"),
    },
    cards,
    seeds,
    excludedDiscoverySeeds,
    maxActions: positive(data.maxActions, "maxActions"),
    ai: {
      mode: "current_candidate",
      difficulty: ai.difficulty as PlaytestAssignment["ai"]["difficulty"],
      runnerProfileId: text(ai.runnerProfileId, "runnerProfileId"),
      corpProfileId: text(ai.corpProfileId, "corpProfileId"),
    },
    decks,
    variants,
  };
}

export function boundPath(repository: string, path: string): string {
  safeRelativePath(path);
  const root = realpathSync(repository),
    full = realpathSync(resolve(root, path));
  const rel = relative(root, full);
  requireFact(
    rel !== "" && !rel.startsWith("..") && !isAbsolute(rel),
    "UNSAFE_PATH",
    path,
  );
  return full;
}
export function readBoundFile(repository: string, ref: FileBinding): Buffer {
  const bytes = readFileSync(boundPath(repository, ref.path));
  requireFact(sha256(bytes) === ref.sha256, "SOURCE_DRIFT", ref.path);
  return bytes;
}

function specDefinitionId(source: string): number | null {
  const file = ts.createSourceFile(
    "bound.card-spec.ts",
    source,
    ts.ScriptTarget.Latest,
    true,
  );
  const unwrap = (value: ts.Expression): ts.Expression =>
    ts.isSatisfiesExpression(value) ||
    ts.isAsExpression(value) ||
    ts.isParenthesizedExpression(value)
      ? unwrap(value.expression)
      : value;
  const property = (
    value: ts.Expression | undefined,
    name: string,
  ): ts.Expression | undefined => {
    if (!value || !ts.isObjectLiteralExpression(unwrap(value)))
      return undefined;
    const object = unwrap(value) as ts.ObjectLiteralExpression;
    const fields = object.properties.filter(
      (entry) =>
        ts.isPropertyAssignment(entry) &&
        (ts.isIdentifier(entry.name) || ts.isStringLiteral(entry.name)) &&
        entry.name.text === name,
    );
    return fields.length === 1 && ts.isPropertyAssignment(fields[0]!)
      ? fields[0]!.initializer
      : undefined;
  };
  const declarations = file.statements
    .flatMap((statement) =>
      ts.isVariableStatement(statement)
        ? [...statement.declarationList.declarations]
        : [],
    )
    .filter(
      (declaration) =>
        ts.isIdentifier(declaration.name) &&
        declaration.name.text === "cardSpec",
    );
  if (declarations.length !== 1) return null;
  const value = property(
    property(declarations[0]!.initializer, "identity"),
    "cardDefinitionId",
  );
  if (
    !value ||
    !ts.isCallExpression(value) ||
    !ts.isIdentifier(value.expression) ||
    value.expression.text !== "cardDefinitionId" ||
    value.arguments.length !== 1 ||
    !ts.isNumericLiteral(value.arguments[0]!)
  )
    return null;
  return Number(value.arguments[0]!.text);
}

function validateArtifactSpecBinding(
  card: PlaytestCard,
  revision: Record<string, unknown>,
): void {
  const content = revision.content as Record<string, unknown> | undefined;
  const publicCard = getPublicCardView(card.definitionId);
  const spec = authoredCardSpecByDefinitionId(card.definitionId);
  const source = cardSpecSourceRefByDefinitionId(card.definitionId);
  requireFact(
    publicCard && spec && source?.sourcePath === card.spec.path,
    "SPEC_RUNTIME_BINDING",
    card.spec.path,
  );
  requireFact(
    content?.kind === "card" &&
      typeof content.slotId === "string" &&
      card.artifactId === `card:${content.slotId}` &&
      content.side === publicCard.side &&
      content.cardType === publicCard.cardType,
    "ARTIFACT_SPEC_IDENTITY",
    card.artifactId,
  );
  const localized = publicCard.localizations;
  requireFact(
    localized?.de && localized.en,
    "ARTIFACT_SPEC_LOCALIZATION_MISSING",
    card.artifactId,
  );
  // Optional subtitle absence in the canonical text means explicitly no
  // subtitle; the design format represents exactly that value with null.
  const printedTexts = Object.fromEntries(
    (["de", "en"] as const).map((locale) => [
      locale,
      {
        title: localized[locale].title,
        subtitle:
          localized[locale].subtitle === undefined
            ? null
            : localized[locale].subtitle,
        rulesText: localized[locale].rulesText,
      },
    ]),
  );
  requireFact(
    isDeepStrictEqual(content.texts, printedTexts),
    "ARTIFACT_SPEC_TEXT",
    card.artifactId,
  );
  const playCost = publicCard.playCost;
  let printedPlayCost: number | null;
  if (playCost === null) printedPlayCost = null;
  else if (playCost.kind === "fixed") printedPlayCost = playCost.credits;
  else
    throw new PlaytestError(
      "ARTIFACT_SPEC_HEADER_UNREPRESENTABLE",
      `${card.artifactId}: variable play cost needs an explicit design contract`,
    );
  requireFact(
    publicCard.strength.kind === "fixed" ||
      publicCard.strength.kind === "not_applicable",
    "ARTIFACT_SPEC_HEADER_UNREPRESENTABLE",
    `${card.artifactId}: variable design prose cannot certify structured strength`,
  );
  const printedHeader = {
    installCost: publicCard.numeric.installCost,
    rezCost: publicCard.numeric.rezCost,
    playCost: printedPlayCost,
    trashCost: publicCard.numeric.trashCost,
    memoryCost: publicCard.numeric.memoryCost,
    advancementRequirement: publicCard.numeric.advancementRequirement,
    agendaPoints: publicCard.numeric.agendaPoints,
    strength:
      publicCard.strength.kind === "not_applicable"
        ? null
        : { kind: "fixed", value: publicCard.strength.value },
    subtypes: [...publicCard.subtypes],
    // Unique is a closed optional mechanical declaration; absence means no
    // unique restriction, rather than an inferred rule from printed prose.
    unique: spec.engine.unique?.kind === "unique_by_title",
  };
  requireFact(
    isDeepStrictEqual(content.characteristics, printedHeader),
    "ARTIFACT_SPEC_HEADER",
    card.artifactId,
  );
  requireFact(
    spec.rules.references.some(
      (reference) =>
        reference.source === "project_ruling" &&
        reference.reference ===
          `studio:${card.artifactId}:${card.artifactHash}`,
    ),
    "ARTIFACT_SPEC_PROVENANCE",
    `${card.artifactId}/${card.artifactHash}`,
  );
}

/** Uses the existing normal profile unchanged; adds only the named test cards. */
export function validateAssignmentDecks(
  repository: string,
  assignment: PlaytestAssignment,
): {
  snapshots: Record<string, DeckSnapshot>;
  decks: Record<string, DeckDefinition>;
  profile: DeckFormatProfile;
} {
  const document = JSON.parse(
    readBoundFile(repository, assignment.format).toString("utf8"),
  );
  const profile: DeckFormatProfile | undefined = document.profiles?.find(
    (entry: DeckFormatProfile) =>
      entry.profileId === assignment.format.profileId,
  );
  requireFact(profile, "FORMAT_MISSING", assignment.format.profileId);
  const base = createRuntimeCardPool({ excludedSetIds: ["testset"] }).cardsById;
  const all = createRuntimeCardsById();
  const cardsById = { ...base };
  for (const card of assignment.cards) {
    readBoundFile(repository, card.spec);
    const artifact = JSON.parse(
      readBoundFile(repository, card.artifactSource).toString("utf8"),
    );
    const matches: Record<string, unknown>[] = [];
    const visit = (value: unknown): void => {
      if (!value || typeof value !== "object") return;
      if (!Array.isArray(value)) {
        const record = value as Record<string, unknown>;
        if (
          record.id === card.revisionId &&
          record.artifactId === card.artifactId &&
          record.hash === card.artifactHash
        )
          matches.push(record);
      }
      for (const child of Object.values(value)) visit(child);
    };
    visit(artifact);
    requireFact(
      matches.length === 1,
      "ARTIFACT_BINDING",
      `${card.artifactId}/${card.revisionId}: expected one exact source revision`,
    );
    requireFact(
      all[card.definitionId]?.statuses.playable === true,
      "CARD_NOT_PLAYABLE",
      String(card.definitionId),
    );
    // Bind the implemented ID to the actual card-spec source, never a sibling spec.
    const spec = readBoundFile(repository, card.spec).toString("utf8");
    requireFact(
      specDefinitionId(spec) === card.definitionId,
      "SPEC_BINDING",
      card.spec.path,
    );
    validateArtifactSpecBinding(card, matches[0]!);
    cardsById[card.definitionId] = all[card.definitionId]!;
  }
  const snapshots: Record<string, DeckSnapshot> = Object.create(null),
    decks: Record<string, DeckDefinition> = Object.create(null);
  const controlDeckIds = new Set(
    assignment.variants
      .filter((variant) => variant.kind === "control")
      .flatMap((variant) => [variant.runnerDeckId, variant.corpDeckId]),
  );
  for (const definition of assignment.decks) {
    const key = definition.id;
    requireFact(
      definition.cards.every((entry) => cardsById[entry.id]) &&
        cardsById[definition.identity],
      "EXPERIMENT_SCOPE",
      `${key}: unknown card in assignment pool`,
    );
    const editable: EditableDeck = {
      deckId: definition.id,
      deckVersion: "assignment-v2",
      name: definition.name,
      side: definition.side,
      identityCardId: definition.identity,
      cards: definition.cards.map((entry) => ({
        cardId: entry.id,
        quantity: entry.quantity,
      })),
      cardPoolSnapshotId: profile.cardPoolSnapshotId,
      formatProfileId: profile.profileId,
      createdAt: "1970-01-01T00:00:00.000Z",
      updatedAt: "1970-01-01T00:00:00.000Z",
    };
    const snapshot = createDeckSnapshot(
      editable,
      { cardsById, profile },
      { snapshotId: `${assignment.jobId}:${key}` },
    );
    const validation = validateDeckSnapshot(snapshot, { cardsById, profile });
    requireFact(
      validation.ok,
      "DECK_INVALID",
      `${key}: ${validation.errors.join("; ")}`,
    );
    if (controlDeckIds.has(key))
      requireFact(
        definition.cards.every((entry) => base[entry.id]) &&
          base[definition.identity],
        "CONTROL_NOT_BASELINE",
        key,
      );
    snapshots[key] = snapshot;
    decks[key] = buildEngineDeck(snapshot);
  }
  const candidateVariants = assignment.variants.filter(
    (variant) => variant.kind === "candidate",
  );
  const includesCard = (
    variant: PlaytestAssignment["variants"][number],
    cardId: number,
  ): boolean =>
    [variant.runnerDeckId, variant.corpDeckId].some((id) =>
      decks[id]!.cards.some(
        (entry) => entry.id === cardId && entry.quantity > 0,
      ),
    );
  for (const card of assignment.cards)
    requireFact(
      candidateVariants.some((variant) =>
        includesCard(variant, card.definitionId),
      ),
      "EXPERIMENT_CARD_ABSENT",
      String(card.definitionId),
    );
  for (const variant of candidateVariants)
    requireFact(
      assignment.cards.some((card) => includesCard(variant, card.definitionId)),
      "CANDIDATE_HAS_NO_TEST_CARD",
      variant.key,
    );
  return { snapshots, decks, profile };
}
