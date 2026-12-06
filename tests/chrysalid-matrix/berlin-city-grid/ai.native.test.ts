import { afterEach, expect, it } from "vitest";
import { moveCorpCardCopyToHq } from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import { offered } from "./fixture";
import { chooseAiAction } from "../../../packages/ai/src/index";
import {
  resetResidentPlanPortfolioMemory,
  residentPlanPortfolioSnapshot,
} from "../../../packages/ai/src/plans/resident-plan-portfolio-memory";
import { apply, fixture, nativeInput, localIce, activate } from "./fixture";
afterEach(resetResidentPlanPortfolioMemory);
it("uses the native score plan, binds the paid target choice, and scores", () => {
  const f = fixture();
  f.state.cardInstances[f.target]!.advancementCounters = 2;
  f.state.corp.clicks = 0;
  let state = f.state;
  const types = [];
  for (let i = 0; i < 3; i++) {
    const input = nativeInput(state, "corp");
    const decision = chooseAiAction(input);
    expect(decision).toMatchObject({ fallbackUsed: false, timeoutUsed: false });
    const action = input.legalActions.find(
      (a) => a.actionId === decision.actionId,
    )!;
    types.push(action.type);
    const portfolio = residentPlanPortfolioSnapshot(input)!;
    expect(
      portfolio.instances.find(
        (p) => p.instanceId === portfolio.executorInstanceId,
      )?.moduleId,
    ).toBe("corp.score_agenda");
    state = apply(state, action, decision.selectedChoices);
  }
  expect(types).toEqual([
    "activated_card_ability",
    "resolve_choice",
    "score_agenda",
  ]);
  expect(state.corp.scoreArea).toContain(f.target);
  expect(state.corp.archives).toContain(f.source);
});

it("prepares the region through its native installation and mandatory rez, then spends distinct sacrifices to score", () => {
  const f = fixture(false);
  f.state.cardInstances[f.target]!.advancementCounters = 1;
  f.state.corp.clicks = 1;
  f.state.corp.agendaPoints = 6;
  const ice = localIce(f.state);
  let state = f.state;
  const types = [];
  let scoreInstanceId: string | undefined;
  const scoreCampaignIds = new Set<string>();
  for (let i = 0; i < 6; i++) {
    const input = nativeInput(state, "corp");
    const decision = chooseAiAction(input);
    expect(decision).toMatchObject({ fallbackUsed: false, timeoutUsed: false });
    const action = input.legalActions.find(
      (a) => a.actionId === decision.actionId,
    )!;
    types.push(action.type);
    const portfolio = residentPlanPortfolioSnapshot(input)!;
    expect(
      portfolio.instances.find(
        (p) => p.instanceId === portfolio.executorInstanceId,
      )?.moduleId,
    ).toBe("corp.score_agenda");
    const executor = portfolio.instances.find(
      (p) => p.instanceId === portfolio.executorInstanceId,
    )!;
    scoreInstanceId ??= executor.instanceId;
    expect(executor.instanceId).toBe(scoreInstanceId);
    const campaigns = (portfolio.campaigns ?? []).filter(
      (campaign) =>
        campaign.origin.moduleId === "corp.score_agenda" &&
        campaign.origin.targetCardInstanceId === f.target &&
        campaign.origin.targetServerId === "r1" &&
        campaign.status !== "completed" &&
        campaign.status !== "abandoned",
    );
    for (const campaign of campaigns) scoreCampaignIds.add(campaign.campaignId);
    state = apply(state, action, decision.selectedChoices);
    if (i === 0) {
      expect(action.source).toBe(f.source);
      expect(action.payload?.serverId).toBe("r1");
      expect(state.cardInstances[f.source]!.rezzed).toBe(true);
      expect(state.corp.credits).toBe(9);
    }
  }
  expect(scoreCampaignIds.size).toBe(1);
  expect(types).toEqual([
    "install_card",
    "activated_card_ability",
    "resolve_choice",
    "activated_card_ability",
    "resolve_choice",
    "score_agenda",
  ]);
  expect(state.corp.archives).toEqual(expect.arrayContaining([ice, f.source]));
  expect(state.corp.credits).toBe(1);
  expect(state.corp.scoreArea).toContain(f.target);
});
it("declines the affordable sacrifice when normal development scores more cheaply", () => {
  const f = fixture();
  f.state.cardInstances[f.target]!.advancementCounters = 2;
  f.state.corp.clicks = 1;
  const input = nativeInput(f.state, "corp");
  expect(input.legalActions.some((a) => a.corpInstalledCardCostQuote)).toBe(
    true,
  );
  const decision = chooseAiAction(input);
  const action = input.legalActions.find(
    (a) => a.actionId === decision.actionId,
  )!;
  expect(action.type).toBe("advance_card");
  const done = apply(f.state, action, decision.selectedChoices);
  expect(done.corp.credits).toBe(11);
  expect(done.corp.servers.find((s) => s.id === "r1")!.root).toContain(
    f.source,
  );
});

