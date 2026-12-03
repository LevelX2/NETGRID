// Active visual proposal. Uses current card text and geometry with new artwork.
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { chromium } from "@playwright/test";
import { renderOperationCardSvg, writeCardFace } from "../../../scripts/lib/corp-card-renderer.mjs";

const root = new URL("../../../", import.meta.url);
const skinRoot = new URL("data/card-assets/localized/de/", root);
const output = new URL("rendered/review/operations-frame-proposal/", skinRoot);
const manifest = JSON.parse(await readFile(new URL("cards.de.json", skinRoot), "utf8"));
const artProposal = JSON.parse(await readFile(new URL("art-proposal.json", import.meta.url), "utf8"));
const cards = Array.from({ length: 10 }, (_, index) => 493 + index).map((id) => {
  const card = manifest.cards.find((entry) => entry.cardId === id);
  if (!card || card.type !== "operation") throw Error(`Missing proposal Operation ${id}`);
  return card;
});
assert.deepEqual(artProposal.cards.map((card) => card.cardId), cards.map((card) => card.cardId));
for (const card of cards) {
  const proposal = artProposal.cards.find((entry) => entry.cardId === card.cardId);
  assert.equal(proposal.printingId, card.printingId);
  assert.equal(proposal.title, card.localizedTitle);
  const bytes = await readFile(new URL(proposal.art, import.meta.url));
  assert.equal(createHash("sha256").update(bytes).digest("hex"), proposal.generation.sha256, `Unbound artwork: ${card.cardId}`);
}

function definitions(id) {
  return `<defs>
    <linearGradient id="${id}-proposal-copper" x1="0" y1="0" x2=".8" y2="1">
      <stop stop-color="#e4c28a"/><stop offset=".14" stop-color="#9e6235"/>
      <stop offset=".31" stop-color="#c99150"/><stop offset=".47" stop-color="#765033"/>
      <stop offset=".68" stop-color="#b87b43"/><stop offset=".86" stop-color="#6c452c"/>
      <stop offset="1" stop-color="#cea569"/>
    </linearGradient>
    <linearGradient id="${id}-proposal-bevel" x2=".35" y2="1">
      <stop stop-color="#f6dfaf"/><stop offset=".22" stop-color="#c6a06b"/>
      <stop offset=".5" stop-color="#795235"/><stop offset=".73" stop-color="#d6b17a"/>
      <stop offset="1" stop-color="#4f3828"/>
    </linearGradient>
    <linearGradient id="${id}-proposal-paper" x2=".2" y2="1">
      <stop stop-color="#f2e7c8"/><stop offset=".7" stop-color="#ecddb8"/>
      <stop offset="1" stop-color="#e4cfa1"/>
    </linearGradient>
    <linearGradient id="${id}-proposal-warm-steel" x1="0" y1="0" x2="1" y2=".3">
      <stop stop-color="#d9d1b9"/><stop offset=".24" stop-color="#a59a7e"/>
      <stop offset=".48" stop-color="#e9dfc6"/><stop offset=".72" stop-color="#b8aa8e"/>
      <stop offset="1" stop-color="#8d8067"/>
    </linearGradient>
    <clipPath id="${id}-proposal-interior"><rect x="32" y="32" width="692" height="992" rx="10"/></clipPath>
    <pattern id="${id}-proposal-brushed" width="130" height="7" patternUnits="userSpaceOnUse">
      <path d="M0 1H130M24 5H108" stroke="#fff2cd" stroke-width=".6" opacity=".21"/>
      <path d="M12 3H125M0 6H89" stroke="#28190f" stroke-width=".6" opacity=".18"/>
    </pattern>
    <radialGradient id="${id}-proposal-warmth"><stop stop-color="#d08b43" stop-opacity=".2"/><stop offset="1" stop-color="#d08b43" stop-opacity="0"/></radialGradient>
  </defs>`;
}

const plate = (id, path) => `<path d="${path}" fill="url(#${id}-proposal-copper)" stroke="#493321" stroke-width="3"/>
  <path d="${path}" fill="url(#${id}-proposal-brushed)"/>`;
const screw = (x, y) => `<g transform="translate(${x} ${y})"><circle r="8" fill="#503d2c" stroke="#e2c898" stroke-width="1.5"/><circle r="5" fill="#b08f60"/><path d="M-3.5 2l7-4" stroke="#423426" stroke-width="2"/></g>`;

