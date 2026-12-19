import { createHash } from "node:crypto";
import { readFileSync, realpathSync } from "node:fs";
import path from "node:path";
import ts from "typescript";
import type { SourceBundle } from "./sources.ts";
import type { LocaleText } from "./contracts.ts";
import type { DesignCharacteristics } from "./set-project.ts";
import { StudioError } from "./validation.ts";

// Technical CardType names from packages/shared/src/index.ts. No editorial
// node/prep aliases and no import/evaluation of the CardSpec runtime registry.
const cardTypes = [
  "identity",
  "event",
  "program",
  "hardware",
  "resource",
  "agenda",
  "operation",
  "asset",
  "upgrade",
  "ice",
] as const;
export type ReferenceCardType = (typeof cardTypes)[number];
export type ReferenceSide = "corp" | "runner";
export type CardSourceReference = {
  readonly path: string;
  readonly hash: string;
};
export type PrintedSourceText =
  | { readonly kind: "literal"; readonly value: string }
  | { readonly kind: "source_expression"; readonly source: string };
export type SourceExcerpt = {
  readonly kind: "source_excerpt";
  readonly section: string;
  readonly source: string;
  readonly literal: boolean;
  readonly line: number;
};
export type PrintedCardReference = {
  readonly refId: string;
  readonly title: string;
  readonly side: ReferenceSide;
  readonly cardType: ReferenceCardType;
  readonly source: CardSourceReference;
  readonly english: {
    readonly rulesText: PrintedSourceText;
    readonly subtitle: PrintedSourceText | null;
    readonly flavorText: PrintedSourceText | null;
    readonly reminderText: PrintedSourceText | null;
  };
  readonly characteristics: SourceExcerpt;
  readonly unique: SourceExcerpt | null;
  readonly ruleReferences: SourceExcerpt;
  readonly printings: SourceExcerpt;
  readonly unresolvedFields: readonly string[];
};
export type CardReferenceIndexEntry = Pick<
  PrintedCardReference,
  "refId" | "title" | "side" | "cardType" | "source"
>;
export type CompactCardReferenceIndex = {
  readonly columns: readonly ["refId", "title", "side", "cardType"];
  readonly rows: readonly (readonly [
    refId: string,
    title: string,
    side: ReferenceSide,
    cardType: ReferenceCardType,
  ])[];
};
export type CardReferenceCorpus = {
  readonly schemaVersion: "printed-card-references-v1";
  readonly repository: string;
  readonly hash: string;
  readonly scope: {
    readonly root: "packages/cards/src/specs/";
    readonly excludedSegments: readonly string[];
    readonly excludedSources: readonly string[];
  };
  readonly index: readonly CardReferenceIndexEntry[];
  readonly cards: readonly PrintedCardReference[];
};
export type CardReferenceRequest = {
  readonly targetScope?: "focused" | "basic_design";
  readonly targetSlots: readonly {
    readonly id: string;
    readonly side: ReferenceSide;
    readonly cardType: ReferenceCardType;
  }[];
  readonly textSources: readonly {
    readonly label: string;
    readonly text: string;
  }[];
  readonly namedTitles?: readonly string[];
};
export type SelectedCardReferences = {
  readonly schemaVersion: "printed-card-reference-selection-v1";
  readonly material: "printed_cardspec_source_only";
  readonly limitation: string;
  readonly corpusHash: string;
  readonly criteria: {
    readonly targetScope: "focused" | "basic_design";
    readonly targetSlots: CardReferenceRequest["targetSlots"];
    readonly explicitTitles: readonly string[];
    readonly textSources: readonly string[];
    readonly literalTitleMatches: readonly {
      readonly title: string;
      readonly labels: readonly string[];
    }[];
    readonly matching: "case_insensitive_whole_title_longest_match";
  };
  readonly coverage: {
    readonly types: readonly {
      readonly side: ReferenceSide;
      readonly cardType: ReferenceCardType;
      readonly total: number;
      readonly selected: number;
      readonly complete: true;
    }[];
    readonly sources: readonly CardSourceReference[];
    readonly unresolvedSources: readonly {
      readonly source: CardSourceReference;
      readonly fields: readonly string[];
    }[];
    readonly totalIndexed: number;
    readonly totalSelected: number;
    readonly indexBytes: number;
    readonly factsBytes: number;
  };
  readonly index: CompactCardReferenceIndex;
  readonly cards: readonly PrintedCardReference[];
};
export type ReferenceCardInputMetadata = Omit<
  SelectedCardReferences,
  "schemaVersion" | "index" | "cards" | "criteria" | "coverage"
> & {
  readonly schemaVersion: "printed-card-reference-input-v2";
  readonly criteria: Omit<
    SelectedCardReferences["criteria"],
    "literalTitleMatches"
  > & {
    readonly literalTitleMatches: readonly {
      readonly title: string;
      readonly sourceIndices: readonly number[];
    }[];
  };
  readonly coverage: Omit<SelectedCardReferences["coverage"], "sources"> & {
    readonly sources: {
      readonly field: "referenceCardFacts";
      readonly member: "source";
    };
  };
};

/** Compact only repeated provenance. Full facts and native selection audits
 * are unchanged; every source label and source record remains recoverable. */
export function referenceMetadataForInput(
  selection: SelectedCardReferences,
): ReferenceCardInputMetadata {
  const { index: _index, cards, ...metadata } = selection;
  const labels = metadata.criteria.textSources;
  check(
    new Set(labels).size === labels.length,
    "INPUT_METADATA_BINDING",
    "Quellenlabels sind nicht eindeutig.",
    409,
  );
  check(
    JSON.stringify(metadata.coverage.sources) ===
      JSON.stringify(cards.map((card) => card.source)),
    "INPUT_METADATA_BINDING",
    "Auswahlquellen stimmen nicht mit den vollständigen Kartenfakten überein.",
    409,
  );
  const indices = new Map(labels.map((label, index) => [label, index]));
  const projected: ReferenceCardInputMetadata = structuredClone({
    ...metadata,
    schemaVersion: "printed-card-reference-input-v2",
    criteria: {
      ...metadata.criteria,
      literalTitleMatches: metadata.criteria.literalTitleMatches.map(
        (match) => ({
          title: match.title,
          sourceIndices: match.labels.map((label) => {
            const index = indices.get(label);
            check(
              index !== undefined,
              "INPUT_METADATA_BINDING",
              "Titelabgleich verweist auf ein nicht geliefertes Quellenlabel.",
              409,
            );
            return index;
          }),
        }),
      ),
    },
    coverage: {
      ...metadata.coverage,
      sources: { field: "referenceCardFacts", member: "source" },
    },
  });
  check(
    JSON.stringify(resolveReferenceMetadata(projected, cards)) ===
      JSON.stringify(metadata),
    "INPUT_METADATA_BINDING",
    "Metadatenreferenzen erhalten die vollständige Originalauswahl nicht.",
    409,
  );
  return freeze(projected);
}

