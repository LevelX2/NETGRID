import { layoutCardFaces } from "../../../scripts/lib/card-face-layout.mjs";
import { readFile, writeFile, mkdir, rename, rm } from "node:fs/promises";
import path from "node:path";
import { pathToFileURL, fileURLToPath } from "node:url";
import { createHash, randomUUID } from "node:crypto";
import { chromium } from "@playwright/test";
import { tsImport } from "tsx/esm/api";
import {
  regionRuleNote,
  ruleTextGroups,
} from "../../../scripts/lib/card-rule-symbols.mjs";
import { runnerConsoleKindForCardSpec } from "../../../scripts/lib/runner-card-frame.mjs";
import {
  chrysalidImageLanguages,
  normalCardImageImplementations,
} from "../src/normal-card-implementations.ts";
import { readPrintedCardSpecBinding } from "../src/reference-cards.ts";
import {
  studioAssetWorkspace,
  studioRenderDirectory,
  studioPreviewPath,
  studioNormalFacesPath,
  studioProductionImage,
  studioSelectedCrop,
  studioPreservedUpper,
  studioProductionSourcePath,
  studioArtManifest,
  studioGeneratedFile,
  studioPreserveUpperPixels,
} from "../src/asset-workspace.ts";
import {
  readAuthoringCatalog,
  renderingSourcePaths,
} from "../src/authoring-sources.ts";

const repository = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "../../..",
);
const authoringCatalog = readAuthoringCatalog(repository);
const option = (name, fallback) => {
  const at = process.argv.indexOf(name);
  return at < 0 ? fallback : process.argv[at + 1];
};
async function readSnapshot() {
  const file = option("--snapshot", null);
  if (file) return JSON.parse(await readFile(path.resolve(file), "utf8"));
  const origin = option("--studio-url", "http://127.0.0.1:4891");
  const session = await fetch(new URL("/api/session", origin));
  if (!session.ok)
    throw Error(`Studio session could not be read: ${session.status}`);
  const cookie = session.headers.get("set-cookie")?.split(";")[0];
  if (!cookie)
    throw Error("Studio did not issue its normal read session cookie.");
  const state = await fetch(new URL("/api/state", origin), {
    headers: { cookie },
  });
  if (!state.ok)
    throw Error(`Canonical Studio state could not be read: ${state.status}`);
  return state.json();
}
if (
  studioAssetWorkspace(repository).mode !== "git" &&
  !option("--snapshot", null)
)
  throw Error(
    "STUDIO_DRAFT_SNAPSHOT_REQUIRED: use an explicit local workspace snapshot",
  );
const snapshot = await readSnapshot();
const setId = option("--set-id", "maintenance-window");
const setTitles = {
  "maintenance-window": {
    de: "WARTUNGSFENSTER",
    en: "MAINTENANCE WINDOW",
    fr: "FENÊTRE DE MAINTENANCE",
  },
  "chrysalid-matrix": { de: "CHRYSALID MATRIX", en: "CHRYSALID MATRIX" },
}[setId];
if (!setTitles)
  throw Error(`Unsupported set for the shared Studio renderer: ${setId}`);
const selectedLocale = option("--locale", null);
if (selectedLocale !== null && !["de", "en", "fr"].includes(selectedLocale))
  throw Error(`Unsupported card language: ${selectedLocale}`);
const { maintenanceWindowGermanCardTerms } = await tsImport(
  pathToFileURL(
    path.join(
      snapshot.sourceRepository,
      "packages/shared/src/maintenance-window-german-terms.ts",
    ),
  ).href,
  import.meta.url,
);
const framesFile = path.resolve(
  option(
    "--frames-source",
    path.join(snapshot.sourceRepository, authoringCatalog.rendering.frames),
  ),
);
const artDirectory = path.resolve(
  option(
    "--art-directory",
    path.join(repository, authoringCatalog.rendering.artworkDirectory),
  ),
);
const measureOnly = process.argv.includes("--measure-only");
const normalCardImages = process.argv.includes("--normal-card-images");
const assetWorkspace = studioAssetWorkspace(snapshot.sourceRepository);
const output = studioRenderDirectory(
  assetWorkspace,
  normalCardImages ? studioNormalFacesPath : studioPreviewPath,
  path.join(repository, "data/local/set-design-studio/card-previews"),
  option("--output", undefined),
);
if (
  assetWorkspace.mode !== "git" &&
  path.resolve(snapshot.sourceRepository) !== repository
)
  throw Error("Renderer checkout must match the selected asset workspace.");
