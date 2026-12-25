import { cardAssetRenderAccess } from "./card-asset-render-paths.mjs";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { mkdir, readFile } from "node:fs/promises";
import path from "node:path";
import { chromium } from "@playwright/test";
import {
  encodeTitledCard,
  writeCardImageAtomically,
} from "../../packages/card-images/src/full-card-encoding.ts";
import { layoutCardFaces } from "./card-face-layout.mjs";
import { writeCardFace } from "./corp-card-renderer.mjs";
import {
  preflightRipImpact,
  assertRipImpactGlyphs,
} from "./rip-title-font.mjs";

export async function finishFrenchCards(root, out, targets) {
  const access = cardAssetRenderAccess(root, { write: true });
  const faces = targets.map(({ card, record }) => ({
    ...card,
    title: record.title,
  }));
  const browser = await chromium.launch({
    headless: true,
    ...(process.env.NETGRID_CARD_CHROMIUM
      ? { executablePath: process.env.NETGRID_CARD_CHROMIUM }
      : {}),
  });
  const editions = new Map();
  try {
    const probe = await browser.newPage();
    const cdp = await probe.context().newCDPSession(probe);
    console.log(await preflightRipImpact(probe, cdp, faces));
    const layouts = await layoutCardFaces(probe, faces, { titlesOnly: true });
    const queue = targets.values();
    async function worker() {
      const page = await browser.newPage();
      const session = await page.context().newCDPSession(page);
      await session.send("DOM.enable");
      await session.send("CSS.enable");
      for (const { card, record } of queue) {
        const { titleFont, titleFitWidth, lines, inset } = layouts[card.id];
        const { x, y, width } = card.geometry.title;
        const shellPath = path.join(out, record.file);
        if (access.workspace.mode === "draft")
          access.workspace.draftOutputPath(
            path
              .relative(access.workspace.draftRoot, shellPath)
              .split(path.sep)
              .join("/"),
          );
        const shell = await readFile(shellPath);
        if (record.shellSHA256)
          assert.equal(
            createHash("sha256").update(shell).digest("hex"),
            record.shellSHA256,
            "FR_SHELL_CHANGED:" + record.printingId,
          );
        const escape = (value) =>
          value
            .replaceAll("&", "&amp;")
            .replaceAll("<", "&lt;")
            .replaceAll(">", "&gt;");
        const title = lines
          ? lines
              .map(
                (line, i) =>
                  `<tspan x="${x + inset}" y="${i ? 102 : 70}">${escape(line)}</tspan>`,
              )
              .join("")
          : escape(record.title);
        const fit = titleFitWidth
          ? ' textLength="' +
            titleFitWidth +
            '" lengthAdjust="spacingAndGlyphs"'
          : "";
        const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="756" height="1056"><image width="756" height="1056" href="data:image/webp;base64,${shell.toString("base64")}"/><text x="${x}" y="${y}" fill="#f5f4e6" font-family="Impact" font-size="${titleFont}"${fit}>${title}</text></svg>`;
        const png = await writeCardFace(page, {
          svg,
          width: 756,
          height: 1056,
        });
        for (const selector of lines
          ? ["tspan:first-child", "tspan:last-child"]
          : ["svg text"])
          await assertRipImpactGlyphs(session, selector, record.printingId);
        const bounds = await page.locator("svg text").boundingBox();
        assert.ok(
          bounds &&
            bounds.width > 0 &&
            bounds.x + bounds.width <= x + width + 1 &&
            bounds.y >= 0 &&
            bounds.y + bounds.height < 130,
          JSON.stringify([record.printingId, bounds, card.geometry.title]),
        );
        const bytes = await encodeTitledCard(shell, png);
        const sha256 = createHash("sha256").update(bytes).digest("hex");
        editions.set(record.printingId, { record, bytes, sha256 });
      }
    }
    await Promise.all(Array.from({ length: 4 }, worker));
  } finally {
    await browser.close();
  }
  const read = async (file) =>
    JSON.parse(await readFile(path.join(root, file), "utf8"));
  const updates = [];
  for (const { id } of (await read("scripts/card-image-manifests.json"))
    .families) {
    const file = "data/card-assets/" + id + "/cards.images.json";
    const manifest = await read(file);
    let changed = false;
    for (const card of manifest.cards) {
      const edition = editions.get(card.printingId);
      if (!edition) continue;
      const { record, bytes, sha256 } = edition;
      assert.equal(record.cardDefinitionId, card.cardId);
      const image = `generated-${id}/${card.printingId}-fr-${sha256.slice(0, 16)}.webp`;
      const destination = access.output(
        "data/local-assets/card-images/" + image,
      );
      await mkdir(path.dirname(destination), { recursive: true });
      await writeCardImageAtomically(destination, bytes);
      card.fr = { file: image, sha256, byteSize: bytes.length };
      card.title.fr = record.title;
      editions.delete(card.printingId);
      changed = true;
    }
    if (changed) {
      if (
        manifest.languages &&
        manifest.cards.every((c) => c.fr) &&
        !manifest.languages.includes("fr")
      )
        manifest.languages.push("fr");
      updates.push([file, JSON.stringify(manifest, null, 2) + "\n"]);
    }
  }
  assert.deepEqual([...editions.keys()], []);
  for (const [file, data] of updates)
    await writeCardImageAtomically(access.textOutput(file), Buffer.from(data));
  console.log("Finished", targets.length, "French faces");
}
