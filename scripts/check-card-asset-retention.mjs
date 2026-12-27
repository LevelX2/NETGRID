#!/usr/bin/env node
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { readCardAssetWorkspace } from "./lib/card-asset-workspace.mjs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { validateFullCardImage } from "../packages/card-images/src/full-card-encoding.ts";
import {
  AGENDA_FRAME_ID,
  UPGRADE_FRAME_ID,
  ICE_FRAME_ID,
  NODE_FRAME_ID,
  OPERATION_FRAME_ID,
} from "./lib/corp-card-renderer.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const skinRoot = path.join(root, "data", "card-assets", "localized", "de");
const manifestPath = path.join(skinRoot, "cards.de.json");
const manifest = JSON.parse(readFileSync(manifestPath, "utf8"));
const findings = [];
const workspace = readCardAssetWorkspace({ root });
let fullBytes = 0;
const printingIds = new Set();
const cardIds = new Set();

if (manifest.sourceRegistry !== "@netgrid/catalog#createRuntimeCardsById") {
  findings.push(
    "localized manifest sourceRegistry is not the CardSpec-backed catalog",
  );
}

const agendas = (manifest.cards ?? []).filter((card) => card.type === "agenda");
const upgrades = (manifest.cards ?? []).filter(
  (card) => card.type === "upgrade",
);
const ice = (manifest.cards ?? []).filter((card) => card.type === "ice");
const nodes = (manifest.cards ?? []).filter((card) => card.type === "asset");
const operations = (manifest.cards ?? []).filter(
  (card) => card.type === "operation",
);
if (
  agendas.length !== 47 ||
  upgrades.length !== 44 ||
  ice.length !== 106 ||
  nodes.length !== 56 ||
  operations.length !== 38 ||
  manifest.cards?.length !== 291
)
  findings.push(
    "Erwartet werden alle 47 Agenden, 44 Upgrades, 38 Operations, 56 Nodes und 106 ICE aus Originalset, Proteus und Classic",
  );
if (
  manifest.scope?.actualCount !== manifest.cards?.length ||
  manifest.scope?.expectedCount !== 291 ||
  manifest.scope?.counts?.agenda?.expected !== 47 ||
  manifest.scope?.counts?.agenda?.actual !== agendas.length ||
  manifest.scope?.counts?.upgrade?.expected !== 44 ||
  manifest.scope?.counts?.upgrade?.actual !== upgrades.length ||
  manifest.scope?.counts?.ice?.actual !== ice.length ||
  manifest.scope?.counts?.ice?.expected !== 106 ||
  manifest.scope?.counts?.asset?.expected !== 56 ||
  manifest.scope?.counts?.asset?.actual !== nodes.length ||
  manifest.scope?.counts?.operation?.expected !== 38 ||
  manifest.scope?.counts?.operation?.actual !== operations.length
)
  findings.push("Manifestumfang stimmt nicht mit den Bildbindungen überein");
if (manifest.status !== "complete_localized_cards_display_only")
  findings.push("Manifeststatus passt nicht zum lokalisierten Bildbestand");
const expectedSets = { "originalset-v1": 187, proteus: 77, classic: 27 };
if (
  JSON.stringify(manifest.sourceSetIds) !==
  JSON.stringify(Object.keys(expectedSets))
)
  findings.push("Manifest führt nicht die drei gebundenen Quellsets");
for (const [setId, expected] of Object.entries(expectedSets)) {
  const actual = manifest.cards.filter(
    (card) => card.sourceSetId === setId,
  ).length;
  if (
    actual !== expected ||
    manifest.scope?.sets?.[setId]?.expected !== expected ||
    manifest.scope?.sets?.[setId]?.actual !== actual
  )
    findings.push(`${setId}: Umfang oder Setbindung stimmt nicht`);
}

