import "./adapter";
import { readFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { resolve } from "node:path";
import { expect, it } from "vitest";
import { getPublicCardView } from "../../../packages/cards/src/server/index";
import { authoredCardSpecByDefinitionId } from "../../../packages/cards/src/editor/index";
import { cardSpecSourceRefByDefinitionId } from "../../../packages/cards/src/engine/index";

const root = resolve(import.meta.dirname, "../../..");
const read = (file: string) => readFileSync(resolve(root, file));
const digest = (value: string | Buffer) =>
  createHash("sha256").update(value).digest("hex");
const packet = JSON.parse(
  read("data/local/mongoose-prototype/source-package.json").toString("utf8"),
);
const artifact = packet.cards[0].artifact;
function canonical(value: unknown): string {
  if (Array.isArray(value)) return `[${value.map(canonical).join(",")}]`;
  if (value && typeof value === "object")
    return `{${Object.keys(value)
      .sort()
      .map(
        (key) =>
          `${JSON.stringify(key)}:${canonical((value as Record<string, unknown>)[key])}`,
      )
      .join(",")}}`;
  return JSON.stringify(value);
}

it("binds the full unchanged canonical revision, slot, current common contract and original input", () => {
  const bytes = read("data/local/mongoose-prototype/original-input.json");
  expect(digest(bytes)).toBe(
    "6ed9415ad2f8288913889d1b9aeda4e6d1911807f09400a1cefed3b078cf1e74",
  );
  const original = JSON.parse(bytes.toString("utf8"));
  expect(
    digest(
      JSON.stringify({
        ...original,
        task: { ...original.task, inputHash: "" },
      }),
    ),
  ).toBe("54ecad400bec087a5ad979f7b734e2b200c141137ed9ad7058c8833461add275");
  const originals: unknown[] = [];
  function visit(value: unknown): void {
    if (!value || typeof value !== "object") return;
    if (!Array.isArray(value)) {
      const v = value as Record<string, unknown>;
      if (
        v.id === artifact.id &&
        v.artifactId === artifact.artifactId &&
        v.hash === artifact.hash
      )
        originals.push(v);
    }
    for (const child of Object.values(value)) visit(child);
  }
  visit(original);
  expect(originals).toContainEqual(artifact);
  for (const revision of [artifact, packet.skeleton, packet.setRules]) {
    const { id: _id, hash, ...basis } = revision;
    expect(digest(canonical(basis))).toBe(hash);
  }
  expect(artifact.id).toBe("2e762d24-9c1a-4d9b-af79-022c9844e889");
  expect(artifact.hash).toBe(
    "9ddb5a3e0f55e0946216521ebf8a8a56cfcc40754f652b561ea8cf943c135bc0",
  );
  expect(artifact.content.designNotes.length).toBeGreaterThan(1000);
  expect(packet.cards[0].slot).toMatchObject({
    id: "mw-c08",
    state: "active",
    rarity: "common",
    side: "corp",
    cardType: "ice",
  });
  expect(packet.skeleton.content.slots).toContainEqual(packet.cards[0].slot);
  expect(packet.project.setRevision).toBe(7);
  expect(packet.project.artifactHeads[artifact.artifactId]).toBe(artifact.id);
});

it("projects every DE/EN rule and header from the actual authored native CardSpec", () => {
  const spec = authoredCardSpecByDefinitionId(645)!;
  const view = getPublicCardView(645)!;
  expect(spec.identity.title).toBe(artifact.content.texts.en.title);
  expect(spec.identity.side).toBe(artifact.content.side);
  expect(spec.identity.cardType).toBe(artifact.content.cardType);
  expect(spec.text.rulesText).toBe(artifact.content.texts.en.rulesText);
  expect(spec.text.localizations!.de!.rulesText).toBe(
    artifact.content.texts.de.rulesText,
  );
  expect(view.localizations!.en.rulesText).toBe(
    artifact.content.texts.en.rulesText,
  );
  expect(view.localizations!.de.rulesText).toBe(
    artifact.content.texts.de.rulesText,
  );
  expect(spec.engine.characteristics.numeric).toEqual({
    installCost: null,
    memoryCost: null,
    rezCost: 2,
    trashCost: null,
    advancementRequirement: null,
    agendaPoints: null,
  });
  expect(spec.engine.characteristics.playCost).toBeNull();
  expect(spec.engine.characteristics.strength).toEqual(
    artifact.content.characteristics.strength,
  );
  expect(spec.engine.characteristics.subtypes).toEqual(
    artifact.content.characteristics.subtypes,
  );
  expect(artifact.content.characteristics.unique).toBe(false);
  expect(spec.printings[0]!.rarity).toBe(packet.cards[0].slot.rarity);
  expect(spec.rules.references).toContainEqual(
    expect.objectContaining({
      source: "project_ruling",
      reference: `studio:${artifact.artifactId}:${artifact.hash}`,
    }),
  );
  expect(cardSpecSourceRefByDefinitionId(645)!.sourcePath).toBe(
    "packages/cards/src/experimental/mongoose/mongoose.card-spec.ts",
  );
});
