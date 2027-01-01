import { residentPlanPortfolioSnapshot } from "../plans/resident-plan-portfolio-memory";
import type { EconomyState } from "../corp/economy/economy-types";
import { appendFileSync } from "node:fs";
import {
  applyAction,
  getLegalActions,
  hashState,
  validateGameState,
} from "@netgrid/engine";
import { planningCardFactsByDefinitionId } from "@netgrid/cards/planning";
import type { GameState } from "@netgrid/shared";
import { expect, it } from "vitest";
import { RealEngineFixtureBuilder } from "../evaluation/real-engine-fixture-builder";
import { chooseAiAction } from "../ai-runtime-public-entrypoints";
import { buildAiDecisionInput } from "../runtime/ai-decision-input";
import { createMaestroQuote } from "../runtime/maestro-forecast";
import { maestroDecisionOptions } from "../runtime/maestro";
import { releaseAiMatchRuntime } from "../runtime/match-runtime-memory";
import { type ObservedCorpProbe } from "../plans/corp-decision-observation";
import { simulationEngineRuntimeOptions } from "./engine-selection";
import { validateCompetitionPriceReceipt } from "./corp-plan-comparison-explanation";
import { compareLinearEndings } from "./corp-linear-comparison";
import { planPriceSlots } from "./corp-plan-competition";
import { play, verifyReplay } from "./corp-fort.test-support";
import {
  standardSnapshot,
  corp,
  positions,
  fixture,
  campaignOpening,
  diagnose,
  passRunnerAndDraw,
} from "./meister-money-clicks.test-support";

it("compares the two campaigns across an opening P3 recommendation", () => {
  const state = campaignOpening();
  const { summary } = diagnose(state, "Maestro");
  const trace = summary.probe.search!.strategicChoice!;
  const prices = trace.competition!;
  const old = diagnose(state, "Oldboy");
  const reference = summary.legal.find((a) => a.definition === 502)!;
  expect(old.summary.choice).toBe(reference.id);
  expect(old.summary.probe.independentActions).toBeUndefined();
  expect(trace.bindings[trace.reference]!.action).toBe(reference.id);
  expect(trace.bindings[trace.selected]!.action).toBe(summary.choice);
  expect(prices.reason).toBe("tie");
  expect(trace.actionReviews).toHaveLength(14);
  expect(prices.rows).toHaveLength(12);
  for (const definition of [521, 523]) {
    const install = summary.legal.find((a) => a.definition === definition)!;
    const review = trace.actionReviews!.find((r) => r.action === install.id)!;
    expect(review).toMatchObject({
      reason: "priced",
      effect: { credits: 5, clicks: 2, handCount: 5 },
    });
    expect(review.slots).toHaveLength(1);
    expect(review).toMatchObject({
      value: prices.rows!.find((r) => r.index === review.slots[0])!.total,
    });
  }
  for (const action of summary.legal) {
    const row = trace.actionReviews!.find((r) => r.action === action.id);
    expect(row?.reason).toBe(
      action.type === "end_turn"
        ? "unused_capacity"
        : action.type === "draw_card"
          ? "information_boundary"
          : "priced",
    );
    if (action.type === "end_turn") {
      expect(row).toMatchObject({ wait: { overload: 1 } });
      expect(
        summary.probe.independentActions!.legal.find(
          (a) => a.actionId === action.id,
        )?.completion,
      ).toEqual({
        unusedClicks: 3,
        excessCards: 1,
        creditsDue: 0,
        installRezOnly: 0,
        free: { scores: 0, rez: 0, cardExits: 0, other: 0 },
      });
    }
  }
  const price = (definition: number, target?: string) => {
    const move = summary.legal.find(
      (a) => a.definition === definition && a.target === target,
    )!;
    const index = trace.bindings.findIndex((b) => b.action === move.id);
    return prices.rows!.find((r) => r.index === index)!;
  };
  // Both orders fund the same ICE. A different target with the same
  // search rank must not displace R&D after the financing action.
  const rd = price(477, "rd");
  expect(rd.total).toBeGreaterThan(price(477, "hq").total);
  expect(price(502).total).toBe(rd.total);
  expect(price(523, "new_remote").total).toBe(rd.total);
  expect(price(523, "new_remote").economicOpportunity).toMatchObject({
    status: "unpriced",
    netCreditAdvantage: 1,
    inactiveCampaign: {
      fundingGapAfterDefense: 4,
      fundedClickAdvantage: false,
    },
    runnerEffort: { totalClicks: 3, paymentIfRetained: 0 },
  });
  const bbs = price(521, "new_remote");
  expect(bbs.total).toBeLessThan(rd.total);
  expect(bbs.endings).toContainEqual(
    expect.objectContaining({
      path: [
        "install_card",
        "rez_card",
        "activated_card_ability",
        "install_card",
      ],
      total: bbs.total,
    }),
  );
  expect(bbs.endings!.some((end) => end.total < bbs.total)).toBe(true);
  expect(prices.leaders).toContain(rd.index);
  expect(prices.leaders).toContain(price(523, "new_remote").index);
  expect(prices.leaders).toContain(trace.reference);
  expect(summary.choice).toBe(reference.id);
  const reversed = diagnose(state, "Maestro", corp, true, false, true);
  expect(reversed.summary.after).toEqual(summary.after);
  expect(reversed.summary.choice).toBe(summary.choice);
  validateCompetitionPriceReceipt(trace);
  expect(summary.legal).toHaveLength(14);
  expect(trace.block).toBeNull();
  expect(trace.bindings.map((b) => b.action).sort()).toEqual(
    summary.legal
      .filter((a) => a.type !== "end_turn")
      .map((a) => a.id)
      .sort(),
  );
});

