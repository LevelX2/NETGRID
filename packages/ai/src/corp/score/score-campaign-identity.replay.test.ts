import type { AiDecisionInputWithDeckCapabilities } from "../../runtime/ai-decision-input";
import { afterEach, expect, it } from "vitest";
import { applyAction, hashGameState, replayEvents } from "@netgrid/engine";
import { buildAiDecisionInput } from "../../runtime/ai-decision-input";
import { corpVisibleBoardCompanion } from "../../evaluation/decision-checkpoints/corp-visible-board-companion.test-support";

import beforeInstallJson from "../../../../../data/scenarios/ai-decision-checkpoints/cp-4ecd-score-identity-d20.replay.json";
import afterInstallJson from "../../../../../data/scenarios/ai-decision-checkpoints/cp-4ecd-score-identity-d21.replay.json";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import {
  restoreAiRuntimeCheckpoint,
  type AiRuntimeCheckpointV1,
} from "../../evaluation/decision-checkpoints/runtime-checkpoint";
import {
  resetResidentPlanPortfolioMemory,
  residentPlanPortfolioSnapshot,
} from "../../plans/resident-plan-portfolio-memory";
import { reconcileCorpCampaignContinuity } from "../../plans/corp-opponent-campaign-continuity";
import { corpResidentScoreProjectIdentities } from "./corp-score-defense-continuity";
import type { ScoreState } from "../../plans/corp-core-plan-contracts";

type Replay = {
  input: AiDecisionInputWithDeckCapabilities;
  runtime: AiRuntimeCheckpointV1;
};

afterEach(resetResidentPlanPortfolioMemory);

function campaignAgenda(input: AiDecisionInputWithDeckCapabilities) {
  const agendas = [
    ...input.playerView.own.gripOrHq,
    ...input.playerView.servers.find((server) => server.id === "r1")!.root,
  ].filter((card) => card.definitionId === 656);
  expect(agendas).toHaveLength(1);
  return agendas[0]!.instanceId;
}

function requiredCampaigns(
  portfolio: AiRuntimeCheckpointV1["residentPlanPortfolio"],
) {
  const campaigns = portfolio?.campaigns;
  if (!campaigns) throw Error("Missing captured campaign records");
  return campaigns;
}

function restore(json: unknown, preserveLiveCommitment = true): Replay {
  const replay = structuredClone(json) as Replay;
  restoreAiRuntimeCheckpoint(
    replay.input,
    replay.input.ownDeckSnapshot!.deckSnapshotId,
    replay.runtime,
    { preserveLiveCommitment },
  );
  return replay;
}

it("keeps the dormant prepared agenda campaign when its installation becomes affordable", () => {
  const { input, runtime } = restore(beforeInstallJson);
  const agenda = campaignAgenda(input);
  const original = requiredCampaigns(runtime.residentPlanPortfolio).find(
    (campaign) => campaign.origin.targetCardInstanceId === agenda,
  )!;
  expect(original.identity.objectiveKey).toBe(`agenda:${agenda}:new_remote`);
  const decision = chooseAiAction(input, { persistTacticalPlanMemory: true });
  expect(input.legalActions.find((a) => a.actionId === decision.actionId)).toMatchObject({
    type: "install_card",
    source: agenda,
    payload: { serverId: "r1", placement: "root" },
    costs: [{ clicks: 1 }],
    expiresAtStateVersion: input.playerView.stateVersion,
  });
  expect(decision.decisionDebug?.planFirstDecision?.rootPlanInstanceId).toBe(
    original.origin.rootPlanInstanceId,
  );
  const after = structuredClone(afterInstallJson) as unknown as Replay;
  const continuation = chooseAiAction(after.input, {
    persistTacticalPlanMemory: true,
  });
  expect(
    continuation.decisionDebug?.planFirstDecision?.rootPlanInstanceId,
  ).toBe(original.origin.rootPlanInstanceId);
  expect(
    after.input.legalActions.find((a) => a.actionId === continuation.actionId),
  ).toMatchObject({ type: "advance_card", source: agenda });
});

