import { afterEach, describe, expect, it } from "vitest";
import {
  buildEngineDeck,
  classicFormatProfile,
  createDeckSnapshot,
} from "@netgrid/decks";
import {
  applyAction,
  createGameAfterSetup,
  getLegalActions,
  getPlayerView,
  quoteCorpActionRisk,
  validateGameState,
} from "@netgrid/engine";
import { RUNTIME_CARDS } from "../ai-hints";
import { chooseAiAction } from "../ai-runtime-public-entrypoints";
import { buildBoundedCorpPunishRouteRequests } from "../corp/punish/punish-route-quote-input";
import type { PunishState } from "../corp/punish/punish-types";
import { RealEngineFixtureBuilder } from "../evaluation/real-engine-fixture-builder";
import type { ObservedCorpProbe } from "../plans/corp-decision-observation";
import { residentPlanPortfolioSnapshot } from "../plans/resident-plan-portfolio-memory";
import { buildAiDecisionInput } from "../runtime/ai-decision-input";
import { createMaestroQuote } from "../runtime/maestro-forecast";
import { releaseAiMatchRuntime } from "../runtime/match-runtime-memory";
import { decideCorp } from "./corp-bot-decision.test-support";
import { play, read, verifyReplay } from "./corp-fort.test-support";
import { simulationEngineRuntimeOptions } from "./engine-selection";
import { standardSnapshot } from "./rd-express.test-support";

const matchId = "punish-live-offers";
const execute = "corp.execute_punish_sequence";
const grid = 511,
  accounts = 497,
  receivable = 493,
  budget = 727;
const expensive = 351,
  cheap = 602,
  cybernetics = 339;
afterEach(() => releaseAiMatchRuntime(matchId));

function scene(
  hand: number[],
  cash: number,
  clicks: number,
  { runner = 5, hardware = [] as number[], score = false, tags = 1 } = {},
) {
  const profile = classicFormatProfile("unlimited");
  const counts = new Map<number, number>();
  const ids = [...hand, 491, 461, ...Array<number>(6).fill(402)];
  for (const id of ids) counts.set(id, (counts.get(id) ?? 0) + 1);
  counts.set(404, 45 - ids.length);
  const deck = createDeckSnapshot(
    {
      ...standardSnapshot("standard_corp_original_speed_v10"),
      deckId: matchId,
      createdAt: "2026-12-27",
      updatedAt: "2026-12-27",
      cards: [...counts].map(([cardId, quantity]) => ({ cardId, quantity })),
    },
    { profile, cardsById: RUNTIME_CARDS, requireAiSupported: true },
    { rulesBaselineId: profile.rulesBaselineIds[0]! },
  );
  const start = createGameAfterSetup({
    matchId,
    seed: "public-punish-offers",
    rulesFormatId: "unlimited",
    corpDeck: buildEngineDeck(deck),
    runnerDeck: {
      ...buildEngineDeck(standardSnapshot("standard_runner_rd_express")),
      cards: [
        ...[expensive, cheap, cybernetics, 170].map((id) => ({
          id,
          quantity: 1,
        })),
        { id: 251, quantity: 41 },
      ],
    },
  });
  const state = play(start, read(start, "corp", "mandatory_draw"));
  const board = RealEngineFixtureBuilder.forState(state)
    .withCorpHqSize(0)
    .withRunnerGripSize(0)
    .withCorpCredits(cash)
    .withRunnerCredits(runner)
    .withRunnerTags(tags)
    .withRezzedCorpIceOnServer("rd", 461);
  function take(from: string[], definition: number) {
    const index = from.findIndex(
      (k) => state.cardInstances[k]!.definitionId === definition,
    );
    expect(index).toBeGreaterThanOrEqual(0);
    return from.splice(index, 1)[0]!;
  }
  for (const id of hand) {
    const card = take(state.corp.rd, id);
    state.corp.hq.push(card);
    state.cardInstances[card]!.zone = { side: "corp", zone: "hq" };
  }
  for (const id of hardware) {
    const card = take(state.runner.stack, id);
    state.runner.rig.hardware.push(card);
    Object.assign(state.cardInstances[card]!, {
      zone: { side: "runner", zone: "rig" },
      faceup: true,
      rezzed: true,
    });
  }
  for (let i = 0; i < 5; i++) {
    const card = take(state.runner.stack, 251);
    state.runner.grip.push(card);
    state.cardInstances[card]!.zone = { side: "runner", zone: "grip" };
  }
  if (score)
    board.withCorpRemoteRoot("r1", 402, 3).withRezzedCorpIceOnServer("r1", 491);
  state.corp.clicks = clicks;
  expect(validateGameState(state).ok).toBe(true);
  return { game: { state }, deck };
}