it("prices the same inactive root on the last click independently of the provider", () => {
  const opening = campaignOpening();
  releaseAiMatchRuntime(opening.matchId);
  try {
    const first = diagnose(opening, "Maestro", corp, true, true);
    const second = diagnose(first.state, "Maestro", corp, true, true);
    expect(
      second.summary.legal.find((a) => a.id === second.summary.choice),
    ).toMatchObject({
      definition: 477,
      target: "rd",
    });
    const last = diagnose(second.state, "Maestro", corp, true, true);
    const { summary } = last;
    const c = summary.probe.search!.strategicChoice!;
    const reference = c.bindings[c.reference]!.action;
    expect(summary.legal.find((a) => a.id === reference)?.definition).toBe(529);
    const review = c.actionReviews!.find((r) => r.action === reference)!;
    expect(review).toMatchObject({
      reason: "priced",
      effect: { credits: 8, clicks: 0, handCount: 3 },
      slots: [c.reference],
    });
    const result = validateCompetitionPriceReceipt(c);
    const row = result.rows!.find((price) => price.index === c.reference)!;
    expect(review).toMatchObject({ value: row.total });
    expect(row.total).toBe(-3);
    expect(summary.choice).toBe(reference);
    const defense = c.options[c.reference]!;
    expect(defense).toMatchObject({
      provider: "defense",
      rootActivation: "unpriced",
      outlook: { steps: [{ type: "install_card", inactiveRoot: true }] },
    });
    const install = getLegalActions(second.state, "corp").find(
      (a) => a.actionId === reference,
    )!;
    expect(c.bindings.filter((b) => b.action === reference)).toHaveLength(1);
    // The scheduler covers an already represented action only once. Use
    // the real general offer for this same card and site, but give both
    // providers only the current native endpoint for this price check.
    const earlier = first.summary.probe.search!.strategicChoice!;
    const start = first.summary.legal.find(
      (a) =>
        a.source === install.source && a.target === install.payload?.serverId,
    )!;
    const general =
      earlier.options[
        earlier.bindings.findIndex((b) => b.action === start.id)
      ]!;
    expect(general.provider).toBe("action");
    expect(general.immediate).toEqual(defense.immediate);
    const direct = { ...general, outlook: defense.outlook! };
    const pair = [defense, direct];
    expect(planPriceSlots(pair, 0, true).slots).toEqual([0, 1]);
    expect(planPriceSlots([defense], 0, false).hidden).toEqual([0]);
    const measured = compareLinearEndings(7, pair, 0);
    expect(measured.rows?.map((price) => price.total)).toEqual([
      row.total,
      row.total,
    ]);
    const built = play(second.state, install);
    expect(built.cardInstances[install.source]!.rezzed).toBe(false);
    expect(review).toMatchObject({
      effect: { credits: built.corp.credits, handCount: built.corp.hq.length },
    });
    const rez = getLegalActions(built, "corp").find(
      (a) => a.type === "rez_card" && a.source === install.source,
    )!;
    const active = play(built, rez);
    expect(active.cardInstances[install.source]!.rezzed).toBe(true);
    expect(active.corp.credits).toBe(built.corp.credits - 1);
    verifyReplay(second.state, active);
    // The alternative campaign can be built, but cannot spend the same
    // credits as Rock. Force the actual defense against a run on R&D.
    const campaign = getLegalActions(second.state, "corp").find(
      (a) =>
        a.type === "install_card" &&
        a.payload?.serverId === "new_remote" &&
        second.state.cardInstances[a.source]?.definitionId === 523,
    )!;
    const staged = play(second.state, campaign);
    const window = play(
      staged,
      getLegalActions(staged, "corp").find((a) => a.type === "end_turn")!,
    );
    const attack = play(
      window,
      getLegalActions(window, "runner").find(
        (a) => a.type === "start_run" && a.payload?.serverId === "rd",
      )!,
    );
    const defended = play(
      attack,
      getLegalActions(attack, "corp").find(
        (a) =>
          a.type === "rez_ice" &&
          attack.cardInstances[a.source]?.definitionId === 477,
      )!,
    );
    expect(defended.corp.credits).toBe(2);
    expect(defended.cardInstances[campaign.source]?.rezzed).toBe(false);
    expect(
      getLegalActions(defended, "corp").some(
        (a) => a.type === "rez_card" && a.source === campaign.source,
      ),
    ).toBe(false);
    verifyReplay(opening, defended);
    for (const move of summary.legal.filter(
      (a) => a.type === "gain_credit" || [521, 523].includes(a.definition!),
    )) {
      expect(c.actionReviews!.find((r) => r.action === move.id)?.reason).toBe(
        "priced",
      );
    }
    verifyReplay(opening, last.state);
  } finally {
    releaseAiMatchRuntime(opening.matchId);
  }
});