it.each([true, false])(
  "continues the captured failed decision and retires its obsolete draft (live commitment: %s)",
  (preserveLiveCommitment) => {
    const { input, runtime } = restore(
      afterInstallJson,
      preserveLiveCommitment,
    );
    const agenda = campaignAgenda(input);
    const owner = runtime.residentPlanPortfolio!.rootForegroundInstanceId;
    const decision = chooseAiAction(input, { persistTacticalPlanMemory: true });
    expect(decision.decisionDebug?.planFirstDecision?.rootPlanInstanceId).toBe(
      owner,
    );
    expect(
      input.legalActions.find((a) => a.actionId === decision.actionId),
    ).toMatchObject({ type: "advance_card", source: agenda });
    const campaigns = requiredCampaigns(
      residentPlanPortfolioSnapshot(input),
    ).filter((campaign) => campaign.origin.targetCardInstanceId === agenda);
    expect(campaigns.filter((c) => c.status !== "abandoned")).toHaveLength(1);
    expect(
      campaigns.find((c) => c.origin.rootPlanInstanceId !== owner),
    ).toMatchObject({
      status: "abandoned",
      requote: {
        reasonCode: "campaign_agenda_installed_by_another_score_plan",
      },
    });
    const paused = reconcileCorpCampaignContinuity({
      input,
      previous: campaigns,
      descriptors: [],
    });
    expect(
      paused.find((c) => c.origin.rootPlanInstanceId !== owner)?.status,
    ).toBe("abandoned");
  },
);

it("still rejects conflicting agenda identities without an exact resident owner", () => {
  const { input, runtime } = restore(afterInstallJson);
  const portfolio = runtime.residentPlanPortfolio!;
  delete portfolio.rootForegroundInstanceId;
  delete portfolio.executorInstanceId;
  delete portfolio.turnPlanCommitment;
  delete portfolio.turnPlanExecutionLease;
  expect(() =>
    corpResidentScoreProjectIdentities(portfolio, input),
  ).toThrowError(expect.objectContaining({ code: "invalid_plan_identity" }));
});

it("keeps one current campaign through its final development and score", () => {
  const { input: before } = restore(beforeInstallJson);
  const agenda = campaignAgenda(before);
  const install = chooseAiAction(before, { persistTacticalPlanMemory: true });
  const planId = install.decisionDebug?.planFirstDecision?.rootPlanInstanceId;
  expect(planId).toBeDefined();
  const after = structuredClone(afterInstallJson) as unknown as Replay;
  const { input, state: initial } = corpVisibleBoardCompanion(after.input, {
    omitOpaqueRunnerInstallations: true,
    modify: (state) => {
      state.cardInstances[agenda]!.advancementCounters = 3;
    },
  });
  let state = initial;
  for (const actionType of ["advance_card", "score_agenda"]) {
    const current =
      state === initial
        ? input
        : buildAiDecisionInput(state, "corp", {
            difficulty: "hard",
            decisionId: `score-campaign:${state.stateVersion}`,
            profileId: input.profileId,
            ownDeckSnapshot: input.ownDeckSnapshot!,
          });
    const decision = chooseAiAction(current, {
      persistTacticalPlanMemory: true,
    });
    const action = current.legalActions.find(
      (a) => a.actionId === decision.actionId,
    );
    expect(action).toMatchObject({ type: actionType, source: agenda });
    expect(decision.decisionDebug?.planFirstDecision?.rootPlanInstanceId).toBe(
      planId,
    );
    const portfolio = residentPlanPortfolioSnapshot(current);
    const liveInstances = portfolio!.instances.filter(
      (instance) =>
        instance.moduleId === "corp.score_agenda" &&
        (instance.moduleState as ScoreState).signal.agendaInstanceId ===
          agenda &&
        instance.viability === "ready",
    );
    expect(liveInstances.map((instance) => instance.instanceId)).toEqual([
      planId,
    ]);
    expect(
      requiredCampaigns(portfolio).find(
        (campaign) => campaign.origin.rootPlanInstanceId === planId,
      )?.requote,
    ).toMatchObject({
      status: "current",
      lastQuotedAtStateVersion: state.stateVersion,
    });
    const result = applyAction(state, {
      matchId: state.matchId,
      side: "corp",
      actionId: action!.actionId,
      clientKnownStateVersion: state.stateVersion,
      ...(decision.selectedChoices
        ? { selectedChoices: decision.selectedChoices }
        : {}),
    });
    if (!result.ok) throw Error(result.error.message);
    state = result.state;
  }
  expect(state.corp.scoreArea).toContain(agenda);
  const replay = replayEvents(
    initial,
    state.eventLog.slice(initial.eventLog.length),
  );
  if (!replay.ok) throw Error(JSON.stringify(replay.errors));
  expect(hashGameState(replay.state)).toBe(hashGameState(state));
});
