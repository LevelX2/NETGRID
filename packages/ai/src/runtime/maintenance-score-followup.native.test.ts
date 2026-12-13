import { readFileSync } from "node:fs";
import { afterEach, expect, it } from "vitest";
import type { GameState, PlayerAction, Side } from "@netgrid/shared";
import {
  applyAction,
  createGame,
  getPlayerView,
  hashState,
  replayEvents,
  validateGameState,
} from "@netgrid/engine";
import { addInstalledRunnerProgramForTest } from "../../../engine/src/test-fixtures/index-test-helpers";
import { prepareEngineSelectionDraw } from "../../../engine/src/game/state/draw-random";
import { chooseAiAction } from "../ai-runtime-public-entrypoints";
import { buildAiDecisionInputDto } from "../input-dto";
import { resetResidentPlanPortfolioMemory } from "../plans/resident-plan-portfolio-memory";
import { buildAiDecisionInput } from "./ai-decision-input";
import { assessBestFundedCorpScoreProtection } from "./corp-funded-score-protection";

type Scenario = {
  id: string;
  side: Side;
  config: Parameters<typeof createGame>[0];
  stateHash: string;
  actions: (Omit<PlayerAction, "matchId" | "clientKnownStateVersion"> & {
    preActionDraws: {
      counter: number;
      purpose: Parameters<typeof prepareEngineSelectionDraw>[1];
    }[];
  })[];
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
const reconstructed = new Map<string, GameState>();

afterEach(resetResidentPlanPortfolioMemory);

function fixture(id: string) {
  const scenario = scenarios.find((entry) => entry.id === id)!;
  if (!reconstructed.has(id)) {
    let state = createGame(scenario.config);
    for (const { preActionDraws, ...action } of scenario.actions) {
      for (const draw of preActionDraws) {
        expect(state.randomCounter).toBe(draw.counter);
        state = prepareEngineSelectionDraw(state, draw.purpose).state;
      }
      const applied = applyAction(state, {
        ...action,
        matchId: state.matchId,
        clientKnownStateVersion: state.stateVersion,
      });
      if (!applied.ok) throw Error(JSON.stringify(applied.error));
      state = applied.state;
    }
    // The native command prefix derives the current position. Its historical
    // capture hash does not define the maintenance or scoring precondition.
    expect(validateGameState(state).ok).toBe(true);
    reconstructed.set(id, state);
  }
  return { scenario, state: structuredClone(reconstructed.get(id)!) };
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
    const server = view.servers.find(s => s.ice.some(c => c.instanceId === target.instanceId))!;
    const ice = server.ice.find(c => c.instanceId === target.instanceId)!;
    const post = ice.effectivePostRezRunQuote!;
    expect(post.complete).toBe(true);
    if (!post.complete) throw Error("Missing native conditional rez position");
    expect(post.effectiveRunQuote.conditionalIcebreakerStrength!.sourceCardInstanceIds.length)
      .toBeGreaterThan(0);
    if (change === "missing") delete ice.effectivePostRezRunQuote;
    else post.expiresAtStateVersion--;
    expect(assessBestFundedCorpScoreProtection({
      serverIce: server.ice, runnerRig: view.opponent.rig!,
      runnerCredits: view.opponent.credits, targetServerId: server.id,
      observedAtStateVersion: view.stateVersion,
      availableCorpCredits: view.own.credits, availableCorpClicks: view.own.clicks,
      availableCorpAgendaPoints: view.own.agendaPoints,
      scoreReserve: { creditBreakdown: [], hardClickReserve: 0 },
      maximumRunnerAccessSuccessProbability: { numerator: 1, denominator: 4 },
    })).toMatchObject({
      knowledge: "unknown", fundedProtection: false,
      unknownReason: change === "missing" ? "missing_post_rez_run_quote" : "post_rez_run_quote_drift",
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
    // The second checkpoint also has a payable Front Money repair. Its
    // current Engine offer reaches the very same remote with more cash.
    const expected =
      id === "g31-d351"
        ? ["repair_card", "activated_card_ability", "activated_card_ability"]
        : ["start_run"];
    for (const type of expected) {
      const offer = input(restored, scenario);
      const next = chooseAiAction(offer);
      expect(next.fallbackUsed || next.timeoutUsed).toBe(false);
      const action = offer.legalActions.find(
        (a) => a.actionId === next.actionId,
      )!;
      expect(action.type).toBe(type);
      const parent = next.decisionDebug!.planFirstDecision!;
      expect(parent.selectedPlan).toMatchObject({
        moduleId: "runner.contest_remote",
        target: { id: "r1" },
      });
      expect(parent.route).toMatchObject({
        actionId: action.actionId,
        stateVersion: restored.stateVersion,
        planInstanceId: parent.leafExecutorInstanceId,
        stepId: parent.selectedStep!.stepId,
      });
      if (type === "start_run") expect(action.payload?.serverId).toBe("r1");
      else if (restored.runner.clicks === 1) {
        expect(action.runnerPrepaidRunQuote?.targetServerId).toBe("r1");
      } else {
        expect(
          action.runnerIncomeRunPreparation?.routes.find(
            (r) => r.targetServerId === "r1",
          )?.remainingCredits,
        ).toBe(23);
      }
      const result = applyAction(restored, {
        matchId: restored.matchId,
        side: "runner",
        actionId: action.actionId,
        clientKnownStateVersion: restored.stateVersion,
        ...(next.selectedChoices
          ? { selectedChoices: next.selectedChoices }
          : {}),
      });
      if (!result.ok) throw Error(JSON.stringify(result.error));
      restored = result.state;
    }
    expect(restored.run?.attackedServerId).toBe("r1");
    if (id === "g31-d351") expect(restored.runner.credits).toBe(23);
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
