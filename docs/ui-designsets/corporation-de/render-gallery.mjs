import assert from "node:assert/strict";
import { readFile, writeFile, mkdir } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { chromium } from "@playwright/test";
import { xml } from "../../../scripts/lib/card-frame-format.mjs";

const root = new URL(
  "../../../data/card-assets/localized/de/",
  import.meta.url,
);
const output = new URL("rendered/review/corporation-complete/", root);
const manifest = JSON.parse(
  await readFile(new URL("cards.de.json", root), "utf8"),
);
const cards = manifest.cards;
const additions = cards.filter(
  (card) =>
    card.sourceSetId !== "originalset-v1" &&
    ["agenda", "upgrade"].includes(card.type),
);
const sets = {
  "originalset-v1": "Originalset",
  proteus: "Proteus",
  classic: "Classic",
};
const types = {
  agenda: "Agenden",
  upgrade: "Upgrades",
  ice: "ICE",
  asset: "Nodes",
  operation: "Operations",
};
assert.equal(cards.length, 291);
assert.equal(additions.length, 32);
await mkdir(output, { recursive: true });
const values = (card) =>
  card.type === "agenda"
    ? `Entwicklung ${card.advancementRequirement} · ${card.agendaPoints} Punkte`
    : ["asset", "upgrade"].includes(card.type)
      ? `Rez ${card.rezCost} · Trash ${card.trashCost}`
      : card.type === "ice"
        ? `Rez ${card.rezCost} · Stärke ${card.strength}`
        : `Kosten ${card.playCost}`;
const figure = (card) =>
  `<figure><button class="open" type="button" aria-label="${xml(card.localizedTitle)} vergrößern"><img src="../../full/${card.printingId}.webp" loading="lazy" decoding="async" width="756" height="1056" alt="${xml(card.localizedTitle)}"></button><figcaption><strong>${xml(card.localizedTitle)}</strong><span>${xml(card.sourceTitle)} · ${sets[card.sourceSetId]} ${xml(card.collectorNumber)}<br>${values(card)}</span></figcaption></figure>`;
const style = `*{box-sizing:border-box}html{color-scheme:dark;scroll-behavior:smooth}body{margin:0;padding:24px;background:#17202b;color:#f5f1e8;font:18px Arial,sans-serif}h1{font-size:29px;margin:0 0 8px}h2{font-size:24px;margin:30px 0 18px}h3{font-size:20px;margin-top:24px}p{color:#c3ccda;margin:0 0 22px}nav{display:flex;gap:22px;flex-wrap:wrap;margin:0 0 22px}a{color:#e4c078}main{display:grid;grid-template-columns:repeat(auto-fit,minmax(280px,1fr));gap:22px;max-width:1700px;margin:auto}figure{margin:0;min-width:0}.open{display:block;width:100%;padding:0;border:0;border-radius:12px;background:transparent;cursor:zoom-in}button:focus-visible{outline:3px solid #e8bc78;outline-offset:3px}img{display:block;width:100%;height:auto}figcaption{padding:10px 0 12px;font-size:17px}figcaption span{display:block;font-size:13px;color:#b8c2d1;margin-top:5px}.overview main{grid-template-columns:repeat(8,200px);max-width:none;gap:14px}.overview figcaption{font-size:13px}.overview figcaption span{font-size:10px}.contact main{grid-template-columns:repeat(4,360px);max-width:none;gap:18px}dialog{border:1px solid #aeb9ca;border-radius:10px;padding:12px;background:#202c3b;max-width:98vw;max-height:98vh}dialog::backdrop{background:#040a13eb}.head,.nav{display:flex;justify-content:space-between;align-items:center;gap:12px}.head{margin-bottom:10px}.nav{margin-top:10px}dialog img{width:auto;height:calc(94vh - 120px);max-width:92vw;object-fit:contain;margin:auto}dialog button{background:#3a4b60;border:1px solid #a0b4ca;color:#fff;padding:8px 14px;border-radius:6px;cursor:pointer}@media(max-width:600px){body{padding:14px}main{grid-template-columns:repeat(2,minmax(0,1fr));gap:12px}figcaption{font-size:14px}figcaption span{font-size:11px}}`;
const zoom = `<dialog id="zoom"><div class="head"><strong id="title"></strong><button id="close" type="button">Schließen</button></div><img id="image" alt=""><div class="nav"><button id="previous" type="button">← Vorherige</button><button id="next" type="button">Nächste →</button></div></dialog><script>const cards=[...document.querySelectorAll('figure')],zoom=document.querySelector('#zoom'),image=document.querySelector('#image');let selected=0;function show(index){selected=(index+cards.length)%cards.length;const figure=cards[selected];image.src=figure.querySelector('img').src;image.alt=figure.querySelector('img').alt;document.querySelector('#title').textContent=figure.querySelector('strong').textContent;if(!zoom.open)zoom.showModal()}cards.forEach((card,index)=>card.querySelector('button').addEventListener('click',()=>show(index)));document.querySelector('#close').addEventListener('click',()=>zoom.close());document.querySelector('#next').addEventListener('click',()=>show(selected+1));document.querySelector('#previous').addEventListener('click',()=>show(selected-1));document.addEventListener('keydown',event=>{if(zoom.open&&event.key==='ArrowRight')show(selected+1);if(zoom.open&&event.key==='ArrowLeft')show(selected-1)});</script>`;
const html = (content, title, mode = "") =>
  `<!doctype html><html lang="de"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${title}</title><style>${style}</style><body class="${mode}"><h1>${title}</h1><p>Eigene unverwechselbare Motive · vollständige deutsche Texte · gemeinsame Typrahmen und Originalwerte</p>${content}${zoom}</body></html>`;