export function resolveReferenceMetadata(
  metadata: ReferenceCardInputMetadata,
  facts: readonly PrintedCardReference[],
): Omit<SelectedCardReferences, "index" | "cards"> {
  check(
    metadata?.schemaVersion === "printed-card-reference-input-v2" &&
      metadata.coverage?.sources?.field === "referenceCardFacts" &&
      metadata.coverage.sources.member === "source",
    "INPUT_METADATA_BINDING",
    "Ungültiger Verweis auf die vollständigen gedruckten Kartenquellen.",
    409,
  );
  check(
    Array.isArray(facts) &&
      facts.length === metadata.coverage.totalSelected &&
      facts.every(
        (fact) =>
          fact &&
          typeof fact.source?.path === "string" &&
          /^[a-f0-9]{64}$/.test(fact.source.hash),
      ),
    "INPUT_METADATA_BINDING",
    "Vollständige gebundene Kartenfakten fehlen.",
    409,
  );
  const labels = metadata.criteria?.textSources;
  check(
    Array.isArray(labels) &&
      labels.every((label) => typeof label === "string") &&
      new Set(labels).size === labels.length &&
      Array.isArray(metadata.criteria.literalTitleMatches),
    "INPUT_METADATA_BINDING",
    "Eindeutige vollständige Quellenlabels fehlen.",
    409,
  );
  return structuredClone({
    ...metadata,
    schemaVersion: "printed-card-reference-selection-v1" as const,
    criteria: {
      ...metadata.criteria,
      literalTitleMatches: metadata.criteria.literalTitleMatches.map(
        (match) => {
          check(
            typeof match.title === "string" &&
              Array.isArray(match.sourceIndices) &&
              new Set(match.sourceIndices).size === match.sourceIndices.length,
            "INPUT_METADATA_BINDING",
            "Titelabgleich besitzt ungültige Quellenindizes.",
            409,
          );
          return {
            title: match.title,
            labels: match.sourceIndices.map((index: number) => {
              check(
                Number.isSafeInteger(index) &&
                  index >= 0 &&
                  index < labels.length,
                "INPUT_METADATA_BINDING",
                "Titelabgleich verweist auf ein nicht geliefertes Quellenlabel.",
                409,
              );
              return labels[index]!;
            }),
          };
        },
      ),
    },
    coverage: {
      ...metadata.coverage,
      sources: facts.map((fact) => fact.source),
    },
  });
}

