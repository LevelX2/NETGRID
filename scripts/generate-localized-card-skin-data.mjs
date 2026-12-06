import { existsSync } from "node:fs";
import { readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { format } from "prettier";
import { createRuntimeCardsById } from "../packages/catalog/src/index.ts";
import { getPublicCardView } from "../packages/cards/src/server/index.ts";
import {
  AGENDA_FRAME_ID,
  UPGRADE_FRAME_ID,
  ICE_FRAME_ID,
  NODE_FRAME_ID,
  OPERATION_FRAME_ID,
} from "./lib/corp-card-renderer.mjs";

const repoRoot = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "..",
);
const skinRoot = path.join(repoRoot, "data", "card-assets", "localized", "de");
const cardsOutPath = path.join(skinRoot, "cards.de.json");
// The manifest owns existing illustration bindings and provenance. CardSpecs
// own localized titles, complete rules, types and printed values.
const previous = JSON.parse(await readFile(cardsOutPath, "utf8"));
if (!Array.isArray(previous.cards) || previous.cards.length < 33)
  throw Error(
    "Expected the complete existing agenda collection and any authored upgrades",
  );
const bindings = new Map(previous.cards.map((card) => [card.printingId, card]));
if (
  bindings.size !== previous.cards.length ||
  new Set(previous.cards.map((card) => card.cardId)).size !==
    previous.cards.length
)
  throw Error("Duplicate localized illustration binding in cards.de.json");
const supportedTypes = ["agenda", "upgrade", "ice", "asset", "operation"];
const sourceSetTypes = {
  "originalset-v1": supportedTypes,
  proteus: supportedTypes,
  classic: supportedTypes,
};
const sourceSetIds = Object.keys(sourceSetTypes);
function collectorOrdinal(card) {
  const match = /^(?:[PC])?(\d+)$/u.exec(card.collectorNumber);
  if (!match)
    throw Error(
      `Invalid collector number: ${card.printingId}: ${card.collectorNumber}`,
    );
  return Number(match[1]);
}
const sources = Object.values(createRuntimeCardsById())
  .filter((card) => sourceSetTypes[card.setId]?.includes(card.type))
  .sort(
    (a, b) =>
      sourceSetIds.indexOf(a.setId) - sourceSetIds.indexOf(b.setId) ||
      collectorOrdinal(a) - collectorOrdinal(b),
  );
const sourcesByPrinting = new Map(
  sources.map((card) => [card.printingId, card]),
);
for (const printingId of bindings.keys())
  if (!sourcesByPrinting.has(printingId))
    throw Error(`Unsupported localized printing: ${printingId}`);
const agendas = sources.filter(
  (card) => card.type === "agenda" && card.setId === "originalset-v1",
);
if (
  agendas.length !== 33 ||
  agendas.some((card) => !bindings.has(card.printingId))
)
  throw Error(
    "All 33 existing Originalset agendas must retain their illustration binding",
  );
