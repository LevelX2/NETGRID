import {
  ensureSpecialZones,
  removeFromAllZones,
} from "../../../engine/src/game/state/zone-mutation";
import { knownCorpRdDefinitionCounts } from "../corp/defense/corp-central-defense-facts-adapter";
import { getLegalActions, validateGameState } from "@netgrid/engine";
import { planningCardFactsByDefinitionId } from "@netgrid/cards/planning";
import type { GameState } from "@netgrid/shared";
import { expect, it } from "vitest";
import { RealEngineFixtureBuilder } from "../evaluation/real-engine-fixture-builder";
import { buildAiDecisionInput } from "../runtime/ai-decision-input";
import { releaseAiMatchRuntime } from "../runtime/match-runtime-memory";
import { validateCompetitionPriceReceipt } from "./corp-plan-comparison-explanation";
import { chooseAiAction } from "../ai-runtime-public-entrypoints";
import { lateCorpCampaignRezActions } from "../runtime/plan-first/corp";
import { simulationEngineRuntimeOptions } from "./engine-selection";
import { play, verifyReplay } from "./corp-fort.test-support";
import {
  corp,
  positions,
  fixture,
  diagnose,
  retainHandStock,
} from "./meister-money-clicks.test-support";

function drawOpportunityFixture() {
  const state = fixture(positions[0]);
  state.corp.credits = 13;
  const keep = state.corp.rd.filter((id) =>
    [493, 502].includes(state.cardInstances[id]!.definitionId),
  );
  expect(keep).toHaveLength(6);
  retainHandStock(state, keep);
  expect(validateGameState(state).ok).toBe(true);
  return state;
}

function currentStock(state: GameState) {
  return knownCorpRdDefinitionCounts(
    buildAiDecisionInput(state, "corp", {
      difficulty: "hard",
      ownDeckSnapshot: corp,
    }),
  );
}

it("Maestro selects an independently justified own-stock draw, hidden twins agree and the revealed card is replanned natively", () => {
  const first = drawOpportunityFixture();
  const second = structuredClone(first);
  const firstTop = first.corp.rd.find(
    (id) => first.cardInstances[id]!.definitionId === 502,
  )!;
  const secondTop = second.corp.rd.find(
    (id) => second.cardInstances[id]!.definitionId === 493,
  )!;
  first.corp.rd = [firstTop, ...first.corp.rd.filter((id) => id !== firstTop)];
  second.corp.rd = [
    secondTop,
    ...second.corp.rd.filter((id) => id !== secondTop),
  ];
  expect(
    Object.fromEntries(
      [...currentStock(first)!.entries()].filter(([, n]) => n > 0),
    ),
  ).toEqual({ 493: 3, 502: 3 });
  const twinInput = (state: GameState) =>
    buildAiDecisionInput(state, "corp", {
      difficulty: "hard",
      ownDeckSnapshot: corp,
    });
  expect(twinInput(first).playerView).toEqual(twinInput(second).playerView);
  expect(twinInput(first).legalActions).toEqual(twinInput(second).legalActions);
  expect(Object.fromEntries(currentStock(second)!)).toEqual(
    Object.fromEntries(currentStock(first)!),
  );
  const oldboy = diagnose(first, "Oldboy");
  expect(
    oldboy.summary.legal.find((a) => a.id === oldboy.summary.choice)?.type,
  ).toBe("gain_credit");
  const effects = [];
  for (const [initial, actualTop] of [
    [first, firstTop],
    [second, secondTop],
  ] as const) {
    const maestro = diagnose(initial, "Maestro");
    expect(
      maestro.summary.legal.find((a) => a.id === maestro.summary.choice)?.type,
    ).toBe("draw_card");
    expect(maestro.summary.owner).toBe("corp.hand_and_agenda_management");
    const choice = maestro.summary.probe.search!.strategicChoice!;
    const effect = choice.options[choice.selected]!.handEffect;
    expect(effect).toMatchObject({
      before: { stock: 6 },
      draw: {
        status: "observation",
        left: 5,
        clicks: 1,
        discards: 0,
        size: maestro.state.corp.hq.length,
        supply: { agendas: 0, payableIncome: 6 },
      },
    });
    effects.push(effect);
    expect(maestro.state.corp.hq).toContain(actualTop);
    expect(maestro.state.corp.credits).toBe(initial.corp.credits);
    expect(maestro.state.corp.clicks).toBe(1);
    const after = diagnose(maestro.state, "Maestro");
    const action = after.summary.legal.find(
      (a) => a.id === after.summary.choice,
    )!;
    expect(action).toMatchObject({ type: "play_operation", source: actualTop });
    expect(after.state.corp.credits - initial.corp.credits).toBe(
      initial.cardInstances[actualTop]!.definitionId === 502 ? 3 : 4,
    );
    verifyReplay(initial, after.state);
  }
  expect(effects[0]).toEqual(effects[1]);
});

