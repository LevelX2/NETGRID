import { expect, it, vi } from "vitest";
import { hashState, validateGameState } from "@netgrid/engine";
import { classicFormatProfile, createDeckSnapshot } from "@netgrid/decks";
import type { GameState } from "@netgrid/shared";
import { RUNTIME_CARDS } from "../ai-hints";
import { chooseAiAction } from "../ai-runtime-public-entrypoints";
import { readCorpAgendaInstallTiming } from "../actions/corp-agenda-install-score-horizon";
import {
  corpFundedCentralProtectionReserve,
  vacantFortStopCost,
} from "../corp/defense/corp-server-protection-reserve";
import { agendaRiskFixture } from "../corp/score/agenda-risk.native.test-support";
import * as score from "../corp/score/score-start-draw-need";
import * as hand from "../corp/hand-management/agenda-search";
import type { ObservedCorpProbe } from "../plans/corp-decision-observation";
import { buildAiDecisionInput } from "../runtime/ai-decision-input";
import { maestroDecisionOptions } from "../runtime/maestro";
import { createMaestroQuote } from "../runtime/maestro-forecast";
import { releaseAiMatchRuntime } from "../runtime/match-runtime-memory";
import { simulationEngineRuntimeOptions } from "./engine-selection";
import { standardSnapshot } from "./rd-express.test-support";
import { actions, play, verifyReplay } from "./corp-fort.test-support";

const slow = 423,
  timely = 411,
  drawTarget = 406;
type Setup = {
  hq?: typeof slow | typeof timely;
  installed?: boolean;
  credits?: number;
  miss?: boolean;
  alreadyDrew?: boolean;
};
function position({ hq, installed, credits = 12, miss, alreadyDrew }: Setup) {
  let start!: GameState;
  const game = agendaRiskFixture({
    name: "agenda-search-horizon",
    credits,
    handIceCount: alreadyDrew ? 2 : 1,
    agendaCount: 8,
    agendasInHq: installed ? 1 : 0,
    additionalCorpCards: hq ? [{ definitionId: hq, zone: "hq" }] : [],
    initializeRunner(state) {
      // Fix the result of a possible third draw before any action. Both
      // arms of the comparison always use this exact same state and order.
      const rd = state.corp.rd;
      if (!miss) {
        const index = rd.findIndex(
          (id) => state.cardInstances[id]!.definitionId === drawTarget,
        );
        expect(index).toBeGreaterThan(2);
        [rd[index], rd[2]] = [rd[2]!, rd[index]!];
      }
      start = structuredClone(state);
    },
  });
  game.installIce("hq");
  game.installIce("rd");
  if (installed)
    game.perform(
      "install_card",
      (a) =>
        a.payload?.placement === "root" &&
        game.state.cardInstances[a.source]!.definitionId === drawTarget,
    );
  if (alreadyDrew) game.installIce("new_remote");
  game.nextCorpTurn();
  if (alreadyDrew) game.perform("draw_card");
  else game.installIce("new_remote");
  expect(validateGameState(game.state).ok).toBe(true);
  verifyReplay(start, game.state);
  const own = game.input().ownDeckSnapshot!;
  const profile = classicFormatProfile("unlimited");
  const deck = createDeckSnapshot(
    {
      ...standardSnapshot("standard_corp_original_speed_v10"),
      deckId: own.deckSnapshotId,
      name: "Agenda search horizon",
      createdAt: "2026-12-26",
      updatedAt: "2026-12-26",
      cards: own.cards,
    },
    { profile, cardsById: RUNTIME_CARDS, requireAiSupported: true },
    {
      rulesBaselineId: profile.rulesBaselineIds[0]!,
      snapshotId: own.deckSnapshotId,
    },
  );
  const state = game.state;
  const input = buildAiDecisionInput(state, "corp", {
    difficulty: "hard",
    ownDeckSnapshot: deck,
    actionNumber: state.stateVersion,
    decisionId: state.matchId + ":" + state.stateVersion + ":corp",
  });
  expect(input.playerView.own.clicks).toBe(2);
  expect(input.legalActions.some((a) => a.type === "draw_card")).toBe(true);
  return { game, state, input, deck };
}
type Position = ReturnType<typeof position>;
type Player = "Oldboy" | "H";
const originalNeed = score.scoreAgendaSearchNeed;

