import assert from "node:assert/strict";
import { readFile, writeFile, mkdir } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { chromium } from "@playwright/test";
import { xml } from "../../../scripts/lib/card-frame-format.mjs";

const root = new URL(
  "../../../data/card-assets/localized/de/",
  import.meta.url,
);
const output = new URL("rendered/review/operations-complete/", root);
const manifest = JSON.parse(
  await readFile(new URL("cards.de.json", root), "utf8"),
);
const cards = manifest.cards.filter((card) => card.type === "operation");
const sets = {
  "originalset-v1": "Originalset",
  proteus: "Proteus",
  classic: "Classic",
};
assert.equal(cards.length, 38);
assert.deepEqual(
  Object.keys(sets).map(
    (set) => cards.filter((card) => card.sourceSetId === set).length,
  ),
  [27, 8, 3],
);
for (const card of cards) {
  const png = await readFile(new URL(card.rendered.full, root));
  assert.equal(png.readUInt32BE(16), 756);
  assert.equal(png.readUInt32BE(20), 1056);
}
await mkdir(output, { recursive: true });
const figure = (card) =>
  `<figure data-card-id="${card.cardId}"><button class="open" type="button" aria-label="${xml(card.localizedTitle)} vergrößern"><img src="../../full/${card.printingId}.webp" width="756" height="1056" alt="${xml(card.localizedTitle)}"></button><figcaption><strong>${xml(card.localizedTitle)}</strong><span>${xml(card.sourceTitle)} · ${sets[card.sourceSetId]} ${xml(card.collectorNumber)} · Kosten ${card.playCost}</span></figcaption></figure>`;
const style = `*{box-sizing:border-box}html{color-scheme:dark;scroll-behavior:smooth}body{margin:0;padding:24px;background:#231b15;color:#f5eddd;font:18px Arial,sans-serif}h1{font-size:29px;margin:0 0 8px}h2{font-size:24px;margin:28px 0 18px}p{color:#d2bfa5;margin:0 0 22px}nav{display:flex;gap:22px;flex-wrap:wrap;margin:0 0 22px}a{color:#e4bd7a}main{display:grid;grid-template-columns:repeat(auto-fit,minmax(280px,1fr));gap:22px;max-width:1700px;margin:auto}figure{margin:0;min-width:0}.open{display:block;width:100%;padding:0;border:0;border-radius:12px;background:transparent;cursor:zoom-in}button:focus-visible{outline:3px solid #e8bc78;outline-offset:3px}img{display:block;width:100%;height:auto}figcaption{padding:10px 0 12px;font-size:17px}figcaption span{display:block;font-size:13px;color:#c5b29b;margin-top:5px}.contact main{grid-template-columns:repeat(4,360px);max-width:none;gap:18px}.overview main{grid-template-columns:repeat(7,230px);max-width:none;gap:14px}.overview figcaption{font-size:14px}.overview figcaption span{font-size:11px}.set-overview main{grid-template-columns:repeat(5,300px);max-width:none}.detail main{grid-template-columns:repeat(2,756px);max-width:none}dialog{border:1px solid #a87c50;border-radius:10px;padding:12px;background:#302319;max-width:98vw;max-height:98vh}dialog::backdrop{background:#0b0501e8}.head,.nav{display:flex;justify-content:space-between;align-items:center;gap:12px}.head{margin-bottom:10px}.nav{margin-top:10px}dialog img{width:auto;height:calc(94vh - 120px);max-width:92vw;object-fit:contain;margin:auto}dialog button{background:#5b3d27;border:1px solid #b68b57;color:#fff;padding:8px 14px;border-radius:6px;cursor:pointer}@media(max-width:600px){body{padding:14px}main{grid-template-columns:repeat(2,minmax(0,1fr));gap:12px}figcaption{font-size:14px}figcaption span{font-size:11px}}`;
const zoom = `<dialog id="zoom"><div class="head"><strong id="title"></strong><button id="close" type="button">Schließen</button></div><img id="image" alt=""><div class="nav"><button id="previous" type="button">← Vorherige</button><button id="next" type="button">Nächste →</button></div></dialog><script>const cards=[...document.querySelectorAll('figure')],zoom=document.querySelector('#zoom'),image=document.querySelector('#image');let selected=0;function show(index){selected=(index+cards.length)%cards.length;const figure=cards[selected];image.src=figure.querySelector('img').src;image.alt=figure.querySelector('img').alt;document.querySelector('#title').textContent=figure.querySelector('strong').textContent;if(!zoom.open)zoom.showModal()}cards.forEach((card,index)=>card.querySelector('button').addEventListener('click',()=>show(index)));document.querySelector('#close').addEventListener('click',()=>zoom.close());document.querySelector('#next').addEventListener('click',()=>show(selected+1));document.querySelector('#previous').addEventListener('click',()=>show(selected-1));document.addEventListener('keydown',event=>{if(zoom.open&&event.key==='ArrowRight')show(selected+1);if(zoom.open&&event.key==='ArrowLeft')show(selected-1)});</script>`;
const pageHtml = (content, title, mode = "", interactive = false) =>
  `<!doctype html><html lang="de"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${title}</title><style>${style}</style><body class="${mode}"><h1>${title}</h1><p>Freigegebener Kupferrahmen · eigene abwechslungsreiche Illustrationen · vollständige deutsche Texte und Originalwerte</p>${content}${interactive ? zoom : ""}</body></html>`;