function binding(
  input: ReturnType<typeof buildAiDecisionInput>,
  action: string,
) {
  const port = residentPlanPortfolioSnapshot(input)!;
  const leaf = port.instances.find(
    (p) => p.instanceId === port.executorInstanceId,
  )!;
  const root = port.instances.find(
    (p) => p.instanceId === leaf.parentInstanceId,
  )!;
  expect(leaf.moduleId).toBe(execute);
  expect(root.moduleId).toBe("corp.punish_campaign");
  expect(root.openNeedIds).toContain(leaf.parentNeedId);
  for (const plan of [leaf, root]) {
    const { signal } = plan.moduleState as PunishState;
    expect(signal.executionAlternatives).toBeUndefined();
    expect(signal.actionIds).toEqual([action]);
    expect(signal.routeContract).toMatchObject({
      currentHeadActionId: action,
      quoteStateVersion: input.playerView.stateVersion,
      executionNeedId: leaf.parentNeedId,
    });
  }
  return (leaf.moduleState as PunishState).signal.routeContract!;
}

describe.each(["Oldboy", "H"] as const)(
  "%s – executable punish orders",
  (player) => {
    it.each([
      { copies: 2, cash: 3, clicks: 3, money: 1 },
      { copies: 2, cash: 2, clicks: 4, money: 2 },
      { copies: 3, cash: 2, clicks: 3, money: 1 },
    ])(
      "preserves both hits with $copies copies and $cash credits",
      ({ copies, cash, clicks, money }) => {
        const s = scene(Array<number>(copies).fill(budget), cash, clicks);
        const before = s.game.state;
        const spent = new Set<string>();
        for (let i = 0; i < money + 2; i++) {
          const { action, plan, input } = decideCorp(s, player);
          expect(plan.priority?.effectiveClass).toBe("P1");
          if (i < money && copies === 2) {
            expect(action.type).toBe("gain_credit");
          } else {
            expect(action.payload?.cardImplementationEffectKind).toBe(
              i < money ? "gain_credits" : "damage",
            );
            expect(spent.has(action.source)).toBe(false);
            spent.add(action.source);
            if (i >= money) binding(input, action.actionId);
          }
          s.game.state = play(s.game.state, action);
        }
        expect(s.game.state.winner).toBe("corp");
        verifyReplay(before, s.game.state);
      },
    );

    it("does not claim a forced win by paying with the second hit", () => {
      const s = scene([budget, budget], 2, 3);
      const d = decideCorp(s, player);
      expect(d.plan.priority?.effectiveClass).not.toBe("P1");
      expect(play(s.game.state, d.action).winner).toBeNull();
    });

    it.each([5, 15])(
      "compares income, credit denial and both useful X values with %i opposing credits",
      (runner) => {
        const s = scene([grid, accounts, receivable], 5, 1, {
          runner,
          hardware: [expensive, cheap, cybernetics],
        });
        const probe: ObservedCorpProbe = { ownerDecisions: [] };
        const d = decideCorp(s, player, probe);
        const { heads, strategicChoice: choice } = probe.search!;
        const useful = d.input.legalActions.filter(
          (a) =>
            a.type === "play_operation" &&
            a.payload?.hardwareTrashByCounterTrashCount !== 0,
        );
        expect(useful).toHaveLength(4);
        const punish = heads.filter((h) => h.module === execute);
        expect(punish).toHaveLength(3);
        expect(d.plan.dispositions).toContainEqual(
          expect.objectContaining({
            evidenceCode: "corp_punish_hardware_no_target_selected",
          }),
        );
        expect(new Set(punish.map((h) => h.need)).size).toBe(1);
        expect(new Set(punish.map((h) => h.plan)).size).toBe(1);
        for (const a of useful) {
          expect(heads).toContainEqual(
            expect.objectContaining({
              actionId: a.actionId,
              priority: "P4",
              searched: true,
            }),
          );
          if (player === "H") {
            const slot = choice!.bindings.findIndex(
              (b) => b.action === a.actionId,
            );
            expect(slot).toBeGreaterThanOrEqual(0);
            const option = choice!.options[slot]!;
            expect(option.outlook).toBeDefined();
            const x = a.payload?.hardwareTrashByCounterTrashCount;
            if (x)
              expect(option.punish?.route?.outcome).toMatchObject({
                hardwareLost: x,
                hardwareInstallCost: x === 1 ? 4 : 6,
              });
            if (s.game.state.cardInstances[a.source]!.definitionId === accounts)
              expect(option.punish?.route?.outcome?.creditsLost).toBe(runner);
          }
        }
        if (player === "H") {
          expect(choice!.block).toBeNull();
          const compared = choice!.competition!.rows!.map(
            (row) => choice!.bindings[row.index]!.action,
          );
          // Extra comparisons such as a residual credit must not replace a
          // priced operation. Bind both original offers independently of order.
          const income = useful.find(
            (a) =>
              s.game.state.cardInstances[a.source]!.definitionId === receivable,
          )!;
          const zero = d.input.legalActions.find(
            (a) =>
              a.type === "play_operation" &&
              s.game.state.cardInstances[a.source]!.definitionId === grid &&
              a.payload?.hardwareTrashByCounterTrashCount === 0,
          )!;
          const operationIds = d.input.legalActions
            .filter((a) => a.type === "play_operation")
            .map((a) => a.actionId);
          expect(
            compared.filter((id) => operationIds.includes(id)).sort(),
          ).toEqual([income.actionId, zero.actionId].sort());
          expect(choice!.bindings[choice!.selected]!.action).toBe(
            d.action.actionId,
          );
        }
        if (d.plan.selectedPlan?.moduleId === execute)
          binding(d.input, d.action.actionId);
        const after = play(s.game.state, d.action);
        expect(after.runner.credits).toBe(runner === 15 ? 0 : runner);
        expect(after.corp.credits).toBe(runner === 15 ? 4 : 9);
        verifyReplay(s.game.state, after);
      },
    );

    it.each([true, false])(
      "targets the greater visible loss even with reversed installation order = %s",
      (reverse) => {
        const hardware = reverse
          ? [cheap, expensive, cybernetics]
          : [expensive, cheap, cybernetics];
        const s = scene([grid], 1, 1, { hardware });
        const before = s.game.state;
        const d = decideCorp(s, player);
        expect(d.action.payload?.hardwareTrashByCounterTrashCount).toBe(1);
        s.game.state = play(before, d.action);
        const { action, choices, input } = decideCorp(s, player);
        expect(buildBoundedCorpPunishRouteRequests(input)).toEqual([]);
        const r = applyAction(s.game.state, {
          matchId,
          side: "corp",
          actionId: action.actionId,
          clientKnownStateVersion: s.game.state.stateVersion,
          selectedChoices: choices!,
        });
        if (!r.ok) throw Error(r.error.code);
        expect(
          r.state.runner.rig.hardware.map(
            (id) => r.state.cardInstances[id]!.definitionId,
          ),
        ).toEqual([cheap, cybernetics]);
        verifyReplay(before, r.state);
      },
    );

    it.each([514, budget])(
      "keeps a private grip response invisible for %i until the damage action",
      (id) => {
        const a = scene([id, id], id === budget ? 4 : 6, 2, { score: true });
        const b = structuredClone(a);
        const state = b.game.state;
        const { grip, stack } = state.runner;
        const index = stack.findIndex(
          (k) => state.cardInstances[k]!.definitionId === 170,
        );
        const donor = stack[index]!,
          other = grip[0]!;
        stack[index] = other;
        grip[0] = donor;
        state.cardInstances[other]!.zone = { side: "runner", zone: "stack" };
        state.cardInstances[donor]!.zone = { side: "runner", zone: "grip" };
        expect(validateGameState(state).ok).toBe(true);
        expect(getPlayerView(state, "corp")).toEqual(
          getPlayerView(a.game.state, "corp"),
        );
        const left = decideCorp(a, player);
        releaseAiMatchRuntime(matchId);
        const right = decideCorp(b, player);
        expect(left.input).toEqual(right.input);
        expect(left.action).toEqual(right.action);
        expect(left.action.type).toBe("play_operation");
        if (id === budget)
          expect(left.action.payload?.cardImplementationEffectKind).toBe(
            "damage",
          );
        for (const action of getLegalActions(state, "corp").filter(
          (x) => x.type === "play_operation",
        )) {
          const risks = [state, a.game.state].map((v) =>
            quoteCorpActionRisk(v, action, {
              includeAgendaContinuations: true,
            }),
          );
          expect(risks[0]).toEqual(risks[1]);
          if (action.payload?.cardImplementationEffectKind !== "gain_credits")
            expect(risks[0]).toMatchObject({
              complete: false,
              reason: "information_boundary",
            });
          else expect(risks[0]?.complete).toBe(true);
        }
        expect(play(state, right.action).pendingChoice?.side).toBe("runner");
        expect(play(a.game.state, left.action).pendingChoice).toBeUndefined();
      },
    );
  },
);

