import { createHash } from "node:crypto";
import { existsSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import ts from "typescript";
import {
  basicCardTypes,
  type BasicSketch,
  type BasicTarget,
} from "./basic-design.ts";
import {
  validateDesignCharacteristics,
  type DesignCharacteristics,
  type SetSlot,
} from "./set-project.ts";
import { hash } from "./sources.ts";
import { ensure, textValue } from "./validation.ts";

export type PersonalSourceImage = { sourcePath: string; sha256: string };
export type SourceProductionCard = {
  targetId: string;
  title: string;
  side: "corp" | "runner";
  cardType: NonNullable<BasicTarget["cardType"]>;
  definitionId: number;
  printing: { printingId: string; collectorNumber: string };
  personalImage: PersonalSourceImage;
};
/** An explicit import binding, separate from a Studio project UUID. */
export type SourceSetProduction = {
  setId: string;
  cards: SourceProductionCard[];
};

export function validatePersonalSourceImage(
  repository: string,
  image: PersonalSourceImage,
) {
  const file = path.resolve(repository, image.sourcePath);
  const relative = path.relative(repository, file);
  ensure(
    relative && !relative.startsWith("..") && !path.isAbsolute(relative),
    "SOURCE_IMAGE_PATH_INVALID",
    "Originalbild muss im gebundenen Quellcheckout liegen.",
    422,
  );
  ensure(
    existsSync(file),
    "SOURCE_IMAGE_MISSING",
    `Gebundenes Originalbild ${image.sourcePath} fehlt.`,
    422,
  );
  const bytes = readFileSync(file);
  ensure(
    bytes
      .subarray(0, 8)
      .equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10])) &&
      createHash("sha256").update(bytes).digest("hex") === image.sha256,
    "SOURCE_IMAGE_CHANGED",
    `Originalbild ${image.sourcePath} entspricht nicht der freigegebenen PNG-Quelle.`,
    409,
  );
  return file;
}

export function sourceSetProduction(
  value: unknown,
  repository: string,
  count: number,
): SourceSetProduction {
  const data = value as SourceSetProduction | undefined;
  ensure(
    data && typeof data === "object" && /^[a-z0-9][a-z0-9-]*$/.test(data.setId),
    "SOURCE_SET_BINDING_INVALID",
    "Registrierte Set-ID für den Originalkartenimport fehlt.",
    422,
  );
  const spec = `packages/cards/src/sets/${data.setId}.set-spec.ts`;
  ensure(
    existsSync(path.join(repository, spec)),
    "SOURCE_SET_BINDING_INVALID",
    "Gebundene SetSpec fehlt.",
    422,
  );
  const syntax = ts.createSourceFile(
    spec,
    readFileSync(path.join(repository, spec), "utf8"),
    ts.ScriptTarget.Latest,
    true,
  );
  let bound = false;
  const visit = (node: ts.Node) => {
    if (
      ts.isPropertyAssignment(node) &&
      (ts.isIdentifier(node.name) || ts.isStringLiteral(node.name)) &&
      node.name.text === "setId" &&
      ts.isStringLiteral(node.initializer) &&
      node.initializer.text === data.setId
    )
      bound = true;
    ts.forEachChild(node, visit);
  };
  visit(syntax);
  ensure(
    bound &&
      Array.isArray(data.cards) &&
      data.cards.length === count &&
      count > 0,
    "SOURCE_SET_BINDING_INVALID",
    "Originalkarten müssen vollständig an eine vorhandene SetSpec gebunden sein.",
    422,
  );
  const cards = data.cards.map((card): SourceProductionCard => {
    ensure(
      card &&
        /^card:[a-z0-9][a-z0-9-]{0,154}$/.test(card.targetId) &&
        ["corp", "runner"].includes(card.side) &&
        basicCardTypes.includes(card.cardType) &&
        (card.side === "corp"
          ? ["agenda", "ice", "asset", "upgrade", "operation"]
          : ["program", "hardware", "resource", "event"]
        ).includes(card.cardType) &&
        Number.isSafeInteger(card.definitionId) &&
        card.definitionId > 0 &&
        card.printing &&
        /^[a-z0-9][a-z0-9_-]*$/.test(card.printing.printingId) &&
        typeof card.printing.collectorNumber === "string" &&
        /^[A-Z0-9-]+$/.test(card.printing.collectorNumber) &&
        card.personalImage &&
        /^[a-f0-9]{64}$/.test(card.personalImage.sha256),
      "SOURCE_CARD_BINDING_INVALID",
      "Originalkarte benötigt eindeutige Identität, Seite, Druckfassung und Bildquelle.",
      422,
    );
    const personalImage = {
      sourcePath: textValue(
        card.personalImage.sourcePath,
        "Originalbildpfad",
        1000,
      ),
      sha256: card.personalImage.sha256,
    };
    validatePersonalSourceImage(repository, personalImage);
    return {
      targetId: card.targetId,
      title: textValue(card.title, "Originaltitel", 160),
      side: card.side,
      cardType: card.cardType,
      definitionId: card.definitionId,
      printing: {
        printingId: card.printing.printingId,
        collectorNumber: card.printing.collectorNumber,
      },
      personalImage,
    };
  });
  for (const key of ["targetId", "definitionId"] as const)
    ensure(
      new Set(cards.map((card) => card[key])).size === cards.length,
      "SOURCE_CARD_BINDING_INVALID",
      "Originalkartenbindungen dürfen sich nicht überschneiden.",
      422,
    );
  for (const key of ["printingId", "collectorNumber"] as const)
    ensure(
      new Set(cards.map((card) => card.printing[key])).size === cards.length,
      "SOURCE_CARD_BINDING_INVALID",
      "Druckfassungen müssen eindeutig sein.",
      422,
    );
  return { setId: data.setId, cards };
}

