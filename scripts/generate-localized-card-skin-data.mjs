import { existsSync } from "node:fs";
import { readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { format } from "prettier";
import { createRuntimeCardsById } from "../packages/catalog/src/index.ts";
import {
  AGENDA_FRAME_ID,
  UPGRADE_FRAME_ID,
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
const supportedTypes = ["agenda", "upgrade"];
const sources = Object.values(createRuntimeCardsById())
  .filter(
    (card) =>
      card.setId === "originalset-v1" && supportedTypes.includes(card.type),
  )
  .sort((a, b) => Number(a.collectorNumber) - Number(b.collectorNumber));
const sourcesByPrinting = new Map(
  sources.map((card) => [card.printingId, card]),
);
for (const printingId of bindings.keys())
  if (!sourcesByPrinting.has(printingId))
    throw Error(`Unsupported localized printing: ${printingId}`);
const agendas = sources.filter((card) => card.type === "agenda");
if (
  agendas.length !== 33 ||
  agendas.some((card) => !bindings.has(card.printingId))
)
  throw Error(
    "All 33 existing Originalset agendas must retain their illustration binding",
  );
const typeLabels = { agenda: "Agenda", upgrade: "Upgrade" };
const subtypeLabels = {
  "gray-ops": "Graue Operation",
  "black-ops": "Schwarze Operation",
  research: "Forschung",
  asset: "Anlage",
  sysop: "Sysop",
  ambush: "Hinterhalt",
  region: "Region",
  random: "Zufall",
};
const cards = sources
  .filter((source) => bindings.has(source.printingId))
  .map((source) => {
    const binding = bindings.get(source.printingId);
    if (binding.cardId !== source.catalogCardId)
      throw Error(`Mismatched illustration identity: ${source.printingId}`);
    const german = source.localizations?.de;
    if (!german?.title?.trim() || !german.rulesText?.trim())
      throw Error(`Canonical German text missing: ${source.printingId}`);
    const art = `art/${source.printingId}.png`;
    const full = `rendered/full/${source.printingId}.png`;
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
    return {
      cardId: source.catalogCardId,
      printingId: source.printingId,
      sourceTitle: source.title,
      localizedTitle: german.title,
      frameId: source.type === "agenda" ? AGENDA_FRAME_ID : UPGRADE_FRAME_ID,
      type: source.type,
      displayOnly: true,
      sourceSubtypes: source.subtypes,
      localizedTypeLabel: `${typeLabels[source.type]}${labels.length ? ` – ${labels.join(" / ")}` : ""}`,
      advancementRequirement: source.numeric.advancementRequirement,
      agendaPoints: source.numeric.agendaPoints,
      rezCost: source.numeric.rezCost,
      trashCost: source.numeric.trashCost,
      sourceText: source.text,
      localizedRulesText: german.rulesText,
      artPrompt: binding.artPrompt,
      artGeneration: binding.artGeneration,
      art,
      rendered: { full },
    };
  });
if (process.argv.includes("--check-source")) {
  console.log(
    `Localized sources valid: ${cards.length}/${sources.length} Originalset agendas and upgrades, with canonical German text and existing illustrations.`,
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
  skinId: "de-originalset-cards",
  status:
    cards.length === sources.length
      ? "complete_originalset_cards_display_only"
      : "partial_originalset_cards_display_only",
  sourceSetId: "originalset-v1",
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
    displayOnly: true,
    engineRuleAuthority: false,
  },
  fallbackPolicy: previous.fallbackPolicy,
  notes: [
    "cardId bleibt die Regelidentität; Bilddateien und Bildauflösung verwenden printingId.",
    "Diese Skin-Schicht ist keine Regelautorität und ändert keine LegalActions, Replay-, StateHash-, KI- oder Decklegalitätsdaten.",
    "Deutsche Titel, vollständige Regeln, Typen und Werte stammen aus den jeweiligen CardSpecs; Bildbindungen und Herkunft stammen aus diesem Manifest.",
    "Agenden und Upgrades verwenden ihre eigenen Wartungsfenster-Typrahmen. Nicht lokalisierte Originalset-Upgrades bleiben bei ihrer englischen Bildfassung.",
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
