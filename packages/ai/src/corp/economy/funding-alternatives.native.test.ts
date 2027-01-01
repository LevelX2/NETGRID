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
    const result = decide(s, sale, true);
    const choice = result.probe.search!.strategicChoice!;
    const ids = sales.map((a) => a.actionId).sort();
    const bindings = choice.bindings.filter((b) => ids.includes(b.action));
    expect(bindings.map((b) => b.action).sort()).toEqual(ids);
    expect(new Set(bindings.map((b) => b.invocation)).size).toBe(2);
    for (const [i, b] of choice.bindings.entries()) {
      if (!ids.includes(b.action)) continue;
      const offer = choice.options[i]!;
      expect(offer.economyEffect).toMatchObject({
        kind: "receipt",
        source: "ice_sale",
        gross: 4,
      });
      expect(offer.fundingService).toMatchObject({
        beneficiary: card === 432 ? "score" : "ambush",
        gap: expect.any(Number),
      });
    }
    expect(ids).toContain(result.action.actionId);
    expect(choice.bindings[choice.selected]!.action).toBe(
      result.action.actionId,
    );
    expect(result.after.corp.credits).toBe(4);
    expect(
      result.after.corp.servers.find((site) => site.id === "r1")!.ice,
    ).toHaveLength(1);
    expect(result.after.corp.hq).toEqual(s.corp.hq);
    // The ICE sale is measurable for both clients. No access is priced.
    const priced = choice.competition?.rows?.map(
      (row) => choice.bindings[row.index]!.action,
    );
    expect(priced).toEqual(expect.arrayContaining(ids));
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

const restricted = standardSnapshotWithReplacement(base, 521, 117);
for (const maestro of [false, true]) {
  const name = maestro ? "Maestro" : "Oldboy";
  it.each([1, 4])(
    name +
      " checks the operation against %i general credits beside three install/rez credits",
    (free) => {
      const s = grantTemporary(position(restricted, [493], free, 2));
      expect(inputFor(s, restricted).playerView.own).toMatchObject({
        credits: free + 3,
        installRezOnlyCredits: 3,
        clicks: 2,
      });
      const basic = getLegalActions(s, "corp").find(
        (a) => a.type === "gain_credit",
      )!;
      const d = decide(s, restricted, maestro);
      const heads = d.heads.filter(
        (h) => h.fundingOrder?.kind === "prepare_operation",
      );
      if (free === 1) {
        expect(
          getLegalActions(execute(s, basic.actionId), "corp").some(
            (a) => a.type === "play_operation",
          ),
        ).toBe(false);
        expect(heads).toEqual([]);
        return;
      }
      expect(heads).toContainEqual(
        expect.objectContaining({
          actionId: basic.actionId,
          searched: true,
          fundingOrder: expect.objectContaining({ target: 5, balance: 5 }),
        }),
      );
      expect(d.action.actionId).toBe(basic.actionId);
      const next = decide(d.after, restricted, maestro, 2);
      expect(next.action.type).toBe("play_operation");
      expect(next.after.corp.credits).toBe(12);
      expect(next.after.corpTemporaryInstallRezCredits?.remaining).toBe(3);
      if (maestro) {
        const choice = d.probe.search!.strategicChoice!;
        const route = choice.options[choice.selected]!;
        expect(route.creditUse).toMatchObject({
          beneficiary: "prepare_operation",
          missingBefore: 1,
          closes: true,
        });
        expect(route.outlook!.steps).toMatchObject([
          { cashAfter: 8, restrictedAfter: 3 },
          { cashAfter: 12, restrictedAfter: 3, financed: true },
        ]);
        expect(route.outlook!.income).toMatchObject({
          kind: "payment",
          amount: 1,
          at: 1,
          required: 5,
        });
        expect(route.outlook!.after.settlement).toMatchObject({
          general: 9,
          installRezOnly: 3,
          atRunnerWindow: 9,
          afterDefense: 9,
        });
      }
      const expired = execute(
        next.after,
        getLegalActions(next.after, "corp").find((a) => a.type === "end_turn")!
          .actionId,
      );
      expect(expired.corp.credits).toBe(9);
      expect(expired.corpTemporaryInstallRezCredits).toBeUndefined();
    },
  );
}

