// Review the actual published English faces beside their existing German editions.
import assert from "node:assert/strict";
import { galleryImageReader, gallerySheetDirectory } from "./lib/card-gallery-images.mjs";
import { createHash } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "@playwright/test";
import { format } from "prettier";
import { validateFullCardImage } from "../packages/card-images/src/full-card-encoding.ts";

const root = fileURLToPath(new URL("../", import.meta.url));
const readImage = await galleryImageReader(root);
const directory = path.join(root, "docs/ui-designsets/corporation-ice");
const sheets = gallerySheetDirectory(root, directory);
const manifest = JSON.parse(
  await readFile(
    path.join(root, "data/card-assets/corporation-ice/cards.images.json"),
    "utf8",
  ),
);
assert.equal(manifest.status, "complete");
assert.equal(manifest.cards.length, 106);
const fullFile = (card, locale) =>
  path.join(
    root,
    locale === "en"
      ? `data/local-assets/card-images/${card.en.file}`
      : card.existingGermanFace.file,
  );
const relative = (file) => path.relative(directory, file).replaceAll("\\", "/");
const esc = (s) =>
  String(s)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll('"', "&quot;");
for (const card of manifest.cards)
  for (const locale of ["en", "de"]) {
    const bytes = readImage(fullFile(card, locale));
    assert.equal(
      createHash("sha256").update(bytes).digest("hex"),
      (locale === "en" ? card.en : card.existingGermanFace).sha256,
    );
    await validateFullCardImage(bytes, fullFile(card, locale));
  }
await mkdir(directory, { recursive: true });
const sets = {
  "originalset-v1": "Originalset",
  proteus: "Proteus",
  classic: "Classic",
};
const kinds = { sentry: "Sentry", wall: "Wall", code_gate: "Code Gate" };
const articles = manifest.cards.flatMap((card) =>
  ["en", "de"].map(
    (locale) =>
      `<article data-language="${locale}" data-set="${card.sourceSetId}" data-kind="${card.frame.subtype}" data-search="${esc(card.title.en + " " + card.title.de)}"${locale === "de" ? " hidden" : ""}><h2>${esc(card.title[locale])}</h2><button class="open" aria-label="${esc(card.title[locale])} groß ansehen"><img loading="lazy" src="${relative(fullFile(card, locale))}" alt="${esc(card.title[locale])}" width="756" height="1056"></button><small>${sets[card.sourceSetId]} · ${card.collectorNumber} · ${kinds[card.frame.subtype]} · ${locale.toUpperCase()}</small></article>`,
  ),
);
const style = `*{box-sizing:border-box}body{margin:0;background:#111b23;color:#f0f3f5;font:16px/1.5 Arial,sans-serif}main{max-width:1700px;margin:auto;padding:26px}h1{font-size:30px;margin:0 0 8px}p,small{color:#b6c8d6}.controls{display:flex;flex-wrap:wrap;gap:8px;margin:12px 0}button,input{font:inherit;border:1px solid #6c899d;border-radius:6px;padding:8px 13px;background:#1e3341;color:#f5f7f8}button{cursor:pointer}button[aria-pressed=true]{background:#b3d5ed;color:#102433}input{min-width:0;max-width:100%;width:310px}.cards{display:grid;grid-template-columns:repeat(auto-fit,minmax(240px,1fr));gap:22px}article[hidden]{display:none}h2{font-size:17px;line-height:1.3;min-height:44px;margin:0 0 7px}article button{padding:0;border:0;background:none;width:100%}img{display:block;width:100%;height:auto}dialog{border:1px solid #91afc3;border-radius:9px;padding:16px;background:#162733;color:#f0f3f5;max-width:95vw;max-height:97vh}dialog::backdrop{background:#000c}.lightbox{display:grid;justify-items:center;gap:10px}dialog img{width:auto;max-width:85vw;height:auto;max-height:81vh}a{color:#b9daf5}:focus-visible{outline:3px solid #edba88;outline-offset:3px}`;
const buttons = (items, attr) =>
  Object.entries(items)
    .map(
      ([id, label]) =>
        `<button ${attr}="${id}" aria-pressed="false">${label}</button>`,
    )
    .join("");
