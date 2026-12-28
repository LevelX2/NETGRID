import { collectProductionBindings } from "./lib/card-production-bindings.mjs";
import { cardAssetRenderAccess } from "./lib/card-asset-render-paths.mjs";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { mkdir, readFile, readdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { chromium } from "@playwright/test";
import {
  cardSvg,
  normalCardGeometry,
  HEIGHT,
  WIDTH,
} from "../docs/ui-designsets/maintenance-window/frames.mjs";
import { validateFullCardImage } from "../packages/card-images/src/full-card-encoding.ts";
import { layoutCardFaces } from "./lib/card-face-layout.mjs";
import { ruleTextGroups } from "./lib/card-rule-symbols.mjs";
import { writeCardFace } from "./lib/corp-card-renderer.mjs";
import { runnerConsoleKindForCardSpec } from "./lib/runner-card-frame.mjs";

const root = fileURLToPath(new URL("../", import.meta.url));
const setLabels = {
  classic: "CLASSIC",
  proteus: "PROTEUS",
  "originalset-v1": "ORIGINALSET",
  "chrysalid-matrix": "CHRYSALID MATRIX",
  "repeat-intrusion-patterns": "REPEAT INTRUSION PATTERNS",
  "maintenance-window": "FENÊTRE DE MAINTENANCE",
};
const [setId, requestedMode, option, list] = process.argv.slice(2);
const argusOnly =
  setId === "maintenance-window" &&
  ["--render-argus", "--check-argus", "--finish-argus"].includes(requestedMode);
const mode = argusOnly ? requestedMode.replace("-argus", "") : requestedMode;
assert.ok(
  Object.hasOwn(setLabels, setId) &&
    ["--render", "--check", "--finish"].includes(mode) &&
    (process.argv.length === 4 ||
      (!argusOnly && process.argv.length === 6 && option === "--printings")),
  "Usage: node --import tsx scripts/render-french-card-shells.mjs <set> --render|--check|--finish [--printings id1,id2] (maintenance-window only: --render-argus|--check-argus|--finish-argus)",
);
const access = cardAssetRenderAccess(root, { write: true });
const currentProduction =
  access.workspace.mode === "git"
    ? null
    : await collectProductionBindings({
        root,
        verifyFiles: false,
        requireComplete: true,
      });
const shellRoot =
  "docs/ui-designsets/french-card-shells/" +
  (argusOnly ? "maintenance-window-argus" : setId);
const selected = list?.split(",").sort();
if (selected) {
  assert.equal(
    access.workspace.mode,
    "draft",
    "Partial renders require a draft",
  );
  assert.ok(selected.every((id) => /^[a-z0-9_-]+$/u.test(id)));
  assert.equal(new Set(selected).size, selected.length, "Duplicate printing");
}
const outputRoot = selected
  ? shellRoot +
    "/selection-" +
    createHash("sha256").update(selected.join(",")).digest("hex").slice(0, 16)
  : shellRoot;
const out = access.output(outputRoot);
const outputFile = (name) => access.output(outputRoot + "/" + name);
const boundFrench =
  access.workspace.mode !== "git"
    ? JSON.parse(
        await readFile(path.join(root, shellRoot, "manifest.json"), "utf8"),
      )
    : null;
const maintenanceWindowFrench = setId === "maintenance-window";
const reviewedFrenchTypography =
  maintenanceWindowFrench ||
  [
    "originalset-v1",
    "proteus",
    "classic",
    "chrysalid-matrix",
    "repeat-intrusion-patterns",
  ].includes(setId);
const maintenanceWindowReferenceTypes = (collectorNumber, side) => {
  if (side === "runner") return ["icebreaker"];
  if (["MW-C04", "MW-C22", "MW-C40", "MW-C65"].includes(collectorNumber)) {
    return [
      "node",
      "upgrade",
      ...(["MW-C40", "MW-C65"].includes(collectorNumber) ? ["agenda"] : []),
    ];
  }
  if (collectorNumber === "MW-C23") return ["ice", "region"];
  if (
    ["MW-C18", "MW-C21", "MW-C24", "MW-C48", "MW-C62", "MW-C66"].includes(
      collectorNumber,
    )
  ) {
    return ["ice"];
  }
  return false;
};
const manifestFile = outputFile("manifest.json");
const hash = (bytes) => createHash("sha256").update(bytes).digest("hex");
const readJson = async (relative) =>
  JSON.parse(await readFile(path.join(root, relative), "utf8"));
const classification = (await readJson("apps/web/messages/fr.json")).Cards
  .classification;
const alreadyPublished = new Set(
  setId === "maintenance-window" ? ["maintenance_window_mw-c11"] : [],
);
const catalog = ["originalset-v1", "classic", "proteus"].includes(setId)
  ? await readJson(`apps/web/i18n/card-rule-translations/${setId}.fr.json`)
  : {};
const additionalRules = await readJson(
  `docs/ui-designsets/french-card-shells/${setId}/rules.fr.json`,
).catch((e) => {
  if (e.code === "ENOENT") return {};
  throw e;
});
const webRules = await readJson(
  "apps/web/i18n/card-rule-translations/additional.fr.json",
);
const unusedRules = new Set(argusOnly ? [] : Object.keys(additionalRules));
const profiles = await readJson(
  `docs/ui-designsets/french-card-shells/${setId}/render-profiles.json`,
).catch((e) => {
  if (e.code === "ENOENT") return {};
  throw e;
});
const unusedProfiles = new Set(argusOnly ? [] : Object.keys(profiles));
const artPaths =
  access.workspace.mode === "git"
    ? execFileSync(
        "git",
        [
          "ls-files",
          "-z",
          "--",
          "data/card-assets",
          "docs/ui-designsets/maintenance-window-studio/art",
        ],
        { cwd: root, encoding: "utf8" },
      )
        .split("\0")
        .filter((file) => file.endsWith(".png") && file.includes("/art/"))
    : [];
const workingSpecDir = path.join(root, "packages/cards/src/specs", setId);
const targets = [];
for (const name of (await readdir(workingSpecDir))
  .filter((file) => file.endsWith(".card-spec.ts"))
  .sort()) {
  const specPath = path.join(workingSpecDir, name);
  const { cardSpec: spec } = await import(pathToFileURL(specPath).href);
  const printings = spec.printings.filter((p) => p.setId === setId);
  assert.equal(printings.length, 1, `Invalid printing binding: ${name}`);
  const [{ printingId, collectorNumber }] = printings;
  assert.match(printingId, /^[a-z0-9_-]+$/u);
  if (
    argusOnly
      ? !alreadyPublished.has(printingId)
      : alreadyPublished.has(printingId)
  )
    continue;
  const { cardDefinitionId, cardType, title } = spec.identity;
  const localized = spec.text.localizations?.fr;
  const newText = additionalRules[printingId];
  if (newText !== undefined) {
    const { rulesText, flavorText, ...extra } = newText;
    assert.deepEqual(
      Object.keys(extra),
      [],
      `Unexpected French fields: ${printingId}`,
    );
    assert.ok(
      rulesText?.trim() || flavorText?.trim(),
      `Empty translation: ${printingId}`,
    );
    if (rulesText !== undefined)
      assert.ok(
        !localized?.rulesText && !catalog[cardDefinitionId],
        `Refusing to overwrite French: ${printingId}`,
      );
    if (flavorText !== undefined)
      assert.ok(
        !localized?.flavorText && spec.text.flavorText,
        `Invalid new French flavor source: ${printingId}`,
      );
    if (rulesText !== undefined)
      assert.equal(
        webRules[cardDefinitionId],
        rulesText,
        `French web rules differ: ${printingId}`,
      );
    unusedRules.delete(printingId);
  }
  const profile = profiles[printingId];
  if (profile !== undefined) {
    const { compactType, lineHeight, art, ...extra } = profile;
    assert.deepEqual(
      Object.keys(extra),
      [],
      `Unexpected layout fields: ${printingId}`,
    );
    assert.ok(compactType === undefined || compactType === true);
    assert.ok(
      lineHeight === undefined ||
        (Number.isFinite(lineHeight) &&
          lineHeight >= 0.87 &&
          lineHeight <= 1.15),
    );
    if (art !== undefined) {
      assert.ok(typeof art === "string" && art.length > 0);
      if (access.workspace.mode === "git")
        assert.ok(
          artPaths.includes(art),
          "Untracked original illustration: " + printingId,
        );
    }
    unusedProfiles.delete(printingId);
  }
  const french =
    localized?.rulesText ?? catalog[cardDefinitionId] ?? newText?.rulesText;
  const printTitle = localized?.title ?? title;
  assert.ok(
    french?.trim() && printTitle?.trim(),
    `Missing French rules or title: ${printingId}`,
  );
  assert.ok(
    !spec.text.flavorText ||
      localized?.flavorText?.trim() ||
      newText?.flavorText?.trim(),
    `Missing printed French flavor text: ${printingId}`,
  );
  const { subtypes, numeric, strength, playCost } = spec.engine.characteristics;
  const family =
    { asset: "node", event: "prep" }[cardType] ??
    (cardType === "program" && subtypes.includes("icebreaker")
      ? "icebreaker"
      : cardType);
  const iceKind = subtypes.includes("x")
    ? spec.engine.iceEncounter?.defaultSubtype
    : subtypes
        .map((v) => v.replace(/[ -]/gu, "_"))
        .find((v) => ["wall", "code_gate", "sentry"].includes(v));
  if (family === "ice") assert.ok(iceKind, `Unbound ICE type: ${printingId}`);
  const uniqueFormats = spec.engine.unique?.onlyInFormats;
  const formatReminder =
    setId === "proteus" && uniqueFormats
      ? "(Unique seulement en Revised Constructed.)"
      : null;
  if (formatReminder)
    assert.deepEqual(uniqueFormats, ["revised_constructed"], printingId);
  const unique =
    !formatReminder &&
    (spec.engine.unique?.kind === "unique_by_title" ||
      subtypes.includes("unique") ||
      numeric.unique === true ||
      spec.engine.characteristics.unique === true);
  const subtypeNames = subtypes
    .filter(
      (s) =>
        !(family === "node" && s === "node") &&
        !(family === "icebreaker" && s === "icebreaker") &&
        s !== "unique",
    )
    .map((s) => {
      const label =
        classification.subtype[s.toLowerCase().replace(/[ -]/gu, "_")];
      assert.ok(label, `No French subtype: ${printingId}/${s}`);
      return label;
    });
  const primary =
    {
      prep: "Préparation",
      icebreaker: "Programme – Brise-glace",
      upgrade: "Extension",
    }[family] ?? classification.type[cardType];
  assert.ok(primary, `No French type: ${printingId}/${cardType}`);
  const typeLabel = [
    primary +
      (family === "ice" && subtypeNames.length
        ? "-" + subtypeNames.join(" / ")
        : ""),
    ...(family === "ice" ? [] : subtypeNames),
    ...(["program", "icebreaker"].includes(family)
      ? [`${numeric.memoryCost} MU`]
      : []),
    ...(unique ? ["Unique"] : []),
  ].join(" – ");
  const cost =
    family === "agenda"
      ? numeric.advancementRequirement
      : ["ice", "node", "upgrade"].includes(family)
        ? numeric.rezCost
        : ["operation", "prep"].includes(family)
          ? playCost?.kind === "fixed"
            ? playCost.credits
            : playCost?.kind === "variable_x"
              ? "X"
              : undefined
          : numeric.installCost;
  assert.ok(
    Number.isSafeInteger(cost) || cost === "X",
    `Unbound printed cost: ${printingId}`,
  );
  const printedStrength =
    strength.kind === "fixed"
      ? strength.value
      : strength.kind === "not_applicable"
        ? null
        : strength.kind === "paid_x"
          ? "X"
          : strength.kind === "random_die" &&
              Number.isSafeInteger(strength.dieSides) &&
              strength.dieSides > 0
            ? `D${strength.dieSides}`
            : undefined;
  assert.notEqual(
    printedStrength,
    undefined,
    `Unbound printed strength: ${printingId}`,
  );
  let artPath, artSHA256, artFit;
  if (access.workspace.mode === "git") {
    const candidates = argusOnly
      ? artPaths.filter((file) =>
          file.endsWith("/maintenance-window-studio/art/mw-c11-1996.png"),
        )
      : profile?.art
        ? [profile.art]
        : artPaths.filter(
            (file) => path.basename(file) === `${printingId}.png`,
          );
    assert.equal(
      candidates.length,
      1,
      `Missing or ambiguous original art: ${printingId}`,
    );
    artPath = candidates[0];
    artSHA256 = hash(await readFile(path.join(root, artPath)));
  } else {
    const rows = boundFrench.cards.filter(
      (row) => row.printingId === printingId,
    );
    assert.equal(rows.length, 1, "FR_PRODUCTION_BINDING:" + printingId);
    const bound = rows[0];
    const current = currentProduction.bindings.filter(
      (b) => b.printingId === printingId && b.role === "art",
    );
    assert.equal(
      current.length,
      1,
      "FR_CURRENT_PRODUCTION_BINDING:" + printingId,
    );
    assert.equal(
      bound.art,
      current[0].sourcePath,
      "FR_CURRENT_PRODUCTION_PATH:" + printingId,
    );
    assert.equal(
      bound.artSHA256,
      current[0].sha256,
      "FR_CURRENT_PRODUCTION_HASH:" + printingId,
    );
    if (profile?.art)
      assert.equal(profile.art, bound.art, "FR_PRODUCTION_PATH:" + printingId);
    artPath = bound.art;
    artSHA256 = bound.artSHA256;
    artFit = bound.artFit;
    // The existing explicit French manifest binds the exact required source.
    // The selected production index or explicitly changed local draft must
    // supply those exact bytes; no old basename scan is used.
    await access.readArt(
      path.join(root, artPath),
      artSHA256,
      undefined,
      printingId,
      "art",
    );
  }
  // Older published French catalogues use inline asterisks for ICE routines.
  // Break before each marker for the shared symbol renderer, without editing the catalogue.
  let printedRules =
    family === "ice" && !localized
      ? french.replace(/(?:^|[ \t]+)\*(?=\S)/gu, (marker, offset) =>
          offset ? "\n*" : "*",
        )
      : french;
  if (printingId === "chrysalid_matrix_cm-c026") {
    // The EN/DE printing shows a referenced routine icon here; keep the
    // canonical FR phrase untouched and supply only the printed marker.
    const quote = "« Mettez fin au piratage. »";
    assert.equal(printedRules.split(quote).length, 2, printingId);
    printedRules = printedRules.replace(quote, "« → Mettez fin au piratage. »");
  }
  if (printingId === "repeat_intrusion_patterns_rip-r010") {
    // Match the native self-trash symbol in the DE/EN printing.
    const selfTrash = "Effacez Kamikaze :";
    assert.ok(printedRules.startsWith(selfTrash), printingId);
    printedRules = "T :" + printedRules.slice(selfTrash.length);
  }
  if (printingId === "maintenance_window_mw-c36") {
    // The CardSpec preserves the words; only the printed options gain bullets.
    const options = "\nle Runner perd 2 crédits ;\nou Trace";
    assert.equal(printedRules.split(options).length, 2, printingId);
    printedRules = printedRules.replace(
      options,
      "\n• Le Runner perd 2 crédits.\n• Trace",
    );
  }
  // The checked DE/EN control printings bind the two glyphs below to
  // an explicit self-trash cost and a credit-denominated threshold.
  const maintenanceGlyphs = {
    "MW-C67": ["1 action + effacer cette carte :", "A + T :"],
    "MW-R76": [
      "coût d’installation est de 2 ou moins",
      "coût d’installation est de [2] ou moins",
    ],
  };
  if (
    maintenanceWindowFrench &&
    Object.hasOwn(maintenanceGlyphs, collectorNumber)
  ) {
    const [before, after] = maintenanceGlyphs[collectorNumber];
    assert.equal(printedRules.split(before).length, 2, printingId);
    printedRules = printedRules.replace(before, after);
  }
  const paragraphs = printedRules.split(/\n\s*\n/u);
  const reminder =
    family === "upgrade" &&
    subtypes.includes("region") &&
    paragraphs.length > 1 &&
    (reviewedFrenchTypography
      ? /^\(?(?:Rezzez une région|N[’']installez une région)(?=[\s.,;:!)])/iu
      : /^Rezzez une Région\b/iu
    ).test(paragraphs.at(-1))
      ? { kind: "region", text: paragraphs.at(-1) }
      : undefined;
  const frame = normalCardGeometry(cardDefinitionId, family, iceKind, "fr");
  if (profile?.compactType)
    frame.type.fontFamily =
      '"Barlow Condensed","Arial Narrow",Arial,sans-serif';
  // French rules use a compact locally installed face and keep the original
  // window and minimum sizes. No font files are copied into the repository.
  frame.rules.fontFamily = '"Barlow Condensed","Arial Narrow",Arial,sans-serif';
  frame.rules.lineHeight = Math.min(frame.rules.lineHeight, 1.04);
  if (profile?.lineHeight) frame.rules.lineHeight = profile.lineHeight;
  const ruleGroups = paragraphs.map((p) =>
    ruleTextGroups(p, {
      cardTitle: printTitle,
      cardType,
      frenchPrintedTerms: reviewedFrenchTypography,
      frenchMaintenanceWindowTerms: maintenanceWindowFrench,
      ...(setId === "repeat-intrusion-patterns"
        ? { frenchInfinitiveCost: true }
        : {}),
      ...(cardDefinitionId === 1050 && setId === "chrysalid-matrix"
        ? { frenchLiteralExtraAction: true }
        : {}),
      ...(cardDefinitionId === 1037 && setId === "chrysalid-matrix"
        ? { frenchTraceFormula: true }
        : {}),
      cardTypeReferences: !reviewedFrenchTypography
        ? false
        : maintenanceWindowFrench
          ? maintenanceWindowReferenceTypes(collectorNumber, spec.identity.side)
          : setId === "repeat-intrusion-patterns" ||
              (spec.identity.side === "runner" &&
                setId !== "chrysalid-matrix") ||
              family === "upgrade"
            ? true
            : family === "agenda"
              ? ["node", "upgrade"]
              : setId === "chrysalid-matrix" &&
                  (family === "ice" || [1037, 1059].includes(cardDefinitionId))
                ? ["icebreaker"]
                : false,
    }),
  );
  if (printingId === "maintenance_window_mw-c19") {
    // Keep the end of the printed reminder clear of the trash badge.
    const wrap = ruleGroups.at(-1).find((group) => group.raw === "aucune");
    assert.ok(wrap, printingId);
    wrap.forceLineBefore = true;
  }
  if (formatReminder) {
    assert.match(paragraphs.at(-1), /^\(.+\)$/u, printingId);
    ruleGroups.at(-1).push({
      raw: formatReminder,
      forceLineBefore: true,
      // Derived print note, not a change to the canonical French rule text.
      items: [
        { kind: "text", raw: formatReminder, text: formatReminder, bold: true },
      ],
    });
  }
  const record = {
    cardDefinitionId,
    printingId,
    collectorNumber,
    title: printTitle,
    art: artPath,
    ...(artFit === undefined ? {} : { artFit }),
    artSHA256,
    frenchRulesSHA256: hash(french),
    printedSpecSHA256: hash(await readFile(specPath)),
    file: `${printingId}-fr-sans-titre.webp`,
  };
  if (selected && !selected.includes(printingId)) continue;
  targets.push({
    record,
    card: {
      id: printingId,
      title: "",
      rulesText: formatReminder
        ? `${printedRules}\n${formatReminder}`
        : printedRules,
      locale: "fr",
      ...(reviewedFrenchTypography ? { frenchTypography: true } : {}),
      family,
      side: spec.identity.side,
      iceKind,
      cost,
      typeLabel,
      ...(cardType === "program"
        ? { consoleKind: runnerConsoleKindForCardSpec(spec) }
        : {}),
      costLabel:
        family === "agenda"
          ? "ADV"
          : ["ice", "node", "upgrade"].includes(family)
            ? "REZ"
            : "COÛT",
      strength: printedStrength,
      points: numeric.agendaPoints,
      pointsLabel: "POINTS",
      trash: numeric.trashCost,
      footer: `${setLabels[setId]} / ${collectorNumber}`,
      paragraphs: paragraphs.map((p) => p.replace(/\n/gu, " ")),
      ...(reminder ? { ruleNote: reminder } : {}),
      ruleGroups,
      geometry: frame,
      ...((localized?.flavorText ?? newText?.flavorText)
        ? {
            flavorText: localized?.flavorText ?? newText.flavorText,
            fitPrintedFlavor: true,
          }
        : {}),
    },
  });
}
assert.deepEqual([...unusedRules], [], "Unbound French translations");
assert.deepEqual([...unusedProfiles], [], "Unbound layout profile");
if (selected)
  assert.deepEqual(
    targets.map(({ record }) => record.printingId).sort(),
    selected,
    "Unknown or excluded printing",
  );
targets.sort((a, b) =>
  a.record.collectorNumber.localeCompare(b.record.collectorNumber, "en"),
);
assert.ok(targets.length > 0);
assert.equal(
  new Set(targets.map(({ record }) => record.printingId)).size,
  targets.length,
);
const common = {
  schemaVersion: "french-titleless-card-shells-v1",
  setId,
  locale: "fr",
  width: WIDTH,
  height: HEIGHT,
  activated: false,
  titleRendered: false,
  publishedFrenchPrintingsPreserved: [...alreadyPublished].sort(),
};
if (mode !== "--render") {
  const manifest = JSON.parse(await readFile(manifestFile, "utf8"));
  assert.deepEqual(
    Object.fromEntries(
      Object.entries(manifest).filter(([key]) => key !== "cards"),
    ),
    common,
  );
  assert.equal(manifest.cards.length, targets.length);
  assert.deepEqual(
    (await readdir(out)).filter((f) => f.endsWith(".webp")).sort(),
    targets.map(({ record }) => record.file).sort(),
  );
  for (const [i, { record, card }] of targets.entries()) {
    const { sha256, ruleFont, ...source } = manifest.cards[i];
    assert.deepEqual(source, record);
    assert.ok(
      ruleFont >= card.geometry.rules.min,
      `Unreadable rule text: ${record.printingId}`,
    );
    const bytes = await readFile(outputFile(record.file));
    assert.equal(hash(bytes), sha256);
    await validateFullCardImage(bytes, record.file);
    if (mode === "--finish") record.shellSHA256 = sha256;
  }
  console.log(
    `Verified ${targets.length} ${setId} FR titleless lossless WebP files and source bindings.`,
  );
  if (mode === "--finish") {
    const { finishFrenchCards } = await import("./lib/finish-french-cards.mjs");
    await finishFrenchCards(root, out, targets);
  }
} else {
  await mkdir(out, { recursive: true });
  const browser = await chromium.launch({
    headless: true,
    ...(process.env.NETGRID_CARD_CHROMIUM
      ? { executablePath: process.env.NETGRID_CARD_CHROMIUM }
      : {}),
  });
  try {
    const page = await browser.newPage({
      viewport: { width: WIDTH, height: HEIGHT },
      deviceScaleFactor: 1,
    });
    // The measurement page and each standalone SVG need the same faces.
    const fontDirectory = process.env.NETGRID_BARLOW_FONT_DIR;
    const faces = [
      ["Regular", "normal", 400],
      ["Bold", "normal", 700],
      ["Italic", "italic", 400],
      ["BoldItalic", "italic", 700],
    ];
    const styles = [];
    for (const [name, style, weight] of faces) {
      const file = "BarlowCondensed-" + name;
      const source = fontDirectory
        ? "url(data:font/ttf;base64," +
          (await readFile(path.join(fontDirectory, file + ".ttf"))).toString(
            "base64",
          ) +
          ")"
        : 'local("' + file + '")';
      styles.push(
        '@font-face{font-family:"Barlow Condensed";font-style:' +
          style +
          ";font-weight:" +
          weight +
          ";src:" +
          source +
          "}",
      );
    }
    const fontStyle = "<style>" + styles.join("") + "</style>";
    await page.setContent("<html>" + fontStyle + "<body></body></html>");
    await page.evaluate(async () => {
      for (const face of document.fonts) await face.load();
    });
    const layouts = await layoutCardFaces(
      page,
      targets.map(({ card }) => card),
    );
    const overflow = targets.filter(
      ({ card }) => layouts[card.id].belowProfileMinimum,
    );
    assert.deepEqual(
      overflow.map(({ card }) => [card.id, layouts[card.id].ruleFont]),
      [],
      "FR rule text does not fit",
    );
    const rows = [];
    for (const { record, card } of targets) {
      const art = await access.readArt(
        path.join(root, record.art),
        record.artSHA256,
        undefined,
        record.printingId,
        "art",
      );
      assert.equal(hash(art), record.artSHA256);
      const layout = layouts[card.id];
      let svg = cardSvg(card, layout, {
        illustration: "generated",
        artFit: record.artFit,
        artDataUrl: `data:image/png;base64,${art.toString("base64")}`,
      });
      // The Sentry writer currently hard-wires its rule font instead of
      // reading card.geometry. Bind the measured FR font in its rule group
      // only; all original shared frame sources remain byte-identical.
      if (card.iceKind === "sentry") {
        const ruleGroup =
          /(-field-rules" data-field="rules"[^>]*font-family=")[^"]+(")/u;
        assert.match(svg, ruleGroup, `Sentry rule group missing: ${card.id}`);
        svg = svg.replace(
          ruleGroup,
          (_, prefix, suffix) =>
            prefix +
            card.geometry.rules.fontFamily.replaceAll('"', "&quot;") +
            suffix,
        );
      }
      assert.match(
        svg,
        /-field-title"><text[^>]*><\/text><\/g>/u,
        `Title must be empty: ${record.printingId}`,
      );
      for (const field of ["cost", "type", "rules"])
        assert.ok(
          svg.includes(`-field-${field}"`),
          `Missing ${field}: ${record.printingId}`,
        );
      const file = outputFile(record.file);
      svg = svg.replace(/(<svg[^>]*>)/u, "$1" + fontStyle);
      await writeCardFace(page, { svg, width: WIDTH, height: HEIGHT }, file);
      const overlaps = await page.evaluate(() => {
        const group = document.querySelector('g[id$="-field-rules"]');
        const baselines = new Map();
        for (const node of group.querySelectorAll(":scope > text")) {
          const y = node.getAttribute("y");
          if (!baselines.has(y)) baselines.set(y, []);
          baselines.get(y).push(node.getBBox());
        }
        let count = 0;
        for (const boxes of baselines.values()) {
          boxes.sort((a, b) => a.x - b.x);
          for (let i = 1; i < boxes.length; i++)
            if (boxes[i - 1].x + boxes[i - 1].width > boxes[i].x + 1) count++;
        }
        return count;
      });
      assert.equal(overlaps, 0, `Printed rules overlap: ${record.printingId}`);
      const bytes = await readFile(file);
      await validateFullCardImage(bytes, record.file);
      rows.push({ ...record, sha256: hash(bytes), ruleFont: layout.ruleFont });
      console.log(record.printingId, `${layout.ruleFont}px`);
    }
    await writeFile(
      manifestFile,
      JSON.stringify({ ...common, cards: rows }, null, 2) + "\n",
    );
    console.log(
      `Rendered ${rows.length} ${setId} shells without titles; no activation.`,
    );
  } finally {
    await browser.close();
  }
}
