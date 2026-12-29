import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import { chromium } from "@playwright/test";
import { cardSvg, geometry, normalCardGeometry, templateCard, WIDTH, HEIGHT } from "../../docs/ui-designsets/maintenance-window/frames.mjs";
import { layoutCardFaces } from "./card-face-layout.mjs";
import { ruleTextGroups } from "./card-rule-symbols.mjs";
import { RUNNER_FRAME_PROFILES, runnerStrengthFieldSvg, runnerConsoleKindForCardSpec } from "./runner-card-frame.mjs";

let browser;
before(async () => { browser = await chromium.launch({ headless: true }); });
after(async () => { await browser?.close(); });

for (const family of Object.keys(RUNNER_FRAME_PROFILES)) {
  test(`the normal ${family} renderer uses its native dark frame without covering rules`, async () => {
    const page = await browser.newPage();
    try {
      await page.setContent("<html><body></body></html>");
      const card = {
        ...templateCard(family), id: `runner-${family}`, locale: "de",
        title: "Rahmenprobe", cost: 2, strength: family === "icebreaker" ? 3 : null,
        rulesText: "2 Credits: Ziehe 1 Karte.",
        paragraphs: ["2 Credits: Ziehe 1 Karte."],
        ruleGroups: [ruleTextGroups("2 Credits: Ziehe 1 Karte.")],
        geometry: geometry(family),
      };
      const layout = (await layoutCardFaces(page, [card]))[card.id];
      const svg = cardSvg(card, layout, { mode: "blueprint" });
      await page.setContent(svg);
      const result = await page.evaluate(() => {
        const bounds = (selector) => {
          const box = document.querySelector(selector).getBBox();
          return { x: box.x, y: box.y, right: box.x + box.width, bottom: box.y + box.height };
        };
        const ids = [...document.querySelectorAll("[id]")].map((node) => node.id);
        const missingReferences = [...document.querySelectorAll("[fill],[stroke],[clip-path]")].flatMap((node) =>
          ["fill", "stroke", "clip-path"].flatMap((name) => {
            const ref = /^url\(#(.+)\)$/.exec(node.getAttribute(name) ?? "");
            return ref && !document.getElementById(ref[1]) ? [ref[1]] : [];
          }),
        );
        return {
          families: [...document.querySelectorAll("[data-runner-family]")].map((node) => node.dataset.runnerFamily),
          base: bounds('[id$="-frame-base"]'), overlay: bounds('[id$="-frame-overlay"]'),
          rules: bounds('[id$="-field-rules"]'),
          strength: document.querySelector('[id$="-field-strength"]')?.textContent,
          rulesColour: document.querySelector('[id$="-field-rules"]').getAttribute("fill"),
          duplicateIds: ids.filter((id, index) => ids.indexOf(id) !== index), missingReferences,
        };
      });
      assert.deepEqual(result.families, [family, family]);
      assert.deepEqual(result.duplicateIds, []);
      assert.deepEqual(result.missingReferences, []);
      assert.equal(result.rulesColour, RUNNER_FRAME_PROFILES[family].ink);
      assert.ok(result.rules.y > 660, "The first rule line must clear the type strip and its separator.");
      assert.ok(result.rules.right <= card.geometry.rules.x + card.geometry.rules.width);
      assert.ok(result.rules.bottom <= card.geometry.rules.bottom);
      for (const bounds of [result.base, result.overlay]) {
        assert.ok(bounds.x >= 0 && bounds.y >= 0 && bounds.right <= WIDTH && bounds.bottom <= HEIGHT, JSON.stringify(bounds));
      }
      if (family === "icebreaker") assert.match(result.strength, /STÄRKE3/);
      else assert.equal(result.strength, undefined);
    } finally { await page.close(); }
  });
}

test("the shared Icebreaker dial localizes and safely prints its value", () => {
  for (const [locale, label] of Object.entries({ de: "STÄRKE", en: "STRENGTH", fr: "FORCE" }))
    assert.ok(runnerStrengthFieldSvg(4, locale, "decoder", "dial-test").includes(`>${label}</text>`));
  assert.ok(runnerStrengthFieldSvg("<", "en", "wall", "dial-test").includes("&lt;"));
  assert.throws(() => runnerStrengthFieldSvg(4, "xx", "sentry", "dial-test"), /Unsupported console locale/);
  assert.throws(() => runnerStrengthFieldSvg(4, "en", undefined, "dial-test"), /Missing explicit console design binding/);
});

test("native breaking targets select the console independently of titles and translated type names", () => {
  const spec = matches => ({
    identity: { cardType: "program", title: "A deliberately unrelated title" },
    engine: { characteristics: { subtypes: ["icebreaker", "killer"] },
      icebreakerAbilities: matches.map(match => ({kind:"break_subroutine", matches:match})) },
  });
  for (const [subtype, profile] of [["code_gate","decoder"],["wall","wall"],["sentry","sentry"]])
    assert.equal(runnerConsoleKindForCardSpec(spec([{kind:"ice_subtype",subtype}])),profile);
  assert.equal(runnerConsoleKindForCardSpec(spec([{kind:"ice_subtype_any_of",subtypes:["wall","code_gate"]}])),"universal");
  for (const subtype of ["pit_bull", "hellhound", "bloodhound", "watchdog"])
    assert.equal(runnerConsoleKindForCardSpec(spec([{kind:"ice_subtype",subtype}])),"sentry");
  assert.equal(runnerConsoleKindForCardSpec(spec([{kind:"ice_subtype_any_of",subtypes:["pit_bull","hellhound","bloodhound","watchdog"]}])),"sentry");
  assert.equal(runnerConsoleKindForCardSpec(spec([{kind:"ice_subtype_any_of",subtypes:["wall","pit_bull"]}])),"universal");
  assert.equal(runnerConsoleKindForCardSpec(spec([{kind:"any"} ])),"universal");
  assert.equal(runnerConsoleKindForCardSpec(spec([{kind:"selected_ice_subtype"}])),"universal");
  assert.equal(runnerConsoleKindForCardSpec({identity:{cardType:"program"},engine:{characteristics:{subtypes:[]}}}),"program");
  const encounterTrash = spec([]);
  encounterTrash.engine.runnerUtilityLongtail = { kind: "strength_bound_stealth_trash" };
  assert.equal(runnerConsoleKindForCardSpec(encounterTrash), "universal");
  assert.throws(() => runnerConsoleKindForCardSpec(spec([])), /no native breaking ability/);
  assert.throws(() => runnerConsoleKindForCardSpec(spec([{kind:"unknown"}])), /MATCHER_UNSUPPORTED/);
  assert.throws(() => runnerConsoleKindForCardSpec(spec([{kind:"ice_subtype",subtype:"unknown"}])), /TARGET_UNSUPPORTED/);
  assert.throws(() => runnerConsoleKindForCardSpec(spec([{kind:"ice_subtype_any_of",subtypes:[]}])), /nonempty target list/);
});

test("program and breaker displays are equal apertures integrated into the frame and keep all type and rule text clear", async () => {
  const page = await browser.newPage({viewport:{width:WIDTH,height:HEIGHT}});
  let aperture;
  try {
    for (const kind of ["program","decoder","wall","sentry","universal"]) {
      const family = kind === "program" ? "program" : "icebreaker";
      for (const locale of ["de","en","fr"]) {
        await page.setContent("<html><body></body></html>");
        const card = {...templateCard(family), id:`console-${kind}-${locale}`, locale,
          consoleKind:kind, title:"Console", cost:2, strength:family==="program"?null:3,
          rulesText:"2 Credits: Ziehe 1 Karte.", paragraphs:["2 Credits: Ziehe 1 Karte."],
          ruleGroups:[ruleTextGroups("2 Credits: Ziehe 1 Karte.")], geometry:geometry(family)};
        const layout = (await layoutCardFaces(page,[card]))[card.id];
        await page.setContent(`<style>body{margin:0}svg{display:block}</style>${cardSvg(card,layout,{mode:"blueprint"})}`);
        const result = await page.evaluate(() => {
          const box=node=>{const b=node.getBoundingClientRect();return {x:b.x,y:b.y,right:b.right,bottom:b.bottom,width:b.width,height:b.height};};
          return {aperture:box(document.querySelector("[data-console-aperture]")),
            kind:document.querySelector("[data-console-display]").dataset.consoleDisplay,
            seam:box(document.querySelector("[data-console-seam]")),type:box(document.querySelector('[id$="-field-type"]')),
            text:[...document.querySelectorAll('[id$="-field-rules"] text')].map(box),
            programText:document.querySelector('[id$="-field-console"]')?.textContent};
        });
        if (!aperture) aperture=result.aperture;
        else assert.deepEqual(result.aperture,aperture);
        assert.equal(result.kind,kind);
        assert.equal(result.aperture.width,92);
        assert.equal(result.aperture.height,92);
        assert.ok(result.seam.bottom < result.type.y);
        if (family === "program") assert.equal(result.programText,"");
        for (const text of result.text) {
          const x=Math.max(text.x,Math.min(654,text.right)),y=Math.max(text.y,Math.min(946,text.bottom));
          assert.ok(Math.hypot(654-x,946-y)>51,"Rule text must clear the inset display.");
        }
      }
    }
  } finally {await page.close();}
});

test("edited long printings retain their type's standard picture and text windows", () => {
  for (const [id, family] of [
    [644, "hardware"], [650, "hardware"], [651, "resource"],
    [675, "node"], [676, "hardware"], [677, "resource"],
    [684, "operation"], [686, "program"], [687, "program"],
    [700, "upgrade"], [710, "icebreaker"], [712, "icebreaker"],
  ]) {
    for (const locale of ["de", "en"]) {
      const actual = normalCardGeometry(id, family, "wall", locale);
      const standard = geometry(family);
      assert.deepEqual(actual.art, standard.art);
      for (const key of ["x", "y", "width"]) assert.equal(actual.type[key], standard.type[key]);
      for (const key of ["x", "y", "width", "bottom", "exclusions"]) assert.deepEqual(actual.rules[key], standard.rules[key]);
      assert.ok(actual.rules.min >= standard.rules.min);
    }
  }
});
