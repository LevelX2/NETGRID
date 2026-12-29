import { test } from "node:test";
import assert from "node:assert/strict";
import { assertRipImpactGlyphs, bindRipImpactTitle, ripTitleSelector } from "./rip-title-font.mjs";

const face = { id: "repeat_intrusion_patterns_rip-c019-de" };
const group = ripTitleSelector(face.id).slice(1, -5);
const label = '<text font-family="Impact,Arial Narrow,Arial">4</text>';
const svg = `<svg><g id="${group}"><text x="54" font-family="Impact,Arial Narrow,Arial">Äß™</text></g>${label}</svg>`;

test("sets the RIP title to Impact without changing the costs or the shared frame", () => {
  const title = bindRipImpactTitle(svg, face, { titleFitWidth: 514 });
  const target = new RegExp(
    `<g id="${group}"><text ([^>]+)>([^<]*)</text></g>`,
    "u",
  ).exec(title);
  assert.ok(target);
  const attributes = Object.fromEntries(
    [...target[1].matchAll(/([\w:-]+)\s*=\s*(["'])(.*?)\2/gu)].map(
      ([, name, , value]) => [name, value],
    ),
  );
  assert.deepEqual(
    [
      target[2],
      attributes.x,
      attributes["font-family"],
      attributes.textLength,
      attributes.lengthAdjust,
    ],
    ["Äß™", "54", "Impact", "514", "spacingAndGlyphs"],
  );
  assert.ok(title.includes(label));
  assert.throws(() => bindRipImpactTitle("<svg/>", face, {}), /RIP_TITLE_FIELD_MISSING/u);
});

function protocol(fonts) {
  return {
    send(method, params) {
      if (method === "DOM.getDocument") return { root: { nodeId: 1 } };
      if (method === "DOM.querySelector") {
        assert.equal(params.nodeId, 1);
        assert.equal(params.selector, "#title");
        return { nodeId: 2 };
      }
      assert.equal(method, "CSS.getPlatformFontsForNode");
      assert.equal(params.nodeId, 2);
      return { fonts };
    },
  };
}

const impact = { familyName: "Impact", postScriptName: "Impact", isCustomFont: false, glyphCount: 6 };
const fallback = { familyName: "Liberation Serif", postScriptName: "LiberationSerif", isCustomFont: false, glyphCount: 1 };

test("accepts only actual Impact platform glyphs", async () => {
  assert.deepEqual(await assertRipImpactGlyphs(protocol([impact]), "#title", "Test"), ["Impact/Impact"]);
  await assert.rejects(assertRipImpactGlyphs(protocol([impact, fallback]), "#title", "Test"), /RIP_IMPACT_REQUIRED:.*Liberation Serif/u);
  await assert.rejects(assertRipImpactGlyphs(protocol([{ ...impact, isCustomFont: true }]), "#title", "Test"), /RIP_IMPACT_REQUIRED/u);
});
