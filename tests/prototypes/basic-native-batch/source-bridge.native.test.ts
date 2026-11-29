import "./adapter";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { expect, it } from "vitest";
import { getPublicCardView } from "../../../packages/cards/src/server/index";
import { authoredCardSpecByDefinitionId } from "../../../packages/cards/src/editor/index";
import { cardSpecSourceRefByDefinitionId } from "../../../packages/cards/src/engine/index";

const sourceBytes = readFileSync(
  new URL(
    "../../../data/local/basic-native-batch/source-package.v2.json",
    import.meta.url,
  ),
);
type Text = { title: string; subtitle: null; rulesText: string };
type Revision = {
  id: string;
  artifactId: string;
  hash: string;
  content: {
    texts: { de: Text; en: Text };
    characteristics: {
      installCost: number | null;
      rezCost: number | null;
      playCost: number | null;
      memoryCost: number | null;
      trashCost: number | null;
      strength: number | null;
      advancementRequirement: number | null;
      agendaPoints: number | null;
      unique: boolean;
      subtypes: string[];
    };
    designNotes: string;
  };
};
const source = JSON.parse(sourceBytes.toString("utf8")) as {
  setRevision: number;
  snapshotRevision: number;
  targets: Revision[];
  allocations: { cardId: number; slotId: string }[];
};
const bindings = [
  [
    647,
    "mw-r19",
    "23dd1a6d-e924-434e-ba15-412adafecce0",
    "4ec78a74b3ee79b0a08a4dcea9e219199b91b479a82bcb7e3c76d82233f561f8",
    "rig-doctor",
  ],
  [
    648,
    "mw-c05",
    "7a3feb5d-7bd7-4a12-b89f-cf7887cd647d",
    "2104e9848f1c4b212c79bdfb30801721930350b79cf5db3d1a5d1d1f3441d088",
    "generational-project",
  ],
  [
    649,
    "mw-c25",
    "f7839e4e-38dc-4654-a85b-45769ce5ed54",
    "05d105b4e49498002d7d7ace5f13741f831e29c50fd5fddeee4b37f496d1fe15",
    "work-order",
  ],
] as const;
it("binds the lossless v2 source bytes, revision 7 and snapshot 8653 without promoting old review passes", () => {
  expect(createHash("sha256").update(sourceBytes).digest("hex")).toBe(
    "5e38d4b9db32033220a02ee291abf69e1e1b06554294dc1b74f9da50b3d8301f",
  );
  expect(source.setRevision).toBe(7);
  expect(source.snapshotRevision).toBe(8653);
  expect(source.targets).toHaveLength(3);
});
it.each(bindings)(
  "preserves exact canonical values, DE/EN wording and source provenance for %s",
  (id, slot, revisionId, hash, slug) => {
    const artifact = source.targets.find(
      (target) => target.artifactId === `card:${slot}`,
    )!;
    expect(artifact).toMatchObject({ id: revisionId, hash });
    expect(artifact.content.designNotes.length).toBeGreaterThan(1000);
    const spec = authoredCardSpecByDefinitionId(id)!,
      publicCard = getPublicCardView(id)!;
    expect(spec.identity.title).toBe(artifact.content.texts.en.title);
    expect(spec.text.rulesText).toBe(artifact.content.texts.en.rulesText);
    expect(spec.text.localizations?.de).toMatchObject({
      title: artifact.content.texts.de.title,
      rulesText: artifact.content.texts.de.rulesText,
    });
    expect(publicCard.localizations?.en).toMatchObject({
      title: artifact.content.texts.en.title,
      rulesText: artifact.content.texts.en.rulesText,
    });
    expect(spec.engine.characteristics.numeric).toEqual(
      Object.fromEntries(
        [
          "installCost",
          "memoryCost",
          "rezCost",
          "trashCost",
          "advancementRequirement",
          "agendaPoints",
        ].map((key) => [
          key,
          artifact.content.characteristics[
            key as keyof typeof artifact.content.characteristics
          ],
        ]),
      ),
    );
    expect(spec.engine.characteristics.playCost).toEqual(
      artifact.content.characteristics.playCost === null
        ? null
        : { kind: "fixed", credits: artifact.content.characteristics.playCost },
    );
    expect(spec.engine.unique !== undefined).toBe(
      artifact.content.characteristics.unique,
    );
    expect(cardSpecSourceRefByDefinitionId(id)?.sourcePath).toBe(
      `packages/cards/src/experimental/basic-native-batch/${slug}.card-spec.ts`,
    );
    expect(spec.rules.references).toContainEqual({
      source: "project_ruling",
      reference: `studio:card:${slot}:${hash}`,
    });
  },
);
