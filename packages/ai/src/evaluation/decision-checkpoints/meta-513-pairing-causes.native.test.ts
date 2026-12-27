import { expectBoundTerminalCashPreparation } from "../../test-fixtures/terminal-remote-liquidity.test-support";
import { readFileSync } from "node:fs";
import { afterEach, expect, it } from "vitest";
import {
  applyAction,
  getLegalActions,
  getPlayerView,
  hashGameState,
} from "@netgrid/engine";
import type { AiDecisionInput, GameState, PlayerAction } from "@netgrid/shared";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import { buildAiDecisionInputDto } from "../../input-dto";
import { buildAiDecisionInput } from "../../runtime/ai-decision-input";
import {
  resetResidentPlanPortfolioMemory,
  residentPlanPortfolioSnapshot,
} from "../../plans/resident-plan-portfolio-memory";
import { restoreAiRuntimeCheckpoint } from "./runtime-checkpoint";
import { creditsToBreakVisibleSubroutinesWithBreaker } from "../../run-analysis/visible-run-breaker-path";
import { evaluateRunnerRunTargets } from "../../runner-run-target-evaluation";
import { bindPublicBoardStealQuoteCompanion } from "../../public-board-steal-quotes.test-support";

function load(key: string, kind = "native") {
  return JSON.parse(
    readFileSync(
      new URL(
        `./fixtures/meta-513-causes/${key}-${kind}.json`,
        import.meta.url,
      ),
      "utf8",
    ),
  );
}
function native(key: string) {
  const cp = load(key);
  expect(Object.values(cp.validation)).toEqual(Array(9).fill(true));
  const input: AiDecisionInput = {
    ...cp.input,
    ...buildAiDecisionInputDto(cp.input),
  };
  resetResidentPlanPortfolioMemory();
  restoreAiRuntimeCheckpoint(
    input,
    cp.input.ownDeckSnapshot.deckSnapshotId,
    cp.runtime,
  );
  return { cp, input };
}
function decide(input: AiDecisionInput) {
  const d = chooseAiAction(input);
  expect(d.fallbackUsed).toBe(false);
  expect(d.timeoutUsed).not.toBe(true);
  expect(d.actionId).toBeTruthy();
  const pf = d.decisionDebug!.planFirstDecision!;
  const legal = input.legalActions.find((a) => a.actionId === d.actionId)!;
  expect(legal).toBeDefined();
  expect(legal.expiresAtStateVersion).toBe(input.playerView.stateVersion);
  if (pf.leafExecutorInstanceId !== "rules.window_resolution") {
    expect(pf.route).toMatchObject({
      actionId: d.actionId,
      stateVersion: input.playerView.stateVersion,
      stepId: pf.selectedStep!.stepId,
      planInstanceId: pf.leafExecutorInstanceId,
    });
  } else expect(input.legalActions).toHaveLength(1);
  expect(input.playerView.opponent).not.toHaveProperty("gripOrHq");
  return { d, pf, legal };
}
function apply(
  state: GameState,
  side: "runner" | "corp",
  actionId: string,
  selectedChoices?: PlayerAction["selectedChoices"],
) {
  const r = applyAction(state, {
    matchId: state.matchId,
    side,
    actionId,
    clientKnownStateVersion: state.stateVersion,
    ...(selectedChoices ? { selectedChoices } : {}),
  });
  expect(r.ok).toBe(true);
  if (!r.ok) throw Error("Native Engine continuation rejected");
  return r.state;
}
function basicRemoteRoute(input: AiDecisionInput) {
  const starts = input.legalActions.filter(
    (a) => a.type === "start_run" && a.source === "basic_action" && a.payload?.serverId === "r1",
  );
  expect(starts).toHaveLength(1);
  expect(starts[0]!.costs).toEqual([{ clicks: 1 }]);
  const route = evaluateRunnerRunTargets({ input }).find(
    (target) => target.actionId === starts[0]!.actionId,
  )!;
  expect(route.targetServerId).toBe("r1");
  expect(route.runActionProjection.sourceKind).toBe("basic_action");
  return route;
}

