import { afterEach, expect, it } from "vitest";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import { scoreQuotedResourceCost } from "./score-quoted-resource-cost";
import {
  incompleteScoreInput,
  releaseScoreCostFixtures,
  scoreCostFixture,
} from "./meta-587-score-costs.test-support";

afterEach(releaseScoreCostFixtures);

it("keeps the incomplete historical input fail-closed instead of inventing installation quotes", () => {
  const input = incompleteScoreInput("complete-score-resource-cost");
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
  "finishes the equally valuable installed agenda through the cheaper complete route (%s)",
  (runtime) => {
    const f = scoreCostFixture("fixed");
    let chosen = f.decide();
    if (runtime === "restored") chosen = f.restart(chosen);
    const installed = chosen.signals.find(
      (s) => s.agendaInstanceId === f.installed,
    )!;
    const alternative = chosen.signals.find(
      (s) => s.agendaInstanceId === f.hqAgenda && s.serverId === "new_remote",
    )!;
    expect(installed).toMatchObject({ feasible: true, sameTurnCloseout: true });
    expect(alternative).toMatchObject({
      feasible: true,
      sameTurnCloseout: true,
      agendaPoints: installed.agendaPoints,
    });
    expect(scoreQuotedResourceCost(installed, chosen.input)).toEqual({
      credits: 3,
      clicks: 3,
      stateVersion: f.state.stateVersion,
    });
    expect(scoreQuotedResourceCost(alternative, chosen.input)).toEqual({
      credits: 6,
      clicks: 3,
      stateVersion: f.state.stateVersion,
    });
    expect(chosen.action).toMatchObject({
      type: "advance_card",
      source: f.installed,
    });
    const result = f.finish(f.installed, chosen);
    expect(result).toMatchObject({
      creditsSpent: 3,
      clicksSpent: 3,
      pointsScored: installed.agendaPoints,
    });
    expect(result.state.corp.hq).toContain(f.hqAgenda);
  },
);

it("chooses the cheaper HQ agenda when the installed sibling needs the more expensive conversion", () => {
  const f = scoreCostFixture("fixed", 0),
    chosen = f.decide();
  const installed = chosen.signals.find(
    (s) => s.agendaInstanceId === f.installed,
  )!;
  const alternative = chosen.signals.find(
    (s) => s.agendaInstanceId === f.hqAgenda && s.serverId === "new_remote",
  )!;
  expect(installed).toMatchObject({ feasible: true, sameTurnCloseout: true });
  expect(alternative).toMatchObject({
    feasible: true,
    sameTurnCloseout: true,
    agendaPoints: installed.agendaPoints,
  });
  expect(scoreQuotedResourceCost(installed, chosen.input)).toEqual({
    credits: 7,
    clicks: 3,
    stateVersion: f.state.stateVersion,
  });
  expect(scoreQuotedResourceCost(alternative, chosen.input)).toEqual({
    credits: 6,
    clicks: 3,
    stateVersion: f.state.stateVersion,
  });
  expect(chosen.action).toMatchObject({
    type: "install_card",
    source: f.hqAgenda,
  });
  expect(f.finish(f.hqAgenda, chosen)).toMatchObject({
    creditsSpent: 6,
    clicksSpent: 3,
    pointsScored: alternative.agendaPoints,
  });
});
