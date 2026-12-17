import assert from "node:assert/strict";

const impact = "Impact";
const impactPostScript = /^(?:Impact|ImpactMT|Impact-Regular)$/iu;
const escapeSelectorPart = (id) => id.replace(/[^a-z0-9-]/giu, "");

export function ripTitleSelector(id) {
  return `#mw-${escapeSelectorPart(id)}-field-title text`;
}

/** Narrow to the one visible title only. Common frames and costs keep their site defaults. */
export function bindRipImpactTitle(svg, face, layout) {
  const selector = ripTitleSelector(face.id);
  const titleGroup = `<g id="${selector.slice(1, -5)}"><text `;
  const start = svg.indexOf(titleGroup);
  assert.ok(start >= 0, `RIP_TITLE_FIELD_MISSING: ${face.id}`);
  assert.equal(svg.indexOf(titleGroup, start + 1), -1, `RIP_TITLE_FIELD_AMBIGUOUS: ${face.id}`);
  const end = svg.indexOf(">", start + titleGroup.length);
  assert.ok(end >= 0, `RIP_TITLE_FIELD_INVALID: ${face.id}`);
  const opening = svg.slice(start, end);
  const old = 'font-family="Impact,Arial Narrow,Arial"';
  assert.ok(opening.includes(old), `RIP_TITLE_FRAME_DIVERGED: ${face.id}`);
  let title = opening.replace(old, `font-family="${impact}"`);
  if (layout.titleFitWidth !== undefined && !title.includes("textLength=")) {
    assert.ok(Number.isFinite(layout.titleFitWidth) && layout.titleFitWidth > 0);
    title += ` textLength="${layout.titleFitWidth}" lengthAdjust="spacingAndGlyphs"`;
  }
  return svg.slice(0, start) + title + svg.slice(end);
}

export async function assertRipImpactGlyphs(cdp, selector, label) {
  const { root: { nodeId: documentId } } = await cdp.send("DOM.getDocument");
  const { nodeId } = await cdp.send("DOM.querySelector", { nodeId: documentId, selector });
  assert.ok(nodeId, `RIP_TITLE_FONT_PROBE_MISSING: ${label}`);
  const { fonts } = await cdp.send("CSS.getPlatformFontsForNode", { nodeId });
  const used = fonts.filter(({ glyphCount }) => glyphCount > 0);
  assert.ok(
    used.length > 0 && used.every(({ familyName, postScriptName, isCustomFont }) =>
      familyName.toLowerCase() === impact.toLowerCase() &&
      impactPostScript.test(postScriptName) && !isCustomFont),
    `RIP_IMPACT_REQUIRED: ${label}; used ${used.map(({ familyName, postScriptName, glyphCount }) => `${familyName}/${postScriptName} (${glyphCount})`).join(", ") || "no glyphs"}. Use a locally installed, licensed Impact; no substitute.`,
  );
  return [...new Set(used.map(({ familyName, postScriptName }) => `${familyName}/${postScriptName}`))];
}

/** Assert the actual glyphs for each title before measuring or writing any images. */
export async function preflightRipImpact(page, cdp, faces) {
  await cdp.send("DOM.enable");
  await cdp.send("CSS.enable");
  await page.setContent('<meta charset="utf-8"><main></main>');
  const titles = ["Impact ÄÖÜäöü ß ™", ...new Set(faces.map(({ title }) => title))];
  await page.evaluate(async (titles) => {
    const main = document.querySelector("main");
    for (const [index, title] of titles.entries()) {
      const probe = document.createElement("span");
      probe.id = `rip-font-${index}`;
      probe.style.cssText = 'display:block;font:38px Impact,"Arial Black",sans-serif';
      probe.textContent = title;
      main.append(probe);
    }
    await document.fonts.ready;
  }, titles);
  const resolved = new Set();
  for (const [index, title] of titles.entries())
    for (const font of await assertRipImpactGlyphs(cdp, `#rip-font-${index}`, title))
      resolved.add(font);
  return [...resolved];
}