it.each([0, 1])(
  "distinguishes the possible joint rez from the paid invoice with debt %i",
  (debt) => {
    const s = position(helix, [493], 4, 2, debt);
    const source = activate(s, putCorpRootInRemote(s, 671));
    const ice = putCorpIceOnServer(s, "rd", 491);
    // Exercise the same controlled Runner response on both lines.
    const payDefense = (after: GameState, cash: number, free: number) => {
      const end = apply(after, "corp", (a) => a.type === "end_turn");
      expect(end.corp.credits).toBe(cash);
      const run = apply(
        end,
        "runner",
        (a) => a.type === "start_run" && a.payload?.serverId === "rd",
      );
      const paid = execute(
        run,
        getLegalActions(run, "corp").find(
          (a) => a.type === "rez_ice" && a.source === ice,
        )!.actionId,
      );
      expect(paid.cardInstances[ice]!.rezzed).toBe(true);
      expect(paid.corp.credits).toBe(free);
      const replay = replayEvents(s, paid.eventLog.slice(s.eventLog.length));
      expect(replay.ok && replay.actualFinalStateHash).toBe(hashState(paid));
    };
    const first = decide(s, helix, true);
    const choice = first.probe.search!.strategicChoice!;
    const basic = choice.options.find(
      (o) =>
        o.economyEffect?.kind === "receipt" &&
        o.economyEffect.source === "basic",
    )!;
    expect(basic.economyEffect).toMatchObject({
      gross: 1,
      intercepted: debt,
      net: 1 - debt,
      generalAfter: 5 - debt,
    });
    if (debt) {
      expect(basic.funding).toBeNull();
      expect(basic.outlook!.income).toMatchObject({
        kind: "no_income",
        amount: 0,
      });
      expect(basic.outlook!.steps.map((step) => step.type)).not.toContain(
        "play_operation",
      );
    } else {
      expect(basic.outlook!.after.settlement).toMatchObject({
        general: 9,
        atRunnerWindow: 9,
        afterDefense: 6,
      });
      const rows = choice.competition!.rows!.filter(
        (row) =>
          choice.options[row.index]!.funding?.kind === "prepare_operation",
      );
      expect(rows).toHaveLength(2);
      expect(rows[0]!.total).toBe(rows[1]!.total);
      const gained = apply(s, "corp", (a) => a.type === "gain_credit");
      const alternative = apply(
        gained,
        "corp",
        (a) => a.type === "play_operation" && a.source === s.corp.hq[0],
      );
      payDefense(
        alternative,
        basic.outlook!.after.cash,
        basic.outlook!.after.free,
      );
    }
    expect(first.action.source).toBe(source);
    const selected = choice.options[choice.selected]!;
    expect(selected.economyEffect).toMatchObject({
      kind: "receipt",
      source: "repeatable_action_income",
      gross: 3,
      intercepted: debt,
      net: 3 - debt,
      generalAfter: 7 - debt,
    });
    expect(selected.outlook!.income).toMatchObject({
      kind: "payment",
      amount: 3 - debt,
      at: 1,
      required: 5,
      payment: "play_operation",
    });
    const forecast = selected.outlook!.after;
    expect(forecast.attack!.rez).toBe(3);
    expect(forecast.settlement).toMatchObject({
      general: 11 - debt,
      atRunnerWindow: 11 - debt,
      afterDefense: 8 - debt,
    });
    const second = decide(first.after, helix, true, 2);
    expect(second.action).toMatchObject({
      type: "play_operation",
      source: s.corp.hq[0],
    });
    expect(second.after.corp.credits).toBe(forecast.cash);
    payDefense(second.after, forecast.cash, forecast.free);
  },
);

