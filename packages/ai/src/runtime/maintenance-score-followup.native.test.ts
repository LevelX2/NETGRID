import { readFileSync } from "node:fs";
import { afterEach, expect, it } from "vitest";
import type { GameState, Side } from "@netgrid/shared";
import {
  applyAction,
  createGameAfterSetup,
  getPlayerView,
  hashState,
  replayEvents,
  validateGameState,
} from "@netgrid/engine";
import { addInstalledRunnerProgramForTest } from "../../../engine/src/test-fixtures/index-test-helpers";
import { chooseAiAction } from "../ai-runtime-public-entrypoints";
import { buildAiDecisionInputDto } from "../input-dto";
import { resetResidentPlanPortfolioMemory } from "../plans/resident-plan-portfolio-memory";
import { buildAiDecisionInput } from "./ai-decision-input";
import { assessBestFundedCorpScoreProtection } from "./corp-funded-score-protection";
import { createMaintenanceScoreFollowupCorpState } from "../test-fixtures/maintenance-score-followup-corp.test-support";
import { createMaintenanceScoreFollowupRunnerState } from "../test-fixtures/maintenance-score-followup-runner.test-support";

type Scenario = {
  id: string;
  side: Side;
  config: NonNullable<Parameters<typeof createGameAfterSetup>[0]>;
  deck: NonNullable<
    Parameters<typeof buildAiDecisionInput>[2]
  >["ownDeckSnapshot"];
};
const scenarios: Scenario[] = JSON.parse(
  readFileSync(
    new URL(
      "../../../../data/scenarios/ai-native-checkpoints/maintenance-score-followup-1008.json",
      import.meta.url,
    ),
    "utf8",
  ),
).scenarios;

afterEach(resetResidentPlanPortfolioMemory);

function fixture(id: string) {
  const scenario = scenarios.find((entry) => entry.id === id)!;
  if (id === "g15-d301" || id === "g31-d351")
    return {
      scenario,
      state: createMaintenanceScoreFollowupRunnerState(scenario.config, id),
    };
  if (id !== "g29-d399") throw Error(`Unknown maintenance fixture ${id}`);
  return {
    scenario,
    state: createMaintenanceScoreFollowupCorpState(scenario.config),
  };
}

function input(state: GameState, scenario: Scenario) {
  const current = buildAiDecisionInput(state, scenario.side, {
    difficulty: "hard",
    eventTail: state.eventLog,
    ownDeckSnapshot: scenario.deck,
  });
  Object.assign(current, buildAiDecisionInputDto(current));
  expect(current.playerView.opponent).not.toHaveProperty("gripOrHq");
  return current;
}

it.each(["missing", "stale"] as const)(
  "keeps an unbound conditional post-rez effect closed: %s",
  (change) => {
    const { state } = fixture("g29-d399");
    // Controlled unrezzed variant of the real board, keeping its actual public
    // conditional source and counter state. The Engine supplies the new quote.
    const target = Object.values(state.cardInstances).find(
      (c) => c.definitionId === 703 && c.zone.zone === "serverIce",
    )!;
    target.rezzed = false;
    const view = getPlayerView(state, "corp");
    const server = view.servers.find((s) =>
      s.ice.some((c) => c.instanceId === target.instanceId),
    )!;
    const ice = server.ice.find((c) => c.instanceId === target.instanceId)!;
    const post = ice.effectivePostRezRunQuote!;
    expect(post.complete).toBe(true);
    if (!post.complete) throw Error("Missing native conditional rez position");
    expect(
      post.effectiveRunQuote.conditionalIcebreakerStrength!
        .sourceCardInstanceIds.length,
    ).toBeGreaterThan(0);
    if (change === "missing") delete ice.effectivePostRezRunQuote;
    else post.expiresAtStateVersion--;
    expect(
      assessBestFundedCorpScoreProtection({
        serverIce: server.ice,
        runnerRig: view.opponent.rig!,
        runnerCredits: view.opponent.credits,
        targetServerId: server.id,
        observedAtStateVersion: view.stateVersion,
        availableCorpCredits: view.own.credits,
        availableCorpClicks: view.own.clicks,
        availableCorpAgendaPoints: view.own.agendaPoints,
        scoreReserve: { creditBreakdown: [], hardClickReserve: 0 },
        maximumRunnerAccessSuccessProbability: { numerator: 1, denominator: 4 },
      }),
    ).toMatchObject({
      knowledge: "unknown",
      fundedProtection: false,
      unknownReason:
        change === "missing"
          ? "missing_post_rez_run_quote"
          : "post_rez_run_quote_drift",
    });
  },
);

