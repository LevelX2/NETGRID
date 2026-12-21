import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import path from "node:path";
import { isDeepStrictEqual } from "node:util";
import ts from "typescript";
import type { ArtifactRevision } from "./set-project.ts";
import { readPrintedCardSpecBinding } from "./reference-cards.ts";
import { ensure } from "./validation.ts";

// The studio renders DE/EN. The French edition is typeset separately.
export function chrysalidImageLanguages(repository: string): ("de" | "en")[] {
  const { families } = JSON.parse(
    readFileSync(
      path.join(repository, "scripts/card-image-manifests.json"),
      "utf8",
    ),
  );
  const entries = families.filter(
    (family: { id: string }) => family.id === "chrysalid-matrix",
  );
  if (
    entries.length !== 1 ||
    (!isDeepStrictEqual(entries[0].languages, ["de", "en"]) &&
      !isDeepStrictEqual(entries[0].languages, ["de", "en", "fr"]))
  )
    throw Error("Chrysalid Matrix requires German and English full cards.");
  return ["de", "en"];
}

const setId = "maintenance-window";
const indexPath = "packages/cards/src/generated/card-spec-import-index.ts";
type CurrentRevision = Pick<
  ArtifactRevision,
  "id" | "artifactId" | "hash" | "content"
>;
export type NormalCardImplementation = {
  cardId: string;
  artifactRevisionId: string;
  artifactHash: string;
  cardDefinitionId: number;
  setId: string;
  printingId: string;
  collectorNumber: string;
  specPath: string;
  specSHA256: string;
  matchesPrintedDraft: boolean;
  matchesStudioReference: boolean;
};

function valid(condition: unknown, message: string): asserts condition {
  ensure(condition, "NORMAL_CARD_REGISTRATION_INVALID", message, 422);
}
function expression(node: ts.Expression): ts.Expression {
  while (
    ts.isAsExpression(node) ||
    ts.isSatisfiesExpression(node) ||
    ts.isParenthesizedExpression(node)
  )
    node = node.expression;
  return node;
}

/** Uses the generated registry's own source references, never a second card list. */
export function registeredSources(repository: string, registry?: string) {
  const source = ts.createSourceFile(
    indexPath,
    registry ?? readFileSync(path.join(repository, indexPath), "utf8"),
    ts.ScriptTarget.Latest,
    true,
  );
  const declarations = source.statements.flatMap((statement) =>
    ts.isVariableStatement(statement)
      ? [...statement.declarationList.declarations]
      : [],
  );
  const declaration = declarations.find(
    (item) =>
      ts.isIdentifier(item.name) &&
      item.name.text === "GENERATED_CARD_SPEC_SOURCE_REFS",
  );
  valid(
    declaration?.initializer,
    "Der generierte CardSpec-Importindex enthält keine Quellenreferenzen.",
  );
  const list = expression(declaration.initializer);
  valid(
    ts.isArrayLiteralExpression(list),
    "Die registrierten CardSpec-Quellen sind kein Literalarray.",
  );
  return list.elements.map((item) => {
    valid(
      ts.isObjectLiteralExpression(item),
      "Ungültige registrierte CardSpec-Quelle.",
    );
    const fields = new Map<string, ts.Expression>();
    for (const member of item.properties) {
      valid(
        ts.isPropertyAssignment(member) &&
          (ts.isIdentifier(member.name) || ts.isStringLiteral(member.name)),
        "CardSpec-Quellreferenzen müssen eindeutige Literalwerte besitzen.",
      );
      valid(!fields.has(member.name.text), "Doppelte CardSpec-Quellbindung.");
      fields.set(member.name.text, member.initializer);
    }
    const id = fields.get("cardDefinitionId"),
      file = fields.get("sourcePath");
    valid(
      fields.size === 2 &&
        id &&
        ts.isNumericLiteral(id) &&
        file &&
        ts.isStringLiteral(file),
      "Definition-ID oder Quellpfad im Importindex ist nicht belegt.",
    );
    return { cardDefinitionId: Number(id.text), sourcePath: file.text };
  });
}

export function registeredCardDefinitionIds(repository: string): number[] {
  const ids = registeredSources(repository).map(
    (entry) => entry.cardDefinitionId,
  );
  valid(
    ids.length > 0 &&
      ids.every((id) => Number.isSafeInteger(id) && id > 0) &&
      new Set(ids).size === ids.length,
    "Der CardSpec-Importindex benötigt eindeutige positive Definition-IDs.",
  );
  return ids;
}

