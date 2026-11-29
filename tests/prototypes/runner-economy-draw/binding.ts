import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import catalog from "../../../data/decks/standard-deck-catalog-1.0.0.json";
import {
  parsePlaytestAssignment,
  validateAssignmentDecks,
} from "../../../scripts/lib/set-design-playtest-contract";

export const root = resolve(import.meta.dirname, "../../..");
export const sourcePath =
  "data/local/runner-economy-draw-prototypes/source-package.json";
export function fileHash(path: string) {
  return createHash("sha256")
    .update(readFileSync(resolve(root, path)))
    .digest("hex");
}
export const sources = JSON.parse(
  readFileSync(resolve(root, sourcePath), "utf8"),
) as {
  originalPath: string;
  originalFileSha256: string;
  originalAgentInputHash: string;
  cards: Array<{
    definitionId: number;
    slug: string;
    jsonPointer: string;
    artifact: {
      id: string;
      artifactId: string;
      hash: string;
      content: {
        texts: {
          de: { title: string; rulesText: string; subtitle: null };
          en: { title: string; rulesText: string; subtitle: null };
        };
        designNotes: string;
        [key: string]: unknown;
      };
      [key: string]: unknown;
    };
    reviewCoverage: {
      artifactId: string;
      revisionHash: string;
      passedRoles: string[];
    };
  }>;
};

/** This in-memory fixture validates snapshots only. It is never an execution assignment. */
export function boundDeckFixture() {
  const deck = (standardDeckId: string) => {
    const d = catalog.decks.find((d) => d.standardDeckId === standardDeckId);
    if (!d) throw new Error("required existing control deck missing");
    return {
      id: standardDeckId,
      name: d.name,
      side: d.side,
      identity: d.identityCardId,
      cards: d.cards.map((card) => ({
        id: card.cardId,
        quantity: card.quantity,
      })),
    };
  };
  const runner = deck("standard_runner_last_call_at_rd"),
    corp = deck("standard_corp_mp1ddh7c");
  const candidate = structuredClone(runner);
  candidate.id = "runner-economy-draw-snapshot-only";
  candidate.name = "Last Call at R&D: three native prototypes (snapshot only)";
  for (const [original, replacement] of [
    [320, 632],
    [291, 633],
    [391, 634],
  ] as const) {
    const entry = candidate.cards.find((card) => card.id === original);
    if (!entry || entry.quantity < 1)
      throw new Error("required original functional slot missing");
    entry.quantity--;
    candidate.cards.push({ id: replacement, quantity: 1 });
  }
  candidate.cards = candidate.cards.filter((card) => card.quantity > 0);
  const formatPath = "data/decks/deck-format-profiles-1.3.0.json";
  const assignment = parsePlaytestAssignment({
    schemaVersion: "netgrid.set-design-playtest-assignment.v2",
    jobId: "runner-economy-draw-native-snapshot-only",
    question:
      "Native source, public projection and deck gate unit fixture; no games authorized.",
    sourceManifest: {
      path: "pending/native-test-only.json",
      sha256: "0".repeat(64),
    },
    format: {
      path: formatPath,
      sha256: fileHash(formatPath),
      profileId: "netgrid_private_local_v1",
    },
    cards: sources.cards.map((card) => {
      const path = `packages/cards/src/experimental/runner-economy-draw/${card.slug}.card-spec.ts`;
      return {
        artifactId: card.artifact.artifactId,
        revisionId: card.artifact.id,
        artifactHash: card.artifact.hash,
        definitionId: card.definitionId,
        artifactSource: { path: sourcePath, sha256: fileHash(sourcePath) },
        spec: { path, sha256: fileHash(path) },
      };
    }),
    seeds: ["native-snapshot-only-not-a-game"],
    excludedDiscoverySeeds: [],
    maxActions: 1,
    ai: {
      mode: "current_candidate",
      difficulty: "hard",
      runnerProfileId: "runner-ai-v1.4.2-normal",
      corpProfileId: "corp-ai-v1.4.2-normal",
    },
    decks: [runner, corp, candidate],
    variants: [
      {
        key: "control",
        label: "Existing control",
        kind: "control",
        runnerDeckId: runner.id,
        corpDeckId: corp.id,
      },
      {
        key: "candidate",
        label: "Snapshot only",
        kind: "candidate",
        runnerDeckId: candidate.id,
        corpDeckId: corp.id,
      },
    ],
  });
  return { assignment, validated: validateAssignmentDecks(root, assignment) };
}
