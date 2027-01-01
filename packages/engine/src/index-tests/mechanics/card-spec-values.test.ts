import { afterEach, describe, expect, it, vi } from "vitest";
import type { CardInstanceId, GameState } from "@netgrid/shared";
import { getLegalActions, getPlayerView } from "../../index";
import { CARD_IMPLEMENTATIONS } from "../../card-implementations/registry";
import { linkReductionForCounters } from "../../mechanics/link-reduction-counters";
import {
  projectRunnerDrawTaxes,
  runnerDrawTaxCreditsRequired,
  visibleRunnerDrawTaxSourceCosts,
} from "../../mechanics/runner-draw-tax";
import { addCorpCardToHqForTest } from "../../test-fixtures/index-test-helpers";
import { varyCardRule } from "../../test-fixtures/card-rule-variant";
import {
  apply,
  applyChoice,
  cardCounterAmount,
  MECHANIC_SMOKE_GAMES,
  setCardCounterForTest,
  toRunnerTurn,
  toRunnerTurnFromCorpMain,
} from "../../test-fixtures/mechanic-smoke-fixtures";

const ACME = 520;
const CITY_SURVEILLANCE = 525;
const HACKER_TRACKER = 537;
const INVESTMENT_FIRM = 541;
const CRYBABY = 566;
const TURBEAU = 584;

afterEach(() => vi.restoreAllMocks());