it.each([
  ["g15-d301", false],
  ["g31-d351", false],
  ["g15-d301", true],
  ["g31-d351", true],
] as const)(
  "restores the bound Wall answer before acquiring another one at %s (single-use universal: %s)",
  (id, singleUse) => {
    const { state, scenario } = fixture(id);
    if (singleUse) {
      addInstalledRunnerProgramForTest(state, 1220, "single");
      state.runner.memoryUsed++;
      state.runner.memoryLimit++;
      expect(validateGameState(state)).toEqual({ ok: true, errors: [] });
    }
    expect(state.corp.hq).toHaveLength(5);
    expect(state.runnerTurnRunHistory).toEqual({
      current: [],
      previous: id === "g15-d301" ? ["rd"] : [],
    });
    const current = input(state, scenario);
    expect(
      current.playerView.servers
        .find((s) => s.id === "r1")!
        .ice.some((card) => !card.known),
    ).toBe(true);
    const before = JSON.stringify(current);
    const decision = chooseAiAction(current);
    const action = current.legalActions.find(
      (entry) => entry.actionId === decision.actionId,
    )!;
    expect(action.type).toBe("repair_card");
    expect(state.cardInstances[action.source]!.definitionId).toBe(710);
    expect(decision).toMatchObject({ fallbackUsed: false, timeoutUsed: false });
    const plan = decision.decisionDebug!.planFirstDecision!;
    expect(plan.selectedPlan).toMatchObject({
      moduleId: "runner.rig_and_coverage",
      phase: "prepare_coverage",
      parentNeedId: "coverage:breaker_wall",
    });
    expect(plan.selectedStep!.stepId).toContain(":prepare:breaker_wall");
    expect(
      plan.portfolio.find((p) => p.instanceId === plan.rootPlanInstanceId),
    ).toMatchObject({
      moduleId: "runner.contest_remote",
      target: { id: "r1" },
    });
    expect(plan.route).toMatchObject({
      actionId: action.actionId,
      stateVersion: state.stateVersion,
      planInstanceId: plan.leafExecutorInstanceId,
    });
    expect(JSON.stringify(current)).toBe(before);
    const result = applyAction(state, {
      matchId: state.matchId,
      side: "runner",
      actionId: decision.actionId!,
      clientKnownStateVersion: state.stateVersion,
      ...(decision.selectedChoices
        ? { selectedChoices: decision.selectedChoices }
        : {}),
    });
    if (!result.ok) throw Error(JSON.stringify(result.error));
    expect(result.state.cardInstances[action.source]!.maintenance).not.toBe(
      true,
    );
    expect(validateGameState(result.state).ok).toBe(true);
    // Unknown outer ICE remains unknown; repair certifies no future access.
    expect(
      input(result.state, scenario)
        .playerView.servers.find((s) => s.id === "r1")!
        .ice.some((card) => !card.known),
    ).toBe(true);
    let restored = result.state;
    for (let choice = 0; choice < 4 && restored.pendingChoice; choice++) {
      const currentChoice = input(restored, scenario);
      const next = chooseAiAction(currentChoice);
      expect(next.actionId).toBe(currentChoice.legalActions[0]!.actionId);
      expect(next.fallbackUsed || next.timeoutUsed).toBe(false);
      const resolved = applyAction(restored, {
        matchId: restored.matchId,
        side: "runner",
        actionId: next.actionId!,
        clientKnownStateVersion: restored.stateVersion,
        ...(next.selectedChoices
          ? { selectedChoices: next.selectedChoices }
          : {}),
      });
      if (!resolved.ok) throw Error(JSON.stringify(resolved.error));
      restored = resolved.state;
    }
    expect(restored.pendingChoice).toBeUndefined();
    function nextContestHead() {
      const current = input(restored, scenario);
      const decision = chooseAiAction(current);
      const action = current.legalActions.find(
        (a) => a.actionId === decision.actionId,
      )!;
      expect(decision).toMatchObject({
        fallbackUsed: false,
        timeoutUsed: false,
      });
      const nextPlan = decision.decisionDebug!.planFirstDecision!;
      expect(nextPlan.selectedPlan).toMatchObject({
        moduleId: "runner.contest_remote",
        target: { id: "r1" },
      });
      expect(nextPlan.rootPlanInstanceId).toBe(plan.rootPlanInstanceId);
      expect(nextPlan.route).toMatchObject({
        actionId: action.actionId,
        stateVersion: restored.stateVersion,
        planInstanceId: nextPlan.leafExecutorInstanceId,
      });
      return { action, decision };
    }
    function followNative(decision: ReturnType<typeof chooseAiAction>) {
      const next = applyAction(restored, {
        matchId: restored.matchId,
        side: "runner",
        actionId: decision.actionId!,
        clientKnownStateVersion: restored.stateVersion,
        ...(decision.selectedChoices
          ? { selectedChoices: decision.selectedChoices }
          : {}),
      });
      if (!next.ok) throw Error(JSON.stringify(next.error));
      restored = next.state;
    }

    if (id === "g31-d351") {
      // Current Front Money funds this same remote through repair, regular
      // income, then its prepaid Run. No second Wall breaker is acquired.
      const repair = nextContestHead();
      expect(repair.action.type).toBe("repair_card");
      expect(restored.cardInstances[repair.action.source]!.definitionId).toBe(
        651,
      );
      const funding = repair.action.runnerIncomeRunPreparation!.routes.find(
        (route) => route.targetServerId === "r1",
      )!;
      expect(funding).toMatchObject({
        incomeSourceId: repair.action.source,
        repairClicks: 1,
        incomeClicks: 1,
      });
      const creditsBeforeRepair = restored.runner.credits;
      followNative(repair.decision);
      expect(
        restored.cardInstances[repair.action.source]!.maintenance,
      ).not.toBe(true);
      expect(restored.runner.credits).toBe(
        creditsBeforeRepair - funding.repairCredits,
      );

      const income = nextContestHead();
      expect(income.action).toMatchObject({
        type: "activated_card_ability",
        source: repair.action.source,
        payload: {
          cardImplementationAbilityKey:
            "abilities_activated_runner_main_gain_credits",
        },
      });
      followNative(income.decision);
      expect(restored.runner.credits).toBe(
        creditsBeforeRepair - funding.repairCredits + funding.incomeCredits,
      );

      const prepaid = nextContestHead();
      expect(prepaid.action).toMatchObject({
        type: "activated_card_ability",
        source: repair.action.source,
        payload: {
          serverId: "r1",
          cardImplementationAbilityKey:
            "abilities_activated_runner_main_gain_credits_make_run",
        },
      });
      const quote = prepaid.action.runnerPrepaidRunQuote!;
      expect(quote).toMatchObject({
        actionId: prepaid.action.actionId,
        stateVersion: restored.stateVersion,
        targetServerId: "r1",
        sourceCardInstanceId: repair.action.source,
      });
      followNative(prepaid.decision);
      expect(restored.runner.credits).toBe(
        quote.guaranteedNormalCreditsAfterStart,
      );
      expect(restored.runner.credits).toBe(funding.remainingCredits);
      expect(restored.runner.clicks).toBe(0);
    } else {
      const run = nextContestHead();
      expect(run.action.type).toBe("start_run");
      expect(run.action.payload?.serverId).toBe("r1");
      followNative(run.decision);
    }
    expect(restored.run?.attackedServerId).toBe("r1");
    expect(validateGameState(restored).ok).toBe(true);
    const replay = replayEvents(
      state,
      restored.eventLog.slice(state.eventLog.length),
    );
    expect(replay.ok).toBe(true);
    expect(replay.actualFinalStateHash).toBe(hashState(restored));
  },
  30_000,
);

