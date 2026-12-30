import { afterEach, expect, it } from "vitest";
import { hashState, validateGameState } from "@netgrid/engine";
import {
  decideCorp as decide,
  type CorpBot as Player,
} from "./corp-bot-decision.test-support";
import { releaseAiMatchRuntime } from "../runtime/match-runtime-memory";
import { resetResidentPlanPortfolioMemory } from "../plans/resident-plan-portfolio-memory";
import type { ObservedCorpProbe } from "../plans/corp-decision-observation";
import { verifyReplay } from "./corp-fort.test-support";
import { position, slow, drawTarget } from "./corp-agenda-search.test-support";

afterEach(resetResidentPlanPortfolioMemory);

type Scene = ReturnType<typeof position>;
function observe(scene: Scene, player: Player) {
  const { state, input } = scene;
  const hash = hashState(state);
  releaseAiMatchRuntime(state.matchId);
  // Oldboy normally stops at the turn planner. Capture its own searched
  // heads before separately requesting the comparison for diagnostics.
  const native: ObservedCorpProbe = { ownerDecisions: [] };
  const observed = decide(scene, player, native);
  const strategy: ObservedCorpProbe =
    player === "H" ? native : { ownerDecisions: [] };
  if (player === "Oldboy") {
    expect(native.search!.strategicChoice).toBeUndefined();
    releaseAiMatchRuntime(state.matchId);
    const reference = decide(scene, player, strategy, true);
    expect(reference.action).toEqual(observed.action);
    expect(reference.plan.route).toEqual(observed.plan.route);
  }
  releaseAiMatchRuntime(state.matchId);
  const actual = decide(scene, player);
  expect(actual.action).toEqual(observed.action);
  expect(actual.plan.route).toEqual(observed.plan.route);
  expect(hashState(state)).toBe(hash);
  const choice = strategy.search!.strategicChoice!;
  expect(choice.bindings[choice.selected]!.action).toBe(actual.action.actionId);
  const includes = (actionId: string) => {
    const index = choice.bindings.findIndex((b) => b.action === actionId);
    expect(index).toBeGreaterThanOrEqual(0);
    const binding = choice.bindings[index]!;
    expect(native.search!.heads).toContainEqual(
      expect.objectContaining({
        actionId,
        candidate: binding.candidate,
        searched: true,
      }),
    );
    return choice.options[index]!;
  };
  const basic = input.legalActions.find((a) => a.type === "draw_card")!;
  return { ...actual, includes, basic, choice, rows: strategy.ownerDecisions! };
}

// Only the Runner passes by instruction. Replan every Corp action after the
// hidden draw, after the Runner turn and at zero clicks before scoring.
function finish(scene: Scene, player: Player) {
  const { game, state } = scene;
  const target = game.state.corp.hq.find(
    (id) => game.state.cardInstances[id]!.definitionId === drawTarget,
  )!;
  expect(target).toBeDefined();
  const first = decide(scene, player);
  expect(first.action).toMatchObject({
    type: "install_card",
    source: target,
    payload: { serverId: "r1" },
  });
  expect(first.plan.selectedPlan?.moduleId).toBe("corp.score_agenda");
  game.apply(first.action);
  for (let step = 0; step < 12 && !game.state.winner; step++) {
    if (game.state.activeSide === "runner") {
      game.perform("end_turn", () => true, "runner");
    } else {
      const current = decide(scene, player);
      game.apply(current.action, current.choices);
    }
  }
  expect(game.state.winner).toBe("corp");
  expect(game.state.corp.scoreArea).toContain(target);
  expect(validateGameState(game.state).ok).toBe(true);
  verifyReplay(state, game.state);
}