it.each(["last_click", "full_hand", "reserve", "deck_end"] as const)(
  "keeps current money versus independent draw with %s",
  (mode) => {
    const state = drawOpportunityFixture();
    // Keep an inactive campaign immediately trashable without funding clicks.
    state.runner.credits = 12;
    if (mode === "last_click") state.corp.clicks = 1;
    if (mode === "full_hand")
      RealEngineFixtureBuilder.forState(state)
        .withCorpCardInHq(562)
        .withCorpCardInHq(567);
    if (mode === "reserve") state.corp.credits = 5;
    if (mode === "deck_end")
      for (const id of [...state.corp.rd].slice(1)) {
        removeFromAllZones(state, id);
        ensureSpecialZones(state).removedFromGame.push(id);
        Object.assign(state.cardInstances[id]!, {
          zone: {
            side: "special",
            zone: "removed_from_game",
            visibility: "public",
          },
          faceup: true,
          rezzed: false,
        });
      }
    expect(validateGameState(state).ok).toBe(true);
    const chosen = diagnose(state, "Maestro");
    expect(
      chosen.summary.legal.find((a) => a.id === chosen.summary.choice)?.type,
    ).toBe("gain_credit");
    expect(chosen.state.corp.credits).toBe(state.corp.credits + 1);
    expect(chosen.state.corp.clicks).toBe(state.corp.clicks - 1);
  },
);

it("preserves a real immediate winning score over the independent own-stock draw", () => {
  const state = drawOpportunityFixture();
  const agendas = state.specialZones!.removedFromGame.filter(
    (id) =>
      planningCardFactsByDefinitionId(state.cardInstances[id]!.definitionId)
        ?.type === "agenda",
  );
  const target = agendas[0]!;
  const targetDef = planningCardFactsByDefinitionId(
    state.cardInstances[target]!.definitionId,
  )!;
  let score = 0;
  for (const id of agendas.slice(1)) {
    if (score + targetDef.agendaPoints! >= state.agendaPointsToWin) break;
    const points = planningCardFactsByDefinitionId(
      state.cardInstances[id]!.definitionId,
    )!.agendaPoints!;
    if (score + points >= state.agendaPointsToWin) continue;
    removeFromAllZones(state, id);
    state.corp.scoreArea.push(id);
    Object.assign(state.cardInstances[id]!, {
      zone: { side: "corp", zone: "scoreArea" },
      faceup: true,
      rezzed: false,
      advancementCounters: 0,
    });
    score += points;
  }
  expect(score + targetDef.agendaPoints!).toBeGreaterThanOrEqual(
    state.agendaPointsToWin,
  );
  RealEngineFixtureBuilder.forState(state).withCorpRemoteRoot(
    "r1",
    targetDef.id,
    targetDef.advancementRequirement!,
  );
  expect(validateGameState(state).ok).toBe(true);
  const chosen = diagnose(state, "Maestro");
  expect(
    chosen.summary.legal.find((a) => a.id === chosen.summary.choice)?.type,
  ).toBe("score_agenda");
  expect(chosen.state.winner).toBe("corp");
});