const rootPrefix = "packages/cards/src/specs/";
const excludedSegments = ["system", "testset"] as const;
const sha = (value: string) => createHash("sha256").update(value).digest("hex");
function check(
  condition: unknown,
  code: string,
  message: string,
  status = 422,
): asserts condition {
  if (!condition)
    throw new StudioError(`REFERENCE_CARDS_${code}`, message, status);
}
function freeze<T>(value: T): T {
  if (value !== null && typeof value === "object") {
    for (const child of Object.values(value)) freeze(child);
    Object.freeze(value);
  }
  return value;
}
function sourcePath(value: string): string {
  check(typeof value === "string", "PATH_INVALID", "CardSpec-Quellpfad fehlt.");
  const relative = value.replace(/\\/g, "/");
  check(
    !path.isAbsolute(value) &&
      relative.startsWith(rootPrefix) &&
      relative.endsWith(".card-spec.ts") &&
      !relative.includes("\0") &&
      relative
        .split("/")
        .every((part) => part && part !== "." && part !== ".."),
    "PATH_INVALID",
    "CardSpec-Quelle muss eindeutig innerhalb packages/cards/src/specs liegen.",
  );
  return relative;
}
function excluded(relative: string): boolean {
  return relative
    .slice(rootPrefix.length)
    .split("/")
    .slice(0, -1)
    .some((part) =>
      excludedSegments.includes(part as (typeof excludedSegments)[number]),
    );
}
function expression(node: ts.Expression): ts.Expression {
  while (
    ts.isParenthesizedExpression(node) ||
    ts.isAsExpression(node) ||
    ts.isSatisfiesExpression(node) ||
    ts.isTypeAssertionExpression(node)
  )
    node = node.expression;
  return node;
}
function properties(
  node: ts.Expression,
  section: string,
  file: string,
): Map<string, ts.Expression> {
  const object = expression(node);
  check(
    ts.isObjectLiteralExpression(object),
    "OBJECT_REQUIRED",
    `${file}: ${section} benötigt einen direkten belegbaren Objektliteral.`,
  );
  const result = new Map<string, ts.Expression>();
  for (const member of object.properties) {
    check(
      ts.isPropertyAssignment(member) &&
        (ts.isIdentifier(member.name) || ts.isStringLiteral(member.name)),
      "AMBIGUOUS_OBJECT",
      `${file}: ${section} enthält Spread, berechnete oder nicht eindeutige Felder.`,
    );
    const name = member.name.text;
    check(
      !result.has(name),
      "AMBIGUOUS_OBJECT",
      `${file}: ${section}.${name} ist doppelt definiert.`,
    );
    result.set(name, member.initializer);
  }
  return result;
}
function required(
  fields: Map<string, ts.Expression>,
  key: string,
  file: string,
  section: string,
): ts.Expression {
  const value = fields.get(key);
  check(
    value,
    "FIELD_MISSING",
    `${file}: Pflichtfeld ${section}.${key} fehlt.`,
  );
  return value;
}
function literalText(
  node: ts.Expression,
  file: string,
  section: string,
  empty = false,
): string {
  const value = expression(node);
  check(
    ts.isStringLiteralLike(value) && (empty || value.text.trim().length > 0),
    "LITERAL_REQUIRED",
    `${file}: ${section} benötigt einen eindeutigen Stringliteral für die Index-/Titelbindung.`,
  );
  return value.text;
}
function printedText(
  node: ts.Expression,
  syntax: ts.SourceFile,
  section: string,
): PrintedSourceText {
  const value = expression(node);
  if (ts.isStringLiteralLike(value))
    return { kind: "literal", value: value.text };
  check(
    !ts.isNumericLiteral(value) &&
      value.kind !== ts.SyntaxKind.NullKeyword &&
      value.kind !== ts.SyntaxKind.TrueKeyword &&
      value.kind !== ts.SyntaxKind.FalseKeyword,
    "TEXT_INVALID",
    `${syntax.fileName}: ${section} ist kein Textfeld.`,
  );
  return { kind: "source_expression", source: node.getText(syntax) };
}
function literalTree(node: ts.Expression): boolean {
  const value = expression(node);
  if (
    ts.isStringLiteralLike(value) ||
    ts.isNumericLiteral(value) ||
    [
      ts.SyntaxKind.NullKeyword,
      ts.SyntaxKind.TrueKeyword,
      ts.SyntaxKind.FalseKeyword,
    ].includes(value.kind)
  )
    return true;
  if (ts.isPrefixUnaryExpression(value))
    return (
      [ts.SyntaxKind.PlusToken, ts.SyntaxKind.MinusToken].includes(
        value.operator,
      ) && ts.isNumericLiteral(value.operand)
    );
  if (ts.isArrayLiteralExpression(value))
    return value.elements.every(
      (element) => !ts.isSpreadElement(element) && literalTree(element),
    );
  if (ts.isObjectLiteralExpression(value))
    return value.properties.every(
      (member) =>
        ts.isPropertyAssignment(member) &&
        (ts.isIdentifier(member.name) || ts.isStringLiteral(member.name)) &&
        literalTree(member.initializer),
    );
  return false;
}
function headerFields(
  node: ts.Expression,
  section: string,
  file: string,
): Map<string, ts.Expression> | null {
  const value = expression(node);
  if (ts.isObjectLiteralExpression(value))
    return properties(node, section, file);
  check(
    !literalTree(value) && !ts.isArrayLiteralExpression(value),
    "HEADER_INVALID",
    `${file}: ${section} benötigt Pflichtfelder in einem Objekt oder einen ausdrücklich unaufgelösten Quellausdruck; null/Primitive/Arrays sind kein gedruckter Header.`,
  );
  return null;
}
function excerpt(
  node: ts.Expression,
  section: string,
  syntax: ts.SourceFile,
): SourceExcerpt {
  return {
    kind: "source_excerpt",
    section,
    source: node.getText(syntax),
    literal: literalTree(node),
    line: syntax.getLineAndCharacterOfPosition(node.getStart(syntax)).line + 1,
  };
}
function specDocument(body: string, file: string, name = "cardSpec") {
  const syntax = ts.createSourceFile(
    file,
    body,
    ts.ScriptTarget.Latest,
    true,
    ts.ScriptKind.TS,
  );
  const diagnostics = (
    syntax as ts.SourceFile & { parseDiagnostics: readonly ts.Diagnostic[] }
  ).parseDiagnostics;
  check(
    diagnostics.length === 0,
    "PARSE_ERROR",
    `${file}: ungültige TypeScript-Syntax; keine Quelle ausgewertet.`,
  );
  const declarations = syntax.statements
    .filter(ts.isVariableStatement)
    .filter((statement) =>
      statement.modifiers?.some(
        (modifier) => modifier.kind === ts.SyntaxKind.ExportKeyword,
      ),
    )
    .flatMap((statement) => [...statement.declarationList.declarations])
    .filter(
      (declaration) =>
        ts.isIdentifier(declaration.name) && declaration.name.text === name,
    );
  check(
    declarations.length === 1 && declarations[0]!.initializer,
    "CARD_SPEC_AMBIGUOUS",
    `${file}: genau eine direkte exportierte ${name}-Definition erforderlich.`,
  );
  const spec = properties(declarations[0]!.initializer!, name, file);
  check(
    literalText(
      required(spec, "schemaVersion", file, "cardSpec"),
      file,
      "schemaVersion",
    ) === (name === "cardSpec" ? "card-spec-v1" : "set-spec-v1"),
    "SCHEMA_UNSUPPORTED",
    `${file}: unbekannter Vertrag für ${name}.`,
  );
  return { syntax, spec };
}

/** Catalog projections use literal data only, including variable costs and strength. */
export function catalogFields(
  body: string,
  file: string,
  name: "cardSpec" | "setSpec",
) {
  const { spec } = specDocument(body, file, name);
  const literal = literalReader(file);
  const localizedText = () => {
    const value = properties(required(spec, "text", file, name), "text", file);
    const locales = value.get("localizations");
    const german =
      locales && properties(locales, "localizations", file).get("de");
    const de = german && properties(german, "de", file);
    return {
      rulesText: literal(
        required(value, "rulesText", file, "text"),
        "rulesText",
      ),
      localizations: {
        de:
          de &&
          Object.fromEntries(
            [...de]
              .filter(([key]) => ["title", "rulesText"].includes(key))
              .map(([key, node]) => [key, literal(node, key)]),
          ),
      },
    };
  };
  const read = (...keys: string[]) => {
    let map = spec,
      node: ts.Expression;
    for (const [index, key] of keys.entries()) {
      node = expression(required(map, key, file, name));
      if (index === keys.length - 1) return literal(node, keys.join("."));
      map = properties(node, key, file);
    }
    throw new Error("Feldname fehlt");
  };
  if (name === "setSpec")
    return {
      kind: "set" as const,
      id: read("setId"),
      name: read("displayNames", "de"),
      role: read("cardPoolRole"),
      status: read("publication", "status"),
    };
  const engine = properties(
    required(spec, "engine", file, name),
    "engine",
    file,
  );
  const unique = engine.has("unique") ? read("engine", "unique") : null;
  const identity = properties(
    required(spec, "identity", file, name),
    "identity",
    file,
  );
  const id = expression(
    required(identity, "cardDefinitionId", file, "identity"),
  );
  check(
    ts.isCallExpression(id) &&
      ts.isIdentifier(id.expression) &&
      id.expression.text === "cardDefinitionId" &&
      id.arguments.length === 1 &&
      ts.isNumericLiteral(id.arguments[0]!),
    "BINDING_ID_UNRESOLVED",
    file,
  );
  return {
    kind: "card" as const,
    definitionId: Number(id.arguments[0].text),
    title: read("identity", "title"),
    side: read("identity", "side"),
    cardType: read("identity", "cardType"),
    text: localizedText(),
    unique,
    characteristics: read("engine", "characteristics"),
    printings: read("printings"),
    references: read("rules", "references"),
    status: read("publication", "status"),
  };
}

