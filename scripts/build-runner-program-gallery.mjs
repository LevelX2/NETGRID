// Arrange published complete faces; the normal renderer owns the actual cards.
import assert from "node:assert/strict";
import { galleryImageReader, gallerySheetDirectory } from "./lib/card-gallery-images.mjs";
import { readFile, writeFile, mkdir } from "node:fs/promises";
import { createHash } from "node:crypto";
import { fileURLToPath } from "node:url";
import path from "node:path";
import { chromium } from "@playwright/test";
import { format } from "prettier";
import { validateFullCardImage } from "../packages/card-images/src/full-card-encoding.ts";
const root = fileURLToPath(new URL("../", import.meta.url));
const readImage = await galleryImageReader(root);
const directory = path.join(root, "docs/ui-designsets/runner-programs");
const sheets = gallerySheetDirectory(root, directory);
const manifest = JSON.parse(
  await readFile(
    path.join(root, "data/card-assets/runner-programs/cards.images.json"),
    "utf8",
  ),
);
const imageRoot = path.join(root, "data/local-assets/card-images");
assert.equal(manifest.cards.length, 105);
await mkdir(directory, { recursive: true });
const esc = (value) =>
  String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll('"', "&quot;");
const relative = (file) =>
  path.relative(directory, path.join(imageRoot, file)).replaceAll("\\", "/");
for (const card of manifest.cards)
  for (const locale of ["de", "en"]) {
    const face = card[locale],
      bytes = readImage(path.join(imageRoot, face.file));
    assert.equal(createHash("sha256").update(bytes).digest("hex"), face.sha256);
    await validateFullCardImage(bytes, face.file);
  }
const style = `*{box-sizing:border-box}body{margin:0;background:#111c1f;color:#e5f0ec;font:16px/1.5 Arial,sans-serif}main{max-width:1700px;padding:26px;margin:auto}h1{margin:0 0 7px;font-size:30px}p{color:#b0c9c4;margin:0 0 18px}.controls{display:flex;gap:8px;flex-wrap:wrap;margin:12px 0}button,input{font:inherit;border:1px solid #507a72;border-radius:6px;padding:8px 13px;background:#203634;color:#f7ecf2}button{cursor:pointer}button[aria-pressed=true]{background:#e8c1ad;color:#271c23}input{min-width:240px}#count{margin:18px 0}.cards{display:grid;grid-template-columns:repeat(auto-fit,minmax(240px,1fr));gap:22px}article[hidden]{display:none}h2{font-size:17px;line-height:1.3;min-height:44px;margin:0 0 7px}article button{padding:0;border:0;background:none;width:100%}img{display:block;width:100%;height:auto}small{color:#b6a4b2}dialog{border:1px solid #936d86;border-radius:9px;padding:16px;background:#211624;color:#f7ecf2;max-width:95vw;max-height:97vh}dialog::backdrop{background:#000c}.lightbox{display:grid;justify-items:center;gap:10px}dialog img{width:auto;max-width:85vw;height:auto;max-height:81vh}a{color:#ebc0a9}:focus-visible{outline:3px solid #edba88;outline-offset:3px}`;
const setLabels = {
  "originalset-v1": "Originalset",
  proteus: "Proteus",
  classic: "Classic",
};
const articles = manifest.cards.flatMap((card) =>
  ["de", "en"].map(
    (locale) =>
      `<article data-language="${locale}" data-set="${card.sourceSetId}" data-profile="${card.consoleKind}" data-search="${esc(card.title.de + " " + card.title.en)}"${locale === "en" ? " hidden" : ""}><h2>${esc(card.title[locale])}</h2><button class="open" data-title="${esc(card.title[locale])}" aria-label="${esc(card.title[locale])} groß ansehen"><img loading="lazy" src="${relative(card[locale].file)}" alt="${esc(card.title[locale])}" width="756" height="1056"></button><small>${setLabels[card.sourceSetId]} · ${card.collectorNumber} · ${locale.toUpperCase()}</small></article>`,
  ),
);
const html = `<!doctype html><html lang="de"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>105 Programme – NETGRID</title><style>${style}</style></head><body><main><h1>Die 105 Programme der alten Sets</h1><p>75 Originalset · 23 Proteus · 7 Classic · 105 neue Illustrationen · 210 vollständige Kartenbilder.<br>58 Programme · 47 Icebreaker mit ihrem nativen Brechprofil. Karte anklicken zum Vergrößern.</p><div class="controls" aria-label="Kartensprache"><button data-lang="de" aria-pressed="true">Deutsch</button><button data-lang="en" aria-pressed="false">English</button></div><div class="controls" aria-label="Set"><button data-set-filter="all" aria-pressed="true">Alle Sets</button>${Object.entries(
  setLabels,
)
  .map(
    ([id, label]) =>
      `<button data-set-filter="${id}" aria-pressed="false">${label}</button>`,
  )
  .join(
    "",
  )}<input id="search" type="search" placeholder="Deutscher oder englischer Name" aria-label="Kartennamen suchen"></div><div class="controls" aria-label="Programmprofil"><button data-profile-filter="all" aria-pressed="true">Alle Programme</button><button data-profile-filter="program" aria-pressed="false">Programme ohne Brechfähigkeit</button><button data-profile-filter="decoder" aria-pressed="false">Code Gate</button><button data-profile-filter="wall" aria-pressed="false">Wall</button><button data-profile-filter="sentry" aria-pressed="false">Sentry</button><button data-profile-filter="universal" aria-pressed="false">Universal / Spezial</button></div><p id="count" role="status" aria-live="polite"></p><section class="cards">${articles.join("\n")}</section><dialog id="face"><div class="lightbox"><div><button id="previous" aria-label="Vorherige Karte">←</button> <button id="close">Schließen</button> <button id="next" aria-label="Nächste Karte">→</button></div><img id="large" alt=""><a id="original" target="_blank" rel="noopener">Bilddatei öffnen</a></div></dialog></main><script>let language="de",set="all",profile="all",active=0;const items=[...document.querySelectorAll("article")],dialog=document.querySelector("dialog");const normalize=s=>s.toLowerCase().normalize("NFKD").replace(/\\p{M}/gu,"").replaceAll("ß","ss");const visible=()=>items.filter(c=>!c.hidden);function update(){const query=normalize(document.querySelector("#search").value);for(const c of items)c.hidden=c.dataset.language!==language||(set!=="all"&&c.dataset.set!==set)||(profile!=="all"&&c.dataset.profile!==profile)||!normalize(c.dataset.search).includes(query);for(const b of document.querySelectorAll("[data-lang]"))b.setAttribute("aria-pressed",String(b.dataset.lang===language));for(const b of document.querySelectorAll("[data-set-filter]"))b.setAttribute("aria-pressed",String(b.dataset.setFilter===set));for(const b of document.querySelectorAll("[data-profile-filter]"))b.setAttribute("aria-pressed",String(b.dataset.profileFilter===profile));const visibleCount=visible().length;document.querySelector("#count").textContent=visibleCount+" "+(visibleCount===1?"Karte":"Karten");}function show(index){const rows=visible();active=(index+rows.length)%rows.length;const button=rows[active].querySelector(".open"),img=button.querySelector("img");document.querySelector("#large").src=img.src;document.querySelector("#large").alt=button.dataset.title;document.querySelector("#original").href=img.src;}for(const b of document.querySelectorAll("[data-lang]"))b.onclick=()=>{language=b.dataset.lang;update();};for(const b of document.querySelectorAll("[data-set-filter]"))b.onclick=()=>{set=b.dataset.setFilter;update();};for(const b of document.querySelectorAll("[data-profile-filter]"))b.onclick=()=>{profile=b.dataset.profileFilter;update();};document.querySelector("#search").oninput=update;for(const b of document.querySelectorAll(".open"))b.onclick=()=>{show(visible().indexOf(b.closest("article")));dialog.showModal();};document.querySelector("#close").onclick=()=>dialog.close();document.querySelector("#next").onclick=()=>show(active+1);document.querySelector("#previous").onclick=()=>show(active-1);dialog.onkeydown=e=>{if(e.key==="ArrowRight")show(active+1);if(e.key==="ArrowLeft")show(active-1);};update();</script></body></html>`;