const html = `<!doctype html><html lang="de"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>106 ICE – NETGRID</title><style>${style}</style></head><body><main><h1>Die 106 ICE der alten Sets</h1><p>60 Originalset · 35 Proteus · 11 Classic.<br>Englische Vollkarten mit den vorhandenen Illustrationen und Rahmen. Deutsche Fassungen zum direkten Vergleich. Karte anklicken zum Vergrößern.</p><div class="controls" aria-label="Kartensprache"><button data-lang="en" aria-pressed="true">English</button><button data-lang="de" aria-pressed="false">Deutsch</button></div><div class="controls" aria-label="Set"><button data-set-filter="all" aria-pressed="true">Alle Sets</button>${buttons(sets, "data-set-filter")}</div><div class="controls" aria-label="ICE-Typ"><button data-kind-filter="all" aria-pressed="true">Alle ICE-Typen</button>${buttons(kinds, "data-kind-filter")}<input id="search" type="search" placeholder="Deutscher oder englischer Name" aria-label="Kartennamen suchen"></div><p id="count" role="status" aria-live="polite"></p><section class="cards">${articles.join("\n")}</section><dialog id="face"><div class="lightbox"><div><button id="previous" aria-label="Vorherige Karte">←</button> <button id="close">Schließen</button> <button id="next" aria-label="Nächste Karte">→</button></div><img id="large" alt=""><a id="original" target="_blank" rel="noopener">Bilddatei öffnen</a></div></dialog></main><script>
let language="en",set="all",kind="all",active=0;
const items=[...document.querySelectorAll("article")],dialog=document.querySelector("dialog");
const normalize=s=>s.toLowerCase().normalize("NFKD").replace(/\\p{M}/gu,"").replaceAll("ß","ss");
const visible=()=>items.filter(c=>!c.hidden);
function update(){const query=normalize(document.querySelector("#search").value);for(const c of items)c.hidden=c.dataset.language!==language||(set!=="all"&&c.dataset.set!==set)||(kind!=="all"&&c.dataset.kind!==kind)||!normalize(c.dataset.search).includes(query);for(const [attr,value]of[["lang",language],["setFilter",set],["kindFilter",kind]])for(const b of document.querySelectorAll("button"))if(b.dataset[attr])b.setAttribute("aria-pressed",String(b.dataset[attr]===value));const n=visible().length;document.querySelector("#count").textContent=n+" "+(n===1?"Karte":"Karten");}
function show(index){const rows=visible();active=(index+rows.length)%rows.length;const img=rows[active].querySelector("img");document.querySelector("#large").src=img.src;document.querySelector("#large").alt=img.alt;document.querySelector("#original").href=img.src;}
for(const b of document.querySelectorAll("[data-lang]"))b.onclick=()=>{language=b.dataset.lang;update();};
for(const b of document.querySelectorAll("[data-set-filter]"))b.onclick=()=>{set=b.dataset.setFilter;update();};
for(const b of document.querySelectorAll("[data-kind-filter]"))b.onclick=()=>{kind=b.dataset.kindFilter;update();};
document.querySelector("#search").oninput=update;for(const b of document.querySelectorAll(".open"))b.onclick=()=>{show(visible().indexOf(b.closest("article")));dialog.showModal();};document.querySelector("#close").onclick=()=>dialog.close();document.querySelector("#next").onclick=()=>show(active+1);document.querySelector("#previous").onclick=()=>show(active-1);dialog.onkeydown=e=>{if(e.key==="ArrowRight")show(active+1);if(e.key==="ArrowLeft")show(active-1);};update();</script></body></html>`;
await writeFile(
  path.join(directory, "gallery.html"),
  await format(html, { parser: "html" }),
);
const browser = await chromium.launch({ headless: true });
try {
  const page = await browser.newPage({
    viewport: { width: 1600, height: 1040 },
  });
  for (let start = 0; start < manifest.cards.length; start += 10) {
    const rows = [];
    for (const card of manifest.cards.slice(start, start + 10)) {
      const webp = readImage(fullFile(card, "en"));
      rows.push(
        `<figure><figcaption>${esc(card.title.en)}</figcaption><img src="data:image/webp;base64,${webp.toString("base64")}"></figure>`,
      );
    }
    await page.setContent(
      `<html><meta charset="utf-8"><style>body{margin:0;background:#111b23;color:#eef3f6;font:15px Arial}main{padding:18px}h1{font-size:23px;margin:0 0 13px}.grid{display:grid;grid-template-columns:repeat(5,1fr);gap:14px}figure{margin:0}figcaption{height:30px;white-space:nowrap;overflow:hidden}img{display:block;width:100%}</style><main><h1>NETGRID · ICE · EN · ${start + 1}–${Math.min(start + 10, 106)}</h1><div class="grid">${rows.join("")}</div></main></html>`,
    );
    await page.evaluate(async () => {
      await document.fonts.ready;
      for (const image of document.images) await image.decode();
    });
    await page.screenshot({
      path: path.join(sheets, `review-en-${start / 10 + 1}.png`),
      fullPage: true,
    });
  }
} finally {
  await browser.close();
}
console.log(
  `Created bilingual comparison gallery and 11 English review sheets: ${sheets}`,
);