it("keeps an unaffordable maintenance route closed", () => {
  const { state, scenario } = fixture("g31-d351");
  state.runner.credits = 1;
  const current = input(state, scenario);
  const decision = chooseAiAction(current);
  const selected = current.legalActions.find(
    (a) => a.actionId === decision.actionId,
  )!;
  expect(
    selected.type === "repair_card" &&
      state.cardInstances[selected.source]!.definitionId === 710,
  ).toBe(false);
}, 30_000);

it("converts a capacity-filling HQ agenda flood in the prepared remote instead of taking redundant income", () => {
  const { state, scenario } = fixture("g29-d399");
  const current = input(state, scenario);
  expect(current.playerView.own.credits).toBe(131);
  expect(current.playerView.own.agendaPoints).toBe(0);
  const decision = chooseAiAction(current);
  const action = current.legalActions.find(
    (a) => a.actionId === decision.actionId,
  )!;
  expect(action.type).toBe("install_card");
  expect(state.cardInstances[action.source]!.definitionId).not.toBe(706);
  expect(action.payload).toMatchObject({ placement: "root", serverId: "r2" });
  const plan = decision.decisionDebug!.planFirstDecision!;
  expect(plan.selectedPlan!.moduleId).toBe("corp.score_agenda");
  expect(
    plan.selectedPlan!.evidenceCodes.some((code) =>
      code.startsWith("corp_hq_capacity_score_conversion_attempt"),
    ),
  ).toBe(true);
  expect(plan.selectedStep!.stepId).toContain(":install_agenda");
  expect(plan.route).toMatchObject({
    actionId: action.actionId,
    stateVersion: state.stateVersion,
  });
  expect(decision).toMatchObject({ fallbackUsed: false, timeoutUsed: false });
  const installed = applyAction(state, {
    matchId: state.matchId,
    side: "corp",
    actionId: action.actionId,
    clientKnownStateVersion: state.stateVersion,
  });
  if (!installed.ok) throw Error(JSON.stringify(installed.error));
  const next = chooseAiAction(input(installed.state, scenario));
  const nextAction = input(installed.state, scenario).legalActions.find(
    (a) => a.actionId === next.actionId,
  )!;
  expect(nextAction.type).toBe("advance_card");
  expect(nextAction.source).toBe(action.source);
  expect(next.decisionDebug!.planFirstDecision!.selectedPlan!.moduleId).toBe(
    "corp.score_agenda",
  );
}, 30_000);