for (const card of manifest.cards ?? []) {
  if (!["originalset-v1", "proteus", "classic"].includes(card.sourceSetId))
    findings.push(`${card.cardId}: unzulässige Setbindung`);
  const expectedFrame = {
    agenda: AGENDA_FRAME_ID,
    upgrade: UPGRADE_FRAME_ID,
    ice: ICE_FRAME_ID,
    asset: NODE_FRAME_ID,
    operation: OPERATION_FRAME_ID,
  }[card.type];
  if (!expectedFrame || card.frameId !== expectedFrame)
    findings.push(`${card.cardId}: falscher Typrahmen ${card.frameId}`);
  if (
    card.type === "operation" &&
    card.playCost !== "X" &&
    (!Number.isSafeInteger(card.playCost) || card.playCost < 0)
  )
    findings.push(`${card.cardId}: gedruckte Operationskosten fehlen`);
  if (
    card.type === "ice" &&
    (!["wall", "code_gate", "sentry"].includes(card.frameSubtype) ||
      (!(Number.isSafeInteger(card.strength) && card.strength >= 0) &&
        !(card.strength === "X" && card.strengthModel?.kind === "paid_x")))
  )
    findings.push(`${card.cardId}: ICE-Profil oder gedruckte Stärke fehlt`);
  if (
    !card.localizedTitle?.trim() ||
    !card.localizedRulesText?.trim() ||
    !card.localizedTypeLabel?.trim()
  )
    findings.push(`${card.cardId}: deutsche Kartenbeschriftung fehlt`);
  if (
    !Number.isSafeInteger(card.cardId) ||
    card.cardId <= 0 ||
    cardIds.has(card.cardId)
  )
    findings.push(`${card.cardId}: ungueltige oder doppelte Definitions-ID`);
  cardIds.add(card.cardId);
  if (typeof card.printingId !== "string" || card.printingId.length === 0) {
    findings.push(`${card.cardId}: printingId fehlt`);
  } else if (printingIds.has(card.printingId)) {
    findings.push(`${card.cardId}: doppelte printingId ${card.printingId}`);
  } else {
    printingIds.add(card.printingId);
  }
  const renderedKeys = Object.keys(card.rendered ?? {});
  if (
    renderedKeys.sort().join(",") !== "full,fullByteSize,fullSha256" ||
    typeof card.rendered.full !== "string"
  ) {
    findings.push(
      `${card.cardId}: rendered muss genau full, fullByteSize und fullSha256 enthalten`,
    );
    continue;
  }
  if (
    !card.rendered.full.startsWith("rendered/full/") ||
    card.rendered.full !== `rendered/full/${card.printingId}.webp`
  ) {
    findings.push(
      `${card.cardId}: unsicherer oder unerwarteter Full-Pfad ${card.rendered.full}`,
    );
    continue;
  }
  try {
    const { bytes } = workspace.resolveGameImage({
      printingId: card.printingId,
      language: "de",
      logicalPath: "de/" + card.rendered.full,
      sha256: card.rendered.fullSha256,
      byteSize: card.rendered.fullByteSize,
    });
    await validateFullCardImage(bytes, card.rendered.full);
    fullBytes += bytes.length;
  } catch (error) {
    findings.push(card.cardId + ": " + error.message);
  }
  if (card.art !== `art/${card.printingId}.png`)
    findings.push(
      `${card.cardId}: Art-Pfad ist nicht aus printingId abgeleitet`,
    );
  try {
    workspace.resolveProductionImage({
      printingId: card.printingId,
      role: "art",
      sourcePath: "data/card-assets/localized/de/" + card.art,
      sha256: card.artGeneration?.sha256,
    });
  } catch (error) {
    findings.push(card.cardId + ": " + error.message);
  }
}

const trackedRenderedFiles = execFileSync(
  "git",
  ["ls-files", "data/card-assets/localized/de/rendered"],
  { cwd: root, encoding: "utf8" },
)
  .split(/\r?\n/)
  .filter(Boolean);
for (const file of trackedRenderedFiles) {
  findings.push(`${file}: versionierte Kartenausgabe`);
}

if (findings.length > 0) {
  console.error("CARD_ASSET_RETENTION FAIL");
  for (const finding of findings) console.error(`- ${finding}`);
  process.exitCode = 1;
} else {
  console.log(
    `CARD_ASSET_RETENTION OK cards=${manifest.cards.length} fullMb=${(fullBytes / 1024 / 1024).toFixed(1)}`,
  );
}