for (const player of ["Oldboy", "H"] as const) {
  it.each([
    { hq: slow, remaining: undefined } as const,
    { hq: undefined, remaining: 3 },
    { hq: undefined, remaining: 2 },
  ])(
    player + " keeps the funded search against money ($hq, $remaining)",
    ({ hq, remaining }) => {
      const scene = position({
        matchpoint: true,
        ...(hq && { hq }),
        ...(remaining && { remaining }),
      });
      const result = observe(scene, player);
      const { hand } = result.includes(result.basic.actionId);
      expect(hand?.search).toMatchObject({
        cardsDrawn: 1,
        netHandDelta: 1,
        possibleMatchpointAfterMandatoryDraw: !!remaining,
      });
      const money = scene.input.legalActions.find(
        (a) => a.type === "gain_credit",
      )!;
      expect(result.includes(money.actionId).role).toBe("economy");
      expect(result.plan.selectedPlan).toMatchObject({
        moduleId: "corp.hand_and_agenda_management",
        phase: "search_agenda",
      });
      expect(result.action.actionId).toBe(result.basic.actionId);
      scene.game.apply(result.action);
      finish(scene, player);
      if (remaining)
        expect(scene.game.state.corp.rd).toHaveLength(remaining - 2);
    },
  );

  it(player + " keeps the last mandatory draw even at matchpoint", () => {
    const scene = position({ matchpoint: true, remaining: 1 });
    const { action, basic, choice, rows } = observe(scene, player);
    expect(
      rows.some(
        (r) => r.reason === "draw_horizon" && r.action === basic.actionId,
      ),
    ).toBe(true);
    const slots = choice.bindings.flatMap((b, i) =>
      b.action === basic.actionId ? [i] : [],
    );
    if (player === "Oldboy") {
      expect(slots).toEqual([]);
    } else {
      // H also records legal commands without a plan recommendation. The
      // unknown card must not turn a refused search into a priced option.
      expect(slots).toHaveLength(1);
      const slot = slots[0]!;
      expect(choice.bindings[slot]).toMatchObject({
        directAction: true,
        priority: "P6",
      });
      expect(choice.options[slot]).toMatchObject({
        provider: "action",
        investment: "draw_card",
        hand: null,
        outlook: { stop: "information_boundary" },
      });
      expect(
        choice.actionReviews?.filter((r) => r.action === basic.actionId),
      ).toMatchObject([
        {
          slots: [slot],
          reason: "information_boundary",
          boundary: "information_boundary",
        },
      ]);
      expect(choice.competition).toMatchObject({
        reason: "single_known",
        hidden: [slot],
        rows: null,
      });
      expect(choice.selected).not.toBe(slot);
    }
    expect(action.type).toBe("gain_credit");
  });

  it.each([
    { operation: 494, drawn: 3, income: 0 },
    { operation: 500, drawn: 2, income: 1 },
    { operation: 628, drawn: 2, income: 0 },
  ])(
    player +
      " binds the basic draw and the operation $operation before revealing cards",
    ({ operation, drawn, income }) => {
      const scene = position({
        matchpoint: true,
        operations: [operation],
        earlyFort: income > 0,
        targetOffset: drawn - 1,
      });
      const { action, basic, includes, plan } = observe(scene, player);
      expect(includes(basic.actionId).hand?.search?.cardsDrawn).toBe(1);
      expect(action.type).toBe("play_operation");
      expect(includes(action.actionId).hand?.search).toMatchObject({
        cardsDrawn: drawn,
        netHandDelta: drawn - 1,
        netDeckConsumption: drawn,
        creditsGained: income,
      });
      expect(plan.selectedPlan?.phase).toBe("search_agenda");
      scene.game.apply(action);
      expect(scene.game.state.corp.credits).toBe(12 + income);
      expect(scene.game.state.corp.hq).not.toContain(action.source);
      expect(scene.game.state.corp.rd.length).toBe(
        scene.state.corp.rd.length - drawn,
      );
      finish(scene, player);
    },
  );

  it(
    player +
      " distinguishes both one-click operations alongside the credit operation",
    () => {
      const scene = position({ operations: [494, 500, 502], earlyFort: true });
      const { choice, basic, includes } = observe(scene, player);
      const offers = [
        basic,
        ...scene.input.legalActions.filter((a) => a.type === "play_operation"),
      ];
      expect(offers).toHaveLength(4);
      for (const action of offers) {
        const option = includes(action.actionId);
        const draw = action === basic ? 1 : action.payload?.drawCardsAmount;
        if (!draw) {
          expect(option.role).toBe("economy");
          continue;
        }
        expect(option.hand?.search?.cardsDrawn).toBe(draw);
        if (player === "H") {
          const competition = choice.competition;
          expect(
            competition && "hidden" in competition && competition.hidden,
          ).toContain(choice.options.indexOf(option));
        }
      }
      if (player === "H")
        expect(choice.competition?.reason).not.toBe("outside_scope");
    },
  );
}
