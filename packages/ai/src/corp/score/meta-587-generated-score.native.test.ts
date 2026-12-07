import { afterEach, expect, it } from "vitest";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import { scoreQuotedResourceCost } from "./score-quoted-resource-cost";
import {
  incompleteScoreInput,
  releaseScoreCostFixtures,
  scoreCostFixture,
} from "./meta-587-score-costs.test-support";

afterEach(releaseScoreCostFixtures);

it("keeps the incomplete historical input fail-closed instead of inventing generated-action quotes", () => {
  const input = incompleteScoreInput("generated-score");
  expect(() => chooseAiAction(input)).toThrowError(
    expect.objectContaining({
      code: "engine_quote_contract_failed",
      context: expect.objectContaining({
        owner: "rules_contract",
        stateVersion: input.playerView.stateVersion,
        legalActionTypes: expect.arrayContaining(["install_card"]),
      }),
    }),
  );
});

it.each(["live", "restored"] as const)(
  "converts the existing agenda instead of generating capacity for another exposed agenda (%s)",
  (runtime) => {
    const f = scoreCostFixture("generated");
    let chosen = f.decide();
    if (runtime === "restored") chosen = f.restart(chosen);
    const installed = chosen.signals.find(
      (s) => s.agendaInstanceId === f.installed,
    )!;
    const other = chosen.signals.find(
      (s) => s.agendaInstanceId === f.hqAgenda && s.serverId === "new_remote",
    )!;
    expect(installed).toMatchObject({ feasible: true, sameTurnCloseout: true });
    expect(other).toMatchObject({
      feasible: true,
      sameTurnCloseout: true,
      agendaPoints: installed.agendaPoints,
    });
    expect(other.sameTurnConversionResourceCost).toBeUndefined();
    expect(other.sameTurnConversionGeneratedActionCost).toEqual({
      stateVersion: f.state.stateVersion,
      credits: 10,
      clicksSpent: 4,
      clicksGenerated: 2,
    });
    expect(scoreQuotedResourceCost(installed, chosen.input)).toEqual({
      credits: 6,
      clicks: 2,
      stateVersion: f.state.stateVersion,
    });
    expect(scoreQuotedResourceCost(other, chosen.input)).toEqual({
      credits: 10,
      clicks: 2,
      stateVersion: f.state.stateVersion,
    });
    expect(chosen.action.type).toBe("play_operation");
    expect(f.state.cardInstances[chosen.action.source!]!.definitionId).toBe(
      516,
    );
    expect(f.finish(f.installed, chosen)).toMatchObject({
      creditsSpent: 6,
      clicksSpent: 2,
      pointsScored: installed.agendaPoints,
    });
    expect(f.state.corp.hq).toContain(f.hqAgenda);
  },
);

it.each(["stale", "negative_spent", "no_generation"] as const)(
  "rejects malformed generated-action comparison cost: %s",
  (kind) => {
    const f = scoreCostFixture("generated"),
      { input, signals } = f.decide();
    const signal = structuredClone(
      signals.find(
        (s) => s.agendaInstanceId === f.hqAgenda && s.serverId === "new_remote",
      )!,
    );
    const cost = signal.sameTurnConversionGeneratedActionCost!;
    expect(cost).toBeDefined();
    expect(scoreQuotedResourceCost(signal, input)).toEqual({
      credits: 10,
      clicks: 2,
      stateVersion: input.playerView.stateVersion,
    });
    if (kind === "stale") cost.stateVersion--;
    if (kind === "negative_spent") cost.clicksSpent = -1;
    if (kind === "no_generation") cost.clicksGenerated = 0;
    expect(() => scoreQuotedResourceCost(signal, input)).toThrow(
      /invalid_support_graph/,
    );
  },
);