function registeredSetPrintingSources(repository: string, setId: string) {
  return registeredSources(repository)
    .filter((entry) =>
      entry.sourcePath.startsWith(`packages/cards/src/specs/${setId}/`),
    )
    .map((entry) => {
      const body = readFileSync(
        path.join(repository, entry.sourcePath),
        "utf8",
      );
      const printed = readPrintedCardSpecBinding(body, entry.sourcePath, setId);
      const printings = printed.printings.filter(
        (printing) => printing.setId === setId,
      );
      valid(
        printings.length === 1 && printings[0]!.collectorNumber !== null,
        `${entry.sourcePath}: eindeutige aktuelle Setdruckfassung fehlt.`,
      );
      return {
        printing: {
          definitionId: entry.cardDefinitionId,
          ...printings[0]!,
          collectorNumber: printings[0]!.collectorNumber!,
        },
        printed,
        specPath: entry.sourcePath,
        specSHA256: createHash("sha256").update(body).digest("hex"),
      };
    });
}

export function registeredSetPrintings(repository: string, setId: string) {
  return registeredSetPrintingSources(repository, setId).map(
    ({ printing }) => printing,
  );
}

type CardImageRevision = CurrentRevision & {
  source?: "card-spec";
  printingId?: string;
};

/** A published illustration can be commissioned for an already registered card. */
export function normalCardImageImplementations(
  repository: string,
  revisions: readonly CardImageRevision[],
  setId: string,
) {
  const studio = revisions.filter(
    (revision) => revision.source !== "card-spec",
  );
  const originals = revisions.filter(
    (revision) => revision.source === "card-spec",
  );
  const records = normalCardImplementations(repository, studio, {
    kind: "set",
    setId,
  }).records.map((record) => ({ ...record, source: "studio" as const }));
  if (!originals.length) return records;
  const printings = registeredSetPrintingSources(repository, setId);
  return [
    ...records,
    ...originals.map((revision) => {
      const binding = printings.find(
        ({ printing }) => printing.printingId === revision.printingId,
      );
      valid(
        binding &&
          binding.printed.cardDefinitionId === binding.printing.definitionId &&
          revision.artifactId ===
            `card:${binding.printing.collectorNumber.toLowerCase()}` &&
          revision.content.kind === "card" &&
          revision.content.texts.de.title === binding.printed.texts.de.title &&
          revision.content.texts.en.title === binding.printed.texts.en.title &&
          /^[a-f0-9]{64}$/.test(revision.hash),
        `Fehlende CardSpec-Bildbindung für ${revision.artifactId}.`,
      );
      return {
        source: "card-spec" as const,
        cardId: revision.artifactId,
        artifactRevisionId: revision.id,
        artifactHash: revision.hash,
        cardDefinitionId: binding.printing.definitionId,
        setId,
        printingId: binding.printing.printingId,
        specPath: binding.specPath,
        specSHA256: binding.specSHA256,
        matchesStudioReference: false,
      };
    }),
  ];
}

export function registeredMaintenanceWindowPrintings(repository: string) {
  return registeredSetPrintings(repository, setId);
}