const typeLabels = {
  agenda: "Agenda",
  upgrade: "Upgrade",
  ice: "Ice",
  asset: "Node",
  operation: "Operation",
};
const frameIds = {
  agenda: AGENDA_FRAME_ID,
  upgrade: UPGRADE_FRAME_ID,
  ice: ICE_FRAME_ID,
  asset: NODE_FRAME_ID,
  operation: OPERATION_FRAME_ID,
};
const iceKinds = {
  wall: "wall",
  "code gate": "code_gate",
  code_gate: "code_gate",
  sentry: "sentry",
};
const subtypeLabels = {
  "gray-ops": "Graue Operation",
  "black-ops": "Schwarze Operation",
  bad_publicity: "Schlechte Publicity",
  research: "Forschung",
  asset: "Anlage",
  sysop: "Sysop",
  ambush: "Hinterhalt",
  region: "Region",
  random: "Zufall",
  wall: "Wall",
  "code gate": "Code Gate",
  sentry: "Sentry",
  flatline: "Flatline",
  killer: "Killer",
  ap: "AP",
  hellbolt: "Hellbolt",
  watchdog: "Watchdog",
  "black ice": "Black ICE",
  hellhound: "Hellhound",
  firestarter: "Firestarter",
  ice: "ICE",
  zombie: "Zombie",
  black_ice: "Black ICE",
  code_gate: "Code Gate",
  brainwipe: "Brainwipe",
  "pit bull": "Pit Bull",
  bloodhound: "Bloodhound",
  sword: "Sword",
  DecKrash: "DecKrash",
  deckrash: "DecKrash",
  stun: "Stun",
  knockout: "Knockout",
  sleepy: "Sleepy",
  deflector: "Deflector",
  transactions: "Transaktionen",
  advertisement: "Werbung",
  ai: "KI",
  "gray ops": "Graue Operation",
  gray_ops: "Graue Operation",
  "black ops": "Schwarze Operation",
  black_ops: "Schwarze Operation",
  node: "Node",
  virus: "Virus",
  unique: "Einzigartig",
  double: "Doppeloperation",
};
function printedIceStrength(source) {
  if (
    source.strengthModel?.kind === "fixed" &&
    Number.isSafeInteger(source.numeric.strength) &&
    source.numeric.strength >= 0
  )
    return source.numeric.strength;
  if (source.strengthModel?.kind === "paid_x") return "X";
  throw Error(
    `Missing or unsupported printed ICE strength: ${source.printingId}`,
  );
}
function printedOperationCost(source) {
  if (
    source.playCost?.kind === "fixed" &&
    Number.isSafeInteger(source.playCost.credits) &&
    source.playCost.credits >= 0 &&
    source.numeric.cost === source.playCost.credits
  )
    return source.playCost.credits;
  if (
    source.playCost?.kind === "variable_x" &&
    [0, 1].includes(source.playCost.minimumX) &&
    source.playCost.creditsPerX === 1 &&
    source.playCost.maximumX?.kind === "context" &&
    source.numeric.cost === null
  )
    return "X";
  throw Error(
    `Missing or unsupported printed operation cost: ${source.printingId}`,
  );
}
const cards = sources
  .filter((source) => bindings.has(source.printingId))
  .map((source) => {
    const binding = bindings.get(source.printingId);
    if (binding.cardId !== source.catalogCardId)
      throw Error(`Mismatched illustration identity: ${source.printingId}`);
    const german = getPublicCardView(source.catalogCardId)?.localizations?.de;
    if (!german?.title?.trim() || !german.rulesText?.trim())
      throw Error(`Canonical German text missing: ${source.printingId}`);
    const art = `art/${source.printingId}.png`;
    const full = `rendered/full/${source.printingId}.webp`;
    if (binding.art !== art || binding.rendered?.full !== full)
      throw Error(
        `Invalid illustration or full-image path: ${source.printingId}`,
      );
    if (!existsSync(path.join(skinRoot, art)))
      throw Error(`Existing illustration missing: ${art}`);
    if (!binding.artPrompt?.trim() || !binding.artGeneration)
      throw Error(`Illustration provenance missing: ${source.printingId}`);
    for (const subtype of source.subtypes)
      if (!subtypeLabels[subtype])
        throw Error(
          `Missing German subtype label: ${source.printingId}: ${subtype}`,
        );
    const labels = source.subtypes.map((subtype) => subtypeLabels[subtype]);
    const kinds = source.subtypes.filter((subtype) =>
      Object.hasOwn(iceKinds, subtype),
    );
    if (source.type === "ice" && kinds.length !== 1)
      throw Error(
        `Missing or ambiguous ICE frame subtype: ${source.printingId}`,
      );
    const orderedLabels =
      source.type === "ice"
        ? [
            subtypeLabels[kinds[0]],
            ...source.subtypes
              .filter((subtype) => subtype !== kinds[0] && subtype !== "ice")
              .map((subtype) => subtypeLabels[subtype]),
          ]
        : source.type === "asset"
          ? source.subtypes
              .filter((subtype) => subtype !== "node")
              .map((subtype) => subtypeLabels[subtype])
          : labels;
    return {
      cardId: source.catalogCardId,
      printingId: source.printingId,
      sourceSetId: source.setId,
      collectorNumber: source.collectorNumber,
      sourceTitle: source.title,
      localizedTitle: german.title,
      frameId: frameIds[source.type],
      type: source.type,
      displayOnly: true,
      sourceSubtypes: source.subtypes,
      localizedTypeLabel: `${typeLabels[source.type]}${source.type === "ice" ? "-" : orderedLabels.length ? " – " : ""}${orderedLabels.join(" / ")}`,
      ...(source.type === "ice"
        ? {
            frameSubtype: iceKinds[kinds[0]],
            strength: printedIceStrength(source),
            strengthModel: source.strengthModel,
          }
        : {}),
      advancementRequirement: source.numeric.advancementRequirement,
      agendaPoints: source.numeric.agendaPoints,
      rezCost: source.numeric.rezCost,
      trashCost: source.numeric.trashCost,
      ...(source.type === "operation"
        ? { playCost: printedOperationCost(source) }
        : {}),
      sourceText: source.text,
      localizedRulesText: german.rulesText,
      ...(german.flavorText !== undefined
        ? { localizedFlavorText: german.flavorText }
        : {}),
      artPrompt: binding.artPrompt,
      artGeneration: binding.artGeneration,
      art,
      rendered: { full },
    };
  });
