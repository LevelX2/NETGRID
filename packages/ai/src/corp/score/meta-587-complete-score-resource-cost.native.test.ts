import { afterEach, expect, it } from "vitest";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import { scoreQuotedResourceCost } from "./score-quoted-resource-cost";
import { corpSameTurnScoreConversionPaths } from "../../plans/tactical-plan-corp-score-conversion";
import { buildActionSemanticCandidates } from "../../action-semantic-candidate";
import { buildActionCardSemanticProfilesByDefinitionId } from "../../actions/action-card-semantic-profiles";
import { visibleSourceDefinitionsByInstanceId } from "../../runtime/visible-source-definitions";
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

it.each([
  { clicks: 3, credits: 3, completes: true },
  { clicks: 2, credits: 3, completes: false },
  { clicks: 3, credits: 2, completes: false },
])("certifies the installed closeout only with the full budget ($clicks clicks, $credits credits)", ({ clicks, credits, completes }) => {
  const f = scoreCostFixture("fixed");
  // Author only the test's starting resources before generating the current Engine offers.
  const state = structuredClone(f.state);
  state.corp.clicks = clicks;
  state.corp.credits = credits;
  const input = f.input(state);
  const candidates = buildActionSemanticCandidates({
    legalActions: input.legalActions,
    observerSide: input.side,
    stateVersion: input.playerView.stateVersion,
    visibleSourceDefinitionsByInstanceId: visibleSourceDefinitionsByInstanceId(input.playerView),
    cardSemanticProfilesByDefinitionId: buildActionCardSemanticProfilesByDefinitionId(),
  });
  const paths = corpSameTurnScoreConversionPaths(input, candidates)
    .filter((path) => path.agendaCardId === f.installed && path.targetServerId === "r1");
  expect(paths.some((path) => path.sameTurnGuaranteed)).toBe(completes);
  if (completes)
    expect(paths).toEqual(expect.arrayContaining([expect.objectContaining({
      clicksRequired: 3, creditsRequired: 3, sameTurnGuaranteed: true,
    })]));
});