// Force only the ranking in this test. All generation, binding, cutover,
// execution and the subsequent observation still use the real runtime.
it("executes a non-recommended exact Engine command and expires it after one step", () => {
  const state = campaignOpening();
  const input = buildAiDecisionInput(state, "corp", {
    difficulty: "hard",
    profileId: "corp-maestro-v0.1-hard",
    ownDeckSnapshot: corp,
    actionNumber: state.stateVersion,
    decisionId: state.matchId + ":" + state.stateVersion + ":corp",
  });
  const action = input.legalActions.find(
    (a) =>
      state.cardInstances[a.source]?.definitionId === 572 &&
      a.payload?.serverId === "hq",
  )!;
  const options = simulationEngineRuntimeOptions(state, "corp");
  const mode = maestroDecisionOptions(
    input,
    createMaestroQuote(state, input, corp),
    () => {
      throw Error("unexpected preview");
    },
  );
  const request = mode.corpStrategyRequest!;
  const compare = request.compete!;
  request.compete = (...args) => {
    const comparison = compare(...args);
    const slot = args[1].findIndex((x) => x.binding.action === action.actionId);
    expect(args[1][slot]!.option.provider).toBe("action");
    expect(comparison.receipt.rows?.some((r) => r.index === slot)).toBe(true);
    comparison.receipt.leaders = [slot];
    comparison.receipt.reason = "change";
    return comparison;
  };
  releaseAiMatchRuntime(state.matchId);
  try {
    const decision = chooseAiAction(input, { ...options, ...mode });
    expect(decision.actionId).toBe(action.actionId);
    expect(
      decision.decisionDebug?.planFirstDecision?.selectedPlan?.moduleId,
    ).toBe("corp.maestro_action");
    const after = play(state, action);
    expect(after.corp.credits).toBe(3);
    expect(after.corp.servers.find((s) => s.id === "hq")?.root).toContain(
      action.source,
    );
    verifyReplay(state, after);
    const next = diagnose(after, "Maestro", corp, true, true);
    expect(
      next.summary.probe.search?.strategicChoice?.actionReviews?.map(
        (x) => x.action,
      ),
    ).toEqual(next.summary.legal.map((a) => a.id));
    expect(next.summary.choice).not.toBe(action.actionId);
  } finally {
    releaseAiMatchRuntime(state.matchId);
  }
});

it.each(positions)(
  "compares the two bots on synthetic position $id",
  (position) => {
    const state = fixture(position);
    diagnose(state, "Oldboy");
    diagnose(state, "Maestro");
  },
);

it.each(positions)(
  "compares only the changed Fachmodule on synthetic position $id",
  (position) => {
    const state = fixture(position);
    const oldboy = diagnose(state, "Oldboy", corp, false);
    const maestro = diagnose(state, "Maestro", corp, false);
    for (const result of [oldboy, maestro]) {
      if (!position.advanced)
        expect(
          result.summary.legal.find((a) => a.id === result.summary.choice)
            ?.type,
        ).toBe("gain_credit");
      else {
        const campaign = result.summary.probe.resources?.campaigns?.find(
          (c) => c.definition === 523 && c.phase === "install",
        );
        expect(campaign?.deferredStart?.trashEffort).toMatchObject({
          route: "full_turn_paid_trash",
          fundingClicks: 3,
          totalClicks: 4,
        });
        // B's changed Fachmodule is intentionally not an A exact-choice oracle.
        expect(result.summary.choice).toBe(campaign?.action);
        expect(result.state.cardInstances[campaign!.source]).toMatchObject({
          rezzed: false,
        });
        expect(result.state.corp.clicks).toBe(state.corp.clicks - 1);
        expect(result.state.corp.credits).toBe(state.corp.credits);
      }
    }
  },
);

it.each([
  { cash: 2, effort: null, route: "not_visible_payable" },
  { cash: 4, effort: 4, route: "full_turn_paid_trash" },
  { cash: 5, effort: 3, route: "readily_paid_trash" },
  { cash: 12, effort: 1, route: "readily_paid_trash" },
])(
  "compares inactive campaign removal with a free credit at $cash Runner credits",
  ({ cash, effort, route }) => {
    const state = campaignOpening();
    RealEngineFixtureBuilder.forState(state)
      .withCorpHqSize(0)
      .withCorpCardInHq(523);
    state.corp.clicks = 1;
    state.corp.credits = 12;
    state.runner.credits = cash;
    const { summary, state: next } = diagnose(state, "Maestro");
    const trace = summary.probe.search!.strategicChoice!;
    const install = summary.legal.find((a) => a.definition === 523)!;
    const credit = summary.legal.find((a) => a.type === "gain_credit")!;
    const index = trace.bindings.findIndex((b) => b.action === install.id);
    const row = trace.competition!.rows!.find((r) => r.index === index)!;
    expect(row.economicOpportunity).toMatchObject({
      kind: "deferred_campaign",
      status: cash === 12 ? "unpriced" : "conditional",
      netCreditAdvantage: 1,
      lossIfTrashed: -7,
      inactiveCampaign: {
        lossBeforeRez: -1,
        payouts: 4,
        netBeforePayback: -1,
        fundingGapAfterDefense: 0,
        fundedClickAdvantage: cash === 4 || cash === 5,
      },
      runnerEffort: {
        route,
        totalClicks: effort,
        paymentIfTrashed: 7,
        paymentIfRetained: 0,
      },
    });
    validateCompetitionPriceReceipt(trace);
    expect(summary.choice).toBe(cash === 12 ? credit.id : install.id);
    if (cash === 5) {
      expect(trace.bindings[trace.reference]!.action).toBe(credit.id);
      expect(trace.competition).toMatchObject({
        reason: "change",
        economicTie: {
          selected: index,
          reason: "conditional_net_credit_advantage_on_equal_board",
        },
      });
    }
    expect(next.corp.credits).toBe(cash === 12 ? 13 : 12);
    verifyReplay(state, next);
    if (cash === 5) {
      expect(diagnose(state, "Oldboy").summary.choice).toBe(credit.id);
      expect(
        diagnose(state, "Maestro", corp, true, false, true).summary.choice,
      ).toBe(install.id);
    }
  },
);

