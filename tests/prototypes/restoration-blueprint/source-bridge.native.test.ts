import "./adapter";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { expect, it } from "vitest";
import { authoredCardSpecByDefinitionId } from "../../../packages/cards/src/editor/index";
import { getPublicCardView } from "../../../packages/cards/src/server/index";
import { cardSpecSourceRefByDefinitionId } from "../../../packages/cards/src/engine/index";

const root = resolve(import.meta.dirname, "../../..");
const read = (name: string) =>
  readFileSync(
    resolve(root, "data/local/restoration-blueprint-prototype/inputs", name),
  );
const digest = (value: string | Buffer) =>
  createHash("sha256").update(value).digest("hex");
function record(value: unknown): Record<string, unknown> {
  if (!value || typeof value !== "object" || Array.isArray(value))
    throw Error("Expected bound source object");
  return value as Record<string, unknown>;
}
function canonical(value: unknown): string {
  if (Array.isArray(value)) return `[${value.map(canonical).join(",")}]`;
  if (value && typeof value === "object")
    return `{${Object.keys(value)
      .sort()
      .map((key) => `${JSON.stringify(key)}:${canonical(record(value)[key])}`)
      .join(",")}}`;
  const json = JSON.stringify(value);
  if (json === undefined) throw Error("Non-serializable source");
  return json;
}
const packet = record(
  JSON.parse(read("source-package.v2.json").toString("utf8")) as unknown,
);
if (!Array.isArray(packet.cards)) throw Error("Missing source cards");
const entry = record(
  packet.cards.find(
    (value: unknown) => record(record(value).slot).id === "mw-c04",
  ),
);
const artifact = record(entry.artifact);
const content = record(artifact.content);
const texts = record(content.texts);
const de = record(texts.de);
const en = record(texts.en);

it("binds the exact package, true original author input, SQL snapshot and current canonical revision", () => {
  expect(digest(read("source-package.v2.json"))).toBe(
    "1a0d3152d4bb38a475763dd6c9675319ccc32778c24b124d8e4786307789123c",
  );
  const bytes = read("original-author-input.json");
  expect(digest(bytes)).toBe(
    "586ed58c28022138cf2ad4a054905c7b62d31c1ff20307bad39244297ede5f46",
  );
  const original = record(JSON.parse(bytes.toString("utf8")) as unknown);
  const task = record(original.task);
  expect(task.id).toBe("bee4f17d-44a8-4fd1-b5c6-3ff31ce58897");
  expect(
    digest(JSON.stringify({ ...original, task: { ...task, inputHash: "" } })),
  ).toBe("2c6ea31ec7602ab8086984346c7ce17f9215bbd14c16c2d4bca66117e5928d86");
  expect(record(original.card).id).toBe("card:mw-c04");
  // The original request precedes the delivered revision; do not mislabel it as the new card body.
  expect(record(original.card).hash).toBe(
    "a4a71ac6aa8700b4ae880ee344c1deae970a9e621e851c6506b9952db8eaab51",
  );
  expect(packet.snapshotRevision).toBe(3535);
  expect(artifact.id).toBe("4f59afb1-372c-45c2-a693-235dbfacfd74");
  expect(artifact.hash).toBe(
    "c722c78070cf047c8b6e78df125aa3889789017fc1589d4b276c3a6b94044d33",
  );
  for (const value of [
    artifact,
    record(packet.skeleton),
    record(packet.setRules),
  ]) {
    const { id: _id, hash, ...basis } = value;
    expect(digest(canonical(basis))).toBe(hash);
  }
  expect(record(packet.project).setRevision).toBe(7);
  expect(
    record(record(packet.project).artifactHeads)[String(artifact.artifactId)],
  ).toBe(artifact.id);
  expect(entry.slot).toMatchObject({
    id: "mw-c04",
    state: "active",
    side: "corp",
    cardType: "agenda",
    rarity: "rare",
  });
  expect(record(record(packet.skeleton).content).slots).toContainEqual(
    entry.slot,
  );
});

it("preserves the exact DE/EN names, rule text, headers, rarity and source reference", () => {
  const spec = authoredCardSpecByDefinitionId(646)!;
  const view = getPublicCardView(646)!;
  expect(spec.identity.title).toBe(en.title);
  expect(spec.text.rulesText).toBe(en.rulesText);
  expect(spec.text.localizations!.de!.title).toBe(de.title);
  expect(spec.text.localizations!.de!.rulesText).toBe(de.rulesText);
  expect(view.localizations!.en.rulesText).toBe(en.rulesText);
  expect(view.localizations!.de.rulesText).toBe(de.rulesText);
  expect(de.subtitle).toBeNull();
  expect(en.subtitle).toBeNull();
  const characteristics = record(content.characteristics);
  expect(spec.engine.characteristics.numeric).toEqual({
    installCost: characteristics.installCost,
    memoryCost: characteristics.memoryCost,
    rezCost: characteristics.rezCost,
    trashCost: characteristics.trashCost,
    advancementRequirement: characteristics.advancementRequirement,
    agendaPoints: characteristics.agendaPoints,
  });
  expect(spec.engine.characteristics.subtypes).toEqual(
    characteristics.subtypes,
  );
  expect(characteristics.unique).toBe(false);
  expect(spec.engine.unique).toBeUndefined();
  expect(spec.printings[0]!.rarity).toBe(record(entry.slot).rarity);
  expect(spec.rules.references).toContainEqual(
    expect.objectContaining({
      reference: `studio:${artifact.artifactId}:${artifact.hash}`,
    }),
  );
  expect(cardSpecSourceRefByDefinitionId(646)!.sourcePath).toBe(
    "packages/cards/src/specs/maintenance-window/mw_c04_restoration-blueprint.card-spec.ts",
  );
});

it("binds the real Reserve Substation partner without inventing a second implemented card", () => {
  if (!Array.isArray(packet.relatedCanonicalCards))
    throw Error("Missing partner sources");
  const partner = record(
    packet.relatedCanonicalCards.find(
      (value: unknown) => record(value).artifactId === "card:mw-c16",
    ),
  );
  expect(partner.id).toBe("ff610942-bd2d-4447-a4f0-9b447b570fc8");
  expect(partner.hash).toBe(
    "2239acbdaf2dc7d44232e47b2c9a2f6c68a0ce2ef5756779f8f7f205e50f8df2",
  );
  const { id: _id, hash, ...basis } = partner;
  expect(digest(canonical(basis))).toBe(hash);
});
