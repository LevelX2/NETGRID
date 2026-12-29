import assert from "node:assert/strict";
import { test } from "node:test";
import { cardSvg, geometry, illustrationBox, templateCard } from "../../docs/ui-designsets/maintenance-window/frames.mjs";

test("a portrait of equipment can clear the title without moving the frame or rules", () => {
  const box = geometry("node").art;
  const placement = { topInset: 76, fit: "xMidYMin slice" };
  const placed = illustrationBox(box, placement);
  assert.deepEqual(placed, { x: 40, y: 118, w: 676, h: 452, fit: "xMidYMin slice" });
  assert.equal(placed.y + placed.h, box.y + box.h);
  // The approved source's entire copper arm (source y >= 30) clears y=114.
  const scale = Math.max(placed.w / 1448, placed.h / 1086);
  assert.ok(placed.y + 30 * scale > 114);
  const card = templateCard("node");
  const svg = cardSvg(card, { titleFont: 50, typeFont: 30, ruleFont: 28, lines: [] }, {
    illustration: "generated",
    artDataUrl: "data:image/png;base64,AAAA",
    artPlacement: placement,
  });
  const images = [...svg.matchAll(/<image\b[^>]*>/gu)]
    .map(([tag]) =>
      Object.fromEntries(
        [...tag.matchAll(/([\w:-]+)\s*=\s*(["'])(.*?)\2/gu)].map(
          ([, name, , value]) => [name, value],
        ),
      ),
    )
    .filter((attributes) => attributes.href === "data:image/png;base64,AAAA");
  assert.deepEqual(
    images.map(({ x, y, width, height, preserveAspectRatio }) => [
      x,
      y,
      width,
      height,
      preserveAspectRatio,
    ]),
    [["40", "118", "676", "452", "xMidYMin slice"]],
  );
  assert.match(svg, /id="mw-template-node-artclip"><rect x="40" y="42" width="676" height="528"/);
  assert.match(svg, /M38 38H629L583 114H38Z/);
});

test("ordinary illustrations retain their full centered picture window", () => {
  const box = geometry("node").art;
  assert.deepEqual(illustrationBox(box), { ...box, fit: "xMidYMid slice" });
  assert.deepEqual(illustrationBox(box, null, "xMinYMid slice"), { ...box, fit: "xMinYMid slice" });
});

test("an unsupported Sentry placement fails before the separate renderer can ignore it", () => {
  const card = { ...templateCard("ice"), iceKind: "sentry" };
  assert.throws(() => cardSvg(card, {}, {
    illustration: "generated",
    artDataUrl: "data:image/png;base64,AAAA",
    artPlacement: { topInset: 76, fit: "xMidYMin slice" },
  }), /Unsupported sentry illustration placement/);
});

test("invalid placement fails instead of silently cropping differently", () => {
  const box = geometry("node").art;
  for (const placement of [
    {}, [], { topInset: -1, fit: "xMidYMin slice" },
    { topInset: 528, fit: "xMidYMin slice" },
    { topInset: 76.5, fit: "xMidYMin slice" },
    { topInset: 76, fit: "invalid" },
    { topInset: 76, fit: "xMidYMin slice", extra: true },
  ]) assert.throws(() => illustrationBox(box, placement), /Invalid illustration placement/);
  assert.throws(() => illustrationBox(box, null, "invalid"), /Invalid illustration fit/);
});