const sections = Object.entries(sets)
  .map(
    ([set, label]) =>
      `<section id="${set}"><h2>${label} · ${cards.filter((card) => card.sourceSetId === set).length} Karten</h2><main>${cards
        .filter((card) => card.sourceSetId === set)
        .map(figure)
        .join("")}</main></section>`,
  )
  .join("");
await writeFile(
  new URL("index.html", output),
  pageHtml(
    `<nav>${Object.entries(sets)
      .map(([set, label]) => `<a href="#${set}">${label}</a>`)
      .join("")}</nav>${sections}`,
    "Alle 38 Operations auf Deutsch",
    "",
    true,
  ),
);
const browser = await chromium.launch();
try {
  const page = await browser.newPage({
    viewport: { width: 1770, height: 1250 },
    deviceScaleFactor: 1,
  });
  const ready = () =>
    page.evaluate(async () => {
      await document.fonts.ready;
      await Promise.all(
        [...document.querySelectorAll("main img")].map((img) => img.decode()),
      );
    });
  await page.goto(new URL("index.html", output).href);
  await ready();
  await page.locator(".open").first().click();
  assert.equal(
    await page.locator("#zoom").evaluate((dialog) => dialog.open),
    true,
  );
  await page.keyboard.press("ArrowLeft");
  assert.equal(
    await page.locator("#title").textContent(),
    cards.at(-1).localizedTitle,
  );
  await page.locator("#next").click();
  assert.equal(
    await page.locator("#title").textContent(),
    cards[0].localizedTitle,
  );
  await page.locator("#close").click();
  const screenshot = async (
    selection,
    title,
    name,
    mode = "overview",
    width = 1770,
  ) => {
    await writeFile(
      new URL(`${name}.html`, output),
      pageHtml(
        `<main>${selection.map(figure).join("")}</main>`,
        title,
        mode,
        true,
      ),
    );
    await page.setViewportSize({ width, height: 1250 });
    await page.goto(new URL(`${name}.html`, output).href);
    await ready();
    await page.screenshot({
      path: fileURLToPath(new URL(`${name}.png`, output)),
      fullPage: true,
    });
  };
  await screenshot(cards, "Alle 38 Operations auf Deutsch", "overview");
  const newCards = cards.filter(
    (card) =>
      card.sourceSetId !== "originalset-v1" ||
      Number(card.collectorNumber) > 290,
  );
  assert.equal(newCards.length, 28);
  await screenshot(
    newCards,
    "28 zusätzliche Operations · Originalset, Proteus und Classic",
    "new-operations",
  );
  for (const [set, label] of Object.entries(sets))
    await screenshot(
      cards.filter((card) => card.sourceSetId === set),
      `${label} · alle Operations auf Deutsch`,
      set,
      "set-overview",
      1636,
    );
  for (let index = 0; index < cards.length; index += 8)
    await screenshot(
      cards.slice(index, index + 8),
      "Operations · Kartenansicht",
      `review-${index / 8 + 1}`,
      "contact",
      1582,
    );
  for (const id of [107, 109, 110, 111, 21, 22])
    await screenshot(
      [cards.find((card) => card.cardId === id)],
      "Operations · vollständiger Satz",
      `detail-${id}`,
      "detail",
      1582,
    );
  console.log(
    "Created complete Operation gallery, 28 new-card overview, set views and readable review sheets; zoom navigation verified.",
  );
} finally {
  await browser.close();
}