const requireMaintenanceImpact = process.argv.includes(
  "--require-impact-title",
);
if (
  requireMaintenanceImpact &&
  (!normalCardImages || setId !== "maintenance-window")
)
  throw Error(
    "--require-impact-title requires normal Wartungsfenster card images.",
  );
const {
  FAMILIES,
  WIDTH,
  HEIGHT,
  geometry,
  normalCardGeometry,
  cardSvg,
  illustrationBox,
} = await import(pathToFileURL(framesFile).href);
if (WIDTH !== 756 || HEIGHT !== 1056 || FAMILIES.length !== 10)
  throw Error(
    "The expected ten existing 63×88 mm frame profiles are required.",
  );
const sha = (bytes) => createHash("sha256").update(bytes).digest("hex");
async function writeRender(name, bytes) {
  const file = studioGeneratedFile(assetWorkspace, output, name);
  if (assetWorkspace.mode === "git") return writeFile(file, bytes);
  const temporary = studioGeneratedFile(
    assetWorkspace,
    output,
    `${name}.${randomUUID()}.next`,
  );
  try {
    await writeFile(temporary, bytes, { flag: "wx" });
    await rename(temporary, file);
  } finally {
    await rm(temporary, { force: true });
  }
}
const originals = JSON.parse(
  await readFile(
    studioArtManifest(
      assetWorkspace,
      repository,
      artDirectory,
      "manifest.json",
    ),
    "utf8",
  ),
);
const variants =
  setId === "maintenance-window"
    ? JSON.parse(
        await readFile(
          studioArtManifest(
            assetWorkspace,
            repository,
            artDirectory,
            "type-variants/manifest.json",
          ),
          "utf8",
        ),
      )
    : { assets: [] };
const selectedCardId = option("--card-id", null);
const revisions = snapshot.setProject?.artifacts.filter(
  (revision) =>
    revision.content.kind === "card" &&
    (selectedCardId === null || revision.artifactId === selectedCardId),
);
if (!revisions?.length)
  throw Error(
    selectedCardId === null
      ? "The current canonical card draft is required."
      : `Requested card is not registered: ${selectedCardId}`,
  );
const printedSources = normalCardImages
  ? new Map(
      normalCardImageImplementations(
        snapshot.sourceRepository,
        revisions,
        setId,
      ).map((record) => [record.cardId, record]),
    )
  : null;
const familyFor = (card) =>
  card.cardType === "asset"
    ? "node"
    : card.cardType === "event"
      ? "prep"
      : card.cardType === "program" &&
          card.characteristics.subtypes.includes("icebreaker")
        ? "icebreaker"
        : card.cardType;
