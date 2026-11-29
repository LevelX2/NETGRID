import fs from "node:fs";
import path from "node:path";
import {
  parsePlaytestAssignment,
  sha256,
} from "../../../scripts/lib/set-design-playtest-contract";

export const repository = path.resolve(import.meta.dirname, "../../..");
export const localDirectory = "data/local/integrated-foundations";
export function preparedAssignment() {
  const draft = JSON.parse(
    fs.readFileSync(
      path.join(repository, localDirectory, "deck-selection-draft.json"),
      "utf8",
    ),
  );
  const sourceFile = path
    .join(localDirectory, "design-artifacts.json")
    .replaceAll("\\", "/");
  const sourceBytes = fs.readFileSync(path.join(repository, sourceFile));
  const source = JSON.parse(sourceBytes.toString("utf8"));
  const cards = source.cards.map((entry: any) => ({
    artifactId: entry.artifact.artifactId,
    revisionId: entry.artifact.id,
    artifactHash: entry.artifact.hash,
    definitionId: entry.definitionId,
    artifactSource: { path: sourceFile, sha256: sha256(sourceBytes) },
    spec: entry.spec,
  }));
  const assignment = parsePlaytestAssignment({
    schemaVersion: "netgrid.set-design-playtest-assignment.v2",
    jobId: draft.jobId,
    question: draft.question,
    sourceManifest: {
      path: "pending/source-manifest.json",
      sha256: "0".repeat(64),
    },
    format: draft.format,
    cards,
    seeds: draft.seeds,
    excludedDiscoverySeeds: [],
    maxActions: draft.maxActions,
    ai: draft.ai,
    decks: draft.decks,
    variants: draft.variants,
  });
  return { draft, source, assignment };
}