/** Printed values belong to the CardSpec. Each case runs on other values. */
describe("printed card values reach the rules", () => {
  function corpMain(seed: string): GameState {
    return apply(
      MECHANIC_SMOKE_GAMES.assetNodeEffects(seed),
      "corp",
      (action) => action.type === "mandatory_draw",
    );
  }

  function rezzedRoot(
    state: GameState,
    definitionId: number,
    server: "r1" | "r2" = "r1",
  ): CardInstanceId {
    const id = addCorpCardToHqForTest(state, definitionId, `${server}_root`);
    state.corp.hq.splice(state.corp.hq.indexOf(id), 1);
    Object.assign(state.cardInstances[id]!, {
      faceup: true,
      rezzed: true,
      zone: { side: "corp", zone: "serverRoot", serverId: server },
    });
    state.corp.servers.push({
      id: server,
      kind: "remote",
      label: server,
      ice: [],
      root: [id],
    });
    return id;
  }

  it("charges the printed debt and its printed settlement", () => {
    varyCardRule(ACME, "remainingReplacementLongtail", {
      endTurnCreditDebt: 3,
      removeDebtCost: 5,
      agendaPointsOnRemove: 2,
    });
    let state = corpMain("card-values-obligation");
    state.activeObligationDebtCount = 2;
    state.corp.credits = 7;
    expect(
      getPlayerView(state, "corp").own.corpEndTurnCreditObligation?.creditsDue,
    ).toBe(6);

    const settle = (action: { payload?: Record<string, unknown> }) =>
      action.payload?.obligationDebtAbility === "remove_obligation";
    expect(getLegalActions(state, "corp").find(settle)?.costs).toEqual([
      { clicks: 1, credits: 5 },
    ]);
    state = apply(state, "corp", settle);
    expect(state.corp.credits).toBe(2);
    expect(state.corpBonusAgendaPoints).toBe(2);
    expect(state.activeObligationDebtCount).toBe(1);
    expect(getLegalActions(state, "corp").some(settle)).toBe(false);

    state = apply(state, "corp", (action) => action.type === "end_turn");
    expect(state.winner).toBe("runner");
    expect(state.eventLog.at(-1)?.publicPayload).toMatchObject({
      obligationDebtPaymentDue: 3,
      obligationDebtPaymentFailed: true,
    });
  });

  it("settles zero-credit obligations without creating points or end-turn debt", () => {
    varyCardRule(ACME, "remainingReplacementLongtail", {
      endTurnCreditDebt: 0, removeDebtCost: 0, agendaPointsOnRemove: 0,
    });
    let state = corpMain("card-values-zero-obligation");
    state.activeObligationDebtCount = 1;
    state.corp.credits = 0;
    expect(getPlayerView(state, "corp").own.corpEndTurnCreditObligation?.creditsDue).toBe(0);
    state = apply(state, "corp", (action) => action.payload?.obligationDebtAbility === "remove_obligation");
    expect(state.corp.credits).toBe(0);
    expect(state.corpBonusAgendaPoints).toBe(0);
    expect(state.activeObligationDebtCount).toBe(0);
  });

  it("hosts and pays out the printed diverted credits", () => {
    varyCardRule(INVESTMENT_FIRM, "remainingReplacementLongtail", {
      hostedCreditsPerDivertedCredit: 3,
      startTurnTakeCredits: 2,
    });
    let state = corpMain("card-values-diversion");
    const firm = rezzedRoot(state, INVESTMENT_FIRM);
    state = apply(state, "corp", (action) => action.type === "gain_credit");
    expect(
      state.pendingChoice?.options.find((option) => option.id === "redirect_1")
        ?.label,
    ).toContain("1 umleiten; 3 auf");
    state = applyChoice(state, "corp", "redirect_1");
    expect(cardCounterAmount(state, firm, "recurring_credit")).toBe(3);

    state = toRunnerTurnFromCorpMain(state);
    for (const [taken, left] of [
      [2, 1],
      [1, 0],
    ]) {
      if (left === 0) state = toRunnerTurn(state);
      const before = state.corp.credits;
      state = apply(state, "runner", (action) => action.type === "end_turn");
      expect(state.corp.credits - before).toBe(taken);
      expect(cardCounterAmount(state, firm, "recurring_credit")).toBe(left);
    }
  });

  it("offers the printed draw tax only while the Runner can pay it", () => {
    varyCardRule(CITY_SURVEILLANCE, "remainingReplacementLongtail", {
      avoidTagCost: 2,
    });
    let state = toRunnerTurn(
      MECHANIC_SMOKE_GAMES.assetNodeEffects("card-values-draw-tax"),
    );
    rezzedRoot(state, CITY_SURVEILLANCE);
    state.runner.credits = 3;
    const sources = visibleRunnerDrawTaxSourceCosts(
      getPlayerView(state, "runner").servers,
    );
    expect(sources).toEqual([2]);
    expect(runnerDrawTaxCreditsRequired(2, sources)).toBe(4);
    expect(projectRunnerDrawTaxes(1, sources, 1)).toEqual({
      creditsPaid: 0,
      tagsAdded: 1,
    });
    state = apply(state, "runner", (action) => action.type === "draw_card");
    expect(state.pendingChoice?.options.map((option) => option.label)).toEqual([
      "2 Credits zahlen",
      "1 Tag nehmen",
    ]);
    state = applyChoice(state, "runner", "pay_credit");
    expect(state.runner).toMatchObject({ credits: 1, tags: 0 });
    state = apply(state, "runner", (action) => action.type === "draw_card");
    expect(state.pendingChoice?.options.map((option) => option.id)).toEqual([
      "take_tag",
    ]);
  });

  it("allows free draw tax payment and excludes hidden roots and Archives discards", () => {
    varyCardRule(CITY_SURVEILLANCE, "remainingReplacementLongtail", {
      avoidTagCost: 0,
    });
    let state = toRunnerTurn(
      MECHANIC_SMOKE_GAMES.assetNodeEffects("card-values-free-draw-tax"),
    );
    rezzedRoot(state, CITY_SURVEILLANCE);
    state.runner.credits = 0;
    const view = getPlayerView(state, "runner");
    const source = view.servers
      .flatMap((server) => server.root)
      .find((card) => card.definitionId === CITY_SURVEILLANCE)!;
    expect(visibleRunnerDrawTaxSourceCosts(view.servers)).toEqual([0]);
    expect(
      visibleRunnerDrawTaxSourceCosts([
        { id: "archives", root: [source], archivesInstalledRoot: [] },
      ]),
    ).toEqual([]);
    expect(
      visibleRunnerDrawTaxSourceCosts([
        { id: "archives", root: [], archivesInstalledRoot: [source] },
      ]),
    ).toEqual([0]);
    expect(
      visibleRunnerDrawTaxSourceCosts([
        { id: "r1", root: [{ ...source, known: false }] },
      ]),
    ).toEqual([]);
    state = apply(state, "runner", (action) => action.type === "draw_card");
    expect(state.pendingChoice?.options[0]).toMatchObject({
      id: "pay_credit",
      metadata: { creditCost: 0 },
    });
    state = applyChoice(state, "runner", "pay_credit");
    expect(state.runner).toMatchObject({ credits: 0, tags: 0 });
  });

  it("projects draw taxes source by source", () => {
    expect(projectRunnerDrawTaxes(2, [2, 0, 1], 1)).toEqual({
      creditsPaid: 1,
      tagsAdded: 3,
    });
    expect(projectRunnerDrawTaxes(3, [1, 1], 4)).toEqual({
      creditsPaid: 4,
      tagsAdded: 2,
    });
    expect(projectRunnerDrawTaxes(2, [2], 3)).toEqual({
      creditsPaid: 2,
      tagsAdded: 1,
    });
    expect(projectRunnerDrawTaxes(2, [], 3)).toEqual({
      creditsPaid: 0,
      tagsAdded: 0,
    });
  });

  it("adds the printed credits to the trace pool after a trace", () => {
    varyCardRule(HACKER_TRACKER, "remainingReplacementLongtail", {
      addAfterTrace: 2,
    });
    let state = toRunnerTurn(
      MECHANIC_SMOKE_GAMES.assetNodeEffects("card-values-trace-pool"),
    );
    const tracker = rezzedRoot(state, HACKER_TRACKER, "r2");
    rezzedRoot(state, TURBEAU);
    setCardCounterForTest(state, tracker, "bit", 0);
    state = apply(
      state,
      "runner",
      (action) =>
        action.type === "start_run" && action.payload?.serverId === "r1",
    );
    state = apply(state, "runner", (action) => action.type === "access_card");
    state = applyChoice(state, "corp", "bid_0");
    state = applyChoice(state, "runner", "bid_0");
    expect(cardCounterAmount(state, tracker, "bit")).toBe(2);
  });

  it("reduces the link by the printed amount per counter", () => {
    expect(linkReductionForCounters(0)).toBe(0);
    expect(linkReductionForCounters(2)).toBe(4);
    varyCardRule(CRYBABY, "remainingReplacementLongtail", {
      linkReductionPerCounter: 1,
    });
    expect(linkReductionForCounters(2)).toBe(2);
  });

  it("keeps both printed Crying counter prices of the card equal", () => {
    const card = CARD_IMPLEMENTATIONS.find(
      (entry) => entry.cardDefinitionId === CRYBABY,
    );
    expect(card?.remainingReplacementLongtail).toMatchObject({
      removeCost: card?.runnerCounterEffects?.[0]?.removeCost,
    });
  });
});