// B: true consecutive native decisions, preserving the previous decision memory.
it.each([4, 7])(
  "reconsiders free Maestro residual credit clicks with carried plan memory (Runner $0)",
  (runnerCash) => {
    const initial = fixture(positions[2]);
    initial.runner.credits = runnerCash; // exact A comparison and separate cheap trash control
    releaseAiMatchRuntime(initial.matchId);
    try {
      let state = initial;
      let previousChoiceWasCredit = false;
      for (
        let click = 0;
        click < 5 &&
        state.corp.clicks > 0 &&
        state.timingPoint === "corp_action.main" &&
        !state.pendingChoice;
        click++
      ) {
        const result = diagnose(state, "Maestro", corp, true, true);
        if (runnerCash === 7 && click === 0) {
          const receipt = result.summary.probe.search!.strategicChoice!;
          expect(validateCompetitionPriceReceipt(receipt)).toMatchObject({
            partial: true,
            reason: "tie",
          });
          const missing = structuredClone(receipt);
          Reflect.deleteProperty(missing.competition!, "searchCoverage");
          expect(() => validateCompetitionPriceReceipt(missing)).toThrow(
            "corp_explanation:comparison_coverage",
          );
        }
        if (click > 0 && previousChoiceWasCredit) {
          const prior = result.summary.previousCommitment!;
          expect(prior).toBeDefined();
          const recipient = prior.phases[prior.cursor.phaseIndex]?.root;
          if (recipient?.moduleId === "corp.defend_servers") {
            expect(recipient.milestoneId).toBe("ice_installed_rez_ready");
            // An uncommitted defense is a recommendation on the next click.
            const comparison = result.summary.probe.search!.strategicChoice!;
            expect(comparison.block).toBeNull();
            expect(comparison.bindings[comparison.selected]!.action).toBe(
              result.summary.choice,
            );
            expect(comparison.options.some((o) => o.installation)).toBe(true);
            validateCompetitionPriceReceipt(comparison);
          } else {
            expect(recipient?.moduleId).toBe("corp.economy");
            expect(
              result.summary.probe.search?.strategicChoice?.block,
            ).not.toBe("retained");
          }
        }
        state = result.state;
        previousChoiceWasCredit =
          result.summary.legal.find((a) => a.id === result.summary.choice)
            ?.type === "gain_credit";
      }
    } finally {
      releaseAiMatchRuntime(initial.matchId);
    }
  },
);

// One additional non-income own card is legal stock, not an observed top.
it("prices mixed own stock and replans after a physically different hidden draw", () => {
  const first = drawOpportunityFixture();
  const other = first.specialZones!.removedFromGame.find(
    (id) =>
      planningCardFactsByDefinitionId(first.cardInstances[id]!.definitionId)
        ?.type === "ice",
  )!;
  removeFromAllZones(first, other);
  first.corp.rd.push(other);
  Object.assign(first.cardInstances[other]!, {
    zone: { side: "corp", zone: "rd" },
    faceup: false,
    rezzed: false,
  });
  const twin = structuredClone(first);
  const good = first.corp.rd.find(
    (id) => first.cardInstances[id]!.definitionId === 493,
  )!;
  first.corp.rd = [good, ...first.corp.rd.filter((id) => id !== good)];
  twin.corp.rd = [other, ...twin.corp.rd.filter((id) => id !== other)];
  const input = (state: GameState) =>
    buildAiDecisionInput(state, "corp", {
      difficulty: "hard",
      ownDeckSnapshot: corp,
    });
  expect(validateGameState(first).ok).toBe(true);
  expect(input(first).playerView).toEqual(input(twin).playerView);
  expect(input(first).legalActions).toEqual(input(twin).legalActions);
  const oldboy = diagnose(first, "Oldboy");
  expect(
    oldboy.summary.legal.find((a) => a.id === oldboy.summary.choice)?.type,
  ).toBe("gain_credit");
  for (const [state, top] of [
    [first, good],
    [twin, other],
  ] as const) {
    const result = diagnose(state, "Maestro");
    expect(
      result.summary.legal.find((a) => a.id === result.summary.choice)?.type,
    ).toBe("draw_card");
    const competition =
      result.summary.probe.search?.strategicChoice?.competition;
    expect(
      validateCompetitionPriceReceipt(
        result.summary.probe.search!.strategicChoice!,
      ),
    ).toMatchObject({ reason: "conditional_draw", partial: false });
    const choice = result.summary.probe.search!.strategicChoice!;
    expect(choice.options[choice.reference]!.funding?.kind).toBe(
      "remaining_capacity",
    );
    expect(
      choice.options[choice.selected]!.hand?.drawOpportunity,
    ).not.toHaveProperty("preference");
    expect(choice.bindings[choice.selected]!.action).toBe(
      result.summary.choice,
    );
    expect(competition).toMatchObject({
      stockIncome: {
        reference: choice.reference,
        index: choice.selected,
        baseline: 2,
        competingGain: 1,
        preferred: true,
      },
    });
    const tampered = structuredClone(choice);
    const proof = tampered.competition;
    if (!proof || !("stockIncome" in proof) || !proof.stockIncome)
      throw Error("Missing income comparison");
    proof.stockIncome.competingGain = 0;
    expect(() => validateCompetitionPriceReceipt(tampered)).toThrow(
      "corp_explanation:stock_income",
    );
    const noCoverage = structuredClone(
      result.summary.probe.search!.strategicChoice!,
    );
    Reflect.deleteProperty(noCoverage.competition!, "searchCoverage");
    expect(() => validateCompetitionPriceReceipt(noCoverage)).toThrow(
      "corp_explanation:comparison_coverage",
    );
    expect(competition).toMatchObject({
      reason: "conditional_draw",
      estimates: expect.arrayContaining([
        expect.objectContaining({
          index: expect.any(Number),
          draw: expect.objectContaining({
            status: "conditional_estimate",
            affordableCopies: 6,
            expectedTwoActionNet: { numerator: 22, denominator: 7 },
          }),
        }),
      ]),
    });
    expect(result.state.corp.hq).toContain(top);
    expect(result.state.corp.credits).toBe(state.corp.credits);
    const follow = diagnose(result.state, "Maestro");
    if (top === good) {
      expect(
        follow.summary.legal.find((a) => a.id === follow.summary.choice)
          ?.source,
      ).toBe(good);
      expect(follow.state.corp.credits).toBe(state.corp.credits + 4);
    } else {
      expect(
        follow.summary.legal.find((a) => a.id === follow.summary.choice)?.type,
      ).toBe("gain_credit");
      expect(follow.state.corp.credits).toBe(state.corp.credits + 1);
    }
    verifyReplay(state, follow.state);
  }
});

