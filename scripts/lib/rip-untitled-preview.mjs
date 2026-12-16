import assert from "node:assert/strict";
import { mkdir, realpath } from "node:fs/promises";
import path from "node:path";

export const previewCount = 124;

export function parseRipPreview(args) {
  if (!args.includes("--untitled-preview")) return undefined;
  assert.equal(
    args.length,
    2,
    "Use --untitled-preview NEW_ABSOLUTE_DIRECTORY (no other options).",
  );
  assert.equal(args[0], "--untitled-preview");
  assert.ok(
    path.isAbsolute(args[1]),
    "Provide an absolute path for the preview.",
  );
  return path.resolve(args[1]);
}

export async function createRipPreviewDirectory(root, requested) {
  const repository = await realpath(root);
  const target = path.join(
    await realpath(path.dirname(requested)),
    path.basename(requested),
  );
  const relative = path.relative(repository, target);
  assert.ok(
    relative.startsWith(".." + path.sep) ||
      relative === ".." ||
      path.isAbsolute(relative),
    "Preview output must be outside the repository.",
  );
  // Refuse existing directories, files and symlinks. No partial updates.
  await mkdir(target);
  return target;
}

export async function assertRipPreviewFields(page, face, layout) {
  const {
    id,
    cost,
    costLabel,
    typeLabel,
    footer,
    family,
    strength,
    points,
    trash,
  } = face;
  const counts = await page.evaluate(
    ({
      id,
      cost,
      costLabel,
      typeLabel,
      footer,
      family,
      strength,
      points,
      trash,
    }) => {
      const card = document.querySelector("body > svg");
      const field = (name) =>
        card?.querySelector(
          `#mw-${id.replace(/[^a-z0-9-]/giu, "")}-field-${name}`,
        );
      const value = (name) => field(name)?.textContent;
      const costTexts = [
        ...(field("cost")?.querySelectorAll("text") ?? []),
      ].map((node) => node.textContent);
      return {
        blankTitle:
          field("title")?.querySelectorAll("text").length === 1 &&
          value("title") === "",
        cost:
          costTexts[0] === String(cost) &&
          costTexts[1] === costLabel &&
          costTexts.length === 2,
        type: value("type") === typeLabel,
        footer: [...(card?.querySelectorAll("text") ?? [])].some(
          (node) => node.textContent === footer,
        ),
        strength:
          strength == null
            ? !field("strength")
            : !!field("strength") &&
              [...field("strength").querySelectorAll("text")].some(
                (node) => node.textContent === String(strength),
              ),
        points:
          points == null
            ? !field("points")
            : !!field("points") &&
              [...field("points").querySelectorAll("text")].some(
                (node) => node.textContent === String(points),
              ),
        trash:
          trash == null
            ? !field("trash")
            : !!field("trash") &&
              [...field("trash").querySelectorAll("text")].some(
                (node) => node.textContent === String(trash),
              ),
        console:
          !!field("console") === (family === "program" && strength == null),
        illustration: !!card?.querySelector(
          'image[href^="data:image/png;base64,"]',
        ),
        ruleText: [...(field("rules")?.querySelectorAll("text") ?? [])]
          .filter((node) => !node.closest("[data-rule-symbol]"))
          .map((node) => node.textContent),
        ruleSymbols:
          field("rules")?.querySelectorAll("[data-rule-symbol]").length,
        reminder: !!field("reminder"),
      };
    },
    { id, cost, costLabel, typeLabel, footer, family, strength, points, trash },
  );
  const { ruleText, ruleSymbols, reminder, ...fields } = counts;
  for (const [field, valid] of Object.entries(fields))
    assert.ok(valid, `RIP_PREVIEW_FIELD ${id}: ${field}`);
  const expectedText = layout.lines.flatMap((line) =>
    line.items
      ? line.items
          .filter(({ kind }) => kind !== "symbol")
          .map(({ text }) => text)
      : [line.text],
  );
  const expectedSymbols = layout.lines.reduce(
    (total, line) =>
      total + (line.items?.filter(({ kind }) => kind === "symbol").length ?? 0),
    0,
  );
  assert.deepEqual(ruleText, expectedText, `RIP_PREVIEW_RULE_TEXT ${id}`);
  assert.equal(ruleSymbols, expectedSymbols, `RIP_PREVIEW_RULE_SYMBOLS ${id}`);
  assert.equal(reminder, !!layout.reminder, `RIP_PREVIEW_REMINDER ${id}`);
}

const html = (str) =>
  String(str).replace(
    /[&<>"']/g,
    (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        c
      ],
  );

export function ripPreviewGallery(cards) {
  return `<!doctype html>
<html lang="de"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>NETGRID: 124 Karten ohne Titelzeile</title>
<style>body{background:#121618;color:#eef3f6;margin:1.5rem;font:16px system-ui}a{color:#8edcf0}main{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,32rem),1fr));gap:1.5rem}section{border-top:1px solid #53656c}figure{display:inline-block;vertical-align:top;margin:.35rem;width:calc(50% - .7rem)}img{display:block;width:100%;height:auto}figcaption{padding-top:.4rem}</style>
<h1>Repeat Intrusion Patterns: Vorab-Render</h1>
<p>124 Karten, 248 verlustfreie Kartenbilder (DE/EN). Nur die Titelzeile im Bild ist leer. Die Namen stehen zur Orientierung unter den Bildern. Nicht in der Spielansicht aktiv.</p>
<p><a href="manifest.json">Manifest und Prüfsummen</a></p>
<main>
${cards
  .map(
    ({ printingId, title, de, en }) =>
      `<section><h2>${html(printingId.substring(printingId.lastIndexOf("-") + 1).toUpperCase())}</h2>${[
        ["DE", title.de, de],
        ["EN", title.en, en],
      ]
        .map(
          ([lang, name, { file }]) =>
            `<figure><a href="${html(file)}"><img src="${html(file)}" width="756" height="1056" loading="lazy" alt="${html(name)}"></a><figcaption lang="${lang.toLowerCase()}">${lang} · ${html(name)}</figcaption></figure>`,
        )
        .join("")}</section>`,
  )
  .join("\n")}
</main></html>
`;
}
