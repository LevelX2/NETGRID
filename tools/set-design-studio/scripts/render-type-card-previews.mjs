import { readFile, writeFile, mkdir } from "node:fs/promises";
import path from "node:path";
import { pathToFileURL, fileURLToPath } from "node:url";
import { createHash } from "node:crypto";
import { chromium } from "@playwright/test";
import { ruleTextGroups } from "../../../scripts/lib/card-rule-symbols.mjs";

const repository = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "../../..",
);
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
const snapshot = await readSnapshot();
const framesFile = path.resolve(
  option(
    "--frames-source",
    path.join(
      snapshot.sourceRepository,
      "docs/ui-designsets/maintenance-window/frames.mjs",
    ),
  ),
);
const artDirectory = path.resolve(
  option(
    "--art-directory",
    path.join(repository, "docs/ui-designsets/maintenance-window-studio/art"),
  ),
);
const output = path.resolve(
  option(
    "--output",
    path.join(repository, "data/local/set-design-studio/card-previews"),
  ),
);
const measureOnly = process.argv.includes("--measure-only");
const normalCardImages = process.argv.includes("--normal-card-images");
const { FAMILIES, WIDTH, HEIGHT, geometry, cardSvg } = await import(
  pathToFileURL(framesFile).href
);
if (WIDTH !== 756 || HEIGHT !== 1056 || FAMILIES.length !== 10)
  throw Error(
    "The expected ten existing 63×88 mm frame profiles are required.",
  );
const sha = (bytes) => createHash("sha256").update(bytes).digest("hex");
const originals = JSON.parse(
  await readFile(path.join(artDirectory, "manifest.json"), "utf8"),
);
const variants = JSON.parse(
  await readFile(
    path.join(artDirectory, "type-variants/manifest.json"),
    "utf8",
  ),
);
const revisions = snapshot.setProject?.artifacts.filter(
  (revision) => revision.content.kind === "card",
);
if (!revisions?.length)
  throw Error("The current canonical card draft is required.");
const familyFor = (card) =>
  card.cardType === "asset"
    ? "node"
    : card.cardType === "event"
      ? "prep"
      : card.cardType === "program" &&
          card.characteristics.subtypes.includes("icebreaker")
        ? "icebreaker"
        : card.cardType;