function parseCard(
  body: string,
  source: CardSourceReference,
  title: string,
): PrintedCardReference {
  const { syntax, spec } = specDocument(body, source.path);
  const identity = properties(
    required(spec, "identity", source.path, "cardSpec"),
    "identity",
    source.path,
  );
  const canonicalTitle = literalText(
    required(identity, "title", source.path, "identity"),
    source.path,
    "identity.title",
  );
  check(
    canonicalTitle === title,
    "TITLE_DRIFT",
    `${source.path}: Titel stimmt nicht mit der gebundenen Registry überein.`,
    409,
  );
  const side = literalText(
    required(identity, "side", source.path, "identity"),
    source.path,
    "identity.side",
  );
  const cardType = literalText(
    required(identity, "cardType", source.path, "identity"),
    source.path,
    "identity.cardType",
  );
  check(
    side === "corp" || side === "runner",
    "SIDE_INVALID",
    `${source.path}: unbekannte gedruckte Seite.`,
  );
  check(
    cardTypes.includes(cardType as ReferenceCardType),
    "TYPE_INVALID",
    `${source.path}: unbekannter technischer Kartentyp.`,
  );
  const text = properties(
    required(spec, "text", source.path, "cardSpec"),
    "text",
    source.path,
  );
  check(
    literalText(
      required(text, "schemaVersion", source.path, "text"),
      source.path,
      "text.schemaVersion",
    ) === "canonical-card-text-v1",
    "SCHEMA_UNSUPPORTED",
    `${source.path}: unbekannter kanonischer Textvertrag.`,
  );
  const english = {
    rulesText: printedText(
      required(text, "rulesText", source.path, "text"),
      syntax,
      "text.rulesText",
    ),
    subtitle: text.has("subtitle")
      ? printedText(text.get("subtitle")!, syntax, "text.subtitle")
      : null,
    flavorText: text.has("flavorText")
      ? printedText(text.get("flavorText")!, syntax, "text.flavorText")
      : null,
    reminderText: text.has("reminderText")
      ? printedText(text.get("reminderText")!, syntax, "text.reminderText")
      : null,
  };
  const engine = properties(
    required(spec, "engine", source.path, "cardSpec"),
    "engine",
    source.path,
  );
  check(
    literalText(
      required(engine, "schemaVersion", source.path, "engine"),
      source.path,
      "engine.schemaVersion",
    ) === "card-mechanical-spec-v1",
    "SCHEMA_UNSUPPORTED",
    `${source.path}: unbekannter Characteristics-Vertrag.`,
  );
  const characteristicsNode = required(
    engine,
    "characteristics",
    source.path,
    "engine",
  );
  // Validate mandatory printed header fields whenever locally literal. For an
  // actual source expression retain it verbatim and expose its unresolved scope.
  const fields = headerFields(
    characteristicsNode,
    "engine.characteristics",
    source.path,
  );
  if (fields) {
    for (const key of [
      "faction",
      "subtypes",
      "numeric",
      "playCost",
      "strength",
    ])
      required(fields, key, source.path, "engine.characteristics");
    const numeric = fields.get("numeric")!;
    const numericFields = headerFields(
      numeric,
      "engine.characteristics.numeric",
      source.path,
    );
    if (numericFields)
      for (const key of [
        "installCost",
        "memoryCost",
        "rezCost",
        "trashCost",
        "advancementRequirement",
        "agendaPoints",
      ])
        required(
          numericFields,
          key,
          source.path,
          "engine.characteristics.numeric",
        );
  }
  const rules = properties(
    required(spec, "rules", source.path, "cardSpec"),
    "rules",
    source.path,
  );
  check(
    literalText(
      required(rules, "schemaVersion", source.path, "rules"),
      source.path,
      "rules.schemaVersion",
    ) === "card-rules-v1",
    "SCHEMA_UNSUPPORTED",
    `${source.path}: unbekannter Referenzvertrag.`,
  );
  const characteristics = excerpt(
    characteristicsNode,
    "engine.characteristics",
    syntax,
  );
  const unique = engine.has("unique")
    ? excerpt(engine.get("unique")!, "engine.unique", syntax)
    : null;
  const ruleReferences = excerpt(
    required(rules, "references", source.path, "rules"),
    "rules.references",
    syntax,
  );
  const printings = excerpt(
    required(spec, "printings", source.path, "cardSpec"),
    "printings",
    syntax,
  );
  const unresolvedFields = [
    ...Object.entries(english)
      .filter(([, value]) => value?.kind === "source_expression")
      .map(([field]) => `text.${field}`),
    ...[characteristics, unique, ruleReferences, printings]
      .filter((value): value is SourceExcerpt => !!value && !value.literal)
      .map((value) => value.section),
  ];
  return {
    refId: `r_${sha(source.path).slice(0, 16)}`,
    title: canonicalTitle,
    side,
    cardType: cardType as ReferenceCardType,
    source,
    english,
    characteristics,
    unique,
    ruleReferences,
    printings,
    unresolvedFields,
  };
}