it.each([
  { cash: 10, runner: 5, gap: 1, install: false },
  { cash: 11, runner: 5, gap: 0, install: true },
  { cash: 11, runner: 12, gap: 0, install: false },
])(
  "prices only the campaign funded by its own ending ($cash Corp, $runner Runner)",
  ({ cash, runner, gap, install }) => {
    const state = fixture(positions[0]);
    state.corp.credits = cash;
    state.runner.credits = runner;
    const old = diagnose(state, "Oldboy");
    const credit = old.summary.legal.find((a) => a.type === "gain_credit")!;
    expect(old.summary.choice).toBe(credit.id);
    const build = old.summary.legal.find((a) => a.definition === 523)!;
    for (const reverse of [false, true]) {
      releaseAiMatchRuntime(state.matchId);
      try {
        const first = diagnose(state, "Maestro", corp, true, true, reverse, true);
        const choice = first.summary.probe.search!.strategicChoice!;
        validateCompetitionPriceReceipt(choice);
        const index = choice.bindings.findIndex((b) => b.action === build.id);
        const option = choice.options[index]!;
        const quote = option.campaign!.comparisonInstall!.campaign!;
        expect(quote).toMatchObject({
          requiredLiquidReserve: 6,
          futureRezCredits: 6,
          futureRezFundingGap: 12 - cash,
        });
        expect(quote).not.toHaveProperty("recommendable");
        expect(option.outlook!.steps).toMatchObject([
          { type: "install_card", inactiveRoot: true, cashAfter: cash },
          { type: "gain_credit", cashAfter: cash + 1 },
        ]);
        const row = choice.competition!.rows!.find((r) => r.index === index)!;
        expect(row.economicOpportunity).toMatchObject({
          status: install ? "conditional" : "unpriced",
          inactiveCampaign: {
            initialGap: 12 - cash,
            fundingGapAfterReserve: gap,
            fundingGapAfterDefense: 0,
            fundedClickAdvantage: install,
          },
        });
        expect(first.summary.choice).toBe(install ? build.id : credit.id);
        const next = diagnose(first.state, "Maestro", corp, true, true, reverse, true);
        expect(next.summary.legal.find((a) => a.id === next.summary.choice)?.type)
          .toBe("gain_credit");
        expect(next.state.corp.clicks).toBe(0);
        expect(next.state.corp.credits).toBe(cash + (install ? 1 : 2));
        expect(next.state.corp.hq.includes(build.source!)).toBe(!install);
        if (install) expect(next.state.cardInstances[build.source!]!.rezzed).toBe(false);
        verifyReplay(state, next.state);
      } finally {
        releaseAiMatchRuntime(state.matchId);
      }
    }
  },
);

it("checks actual campaign payouts after a separately forced rez against keeping the credit", () => {
  const opening = campaignOpening();
  RealEngineFixtureBuilder.forState(opening)
    .withCorpHqSize(0)
    .withCorpCardInHq(523);
  opening.corp.clicks = 1;
  opening.corp.credits = 12;
  opening.runner.credits = 5;
  const { state: built, summary } = diagnose(opening, "Maestro");
  const source = summary.legal.find((a) => a.id === summary.choice)!.source;
  expect(built.cardInstances[source]!).toMatchObject({
    definitionId: 523,
    rezzed: false,
  });
  const credit = play(
    opening,
    getLegalActions(opening, "corp").find((a) => a.type === "gain_credit")!,
  );
  const active = play(
    built,
    getLegalActions(built, "corp").find(
      (a) => a.type === "rez_card" && a.source === source,
    )!,
  );
  expect(active.corp.credits - credit.corp.credits).toBe(-7);
  let current = active;
  for (let turn = 1; turn <= 4; turn++) {
    current = passRunnerAndDraw(
      play(
        current,
        getLegalActions(current, "corp").find((a) => a.type === "end_turn")!,
      ),
    );
    expect(current.corp.credits - credit.corp.credits).toBe(2 * turn - 7);
    expect(current.cardInstances[source]!.counters?.bit).toBe(12 - 2 * turn);
    expect(current.runner.credits).toBe(opening.runner.credits);
  }
  verifyReplay(opening, current);
});