const labels = {
  de: {
    agenda: "Agenda",
    ice: "ICE",
    node: "Node",
    upgrade: "Upgrade",
    operation: "Operation",
    program: "Programm",
    icebreaker: "Programm – Icebreaker",
    hardware: "Hardware",
    resource: "Ressource",
    prep: "Prep",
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
  code_gate: "Code Gate",
  sentry: "Sentry",
  wall: "Wall",
  killer: "Killer",
  worm: "Worm",
  fracter: "Fracter",
  decoder: "Decoder",
  detection: "Detection",
  connection: "Connection",
};
const subtypeLabel = (value) => {
  if (!Object.hasOwn(subtypeLabels, value))
    throw Error(`Missing explicit subtype label: ${value}`);
  return subtypeLabels[value];
};
const cards = [];
for (const revision of revisions) {
  const content = revision.content,
    header = content.characteristics,
    family = familyFor(content);
  if (!FAMILIES.includes(family))
    throw Error(`No original type frame for ${content.slotId}: ${family}`);
  for (const locale of ["de", "en"]) {
    const text = content.texts[locale];
    if (!text || text.subtitle !== null)
      throw Error(
        `Missing locale or unsupported explicit subtitle for ${content.slotId}/${locale}`,
      );
    let typeLabel = labels[locale][family];
    const extraSubtypes = header.subtypes.filter(
      (subtype) =>
        !(family === "icebreaker" && subtype === "icebreaker") &&
        !(family === "node" && subtype === "node"),
    );
    if (extraSubtypes.length)
      typeLabel += ` – ${extraSubtypes.map(subtypeLabel).join(" / ")}`;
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
      title: text.title,
      subtitle: text.subtitle,
      family,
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
      ruleGroups: text.rulesText
        .split(/\n\s*\n/)
        .map((p) =>
          ruleTextGroups(p.replace(/\n/g, " "), { cardTitle: text.title }),
        ),
      draft: `${snapshot.setProject.project.setRevision}`,
      geometry: geometry(family),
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
  const layouts = await page.evaluate((cards) => {
    const ctx = document.createElement("canvas").getContext("2d");
    const width = (text, font, size, bold = false) => {
      ctx.font = `${bold ? "bold " : ""}${size}px ${font}`;
      return ctx.measureText(text).width;
    };
    return Object.fromEntries(
      cards.map((card) => {
        const g = card.geometry;
        let titleFont = g.title.max;
        while (
          width(card.title, 'Impact, "Arial Black", sans-serif', titleFont) >
            g.title.width &&
          titleFont > g.title.min
        )
          titleFont -= 0.5;
        if (
          width(card.title, 'Impact, "Arial Black", sans-serif', titleFont) >
          g.title.width
        )
          throw Error(`Title does not fit: ${card.id}`);
        let typeFont = g.type.max;
        while (
          width(
            card.typeLabel,
            card.family === "ice" ? "Georgia" : "Arial",
            typeFont,
            true,
          ) > g.type.width &&
          typeFont > 18
        )
          typeFont -= 0.5;
        if (
          width(
            card.typeLabel,
            card.family === "ice" ? "Georgia" : "Arial",
            typeFont,
            true,
          ) > g.type.width
        )
          throw Error(`Type does not fit: ${card.id}`);
        const wrap = (font) => {
          const lines = [];
          let y = g.rules.y,
            wordOverflow = false;
          const lineWidth = () => {
            let right = g.rules.x + g.rules.width;
            const top = y - font * 0.84,
              bottom = y + font * 0.24;
            for (const cut of g.rules.exclusions) {
              if (
                cut.shape === "rectangle" &&
                bottom >= cut.top &&
                top <= cut.bottom
              )
                right = Math.min(right, cut.left);
              if (cut.shape === "circle") {
                const radius = cut.radius + cut.padding,
                  dy =
                    cut.cy < top
                      ? top - cut.cy
                      : cut.cy > bottom
                        ? cut.cy - bottom
                        : 0;
                if (dy < radius)
                  right = Math.min(
                    right,
                    cut.cx - Math.sqrt(radius * radius - dy * dy),
                  );
              }
            }
            return right - g.rules.x;
          };
          const size = font * 0.92;
          const itemWidth = (item) =>
            item.kind === "text"
              ? width(item.text, "Arial", font)
              : item.symbol === "action"
                ? ((item.amount * 78) / 64) * size
                : item.symbol === "trash"
                  ? size
                  : (item.amount > 1
                      ? String(item.amount).length * 0.78 * 0.58 +
                        0.42 +
                        0.92 +
                        0.08
                      : 1.02) * size;
          const groupWidth = (group) =>
              group.items.reduce((n, item) => n + itemWidth(item), 0),
            space = width(" ", "Arial", font);
          for (let p = 0; p < card.ruleGroups.length; p++) {
            let line = [],
              used = 0;
            const finish = () => {
              let x = g.rules.x;
              const items = [];
              for (const [index, group] of line.entries()) {
                if (index) x += space;
                for (const item of group.items) {
                  const advance = itemWidth(item);
                  items.push({ ...item, x, y, size, width: advance });
                  x += advance;
                }
              }
              lines.push({
                text: line.map((group) => group.raw).join(" "),
                y,
                items,
                width: used,
                availableWidth: lineWidth(),
              });
              y += font * 1.23;
              line = [];
              used = 0;
            };
            for (const group of card.ruleGroups[p]) {
              const advance = groupWidth(group);
              if (line.length && used + space + advance > lineWidth()) finish();
              if (advance > lineWidth()) wordOverflow = true;
              used += (line.length ? space : 0) + advance;
              line.push(group);
            }
            if (line.length) finish();
            if (p < card.ruleGroups.length - 1) y += font * 0.46;
          }
          return {
            lines,
            bottom: (lines.at(-1)?.y ?? g.rules.y) + font * 0.24,
            wordOverflow,
          };
        };
        let ruleFont = g.rules.max,
          measured = wrap(ruleFont);
        // An explicit compact STUDY setting retains all canonical text. It never
        // claims original-size readability; below-profile sizes are reported.
        while (
          (measured.bottom > g.rules.bottom || measured.wordOverflow) &&
          ruleFont > 12
        ) {
          ruleFont -= 0.5;
          measured = wrap(ruleFont);
        }
        if (measured.bottom > g.rules.bottom || measured.wordOverflow)
          throw Error(
            `Complete rules do not fit even the compact study: ${card.id}`,
          );
        if (
          measured.lines
            .map((line) => line.text)
            .join(" ")
            .replace(/\s+/g, "") !== card.rulesText.replace(/\s+/g, "")
        )
          throw Error(`Canonical rules changed during typesetting: ${card.id}`);
        return [
          card.id,
          {
            titleFont,
            typeFont,
            ruleFont,
            lines: measured.lines,
            bottom: measured.bottom,
            limit: g.rules.bottom,
            belowProfileMinimum: ruleFont < g.rules.min,
            printedFontPt: ((ruleFont / (756 / 63)) * 72) / 25.4,
          },
        ];
      }),
    );
  }, cards);
  const records = [];
  for (const card of cards) {
    const candidates = originals.assets.filter(
      (asset) =>
        asset.cardId === card.cardId &&
        asset.title.de ===
          revisions.find((r) => r.artifactId === card.cardId).content.texts.de
            .title &&
        asset.title.en ===
          revisions.find((r) => r.artifactId === card.cardId).content.texts.en
            .title,
    );
    const original =
      candidates.find((asset) => asset.artifactHash === card.artifactHash) ??
      candidates.at(-1);
    if (!original)
      throw Error(`No explicitly card-bound own illustration: ${card.cardId}`);
    const variant = variants.assets.find(
      (asset) =>
        asset.cardId === card.cardId &&
        asset.artifactHash === card.artifactHash,
    );
    const imageFile = variant
      ? path.join(artDirectory, "type-variants", variant.file)
      : path.join(artDirectory, original.file);
    const bytes = await readFile(imageFile),
      imageWidth = bytes.readUInt32BE(16),
      imageHeight = bytes.readUInt32BE(20);
    if (sha(bytes) !== (variant?.sha256 ?? original.sha256))
      throw Error(`Illustration checksum differs: ${card.cardId}`);
    const box = card.geometry.art;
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
    if (!measureOnly) {
      let svg = cardSvg(card, layout, {
        illustration: "generated",
        artDataUrl: `data:image/png;base64,${bytes.toString("base64")}`,
        artFit: "xMidYMid slice",
      });
      svg = svg.replace(
        `MAINTENANCE WINDOW / PLAYTEST ${card.draft} / ${card.id}`,
        normalCardImages
          ? `${card.locale === "de" ? "WARTUNGSFENSTER" : "MAINTENANCE WINDOW"} / ${card.cardId.slice("card:".length).toUpperCase()}`
          : `${card.locale === "de" ? "WARTUNGSFENSTER / ENTWURF" : "MAINTENANCE WINDOW / DRAFT"} ${card.draft} / ${card.id.toUpperCase()}`,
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
      await page.screenshot({
        path: path.join(output, filename),
        omitBackground: true,
      });
      imageSHA256 = sha(await readFile(path.join(output, filename)));
    }
    records.push({
      id: card.id,
      cardId: card.cardId,
      artifactRevisionId: card.artifactRevisionId,
      artifactHash: card.artifactHash,
      locale: card.locale,
      title: card.title,
      frameFamily: card.family,
      file: filename,
      sha256: imageSHA256,
      width: WIDTH,
      height: HEIGHT,
      completeRules: true,
      layout,
      artwork: {
        file: path.relative(repository, imageFile).replaceAll("\\", "/"),
        sha256: sha(bytes),
        sourceAssetId: original.id,
        sourceArtifactHash: original.artifactHash,
        width: imageWidth,
        height: imageHeight,
        fit: "xMidYMid slice",
        retainedWidth,
        retainedHeight,
        cropReview: variant
          ? "portrait_variant_prepared"
          : card.family === "ice"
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
    setId: "maintenance-window",
    setRevision: snapshot.setProject.project.setRevision,
    purpose: normalCardImages ? "normal-card-images" : "studio-preview",
    frames: {
      sourceFile: framesFile,
      sha256: sha(
        JSON.stringify([
          { source: "frames.mjs", sha256: sha(await readFile(framesFile)) },
          {
            source: "card-rule-symbols.mjs",
            sha256: sha(
              await readFile(
                path.join(repository, "scripts/lib/card-rule-symbols.mjs"),
              ),
            ),
          },
        ]),
      ),
      sourceDependencies: ["scripts/lib/card-rule-symbols.mjs"],
    },
    physicalSizeMm: { width: 63, height: 88 },
    templates: FAMILIES.map((family) => ({
      family,
      geometry: geometry(family),
    })),
    records,
  };
  await writeFile(
    path.join(output, measureOnly ? "layout-plan.json" : "manifest.json"),
    JSON.stringify(manifest, null, 2) + "\n",
  );
  console.log(
    JSON.stringify({
      records: records.length,
      families: Object.fromEntries(
        FAMILIES.map((family) => [
          family,
          records.filter((record) => record.frameFamily === family).length / 2,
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