function lucidrineRun(input: AiDecisionInput) {
  const offers = input.legalActions.filter(
    (a) => a.type === "play_event" && a.payload?.serverId === "r1" &&
      input.playerView.own.gripOrHq.some(
        (card) => card.instanceId === a.source && card.definitionId === 310,
      ),
  );
  expect(offers).toHaveLength(1);
  const offer = offers[0]!;
  expect(offer).toMatchObject({
    costs: [{ clicks: 1, credits: 0 }],
    expiresAtStateVersion: input.playerView.stateVersion,
    payload: {
      runnerEventRun: true,
      runTemporaryCredits: 9,
      afterRunUnpreventableCoreDamage: 1,
    },
  });
  return offer;
}

function brokerWithdrawals(input: AiDecisionInput) {
  const brokers = input.playerView.own.rig!.filter(
    (card) => card.definitionId === 366 && card.counters?.bit === 3,
  );
  return brokers.map((broker) => {
    const offers = input.legalActions.filter(
      (a) => a.source === broker.instanceId && a.payload?.hostedCreditTakeMode === "all",
    );
    expect(offers).toHaveLength(1);
    expect(offers[0]).toMatchObject({
      type: "activated_card_ability",
      costs: [{ clicks: 1 }],
      payload: { hostedCreditTakeAmount: 3, gainCreditsAmount: 3 },
    });
    return offers[0]!;
  });
}

afterEach(resetResidentPlanPortfolioMemory);

