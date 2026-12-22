import assert from "node:assert/strict";
import test from "node:test";
import { selectTests } from "./test-impact.mjs";

const card =
  "packages/cards/src/specs/maintenance-window/mw_c24_integrity-anchor.card-spec.ts";
const web = "apps/web/app/chronicle.test.tsx";
const other = "apps/web/app/unrelated.test.ts";
const engine = "packages/engine/src/index-tests/native.test.ts";
const helper = "tests/maintenance-window/fixture.ts";
const runtime = "packages/runtime-data/src/runtime-data.test.ts";
const browser = "packages/runtime-data/src/browser-display-assets.test.ts";
const sources = {
  [web]: 'import { setup } from "../../../tests/maintenance-window/fixture"',
  [helper]: 'export { setup } from "./scenario"',
  "tests/maintenance-window/scenario.ts":
    'import "./fixture"\nconst source = 672;',
  [engine]: 'it("Calibration Station", () => {})',
  "packages/runtime-data/src/display-assets.ts":
    'import images from "../../../data/card-assets/maintenance-window/cards.images.json";',
  [runtime]:
    'import { maintenanceWindowCardImageData } from "./display-assets";',
  [browser]: 'import { fullCardImageCollections } from "./display-assets";',
  "tests/cards/binding.test.ts": 'expect(ability.key).toBe("select_subtype")',
  [other]: "const otherId = 16720;",
};
function select(changed, cards = []) {
  return selectTests({
    files: Object.keys(sources),
    read: (file) => sources[file],
    changed,
    cards,
  }).plan;
}
test("a single definition selects untouched tests by identity, capability and cyclic fixture imports", () => {
  const plan = select(
    [card],
    [
      [
        card,
        'cardDefinitionId: cardDefinitionId(672), title: "Calibration Station", capabilityKey("select_subtype")',
      ],
    ],
  );
  assert.deepEqual(
    plan.flatMap((group) => group.files).sort(),
    [web, engine, "tests/cards/binding.test.ts"].sort(),
  );
  assert.ok(plan.every((group) => !group.all));
});
test("a fixture modification propagates without a card change", () => {
  assert.deepEqual(
    select([helper]).flatMap((group) => group.files),
    [web],
  );
});
test("keeps titles with apostrophes intact and includes shared effects without counting them as direct coverage", () => {
  const effect = 'const spec = { effects: [{ kind: "take_hosted_credits" }] };';
  const plan = (text) =>
    selectTests({
      files: [web, other, engine],
      changed: [card],
      cards: [[card, text]],
      read: (file) =>
        file === web
          ? "Workers' Fund"
          : file === other
            ? "take_hosted_credits"
            : "Workers' Club",
    }).plan;
  const direct = plan(effect + `const title = { title: "Workers' Fund" };`);
  const group = (groups, suite) =>
    groups.find((entry) => entry.suite === suite);
  assert.deepEqual(
    [...group(direct, "apps/web").files].sort(),
    [web, other].sort(),
  );
  assert.equal(group(direct, "apps/web").all, false);
  assert.equal(group(direct, "packages/engine").all, true);
  assert.equal(group(plan(effect), "apps/web").all, true);
});
test("multi-card changes, unknown cards and shared language or set data cover the whole web suite", () => {
  for (const changed of [
    [card, card.replace("c24", "c25")],
    [card],
    ["apps/web/i18n/card-rule-translations/additional.fr.json"],
    ["packages/cards/src/sets/maintenance-window.set-spec.ts"],
    ["apps/web/messages/fr.json"],
  ]) {
    const group = select(changed).find((group) => group.suite === "apps/web");
    assert.equal(group.all, true);
    assert.deepEqual(group.files, [web, other]);
  }
});
test("a single changed test stays focused", () => {
  assert.deepEqual(select([other]), [
    { suite: "apps/web", all: false, files: [other] },
  ]);
});
test("a full-card manifest selects the runtime data tests via the generated imports", () => {
  const manifest = "data/card-assets/maintenance-window/cards.images.json";
  assert.deepEqual(select([manifest]), [
    { suite: "packages/runtime-data", all: false, files: [runtime, browser] },
  ]);
  assert.deepEqual(select([runtime]), [
    { suite: "packages/runtime-data", all: false, files: [runtime] },
  ]);
});
test("editing an unrelated web test cannot hide a missing card assignment", () => {
  const result = selectTests({
    files: Object.keys(sources).reverse(),
    read: (file) => sources[file],
    changed: [other, card],
    cards: [[card, "cardDefinitionId: 8080"]],
  });
  const webGroup = result.plan.find((group) => group.suite === "apps/web");
  assert.equal(webGroup.all, true);
  assert.deepEqual([...webGroup.files].sort(), [web, other].sort());
  assert.ok(result.reasons.includes("keine Webzuordnung zur Karte"));
});
test("also covers dynamic capability inventories without treating them as card-specific coverage", () => {
  const inventory = "apps/web/i18n/all.test.ts";
  const run = (text) =>
    selectTests({
      files: [web, other, inventory],
      changed: [card],
      cards: [[card, text]],
      read: (file) =>
        file === inventory
          ? "listPublicCardViews().map(c => c.capabilityText)"
          : file === web
            ? "cardDefinitionId: 672"
            : "",
    }).plan[0];
  assert.deepEqual(run("cardDefinitionId: 672").files, [web, inventory]);
  assert.equal(run("cardDefinitionId: 777").all, true);
});
