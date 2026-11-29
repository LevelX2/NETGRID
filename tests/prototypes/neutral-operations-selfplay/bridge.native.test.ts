import "./adapter";
import { expect, it } from "vitest";
import { getPublicCardView } from "../../../packages/cards/src/server/index";
import { authoredCardSpecByDefinitionId } from "../../../packages/cards/src/editor/index";
import { cardSpecSourceRefByDefinitionId } from "../../../packages/cards/src/engine/index";
import {
  BRIDGE_FUNDING_SPEC,
  SUPPLY_REQUISITION_SPEC,
  NEUTRAL_OPERATION_SOURCE,
} from "../../../packages/cards/src/test-fixtures/maintenance-window-neutral-operations";
import { cardSpec as funding } from "../../../packages/cards/src/experimental/neutral-operations/bridge-funding.card-spec";
import { cardSpec as requisition } from "../../../packages/cards/src/experimental/neutral-operations/supply-requisition.card-spec";
import {
  createGameAfterSetup,
  getPlayerView,
} from "../../../packages/engine/src/index";
import { validateDeckDefinition } from "../../../packages/engine/src/game/engine-runtime-internal/test-rules-scenarios";
import {
  parsePlaytestAssignment,
  validateAssignmentDecks,
} from "../../../scripts/lib/set-design-playtest-contract";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

it.each([
  [627, "mw-c26", funding, BRIDGE_FUNDING_SPEC],
  [628, "mw-c27", requisition, SUPPLY_REQUISITION_SPEC],
] as const)(
  "uses unchanged rules and real native bilingual projection for %s",
  (id, key, card, original) => {
    expect(card.engine).toBe(original.engine);
    expect(card.identity).toEqual(original.identity);
    expect(card.publication.status).toBe("experimental");
    expect(getPublicCardView(id)?.localizations).toEqual({
      de: {
        title: NEUTRAL_OPERATION_SOURCE[key].texts.de.title,
        rulesText: NEUTRAL_OPERATION_SOURCE[key].texts.de.rulesText,
      },
      en: {
        title: NEUTRAL_OPERATION_SOURCE[key].texts.en.title,
        rulesText: NEUTRAL_OPERATION_SOURCE[key].texts.en.rulesText,
      },
    });
    expect(authoredCardSpecByDefinitionId(id)?.engine).toEqual(original.engine);
    expect(cardSpecSourceRefByDefinitionId(id)?.sourcePath).toMatch(
      /experimental\/neutral-operations\/.+\.card-spec\.ts$/,
    );
  },
);

function draftAssignment() {
  const root = resolve(import.meta.dirname, "../../..");
  const draft = JSON.parse(
    readFileSync(
      resolve(
        root,
        "docs/Berichte/Setdesign-Neutral-Operations-Four-Game-2026-11-29/deck-selection-draft.json",
      ),
      "utf8",
    ),
  );
  return {
    root,
    draft,
    assignment: parsePlaytestAssignment({
      schemaVersion: "netgrid.set-design-playtest-assignment.v2",
      jobId: draft.jobId,
      question: "Bound preflight only, no games.",
      sourceManifest: {
        path: "pending/source-manifest.json",
        sha256: "0".repeat(64),
      },
      format: draft.format,
      cards: [
        {
          artifactId: "card:mw-c26",
          revisionId: NEUTRAL_OPERATION_SOURCE["mw-c26"].revisionId,
          artifactHash: NEUTRAL_OPERATION_SOURCE["mw-c26"].contentHash,
          definitionId: 627,
          artifactSource: {
            path: "docs/Berichte/Setdesign-Neutral-Operations-Four-Game-2026-11-29/mw-c26-artifact.json",
            sha256: "",
          },
          spec: {
            path: "packages/cards/src/experimental/neutral-operations/bridge-funding.card-spec.ts",
            sha256: "",
          },
        },
        {
          artifactId: "card:mw-c27",
          revisionId: NEUTRAL_OPERATION_SOURCE["mw-c27"].revisionId,
          artifactHash: NEUTRAL_OPERATION_SOURCE["mw-c27"].contentHash,
          definitionId: 628,
          artifactSource: {
            path: "docs/Berichte/Setdesign-Neutral-Operations-Four-Game-2026-11-29/mw-c27-artifact.json",
            sha256: "",
          },
          spec: {
            path: "packages/cards/src/experimental/neutral-operations/supply-requisition.card-spec.ts",
            sha256: "",
          },
        },
      ].map((card) => ({
        ...card,
        artifactSource: {
          ...card.artifactSource,
          sha256: fileHash(root, card.artifactSource.path),
        },
        spec: { ...card.spec, sha256: fileHash(root, card.spec.path) },
      })),
      seeds: draft.seeds,
      excludedDiscoverySeeds: [],
      maxActions: 2000,
      ai: {
        mode: "current_candidate",
        difficulty: "hard",
        runnerProfileId: "runner-ai-v1.4.2-normal",
        corpProfileId: "corp-ai-v1.4.2-normal",
      },
      decks: draft.decks,
      variants: draft.variants,
    }),
  };
}
import { createHash } from "node:crypto";
function fileHash(root: string, file: string) {
  return createHash("sha256")
    .update(readFileSync(resolve(root, file)))
    .digest("hex");
}

