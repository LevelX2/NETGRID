import { execFileSync } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { AI_HINTS_BY_CARD } from "./ai-hints";

type MetadataContractReport = {
  hardErrorCount: number;
  summary: {
    valueHintAssignmentCount: number;
    runtimePairCount: number;
    evidenceOnlyPairCount: number;
    runtimeMechanicCount: number;
    evidenceOnlyMechanicCount: number;
    evidenceOnlyScenarioRefCount: number;
    focusedDecisionTestCount: number;
  };
};

const repoRoot = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "../../..",
);
const tsxCliPath = fileURLToPath(import.meta.resolve("tsx/cli"));

function report(): MetadataContractReport {
  return JSON.parse(
    execFileSync(
      process.execPath,
      [tsxCliPath, "scripts/check-ai-hint-metadata-contracts.mjs", "--json"],
      { cwd: repoRoot, encoding: "utf8" },
    ),
  ) as MetadataContractReport;
}

describe("AI hint metadata contracts", () => {
  it("classifies every retained metadata assignment", () => {
    const current = report();

    expect(current.hardErrorCount).toBe(0);
    // The gate must visit every current assignment. Catalog growth changes
    // the totals, while untyped values and unresolved evidence stay errors.
    const cards = [...AI_HINTS_BY_CARD.values()];
    expect(current.summary.valueHintAssignmentCount).toBe(
      cards.reduce(
        (total, card) => total + Object.keys(card.valueHints ?? {}).length,
        0,
      ),
    );
    expect(
      current.summary.runtimePairCount + current.summary.evidenceOnlyPairCount,
    ).toBe(
      cards.reduce(
        (total, card) => total + (card.strategySupportPairs?.length ?? 0),
        0,
      ),
    );
    expect(
      current.summary.runtimeMechanicCount +
        current.summary.evidenceOnlyMechanicCount,
    ).toBe(
      cards.reduce(
        (total, card) => total + (card.requiredMechanics?.length ?? 0),
        0,
      ),
    );
    expect(current.summary.evidenceOnlyScenarioRefCount).toBe(
      cards.reduce(
        (total, card) => total + (card.scenarioRefs?.length ?? 0),
        0,
      ),
    );
    expect(current.summary.focusedDecisionTestCount).toBe(
      cards.filter(
        (card) => typeof card.quality?.focusedDecisionTest === "string",
      ).length,
    );
    expect(current.summary.valueHintAssignmentCount).toBeGreaterThan(0);
    expect(current.summary.runtimePairCount).toBeGreaterThan(0);
    expect(current.summary.evidenceOnlyPairCount).toBeGreaterThan(0);
    expect(current.summary.runtimeMechanicCount).toBeGreaterThan(0);
    expect(current.summary.evidenceOnlyMechanicCount).toBeGreaterThan(0);
    expect(current.summary.evidenceOnlyScenarioRefCount).toBeGreaterThan(0);
  });
});