it.each([
  [3, 0],
  [4, 1],
])(
  "reaches an initially unoffered operation from %i with debt %i through either executor",
  (cash, debt) => {
    const s = position(regular, [493], cash, 3, debt);
    putCorpIceOnServer(s, "rd", 491);
    const bank = activate(s, putCorpRootInRemote(s, 521));
    s.cardInstances[bank]!.counters = { bit: 1 };
    const first = decide(s, regular, true);
    expect(
      first.heads.some((h) => h.fundingOrder?.kind === "prepare_operation"),
    ).toBe(false);
    const ch = first.probe.search!.strategicChoice!;
    const measured = ch.competition!.rows!.map((r) => ch.options[r.index]!);
    const direct = measured.find((o) => o.provider === "action")!;
    expect(direct.funding).toBeNull();
    expect(direct.economyEffect).toMatchObject({
      kind: "receipt",
      source: "hosted_credit_pool",
      stockBefore: 1,
      withdrawn: 1,
      net: 1 - debt,
      intercepted: debt,
    });
    const basic = measured.find((o) => o.provider === "economy")!;
    for (const option of [direct, basic]) {
      expect(option.outlook!.steps.map((step) => step.cashAfter)).toEqual([
        4, 5, 9,
      ]);
      expect(option.outlook!.steps[2]).toMatchObject({
        type: "play_operation",
        credits: 5,
        financed: true,
      });
      expect(option.outlook!.after.free).toBe(6);
      expect(option.outlook!.income?.kind).toBe(debt ? "no_income" : "payment");
    }
    // The chosen line preserves the finite pool. Check all three fresh steps.
    const second = decide(first.after, regular, true, 2);
    const third = decide(second.after, regular, true, 3);
    expect([first, second, third].map((d) => d.action.type)).toEqual([
      "gain_credit",
      "gain_credit",
      "play_operation",
    ]);
    const last = third.probe.search!.strategicChoice!;
    expect(last.options[last.selected]!.economyEffect).toMatchObject({
      source: "operation",
      upfront: 5,
      gross: 9,
      intercepted: 0,
      net: 4,
      generalAfter: 9,
      cardsConsumed: 1,
    });
    expect(third.after.corp.credits).toBe(9);
    expect(third.after.cardInstances[bank]!.counters?.bit).toBe(1);
    // Execute the unchosen first command separately. The source really expires.
    const withdrawal = getLegalActions(s, "corp").find(
      (a) => a.source === bank && a.type === "activated_card_ability",
    )!;
    const drained = execute(s, withdrawal.actionId);
    expect(drained.corp.credits).toBe(4);
    expect(drained.corp.archives).toContain(bank);
    expect(
      getLegalActions(drained, "corp").some((a) => a.source === bank),
    ).toBe(false);
  },
);

it("does not borrow a fourth click after a fully intercepted payment", () => {
  const s = position(regular, [493], 3, 3, 1);
  const choice = decide(s, regular, true).probe.search!.strategicChoice!;
  const money = choice.options.find((o) => o.investment === "gain_credit")!;
  expect(money.outlook!.steps.map((step) => step.cashAfter)).toEqual([3, 4, 5]);
  expect(money.outlook!.unlocked).toEqual([]);
  expect(money.outlook!.after.clicks).toBe(0);
});

it("identifies an extra click from a scored agenda without promising a cash receipt", () => {
  const deck = standardSnapshot("standard_corp_shadoe_tag_bag");
  const s = position(deck, [], 3, 2);
  const id = putCorpRootInRemote(s, 404);
  s.cardInstances[id]!.advancementCounters = 6;
  const state = execute(
    s,
    getLegalActions(s, "corp").find(
      (a) => a.type === "score_agenda" && a.payload?.cardId === id,
    )!.actionId,
  );
  const ch = decide(state, deck, true).probe.search!.strategicChoice!;
  const ability = getLegalActions(state, "corp").find(
    (a) => a.type === "activated_card_ability" && a.payload?.cardId === id,
  )!;
  const option =
    ch.options[ch.bindings.findIndex((b) => b.action === ability.actionId)]!;
  expect(option.economyEffect).toMatchObject({
    kind: "capacity",
    timing: "immediate",
    additionalActions: 1,
    restriction: "unrestricted",
    countersSpent: 1,
  });
  expect(option.outlook!.stop).toBe("outside_forecast");
  const paid = execute(state, ability.actionId);
  expect(paid.corp).toMatchObject({
    credits: state.corp.credits,
    clicks: state.corp.clicks + 1,
  });
  expect(paid.cardInstances[id]!.counters!.boon).toBe(
    state.cardInstances[id]!.counters!.boon! - 1,
  );
});