export type OriginalCardSource = {
  sourcePath: string;
  sha256: string;
  location: string;
  characteristics: DesignCharacteristics;
  rarity: SetSlot["rarity"];
  bindingHash: string;
};

export function verifyOriginalCardSource(
  repository: string,
  source: Pick<OriginalCardSource, "sourcePath" | "sha256">,
): void {
  const relative = path.relative(
    repository,
    path.resolve(repository, source.sourcePath),
  );
  ensure(
    relative && !relative.startsWith("..") && !path.isAbsolute(relative),
    "ORIGINAL_SOURCE_PATH_INVALID",
    "Die Kartenquelle muss im gebundenen Quellcheckout liegen.",
    422,
  );
  const file = path.join(repository, relative);
  ensure(
    statSync(file, { throwIfNoEntry: false })?.isFile(),
    "ORIGINAL_SOURCE_MISSING",
    `Gebundene Kartenquelle ${source.sourcePath} fehlt.`,
    422,
  );
  ensure(
    createHash("sha256").update(readFileSync(file)).digest("hex") ===
      source.sha256,
    "ORIGINAL_SOURCE_CHANGED",
    `Die Kartenquelle ${source.sourcePath} stimmt nicht mit ihrem SHA-256 überein.`,
    409,
  );
}

/** Turn a verified source manifest into the exact content shown for approval. */
export function originalCardImport(
  payload: Record<string, unknown>,
  repository: string,
) {
  const raw = payload.cards;
  ensure(
    Array.isArray(raw) && raw.length >= 1 && raw.length <= 80,
    "ORIGINAL_IMPORT_CARD_COUNT",
    "Die Importdatei benötigt 1 bis 80 Originalkarten.",
    422,
  );
  const title = textValue(payload.title, "Auftragstitel", 160);
  const brief = textValue(payload.brief, "Umsetzungsauftrag", 12000);
  const production = sourceSetProduction(payload, repository, raw.length);
  const targets: BasicTarget[] = [];
  const sketches: BasicSketch[] = production.cards.map((card, index) => {
    const entry = raw[index] as Record<string, unknown>;
    const file = entry.source as Record<string, unknown> | undefined;
    ensure(
      file &&
        typeof file.sha256 === "string" &&
        /^[a-f0-9]{64}$/.test(file.sha256),
      "ORIGINAL_SOURCE_INVALID",
      `${card.title}: Kartenquelle mit Pfad, Fundstelle und SHA-256 angeben.`,
      422,
    );
    const location = textValue(file.location, "Fundstelle im Original", 500);
    const sourcePath = textValue(
      file.sourcePath,
      "Pfad der Kartenquelle",
      1000,
    );
    verifyOriginalCardSource(repository, { sourcePath, sha256: file.sha256 });
    const characteristics = validateDesignCharacteristics(
      entry.characteristics,
    );
    const { rarity, rulesText } = entry;
    ensure(
      (rarity === "common" || rarity === "uncommon" || rarity === "rare") &&
        typeof rulesText === "string" &&
        rulesText.length <= 8000,
      "ORIGINAL_CARD_TEXT_INVALID",
      `${card.title}: Rarität und Originalregeltext (maximal 8000 Zeichen) angeben.`,
      422,
    );
    const source: Omit<OriginalCardSource, "bindingHash"> = {
      sourcePath,
      sha256: file.sha256,
      location,
      characteristics,
      rarity,
    };
    const bindingHash = hash(JSON.stringify({ card, source, rulesText }));
    targets.push({
      id: card.targetId,
      title: card.title,
      side: card.side,
      cardType: card.cardType,
      sourceHash: bindingHash,
      seed: `${sourcePath}, ${location}. Originalregeltext:
${rulesText}`,
    });
    return {
      targetId: card.targetId,
      side: card.side,
      cardType: card.cardType,
      workingTitle: card.title,
      workingTitleEn: card.title,
      proposedRulesText: rulesText,
      effect: rulesText,
      workingValues: "",
      function: "",
      strengths: "",
      weaknesses: "",
      originalSource: { ...source, bindingHash },
    };
  });
  return { title, brief, production, targets, sketches };
}