if (process.argv.includes("--check-source")) {
  console.log(
    `Localized sources valid: ${cards.length}/${sources.length} Corp cards from Originalset, Proteus and Classic, with canonical German text and existing illustrations.`,
  );
  process.exit(0);
}
const index = process.argv.indexOf("--card");
const id = index < 0 ? null : Number(process.argv[index + 1]);
if (index >= 0 && !cards.some((card) => card.cardId === id))
  throw Error(`Unknown localized card definition: ${process.argv[index + 1]}`);
const out = {
  schemaVersion: "localized-card-skin-v1",
  locale: "de",
  skinId: "de-corp-cards",
  status:
    cards.length === sources.length
      ? "complete_localized_cards_display_only"
      : "partial_localized_cards_display_only",
  sourceSetIds,
  sourceRegistry: "@netgrid/catalog#createRuntimeCardsById",
  scope: {
    cardTypes: supportedTypes,
    expectedCount: sources.length,
    actualCount: cards.length,
    counts: Object.fromEntries(
      supportedTypes.map((type) => [
        type,
        {
          expected: sources.filter((card) => card.type === type).length,
          actual: cards.filter((card) => card.type === type).length,
        },
      ]),
    ),
    sets: Object.fromEntries(
      sourceSetIds.map((setId) => [
        setId,
        {
          expected: sources.filter((card) => card.setId === setId).length,
          actual: cards.filter((card) => card.sourceSetId === setId).length,
        },
      ]),
    ),
    displayOnly: true,
    engineRuleAuthority: false,
  },
  fallbackPolicy: previous.fallbackPolicy,
  notes: [
    "cardId bleibt die Regelidentität; Bilddateien und Bildauflösung verwenden printingId.",
    "Diese Skin-Schicht ist keine Regelautorität und ändert keine LegalActions, Replay-, StateHash-, KI- oder Decklegalitätsdaten.",
    "Deutsche Titel, vollständige Regeln, Typen und Werte stammen aus den jeweiligen CardSpecs; Bildbindungen und Herkunft stammen aus diesem Manifest.",
    "Agenden, Upgrades, ICE, Nodes und Operations verwenden ihre gemeinsamen Typrahmen. Der kanonische Kartentyp asset wird als Node gesetzt. ICE-Profile werden aus den strukturierten Untertypen gewählt; fehlende deutsche Bilder folgen der bestehenden englischen Anzeige.",
  ],
  cards:
    id === null
      ? cards
      : previous.cards.map((card) =>
          card.cardId === id
            ? cards.find((updated) => updated.cardId === id)
            : card,
        ),
};
await writeFile(
  cardsOutPath,
  await format(JSON.stringify(out), { parser: "json" }),
  "utf8",
);
console.log(
  `Wrote ${path.relative(repoRoot, cardsOutPath)} with ${out.cards.length} cards.`,
);
