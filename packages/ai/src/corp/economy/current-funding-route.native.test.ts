import { expect, it } from "vitest";
import { getPlayerView } from "@netgrid/engine";
import { CURRENT_RULES_BASELINE } from "@netgrid/shared";
import {
  buildPlanningRulesContext,
  buildPlanningStateIdentity,
} from "../../plans/turn-planning-contracts";
import {
  applyCertifiedTurnProjectionDelta,
  buildProjectedDecisionFrame,
  certifiedTurnProjectionDeltaFromCandidate,
} from "../../plans/turn-projection";
import {
  apply,
  onrV1Game,
} from "../../../../engine/src/test-fixtures/mechanic-smoke-fixtures";
import {
  candidates,
  input,
} from "../../../../../tests/maintenance-window/repair-reactive-group/ai-fixture";
import { buildAiDecisionInputDto } from "../../input-dto";
import { assessCorpEconomyFundingRoute } from "./economy-routes";

function position(clicks: number, debt?: number) {
  const state = apply(
    onrV1Game("current-corp-funding"),
    "corp",
    (action) => action.type === "mandatory_draw",
  );
  state.corp.credits = 0;
  state.corp.clicks = clicks;
  if (debt !== undefined)
    state.actionEconomy = {
      ...state.actionEconomy,
      corpCreditForfeitDebt: { remaining: debt },
    };
  return state;
}

function funding(state: ReturnType<typeof position>, targetCredits: number) {
  const decision = buildAiDecisionInputDto(input(state, "corp"));
  const options = candidates(decision);
  const basic = decision.legalActions.find(
    (action) => action.type === "gain_credit",
  )!;
  const route = assessCorpEconomyFundingRoute(
    { input: decision, actionCandidates: options, turnKey: "corp:1" },
    {
      kind: "reserve",
      needId: "current-corp-reserve",
      targetCredits,
      gap: targetCredits - state.corp.credits,
      actionIds: [basic.actionId],
      urgentForScore: false,
      evidenceCode: "test_current_corp_reserve",
    },
  );
  return { route, basic, decision, options };
}

it("distinguishes debt payment from liquidity and funds the target only after both native actions", () => {
  const short = position(1, 1);
  expect(getPlayerView(short, "corp").own.corpCreditGainDebt).toBe(1);
  expect(getPlayerView(short, "runner").own).not.toHaveProperty(
    "corpCreditGainDebt",
  );
  expect(getPlayerView(short, "runner").opponent).not.toHaveProperty(
    "corpCreditGainDebt",
  );
  expect(funding(short, 1).route).toMatchObject({
    status: "uncovered",
    fundingProgress: { projectedCredits: 0 },
  });
  expect(funding(short, 1).route.headActionId).toBeUndefined();
  const start = position(2, 1);
  const { route, basic, decision, options } = funding(start, 1);
  const frame = buildProjectedDecisionFrame({
    input: decision,
    stateIdentity: buildPlanningStateIdentity(decision),
    turnKey: "corp:1",
    rulesContext: buildPlanningRulesContext({
      rulesBaseline: CURRENT_RULES_BASELINE,
      formatProfileId: "unlimited",
      cardPoolSnapshotId: "test-corp-funding",
    }),
  });
  const head = options.find((option) => option.actionId === basic.actionId)!;
  const firstFrame = applyCertifiedTurnProjectionDelta(
    frame,
    certifiedTurnProjectionDeltaFromCandidate({ frame, candidate: head }),
  );
  expect(firstFrame.ownCredits).toEqual({ minimum: 0, maximum: 0 });
  expect(firstFrame.corpCreditGainDebt).toBeUndefined();
  const secondFrame = applyCertifiedTurnProjectionDelta(
    firstFrame,
    certifiedTurnProjectionDeltaFromCandidate({
      frame: firstFrame,
      candidate: head,
    }),
  );
  expect(secondFrame.ownCredits).toEqual({ minimum: 1, maximum: 1 });
  expect(route).toMatchObject({
    status: "covered_guaranteed",
    headActionId: basic.actionId,
    fundingProgress: { targetCredits: 1, projectedCredits: 1 },
  });
  const paid = apply(
    start,
    "corp",
    (action) => action.actionId === route.headActionId,
  );
  expect(paid.corp.credits).toBe(0);
  expect(paid.actionEconomy?.corpCreditForfeitDebt).toBeUndefined();
  const final = funding(paid, 1).route;
  expect(final.status).toBe("covered_guaranteed");
  expect(
    apply(paid, "corp", (action) => action.actionId === final.headActionId).corp
      .credits,
  ).toBe(1);
});

it("uses five currently available actions for full coverage and reports one action as partial progress", () => {
  let state = position(5);
  expect(funding(state, 5).route).toMatchObject({
    status: "covered_guaranteed",
    fundingProgress: { targetCredits: 5, projectedCredits: 5 },
  });
  for (let i = 0; i < 5; i++) {
    const { route } = funding(state, 5);
    expect(route.status).toBe("covered_guaranteed");
    state = apply(
      state,
      "corp",
      (action) => action.actionId === route.headActionId,
    );
  }
  expect(state.corp.credits).toBe(5);
  expect(funding(position(1), 2).route).toMatchObject({
    status: "partial_guaranteed",
    fundingProgress: { targetCredits: 2, projectedCredits: 1 },
  });
});
