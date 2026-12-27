import { corpImmediateOperationThresholdPreparations } from "./economy-signals";
import { domain } from "../../plans/corp-core-module-support";
import { afterEach, expect, it } from "vitest";
import { buildEngineDeck } from "@netgrid/decks";
import {
  createGameAfterSetup,
  getLegalActions,
  hashState,
  playerRuleQueries,
  replayEvents,
  validateGameState,
} from "@netgrid/engine";
import type { GameState } from "@netgrid/shared";
import {
  apply,
  findCard,
  putCorpIceOnServer,
  putCorpRootInRemote,
  scoreRunnerAgendaForTest,
} from "../../../../engine/src/test-fixtures/mechanic-smoke-fixtures";
import {
  candidates,
  exactHq,
} from "../../../../../tests/maintenance-window/repair-reactive-group/ai-fixture";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import type { CorpStrategyProbe } from "../../plans/corp-strategy-probe";
import { buildAiDecisionInput } from "../../runtime/ai-decision-input";
import { createMaestroQuote } from "../../runtime/maestro-forecast";
import { maestroDecisionOptions } from "../../runtime/maestro";
import { releaseAiMatchRuntime } from "../../runtime/match-runtime-memory";
import { corpContext } from "../../runtime/plan-first/corp";
import {
  standardSnapshot,
  standardSnapshotWithReplacement,
} from "../../simulation/rd-express.test-support";
import { assessCorpIceLiquidation } from "../defense/corp-ice-liquidation";

const matchId = "corp-economy-alternatives";
const base = "standard_corp_cheap_bag_tricks";
const regular = standardSnapshot(base);
const helix = standardSnapshotWithReplacement(base, 521, 671);
const sale = standardSnapshotWithReplacement(base, 521, 134);
const runner = standardSnapshot("standard_runner_rd_express");
afterEach(() => releaseAiMatchRuntime(matchId));

// Only setup is controlled. Both planners see the full current offers.
function position(
  deck: typeof regular,
  hq: number[],
  credits: number,
  clicks: number,
  debt = 0,
) {
  expect(deck.validation.errors).toEqual([]);
  const state = apply(
    createGameAfterSetup({
      matchId,
      seed: "review-corp-economy",
      rulesFormatId: "unlimited",
      corpDeck: buildEngineDeck(deck),
      runnerDeck: buildEngineDeck(runner),
    }),
    "corp",
    (a) => a.type === "mandatory_draw",
  );
  state.corp.credits = credits;
  state.corp.clicks = clicks;
  exactHq(
    state,
    hq.map((id) => findCard(state, id)),
  );
  if (debt)
    state.actionEconomy = {
      ...state.actionEconomy,
      corpCreditForfeitDebt: { remaining: debt },
    };
  return state;
}
function activate(s: GameState, id: string) {
  Object.assign(s.cardInstances[id]!, { faceup: true, rezzed: true });
  return id;
}
function inputFor(s: GameState, deck: typeof regular, index = 1) {
  expect(validateGameState(s).ok).toBe(true);
  return buildAiDecisionInput(s, "corp", {
    difficulty: "hard",
    ownDeckSnapshot: deck,
    actionNumber: index,
    decisionId: "review:" + index,
  });
}
function execute(s: GameState, id: string) {
  const after = apply(s, "corp", (a) => a.actionId === id);
  expect(validateGameState(after).ok).toBe(true);
  const replay = replayEvents(s, after.eventLog.slice(s.eventLog.length));
  expect(replay.ok && replay.actualFinalStateHash).toBe(hashState(after));
  return after;
}
function decide(
  s: GameState,
  deck: typeof regular,
  maestro: boolean,
  index = 1,
) {
  const input = inputFor(s, deck, index);
  const rules = playerRuleQueries(s, "corp");
  const options = maestro
    ? maestroDecisionOptions(
        input,
        createMaestroQuote(s, input, deck),
        (corpAgendaProbe) =>
          chooseAiAction(input, {
            ...rules,
            persistTacticalPlanMemory: false,
            corpAgendaProbe,
          }),
      )
    : { corpAgendaProbe: { strategy: {} } };
  const decision = chooseAiAction(input, { ...rules, ...options });
  expect(decision).toMatchObject({ fallbackUsed: false, timeoutUsed: false });
  const action = input.legalActions.find(
    (a) => a.actionId === decision.actionId,
  )!;
  expect(action.expiresAtStateVersion).toBe(s.stateVersion);
  const probe: CorpStrategyProbe = options.corpAgendaProbe!.strategy!;
  const heads = probe.search!.heads;
  const plan = decision.decisionDebug!.planFirstDecision!;
  expect(heads).toContainEqual(
    expect.objectContaining({
      actionId: action.actionId,
      plan: plan.leafExecutorInstanceId,
      step: plan.selectedStep.stepId,
      searched: true,
    }),
  );
  return { action, heads, probe, after: execute(s, action.actionId) };
}