function grantTemporary(initial: GameState) {
  const bank = activate(initial, putCorpRootInRemote(initial, 117));
  initial.cardInstances[bank]!.advancementCounters = 1;
  const payout = getLegalActions(initial, "corp").find(
    (a) => a.source === bank && a.type === "activated_card_ability",
  )!;
  return execute(initial, payout.actionId);
}

it.each([1, 2])(
  "keeps the three install/rez credits out of the access budget with %i free",
  (credits) => {
    const deck = standardSnapshotWithReplacement(
      "standard_corp_zoll_oder_zunder",
      727,
      117,
    );
    const initial = position(deck, [723], credits, 1);
    activate(initial, putCorpIceOnServer(initial, "hq", 703));
    activate(initial, putCorpIceOnServer(initial, "rd", 704));
    const game = grantTemporary(initial);
    expect(game.corpTemporaryInstallRezCredits?.remaining).toBe(3);
    const r = decide(game, deck, true);
    const ch = r.probe.search!.strategicChoice!;
    const selected = ch.options[ch.selected]!;
    expect(selected.ambush).toMatchObject({
      preparation: { gap: 2 - credits },
      access: {
        paymentCredits: 2,
        installed:
          credits === 1
            ? { status: "not_applicable", payment: 2, damage: null }
            : { status: "complete", payment: 2, damage: { amount: 3 } },
      },
    });
    const install = getLegalActions(game, "corp").find(
      (a) => a.type === "install_card" && a.payload?.serverId === "new_remote",
    )!;
    const placed =
      ch.options[ch.bindings.findIndex((b) => b.action === install.actionId)]!;
    expect(placed.outlook!.after.ambush).toMatchObject([
      {
        withoutAccess: { available: credits, payment: 0 },
        onAccess: { affordable: credits === 2, gapAfterDefense: 2 - credits },
      },
    ]);
    expect(r.action.type).toBe(credits === 1 ? "gain_credit" : "install_card");
    expect(r.after.corp.credits).toBe(5);
    const end = execute(
      r.after,
      getLegalActions(r.after, "corp").find((a) => a.type === "end_turn")!
        .actionId,
    );
    expect(end.corp.credits).toBe(2);
    expect(end.corp.hq.includes(game.corp.hq[0]!)).toBe(credits === 1);
  },
);

it("prices only the remaining general balance of both measured starts after expiry", () => {
  const s = grantTemporary(position(restricted, [493, 502], 4, 2));
  const first = decide(s, restricted, true);
  const ch = first.probe.search!.strategicChoice!;
  const ends = ch.competition!.rows!.map(
    (row) => ch.options[row.index]!.outlook!,
  );
  expect(ends.map((o) => o.after.free).sort((a, b) => a - b)).toEqual([9, 11]);
  for (const path of ends) {
    expect(path.income).toMatchObject({
      kind: "payment",
      required: 5,
      payment: "play_operation",
      at: 1,
    });
    expect(path.after.settlement).toMatchObject({
      installRezOnly: 3,
      atRunnerWindow: path.after.free,
    });
    expect(path.steps[1]!.cashAfter).toBe(path.after.free + 3);
  }
  expect(first.action).toMatchObject({
    type: "play_operation",
    source: s.corp.hq[1],
  });
  const second = decide(first.after, restricted, true, 2);
  expect(second.action.source).toBe(s.corp.hq[0]);
  const end = execute(
    second.after,
    getLegalActions(second.after, "corp").find((a) => a.type === "end_turn")!
      .actionId,
  );
  expect(end.corp.credits).toBe(11);
});

it("leaves a compulsory credit payment with the owner despite the temporary pool", () => {
  const initial = position(restricted, [493], 0, 1);
  initial.activeObligationDebtCount = 1;
  const s = grantTemporary(initial);
  const first = decide(s, restricted, true);
  expect(first.action.type).toBe("gain_credit");
  expect(first.heads).toContainEqual(
    expect.objectContaining({
      priority: "P1",
      module: "corp.economy",
      actionId: first.action.actionId,
    }),
  );
  expect(first.after.corp.credits).toBe(4);
  const end = execute(
    first.after,
    getLegalActions(first.after, "corp").find((a) => a.type === "end_turn")!
      .actionId,
  );
  expect(end.corp.credits).toBe(0);
  expect(end.winner).toBeNull();
  expect(end.activeSide).toBe("runner");
});
