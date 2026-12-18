import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import type { CardSpec } from "../packages/cards/src/contracts";
import {
  GENERATED_CARD_SPECS,
  GENERATED_CARD_SPEC_SOURCE_REFS,
} from "../packages/cards/src/generated/card-spec-import-index";

const root = new URL("../", import.meta.url);
const mapping = JSON.parse(
  readFileSync(
    new URL(
      "docs/set-design/sets/maintenance-window/implementation-bindings-166.json",
      root,
    ),
    "utf8",
  ),
) as {
  base: string;
  expectedCostCurve: number[];
  affected: Array<{
    collector: string;
    definitionId: number;
    printingId: string;
    newDe: string;
    newCost: number | null;
    newType: string;
    newSubtypes: string[];
    draft?: string;
  }>;
};
const git = (args: string[]) =>
  execFileSync("git", args, {
    cwd: root,
    encoding: "utf8",
    env: { ...process.env, GIT_NO_LAZY_FETCH: "1" },
  });
const src = (id: number) =>
  GENERATED_CARD_SPEC_SOURCE_REFS.find((r) => r.cardDefinitionId === id)
    ?.sourcePath;
const referenced = GENERATED_CARD_SPECS as readonly CardSpec[];
const current = referenced.flatMap((spec) =>
  spec.printings
    .filter((p) => p.setId === "maintenance-window")
    .map((p) => ({ p, spec })),
);
assert.equal(current.length, 166);
assert.equal(
  new Set(current.map((c) => c.spec.identity.cardDefinitionId)).size,
  166,
);
assert.equal(new Set(current.map((c) => c.p.printingId)).size, 166);
assert.equal(new Set(current.map((c) => c.p.collectorNumber)).size, 166);
assert.equal(current.filter((c) => c.spec.identity.side === "corp").length, 83);
assert.equal(
  current.filter((c) => c.spec.identity.side === "runner").length,
  83,
);

const diff = git([
  "diff",
  "--name-only",
  mapping.base,
  "--",
  "packages/cards/src/specs/",
])
  .trim()
  .split("\n")
  .filter(Boolean);
const planned = mapping.affected.map((r) => src(r.definitionId));
assert.deepEqual(
  diff.sort(),
  planned.sort(),
  "Exakt die 74 festgelegten CardSpecs, keine Fremdsets",
);
const baseline = git([
  "ls-tree",
  "-r",
  "--name-only",
  mapping.base,
  "packages/cards/src/specs/maintenance-window",
])
  .trim()
  .split("\n");
assert.equal(baseline.length, 154);
assert.equal(baseline.filter((p) => !diff.includes(p)).length, 92);
assert.equal(mapping.affected.filter((r) => r.draft).length, 12);

function price(spec: CardSpec) {
  const c = spec.engine.characteristics;
  const price = c.playCost;
  if (typeof price === "number") return price;
  if (price?.kind === "fixed") return price.credits;
  if (price) throw new Error("Unerwartete variable Kosten: " + spec.identity.title);
  return c.numeric.installCost ?? c.numeric.rezCost;
}
const checks: string[] = [];
for (const row of mapping.affected) {
  const c = current.find((c) => c.p.collectorNumber === row.collector);
  assert.ok(c, row.collector);
  assert.equal(c.p.printingId, row.printingId, row.collector);
  assert.equal(
    c.spec.identity.cardDefinitionId,
    row.definitionId,
    row.collector,
  );
  assert.ok(
    c.spec.text.rulesText?.trim() &&
      c.spec.text.localizations?.de?.rulesText?.trim(),
    row.collector,
  );
  const title = c.spec.text.localizations?.de?.title;
  if (title !== row.newDe)
    checks.push(`${row.collector}: Titel "${title}" statt "${row.newDe}"`);
  if (price(c.spec) !== row.newCost)
    checks.push(
      `${row.collector}: Kosten ${String(price(c.spec))} statt ${row.newCost}`,
    );
  if (c.spec.identity.cardType !== row.newType)
    checks.push(
      `${row.collector}: Typ ${c.spec.identity.cardType} statt ${row.newType}`,
    );
  const actual = [...c.spec.engine.characteristics.subtypes].sort().join(", ");
  if (actual !== [...row.newSubtypes].sort().join(", "))
    checks.push(
      `${row.collector}: Subtypen ${actual} statt ${row.newSubtypes.join(", ")}`,
    );
}
const curve = Array.from({ length: 16 }, () => 0);
const free = { corp: 0, runner: 0 };
let agendas = 0;
for (const { spec } of current) {
  if (spec.identity.cardType === "agenda") {
    agendas++;
    continue;
  }
  const cost = price(spec);
  assert.ok(
    typeof cost === "number" &&
      Number.isInteger(cost) &&
      cost >= 0 &&
      cost <= 15,
    spec.identity.title,
  );
  curve[cost] = (curve[cost] ?? 0) + 1;
  if (cost === 0) free[spec.identity.side]++;
}
console.log(
  JSON.stringify(
    {
      cards: 166,
      corp: 83,
      runner: 83,
      agendas,
      curve,
      free,
      untouched: 92,
      untouchedOtherSets: 5,
      checks,
    },
    null,
    2,
  ),
);
assert.deepEqual(checks, []);
assert.equal(agendas, 12);
assert.deepEqual(curve, mapping.expectedCostCurve);
assert.deepEqual(free, { corp: 18, runner: 21 });