/** Current code presence only. This endpoint makes no test or game claim. */
export function normalCardImplementations(
  repository: string,
  revisions: readonly CurrentRevision[],
  scope: { kind: "set"; setId: string } | { kind: "all_studio_sets" } = {
    kind: "set",
    setId,
  },
) {
  const records: NormalCardImplementation[] = [];
  const slots = new Set<string>();
  for (const ref of registeredSources(repository)) {
    const sourceSet =
      /^packages\/cards\/src\/specs\/([a-z0-9][a-z0-9-]*)\//.exec(
        ref.sourcePath,
      )?.[1];
    if (scope.kind === "set" && sourceSet !== scope.setId) continue;
    valid(
      sourceSet &&
        /^packages\/cards\/src\/specs\/[a-z0-9][a-z0-9-]*\/[a-z0-9_-]+\.card-spec\.ts$/.test(
          ref.sourcePath,
        ),
      "Ungültiger normaler CardSpec-Quellpfad.",
    );
    const bytes = readFileSync(path.join(repository, ref.sourcePath));
    const body = new TextDecoder("utf-8", { fatal: true }).decode(bytes);
    // A registered set can contain both original imports and Studio cards.
    // Only the latter claim a Studio revision, regardless of query scope.
    {
      const syntax = ts.createSourceFile(
        ref.sourcePath,
        body,
        ts.ScriptTarget.Latest,
        true,
      );
      let studio = false;
      const visit = (node: ts.Node) => {
        if (ts.isObjectLiteralExpression(node)) {
          const fields = new Map(
            node.properties.flatMap((member) =>
              ts.isPropertyAssignment(member) &&
              (ts.isIdentifier(member.name) || ts.isStringLiteral(member.name))
                ? [[member.name.text, expression(member.initializer)] as const]
                : [],
            ),
          );
          const source = fields.get("source"),
            reference = fields.get("reference");
          if (
            reference &&
            ts.isStringLiteralLike(reference) &&
            reference.text.startsWith("studio:")
          ) {
            ensure(
              source &&
                ts.isStringLiteralLike(source) &&
                source.text === "project_ruling",
              "PRODUCTION_STUDIO_REFERENCE_INVALID",
              `${ref.sourcePath}: Die Studiofreigabe ${reference.text} benötigt rules.references mit source: "project_ruling"; erhalten: ${source && ts.isStringLiteralLike(source) ? JSON.stringify(source.text) : "keine literale Quellenart"}. Korrigiere nur die Quellenklassifikation und erhalte die freigegebenen Druckfelder.`,
              422,
            );
            studio = true;
          }
          if (
            source &&
            ts.isStringLiteralLike(source) &&
            source.text === "project_ruling"
          ) {
            valid(
              reference && ts.isStringLiteralLike(reference),
              `${ref.sourcePath}: Projektquellenreferenz ist kein Literal.`,
            );
          }
        }
        ts.forEachChild(node, visit);
      };
      visit(syntax);
      if (!studio) continue;
    }
    const printed = readPrintedCardSpecBinding(body, ref.sourcePath, sourceSet);
    valid(
      printed.cardDefinitionId === ref.cardDefinitionId,
      "CardSpec und generierte Definition-ID stimmen nicht überein.",
    );
    const printings = printed.printings.filter(
      (printing) => printing.setId === sourceSet,
    );
    valid(
      printings.length === 1 && printings[0]!.collectorNumber !== null,
      `${ref.sourcePath}: eindeutige Sammlernummer und Printing-ID im registrierten Set fehlen.`,
    );
    const studioBindings = printed.studioReferences
      .filter((reference) => reference.startsWith("studio:"))
      .map((reference) =>
        /^studio:(card:[a-z0-9][a-z0-9-]{0,154}):([0-9a-f]{64})$/.exec(
          reference,
        ),
      );
    valid(
      studioBindings.length === 1 && studioBindings[0],
      `${ref.sourcePath}: eindeutige Studioquellenbindung fehlt.`,
    );
    const cardId = studioBindings[0]![1]!;
    valid(
      !slots.has(cardId),
      `Mehrere normale Implementierungen für ${cardId}.`,
    );
    slots.add(cardId);
    const candidates = revisions.filter(
      (revision) =>
        revision.artifactId === cardId && revision.content.kind === "card",
    );
    const exact = candidates.filter(
      (revision) => revision.hash === studioBindings[0]![2],
    );
    valid(
      candidates.length <= 1 || exact.length === 1,
      `${ref.sourcePath}: Mehrere Sets beanspruchen ${cardId}; die registrierte Studioquellenbindung löst die Zuordnung nicht eindeutig auf.`,
    );
    const revision = candidates.length > 1 ? exact[0] : candidates[0];
    if (!revision || revision.content.kind !== "card") continue;
    records.push({
      cardId,
      artifactRevisionId: revision.id,
      artifactHash: revision.hash,
      cardDefinitionId: printed.cardDefinitionId,
      setId: sourceSet,
      printingId: printings[0]!.printingId,
      collectorNumber: printings[0]!.collectorNumber!,
      specPath: ref.sourcePath,
      specSHA256: createHash("sha256").update(bytes).digest("hex"),
      matchesPrintedDraft:
        printed.side === revision.content.side &&
        printed.cardType === revision.content.cardType &&
        isDeepStrictEqual(
          printed.characteristics,
          revision.content.characteristics,
        ) &&
        isDeepStrictEqual(printed.texts, revision.content.texts),
      matchesStudioReference: printed.studioReferences.includes(
        `studio:${cardId}:${revision.hash}`,
      ),
    });
  }
  return {
    schemaVersion: "netgrid.set-design-normal-implementations.v1" as const,
    records,
  };
}