type PrintedLocaleText = LocaleText & { readonly flavorText?: string };

export type PrintedCardSpecBinding = {
  readonly cardDefinitionId: number;
  readonly side: ReferenceSide;
  readonly cardType: ReferenceCardType;
  readonly characteristics: DesignCharacteristics;
  readonly texts: {
    readonly de: PrintedLocaleText;
    readonly en: PrintedLocaleText;
    readonly fr?: PrintedLocaleText;
  };
  readonly studioReferences: readonly string[];
};
export type PrintedCardSpecSourceBinding = PrintedCardSpecBinding & {
  readonly printings: readonly {
    readonly printingId: string;
    readonly setId: string;
    readonly collectorNumber: string | null;
  }[];
};

/** Strict printed-field projection for registered code and external evidence.
 * Reads the supplied source bytes; never imports or evaluates the
 * CardSpec. Unlike the comparison corpus, unresolved expressions cannot prove
 * an exact artifact/spec binding and are rejected here. */
function literalReader(file: string) {
  const literal = (node: ts.Expression, section: string): unknown => {
    const value = expression(node);
    if (ts.isStringLiteralLike(value)) return value.text;
    if (
      ts.isPrefixUnaryExpression(value) &&
      value.operator === ts.SyntaxKind.MinusToken &&
      ts.isNumericLiteral(value.operand)
    )
      return -Number(value.operand.text);
    if (ts.isNumericLiteral(value)) return Number(value.text);
    if (value.kind === ts.SyntaxKind.NullKeyword) return null;
    if (value.kind === ts.SyntaxKind.TrueKeyword) return true;
    if (value.kind === ts.SyntaxKind.FalseKeyword) return false;
    if (ts.isArrayLiteralExpression(value))
      return value.elements.map((entry, index) =>
        literal(entry, `${section}[${index}]`),
      );
    if (ts.isObjectLiteralExpression(value))
      return Object.fromEntries(
        [...properties(value, section, file)].map(([key, entry]) => [
          key,
          literal(entry, `${section}.${key}`),
        ]),
      );
    check(
      false,
      "BINDING_UNRESOLVED",
      `${file}: ${section} ist kein vollständig belegbarer gedruckter Literalwert.`,
    );
  };
  return literal;
}
export function readPrintedCardSpecBinding(
  body: string,
  file: string,
  expectedSetId = "testset",
): PrintedCardSpecSourceBinding {
  const { syntax, spec } = specDocument(body, file);
  const fields = (
    parent: Map<string, ts.Expression>,
    key: string,
    section: string,
  ) =>
    properties(required(parent, key, file, section), `${section}.${key}`, file);
  const textField = (
    parent: Map<string, ts.Expression>,
    key: string,
    section: string,
    empty = false,
  ) =>
    literalText(
      required(parent, key, file, section),
      file,
      `${section}.${key}`,
      empty,
    );
  const literal = literalReader(file);
  const identity = fields(spec, "identity", "cardSpec");
  const definition = expression(
    required(identity, "cardDefinitionId", file, "identity"),
  );
  check(
    ts.isCallExpression(definition) &&
      ts.isIdentifier(definition.expression) &&
      definition.expression.text === "cardDefinitionId" &&
      definition.arguments.length === 1 &&
      ts.isNumericLiteral(definition.arguments[0]!),
    "BINDING_ID_UNRESOLVED",
    `${file}: cardDefinitionId benötigt den kanonischen Aufruf mit numerischem Literal.`,
  );
  const importedId = syntax.statements
    .filter(ts.isImportDeclaration)
    .some(
      (statement) =>
        ts.isStringLiteral(statement.moduleSpecifier) &&
        ["../..", "../../index"].includes(statement.moduleSpecifier.text) &&
        !statement.importClause?.isTypeOnly &&
        statement.importClause?.namedBindings &&
        ts.isNamedImports(statement.importClause.namedBindings) &&
        statement.importClause.namedBindings.elements.some(
          (entry) =>
            entry.name.text === "cardDefinitionId" &&
            !entry.propertyName &&
            !entry.isTypeOnly,
        ),
    );
  const cardDefinitionId = Number(definition.arguments[0]!.getText(syntax));
  check(
    importedId &&
      Number.isSafeInteger(cardDefinitionId) &&
      cardDefinitionId > 0,
    "BINDING_ID_UNRESOLVED",
    `${file}: kanonische Definition-ID ist nicht belegt.`,
  );
  const side = textField(identity, "side", "identity");
  const cardType = textField(identity, "cardType", "identity");
  check(
    side === "corp" || side === "runner",
    "SIDE_INVALID",
    `${file}: unbekannte Seite.`,
  );
  check(
    cardTypes.includes(cardType as ReferenceCardType),
    "TYPE_INVALID",
    `${file}: unbekannter Kartentyp.`,
  );
  const text = fields(spec, "text", "cardSpec");
  check(
    textField(text, "schemaVersion", "text") === "canonical-card-text-v1",
    "SCHEMA_UNSUPPORTED",
    `${file}: unbekannter Textvertrag.`,
  );
  const localizations = fields(text, "localizations", "text");
  check(
    !localizations.has("en"),
    "BINDING_TEXT_INVALID",
    `${file}: Englisch muss aus dem kanonischen Text stammen.`,
  );
  const de = fields(localizations, "de", "text.localizations");
  const subtitle = (parent: Map<string, ts.Expression>, section: string) =>
    parent.has("subtitle")
      ? textField(parent, "subtitle", section, true)
      : null;
  const flavor = (parent: Map<string, ts.Expression>, section: string) => {
    check(
      parent.has("flavorText") === text.has("flavorText"),
      "BINDING_TEXT_INVALID",
      `${file}: ${section}.flavorText muss dieselbe Sprachabdeckung wie der kanonische Text besitzen.`,
    );
    return parent.has("flavorText")
      ? { flavorText: textField(parent, "flavorText", section) }
      : {};
  };
  const texts = {
    de: {
      title: textField(de, "title", "text.localizations.de"),
      subtitle: subtitle(de, "text.localizations.de"),
      rulesText: textField(de, "rulesText", "text.localizations.de", true),
      ...flavor(de, "text.localizations.de"),
    },
    en: {
      title: textField(identity, "title", "identity"),
      subtitle: subtitle(text, "text"),
      rulesText: textField(text, "rulesText", "text", true),
      ...flavor(text, "text"),
    },
    ...(localizations.has("fr")
      ? (() => {
          const fr = fields(localizations, "fr", "text.localizations");
          return {
            fr: {
              title: textField(fr, "title", "text.localizations.fr"),
              subtitle: subtitle(fr, "text.localizations.fr"),
              rulesText: textField(
                fr,
                "rulesText",
                "text.localizations.fr",
                true,
              ),
              ...flavor(fr, "text.localizations.fr"),
            },
          };
        })()
      : {}),
  };
  const engine = fields(spec, "engine", "cardSpec");
  check(
    textField(engine, "schemaVersion", "engine") === "card-mechanical-spec-v1",
    "SCHEMA_UNSUPPORTED",
    `${file}: unbekannter Headervertrag.`,
  );
  const header = fields(engine, "characteristics", "engine");
  const numeric = fields(header, "numeric", "engine.characteristics");
  const numberField = (
    parent: Map<string, ts.Expression>,
    key: string,
    section: string,
  ): number | null => {
    const value = literal(
      required(parent, key, file, section),
      `${section}.${key}`,
    );
    check(
      value === null ||
        (typeof value === "number" &&
          Number.isSafeInteger(value) &&
          value >= 0),
      "BINDING_HEADER_INVALID",
      `${file}: ${section}.${key} ist kein fester gedruckter Zahlenwert oder null.`,
    );
    return value as number | null;
  };
  const playNode = expression(
    required(header, "playCost", file, "engine.characteristics"),
  );
  let playCost: number | null = null;
  if (playNode.kind !== ts.SyntaxKind.NullKeyword) {
    const cost = properties(playNode, "engine.characteristics.playCost", file);
    check(
      cost.size === 2 && textField(cost, "kind", "playCost") === "fixed",
      "BINDING_HEADER_UNREPRESENTABLE",
      `${file}: variable Ausspielkosten benötigen einen eigenen Entwurfsvertrag.`,
    );
    playCost = numberField(cost, "credits", "playCost");
    check(
      playCost !== null,
      "BINDING_HEADER_INVALID",
      `${file}: feste Ausspielkosten dürfen nicht null sein.`,
    );
  }
  const strengthFields = fields(header, "strength", "engine.characteristics");
  const strengthKind = textField(strengthFields, "kind", "strength");
  let strength: DesignCharacteristics["strength"] = null;
  if (strengthKind === "fixed") {
    const value = numberField(strengthFields, "value", "strength");
    check(
      strengthFields.size === 2 && value !== null,
      "BINDING_HEADER_INVALID",
      `${file}: feste Stärke ist nicht vollständig belegt.`,
    );
    strength = { kind: "fixed", value };
  } else
    check(
      strengthKind === "not_applicable" && strengthFields.size === 1,
      "BINDING_HEADER_UNREPRESENTABLE",
      `${file}: variable Stärke kann nicht aus einer Entwurfsnotiz bezeugt werden.`,
    );
  const subtypes = literal(
    required(header, "subtypes", file, "characteristics"),
    "characteristics.subtypes",
  );
  check(
    Array.isArray(subtypes) &&
      subtypes.every((x) => typeof x === "string" && x.trim().length > 0),
    "BINDING_HEADER_INVALID",
    `${file}: Untertypen sind nicht vollständig belegt.`,
  );
  let unique = false;
  if (engine.has("unique")) {
    const value = fields(engine, "unique", "engine");
    check(
      value.size === 2 &&
        textField(value, "kind", "unique") === "unique_by_title" &&
        textField(value, "controller", "unique") === side,
      "BINDING_HEADER_INVALID",
      `${file}: Einzigartigkeitsvertrag ist nicht vollständig belegt.`,
    );
    unique = true;
  }
  const characteristics: DesignCharacteristics = {
    installCost: numberField(numeric, "installCost", "numeric"),
    rezCost: numberField(numeric, "rezCost", "numeric"),
    playCost,
    trashCost: numberField(numeric, "trashCost", "numeric"),
    memoryCost: numberField(numeric, "memoryCost", "numeric"),
    advancementRequirement: numberField(
      numeric,
      "advancementRequirement",
      "numeric",
    ),
    agendaPoints: numberField(numeric, "agendaPoints", "numeric"),
    strength,
    subtypes: subtypes as string[],
    unique,
  };
  const rules = fields(spec, "rules", "cardSpec");
  check(
    textField(rules, "schemaVersion", "rules") === "card-rules-v1",
    "SCHEMA_UNSUPPORTED",
    `${file}: unbekannter Referenzvertrag.`,
  );
  const references = literal(
    required(rules, "references", file, "rules"),
    "rules.references",
  );
  check(
    Array.isArray(references) &&
      references.every(
        (item) =>
          item !== null &&
          typeof item === "object" &&
          typeof item.source === "string" &&
          typeof item.reference === "string",
      ),
    "BINDING_PROVENANCE_INVALID",
    `${file}: Quellenreferenzen sind nicht vollständig belegt.`,
  );
  const printings = literal(
    required(spec, "printings", file, "cardSpec"),
    "printings",
  );
  check(
    Array.isArray(printings) &&
      printings.length > 0 &&
      printings.every(
        (item) =>
          item !== null &&
          typeof item === "object" &&
          item.schemaVersion === "printing-spec-v1" &&
          item.setId === expectedSetId,
      ),
    "BINDING_SCOPE_INVALID",
    `${file}: der erwartete Setscope ${expectedSetId} ist nicht belegt.`,
  );
  const publication = fields(spec, "publication", "cardSpec");
  check(
    publication.size === 2 &&
      textField(publication, "schemaVersion", "publication") ===
        "card-publication-v1" &&
      textField(publication, "status", "publication") === "active",
    "BINDING_PUBLICATION_INACTIVE",
    `${file}: eine aktive Umsetzung benötigt den belegten aktiven Publication-Vertrag.`,
  );
  return freeze({
    cardDefinitionId,
    side,
    cardType: cardType as ReferenceCardType,
    characteristics,
    texts,
    studioReferences: references
      .filter((item) => item.source === "project_ruling")
      .map((item) => item.reference as string),
    printings: printings.map((item) => {
      check(
        typeof item.printingId === "string" && item.printingId.length > 0,
        "BINDING_PRINTING_INVALID",
        `${file}: eindeutige Printing-ID fehlt.`,
      );
      return {
        printingId: item.printingId,
        setId: item.setId as string,
        collectorNumber:
          typeof item.collectorNumber === "string"
            ? item.collectorNumber
            : null,
      };
    }),
  });
}

