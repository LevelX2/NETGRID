import { existsSync } from "node:fs";
import { readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createRuntimeCardsById } from "../packages/catalog/src/index.ts";
import { format } from "prettier";
import { AGENDA_FRAME_ID } from "./lib/agenda-card-renderer.mjs";

const repoRoot = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "..",
);
const skinRoot = path.join(repoRoot, "data", "card-assets", "localized", "de");
const cardsOutPath = path.join(skinRoot, "cards.de.json");
// The manifest owns the existing illustration bindings and their provenance.
// Titles, rules and printed values always come from the canonical catalog.
const previous = JSON.parse(await readFile(cardsOutPath, "utf8"));
if (!Array.isArray(previous.cards) || previous.cards.length !== 33)
  throw Error(
    "Expected the complete manifest of 33 existing agenda illustrations",
  );
const bindings = new Map(previous.cards.map((card) => [card.printingId, card]));
if (
  bindings.size !== 33 ||
  new Set(previous.cards.map((card) => card.cardId)).size !== 33
)
  throw Error("Duplicate agenda illustration binding in cards.de.json");

const agendas = Object.values(createRuntimeCardsById())
  .filter((card) => card.setId === "originalset-v1" && card.type === "agenda")
  .sort((a, b) => Number(a.collectorNumber) - Number(b.collectorNumber));
if (agendas.length !== 33)
  throw Error(`Expected 33 Originalset agendas, found ${agendas.length}`);
const projectClassLabels = {
  "gray-ops": "Graue Operation",
  "black-ops": "Schwarze Operation",
  research: "Forschung",
  asset: "Anlage",
};
const cards = agendas.map((source) => {
  const binding = bindings.get(source.printingId);
  if (!binding || binding.cardId !== source.catalogCardId)
    throw Error(
      `Missing or mismatched illustration binding: ${source.printingId}`,
    );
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
    throw Error(`Existing agenda illustration missing: ${art}`);
  if (!binding.artPrompt?.trim() || !binding.artGeneration)
    throw Error(`Illustration provenance missing: ${source.printingId}`);
  const classes = source.subtypes.filter(
    (subtype) => projectClassLabels[subtype],
  );
  return {
    ...binding,
    sourceTitle: source.title,
    localizedTitle: german.title,
    frameId: AGENDA_FRAME_ID,
    sourceProjectClass: classes.join("/"),
    sourceProjectClasses: classes,
    sourceSubtypes: source.subtypes,
    localizedProjectClass: classes.length
      ? `Agenda – ${classes.map((subtype) => projectClassLabels[subtype]).join(" / ")}`
      : "Agenda",
    advancementRequirement: source.numeric.advancementRequirement,
    projectPoints: source.numeric.agendaPoints,
    sourceText: source.text,
    localizedRules: [
      {
        type: "paragraph",
        segments: [{ type: "text", text: german.rulesText }],
      },
    ],
    localizedRulesText: german.rulesText,
  };
});

if (process.argv.includes("--check-source")) {
  console.log(
    `Localized agenda sources complete: ${cards.length} canonical German texts and existing illustrations.`,
  );
  process.exit(0);
}
const cardArgument = process.argv.indexOf("--card");
const id = cardArgument < 0 ? null : Number(process.argv[cardArgument + 1]);
if (cardArgument >= 0 && !cards.some((card) => card.cardId === id))
  throw Error(`Unknown agenda definition: ${process.argv[cardArgument + 1]}`);
const out = {
  schemaVersion: "localized-card-skin-v1",
  locale: "de",
  skinId: "de-originalset-agendas",
  status: "complete_originalset_agendas_display_only",
  sourceSetId: "originalset-v1",
  sourceRegistry: "@netgrid/catalog#createRuntimeCardsById",
  scope: {
    cardType: "agenda",
    expectedCount: 33,
    actualCount: cards.length,
    displayOnly: true,
    engineRuleAuthority: false,
  },
  fallbackPolicy: previous.fallbackPolicy,
  notes: [
    "cardId bleibt die Regelidentität; Bilddateien und Bildauflösung verwenden printingId.",
    "Diese Skin-Schicht ist keine Regelautorität und ändert keine LegalActions, Replay-, StateHash-, KI- oder Decklegalitätsdaten.",
    "sourceText ist Originaltext für Nachvollziehbarkeit; lokalisiert gerendert werden nur localizedTitle, localizedProjectClass und localizedRules.",
    "Agenda-Untertypen sind strukturiert als sourceProjectClasses und sichtbar als localizedProjectClass hinterlegt.",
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