function choose(
  { state, input, deck }: Position,
  player: Player,
  lift: boolean,
) {
  releaseAiMatchRuntime(state.matchId);
  const expected = input.playerView.own.gripOrHq.filter(
    (c) => c.type === "agenda",
  ).length;
  // Only the search-purpose check at this version sees a different veto.
  // Never edit the input, the number of copies or any projected position.
  const gate = vi
    .spyOn(score, "scoreAgendaSearchNeed")
    .mockImplementation((source, central, allocation, inHq) => {
      if (source.playerView.stateVersion !== input.playerView.stateVersion)
        return originalNeed(source, central, allocation, inHq);
      expect(source.matchId).toBe(input.matchId);
      // In the control the diagnostic also calls Score with just the veto lifted.
      if (lift || inHq || expected === 0) expect(inHq).toBe(expected > 0);
      return originalNeed(source, central, allocation, lift ? false : inHq);
    });
  const offers = vi.spyOn(hand, "agendaSearchSignals");
  try {
    const options = simulationEngineRuntimeOptions(state, "corp");
    const mode =
      player === "H"
        ? maestroDecisionOptions(
            input,
            createMaestroQuote(state, input, deck),
            (corpAgendaProbe) =>
              chooseAiAction(input, {
                ...options,
                persistTacticalPlanMemory: false,
                corpAgendaProbe,
              }),
          )
        : undefined;
    if (player === "H") expect(mode?.corpStrategyRequest).toBeDefined();
    const strategy: ObservedCorpProbe = mode?.corpAgendaProbe?.strategy ?? {};
    strategy.ownerDecisions = [];
    strategy.withoutHqVeto = [];
    strategy.exclusions = [];
    const decision = chooseAiAction(input, {
      ...options,
      ...mode,
      corpAgendaProbe: { strategy },
    });
    expect(
      gate.mock.calls.some(
        ([source]) =>
          source.playerView.stateVersion === input.playerView.stateVersion,
      ),
    ).toBe(true);
    expect(
      gate.mock.calls.find(
        ([source]) =>
          source.playerView.stateVersion === input.playerView.stateVersion,
      )?.[3],
    ).toBe(expected > 0);
    const counts = offers.mock.calls.flatMap(([source, , , count], index) => {
      if (source.playerView.stateVersion !== input.playerView.stateVersion)
        return [];
      expect(count).toBe(expected);
      const result = offers.mock.results[index]!;
      if (result.type !== "return") throw Error("missing hand offer");
      return result.value?.signals.map((s) => s.agendaCount) ?? [];
    });
    const search = strategy.ownerDecisions.filter(
      (row) => row.assessment?.purpose === "agenda_search",
    );
    expect(counts).toEqual(
      search
        .filter((row) => row.retained && row.assessment?.stage === "route")
        .map(() => expected),
    );
    const action = input.legalActions.find(
      (a) => a.actionId === decision.actionId,
    )!;
    const plan = decision.decisionDebug!.planFirstDecision!;
    expect(decision.fallbackUsed || decision.timeoutUsed).toBe(false);
    expect(decision.engineCommand).toBeUndefined();
    expect(decision.selectedChoices).toBeUndefined();
    expect(plan.route).toMatchObject({
      actionId: action.actionId,
      stateVersion: state.stateVersion,
      planInstanceId: plan.leafExecutorInstanceId,
      stepId: plan.selectedStep!.stepId,
    });
    if (plan.selectedPlan!.moduleId === "corp.hand_and_agenda_management") {
      expect(search[0]?.subject).toBeTruthy();
      expect(plan.selectedPlan!.dedupeKey).toBe(search[0]!.subject);
      expect(plan.selectedPlan!.instanceId).toBe(plan.leafExecutorInstanceId);
      expect(plan.route).toMatchObject({
        capabilityId: "search_agenda",
        actionId: search[0]!.action,
      });
    }
    // The AI's offer carries additional planning quotes. Execute the
    // matching native action and bind its source, type, ID and version.
    const native = actions(state, "corp", action.type, action.source).filter(
      (a) => a.actionId === action.actionId,
    );
    expect(native).toHaveLength(1);
    expect(native[0]!.expiresAtStateVersion).toBe(action.expiresAtStateVersion);
    const after = play(state, native[0]!);
    verifyReplay(state, after);
    return {
      action: native[0]!,
      owner: plan.selectedPlan!.moduleId,
      search,
      counts,
      withoutHqVeto: strategy.withoutHqVeto,
      exclusions: strategy.exclusions,
      after,
    };
  } finally {
    gate.mockRestore();
    offers.mockRestore();
    releaseAiMatchRuntime(state.matchId);
  }
}