it("admits the native G5/D170 Lucidrine remote contest through the live DTO", () => {
  const { input } = native("g5d170");
  const { d, pf } = decide(input);
  expect(pf.selectedPlan?.moduleId).toBe("runner.contest_remote");
  expect(d.actionId).toBe(lucidrineRun(input).actionId);
  const route = evaluateRunnerRunTargets({ input }).find(
    (t) => t.actionId === d.actionId,
  )!;
  expect(route.pathPassability).toBe("reachable");
  expect(route.routeQuote?.conditionalReasons).toContain(
    "visible_random_breaker_strength",
  );
});
it.each([true, false])(
  "keeps G8/D334 unknown ICE and distinguishes its terminal deadline: %s",
  (terminal) => {
    const { input } = native("g8d334");
    if (!terminal) input.playerView.opponent.agendaPoints = 0;
    const { d, pf } = decide(input);
    const route = basicRemoteRoute(input);
    if (terminal) {
      expectBoundTerminalCashPreparation(input, d, route);
    } else {
      expect(input.legalActions.find((a) => a.actionId === d.actionId)).toMatchObject({
        type: "gain_credit", source: "basic_action", costs: [{ clicks: 1 }],
        payload: { gainCreditsAmount: 1 },
      });
      expect(pf.selectedPlan?.moduleId).toBe("runner.defense_and_recovery");
      expect(pf.selectedPlan?.evidenceCodes).toContain(
        "runner_damage_locked_hand_reaction_reserve",
      );
    }
    expect(route.pathPassability).toBe("reachable");
    expect(route.prerunReserveQuote).toMatchObject({
      riskTolerance: terminal ? "terminal_remote_last_chance" : "standard",
      status: terminal ? "satisfied" : "blocked",
      handBufferGap: 0,
    });
    expect(route.routeQuote?.conditionalReasons).toEqual(
      expect.arrayContaining([
        "visible_random_breaker_strength",
        "unknown_ice_on_route",
      ]),
    );
  },
);
it("keeps the native G6/D186 real sentry gap when no Boon is installed", () => {
  const { input } = native("g6d186");
  bindPublicBoardStealQuoteCompanion(input);
  const { d, pf } = decide(input);
  expect(input.playerView.own.rig!.some((card) => card.definitionId === 214)).toBe(false);
  expect(input.legalActions.find((a) => a.actionId === d.actionId)).toMatchObject({
    type: "draw_card", source: "basic_action", costs: [{ clicks: 1 }],
  });
  expect(pf.selectedPlan?.moduleId).toBe("runner.rig_and_coverage");
  const route = basicRemoteRoute(input);
  expect(route.pathPassability).toBe("blocked_missing_coverage");
});
it("retains mature development cashout as an executable ordinary-priority candidate", () => {
  const { input } = native("g6d186");
  bindPublicBoardStealQuoteCompanion(input);
  decide(input);
  const bank = residentPlanPortfolioSnapshot(input)!.instances.find(
    (instance) => instance.moduleId === "runner.credit_bank",
  )!;
  const withdrawals = brokerWithdrawals(input);
  expect(withdrawals).toHaveLength(1);
  expect(bank.target).toEqual({ kind: "bank", id: withdrawals[0]!.source });
  expect(bank.viability).toBe("ready");
  expect(bank.moduleState).toMatchObject({
    phase: "cash_out",
    signal: {
      priorityClass: "P4",
      actionIds: [withdrawals[0]!.actionId],
      currentStoredCredits: 3,
      estimatedPayout: 3,
    },
  });
});
it("keeps both Broker balances when changing the funded remote would leave a safer R&D route", () => {
  const { input } = native("g23d288");
  // Ordinary route comparison. The native matchpoint deadline correctly
  // prioritizes its last Remote contest over a safer optional central run.
  input.playerView.opponent.agendaPoints = 0;
  const { d, pf } = decide(input);
  expect(input.legalActions.find((a) => a.actionId === d.actionId)).toMatchObject({
    type: "start_run", source: "basic_action", costs: [{ clicks: 1 }],
    payload: { serverId: "rd" },
  });
  expect(pf.selectedPlan?.moduleId).toBe("runner.pressure_central");
  const withdrawals = brokerWithdrawals(input);
  expect(withdrawals).toHaveLength(2);
  for (const offer of withdrawals) {
    const alternative = d.decisionDebug?.actionAlternatives?.find(
      (entry) => entry.actionId === offer.actionId,
    );
    expect(alternative?.whyNot).toContainEqual(
      expect.stringContaining("runner_credit_bank_hold_spending_budget_funded"),
    );
  }
  const route = basicRemoteRoute(input);
  expect(route.pathPassability).toBe("reachable");
  expect(route.routeQuote?.conditionalReasons).toContain(
    "unknown_ice_on_route",
  );
});
it("executes the actual G5 run through current Engine actions without restoring subsequent memory", () => {
  const { cp, input } = native("g5d170");
  let state = load("g5d170", "engine-state") as GameState;
  expect(hashGameState(state)).toBe(cp.stateHash);
  const first = decide(input);
  state = apply(state, "runner", first.d.actionId!, first.d.selectedChoices);
  let steps = 1;
  while (state.run && steps < 35) {
    const actions = getLegalActions(state, "runner");
    if (actions.length) {
      const next = buildAiDecisionInput(state, "runner", {
        difficulty: cp.input.difficulty,
        profileId: cp.input.profileId,
        decisionId: `${state.matchId}:${state.stateVersion}:runner`,
        actionNumber: state.stateVersion + 1,
        ownDeckSnapshot: cp.input.ownDeckSnapshot,
      });
      const { d } = decide(next);
      state = apply(state, "runner", d.actionId!, d.selectedChoices);
    } else {
      const corp = getLegalActions(state, "corp");
      expect(corp).toHaveLength(1);
      expect(corp[0]!.type).toBe("decline_rez");
      state = apply(state, "corp", corp[0]!.actionId);
    }
    steps++;
  }
  expect(state.run).toBeUndefined();
  expect(getPlayerView(state, "runner").own.agendaPoints).toBe(3);
  expect(state.runner.credits).toBe(6);
  expect(state.runner.grip).toHaveLength(2);
});
it("allowlists the Engine's unresolved state without synthesizing numeric strength", () => {
  const cp = load("g5d170"),
    card = cp.input.playerView.own.rig.find(
      (c: { definitionId: number }) => c.definitionId === 214,
    );
  card.randomRunStrengthState.secret = "discard-me";
  const input = buildAiDecisionInputDto(cp.input),
    boon = input.playerView.own.rig!.find(
      (c) => c.instanceId === card.instanceId,
    )!;
  expect(boon.randomRunStrengthState).toEqual({ status: "unresolved" });
  expect(boon.strength).toBeUndefined();
  expect(boon.randomRunStrengthState).not.toBe(card.randomRunStrengthState);
  const repeated = buildAiDecisionInputDto(input).playerView;
  const repeatedBoon = repeated.own.rig!.find(
    (c) => c.instanceId === boon.instanceId,
  )!;
  expect(repeatedBoon.randomRunStrengthState).toEqual({ status: "unresolved" });
  expect(repeatedBoon.strength).toBeUndefined();
});
it("preserves the actual seeded Engine strength after the first native run action", () => {
  const cp = load("g5d170");
  let state = load("g5d170", "engine-state") as GameState;
  expect(hashGameState(state)).toBe(cp.stateHash);
  const run = lucidrineRun(cp.input);
  const clicks = state.runner.clicks;
  state = apply(state, "runner", run.actionId);
  expect(state.run).toMatchObject({
    attackedServerId: "r1",
    runnerRunTemporaryCredits: { sourceDefinitionId: 310, remaining: 9 },
  });
  expect(state.runner.clicks).toBe(clicks - 1);
  expect(state.runner.heap).toContain(run.source);
  const view = getPlayerView(state, "runner"),
    original = view.own.rig!.find((c) => c.definitionId === 214)!;
  expect(original.randomRunStrengthState?.status).toBe("resolved");
  const dto = buildAiDecisionInputDto({
    ...cp.input,
    playerView: view,
    legalActions: getLegalActions(state, "runner"),
  });
  expect(
    dto.playerView.own.rig!.find((c) => c.instanceId === original.instanceId)!
      .randomRunStrengthState,
  ).toEqual(original.randomRunStrengthState);
});
it("strips an unknown card's random-state data without exposing or validating it", () => {
  const cp = load("g5d170"),
    card = cp.input.playerView.own.rig.find(
      (c: { definitionId: number }) => c.definitionId === 214,
    );
  card.known = false;
  card.randomRunStrengthState = { status: "secret", secret: "hidden" };
  const input = buildAiDecisionInputDto(cp.input);
  expect(
    input.playerView.own.rig!.find((c) => c.instanceId === card.instanceId)!
      .randomRunStrengthState,
  ).toBeUndefined();
});
it.each([
  ["resolved", 2.5, 0, 2.5],
  ["resolved", 2, 1, 2],
  ["resolved", -1, 0, -1],
  ["unsupported", 2, 0, 2],
])(
  "fails closed on malformed known random state %s/%s/%s/%s",
  (status, actualStrength, currentStrengthAdjustment, strength) => {
    const cp = load("g5d170"),
      card = cp.input.playerView.own.rig.find(
        (c: { definitionId: number }) => c.definitionId === 214,
      );
    card.randomRunStrengthState = {
      status,
      actualStrength,
      currentStrengthAdjustment,
    };
    card.strength = strength;
    expect(() => buildAiDecisionInputDto(cp.input)).toThrow(
      /Invalid public run-start random breaker strength/,
    );
  },
);