const isMaintenanceWindow = setId === "maintenance-window";
const labels = {
  fr: {
    agenda: "Agenda",
    ice: "Glace",
    node: "Node",
    upgrade: "Extension",
    operation: "Opération",
    program: "Programme",
    icebreaker: "Programme – Brise-glace",
    hardware: "Matériel",
    resource: "Ressource",
    prep: "Préparation",
  },
  de: {
    agenda: "Agenda",
    ice: "ICE",
    node: isMaintenanceWindow
      ? maintenanceWindowGermanCardTerms.type.asset
      : "Node",
    upgrade: "Upgrade",
    operation: "Operation",
    program: "Programm",
    icebreaker: isMaintenanceWindow
      ? `Programm – ${maintenanceWindowGermanCardTerms.subtype.icebreaker}`
      : "Programm – Icebreaker",
    hardware: "Hardware",
    resource: "Ressource",
    prep: isMaintenanceWindow
      ? maintenanceWindowGermanCardTerms.type.event
      : "Prep",
  },
  en: {
    agenda: "Agenda",
    ice: "ICE",
    node: "Node",
    upgrade: "Upgrade",
    operation: "Operation",
    program: "Program",
    icebreaker: "Program – Icebreaker",
    hardware: "Hardware",
    resource: "Resource",
    prep: "Prep",
  },
};
const subtypeLabels = {
  access_control: { de: "Zugriffsschutz", en: "Access Control" },
  bad_publicity: { de: "Schlechte Publicity", en: "Bad Publicity" },
  control_system: { de: "Leittechnik", en: "Control System" },
  asset: { de: "Anlage", en: "Asset" },
  black_ops: { de: "Schwarze Operation", en: "Black Ops" },
  gray_ops: { de: "Graue Operation", en: "Gray Ops" },
  base_link: { de: "Basislink", en: "Base Link" },
  position: "Position",
  sword: "Sword",
  unique: { de: "Einzigartig", en: "Unique" },
  research: { de: "Forschung", en: "Research" },
  chip: "Chip",
  "base link": { de: "Basislink", en: "Base Link" },
  sabotage: "Sabotage",
  double: { de: "Doppel", en: "Double" },
  cybernetics: { de: "Cybernetik", en: "Cybernetics" },
  deflector: "Deflector",
  transactions: { de: "Transaktionen", en: "Transactions" },
  ambush: { de: "Hinterhalt", en: "Ambush" },
  sysop: "Sysop",
  region: "Region",
  virus: "Virus",
  code_gate: "Code Gate",
  sentry: "Sentry",
  wall: "Wall",
  random: { de: "Zufall", en: "Random" },
  x: "X",
  ap: "AP",
  ai: { de: "KI", en: "AI" },
  killer: "Killer",
  bloodhound: "Bloodhound",
  worm: "Worm",
  fracter: "Fracter",
  decoder: "Decoder",
  detection: "Detection",
  connection: { de: "Kontakt", en: "Connection" },
  hidden: { de: "Verdeckt", en: "Hidden" },
  deck: "Deck",
  stealth: { de: "Tarnung", en: "Stealth" },
};
const frenchSubtypes = JSON.parse(
  await readFile(
    path.join(snapshot.sourceRepository, "apps/web/messages/fr.json"),
    "utf8",
  ),
).Cards.classification.subtype;
const subtypeLabel = (value, locale) => {
  if (locale === "fr") {
    const key = value.toLowerCase().replace(/[ -]/gu, "_");
    if (!Object.hasOwn(frenchSubtypes, key) || !frenchSubtypes[key])
      throw Error(`Missing explicit subtype label: ${value}/fr`);
    return frenchSubtypes[key];
  }
  if (value === "gray-ops" || value === "gray ops") value = "gray_ops";
  if (setId === "chrysalid-matrix" && locale === "de") {
    if (value === "detection") return "Erkennung";
    if (value === "base_link" || value === "base link") return "Basis-Link";
    if (value === "cybernetics") return "Kybernetik";
  }
  if (
    isMaintenanceWindow &&
    locale === "de" &&
    Object.hasOwn(maintenanceWindowGermanCardTerms.subtype, value)
  ) {
    return maintenanceWindowGermanCardTerms.subtype[value];
  }
  if (!Object.hasOwn(subtypeLabels, value))
    throw Error(`Missing explicit subtype label: ${value}`);
  const label = subtypeLabels[value];
  if (typeof label === "string") return label;
  if (!Object.hasOwn(label, locale))
    throw Error(`Missing explicit subtype label: ${value}/${locale}`);
  return label[locale];
};
const cmLanguages =
  normalCardImages && setId === "chrysalid-matrix"
    ? chrysalidImageLanguages(snapshot.sourceRepository)
    : null;