function compare(scene: Position, player: Player) {
  const before = hashState(scene.state);
  const input = JSON.stringify(scene.input);
  const control = choose(scene, player, false);
  expect(hashState(scene.state)).toBe(before);
  expect(JSON.stringify(scene.input)).toBe(input);
  const trial = choose(scene, player, true);
  expect(hashState(scene.state)).toBe(before);
  expect(JSON.stringify(scene.input)).toBe(input);
  // Compare the detached diagnostic to a full, independently chosen action.
  expect(control.withoutHqVeto).toEqual(
    control.search.some((row) =>
      ["hq_agenda", "hq_and_remote"].includes(row.reason),
    )
      ? trial.search
      : [],
  );
  expect(trial.withoutHqVeto).toEqual([]);
  expect(trial.exclusions).toEqual(control.exclusions);
  expect(
    trial.exclusions.some((row) => row.reason === "funded_search_first"),
  ).toBe(false);
  return { control, trial };
}

function expectHorizon({ input }: Position, demand: number) {
  const installs = input.legalActions.filter(
    (a) => a.payload?.placement === "root",
  );
  expect(installs.map((a) => a.payload?.serverId).sort()).toEqual([
    "new_remote",
    "r1",
  ]);
  for (const action of installs)
    expect(readCorpAgendaInstallTiming(input, action)).toEqual({
      advancementRequirement: demand,
      maximumCurrentTurnAdvances: 1,
      nextCorpTurnFlexibleClicks: 3,
    });
}
function expectOffer(trial: ReturnType<typeof choose>, count: number) {
  expect(trial.counts).toEqual([count]);
  expect(trial.search).toMatchObject([
    {
      reason: "funded_fort",
      retained: true,
      assessment: {
        stage: "route",
        boundary: "unknown_draw",
        financedSearch: false,
      },
    },
    { reason: "admitted", retained: true, assessment: { stage: "admission" } },
  ]);
  expect(trial.search[0]!.subject).toBe(trial.search[1]!.subject);
  expect(trial.search[0]!.action).toBe(trial.search[1]!.action);
}
function expectReserve({ input }: Position) {
  const central = corpFundedCentralProtectionReserve(input);
  const remote = input.playerView.servers.find((s) => s.id === "r1")!;
  expect(central).toBe(4);
  expect(vacantFortStopCost(input, remote, central)).toBe(2);
}