for (const maestro of [false, true]) {
  const bot = maestro ? "Maestro" : "Oldboy";
  it.each([
    [4, 0, 11],
    [4, 1, 10],
    [3, 0, 10],
  ])(
    bot +
      " funds the exact operation from %i credits with debt %i and ends at %i",
    (cash, debt, expected) => {
      const s = position(helix, [493], cash, 2, debt);
      const source = activate(s, putCorpRootInRemote(s, 671));
      const basic = getLegalActions(s, "corp").find(
        (a) => a.type === "gain_credit",
      )!;
      const first = decide(s, helix, maestro);
      const prepared = first.heads.filter(
        (h) => h.fundingOrder?.kind === "prepare_operation",
      );
      expect(prepared).toContainEqual(
        expect.objectContaining({
          actionId: first.action.actionId,
          module: "corp.economy",
          searched: true,
          fundingOrder: expect.objectContaining({
            operation: s.corp.hq[0],
            target: 5,
            balance: cash + 3 - debt,
          }),
        }),
      );
      expect(
        prepared.some((h) => h.actionId === basic.actionId && h.searched),
      ).toBe(cash - debt === 4);
      expect(first.action.source).toBe(source);
      expect(first.after.cardInstances[source]).toMatchObject(
        s.cardInstances[source]!,
      );
      expect(getLegalActions(first.after, "corp")).toContainEqual(
        expect.objectContaining({
          source,
          type: "activated_card_ability",
          payload: expect.objectContaining({ gainCreditsAmount: 3 }),
        }),
      );
      expect(first.after.corp.credits).toBe(cash + 3 - debt);
      const second = decide(first.after, helix, maestro, 2);
      expect(second.action).toMatchObject({
        type: "play_operation",
        source: s.corp.hq[0],
      });
      expect(second.after.corp).toMatchObject({
        credits: expected,
        clicks: 0,
        hq: [],
      });
      if (cash === 4 && !debt) {
        if (maestro) {
          const choice = first.probe.search!.strategicChoice!;
          expect(
            choice.competition?.rows
              ?.map((row) => choice.options[row.index]!)
              .filter((o) => o.funding?.kind === "prepare_operation")
              .map((o) => [
                o.funding!.balance,
                o.outlook?.steps.at(-1)?.cashAfter,
              ])
              .sort(),
          ).toEqual([
            [5, 9],
            [7, 11],
          ]);
        }
        const paid = execute(s, basic.actionId);
        const op = getLegalActions(paid, "corp").find(
          (a) => a.type === "play_operation",
        )!;
        const other = execute(paid, op.actionId);
        expect(other.corp).toEqual({ ...second.after.corp, credits: 9 });
        expect(other.cardInstances[source]).toEqual(
          second.after.cardInstances[source],
        );
      }
    },
  );

  it(
    bot +
      " keeps both beneficiaries of the same credit after real defense progress",
    () => {
      const s = position(regular, [558], 0, 3);
      scoreRunnerAgendaForTest(s, 432);
      putCorpIceOnServer(s, "rd", 491);
      const first = decide(s, regular, maestro);
      expect(first.action.type).toBe("gain_credit");
      const second = decide(first.after, regular, maestro, 2);
      for (const decision of [first, second]) {
        const offered = decision.heads.filter(
          (h) => h.actionId === decision.action.actionId,
        );
        expect(offered).toEqual(
          expect.arrayContaining([
            expect.objectContaining({
              root: "corp.defend_servers",
              priority: "P2",
              searched: true,
            }),
            expect.objectContaining({
              root: "corp.ambush_and_bluff",
              priority: "P5",
            }),
          ]),
        );
      }
    },
  );

  it(
    bot +
      " considers both protected sales for the same reserve and executes just one",
    () => {
      const s = position(sale, [], 0, 1);
      scoreRunnerAgendaForTest(s, 432);
      s.agendaPointsToWin = 5;
      const target = putCorpIceOnServer(s, "rd", 464);
      activate(s, putCorpRootInRemote(s, 134));
      for (const id of [473, 491]) activate(s, putCorpIceOnServer(s, "r1", id));
      const input = inputFor(s, sale);
      const sales = input.legalActions.filter(
        (a) => a.payload?.gainedCredits === 4,
      );
      expect(sales).toHaveLength(2);
      for (const a of sales)
        expect(assessCorpIceLiquidation(input, a).status).toBe("preserved");
      const ids = sales.map((a) => a.actionId).sort();
      const reverse = corpContext(
        input,
        candidates(input).reverse(),
        undefined,
        undefined,
        {},
      );
      expect(
        domain(reverse)
          .economyNeeds.find(
            (n) =>
              n.kind === "parent_funding" &&
              n.incrementalDefenseReserve?.iceInstanceId === target,
          )
          ?.actionIds.slice()
          .sort(),
      ).toEqual(ids);
      const decision = decide(s, sale, maestro);
      const offered = decision.heads.filter(
        (h) =>
          h.root === "corp.defend_servers" &&
          h.module === "corp.economy" &&
          h.searched,
      );
      expect(offered.map((h) => h.actionId).sort()).toEqual(ids);
      expect(new Set(offered.map((h) => h.need)).size).toBe(1);
      expect(new Set(offered.map((h) => h.candidate)).size).toBe(2);
      expect(ids).toContain(decision.action.actionId);
      expect(decision.after.corp.archives).toContain(
        decision.action.payload?.targetCardId,
      );
      expect(decision.after.corp).toMatchObject({ credits: 4, clicks: 0 });
    },
  );
}