it("compares the free draw even when basic credits are the only measured end", () => {
  const state = drawOpportunityFixture();
  const income = [...state.corp.rd];
  const board = RealEngineFixtureBuilder.forState(state);
  board.withCorpCardInHq(578).withCorpHqSize(0);
  retainHandStock(state, income);
  expect(validateGameState(state).ok).toBe(true);
  const result = diagnose(state, "Maestro");
  const choice = result.summary.probe.search!.strategicChoice!;
  validateCompetitionPriceReceipt(choice);
  expect(choice.competition).toMatchObject({
    rows: null,
    reason: "conditional_draw",
    stockIncome: {
      index: choice.selected,
      expectedTwoActionNet: { numerator: 21, denominator: 6 },
      competingGain: 0,
      preferred: true,
    },
  });
  expect(result.summary.owner).toBe("corp.hand_and_agenda_management");
  expect(result.state.corp.hq).toHaveLength(1);
  expect(result.state.corp.credits).toBe(state.corp.credits);
});

// With the campaign still attractive, beating cash alone is insufficient.
// 3×4 + 3×3 + 2×1 = 23. At equal board price the campaign offers +1.
// With only 2×4 + 3×3 + 1×1 = 18, the draw merely ties that offer.
it.each([
  { fours: 3, misses: 2, numerator: 23, denominator: 8 },
  { fours: 2, misses: 1, numerator: 18, denominator: 6 },
])(
  "compares income from the same free clicks with the campaign ($numerator/$denominator)",
  ({ fours, misses, numerator, denominator }) => {
    const state = fixture(positions[0]);
    state.corp.credits = 13;
    const byDefinition = (id: number) =>
      state.corp.rd.filter(
        (key) => state.cardInstances[key]!.definitionId === id,
      );
    const ice = state.corp.rd.filter(
      (key) =>
        planningCardFactsByDefinitionId(state.cardInstances[key]!.definitionId)
          ?.type === "ice",
    );
    retainHandStock(state, [
      ...byDefinition(493).slice(0, fours),
      ...byDefinition(502),
      ...ice.slice(0, misses),
    ]);
    expect(validateGameState(state).ok).toBe(true);
    expect(state.corp.rd).toHaveLength(denominator);
    const oldboy = diagnose(state, "Oldboy");
    expect(
      oldboy.summary.legal.find((a) => a.id === oldboy.summary.choice)?.type,
    ).toBe("gain_credit");
    for (const reverse of [false, true]) {
      const result = diagnose(state, "Maestro", corp, true, false, reverse);
      const choice = result.summary.probe.search!.strategicChoice!;
      validateCompetitionPriceReceipt(choice);
      expect(choice.competition).toMatchObject({
        stockIncome: {
          expectedTwoActionNet: { numerator, denominator },
          baseline: 2,
          competingGain: 1,
          preferred: false,
        },
        economicTie: { selected: choice.selected },
      });
      const action = result.summary.legal.find(
        (a) => a.id === result.summary.choice,
      )!;
      expect(action).toMatchObject({
        type: "install_card",
        definition: 523,
        target: "new_remote",
      });
      expect(result.summary.owner).toBe("corp.economy");
      expect(
        result.state.corp.servers.some((s) => s.root.includes(action.source!)),
      ).toBe(true);
      expect(result.state.corp.credits).toBe(state.corp.credits);
      verifyReplay(state, result.state);
    }
    // With the same hand facts and a cheaper Runner response the conditional
    // campaign advantage disappears. The independent draw now beats cash.
    state.runner.credits = 12;
    const exposed = diagnose(state, "Maestro");
    const receipt = exposed.summary.probe.search!.strategicChoice!;
    validateCompetitionPriceReceipt(receipt);
    expect(receipt.competition).toMatchObject({
      reason: "conditional_draw",
      stockIncome: {
        expectedTwoActionNet: { numerator, denominator },
        competingGain: 0,
        preferred: true,
      },
    });
    expect(exposed.summary.owner).toBe("corp.hand_and_agenda_management");
    expect(exposed.state.corp.rd).toHaveLength(denominator - 1);
    verifyReplay(state, exposed.state);
  },
);