/** Read once at the owner's controlled source checkpoint. Supply the SAME
 * SourceBundle used for task hashes; this reads only registered/manifest-bound
 * files and never imports or executes CardSpecs. Cache the immutable corpus.
 * Pass selectCardReferences(...) once per AgentInput; ordinary reviewEvidence
 * can reference that exact original field without copying the corpus again. */
export function loadCardReferences(
  bundle: Pick<SourceBundle, "repository" | "titles" | "manifest">,
): CardReferenceCorpus {
  let repository: string;
  try {
    repository = realpathSync(bundle.repository);
  } catch {
    throw new StudioError(
      "REFERENCE_CARDS_SOURCE_UNAVAILABLE",
      "Gebundener CardSpec-Quellcheckout ist nicht lesbar.",
      409,
    );
  }
  const manifest = new Map<string, string>();
  const excludedSources = new Set<string>();
  for (const item of bundle.manifest) {
    if (
      !item.path.replace(/\\/g, "/").startsWith(rootPrefix) ||
      !item.path.endsWith(".card-spec.ts")
    )
      continue;
    const relative = sourcePath(item.path);
    if (excluded(relative)) {
      excludedSources.add(relative);
      continue;
    }
    check(
      /^[a-f0-9]{64}$/.test(item.hash) && !manifest.has(relative),
      "MANIFEST_INVALID",
      `${relative}: eindeutige SHA256-Manifestbindung erforderlich.`,
      409,
    );
    manifest.set(relative, item.hash);
  }
  const titles = new Map<string, string>();
  for (const item of bundle.titles) {
    const relative = sourcePath(item.sourcePath);
    if (excluded(relative)) {
      excludedSources.add(relative);
      continue;
    }
    check(
      typeof item.title === "string" &&
        item.title.trim().length > 0 &&
        !titles.has(relative),
      "REGISTRY_INVALID",
      `${relative}: eindeutige gebundene Titelregistry erforderlich.`,
      409,
    );
    titles.set(relative, item.title);
  }
  check(
    titles.size > 0 &&
      titles.size === manifest.size &&
      [...titles.keys()].every((relative) => manifest.has(relative)),
    "MANIFEST_SCOPE_MISMATCH",
    "Titelregistry und Manifest müssen dieselben vollständigen Referenz-CardSpec-Quellen binden.",
    409,
  );
  const cards = [...titles]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([relative, title]) => {
      let file: string, body: string;
      try {
        file = realpathSync(path.join(repository, relative));
        const contained = path.relative(repository, file);
        check(
          contained !== "" &&
            !contained.startsWith(`..${path.sep}`) &&
            contained !== ".." &&
            !path.isAbsolute(contained),
          "SOURCE_OUTSIDE_REPOSITORY",
          `${relative}: Quelle verlässt den gebundenen Checkout.`,
          409,
        );
        body = readFileSync(file, "utf8").replace(/\r\n/g, "\n");
      } catch (error) {
        if (error instanceof StudioError) throw error;
        throw new StudioError(
          "REFERENCE_CARDS_SOURCE_UNAVAILABLE",
          `${relative}: gebundene CardSpec-Quelle ist nicht lesbar.`,
          409,
        );
      }
      const expected = manifest.get(relative)!;
      check(
        sha(body) === expected,
        "SOURCE_DRIFT",
        `${relative}: LF-normalisierter SHA256 stimmt nicht mit dem gebundenen Manifest überein.`,
        409,
      );
      return parseCard(body, { path: relative, hash: expected }, title);
    });
  check(
    new Set(cards.map((card) => card.refId)).size === cards.length,
    "REF_ID_COLLISION",
    "Quellreferenzen sind nicht eindeutig; kein verkürzter ID-Ersatzwert erlaubt.",
    409,
  );
  const index = cards.map(({ refId, title, side, cardType, source }) => ({
    refId,
    title,
    side,
    cardType,
    source,
  }));
  return freeze({
    schemaVersion: "printed-card-references-v1",
    repository,
    hash: sha(
      JSON.stringify({
        schemaVersion: "printed-card-references-v1",
        sources: index.map((card) => card.source),
        index: compactIndex(index),
      }),
    ),
    scope: {
      root: rootPrefix,
      excludedSegments: [...excludedSegments],
      excludedSources: [...excludedSources].sort(),
    },
    index,
    cards,
  });
}