it.each([432, 558])(
  "presents both physical ICE sales and the remaining protection to Maestro for card %i",
  (card) => {
    const s = position(sale, [card], 0, 1);
    activate(s, putCorpRootInRemote(s, 134));
    for (const id of [473, 491]) activate(s, putCorpIceOnServer(s, "r1", id));
    const sales = inputFor(s, sale).legalActions.filter(
      (a) => a.corpIceSaleQuote?.stage === "sell",
    );
    expect(sales).toHaveLength(2);
    const choice = decide(s, sale, true).probe.search!.strategicChoice!;
    const ids = sales.map((a) => a.actionId).sort();
    const bindings = choice.bindings.filter((b) => ids.includes(b.action));
    expect(bindings.map((b) => b.action).sort()).toEqual(ids);
    expect(new Set(bindings.map((b) => b.invocation)).size).toBe(2);
    // Agenda funding is priced. An ambush still reaches the comparison
    // even when the linear evaluator does not cover that role.
    if (card === 432) {
      const priced = choice.competition?.rows?.map(
        (row) => choice.bindings[row.index]!.action,
      );
      expect(priced).toEqual(expect.arrayContaining(ids));
    }
    expect(
      choice.options
        .flatMap((o) => (o.iceSale ? [o.iceSale.position] : []))
        .sort(),
    ).toEqual([0, 1]);
    for (const a of sales) {
      const sale =
        choice.options[
          choice.bindings.findIndex((b) => b.action === a.actionId)
        ]!.iceSale!;
      expect(sale.proceeds).toBe(4);
      expect(sale.remaining).toHaveLength(1);
      expect(JSON.stringify(sale)).not.toContain(a.payload!.targetCardId);
    }
  },
);

it("keeps a basic credit beside a finite payout and refuses the stale payout", () => {
  const s = position(regular, [493], 3, 2);
  const source = activate(s, putCorpRootInRemote(s, 521));
  s.cardInstances[source]!.counters = { bit: 16 };
  const input = inputFor(s, regular);
  const actions = candidates(input);
  const basic = input.legalActions.find((a) => a.type === "gain_credit")!;
  const payout = input.legalActions.find(
    (a) => a.source === source && a.type === "activated_card_ability",
  )!;
  const d = decide(s, regular, true);
  expect(d.heads).toContainEqual(
    expect.objectContaining({
      actionId: basic.actionId,
      root: "corp.economy",
      searched: true,
    }),
  );
  expect(
    d.probe.search!.strategicChoice!.bindings.map((b) => b.action),
  ).toEqual(expect.arrayContaining([basic.actionId, payout.actionId]));
  expect(
    d.heads
      .filter((h) => h.fundingOrder?.kind === "prepare_operation")
      .map((h) => h.actionId),
  ).toEqual([payout.actionId]);
  const stale = {
    ...input,
    legalActions: input.legalActions.map((a) =>
      a === payout ? { ...a, expiresAtStateVersion: s.stateVersion - 1 } : a,
    ),
  };
  expect(corpImmediateOperationThresholdPreparations(stale, actions)).toEqual(
    [],
  );
});

it("does not present a fully intercepted basic credit as operation preparation", () => {
  const s = position(regular, [493], 4, 2, 1);
  const input = inputFor(s, regular);
  const context = corpContext(
    input,
    candidates(input),
    undefined,
    undefined,
    {},
  );
  expect(input.legalActions.some((a) => a.type === "gain_credit")).toBe(true);
  expect(
    domain(context).economyNeeds.some(
      (n) => n.kind === "prepare_immediate_operation",
    ),
  ).toBe(false);
});

it.each([0, 1])(
  "keeps the actual partial reserve after Night Shift with debt %i",
  (debt) => {
    const s = position(regular, [507], 0, 1, debt);
    scoreRunnerAgendaForTest(s, 432);
    s.agendaPointsToWin = 5;
    putCorpIceOnServer(s, "rd", 491);
    const d = decide(s, regular, false);
    expect(d.probe.resources!.finalFunding).toContainEqual(
      expect.objectContaining({
        owner: "corp.defend_servers",
        head: d.action.actionId,
        status: "partial_guaranteed",
        progress: { targetCredits: 3, projectedCredits: 2 - debt },
      }),
    );
    expect(d.heads).toContainEqual(
      expect.objectContaining({
        root: "corp.defend_servers",
        priority: "P2",
        actionId: d.action.actionId,
      }),
    );
    expect(d.after.corp).toMatchObject({ credits: 2 - debt, clicks: 0 });
  },
);