it("validates real experimental definitions through the unchanged v2 deck and Studio-binding gates", () => {
  const { root, assignment } = draftAssignment();
  const validated = validateAssignmentDecks(root, assignment);
  for (const snapshot of Object.values(validated.snapshots)) {
    expect(snapshot.immutable).toBe(true);
    expect(snapshot.validation.ok).toBe(true);
    expect(snapshot.validation.totalCards).toBe(45);
    if (snapshot.side === "corp")
      expect(snapshot.validation.agendaPoints).toBe(20);
  }
  for (const deck of Object.values(validated.decks))
    expect(
      validateDeckDefinition(deck, {
        expectedSide: deck.side,
        minimumAgendaPoints: 20,
      }).ok,
    ).toBe(true);
  const candidate =
    validated.decks[
      assignment.variants.find((v) => v.kind === "candidate")!.corpDeckId
    ]!;
  expect(
    candidate.cards.filter((card) => [627, 628].includes(card.id)),
  ).toEqual([
    { id: 627, quantity: 2 },
    { id: 628, quantity: 2 },
  ]);
});

it("keeps the ordinary English comparison cards unchanged", () => {
  for (const id of [494, 502])
    expect(getPublicCardView(id)?.localizations).toBeUndefined();
});

it("rejects a sibling CardSpec source and an over-copy candidate through the real gates", () => {
  const { root, assignment } = draftAssignment();
  const sibling = structuredClone(assignment);
  sibling.cards[0]!.spec = sibling.cards[1]!.spec;
  expect(() => validateAssignmentDecks(root, sibling)).toThrow("SPEC_BINDING");
  const overCopy = structuredClone(assignment);
  overCopy.decks
    .find((deck) => deck.id === overCopy.variants[1]!.corpDeckId)!
    .cards.find((card) => card.id === 628)!.quantity = 4;
  expect(() => validateAssignmentDecks(root, overCopy)).toThrow("DECK_INVALID");
});

it("keeps hidden hand identities and their locale/provenance outside the opponent PlayerView", () => {
  const { root, assignment } = draftAssignment(),
    validated = validateAssignmentDecks(root, assignment);
  const candidate = assignment.variants.find((v) => v.kind === "candidate")!;
  const state = createGameAfterSetup({
    seed: "bridge-only-hidden-proof",
    corpDeck: validated.decks[candidate.corpDeckId]!,
    runnerDeck: validated.decks[candidate.runnerDeckId]!,
  });
  for (const id of state.corp.hq) {
    state.cardInstances[id]!.zone = { side: "corp", zone: "rd" };
    state.corp.rd.push(id);
  }
  state.corp.hq = [];
  for (const definitionId of [627, 628]) {
    const id = state.corp.rd.find(
      (id) => state.cardInstances[id]!.definitionId === definitionId,
    )!;
    state.corp.rd = state.corp.rd.filter((card) => card !== id);
    state.corp.hq.push(id);
    state.cardInstances[id]!.zone = { side: "corp", zone: "hq" };
  }
  const own = getPlayerView(state, "corp"),
    opponent = getPlayerView(state, "runner");
  expect(own.own.gripOrHq.map((card) => card.definitionId)).toEqual([627, 628]);
  expect(own.own.gripOrHq.map((card) => card.title)).toEqual([
    "Bridge Funding",
    "Supply Requisition",
  ]);
  expect(opponent.opponent).not.toHaveProperty("gripOrHq");
  const serialized = JSON.stringify(opponent);
  for (const text of [
    "Bridge Funding",
    "Überbrückungszahlung",
    "Supply Requisition",
    "Materialanforderung",
    "card:mw-c26",
    "card:mw-c27",
    "608078d12088258e82e9f64955db0a85f33d484765039d376072de005ddae4d6",
  ])
    expect(serialized).not.toContain(text);
});