function titleKey(value: string): string {
  return value.normalize("NFKC").toLowerCase();
}
function compactIndex(
  index: readonly CardReferenceIndexEntry[],
): CompactCardReferenceIndex {
  return {
    columns: ["refId", "title", "side", "cardType"],
    rows: index.map(
      (card) => [card.refId, card.title, card.side, card.cardType] as const,
    ),
  };
}
const escapeRegex = (value: string) =>
  value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** Complete facts for every explicit side/type (focused: up to three targets;
 * basic design: the complete explicitly assigned selection, up to 80 targets),
 * plus all literal named old-set titles. Global coordination uses targetSlots:[].
 * No limit/slice/fallback truncates types or named facts. The all-title index
 * marks discoverable references; it is never evidence of unprovided full text. */
export function selectCardReferences(
  corpus: CardReferenceCorpus,
  request: CardReferenceRequest,
): SelectedCardReferences {
  check(
    corpus.schemaVersion === "printed-card-references-v1",
    "CORPUS_INVALID",
    "Unbekannter Referenzkorpus.",
  );
  const targetScope = request.targetScope ?? "focused";
  const maxTargets = targetScope === "basic_design" ? 80 : 3;
  check(
    ["focused", "basic_design"].includes(targetScope) &&
      Array.isArray(request.targetSlots) &&
      request.targetSlots.length <= maxTargets &&
      new Set(request.targetSlots.map((slot) => slot.id)).size ===
        request.targetSlots.length,
    "TARGETS_INVALID",
    `Referenzauswahl benötigt höchstens ${maxTargets} eindeutige Slotziele im ausdrücklich gebundenen Umfang ${targetScope}.`,
  );
  for (const slot of request.targetSlots)
    check(
      typeof slot.id === "string" &&
        slot.id.length > 0 &&
        ["corp", "runner"].includes(slot.side) &&
        cardTypes.includes(slot.cardType),
      "TARGETS_INVALID",
      "Explizite Slotseite und technischer Kartentyp fehlen.",
    );
  check(
    Array.isArray(request.textSources) &&
      request.textSources.every(
        (item) =>
          typeof item.label === "string" &&
          item.label.length > 0 &&
          typeof item.text === "string",
      ) &&
      new Set(request.textSources.map((item) => item.label)).size ===
        request.textSources.length,
    "TEXT_SOURCES_INVALID",
    "Auftrag/Deckideen/Designnotizen benötigen eindeutige benannte Textquellen.",
  );
  check(
    request.namedTitles === undefined ||
      (Array.isArray(request.namedTitles) &&
        request.namedTitles.every(
          (title) => typeof title === "string" && title.trim().length > 0,
        )),
    "TITLES_INVALID",
    "Explizite Bestandstitel fehlen.",
  );
  const names = new Map<string, string[]>();
  for (const card of corpus.index) {
    const key = titleKey(card.title);
    names.set(key, [...new Set([...(names.get(key) ?? []), card.title])]);
  }
  const selectedNames = new Set<string>();
  const explicitTitles = new Set<string>();
  for (const title of request.namedTitles ?? []) {
    const key = titleKey(title);
    check(
      names.has(key),
      "UNKNOWN_TITLE",
      `Expliziter Bestandstitel ${title} ist im gebundenen Referenzindex nicht vorhanden.`,
      409,
    );
    selectedNames.add(key);
    for (const canonical of names.get(key)!) explicitTitles.add(canonical);
  }
  const matches = new Map<string, Set<string>>();
  for (const source of request.textSources) {
    const input = source.text.normalize("NFKC");
    const ranges: { start: number; end: number; key: string }[] = [];
    for (const key of names.keys()) {
      const regex = new RegExp(
        `(?<![\\p{L}\\p{N}\\p{M}_])${escapeRegex(key)}(?![\\p{L}\\p{N}\\p{M}_])`,
        "giu",
      );
      for (const match of input.matchAll(regex))
        ranges.push({
          start: match.index,
          end: match.index + match[0].length,
          key,
        });
    }
    const accepted: typeof ranges = [];
    for (const range of ranges.sort(
      (a, b) =>
        b.end - b.start - (a.end - a.start) ||
        a.start - b.start ||
        a.key.localeCompare(b.key),
    )) {
      if (
        accepted.some(
          (other) => range.start >= other.start && range.end <= other.end,
        )
      )
        continue;
      accepted.push(range);
      selectedNames.add(range.key);
      const labels = matches.get(range.key) ?? new Set<string>();
      labels.add(source.label);
      matches.set(range.key, labels);
    }
  }
  const types = [
    ...new Map(
      request.targetSlots.map((slot) => [
        `${slot.side}:${slot.cardType}`,
        { side: slot.side, cardType: slot.cardType },
      ]),
    ).values(),
  ].sort((a, b) =>
    `${a.side}:${a.cardType}`.localeCompare(`${b.side}:${b.cardType}`),
  );
  const cards = corpus.cards.filter(
    (card) =>
      types.some(
        (type) => type.side === card.side && type.cardType === card.cardType,
      ) || selectedNames.has(titleKey(card.title)),
  );
  const index = compactIndex(corpus.index);
  return freeze({
    schemaVersion: "printed-card-reference-selection-v1",
    material: "printed_cardspec_source_only",
    limitation:
      "Kanonisches englisches PrintedCardSpec-Material und unveränderte SourceExcerpts. Keine ausgeführte Regel, Engineprojektion, getestete Balance oder Gameplay-Evidence. Indexeinträge belegen nur Titel/Typ/Quelle; vollständige Texte und Werte ausschließlich cards. source_expression/unresolvedFields bleiben ausdrücklich unaufgelöst.",
    corpusHash: corpus.hash,
    criteria: {
      targetScope,
      targetSlots: request.targetSlots.map((slot) => ({
        id: slot.id,
        side: slot.side,
        cardType: slot.cardType,
      })),
      explicitTitles: [...explicitTitles].sort(),
      textSources: request.textSources.map((source) => source.label),
      literalTitleMatches: [...matches]
        .flatMap(([key, labels]) =>
          names
            .get(key)!
            .map((title) => ({ title, labels: [...labels].sort() })),
        )
        .sort((a, b) => a.title.localeCompare(b.title)),
      matching: "case_insensitive_whole_title_longest_match",
    },
    coverage: {
      types: types.map((type) => ({
        ...type,
        total: corpus.cards.filter(
          (card) => card.side === type.side && card.cardType === type.cardType,
        ).length,
        selected: cards.filter(
          (card) => card.side === type.side && card.cardType === type.cardType,
        ).length,
        complete: true,
      })),
      sources: cards.map((card) => card.source),
      unresolvedSources: cards
        .filter((card) => card.unresolvedFields.length)
        .map((card) => ({
          source: card.source,
          fields: card.unresolvedFields,
        })),
      totalIndexed: index.rows.length,
      totalSelected: cards.length,
      indexBytes: Buffer.byteLength(JSON.stringify(index)),
      factsBytes: Buffer.byteLength(JSON.stringify(cards)),
    },
    index,
    cards,
  });
}