await writeFile(
  path.join(directory, "gallery.html"),
  await format(html, { parser: "html" }),
);
const browser = await chromium.launch({ headless: true });
try {
  const page = await browser.newPage({
    viewport: { width: 1600, height: 1040 },
  });
  // Contact sheets show the exact published faces, with no second card renderer.
  for (const locale of ["de", "en"])
    for (let start = 0; start < manifest.cards.length; start += 10) {
      const rows = [];
      for (const card of manifest.cards.slice(start, start + 10)) {
        const bytes = readImage(path.join(imageRoot, card[locale].file));
        rows.push(
          `<figure><figcaption>${esc(card.title[locale])}</figcaption><img src="data:image/webp;base64,${bytes.toString("base64")}"></figure>`,
        );
      }
      await page.setContent(
        `<html><meta charset="utf-8"><style>body{margin:0;background:#111c1f;color:#eedde8;font:15px Arial}main{padding:18px}h1{font-size:23px;margin:0 0 13px}.grid{display:grid;grid-template-columns:repeat(5,1fr);gap:14px}figure{margin:0}figcaption{height:30px;white-space:nowrap;overflow:hidden}img{display:block;width:100%}</style><main><h1>NETGRID · Programme · ${locale.toUpperCase()} · ${start + 1}–${Math.min(start + 10, 105)}</h1><div class="grid">${rows.join("")}</div></main></html>`,
      );
      await page.evaluate(async () => {
        await document.fonts.ready;
        await Promise.all([...document.images].map((i) => i.decode()));
      });
      await page.screenshot({
        path: path.join(sheets, `review-${locale}-${start / 10 + 1}.png`),
        fullPage: true,
      });
    }
} finally {
  await browser.close();
}
console.log(`Created gallery and 22 review sheets: ${sheets}`);