it("does not expose an immediately winning agenda merely to relieve HQ capacity", () => {
  const { state, scenario } = fixture("g29-d399");
  state.agendaPointsToWin = 5;
  const current = input(state, scenario);
  expect(current.playerView.opponent.agendaPoints).toBe(3);
  expect(current.playerView.agendaPointsToWin).toBe(5);
  const decision = chooseAiAction(current);
  const selected = current.legalActions.find(
    (a) => a.actionId === decision.actionId,
  )!;
  expect(
    selected.type === "install_card" &&
      selected.payload?.placement === "root" &&
      current.playerView.own.gripOrHq.find(
        (c) => c.instanceId === selected.source,
      )?.type === "agenda",
  ).toBe(false);
}, 30_000);

it("keeps ordinary protection requirements below HQ agenda capacity", () => {
  const { state, scenario } = fixture("g29-d399");
  const returned = state.corp.hq.find(
    (id) => state.cardInstances[id]!.definitionId === 656,
  )!;
  state.corp.hq.splice(state.corp.hq.indexOf(returned), 1);
  state.corp.rd.push(returned);
  state.cardInstances[returned]!.zone = { side: "corp", zone: "rd" };
  expect(validateGameState(state).ok).toBe(true);
  const current = input(state, scenario);
  expect(
    current.playerView.own.gripOrHq.filter((c) => c.type === "agenda"),
  ).toHaveLength(4);
  const decision = chooseAiAction(current);
  const selected = current.legalActions.find(
    (a) => a.actionId === decision.actionId,
  )!;
  expect(
    selected.type === "install_card" &&
      selected.payload?.placement === "root" &&
      current.playerView.own.gripOrHq.find(
        (c) => c.instanceId === selected.source,
      )?.type === "agenda",
  ).toBe(false);
}, 30_000);

it("preserves Defense preparation when HQ still holds ICE", () => {
  const { state, scenario } = fixture("g29-d399");
  const heldIce = state.corp.rd.find((id) =>
    [635, 642, 691, 699, 703, 704, 705].includes(
      state.cardInstances[id]!.definitionId,
    ),
  )!;
  expect(heldIce).toBeDefined();
  state.corp.rd.splice(state.corp.rd.indexOf(heldIce), 1);
  state.corp.hq.push(heldIce);
  state.cardInstances[heldIce]!.zone = { side: "corp", zone: "hq" };
  expect(validateGameState(state).ok).toBe(true);
  const current = input(state, scenario);
  expect(
    current.legalActions.some(
      (a) =>
        a.source === heldIce &&
        a.type === "install_card" &&
        a.payload?.placement === "ice",
    ),
  ).toBe(true);
  const decision = chooseAiAction(current);
  expect(
    decision.decisionDebug!.planFirstDecision!.portfolio.filter(
      (p) =>
        p.moduleId === "corp.score_agenda" &&
        p.viability === "ready" &&
        p.evidenceCodes.some((e) =>
          e.startsWith("corp_hq_capacity_score_conversion_attempt"),
        ),
    ),
  ).toHaveLength(0);
}, 30_000);
