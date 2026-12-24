import { describe, expect, it } from "vitest";
import { DEMO_DECKS } from "@netgrid/shared";
import {
  createGameAfterSetup,
  getLegalActions,
  getPlayerView,
  validateGameState,
} from "../../index";
import {
  apply,
  findCard,
  removeEverywhere,
} from "../../test-fixtures/mechanic-smoke-fixtures";
import { quoteCorpHostedCreditBankCycle } from "./hosted-credit-bank-cycle-quote";

const bankDefinition = 530;
function fixture(credits = 3, clicks = 3, rezzed = false) {
  let state = createGameAfterSetup({
    seed: "hosted-bank-cycle-boundary",
    corpDeck: {
      ...DEMO_DECKS.demo_corp_001,
      cards: [
        ...DEMO_DECKS.demo_corp_001.cards,
        { id: bankDefinition, quantity: 1 },
      ],
    },
  });
  state = apply(state, "corp", (a) => a.type === "mandatory_draw");
  const source = findCard(state, bankDefinition);
  removeEverywhere(state, source);
  state.corp.servers.push({
    id: "r1",
    kind: "remote",
    label: "Remote 1",
    root: [source],
    ice: [],
  });
  state.cardInstances[source]!.zone = {
    side: "corp",
    zone: "serverRoot",
    serverId: "r1",
  };
  state.cardInstances[source]!.rezzed = rezzed;
  state.cardInstances[source]!.faceup = rezzed;
  state.corp.credits = credits;
  state.corp.clicks = clicks;
  return { state, source };
}
describe("current normal-turn hosted bank cycle quote", () => {
  it.each([0, 2])(
    "matches the complete legal cycle, including %i credits of debt",
    (debt) => {
      const { state, source } = fixture();
      if (debt > 0)
        state.actionEconomy = {
          ...state.actionEconomy,
          corpCreditForfeitDebt: { remaining: debt },
        };
      const rez = getLegalActions(state, "corp").find(
        (action) => action.type === "rez_card" && action.source === source,
      )!;
      const quote = quoteCorpHostedCreditBankCycle(state, rez)!;
      const rezzed = apply(
        state,
        "corp",
        (action) => action.type === "rez_card" && action.source === source,
      );
      expect(rezzed.cardInstances[source]?.rezzed).toBe(true);
      expect(rezzed.corp).toMatchObject({ credits: 1, clicks: 3 });

      expect(rezzed.runner.credits).toBe(state.runner.credits);
      expect(rezzed.cardInstances[source]!.counters?.bit ?? 0).toBe(0);
      let loaded = rezzed;
      for (let n = 0; n < 2; n++) {
        loaded = apply(
          loaded,
          "corp",
          (action) =>
            action.source === source &&
            action.payload?.cardImplementationAddsHostedCredits === true,
        );
        expect(loaded.corp).toMatchObject({ credits: 1, clicks: 2 - n });
        expect(loaded.cardInstances[source]!.counters?.bit).toBe(3 * (n + 1));
        expect(loaded.actionEconomy?.corpCreditForfeitDebt?.remaining ?? 0).toBe(debt);
      }
      const storedCredits = loaded.cardInstances[source]!.counters?.bit;
      expect(storedCredits).toBe(6);
      const bank = apply(
        loaded,
        "corp",
        (action) =>
          action.source === source &&
          action.payload?.cardImplementationTakesHostedCredits === true,
      );
      let basic = state;
      for (let n = 0; n < 3; n++)
        basic = apply(basic, "corp", (action) => action.type === "gain_credit");

      expect(bank.corp).toMatchObject({ credits: 7 - debt, clicks: 0 });
      expect(bank.runner.credits).toBe(state.runner.credits);
      expect(basic.corp).toMatchObject({ credits: 6 - debt, clicks: 0 });
      expect(bank.cardInstances[source]!.counters?.bit ?? 0).toBe(0);
      expect(bank.actionEconomy?.corpCreditForfeitDebt).toBeUndefined();
      expect(basic.actionEconomy?.corpCreditForfeitDebt).toBeUndefined();
      const actualOutcome = {
        setupCreditCost: state.corp.credits - rezzed.corp.credits,
        loadExecutions: rezzed.corp.clicks - loaded.corp.clicks,
        cashoutCredits: storedCredits,
        totalClickCost: state.corp.clicks - bank.corp.clicks,
        netLiquidCreditGain: bank.corp.credits - state.corp.credits,
        baselineLiquidCreditGain: basic.corp.credits - state.corp.credits,
        extraLiquidCredits: bank.corp.credits - basic.corp.credits,
      };
      expect(quote).toMatchObject(actualOutcome);
      expect(
        JSON.parse(String(rez.payload?.hostedCreditBankCycleQuoteJson)),
      ).toMatchObject(actualOutcome);
      expect(validateGameState(bank)).toEqual({ ok: true, errors: [] });
      expect(
        getPlayerView(state, "runner").legalActions.every(
          (action) =>
            action.payload?.hostedCreditBankCycleQuoteJson === undefined,
        ),
      ).toBe(true);
      expect(
        bank.eventLog.every(
          (event) => !("hostedCreditBankCycleQuoteJson" in event.publicPayload),
        ),
      ).toBe(true);
    },
  );
  it("quotes one load and cashout when the installed bank is already rezzed", () => {
    const { state, source } = fixture(3, 2, true);
    const load = getLegalActions(state, "corp").find(
      (a) =>
        a.source === source &&
        a.payload?.cardImplementationAddsHostedCredits === true,
    )!;
    const quote = quoteCorpHostedCreditBankCycle(state, load)!;
    expect(quote).toMatchObject({
      headKind: "load",
      setupCreditCost: 0,
      cashoutCredits: 3,
      extraLiquidCredits: 1,
    });
    const loaded = apply(state, "corp", (a) => a.actionId === load.actionId);
    const paid = apply(
      loaded,
      "corp",
      (a) =>
        a.source === source &&
        a.payload?.cardImplementationTakesHostedCredits === true,
    );
    expect(paid.corp).toMatchObject({ credits: 6, clicks: 0 });
    expect(paid.cardInstances[source]!.counters?.bit ?? 0).toBe(0);
    expect(quote.netLiquidCreditGain).toBe(
      paid.corp.credits - state.corp.credits,
    );
  });
  for (const [name, credits, clicks, rezzed] of [
    ["unrezzed bank with two clicks", 3, 2, false],
    ["one-click loading cannot cash out this turn", 3, 1, true],
    ["unaffordable rez", 1, 3, false],
  ] as const)
    it("does not certify " + name, () => {
      const { state, source } = fixture(credits, clicks, rezzed);
      expect(
        getLegalActions(state, "corp")
          .filter((a) => a.source === source)
          .every(
            (a) => a.payload?.hostedCreditBankCycleQuoteJson === undefined,
          ),
      ).toBe(true);
    });
  it("rejects a stale current head and ignores hidden opponent ordering", () => {
    const { state, source } = fixture();
    const rez = getLegalActions(state, "corp").find(
      (a) => a.type === "rez_card" && a.source === source,
    )!;
    const quote = quoteCorpHostedCreditBankCycle(state, rez);
    const hidden = structuredClone(state);
    hidden.runner.grip.reverse();
    hidden.runner.stack.reverse();
    expect(quoteCorpHostedCreditBankCycle(hidden, rez)).toEqual(quote);
    expect(
      quoteCorpHostedCreditBankCycle(state, {
        ...rez,
        expiresAtStateVersion: rez.expiresAtStateVersion - 1,
      }),
    ).toBeUndefined();
  });
});