it("continues native G32 Shock with the exact legal Boon pump instead of accepting the next-ICE lock", () => {
  const { input } = native("g32d305");
  const { legal, pf } = decide(input);
  expect(pf.selectedPlan?.moduleId).toBe("runner.convert_run_window");
  const boon = input.playerView.own.rig!.find((c) => c.definitionId === 214)!;
  const shock = input.playerView.run!.encounteredIce!;
  expect(boon.strength).toBe(2);
  expect(shock).toMatchObject({ definitionId: 480, strength: 3 });
  expect(legal).toMatchObject({
    type: "pump_breaker",
    source: boon.instanceId,
    costs: [{ credits: 1 }],
    payload: { breakerId: boon.instanceId, iceId: shock.instanceId, pumpStrengthAmount: 1 },
  });
});
it("quotes a hypothetical pumped resolved breaker without mutating its current public state", () => {
  const { input } = native("g32d305");
  const boon = input.playerView.own.rig!.find((c) => c.definitionId === 214)!;
  const before = structuredClone(boon);
  const ice = input.playerView.run!.encounteredIce!;
  const result = creditsToBreakVisibleSubroutinesWithBreaker(
    boon,
    ice,
    ice.effectiveRunQuote!.subroutines,
    3,
  );
  expect(result?.cost).toBe(1);
  expect(boon).toEqual(before);
});
it("executes the native G32 pump, break and remaining run through the current Engine", () => {
  const cp = load("g32d305");
  expect(Object.values(cp.validation)).toEqual(Array(9).fill(true));
  let state = load("g32d305", "engine-state") as GameState;
  expect(hashGameState(state)).toBe(cp.stateHash);
  const nativeShockId = state.run?.encounteredIceId;
  if (!nativeShockId) throw Error("Missing native Shock encounter");
  expect(state.cardInstances[nativeShockId]).toMatchObject({ definitionId: 480 });
  const input = buildAiDecisionInput(state, "runner", {
    difficulty: cp.input.difficulty,
    profileId: cp.input.profileId,
    decisionId: cp.input.decisionId,
    actionNumber: cp.input.actionNumber,
    ownDeckSnapshot: cp.input.ownDeckSnapshot,
  });
  resetResidentPlanPortfolioMemory();
  restoreAiRuntimeCheckpoint(input, cp.input.ownDeckSnapshot.deckSnapshotId, cp.runtime);
  const shock = input.playerView.run!.encounteredIce!;
  const boon = input.playerView.own.rig!.find(c => c.definitionId === 214)!;
  expect(shock).toMatchObject({ definitionId: 480, strength: 3 });
  expect(shock.instanceId).toMatch(/^installed-position-v2:\d+$/);
  expect(shock.instanceId).not.toBe(nativeShockId);
  expect(boon).toMatchObject({ definitionId: 214, strength: 2 });
  const first = decide(input);
  expect(first.pf.selectedPlan?.moduleId).toBe("runner.convert_run_window");
  expect(first.legal).toMatchObject({
    type: "pump_breaker", source: boon.instanceId, costs: [{credits: 1}],
    payload: {breakerId: boon.instanceId, iceId: shock.instanceId, pumpStrengthAmount: 1},
  });
  // Apply the actual currently offered public action, not the pre-reference
  // identifier from the immutable historic decision input.
  expect(JSON.stringify({ view: input.playerView, offers: input.legalActions, eventTail: input.eventTail })).not.toContain(`"${nativeShockId}"`);
  state = apply(state, "runner", first.d.actionId!, first.d.selectedChoices);
  expect(state.cardInstances[nativeShockId]?.publicInstallation).toBe(shock.instanceId);
  const boosted = getPlayerView(state, "runner").own.rig!.find(
    (card) => card.instanceId === first.legal.source,
  )!;
  expect(boosted.definitionId).toBe(214);
  expect(boosted.strength).toBe(shock.strength);
  expect(state.run!.runnerRunTemporaryCredits!.remaining).toBe(8);
  expect(state.runner.credits).toBe(input.playerView.own.credits);
  let steps = 1;
  while (state.run && steps < 35) {
    const actions = getLegalActions(state, "runner");
    if (actions.length) {
      const next = buildAiDecisionInput(state, "runner", {
        difficulty: cp.input.difficulty,
        profileId: cp.input.profileId,
        decisionId: state.matchId + ":" + state.stateVersion + ":runner",
        actionNumber: state.stateVersion + 1,
        ownDeckSnapshot: cp.input.ownDeckSnapshot,
      });
      const { d, legal } = decide(next);
      if (steps === 1) {
        expect(legal).toMatchObject({
          type: "break_subroutine",
          source: boosted.instanceId,
          payload: { iceId: shock.instanceId, breakerId: boosted.instanceId },
        });
      }
      state = apply(state, "runner", d.actionId!, d.selectedChoices);
    } else {
      const corp = getLegalActions(state, "corp");
      if (corp.length === 1) {
        expect(corp[0]!.type).toBe("decline_rez");
        state = apply(state, "corp", corp[0]!.actionId);
      } else {
        expect(corp).toHaveLength(2);
        expect(corp.filter((a) => a.type === "decline_rez")).toHaveLength(1);
        const wall = state.run.approachedIceId!;
        expect(state.cardInstances[wall]).toMatchObject({
          definitionId: 491,
          zone: { zone: "serverIce", serverId: "r2" },
          rezzed: false,
        });
        const rez = corp.find((a) => a.type === "rez_ice" && a.source === wall)!;
        expect(rez.costs).toEqual([{ credits: 3 }]);
        const credits = state.corp.credits;
        state = apply(state, "corp", rez.actionId);
        expect(state.cardInstances[wall]!.rezzed).toBe(true);
        expect(state.corp.credits).toBe(credits - 3);
      }
    }
    steps++;
  }
  expect(steps).toBeLessThan(35);
  expect(state.run).toBeUndefined();
  expect(getPlayerView(state, "runner").own.agendaPoints).toBe(3);
  expect(state.runner.credits).toBe(19);
  expect(state.runner.grip).toHaveLength(11);
  expect(getPlayerView(state, "runner").own.coreDamage).toBe(2);
});

