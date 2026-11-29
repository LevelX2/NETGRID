import "./adapter";
import { createHash } from "node:crypto";
import { readFileSync, realpathSync } from "node:fs";
import { createRequire } from "node:module";
import { resolve } from "node:path";
import { expect, it } from "vitest";
import { getPublicCardView } from "../../../packages/cards/src/server/index";
import { authoredCardSpecByDefinitionId } from "../../../packages/cards/src/editor/index";
import { cardSpecSourceRefByDefinitionId } from "../../../packages/cards/src/engine/index";
import { getPlayerView } from "../../../packages/engine/src/index";
import { moveCorpCardToHq } from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import { corpMain } from "./fixture";

const root = resolve(import.meta.dirname, "../../..");
const sourcePath =
  "data/local/corp-function-prototypes/corp-635-637-source-package.json";
const controlPath =
  "data/local/corp-function-prototypes/corp-635-637-current-canonical-control.json";
const sha = (value: string | Buffer) =>
  createHash("sha256").update(value).digest("hex");
type OriginalRevision = {
  id: string;
  hash: string;
  artifactId: string;
  content: {
    texts: {
      de: { title: string; subtitle: null; rulesText: string };
      en: { title: string; subtitle: null; rulesText: string };
    };
    side: string;
    cardType: string;
    characteristics: Record<string, unknown>;
    designNotes: string;
  };
  [key: string]: unknown;
};
const sources = JSON.parse(readFileSync(resolve(root, sourcePath), "utf8")) as {
  originalPath: string;
  originalFileSha256: string;
  originalAgentInputHash: string;
  sourceInputSetRevision: number;
  sourceProjectId: string;
  cards: Array<{
    definitionId: number;
    slug: string;
    jsonPointer: string;
    artifact: OriginalRevision;
    reviewCoverage: {
      artifactId: string;
      revisionHash: string;
      passedRoles: string[];
    };
  }>;
};
function canonical(value: unknown): string {
  if (Array.isArray(value)) return `[${value.map(canonical).join(",")}]`;
  if (value && typeof value === "object")
    return `{${Object.entries(value)
      .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))
      .map(([key, child]) => `${JSON.stringify(key)}:${canonical(child)}`)
      .join(",")}}`;
  return JSON.stringify(value);
}

it("binds all three complete original revisions and nine exact-hash role passes without rewriting source history", () => {
  expect(sha(readFileSync(resolve(root, sourcePath)))).toBe(
    "788ed17a50a9aeee8717b8520b6b41fdbf8cdf1e189a8d7be729c932375a2810",
  );
  const bytes = readFileSync(sources.originalPath),
    original = JSON.parse(bytes.toString("utf8"));
  expect(sha(bytes)).toBe(sources.originalFileSha256);
  expect(
    sha(
      JSON.stringify({
        ...original,
        task: { ...original.task, inputHash: "" },
      }),
    ),
  ).toBe("54ecad400bec087a5ad979f7b734e2b200c141137ed9ad7058c8833461add275");
  expect(sources.sourceInputSetRevision).toBe(5);
  expect(sources.sourceProjectId).toBe(original.project.project.id);
  expect(sources.cards.map((card) => card.definitionId)).toEqual([
    635, 636, 637,
  ]);
  for (const card of sources.cards) {
    expect(card.artifact).toEqual(
      card.jsonPointer
        .slice(1)
        .split("/")
        .reduce((value, key) => value[key], original),
    );
    const { id: _id, hash, ...body } = card.artifact;
    expect(sha(canonical(body))).toBe(hash);
    expect(card.artifact.content.designNotes.length).toBeGreaterThan(1000);
    expect(card.reviewCoverage).toEqual(
      original.project.reviewCoverage.find(
        (entry: { artifactId: string; revisionHash: string }) =>
          entry.artifactId === card.artifact.artifactId &&
          entry.revisionHash === hash,
      ),
    );
    expect([...card.reviewCoverage.passedRoles].sort()).toEqual([
      "balance-reviewer",
      "naming-editor",
      "rules-editor",
    ]);
  }
});

