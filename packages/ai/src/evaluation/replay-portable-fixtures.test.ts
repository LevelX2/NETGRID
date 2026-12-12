import { afterEach, describe, expect, it } from "vitest";
import { chooseRunnerAction } from "../index";
import { containsForbiddenSemanticMarker } from "../diagnostics/semantic-redaction";
import { resetResidentPlanPortfolioMemory } from "../plans/resident-plan-portfolio-memory";
import {
  coverageRunGapNoRunNegativeFixture,
  coverageRunGapPortableFixture,
} from "./replay-portable-fixtures.test-support";

describe("replay portable fixtures", () => {
  afterEach(() => {
    resetResidentPlanPortfolioMemory();
  });

  it("reproduces the coverage/run gap through PlayerView and LegalActions only [legacy_compare]", () => {
    const fixture = coverageRunGapPortableFixture();

    expect(containsForbiddenSemanticMarker(fixture)).toBe(false);
    expect(
      fixture.input.legalActions.some(
        (a) =>
          a.type === fixture.expected.actionType &&
          a.payload?.serverId === fixture.expected.serverId,
      ),
    ).toBe(fixture.expected.offered);

    const decision = chooseRunnerAction(fixture.input, {
      persistTacticalPlanMemory: false,
      runnerTurnPlannerMode: "legacy_compare",
    });
    const selected = fixture.input.legalActions.find(
      (action) => action.actionId === decision.actionId,
    );

    expect(selected).toMatchObject({
      type: fixture.expected.actionType,
      payload: { serverId: fixture.expected.serverId },
      costs: [{ clicks: 1, credits: 0 }],
      expiresAtStateVersion: fixture.input.playerView.stateVersion,
    });
    expect(decision.evidence).toEqual(
      expect.arrayContaining([
        "plan_first_runtime:true",
        "plan_module:runner.pressure_central",
        "plan_step_capability:pressure_rd_access",
      ]),
    );
    expect(JSON.stringify(fixture)).not.toMatch(
      /cardInstances|privatePayload|sessionToken|reconnectToken|joinToken|tokenHash|fullGameState|deckOrder/i,
    );
  });

  it("does not invent a run when the fixture omits start_run LegalActions [legacy_compare]", () => {
    const fixture = coverageRunGapNoRunNegativeFixture();

    expect(containsForbiddenSemanticMarker(fixture)).toBe(false);

    const decision = chooseRunnerAction(fixture.input, {
      persistTacticalPlanMemory: false,
      runnerTurnPlannerMode: "legacy_compare",
    });
    const selected = fixture.input.legalActions.find(
      (action) => action.actionId === decision.actionId,
    );

    expect(selected).toBeDefined();
    expect(["draw_card", "gain_credit"]).toContain(selected!.type);
    const original = coverageRunGapPortableFixture().input;
    const remaining = original.legalActions.filter(
      (a) => a.type !== fixture.expected.actionType,
    );
    expect(fixture.input).toEqual({
      ...original,
      legalActions: remaining,
      playerView: { ...original.playerView, legalActions: remaining },
    });
    expect(
      fixture.input.legalActions.some((action) => action.type === "start_run"),
    ).toBe(fixture.expected.offered);
  });
});