it("places the deferred campaign face down when visible deterrence supports the conditional investment", () => {
  const state = fixture(positions[0]);
  state.runner.credits = 0;
  const chosen = diagnose(state, "Oldboy");
  const campaign = chosen.summary.probe.resources?.campaigns?.find(
    (c) => c.definition === 523 && c.phase === "install",
  );
  expect(campaign?.deferredStart).toMatchObject({
    futureRezCredits: 6,
    requiredPayouts: 4,
    conditionalCredits: 8,
    conditionalNetCredits: 1,
    ifTrashedBeforePayoutCredits: 0,
  });
  expect(chosen.summary.choice).toBe(campaign?.action);
  expect(chosen.state.corp.credits).toBe(state.corp.credits);
  expect(chosen.state.corp.clicks).toBe(state.corp.clicks - 1);
  expect(chosen.state.cardInstances[campaign!.source]).toMatchObject({
    rezzed: false,
    faceup: false,
  });
});

it("declines an affordable-to-trash campaign and preserves the actual credit decision", () => {
  const state = fixture(positions[0]);
  const chosen = diagnose(state, "Oldboy");
  const campaign = chosen.summary.probe.resources?.campaigns?.find(
    (c) => c.definition === 523 && c.phase === "install",
  );
  expect(campaign?.deferredStart).toBeUndefined();
  expect(
    chosen.summary.legal.find((a) => a.id === chosen.summary.choice)?.type,
  ).toBe("gain_credit");
  expect(chosen.state.corp.credits).toBe(state.corp.credits + 1);
});

it.each([
  { card: 538, payouts: 6, net: 1, admit: true },
  { card: 1227, payouts: 0, net: 0, admit: false },
])(
  "uses native finite terms and actual trash price for campaign $card",
  ({ card, payouts, net, admit }) => {
    const snapshot = standardSnapshot("standard_corp_ivory_bastion", card);
    const state = fixture(positions[0], card, snapshot);
    state.runner.credits = admit ? 0 : 3;
    const chosen = diagnose(state, "Oldboy", snapshot);
    const campaign = chosen.summary.probe.resources?.campaigns?.find(
      (c) => c.definition === card && c.phase === "install",
    );
    if (admit) {
      expect(campaign?.deferredStart).toMatchObject({
        requiredPayouts: payouts,
        conditionalNetCredits: net,
      });
      expect(chosen.summary.choice).toBe(campaign?.action);
      expect(chosen.state.cardInstances[campaign!.source]).toMatchObject({
        rezzed: false,
      });
    } else {
      expect(campaign?.deferredStart).toBeUndefined();
      expect(
        chosen.summary.legal.find((a) => a.id === chosen.summary.choice)?.type,
      ).toBe("gain_credit");
    }
  },
);

it("rechecks the actual rez offer, not the previous hidden-install forecast", () => {
  const state = fixture(positions[0]);
  state.runner.credits = 0;
  const install = diagnose(state, "Oldboy");
  const source = state.corp.hq.find(
    (id) => state.cardInstances[id]?.definitionId === 523,
  )!;
  expect(install.state.cardInstances[source]!.rezzed).toBe(false);
  const saving = diagnose(install.state, "Oldboy");
  expect(
    saving.summary.legal.find((a) => a.id === saving.summary.choice)?.type,
  ).toBe("gain_credit");
  expect(saving.state.corp.credits).toBe(10);
  expect(saving.state.cardInstances[source]!.rezzed).toBe(false);
  const funded = fixture(positions[0]);
  funded.runner.credits = 0;
  funded.corp.credits = 13;
  const placed = diagnose(funded, "Oldboy");
  const installed = funded.corp.hq.find(
    (id) => funded.cardInstances[id]?.definitionId === 523,
  )!;
  expect(placed.state.cardInstances[installed]!.rezzed).toBe(false);
  const rezzed = diagnose(placed.state, "Oldboy");
  expect(rezzed.state.cardInstances[installed]).toMatchObject({
    rezzed: true,
    counters: { bit: 12 },
  });
  expect(rezzed.state.corp.credits).toBe(7);
  expect(rezzed.state.corp.clicks).toBe(placed.state.corp.clicks);
  let after = play(
    rezzed.state,
    getLegalActions(rezzed.state, "corp").find((a) => a.type === "end_turn")!,
  );
  after = play(
    after,
    getLegalActions(after, "runner").find((a) => a.type === "end_turn")!,
  );
  expect(after.corp.credits).toBe(9);
  expect(after.cardInstances[installed]!.counters?.bit).toBe(10);
  verifyReplay(funded, after);
});