function campaignDrawFixture(misses: number, runner: number) {
  const state = fixture(positions[0]);
  state.corp.credits = 6;
  state.runner.credits = runner;
  const income = state.corp.rd.filter((id) =>
    [493, 502].includes(state.cardInstances[id]!.definitionId),
  );
  const ice = state.corp.rd.filter((id) =>
    planningCardFactsByDefinitionId(state.cardInstances[id]!.definitionId)
      ?.type === "ice",
  );
  retainHandStock(state, [...income, ...ice.slice(0, misses)]);
  expect(validateGameState(state).ok).toBe(true);
  return state;
}

it("rechecks the funded campaign at the late window after actual Runner spending", () => {
  const state = campaignDrawFixture(2, 6);
  releaseAiMatchRuntime(state.matchId);
  try {
    const first = diagnose(state, "Maestro", corp, true, true, false, true);
    const action = first.summary.legal.find((a) => a.id === first.summary.choice);
    expect(action).toMatchObject({ type: "install_card", definition: 523 });
    const next = diagnose(first.state, "Maestro", corp, true, true, false, true);
    expect(next.state.corp.credits).toBe(7);
    // Paying for the rez is a fresh reaction. Replay both Runner replies
    // from the same unactivated installation, without forcing a rez.
    const end = diagnose(next.state, "Maestro", corp, true, true, false, true);
    expect(end.state.activeSide).toBe("runner");
    for (const spend of [false, true]) {
      let late = end.state;
      for (let i = 0; i < 4; i++) {
        const move = getLegalActions(late, "runner").find((a) =>
          spend && i === 0
            ? a.type === "install_card" &&
              late.cardInstances[a.source!]!.definitionId === 341
            : a.type === "draw_card",
        )!;
        late = play(late, move);
      }
      expect(late.runner.credits).toBe(spend ? 2 : 6);
      const input = buildAiDecisionInput(late, "corp", {
        difficulty: "hard",
        ownDeckSnapshot: corp,
        profileId: "corp-maestro-v0.1-hard",
      });
      const rez = getLegalActions(late, "corp").find(
        (a) => a.type === "rez_card" && a.source === action!.source,
      )!;
      expect(lateCorpCampaignRezActions(input).includes(rez.actionId)).toBe(spend);
      if (spend) {
        const decision = chooseAiAction(input, simulationEngineRuntimeOptions(late, "corp"));
        expect(decision.fallbackUsed || decision.timeoutUsed).toBe(false);
        expect(decision.actionId).toBe(rez.actionId);
        late = play(late, rez);
      }
      expect(late.corp.credits).toBe(spend ? 1 : 7);
      expect(late.cardInstances[action!.source!]!.rezzed).toBe(spend);
      verifyReplay(state, late);
    }
  } finally {
    releaseAiMatchRuntime(state.matchId);
  }
});

