// Display published card faces; card rendering remains in the shared normal renderer.
import assert from "node:assert/strict";
import { galleryImageReader, gallerySheetDirectory } from "./lib/card-gallery-images.mjs";
import { createHash } from "node:crypto";
import { readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "@playwright/test";
import { createRuntimeCardsById } from "../packages/catalog/src/index.ts";
import { validateFullCardImage } from "../packages/card-images/src/full-card-encoding.ts";
import { maintenanceWindowGermanCardTerms } from "../packages/shared/src/maintenance-window-german-terms.ts";

const repository = fileURLToPath(new URL("../", import.meta.url));
const readImage = await galleryImageReader(repository);
const directory = path.join(repository, "docs/ui-designsets/runner-frames");
const sheets = gallerySheetDirectory(repository, directory);
const assetRoot = path.join(repository, "data/local-assets/card-images");
const manifest = JSON.parse(await readFile(path.join(repository, "data/card-assets/maintenance-window/cards.images.json"), "utf8"));
const catalog = createRuntimeCardsById();
const familyFor = card => card.type === "event" ? "prep"
  : card.type === "program" && card.subtypes.includes("icebreaker") ? "icebreaker" : card.type;
const families = ["program", "icebreaker", "hardware", "resource", "prep"];
const labels = {
  de: {
    program: "Programm",
    icebreaker: maintenanceWindowGermanCardTerms.subtype.icebreaker,
    hardware: "Hardware",
    resource: "Ressource",
    prep: maintenanceWindowGermanCardTerms.type.event,
  },
  en: { program:"Program", icebreaker:"Icebreaker", hardware:"Hardware", resource:"Resource", prep:"Prep" },
};
const cards = manifest.cards.filter(card => {
  const definition = catalog[card.cardId];
  assert.ok(definition, `Missing catalog card: ${card.cardId}`);
  return definition.side === "runner";
}).map(card => ({...card, family:familyFor(catalog[card.cardId]), collectorNumber:catalog[card.cardId].collectorNumber}));
cards.sort((a,b) => a.collectorNumber.localeCompare(b.collectorNumber, "en", {numeric:true}));
assert.ok(cards.length > 0);
assert.ok(cards.every(card => families.includes(card.family)));
const escape = value => String(value).replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll('"', "&quot;");
const relative = file => path.relative(directory, path.join(assetRoot, file)).replaceAll("\\", "/");
const dataUrls = new Map();
for (const card of cards) for (const locale of ["de", "en"]) {
  const face = card[locale];
  assert.ok(face, `Missing ${locale} face: ${card.printingId}`);
  const bytes = readImage(path.join(assetRoot, face.file));
  assert.equal(createHash("sha256").update(bytes).digest("hex"), face.sha256);
  await validateFullCardImage(bytes, face.file);
  dataUrls.set(`${card.cardId}-${locale}`, `data:image/webp;base64,${bytes.toString("base64")}`);
}
const style = `*{box-sizing:border-box}body{margin:0;background:#111719;color:#e3e7df;font:16px/1.5 Arial,sans-serif}main{max-width:1700px;margin:auto;padding:28px}h1{font-size:30px;margin:0 0 8px}p{color:#b6c1b6;margin:0 0 18px}.controls{display:flex;flex-wrap:wrap;gap:8px;margin:13px 0}button{background:#242d2a;color:#dde7dc;border:1px solid #536353;border-radius:6px;padding:8px 13px;font:inherit;cursor:pointer}button[aria-pressed=true]{background:#d6e0cb;color:#172117}.count{margin:17px 0}.cards{display:grid;grid-template-columns:repeat(auto-fit,minmax(240px,1fr));gap:22px}article{min-width:0}article[hidden]{display:none}h2{font-size:17px;line-height:1.3;min-height:44px;margin:0 0 7px}img{display:block;width:100%;height:auto}a{color:inherit}footer{margin-top:25px;border-top:1px solid #37443c;padding-top:16px;color:#aab8a9}`;
const articles = cards.flatMap(card => ["de", "en"].map(locale => `<article data-family="${card.family}" data-language="${locale}"${locale==="en"?" hidden":""}><h2>${escape(card.title[locale])}</h2><a href="${relative(card[locale].file)}" target="_blank" rel="noopener"><img loading="lazy" src="${relative(card[locale].file)}" width="756" height="1056" alt="${escape(card.title[locale])} – ${locale.toUpperCase()}"></a></article>`));
await writeFile(path.join(directory, "gallery.html"), `<!doctype html><html lang="de"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Runner – ausgewählte Kartenrahmen</title><style>${style}</style></head><body><main><h1>Runner – ausgewählte Kartenrahmen</h1><p>${cards.length} eigene Karten aus Wartungsfenster · vollständige deutsche und englische Fassungen. Eine Karte anklicken, um sie groß zu öffnen.</p><div class="controls" aria-label="Kartensprache"><button data-lang="de" aria-pressed="true">Deutsch</button><button data-lang="en" aria-pressed="false">English</button></div><div class="controls" aria-label="Kartentyp"><button data-type="all" aria-pressed="true">Alle Typen</button>${families.map(family=>`<button data-type="${family}" aria-pressed="false">${labels.de[family]}</button>`).join("")}</div><div class="count" role="status" aria-live="polite"></div><section class="cards">${articles.join("\n")}</section><footer>Gebürstete Programmkonsolen · Hardware mit Warnleiste · olivgrüne Ressourcen mit runden Spangen · Auberginefarbene Vorbereitungen mit Kupfersteg</footer></main><script>let language="de",family="all";function update(){let count=0;for(const card of document.querySelectorAll("article")){card.hidden=card.dataset.language!==language||(family!=="all"&&card.dataset.family!==family);if(!card.hidden)count++;}for(const button of document.querySelectorAll("[data-lang]"))button.setAttribute("aria-pressed",String(button.dataset.lang===language));for(const button of document.querySelectorAll("[data-type]"))button.setAttribute("aria-pressed",String(button.dataset.type===family));document.querySelector(".count").textContent=count+" Karten";}for(const button of document.querySelectorAll("[data-lang]"))button.addEventListener("click",()=>{language=button.dataset.lang;update();});for(const button of document.querySelectorAll("[data-type]"))button.addEventListener("click",()=>{family=button.dataset.type;update();});update();</script></body></html>\n`);

const samples = {program:"MW-R09", icebreaker:"MW-R01", hardware:"MW-R11", resource:"MW-R22", prep:"MW-R27"};
const browser = await chromium.launch({headless:true});
try {
  for (const locale of ["de", "en"]) {
    const page = await browser.newPage({viewport:{width:1800,height:670}});
    const sampleCards = families.map(family => {
      const card = cards.find(card => card.family === family && card.collectorNumber === samples[family]);
      assert.ok(card, `Missing overview example: ${family}`);
      return `<figure><figcaption>${labels[locale][family]}</figcaption><img src="${dataUrls.get(`${card.cardId}-${locale}`)}" alt="${escape(card.title[locale])}"></figure>`;
    });
    await page.setContent(`<!doctype html><html><meta charset="utf-8"><style>*{box-sizing:border-box}body{margin:0;background:#111719;color:#e3e7df;font-family:Arial,sans-serif}main{padding:27px 36px;width:1800px;height:670px}h1{font-size:30px;margin:0 0 8px}p{font-size:17px;color:#b6c1b6;margin:0 0 24px}.cards{display:grid;grid-template-columns:repeat(5,1fr);gap:24px}figure{margin:0}figcaption{font-size:22px;font-weight:bold;color:#bdd1bd;margin-bottom:12px}img{display:block;width:100%;height:auto}</style><main><h1>${locale==="de"?"Runner – die gewählten Kartenrahmen":"Runner – the selected card frames"}</h1><p>${cards.length} ${locale==="de"?"eigene Karten · "+cards.length*2+" vollständige deutsche und englische Bilder":"original cards · "+cards.length*2+" complete German and English faces"}</p><section class="cards">${sampleCards.join("")}</section></main></html>`);
    await page.evaluate(async () => {await document.fonts.ready; await Promise.all([...document.images].map(image=>image.decode()));});
    await page.screenshot({path:path.join(sheets,`runner-cards-${locale}.png`)});
    await page.close();
  }
} finally {await browser.close();}
console.log(JSON.stringify({cards:cards.length,faces:cards.length*2,gallery:path.join(directory,"gallery.html"),sheets}));