it("retains the immediate scoring choice over a conditional campaign", () => {
  const state = fixture(positions[0]);
  state.runner.credits = 0;
  const definition = state.corp.rd
    .map((id) =>
      planningCardFactsByDefinitionId(state.cardInstances[id]!.definitionId),
    )
    .find(
      (d) => d?.type === "agenda" && d.advancementRequirement !== undefined,
    )!;
  RealEngineFixtureBuilder.forState(state).withCorpRemoteRoot(
    "r1",
    definition.id,
    definition.advancementRequirement!,
  );
  expect(validateGameState(state).ok).toBe(true);
  const chosen = diagnose(state, "Oldboy");
  const legal = chosen.summary.legal.find(
    (a) => a.id === chosen.summary.choice,
  )!;
  expect(legal.type).toBe("score_agenda");
  expect(legal.definition).toBe(definition.id);
});

it.each([
  { trash: false, runnerCash: 7, rezFirst: true },
  { trash: true, runnerCash: 7, rezFirst: true },
  { trash: true, runnerCash: 4, rezFirst: true },
  { trash: true, runnerCash: 4, rezFirst: false },
  { trash: true, runnerCash: 5, rezFirst: false },
  { trash: false, runnerCash: 4, rezFirst: false },
])(
  "proves access with retained or paid-trash campaign (trash=$trash, Runner $runnerCash, early rez=$rezFirst)",
  ({ trash, runnerCash, rezFirst }) => {
    const initial = fixture(positions[0]);
    initial.corp.credits = 13;
    initial.runner.credits = runnerCash;
    const source = initial.corp.hq.find(
      (id) => initial.cardInstances[id]?.definitionId === 523,
    )!;
    const find = (
      s: GameState,
      side: "corp" | "runner",
      type: string,
      predicate = (a: ReturnType<typeof getLegalActions>[number]) => true,
    ) => {
      const action = getLegalActions(s, side).find(
        (a) => a.type === type && predicate(a),
      );
      if (!action)
        throw new Error(
          `${s.timingPoint}:${type}:${JSON.stringify(getLegalActions(s, side).map((a) => a.type))}`,
        );
      return action;
    };
    let state = play(
      initial,
      find(
        initial,
        "corp",
        "install_card",
        (a) => a.source === source && a.payload?.serverId === "new_remote",
      ),
    );
    if (rezFirst) {
      state = play(
        state,
        find(state, "corp", "rez_card", (a) => a.source === source),
      );
    }
    state = play(state, find(state, "corp", "end_turn"));
    const runnerClicksBefore = state.runner.clicks;
    for (let earned = runnerCash; earned < 7; earned++) {
      state = play(state, find(state, "runner", "gain_credit"));
    }
    expect(state.runner.credits).toBe(7);
    expect(state.runner.clicks).toBe(runnerClicksBefore - (7 - runnerCash));
    state = play(
      state,
      find(state, "runner", "start_run", (a) => a.payload?.serverId === "r1"),
    );
    for (
      let i = 0;
      i < 4 &&
      !getLegalActions(state, "runner").some((a) => a.type === "access_card");
      i++
    ) {
      const next =
        getLegalActions(state, "runner").find(
          (a) => a.type === "continue_run",
        ) ??
        getLegalActions(state, "corp").find((a) => a.type === "decline_rez");
      if (!next)
        throw new Error(`unexpected access window ${state.timingPoint}`);
      state = play(state, next);
    }
    state = play(state, find(state, "runner", "access_card"));
    if (runnerCash === 4) expect(state.runner.clicks).toBe(0);
    const before = state.runner.credits;
    const resolution = find(
      state,
      "runner",
      trash ? "trash_accessed_card" : "decline_trash",
    );
    expect(
      resolution.costs.reduce((sum, cost) => sum + (cost.credits ?? 0), 0),
    ).toBe(trash ? 7 : 0);
    state = play(state, resolution);
    // Karl earns one at successful run end, after the actual trash payment.
    expect(state.runner.credits).toBe(before - (trash ? 7 : 0) + 1);
    expect(state.corp.credits).toBe(rezFirst ? 7 : 13);
    state = play(state, find(state, "runner", "end_turn"));
    expect(state.corp.credits).toBe(rezFirst ? (trash ? 7 : 9) : 13);
    if (trash) expect(state.corp.archives).toContain(source);
    else if (rezFirst)
      expect(state.cardInstances[source]!.counters?.bit).toBe(10);
    else {
      expect(state.cardInstances[source]!.rezzed).toBe(false);
      expect(
        getLegalActions(state, "corp").some(
          (a) => a.type === "rez_card" && a.source === source,
        ),
      ).toBe(false);
    }
    verifyReplay(initial, state);
  },
);

function investmentFixture(
  active: boolean,
  credits: number,
  snapshot = corp,
  extra = 523,
) {
  const state = fixture(positions[0], extra, snapshot);
  const builder = RealEngineFixtureBuilder.forState(state)
    .withCorpHqSize(0)
    .withRunnerCredits(0)
    .withCorpCredits(credits)
    .withRezzedCorpIceOnServer("r1", 449);
  if (active)
    builder.withCorpRemoteRoot("r1", 541, 0, { rezzed: true, faceup: true });
  else
    builder
      .withCorpCardInHq(541)
      .withCorpCardInHq(536)
      .withCorpCardInHq(562)
      .withCorpCardInHq(567)
      .withCorpCardInHq(572);
  state.corp.clicks = 3;
  expect(validateGameState(state).ok).toBe(true);
  return state;
}