it("binds the later read-only revision-6 control to the same exact three canonical heads", () => {
  expect(sha(readFileSync(resolve(root, controlPath)))).toBe(
    "99a34cea1fb96ac6af98d91756e90b9df30318de1d4998e8e199f26572d0e1e0",
  );
  const current = JSON.parse(readFileSync(resolve(root, controlPath), "utf8"));
  expect(current.setRevision).toBe(6);
  for (const card of sources.cards)
    expect(current.heads).toContainEqual(
      expect.objectContaining({
        artifactId: card.artifact.artifactId,
        revisionId: card.artifact.id,
        hash: card.artifact.hash,
        exactWholeRevisionUnchangedFromOriginal54ec: true,
      }),
    );
});

it.each(sources.cards)(
  "projects actual unchanged bilingual rules, header and provenance for $definitionId",
  (card) => {
    const spec = authoredCardSpecByDefinitionId(card.definitionId)!,
      view = getPublicCardView(card.definitionId)!;
    expect(view.localizations).toEqual(
      Object.fromEntries(
        Object.entries(card.artifact.content.texts).map(([locale, text]) => [
          locale,
          { title: text.title, rulesText: text.rulesText },
        ]),
      ),
    );
    expect(view.side).toBe(card.artifact.content.side);
    expect(view.cardType).toBe(card.artifact.content.cardType);
    expect({
      ...view.numeric,
      playCost: null,
      strength: view.strength.kind === "not_applicable" ? null : view.strength,
      subtypes: view.subtypes,
      unique: spec.engine.unique?.kind === "unique_by_title",
    }).toEqual(card.artifact.content.characteristics);
    expect(spec.rules.references).toContainEqual({
      source: "project_ruling",
      reference: `studio:${card.artifact.artifactId}:${card.artifact.hash}`,
    });
    expect(cardSpecSourceRefByDefinitionId(card.definitionId)?.sourcePath).toBe(
      `packages/cards/src/experimental/corp-functions/${card.slug}.card-spec.ts`,
    );
    expect(spec.printings[0]!.setId).toBe("testset");
  },
);

it("uses the own-worktree package sources instead of foreign dirty package links", () => {
  const fromAi = createRequire(resolve(root, "packages/ai/package.json"));
  for (const name of ["engine", "shared", "cards", "catalog", "decks"])
    expect(realpathSync(fromAi.resolve(`@netgrid/${name}`)).toLowerCase()).toBe(
      realpathSync(
        resolve(root, `packages/${name}/src/index.ts`),
      ).toLowerCase(),
    );
  expect(
    realpathSync(fromAi.resolve("@netgrid/runtime-data/card-spec-ai-hints")),
  ).toBe(
    realpathSync(
      resolve(root, "packages/runtime-data/src/card-spec-ai-hints.ts"),
    ),
  );
});

it("does not leak hidden titles, DE/EN or Studio revisions through the native opponent view", () => {
  const state = corpMain(635);
  moveCorpCardToHq(state, 636);
  moveCorpCardToHq(state, 637);
  expect(
    getPlayerView(state, "corp")
      .own.gripOrHq.map((card) => card.definitionId)
      .sort(),
  ).toEqual([635, 636, 637]);
  const opponent = getPlayerView(state, "runner"),
    serialized = JSON.stringify(opponent);
  expect(opponent.opponent).not.toHaveProperty("gripOrHq");
  for (const card of sources.cards)
    for (const text of [
      card.artifact.content.texts.de.title,
      card.artifact.content.texts.en.title,
      card.artifact.id,
      card.artifact.hash,
      card.artifact.artifactId,
    ])
      expect(serialized).not.toContain(text);
  expect(serialized).not.toContain("localizations");
});