const sections = (selection) =>
  Object.entries(sets)
    .map(([set, label]) => {
      const members = selection.filter((card) => card.sourceSetId === set);
      if (!members.length) return "";
      return `<section id="${set}"><h2>${label} · ${members.length} Karten</h2>${Object.entries(
        types,
      )
        .map(([type, title]) => {
          const group = members.filter((card) => card.type === type);
          return group.length
            ? `<h3>${title} · ${group.length}</h3><main>${group.map(figure).join("")}</main>`
            : "";
        })
        .join("")}</section>`;
    })
    .join("");
await writeFile(
  new URL("index.html", output),
  html(
    `<nav><a href="#proteus">Proteus</a><a href="#classic">Classic</a><a href="all-corporation.html">Alle 291 Corporation-Karten</a></nav>${sections(additions)}`,
    "32 neue deutsche Agenden und Upgrades",
  ),
);
await writeFile(
  new URL("all-corporation.html", output),
  html(
    `<nav><a href="index.html">32 neue Karten</a>${Object.entries(sets)
      .map(([set, label]) => `<a href="#${set}">${label}</a>`)
      .join("")}</nav>${sections(cards)}`,
    "Alle 291 Corporation-Karten auf Deutsch",
  ),
);
const browser = await chromium.launch();
try {
  const page = await browser.newPage({
    viewport: { width: 1750, height: 1200 },
    deviceScaleFactor: 1,
  });
  const ready = () =>
    page.evaluate(async () => {
      await document.fonts.ready;
      await Promise.all(
        [...document.querySelectorAll("main img")].map((image) =>
          image.decode(),
        ),
      );
    });
  await page.goto(new URL("index.html", output).href);
  await ready();
  assert.equal(await page.locator("figure").count(), 32);
  await page.locator(".open").first().click();
  assert.equal(
    await page.locator("#zoom").evaluate((dialog) => dialog.open),
    true,
  );
  await page.keyboard.press("ArrowLeft");
  assert.equal(
    await page.locator("#title").textContent(),
    additions.at(-1).localizedTitle,
  );
  await page.locator("#next").click();
  assert.equal(
    await page.locator("#title").textContent(),
    additions[0].localizedTitle,
  );
  await page.locator("#close").click();
  const screenshot = async (
    selection,
    title,
    name,
    mode = "overview",
    width = 1750,
  ) => {
    await writeFile(
      new URL(`${name}.html`, output),
      html(`<main>${selection.map(figure).join("")}</main>`, title, mode),
    );
    await page.setViewportSize({ width, height: 1200 });
    await page.goto(new URL(`${name}.html`, output).href);
    await ready();
    await page.screenshot({
      path: fileURLToPath(new URL(`${name}.png`, output)),
      fullPage: true,
    });
  };
  await screenshot(
    additions,
    "32 neue deutsche Agenden und Upgrades",
    "overview",
  );
  for (let index = 0; index < additions.length; index += 8)
    await screenshot(
      additions.slice(index, index + 8),
      "Agenden und Upgrades · Kartenansicht",
      `review-${index / 8 + 1}`,
      "contact",
      1582,
    );
  await page.goto(new URL("all-corporation.html", output).href);
  assert.equal(await page.locator("figure").count(), 291);
  for (const index of [0, 186, 187, 263, 264, 290]) {
    const image = page.locator("main img").nth(index);
    await image.scrollIntoViewIfNeeded();
    await image.evaluate((image) => image.decode());
    await page.locator(".open").nth(index).click();
    assert.equal(
      await page.locator("#title").textContent(),
      await image.getAttribute("alt"),
    );
    await page.locator("#image").evaluate((image) => image.decode());
    await page.locator("#close").click();
  }
  console.log(
    "Created 32-card and complete 291-card galleries; all new images decoded, lazy loading and zoom navigation verified across all set boundaries.",
  );
} finally {
  await browser.close();
}