it("values an unrezzed spare ICE and binds the useful target among two advanceable cards", () => {
  const f = fixture();
  f.state.corp.credits = 30;
  const capacity = moveCorpCardCopyToHq(f.state, 573);
  let state = apply(
    f.state,
    offered(
      f.state,
      "corp",
      (a) =>
        a.type === "install_card" &&
        a.source === capacity &&
        a.payload?.serverId === "r1",
    ),
  );
  const other = moveCorpCardCopyToHq(state, 535);
  state = apply(
    state,
    offered(
      state,
      "corp",
      (a) =>
        a.type === "install_card" &&
        a.source === other &&
        a.payload?.serverId === "r1",
    ),
  );
  state = apply(
    state,
    offered(state, "corp", (a) => a.type === "rez_card" && a.source === other),
  );
  state.cardInstances[f.target]!.advancementCounters = 2;
  state.corp.clicks = 0;
  state.corp.credits = 4;
  const ice = localIce(state);
  let input = nativeInput(state, "corp");
  let decision = chooseAiAction(input);
  let action = input.legalActions.find(
    (a) => a.actionId === decision.actionId,
  )!;
  expect(action.payload?.sacrificeCardId).toBe(ice);
  state = apply(state, action, decision.selectedChoices);
  expect(state.pendingChoice!.options).toHaveLength(2);
  input = nativeInput(state, "corp");
  decision = chooseAiAction(input);
  action = input.legalActions.find((a) => a.actionId === decision.actionId)!;
  state = apply(state, action, decision.selectedChoices);
  expect(state.cardInstances[f.target]!.advancementCounters).toBe(3);
  expect(state.cardInstances[other]!.advancementCounters).toBe(0);
  expect(state.corp.servers.find((s) => s.id === "r1")!.root).toContain(
    f.source,
  );
});

it("resolves native mandatory cleanup and the prepaid advancement choice through existing owners", () => {
  const f = fixture();
  f.state.corp.credits = 30;
  const capacity = moveCorpCardCopyToHq(f.state, 573);
  let state = apply(
    f.state,
    offered(
      f.state,
      "corp",
      (a) =>
        a.type === "install_card" &&
        a.source === capacity &&
        a.payload?.serverId === "r1",
    ),
  );
  const node = moveCorpCardCopyToHq(state, 524);
  state = apply(
    state,
    offered(
      state,
      "corp",
      (a) =>
        a.type === "install_card" &&
        a.source === node &&
        a.payload?.serverId === "r1",
    ),
  );
  state.cardInstances[f.target]!.advancementCounters = 2;
  state.corp.clicks = 0;
  state = activate(state, f.source, capacity);
  for (const family of [
    "corp_fort_capacity_cleanup",
    "corp_advancement_counter",
  ]) {
    expect(state.pendingChoice?.continuation?.family).toBe(family);
    const input = nativeInput(state, "corp");
    const decision = chooseAiAction(input);
    expect(decision).toMatchObject({ fallbackUsed: false, timeoutUsed: false });
    const action = input.legalActions.find(
      (a) => a.actionId === decision.actionId,
    )!;
    expect(action.type).toBe("resolve_choice");
    state = apply(state, action, decision.selectedChoices);
  }
  expect(state.corp.archives).toEqual(expect.arrayContaining([capacity, node]));
  expect(state.cardInstances[f.target]!.advancementCounters).toBe(3);
  const input = nativeInput(state, "corp");
  const decision = chooseAiAction(input);
  const action = input.legalActions.find(
    (a) => a.actionId === decision.actionId,
  )!;
  expect(action.type).toBe("score_agenda");
  state = apply(state, action, decision.selectedChoices);
  expect(state.corp.scoreArea).toContain(f.target);
});