function frameBase(id) {
  return `${definitions(id)}
    <rect x="6" y="6" width="744" height="1044" rx="29" fill="#b7c0ba" stroke="#7f9088" stroke-width="4"/>
    <rect x="32" y="32" width="692" height="992" rx="10" fill="#211e17"/>
    <rect x="32" y="567" width="692" height="457" fill="url(#${id}-proposal-paper)" clip-path="url(#${id}-proposal-interior)"/>
    <path d="M100 640H655" fill="none" stroke="#e8d6ac" stroke-width="2"/>
    ${plate(id, "M32 622H82V710L68 728V778L48 800H32Z")}
    <path d="M37 629H75V707L61 725V775L43 793" fill="none" stroke="#e6c58e" stroke-width="2"/>
    <path d="M82 646V711L68 729V778" fill="none" stroke="#67482c" stroke-width="3"/>
    <path d="M43 833v40l13 13v49M43 956v35" fill="none" stroke="#b89058" stroke-width="1.5" opacity=".35"/>
    ${plate(id, "M674 622H724V788L704 808V842L686 860H666V742L662 728V652Z")}
    <path d="M718 630V784L698 805V839L683 854" fill="none" stroke="#f0d7a1" stroke-width="2"/>
    <path d="M666 653V727L670 741V850" fill="none" stroke="#67482c" stroke-width="4"/>
    ${[0, 1, 2].map((i) => `<path d="M688 ${681 + i * 18}h24" stroke="#66482e" stroke-width="5"/><path d="M688 ${684 + i * 18}h24" stroke="#d7b17a" stroke-width="1.5"/>`).join("")}
    <path d="M704 802H724V1024H606V1006L642 980V968L662 948V860L684 838Z" fill="url(#${id}-proposal-warm-steel)" stroke="#8c663f" stroke-width="3"/>
    <path d="M704 802H724V1024H606V1006L642 980V968L662 948V860L684 838Z" fill="url(#${id}-proposal-brushed)"/>
    <path d="M720 807V1020H614L646 995V970L666 950V862L688 840" fill="none" stroke="#f4e4bc" stroke-width="2"/>
    <path d="M705 818H714V1008H635L653 992V974L675 952V867L693 847Z" fill="url(#${id}-proposal-bevel)" stroke="#9b815b" stroke-width="1.5"/>
    <path d="M693 852h18v16h-29Z" fill="#b98247" stroke="#79542f" stroke-width="1.5"/>
    ${[0, 1, 2, 3].map((i) => `<path d="M681 ${883 + i * 18}h29" stroke="#817154" stroke-width="4"/><path d="M681 ${886 + i * 18}h29" stroke="#f2dfb6" stroke-width="1.2"/>`).join("")}
    <path d="M670 966v22l-24 19h42" fill="none" stroke="#8b6a42" stroke-width="4"/>
    <path d="M670 963v22l-24 19h42" fill="none" stroke="#f3dcab" stroke-width="1.5"/>
    ${screw(706, 847)}${screw(701, 988)}
  `;
}

function frameOverlay(id) {
  return `<ellipse cx="284" cy="564" rx="153" ry="65" fill="url(#${id}-proposal-warmth)"/>
    <path d="M40 595H207L244 557H311L348 591H716V648H668L649 637H104L90 650H40Z" fill="#1d160f" opacity=".6" transform="translate(0 5)"/>
    ${plate(id, "M40 583H205L242 546H311L350 584H716V638H670L650 628H103L88 642H40Z")}
    <path d="M43 587H207L245 550H308L348 589H712" fill="none" stroke="#f1d8a6" stroke-width="2.5"/>
    <path d="M44 598H213L250 561H303L342 600H711" fill="none" stroke="#5d4029" stroke-width="7"/>
    <path d="M44 596H211L248 558H305L344 597H711" fill="none" stroke="#d2aa70" stroke-width="2"/>
    <path d="M97 635l9-10H649l20 10h44" fill="none" stroke="#453020" stroke-width="5"/>
    <path d="M111 629H646l19 9" fill="none" stroke="#f1ddb1" stroke-width="1.5"/>
    <path d="M251 555h48l28 28h-49Z" fill="url(#${id}-proposal-bevel)" stroke="#a77d47" stroke-width="1.5"/>
    <path d="M269 565h26l9 9h-25Z" fill="#84613c"/>
    ${screw(63, 609)}${screw(691, 611)}
    <path d="M38 38H629L583 114H38Z" fill="#09140f" stroke="#a35d33" stroke-width="4"/>
    <path d="M640 36H716V128l-39 16-37-15Z" fill="#172e19" stroke="#86a943" stroke-width="3"/>
    ${Array.from({ length: 7 }, (_, i) => `<path d="M${648 + i * 9} 40v${30 + i % 3 * 10}" stroke="${i % 2 ? "#426c31" : "#9cba4b"}" stroke-width="3"/>`).join("")}`;
}