it("preserves signed public adjustments, including a negative visible strength", () => {
  const cp = load("g32d305"),
    card = cp.input.playerView.own.rig.find(
      (c: { definitionId: number }) => c.definitionId === 214,
    );
  card.randomRunStrengthState = {
    status: "resolved",
    actualStrength: 2,
    currentStrengthAdjustment: -3,
  };
  card.strength = -1;
  const dto = buildAiDecisionInputDto(cp.input);
  expect(
    dto.playerView.own.rig!.find((c) => c.instanceId === card.instanceId)!
      .randomRunStrengthState,
  ).toEqual(card.randomRunStrengthState);
});
it("pays the full pump deficit from an already resolved negative strength", () => {
  const { input } = native("g32d305");
  const boon = input.playerView.own.rig!.find((c) => c.definitionId === 214)!;
  boon.randomRunStrengthState = {
    status: "resolved",
    actualStrength: 2,
    currentStrengthAdjustment: -3,
  };
  boon.strength = -1;
  const before = structuredClone(boon);
  const ice = input.playerView.run!.encounteredIce!;
  expect(
    creditsToBreakVisibleSubroutinesWithBreaker(
      boon,
      ice,
      ice.effectiveRunQuote!.subroutines,
    ),
  ).toMatchObject({ cost: 5, endingStrength: 3 });
  expect(boon).toEqual(before);
});
it("preserves only the public opponent Rig random-strength fact in the Corp DTO", () => {
  const cp = load("g32d305"),
    state = load("g32d305", "engine-state") as GameState;
  const view = getPlayerView(state, "corp");
  const dto = buildAiDecisionInputDto({
    ...cp.input,
    side: "corp",
    playerView: view,
    legalActions: getLegalActions(state, "corp"),
  });
  const source = view.opponent.rig!.find((c) => c.definitionId === 214)!;
  expect(
    dto.playerView.opponent.rig!.find(
      (c) => c.instanceId === source.instanceId,
    )!.randomRunStrengthState,
  ).toEqual(source.randomRunStrengthState);
  expect(dto.playerView.opponent).not.toHaveProperty("gripOrHq");
});
it("rejects an inconsistent original resolved fact before deriving the hypothetical pump", () => {
  const { input } = native("g32d305");
  const boon = input.playerView.own.rig!.find((c) => c.definitionId === 214)!;
  boon.randomRunStrengthState = {
    status: "resolved",
    actualStrength: 2,
    currentStrengthAdjustment: 1,
  };
  const ice = input.playerView.run!.encounteredIce!;
  expect(() =>
    creditsToBreakVisibleSubroutinesWithBreaker(
      boon,
      ice,
      ice.effectiveRunQuote!.subroutines,
      3,
    ),
  ).toThrow(/Invalid current public random breaker strength/);
});