for (const player of ["Oldboy", "H"] as const) {
  it(
    player +
      " can offer and choose a search for a faster agenda without knowing the draw",
    () => {
      const scene = position({ hq: slow });
      expectReserve(scene);
      expectHorizon(scene, 6);
      const { control, trial } = compare(scene, player);
      expect(control.search).toMatchObject([
        { reason: "hq_agenda", retained: false },
      ]);
      expect(control.action.type).toBe("gain_credit");
      expectOffer(trial, 1);
      expect(trial.owner).toBe("corp.hand_and_agenda_management");
      expect(trial.action.type).toBe("draw_card");
      expect(trial.action.actionId).toBe(trial.search[0]!.action);
      const miss = position({ hq: slow, miss: true });
      const second = compare(miss, player);
      expect(miss.input.playerView).toEqual(scene.input.playerView);
      expect(second.control.action).toEqual(control.action);
      expect(second.trial.search).toEqual(trial.search);
      expect(second.trial.action).toEqual(trial.action);
      expect(second.trial.owner).toEqual(trial.owner);
      expect(
        second.trial.after.corp.hq.some(
          (id) =>
            second.trial.after.cardInstances[id]!.definitionId === drawTarget,
        ),
      ).toBe(false);

      // Only the draw was selected. Show a legal continuation after the hit
      // with an idle Runner, without claiming the planner would choose it.
      const { game, state } = scene;
      game.apply(trial.action);
      expect(hashState(game.state)).toBe(hashState(trial.after));
      const drawn = game
        .input()
        .playerView.own.gripOrHq.find((c) => c.definitionId === drawTarget)!;
      game.perform(
        "install_card",
        (a) => a.source === drawn.instanceId && a.payload?.serverId === "r1",
      );
      game.nextCorpTurn();
      for (let i = 0; i < 3; i++)
        game.perform("advance_card", (a) => a.source === drawn.instanceId);
      game.perform("score_agenda", (a) => a.source === drawn.instanceId);
      expect(game.state.corp.scoreArea).toContain(drawn.instanceId);
      verifyReplay(state, game.state);
    },
  );

  it(player + " keeps the funded search without a current agenda", () => {
    const { control, trial } = compare(position({}), player);
    expectOffer(control, 0);
    expect(trial.search).toEqual(control.search);
    expect(trial.action).toEqual(control.action);
    expect(trial.owner).toBe("corp.hand_and_agenda_management");
  });

  it.each([
    {
      setup: { hq: slow, alreadyDrew: true, miss: true },
      before: "hq_agenda",
      after: "draw_already_attempted",
    },
    {
      setup: { installed: true },
      before: "remote_agenda",
      after: "remote_agenda",
    },
    {
      setup: { hq: slow, installed: true },
      before: "hq_and_remote",
      after: "remote_agenda",
    },
    {
      setup: { hq: slow, credits: 6 },
      before: "hq_agenda",
      after: "no_credit_after_reserves",
    },
  ] as const)(
    player + " preserves the independent $after obstacle ($before)",
    ({ setup, before, after }) => {
      const scene = position(setup);
      if ("credits" in setup) expectReserve(scene);
      const { control, trial } = compare(scene, player);
      expect(control.search).toMatchObject([
        { reason: before, retained: false },
      ]);
      expect(trial.search).toMatchObject([{ reason: after, retained: false }]);
      expect(trial.counts).toEqual([]);
      expect(trial.owner).toBe(control.owner);
      expect(trial.action).toEqual(control.action);
    },
  );

  it(
    player + " keeps a timely installation even when a search can be admitted",
    () => {
      const fit = position({ hq: timely });
      expectHorizon(fit, 4);
      const scoreCase = compare(fit, player);
      expect(scoreCase.control.search).toMatchObject([{ reason: "hq_agenda" }]);
      expectOffer(scoreCase.trial, 1);
      for (const result of [scoreCase.control, scoreCase.trial]) {
        expect(result.action.type).toBe("install_card");
        expect(result.owner).toBe("corp.score_agenda");
      }
      const { game, state } = fit;
      expect(scoreCase.trial.action).toEqual(scoreCase.control.action);
      const source = scoreCase.control.action.source;
      game.apply(scoreCase.control.action);
      game.perform("advance_card", (a) => a.source === source);
      game.nextCorpTurn();
      for (let i = 0; i < 3; i++)
        game.perform("advance_card", (a) => a.source === source);
      game.perform("score_agenda", (a) => a.source === source);
      expect(game.state.corp.scoreArea).toContain(source);
      verifyReplay(state, game.state);
    },
  );

  it(
    player +
      " can keep a defense draw despite an admitted search for exactly that command",
    () => {
      const narrow = position({ hq: slow, credits: 7 });
      expectReserve(narrow);
      const { control, trial } = compare(narrow, player);
      expectOffer(trial, 1);
      expect(control.action.actionId).toBe(trial.search[0]!.action);
      expect(trial.action).toEqual(control.action);
      expect(trial.action.type).toBe("draw_card");
      expect(trial.owner).toBe("corp.defend_servers");
      expect(control.owner).toBe(trial.owner);
    },
  );
}