it("keeps the liquid promise separate from the allocation of the same basic credit", () => {
  const initial = investmentFixture(true, 25);
  releaseAiMatchRuntime(initial.matchId);
  try {
    const head = diagnose(initial, "Maestro", corp, true, true);
    const ch = head.summary.probe.search!.strategicChoice!;
    const options = ch.options.filter(
      (_, i) => ch.bindings[i]!.action === head.summary.choice,
    );
    expect(options).toHaveLength(2);
    expect(options.map((o) => o.economyEffect)).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          kind: "diversion",
          timing: "allocation_choice",
          diverted: 1,
          stored: 2,
          payoutTurns: 2,
        }),
        expect.objectContaining({
          kind: "receipt",
          timing: "allocation_choice",
          gross: 1,
          net: 1,
          generalAfter: 26,
        }),
      ]),
    );
    for (const o of options) {
      expect(o.creditUse).toBeNull();
      expect(o.outlook).toMatchObject({
        stop: "pending_resolution",
        steps: [],
      });
    }
    expect(head.state.corp.credits).toBe(25);
    expect(head.state.pendingChoice?.resolutionKind).toBe(
      "corp_credit_gain_allocation",
    );
    const chosen = ch.options[ch.selected]!;
    expect(chosen.economyEffect?.kind).toBe("diversion");
    // The allocation is a bound Engine choice, outside the free turn window.
    const allocation = chooseInvestmentStep(
      head.state,
      corp,
      "corp-maestro-v0.1-hard",
    );
    expect(allocation.portfolio.executorInstanceId).toBe(head.summary.plan);
    const source = initial.corp.servers.find((s) => s.id === "r1")!.root[0]!;
    expect(allocation.state.corp.credits).toBe(25);
    expect(
      allocation.state.cardInstances[source]!.counters?.recurring_credit,
    ).toBe(2);
    verifyReplay(initial, allocation.state);
  } finally {
    releaseAiMatchRuntime(initial.matchId);
  }
});

function chooseInvestmentStep(
  state: GameState,
  snapshot = corp,
  profileId = "corp-ai-v0.9-hard",
) {
  const input = buildAiDecisionInput(state, "corp", {
    difficulty: "hard",
    profileId,
    ownDeckSnapshot: snapshot,
    eventTail: state.eventLog,
    actionNumber: state.stateVersion,
    decisionId: `${state.matchId}:${state.stateVersion}:corp`,
  });
  const before = hashState(state);
  const observer: ObservedCorpProbe = {
    ownerDecisions: [],
    compareReserves: true,
    draws: [],
  };
  const decision = chooseAiAction(input, {
    ...simulationEngineRuntimeOptions(state, "corp"),
    corpAgendaProbe: { strategy: observer },
  });
  expect(hashState(state)).toBe(before);
  expect(decision.fallbackUsed || decision.timeoutUsed).toBe(false);
  const portfolio = residentPlanPortfolioSnapshot(input)!;
  const executor = portfolio.instances.find(
    (p) => p.instanceId === portfolio.executorInstanceId,
  )!;
  const action = input.legalActions.find(
    (a) => a.actionId === decision.actionId,
  )!;
  if (process.env.MEISTER_AUDIT)
    appendFileSync(
      process.env.MEISTER_AUDIT,
      JSON.stringify({
        stateVersion: state.stateVersion,
        credits: state.corp.credits,
        clicks: state.corp.clicks,
        selected: action,
        executor,
        root: portfolio.rootForegroundInstanceId,
        lease: portfolio.turnPlanExecutionLease,
        heads: decision.decisionDebug?.planFirstDecision?.turnPlanning?.heads,
        observer,
        decision: decision.selectedChoices,
      }) + "\n",
    );
  const result = applyAction(state, {
    matchId: state.matchId,
    side: "corp",
    actionId: action.actionId,
    clientKnownStateVersion: state.stateVersion,
    ...(decision.selectedChoices
      ? { selectedChoices: decision.selectedChoices }
      : {}),
  });
  if (!result.ok) throw Error(JSON.stringify(result.error));
  expect(validateGameState(result.state).ok).toBe(true);
  verifyReplay(state, result.state);
  return {
    decision,
    portfolio,
    exec: executor.moduleState as EconomyState,
    action,
    state: result.state,
  };
}