it.each([
  { misses: 2, runner: 6, numerator: 23, gain: 1, draw: false },
  { misses: 1, runner: 6, numerator: 22, gain: 1, draw: true },
  { misses: 2, runner: 12, numerator: 23, gain: 0, draw: true },
])(
  "weighs a campaign funded on click two against the draw ($misses misses, $runner Runner)",
  ({ misses, runner, numerator, gain, draw }) => {
    const state = campaignDrawFixture(misses, runner);
    releaseAiMatchRuntime(state.matchId);
    try {
      const first = diagnose(state, "Maestro", corp, true, true, false, true);
      const choice = first.summary.probe.search!.strategicChoice!;
      validateCompetitionPriceReceipt(choice);
      expect(choice.competition).toMatchObject({
        stockIncome: {
          expectedTwoActionNet: { numerator, denominator: 6 + misses },
          competingGain: gain,
          preferred: draw,
        },
      });
      const action = first.summary.legal.find((a) => a.id === first.summary.choice);
      expect(action).toMatchObject(
        draw ? { type: "draw_card" } : { type: "install_card", definition: 523 },
      );
      const next = diagnose(first.state, "Maestro", corp, true, true, false, true);
      expect(next.state.corp.hq).toHaveLength(draw ? 4 : 2);
      expect(next.state.corp.credits).toBe(7);
      expect(next.state.corp.clicks).toBe(0);
      verifyReplay(state, next.state);
    } finally {
      releaseAiMatchRuntime(state.matchId);
    }
  },
);

it("compares the same first measured paths in reversed legal-offer order within the shared budget", () => {
  const state = fixture(positions[2]);
  const a = diagnose(state, "Maestro"),
    b = diagnose(state, "Maestro", corp, true, false, true);
  expect(b.summary.choice).toBe(a.summary.choice);
  expect(b.summary.after).toEqual(a.summary.after);
  const compare = (r: typeof a) =>
    r.summary.probe.search?.strategicChoice?.competition;
  const first = compare(a),
    second = compare(b);
  if (
    !first ||
    !second ||
    !("searchCoverage" in first) ||
    !("searchCoverage" in second)
  )
    throw Error("Missing fair comparison evidence");
  expect(
    first.searchCoverage?.reduce((n, x) => n + x.visits, 0),
  ).toBeLessThanOrEqual(Math.max(24, first.searchCoverage!.length * 4));
  expect(first.searchCoverage?.filter((x) => x.firstMeasured)).toHaveLength(
    a.summary.legal.filter(
      (a) => a.type !== "end_turn" && a.type !== "draw_card",
    ).length,
  );
  expect(first.comparisonScope).toBe("first_measured_paths");
  const receipt = a.summary.probe.search!.strategicChoice!;
  expect(validateCompetitionPriceReceipt(receipt)).toMatchObject({
    partial: true,
    economicTie: { reason: "conditional_net_credit_advantage_on_equal_board" },
  });
  const wrong = structuredClone(receipt);
  if (
    wrong.competition &&
    "economicTie" in wrong.competition &&
    wrong.competition.economicTie
  )
    wrong.competition.economicTie.selected = -1;
  expect(() => validateCompetitionPriceReceipt(wrong)).toThrow(
    "corp_explanation:economic_tie",
  );
  const missing = structuredClone(receipt);
  Reflect.deleteProperty(missing.competition!, "searchCoverage");
  expect(() => validateCompetitionPriceReceipt(missing)).toThrow(
    "corp_explanation:comparison_coverage",
  );
  const tampered = structuredClone(receipt);
  if (tampered.competition && "estimates" in tampered.competition) {
    const row = tampered.competition.estimates?.find((e) => e.draw);
    if (!row?.draw) throw Error("Missing draw estimate");
    // Replace the receipt's copy without mutating its shared original offer
    // fact (structuredClone preserves aliases before serialization).
    row.draw = {
      ...row.draw,
      expectedTwoActionNet: { numerator: 999, denominator: 1 },
    };
  }
  expect(() => validateCompetitionPriceReceipt(tampered)).toThrow(
    "corp_explanation:comparison_coverage",
  );

  expect(second.searchCoverage).toEqual(first.searchCoverage);
  expect(second?.rows).toEqual(first?.rows);
  expect(second.estimates).toEqual(first.estimates);
});

