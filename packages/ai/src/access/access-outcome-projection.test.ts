import { describe, expect, it } from "vitest";
import {
  createProjectedAccessOutcome,
  observedAccessOutcomeEvidence,
} from "./access-outcome-projection";

describe("access outcome projection", () => {
  it("keeps projected access outcomes distinct from observed outcomes", () => {
    const projected = createProjectedAccessOutcome({
      serverId: "r1",
      knownRootDefinitionId: 538,
      projectedIntent: "decline",
      reason: "reserve_would_break",
      stateVersion: 12,
    });

    expect(projected).toMatchObject({
      kind: "projected_access_outcome",
      serverId: "r1",
      knownRootDefinitionId: 538,
      projectedIntent: "decline",
      reason: "reserve_would_break",
      stateVersion: 12,
    });
    expect(projected.evidence).toEqual(
      expect.arrayContaining([
        "projected_access_outcome_intent:decline",
        "projected_access_outcome_known_root:538",
        "projected_access_outcome_reason:reserve_would_break",
        "projected_access_outcome_server:r1",
        "projected_access_outcome_state_version:12",
      ]),
    );
    expect(
      projected.evidence.every((fact) =>
        fact.startsWith("projected_access_outcome_"),
      ),
    ).toBe(true);
  });

  it("models observed access outcomes separately", () => {
    const observed = observedAccessOutcomeEvidence({
      serverId: "r1",
      knownRootDefinitionId: 538,
      observedIntent: "trash",
      reason: "trash_affordable",
      stateVersion: 13,
    });

    expect(observed).toEqual(
      expect.arrayContaining([
        "observed_access_outcome_intent:trash",
        "observed_access_outcome_known_root:538",
        "observed_access_outcome_reason:trash_affordable",
        "observed_access_outcome_server:r1",
        "observed_access_outcome_state_version:13",
      ]),
    );
    expect(
      observed.every((fact) => fact.startsWith("observed_access_outcome_")),
    ).toBe(true);
  });
});