it("admits a protected Investment Firm setup and binds actual separate allocation with zero immediate pool gain", () => {
  const initial = investmentFixture(false, 25);
  releaseAiMatchRuntime(initial.matchId);
  try {
    const source = initial.corp.hq[0]!;
    const comparison = chooseInvestmentStep(initial);
    expect(comparison.action.type).toBe("draw_card"); // genuine stronger P5 agenda search
    const installOffer = getLegalActions(initial, "corp").find(
      (a) =>
        a.type === "install_card" &&
        a.source === source &&
        a.payload?.serverId === "r1",
    )!;
    const headCandidate =
      comparison.decision.decisionDebug?.planFirstDecision?.turnPlanning?.heads.find(
        (h) =>
          h.actionId === installOffer.actionId && h.moduleId === "corp.economy",
      );
    expect(headCandidate).toMatchObject({
      witnessValid: true,
      assessment: { effectivePriorityClass: "P6", withinClassValue: 20 },
    });
    const proposed = comparison.portfolio.instances.find(
      (p) => p.dedupeKey === `economy-credit-diversion:${source}:install:r1`,
    )!;
    expect((proposed.moduleState as EconomyState).signal).toMatchObject({
      deferredInvestment: {
        minimumDeposits: 3,
        requiredPayoutTurns: 6,
        conditionalNetCredits: 1,
        futureRezCredits: 1,
        futureRezPriceStatus: "printed_conditional",
      },
      payback: { projectedCredits: 0 },
    });
    // Controlled independent native application of the admitted exact offer,
    // not a claim that the BOT selected it over its genuine agenda search.
    releaseAiMatchRuntime(initial.matchId);
    const installed = play(initial, installOffer);
    expect(installed.cardInstances[source]!.rezzed).toBe(false);
    const rez = chooseInvestmentStep(installed);
    expect(rez.action).toMatchObject({ type: "rez_card", source });
    expect(rez.state.corp.credits).toBe(24);
    const head = chooseInvestmentStep(rez.state);
    expect(head.action.type).toBe("gain_credit");
    expect(head.exec.investmentGainContinuation).toMatchObject({
      sourceInstanceId: source,
      divertedCredits: 1,
      hostedCredits: 2,
      creditsBefore: 24,
    });
    expect(head.exec.liquidGainContinuation).toBeUndefined();
    expect(head.state.corp.credits).toBe(24);
    expect(head.state.pendingChoice?.resolutionKind).toBe(
      "corp_credit_gain_allocation",
    );
    const fake = applyAction(head.state, {
      matchId: head.state.matchId,
      side: "corp",
      actionId: getLegalActions(head.state, "corp").find(
        (a) => a.type === "resolve_choice",
      )!.actionId,
      clientKnownStateVersion: head.state.stateVersion,
      selectedChoices: {
        choiceId: head.state.pendingChoice!.choiceId,
        selectedOptionIds: ["not-an-offered-bank"],
      },
    });
    expect(fake.ok).toBe(false);
    const allocation = chooseInvestmentStep(head.state);
    const allocationIds =
      allocation.decision.selectedChoices?.selectedOptionIds;
    if (!Array.isArray(allocationIds))
      throw new Error("Missing selected investment allocation options");
    expect(
      allocationIds.map((id: unknown) => {
        const option = head.state.pendingChoice?.options.find(
          (o) => o.id === id,
        );
        return { source: option?.value, amount: option?.metadata?.amount };
      }),
    ).toEqual([{ source, amount: 1 }]);
    expect(allocation.portfolio.executorInstanceId).toBe(
      head.portfolio.executorInstanceId,
    );
    expect(allocation.exec.investmentGainContinuation?.stepId).toBe(
      head.exec.investmentGainContinuation?.stepId,
    );
    expect(allocation.state.corp.credits).toBe(24);
    expect(
      allocation.state.cardInstances[source]!.counters?.recurring_credit,
    ).toBe(2);
    let next = play(
      allocation.state,
      getLegalActions(allocation.state, "corp").find(
        (a) => a.type === "end_turn",
      )!,
    );
    next = play(
      next,
      getLegalActions(next, "runner").find((a) => a.type === "end_turn")!,
    );
    expect(next.corp.credits).toBe(25);
    expect(next.cardInstances[source]!.counters?.recurring_credit).toBe(1);
    expect(next.pendingChoice?.resolutionKind).not.toBe(
      "corp_credit_gain_allocation",
    );
    verifyReplay(initial, next);
  } finally {
    releaseAiMatchRuntime(initial.matchId);
  }
});

it("keeps the selected immediate-liquidity promise and never redirects it to Investment Firm", () => {
  const snapshot = standardSnapshot("standard_corp_ivory_bastion", 728);
  const initial = investmentFixture(true, 1, snapshot, 728);
  RealEngineFixtureBuilder.forState(initial).withCorpCardInHq(728);
  initial.corp.clicks = 1;
  releaseAiMatchRuntime(initial.matchId);
  try {
    const source = initial.corp.servers.find((s) => s.id === "r1")!.root[0]!;
    const head = chooseInvestmentStep(initial, snapshot);
    expect(head.action.type).toBe("play_operation");
    expect(head.exec.liquidGainContinuation).toBeDefined();
    expect(head.exec.investmentGainContinuation).toBeUndefined();
    const choice = chooseInvestmentStep(head.state, snapshot);
    const liquidityIds = choice.decision.selectedChoices?.selectedOptionIds;
    if (!Array.isArray(liquidityIds))
      throw new Error("Missing selected liquidity allocation options");
    expect(
      liquidityIds.map(
        (id: unknown) =>
          head.state.pendingChoice?.options.find((o) => o.id === id)?.value,
      ),
    ).toEqual([0]);
    expect(choice.portfolio.executorInstanceId).toBe(
      head.portfolio.executorInstanceId,
    );
    expect(choice.state.corp.credits).toBe(3);
    expect(
      choice.state.cardInstances[source]!.counters?.recurring_credit ?? 0,
    ).toBe(0);
    verifyReplay(initial, choice.state);
  } finally {
    releaseAiMatchRuntime(initial.matchId);
  }
});