it("persists only the quote selected by a free comparison, including the non-default X", () => {
  const s = scene([grid, accounts], 2, 1, {
    hardware: [cheap, expensive, cybernetics],
  });
  const state = s.game.state;
  const input = buildAiDecisionInput(state, "corp", {
    difficulty: "hard",
    ownDeckSnapshot: s.deck,
    actionNumber: 1,
    decisionId: "punish:alternate",
  });
  const context = createMaestroQuote(state, input, s.deck)({ kind: "context" });
  if (context.kind !== "context") throw Error("missing comparison");
  const probe: ObservedCorpProbe = { ownerDecisions: [] };
  const decision = chooseAiAction(input, {
    ...simulationEngineRuntimeOptions(state, "corp"),
    corpAgendaProbe: { strategy: probe },
    corpStrategyRequest: {
      ...context.value,
      evaluate: ({ alternatives }) =>
        alternatives.map((o) =>
          Number(o.punish?.route?.outcome?.hardwareLost === 1),
        ),
    },
  });
  const choice = probe.search!.strategicChoice!;
  expect(choice.block).toBeNull();
  expect(choice.selected).not.toBe(choice.reference);
  const action = getLegalActions(state, "corp").find(
    (a) => a.actionId === decision.actionId,
  )!;
  expect(action.payload?.hardwareTrashByCounterTrashCount).toBe(1);
  expect(binding(input, action.actionId).outcome?.hardwareLost).toBe(1);
  expect(play(state, action).pendingChoice?.minSelections).toBe(1);
});