it("prefers the known credit when mixed lawful stock has insufficient income density", () => {
  const state = drawOpportunityFixture();
  const others = state
    .specialZones!.removedFromGame.filter(
      (id) =>
        planningCardFactsByDefinitionId(state.cardInstances[id]!.definitionId)
          ?.type === "ice",
    )
    .slice(0, 12);
  expect(others).toHaveLength(12);
  for (const id of others) {
    removeFromAllZones(state, id);
    state.corp.rd.push(id);
    Object.assign(state.cardInstances[id]!, {
      zone: { side: "corp", zone: "rd" },
      faceup: false,
      rezzed: false,
    });
  }
  expect(validateGameState(state).ok).toBe(true);
  // The same stock still favors the campaign if trashing it costs a funding click.
  expect(state.runner.credits).toBe(6);
  const campaignSource = state.corp.hq.find(
    (id) => state.cardInstances[id]!.definitionId === 523,
  )!;
  const campaign = diagnose(state, "Maestro");
  expect(
    campaign.summary.legal.find((a) => a.id === campaign.summary.choice),
  ).toMatchObject({
    type: "install_card",
    source: campaignSource,
    definition: 523,
    target: "new_remote",
  });
  const remote = campaign.state.corp.servers.find((server) =>
    server.root.includes(campaignSource),
  )!;
  expect(remote).toBeDefined();
  expect(state.corp.servers.some((server) => server.id === remote.id)).toBe(
    false,
  );
  expect(campaign.state.cardInstances[campaignSource]).toMatchObject({
    rezzed: false,
    faceup: false,
  });
  expect(campaign.state.corp.hq).not.toContain(campaignSource);
  expect(campaign.state.corp.credits).toBe(state.corp.credits);
  expect(campaign.state.corp.clicks).toBe(state.corp.clicks - 1);
  expect(
    campaign.summary.probe.search?.strategicChoice?.competition,
  ).toMatchObject({
    economicTie: { reason: "conditional_net_credit_advantage_on_equal_board" },
  });
  state.runner.credits = 12;
  const chosen = diagnose(state, "Maestro");
  expect(
    chosen.summary.legal.find((a) => a.id === chosen.summary.choice)?.type,
  ).toBe("gain_credit");
  expect(chosen.state.corp.clicks).toBe(state.corp.clicks - 1);
  expect(
    chosen.summary.probe.search?.strategicChoice?.competition,
  ).toMatchObject({
    estimates: expect.arrayContaining([
      expect.objectContaining({
        index: expect.any(Number),
        draw: expect.objectContaining({
          status: "conditional_estimate",
          affordableCopies: 6,
          expectedTwoActionNet: { numerator: 33, denominator: 18 },
        }),
      }),
    ]),
  });
  expect(chosen.state.corp.credits).toBe(state.corp.credits + 1);
});

it("uses the current HQ access quote and stock-point bounds without seeing an agenda on top", () => {
  const first = fixture(positions[0]);
  const twin = structuredClone(first);
  const agenda = first.corp.rd.find(
    (id) =>
      planningCardFactsByDefinitionId(first.cardInstances[id]!.definitionId)
        ?.type === "agenda",
  )!;
  const other = first.corp.rd.find(
    (id) =>
      planningCardFactsByDefinitionId(first.cardInstances[id]!.definitionId)
        ?.type !== "agenda",
  )!;
  first.corp.rd = [agenda, ...first.corp.rd.filter((id) => id !== agenda)];
  twin.corp.rd = [other, ...twin.corp.rd.filter((id) => id !== other)];
  const input = (state: GameState) =>
    buildAiDecisionInput(state, "corp", {
      difficulty: "hard",
      ownDeckSnapshot: corp,
    });
  expect(input(first).playerView).toEqual(input(twin).playerView);
  expect(input(first).legalActions).toEqual(input(twin).legalActions);
  const a = diagnose(first, "Maestro"),
    b = diagnose(twin, "Maestro");
  expect(
    a.summary.legal.find((offer) => offer.id === a.summary.choice)?.type,
  ).toBe("gain_credit");
  expect(
    b.summary.legal.find((offer) => offer.id === b.summary.choice)?.type,
  ).toBe("gain_credit");
  const estimate = (r: typeof a) => {
    const c = r.summary.probe.search?.strategicChoice?.competition;
    if (!c || !("estimates" in c)) throw Error("Missing draw estimate");
    return c.estimates?.find((e) => e.draw)?.draw;
  };
  expect(estimate(a)).toEqual(estimate(b));
  expect(estimate(a)).toMatchObject({
    status: "unpriced",
    reason: "hq_agenda_exposure_unpriced",
    hqRisk: {
      currentHqAccessCount: 1,
      currentConditionalExposure: { expectedPoints: 0, maximumPoints: 0 },
      futureAccessRequiresRequote: true,
      stock: {
        agendaDrawFrequency: { numerator: 7, denominator: 46 },
        addedPointsIfStolenUpper: { numerator: 22, denominator: 46 },
        maximumAddedPoints: 4,
      },
      fixedCountScenario: {
        before: { numerator: 0, denominator: 3 },
        after: { numerator: 22, denominator: 184 },
      },
    },
  });
});