await mkdir(output, { recursive: true });
const browser = await chromium.launch();
try {
  const page = await browser.newPage();
  for (const card of cards) {
    const face = await renderOperationCardSvg(page, {
      id: card.printingId, title: card.localizedTitle,
      rulesText: card.localizedRulesText, typeLabel: card.localizedTypeLabel,
      playCost: card.playCost, locale: "de", footer: `ORIGINALSET / ${card.collectorNumber}`,
    }, await readFile(new URL(artProposal.cards.find((entry) => entry.cardId === card.cardId).art, import.meta.url)));
    assert(face.layout.ruleFont >= 35 && face.layout.titleFont >= 38, `Unchanged type sizes: ${card.cardId}`);
    assert(face.layout.bottom <= face.layout.limit, `Rule text overflow: ${card.cardId}`);
    assert.equal(face.layout.lines.map((line) => line.text).join("").replace(/\s/gu, ""), card.localizedRulesText.replace(/\s/gu, ""));
    await page.setContent(face.svg);
    const baseId = await page.locator('[id$="-frame-base"]').getAttribute("id");
    if (!baseId) throw Error(`Missing current frame ${card.cardId}`);
    const id = baseId.slice(0, -"-frame-base".length);
    const svg = await page.evaluate(({ id, base, overlay }) => {
      const baseNode = document.getElementById(`${id}-frame-base`);
      const overlayNode = document.getElementById(`${id}-frame-overlay`);
      if (!baseNode || !overlayNode) throw Error("Missing bound proposal frame layers");
      baseNode.innerHTML = base;
      overlayNode.innerHTML = overlay;
      for (const node of document.querySelectorAll("svg > text"))
        if (node.textContent.startsWith("ORIGINALSET /")) {
          node.setAttribute("fill", "#765e3e");
          node.setAttribute("y", "1014");
        }
      return document.querySelector("svg").outerHTML;
    }, { id, base: frameBase(id), overlay: frameOverlay(id) });
    await writeCardFace(page, { ...face, svg }, fileURLToPath(new URL(`${card.cardId}-proposal.png`, output)));
    await writeFile(new URL(`${card.cardId}-proposal.svg`, output), svg);
    await page.setContent(svg);
    assert.equal(await page.locator('[id$="-field-cost"] text').first().textContent(), String(card.playCost));
    console.log(`${card.cardId}: new artwork, revised frame, complete ${face.layout.ruleFont}px rules, cost ${card.playCost}`);
  }
  const image = (card, proposed, interactive = false) => {
    const img = `<img src="${proposed ? `${card.cardId}-proposal.png` : `../../full/${card.printingId}.png`}" width="756" height="1056" alt="${card.localizedTitle}">`;
    return `<figure>${interactive ? `<button class="open" type="button" aria-label="${card.localizedTitle} vergrößern">${img}</button>` : img}<figcaption><strong>${card.localizedTitle}</strong><span>Nr. ${card.collectorNumber}${proposed ? " · Neues Motiv" : " · Bisher"}</span></figcaption></figure>`;
  };
  const style = `*{box-sizing:border-box}html{color-scheme:dark}body{margin:0;padding:24px;background:#231b15;color:#f5eddd;font:18px Arial,sans-serif}h1{font-size:29px;margin:0 0 8px}p{color:#d2bfa5;margin:0 0 24px}main{display:grid;grid-template-columns:repeat(auto-fit,minmax(280px,1fr));gap:22px;max-width:1700px;margin:auto}figure{margin:0;min-width:0}img{display:block;width:100%;height:auto}.open{display:block;width:100%;padding:0;border:0;border-radius:12px;background:transparent;cursor:zoom-in}button:focus-visible{outline:3px solid #e8bc78;outline-offset:3px}figcaption{padding:10px 0 12px;font-size:19px}figcaption span{display:block;font-size:14px;color:#c5b29b;margin-top:5px}a{color:#e4bd7a}.contact main{grid-template-columns:repeat(2,756px);max-width:none;gap:22px}.overview main{grid-template-columns:repeat(5,300px);max-width:none}.overview figcaption{font-size:16px}.overview figcaption span{font-size:13px}dialog{border:1px solid #a87c50;border-radius:10px;padding:12px;background:#302319;max-width:98vw;max-height:98vh}dialog::backdrop{background:#0b0501e8}.head,.nav{display:flex;justify-content:space-between;align-items:center;gap:12px}.head{margin-bottom:10px}.nav{margin-top:10px}dialog img{width:auto;height:calc(94vh - 120px);max-width:92vw;object-fit:contain;margin:auto}dialog button{background:#5b3d27;border:1px solid #b68b57;color:#fff;padding:8px 14px;border-radius:6px;cursor:pointer}@media(max-width:600px){body{padding:14px}main{grid-template-columns:repeat(2,minmax(0,1fr));gap:12px}figcaption{font-size:14px}figcaption span{font-size:11px}}`;
  const zoom = `<dialog id="zoom"><div class="head"><strong id="title"></strong><button id="close" type="button">Schließen</button></div><img id="image" alt=""><div class="nav"><button id="previous" type="button">← Vorherige</button><button id="next" type="button">Nächste →</button></div></dialog><script>const cards=[...document.querySelectorAll('figure')],zoom=document.querySelector('#zoom'),image=document.querySelector('#image');let selected=0;function show(index){selected=(index+cards.length)%cards.length;const figure=cards[selected];image.src=figure.querySelector('img').src;image.alt=figure.querySelector('img').alt;document.querySelector('#title').textContent=figure.querySelector('strong').textContent;if(!zoom.open)zoom.showModal()}cards.forEach((card,index)=>card.querySelector('button').addEventListener('click',()=>show(index)));document.querySelector('#close').addEventListener('click',()=>zoom.close());document.querySelector('#next').addEventListener('click',()=>show(selected+1));document.querySelector('#previous').addEventListener('click',()=>show(selected-1));document.addEventListener('keydown',event=>{if(zoom.open&&event.key==='ArrowRight')show(selected+1);if(zoom.open&&event.key==='ArrowLeft')show(selected-1)});</script>`;
  const html = (items, title, mode = "", interactive = false) => `<!doctype html><html lang="de"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${title}</title><style>${style}</style><body class="${mode}"><h1>${title}</h1><p>Zehn eigenständige Motive · linkes Metallstück vergrößert · Beige bis zum Rand${interactive ? " · Karte zum Vergrößern anklicken" : ""}</p><main>${items}</main>${interactive ? zoom : ""}</body></html>`;
  const ready = () => page.evaluate(async () => { await document.fonts.ready; await Promise.all([...document.querySelectorAll('main img')].map((img) => img.decode())); });
  await writeFile(new URL("index.html", output), html(cards.map((card) => image(card, true, true)).join(""), "Neuer Bildvorschlag · Operations 281–290", "", true));
  await page.setViewportSize({ width: 1636, height: 1250 });
  await page.goto(new URL("index.html", output).href);
  await ready();
  assert.equal(await page.locator("main figure").count(), 10);
  await page.locator(".open").first().click();
  assert.equal(await page.locator("#zoom").evaluate((dialog) => dialog.open), true);
  assert.equal(await page.locator("#title").textContent(), cards[0].localizedTitle);
  await page.keyboard.press("ArrowLeft");
  assert.equal(await page.locator("#title").textContent(), cards.at(-1).localizedTitle);
  await page.locator("#next").click();
  assert.equal(await page.locator("#title").textContent(), cards[0].localizedTitle);
  await page.locator("#close").click();
  await page.evaluate(() => document.body.classList.add("overview"));
  await page.screenshot({ path: fileURLToPath(new URL("overview.png", output)), fullPage: true });

  const examples = cards.filter((card) => [493, 495].includes(card.cardId));
  await writeFile(new URL("comparison.html", output), html(examples.map((card) => image(card, false) + image(card, true)).join(""), "Operations · Bisher und neuer Bildvorschlag", "contact"));
  await page.setViewportSize({ width: 1582, height: 1260 });
  await page.goto(new URL("comparison.html", output).href);
  await ready();
  await page.screenshot({ path: fileURLToPath(new URL("comparison.png", output)), fullPage: true });
  const contactSheet = async (selection, filename) => {
    const images = await Promise.all(selection.map(async (card) => `<figure><img src="data:image/png;base64,${(await readFile(new URL(`${card.cardId}-proposal.png`, output))).toString("base64")}" width="756" height="1056" alt="${card.localizedTitle}"><figcaption><strong>${card.localizedTitle}</strong><span>Nr. ${card.collectorNumber} · Neues Motiv</span></figcaption></figure>`));
    await page.setContent(html(images.join(""), "Vorschlag · Neue Operationsbilder", "contact"));
    await ready();
    await page.screenshot({ path: fileURLToPath(new URL(filename, output)), fullPage: true });
  };
  await contactSheet(examples, "proposal.png");
  for (let index = 0; index < cards.length; index += 2)
    await contactSheet(cards.slice(index, index + 2), `pair-${index / 2 + 1}.png`);
  console.log("Verified ten bound artworks, complete rules, costs and gallery navigation.");
} finally {
  await browser.close();
}
console.log(`Proposal only: ${fileURLToPath(output)}`);