const cards = [];
for (const revision of revisions) {
  const registration = printedSources?.get(revision.artifactId);
  let content = revision.content;
  let printedCollectorNumber = null;
  let consoleKind;
  let encounterFrame;
  if (normalCardImages) {
    if (
      !registration ||
      (registration.source === "studio" && !registration.matchesStudioReference)
    )
      throw Error(
        `Missing registered printed card binding: ${revision.artifactId}`,
      );
    const spec = await readFile(
      path.join(snapshot.sourceRepository, registration.specPath),
      "utf8",
    );
    if (sha(spec) !== registration.specSHA256)
      throw Error(
        `Printed card source changed during rendering: ${revision.artifactId}`,
      );
    const printed = readPrintedCardSpecBinding(
      spec,
      registration.specPath,
      setId,
    );
    const variableIce =
      printed.cardType === "ice" &&
      printed.characteristics.subtypes.includes("x");
    if (printed.cardType === "program" || variableIce) {
      const { cardSpec } = await tsImport(
        pathToFileURL(
          path.join(snapshot.sourceRepository, registration.specPath),
        ).href,
        import.meta.url,
      );
      if (
        cardSpec?.identity?.cardDefinitionId !== registration.cardDefinitionId
      )
        throw Error(
          `Native frame profile CardSpec binding differs: ${revision.artifactId}`,
        );
      if (variableIce) {
        const encounter = cardSpec.engine.iceEncounter;
        if (encounter?.kind !== "roll_die_set_ice_subtype")
          throw Error(`Missing variable ICE profile: ${revision.artifactId}`);
        encounterFrame = encounter.defaultSubtype;
      } else {
        consoleKind = runnerConsoleKindForCardSpec(cardSpec);
      }
    }
    const printings = printed.printings.filter(
      (printing) => printing.setId === registration.setId,
    );
    if (printings.length !== 1 || !printings[0].collectorNumber?.trim())
      throw Error(
        `Missing or ambiguous printed collector number: ${revision.artifactId}`,
      );
    printedCollectorNumber = printings[0].collectorNumber;
    // Studio revisions identify the own illustration's origin. Normal faces
    // print the current CardSpec, including later editorial corrections.
    content = {
      ...content,
      ...(registration.source === "card-spec"
        ? { slotId: printedCollectorNumber.toLowerCase() }
        : {}),
      side: printed.side,
      cardType: printed.cardType,
      characteristics: printed.characteristics,
      texts: printed.texts,
    };
  }
  if (typeof content.slotId !== "string" || !content.slotId.trim())
    throw Error(`Missing layout slot for ${revision.artifactId}`);
  const header = content.characteristics,
    family = familyFor(content);
  if (!FAMILIES.includes(family))
    throw Error(`No original type frame for ${content.slotId}: ${family}`);
  // Unimplemented studio drafts intentionally use the neutral blueprint console.
  // Normal card production above requires the native CardSpec target profile.
  if (!normalCardImages && family === "icebreaker") consoleKind = "universal";
  if (!normalCardImages && family === "program") consoleKind = "program";
  const iceKinds = header.subtypes.filter((type) =>
    ["wall", "code_gate", "sentry"].includes(type),
  );
  // X remains printed as X. Only the frame uses the pre-encounter subtype.
  if (encounterFrame) iceKinds.push(encounterFrame);
  if (family === "ice" && iceKinds.length !== 1)
    throw Error(`Missing or ambiguous ICE frame subtype: ${content.slotId}`);
  for (const locale of selectedLocale === null
    ? (cmLanguages ?? ["de", "en", ...(content.texts.fr ? ["fr"] : [])])
    : [selectedLocale]) {
    const text = content.texts[locale];
    if (!text || text.subtitle !== null)
      throw Error(
        `Missing locale or unsupported explicit subtitle for ${content.slotId}/${locale}`,
      );
    let typeLabel =
      family === "ice"
        ? locale === "fr"
          ? "Glace"
          : "Ice"
        : labels[locale][family];
    const extraSubtypes = header.subtypes.filter(
      (subtype) =>
        !(family === "icebreaker" && subtype === "icebreaker") &&
        !(family === "node" && subtype === "node") &&
        !(header.unique && subtype === "unique"),
    );
    if (extraSubtypes.length)
      typeLabel += `${family === "ice" ? "-" : " – "}${extraSubtypes.map((subtype) => subtypeLabel(subtype, locale)).join(" / ")}`;
    if (["program", "icebreaker"].includes(family))
      typeLabel += ` – ${header.memoryCost} MU`;
    if (header.unique)
      typeLabel += locale === "de" ? " – Einzigartig" : " – Unique";
    const cost =
      family === "agenda"
        ? header.advancementRequirement
        : ["ice", "node", "upgrade"].includes(family)
          ? header.rezCost
          : ["operation", "prep"].includes(family)
            ? header.playCost
            : header.installCost;
    if (cost === null) throw Error(`Missing printed cost ${content.slotId}`);
    if (header.strength && header.strength.kind !== "fixed")
      throw Error(`Unsupported printed strength ${content.slotId}`);
    cards.push({
      id: `${content.slotId}-${locale}`,
      cardId: revision.artifactId,
      artifactRevisionId: revision.id,
      artifactHash: revision.hash,
      locale,
      unique: header.unique,
      ...(normalCardImages
        ? {
            printedSpecSHA256: registration.specSHA256,
            printingId: registration.printingId,
            footer: `${setTitles[locale]} / ${printedCollectorNumber}`,
          }
        : setId === "chrysalid-matrix"
          ? {
              footer: `${setTitles[locale]} / ${content.slotId.toUpperCase()} / ${locale === "de" ? "STUDIOFASSUNG" : "STUDIO EDITION"}`,
            }
          : {}),
      title: text.title,
      subtitle: text.subtitle,
      family,
      ...(consoleKind ? { consoleKind } : {}),
      ...(family === "ice" ? { iceKind: iceKinds[0] } : {}),
      side: content.side,
      cost,
      costLabel:
        family === "agenda"
          ? "ADV"
          : ["ice", "node", "upgrade"].includes(family)
            ? "REZ"
            : ["operation", "prep"].includes(family)
              ? locale === "de"
                ? "KOSTEN"
                : "COST"
              : setId === "chrysalid-matrix" && locale === "de"
                ? "KOSTEN"
                : "INSTALL",
      strength:
        header.strength?.kind === "fixed" ? header.strength.value : null,
      points: header.agendaPoints,
      trash: header.trashCost,
      typeLabel,
      paragraphs: text.rulesText
        .split(/\n\s*\n/)
        .map((paragraph) => paragraph.replace(/\n/g, " ")),
      rulesText: text.rulesText,
      ...(family === "upgrade"
        ? {
            ruleNote: regionRuleNote(
              header.subtypes,
              text.rulesText,
              `${content.slotId}-${locale}`,
            ),
          }
        : {}),
      ...(text.flavorText !== undefined ? { flavorText: text.flavorText } : {}),
      fitPrintedFlavor: normalCardImages && setId === "maintenance-window",
      ruleGroups: text.rulesText.split(/\n\s*\n/).map((p) =>
        ruleTextGroups(p, {
          cardTitle: text.title,
          germanMaintenanceWindowTerms: isMaintenanceWindow && locale === "de",
          germanChrysalidMatrixTerms:
            setId === "chrysalid-matrix" && locale === "de",
          cardType: content.cardType,
          cardTypeReferences:
            family === "agenda" ? ["node", "upgrade"] : family === "upgrade",
        }),
      ),
      draft: `${snapshot.setProject.project.setRevision}`,
      geometry: normalCardImages
        ? normalCardGeometry(
            registration.cardDefinitionId,
            family,
            family === "ice" ? iceKinds[0] : undefined,
            locale,
          )
        : geometry(family, family === "ice" ? iceKinds[0] : undefined),
    });
  }
}
await mkdir(output, { recursive: true });
const browser = await chromium.launch({ headless: true });
try {
  const page = await browser.newPage({
    viewport: { width: WIDTH, height: HEIGHT },
  });
  await page.setContent("<html><body></body></html>");
  if (new Set(cards.map((card) => card.id)).size !== cards.length)
    throw Error("Duplicate card face layout identity.");
  const impact =
    requireMaintenanceImpact ||
    (normalCardImages && setId === "chrysalid-matrix")
      ? await import("../../../scripts/lib/rip-title-font.mjs")
      : null;
  const cdp = impact ? await page.context().newCDPSession(page) : null;
  if (impact) {
    const fonts = await impact.preflightRipImpact(page, cdp, cards);
    console.log(
      requireMaintenanceImpact
        ? "MW_TITLE_PLATFORM_FONTS"
        : "CM_TITLE_PLATFORM_FONTS",
      fonts.join(", "),
    );
  }
  // Editorial breaks for full CM names that exceed even the 90% width limit.
  // Both lines stay in the existing title strip at its minimum Impact size.
  const breaks = new Map([
    ["cm-c035-de", 1],
    ["cm-r024-de", 3],
    ["cm-r024-en", 1],
    ["cm-r023-de", 2],
    ["cm-r026-de", 2],
    ["cm-r026-en", 2],
    ["cm-r035-de", 1],
    ["cm-r036-de", 4],
  ]);
  const titleLines = new Map();
  const measuredCards = cards.map((card) => {
    if (!impact || !breaks.has(card.id)) return card;
    const words = card.title.split(" ");
    const at = breaks.get(card.id);
    const lines = [words.slice(0, at).join(" "), words.slice(at).join(" ")];
    if (lines.some((line) => !line) || lines.join(" ") !== card.title)
      throw Error(`Invalid CM title break: ${card.id}`);
    titleLines.set(card.id, lines);
    const { title } = card.geometry;
    return {
      ...card,
      title: lines[0],
      geometry: { ...card.geometry, title: { ...title, max: title.min } },
    };
  });
  const layouts = await layoutCardFaces(page, measuredCards);
  const overflows = cards.filter(
    (card) => layouts[card.id].belowProfileMinimum,
  );
  if (overflows.length)
    throw Error(
      `RULE_TEXT_EXCEEDS_FRAME: ${overflows.map(({ id }) => id + " " + layouts[id].ruleFont + "px").join(", ")}`,
    );
  // Keep the approved frame. Text that does not fit needs editorial work.
  for (const card of cards) {
    if (normalCardImages && setId === "maintenance-window") {
      const layout = layouts[card.id];
      const normalize = (text) =>
        text.normalize("NFC").replace(/[\s\u00ad]/gu, "");
      const ruleLines = normalize(
        layout.lines.map((line) => line.text).join(" "),
      );
      const reminder = normalize(
        (layout.reminder?.lines ?? []).map((line) => line.text).join(" "),
      );
      const expected = normalize(card.rulesText);
      // A printed reminder can be part of the authored text or a separate keyword explanation.
      if (expected !== ruleLines && expected !== ruleLines + reminder)
        throw Error(`Printed rules do not match CardSpec: ${card.id}`);
    }
  }

  const records = [];
  for (const card of cards) {
    const revision = revisions.find((item) => item.artifactId === card.cardId);
    const candidates = originals.assets.filter(
      (asset) =>
        asset.cardId === card.cardId &&
        asset.title.de === revision.content.texts.de.title &&
        asset.title.en === revision.content.texts.en.title,
    );
    let original =
      revision.source === "card-spec"
        ? candidates.find(
            (asset) =>
              asset.source === "card-spec" &&
              asset.printingId === card.printingId &&
              asset.sha256 === card.artifactHash,
          )
        : (candidates.find(
            (asset) => asset.artifactHash === card.artifactHash,
          ) ?? (assetWorkspace.mode === "git" ? candidates.at(-1) : undefined));
    // In a selected package/draft, a differently revised original is usable
    // only when the exact manifest tuple is explicitly in the selected index.
    if (!original && assetWorkspace.mode !== "git") {
      const bound = candidates.filter((asset) =>
        assetWorkspace.hasProductionBinding({
          sourcePath: studioProductionSourcePath(
            assetWorkspace,
            repository,
            path.join(artDirectory, asset.file),
          ),
          sha256: asset.sha256,
          ...(card.printingId ? { printingId: card.printingId } : {}),
          role: "art",
        }),
      );
      if (bound.length === 1) original = bound[0];
      else if (bound.length > 1)
        throw Error(`Ambiguous selected illustration: ${card.cardId}`);
    }
    const crop =
      !original && assetWorkspace.mode !== "git" && card.printingId
        ? studioSelectedCrop(assetWorkspace, card.printingId, card.artifactHash)
        : null;
    if (!original && !crop)
      throw Error(`No explicitly card-bound own illustration: ${card.cardId}`);
    if (crop)
      original = {
        id: card.printingId,
        artifactHash: card.artifactHash,
        file: crop.binding.sourcePath,
        sha256: crop.binding.sha256,
      };
    let variant =
      card.family === "ice" && card.iceKind === "sentry"
        ? undefined
        : variants.assets.find(
            (asset) =>
              asset.cardId === card.cardId &&
              asset.artifactHash === card.artifactHash,
          );
    // The production index explicitly selects the normal artwork. A legacy
    // study variant does not override an indexed original. New draft variants
    // require their own exact same-revision binding and local draft bytes.
    const originalFile = crop
      ? path.join(repository, original.file)
      : path.join(artDirectory, original.file);
    const originalPath = studioProductionSourcePath(
      assetWorkspace,
      repository,
      originalFile,
    );
    const explicitDraftArt =
      assetWorkspace.mode === "draft" &&
      assetWorkspace.draftRoot &&
      artDirectory.startsWith(assetWorkspace.draftRoot + path.sep);
    if (
      crop ||
      (!explicitDraftArt &&
        assetWorkspace.mode !== "git" &&
        assetWorkspace.hasProductionBinding({
          sourcePath: originalPath,
          sha256: original.sha256,
          ...(card.printingId ? { printingId: card.printingId } : {}),
          role: "art",
        }))
    )
      variant = undefined;
    const imageFile = variant
      ? path.join(artDirectory, "type-variants", variant.file)
      : originalFile;
    const sourcePath = studioProductionSourcePath(
      assetWorkspace,
      repository,
      imageFile,
    );
    const bytes =
        crop?.image.bytes ??
        studioProductionImage(
          assetWorkspace,
          sourcePath,
          variant?.sha256 ?? original.sha256,
          imageFile,
          card.printingId,
        ),
      imageWidth = bytes.readUInt32BE(16),
      imageHeight = bytes.readUInt32BE(20);
    const artPlacement = (variant ?? original).framePlacement ?? null;
    const preservedUpper =
      normalCardImages &&
      assetWorkspace.mode !== "git" &&
      card.printingId &&
      ["de", "en"].includes(card.locale)
        ? studioPreservedUpper(
            assetWorkspace,
            card.printingId,
            card.locale,
            sourcePath,
          )
        : null;
    const box = illustrationBox(card.geometry.art, artPlacement);
    const retainedWidth = Math.min(
      1,
      box.w / box.h / (imageWidth / imageHeight),
    );
    const retainedHeight = Math.min(
      1,
      imageWidth / imageHeight / (box.w / box.h),
    );
    const layout = layouts[card.id];
    const filename = `${card.id}-${card.artifactHash.slice(0, 12)}.png`;
    let imageSHA256 = null;
    let titlePlatformFonts = null;
    if (!measureOnly) {
      let svg = cardSvg(card, layout, {
        illustration: "generated",
        artDataUrl: `data:image/png;base64,${bytes.toString("base64")}`,
        artFit: "xMidYMid slice",
        artPlacement,
      });
      if (impact) svg = impact.bindRipImpactTitle(svg, card, layout);
      if (!normalCardImages)
        svg = svg.replace(
          `MAINTENANCE WINDOW / PLAYTEST ${card.draft} / ${card.id}`,
          `${card.locale === "de" ? "WARTUNGSFENSTER / ENTWURF" : "MAINTENANCE WINDOW / DRAFT"} ${card.draft} / ${card.id.toUpperCase()}`,
        );
      if (card.locale === "de")
        svg = svg.replace(">POINTS<", ">PUNKTE<").replace(">STR<", ">STÄRKE<");
      await page.setContent(
        `<html><head><meta charset="utf-8"><style>html,body{margin:0;width:${WIDTH}px;height:${HEIGHT}px;overflow:hidden;background:transparent}svg{display:block}</style></head><body>${svg.replace(/<\?xml[^>]+>/, "")}</body></html>`,
      );
      await page.evaluate(async () => {
        await document.fonts.ready;
        await Promise.all([...document.images].map((image) => image.decode()));
      });
      if (titleLines.has(card.id)) {
        await page.evaluate(
          ({ selector, lines, x, width }) => {
            const title = document.querySelector(selector);
            if (
              title.textContent !== lines.join(" ") ||
              title.hasAttribute("textLength")
            )
              throw Error(`Unexpected CM title: ${selector}`);
            title.replaceChildren();
            for (const [index, line] of lines.entries()) {
              const span = document.createElementNS(
                title.namespaceURI,
                "tspan",
              );
              span.setAttribute("x", x);
              span.setAttribute("y", index === 0 ? 70 : 102);
              span.textContent = line;
              title.append(span);
              if (span.getComputedTextLength() > width)
                throw Error(`Title line exceeds frame: ${selector}`);
            }
          },
          {
            selector: impact.ripTitleSelector(card.id),
            lines: titleLines.get(card.id),
            // In the prep frame the lower left corner is bevelled.
            x: card.geometry.title.x + (card.family === "prep" ? 19 : 0),
            width:
              card.geometry.title.width - (card.family === "prep" ? 19 : 0),
          },
        );
      }
      if (impact)
        titlePlatformFonts = await impact.assertRipImpactGlyphs(
          cdp,
          impact.ripTitleSelector(card.id),
          card.id,
        );
      let rendered = await page.screenshot({ omitBackground: true });
      if (preservedUpper)
        rendered = await studioPreserveUpperPixels(
          preservedUpper.bytes,
          rendered,
        );
      await writeRender(filename, rendered);
      imageSHA256 = sha(rendered);
    }
    records.push({
      id: card.id,
      cardId: card.cardId,
      artifactRevisionId: card.artifactRevisionId,
      artifactHash: card.artifactHash,
      ...(normalCardImages
        ? { printedSpecSHA256: card.printedSpecSHA256 }
        : {}),
      locale: card.locale,
      title: card.title,
      ...(requireMaintenanceImpact && titlePlatformFonts
        ? { titlePlatformFonts }
        : {}),
      frameFamily: card.family,
      ...(card.consoleKind ? { consoleKind: card.consoleKind } : {}),
      ...(card.family === "ice" ? { frameSubtype: card.iceKind } : {}),
      file: filename,
      sha256: imageSHA256,
      width: WIDTH,
      height: HEIGHT,
      completeRules: true,
      layout,
      artwork: {
        file: sourcePath,
        sha256: sha(bytes),
        sourceAssetId: original.id,
        sourceArtifactHash: original.artifactHash,
        width: imageWidth,
        height: imageHeight,
        fit: artPlacement?.fit ?? "xMidYMid slice",
        ...(artPlacement ? { framePlacement: artPlacement } : {}),
        retainedWidth,
        retainedHeight,
        ...(preservedUpper
          ? {
              preservedUpperSHA256: preservedUpper.sha256,
              preservedUpperRows: 610,
            }
          : {}),
        ...(crop ? { cropProvenance: crop.binding.provenance } : {}),
        cropReview: variant
          ? "portrait_variant_prepared"
          : card.family === "ice" && card.iceKind !== "sentry"
            ? "needs_visual_review"
            : "landscape_window_near_full_frame",
      },
    });
    if (records.length % 20 === 0)
      process.stdout.write(
        `${measureOnly ? "Measured" : "Rendered"} ${records.length}/${cards.length}\n`,
      );
  }
  const manifest = {
    schemaVersion: "netgrid.set-design-card-previews.v1",
    setId,
    setRevision: snapshot.setProject.project.setRevision,
    purpose: normalCardImages ? "normal-card-images" : "studio-preview",
    frames: {
      sourceFile: framesFile,
      sha256: sha(
        JSON.stringify(
          await Promise.all(
            [
              ...renderingSourcePaths(authoringCatalog),
              ...(requireMaintenanceImpact
                ? ["scripts/lib/rip-title-font.mjs"]
                : []),
            ].map(async (source) => ({
              source,
              sha256: sha(
                await readFile(
                  source === authoringCatalog.rendering.frames
                    ? framesFile
                    : path.join(repository, source),
                ),
              ),
            })),
          ),
        ),
      ),
      sourceDependencies: [
        authoringCatalog.rendering.renderer,
        ...authoringCatalog.rendering.dependencies,
        ...(requireMaintenanceImpact ? ["scripts/lib/rip-title-font.mjs"] : []),
      ],
    },
    physicalSizeMm: { width: 63, height: 88 },
    templates: FAMILIES.map((family) => ({
      family,
      geometry: geometry(family),
    })),
    iceProfiles: ["wall", "code_gate", "sentry"].map((iceKind) => ({
      iceKind,
      geometry: geometry("ice", iceKind),
    })),
    records,
  };
  await writeRender(
    measureOnly ? "layout-plan.json" : "manifest.json",
    JSON.stringify(manifest, null, 2) + "\n",
  );
  console.log(
    JSON.stringify({
      records: records.length,
      families: Object.fromEntries(
        FAMILIES.map((family) => [
          family,
          new Set(
            records
              .filter((record) => record.frameFamily === family)
              .map((record) => record.cardId),
          ).size,
        ]),
      ),
      compact: records
        .filter((record) => record.layout.belowProfileMinimum)
        .map((record) => ({
          id: record.id,
          font: record.layout.ruleFont,
          pt: Math.round(record.layout.printedFontPt * 10) / 10,
        })),
      output,
    }),
  );
} finally {
  await browser.close();
}