// C: same lawful mixed stock, actual active HQ protection differs. No top
// identity is supplied to the decision; the native draw reveals it afterwards.
it("draws mixed stock containing an agenda only behind a proved visible HQ stop", () => {
  const first = drawOpportunityFixture();
  const agenda = first.specialZones!.removedFromGame.find((id) => {
    const f = planningCardFactsByDefinitionId(
      first.cardInstances[id]!.definitionId,
    );
    return (
      f?.type === "agenda" && (f.agendaPoints ?? 99) < first.agendaPointsToWin
    );
  })!;
  expect(agenda).toBeDefined();
  removeFromAllZones(first, agenda);
  first.corp.rd.push(agenda);
  Object.assign(first.cardInstances[agenda]!, {
    zone: { side: "corp", zone: "rd" },
    faceup: false,
    rezzed: false,
  });
  const hqIce = first.corp.servers.find((s) => s.id === "hq")!.ice[0]!;
  Object.assign(first.cardInstances[hqIce]!, { faceup: true, rezzed: true });
  const twin = structuredClone(first),
    exposed = structuredClone(first);
  const good = first.corp.rd.find(
    (id) => first.cardInstances[id]!.definitionId === 493,
  )!;
  first.corp.rd = [good, ...first.corp.rd.filter((id) => id !== good)];
  twin.corp.rd = [agenda, ...twin.corp.rd.filter((id) => id !== agenda)];
  Object.assign(exposed.cardInstances[hqIce]!, {
    faceup: false,
    rezzed: false,
  });
  const input = (state: GameState) =>
    buildAiDecisionInput(state, "corp", {
      difficulty: "hard",
      ownDeckSnapshot: corp,
    });
  expect(input(first).playerView).toEqual(input(twin).playerView);
  expect(input(first).legalActions).toEqual(input(twin).legalActions);
  for (const [state, top] of [
    [first, good],
    [twin, agenda],
  ] as const) {
    expect(validateGameState(state).ok).toBe(true);
    const result = diagnose(state, "Maestro");
    expect(
      result.summary.probe.search?.strategicChoice?.competition,
    ).toMatchObject({
      estimates: expect.arrayContaining([
        expect.objectContaining({
          draw: expect.objectContaining({
            status: "conditional_estimate",
            affordableCopies: 6,
            hqRisk: expect.objectContaining({
              safeAgendaDraw: true,
              visibleAccess: { numerator: 0, denominator: 1 },
            }),
          }),
        }),
      ]),
    });
    expect(
      result.summary.legal.find((a) => a.id === result.summary.choice)?.type,
    ).toBe("draw_card");
    expect(result.state.corp.hq).toContain(top);
    const continued = diagnose(result.state, "Maestro");
    expect(continued.summary.before.hash).toBe(result.summary.after.hash);
    verifyReplay(state, continued.state);
  }
  const no = diagnose(exposed, "Maestro");
  expect(
    no.summary.legal.find((a) => a.id === no.summary.choice)!.type,
  ).not.toBe("draw_card");
  expect(no.summary.probe.search?.strategicChoice?.competition).toMatchObject({
    estimates: expect.arrayContaining([
      expect.objectContaining({
        draw: expect.objectContaining({
          status: "unpriced",
          reason: "hq_agenda_exposure_unpriced",
        }),
      }),
    ]),
  });
});
