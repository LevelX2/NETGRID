import "./adapter";
import { createHash } from "node:crypto";
import { readFileSync, realpathSync } from "node:fs";
import { createRequire } from "node:module";
import { resolve } from "node:path";
import { expect, it } from "vitest";
import { getPublicCardView } from "../../../packages/cards/src/server/index";
import { authoredCardSpecByDefinitionId } from "../../../packages/cards/src/editor/index";
import { cardSpecSourceRefByDefinitionId } from "../../../packages/cards/src/engine/index";
import {
  createGameAfterSetup,
  getPlayerView,
} from "../../../packages/engine/src/index";
import { validateAssignmentDecks } from "../../../scripts/lib/set-design-playtest-contract";
import {
  boundDeckFixture,
  fileHash,
  root,
  sourcePath,
  sources,
} from "./binding";

function canonical(value: unknown): string {
  if (Array.isArray(value)) return `[${value.map(canonical).join(",")}]`;
  if (value && typeof value === "object")
    return `{${Object.entries(value)
      .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))
      .map(([key, child]) => `${JSON.stringify(key)}:${canonical(child)}`)
      .join(",")}}`;
  return JSON.stringify(value);
}
const digest = (value: string | Buffer) =>
  createHash("sha256").update(value).digest("hex");

it("binds the lossless three-card package to the original producer hash, exact immutable revisions and three exact-hash passes", () => {
  expect(fileHash(sourcePath)).toBe(
    "6b2d4a5e4e4b681a630e8ed46565d9dd6a4af2945d48adf4595098a3cb518284",
  );
  const bytes = readFileSync(sources.originalPath),
    original = JSON.parse(bytes.toString("utf8"));
  expect(digest(bytes)).toBe(sources.originalFileSha256);
  expect(
    digest(
      JSON.stringify({
        ...original,
        task: { ...original.task, inputHash: "" },
      }),
    ),
  ).toBe(sources.originalAgentInputHash);
  expect(sources.originalAgentInputHash).toBe(
    "54ecad400bec087a5ad979f7b734e2b200c141137ed9ad7058c8833461add275",
  );
  expect(sources.cards.map((card) => card.definitionId)).toEqual([
    632, 633, 634,
  ]);
  for (const card of sources.cards) {
    const source = card.jsonPointer
      .slice(1)
      .split("/")
      .reduce((value, key) => value[key], original);
    expect(card.artifact).toEqual(source);
    const { id: _id, hash, ...revision } = card.artifact;
    expect(digest(canonical(revision))).toBe(hash);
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

it("confirms unchanged selected heads in the later read-only set-revision-6 control without asserting a global release", () => {
  const path =
    "data/local/runner-economy-draw-prototypes/current-canonical-control.json";
  expect(fileHash(path)).toBe(
    "87982a43175e6e2837bfcd5beb39207c5da8b6980ea3465b219062edb263eeff",
  );
  const current = JSON.parse(readFileSync(resolve(root, path), "utf8"));
  expect(current.setRevision).toBe(6);
  for (const card of sources.cards)
    expect(current.heads).toContainEqual({
      artifactId: card.artifact.artifactId,
      id: card.artifact.id,
      hash: card.artifact.hash,
      title: card.artifact.content.texts.de.title,
    });
});

it.each(sources.cards)(
  "projects the real unchanged DE/EN source and provenance for $definitionId",
  (card) => {
    const spec = authoredCardSpecByDefinitionId(card.definitionId)!,
      view = getPublicCardView(card.definitionId)!;
    expect(
      Object.fromEntries(
        Object.entries(view.localizations!).map(([locale, text]) => [
          locale,
          { title: text.title, rulesText: text.rulesText },
        ]),
      ),
    ).toEqual(
      Object.fromEntries(
        Object.entries(card.artifact.content.texts).map(([locale, text]) => [
          locale,
          { title: text.title, rulesText: text.rulesText },
        ]),
      ),
    );
    if (card.definitionId === 634) {
      expect(view.localizations!.de.capabilityText).toEqual([
        {
          capabilityKey: "abilities_activated_runner_main_draw_cards",
          actionLabel: "Ziehe 2 Karten",
        },
      ]);
      expect(view.localizations!.en.capabilityText).toEqual([
        {
          capabilityKey: "abilities_activated_runner_main_draw_cards",
          actionLabel: "Draw 2 cards",
        },
      ]);
    }
    expect(spec.rules.references).toContainEqual({
      source: "project_ruling",
      reference: `studio:${card.artifact.artifactId}:${card.artifact.hash}`,
    });
    expect(cardSpecSourceRefByDefinitionId(card.definitionId)?.sourcePath).toBe(
      `packages/cards/src/experimental/runner-economy-draw/${card.slug}.card-spec.ts`,
    );
    expect(spec.printings[0]!.setId).toBe("testset");
  },
);

it("uses own-worktree package entrypoints and never resolves a foreign dirty package tree", () => {
  const fromAi = createRequire(resolve(root, "packages/ai/package.json"));
  for (const name of ["engine", "shared", "cards", "catalog"])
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

it("validates unchanged normal 45-card snapshots and 20 Corp agenda points with just three explicit functional replacements", () => {
  const { assignment, validated } = boundDeckFixture();
  for (const snapshot of Object.values(validated.snapshots)) {
    expect(snapshot.immutable).toBe(true);
    expect(snapshot.validation.ok).toBe(true);
    expect(snapshot.validation.totalCards).toBe(45);
    if (snapshot.side === "corp")
      expect(snapshot.validation.agendaPoints).toBe(20);
  }
  const control = assignment.decks.find(
    (deck) => deck.id === assignment.variants[0]!.runnerDeckId,
  )!;
  const candidate = assignment.decks.find(
    (deck) => deck.id === assignment.variants[1]!.runnerDeckId,
  )!;
  for (const [oldId, newId] of [
    [320, 632],
    [291, 633],
    [391, 634],
  ] as const) {
    expect(candidate.cards.find((card) => card.id === oldId)?.quantity).toBe(
      control.cards.find((card) => card.id === oldId)!.quantity - 1,
    );
    expect(candidate.cards.find((card) => card.id === newId)?.quantity).toBe(1);
  }
  const snapshots = Object.values(validated.snapshots);
  expect(new Set(snapshots.map((snapshot) => snapshot.deckHash)).size).toBe(3);
});

it("rejects sibling-source binding, an altered revision and excess copies through unchanged gates", () => {
  const { assignment } = boundDeckFixture();
  const sibling = structuredClone(assignment);
  sibling.cards[0]!.spec = sibling.cards[1]!.spec;
  expect(() => validateAssignmentDecks(root, sibling)).toThrow("SPEC_BINDING");
  const wrongRevision = structuredClone(assignment);
  wrongRevision.cards[0]!.artifactHash = "f".repeat(64);
  expect(() => validateAssignmentDecks(root, wrongRevision)).toThrow(
    "ARTIFACT_BINDING",
  );
  const copies = structuredClone(assignment);
  copies.decks
    .find((deck) => deck.id === copies.variants[1]!.runnerDeckId)!
    .cards.find((card) => card.id === 634)!.quantity = 4;
  expect(() => validateAssignmentDecks(root, copies)).toThrow("DECK_INVALID");
});

it("does not leak hidden titles, locales or Studio revisions in the real opponent view", () => {
  const { assignment, validated } = boundDeckFixture(),
    candidate = assignment.variants[1]!;
  const state = createGameAfterSetup({
    seed: "runner-source-hidden-native-only",
    runnerDeck: validated.decks[candidate.runnerDeckId]!,
    corpDeck: validated.decks[candidate.corpDeckId]!,
  });
  for (const id of state.runner.grip) {
    state.cardInstances[id]!.zone = { side: "runner", zone: "stack" };
    state.runner.stack.push(id);
  }
  state.runner.grip = [];
  for (const card of sources.cards) {
    const id = state.runner.stack.find(
      (id) => state.cardInstances[id]!.definitionId === card.definitionId,
    )!;
    state.runner.stack = state.runner.stack.filter((other) => other !== id);
    state.runner.grip.push(id);
    state.cardInstances[id]!.zone = { side: "runner", zone: "grip" };
  }
  expect(
    getPlayerView(state, "runner").own.gripOrHq.map(
      (card) => card.definitionId,
    ),
  ).toEqual([632, 633, 634]);
  const opponent = getPlayerView(state, "corp"),
    serialized = JSON.stringify(opponent);
  expect(opponent.opponent).not.toHaveProperty("gripOrHq");
  for (const card of sources.cards)
    for (const text of [
      card.artifact.content.texts.de.title,
      card.artifact.content.texts.en.title,
      card.artifact.artifactId,
      card.artifact.id,
      card.artifact.hash,
    ])
      expect(serialized).not.toContain(text);
  expect(serialized).not.toContain("localizations");
});
