import { expect, it } from "vitest";
import { buildActionSemanticCandidates } from "../action-semantic-candidate";
import { corpGlobalIceSupportAssetInstallSignal } from "../corp/defense/defense-install-discovery";
import { buildAiDecisionInput } from "../runtime/ai-decision-input";
import { corpMissingConcreteDefenseDrawNeed } from "../runtime/corp-economy/corp-defensive-draw";
import { assessGlobalDefenseEntrance } from "../corp/defense/corp-defense-domain-signals";
import { allocateCorpCentralDefenseFromAiFacts } from "../corp/defense/corp-central-defense-facts-adapter";
import { createCorpTurnForecast, getLegalActions, validateGameState } from "@netgrid/engine";
import { removeFromAllZones } from "../../../engine/src/game/state/zone-mutation";
import {
  installRunnerHardwareForTest,
  installRunnerProgramCopyForTest,
} from "../../../engine/src/test-fixtures/mechanic-smoke-fixtures";
import { RealEngineFixtureBuilder } from "../evaluation/real-engine-fixture-builder";
import { releaseAiMatchRuntime } from "../runtime/match-runtime-memory";
import {
  campaignOpening,
  passRunnerAndDraw,
  chooseRunDefense,
  corp,
  diagnose,
} from "./meister-money-clicks.test-support";
import { play, read, verifyReplay } from "./corp-fort.test-support";
import { placementTie } from "./corp-plan-ranking";
import { priceIceSearch, profitableIceSearch } from "./corp-ice-search";
import { validateCompetitionPriceReceipt } from "./corp-plan-comparison-explanation";

// Synthetic visible forks. The opponent's hand and deck order are independent.
function mixedHand(
  stage: "early" | "late" | "oldboy",
  breaker = true,
  layer?: "wall" | "corridor",
) {
  const state = campaignOpening();
  const old = stage === "oldboy";
  state.matchId = "meister-mixed-" + stage;
  state.turnSerial = state.corpDevelopment.turnSerial = old ? 18 : 28;
  state.corp.clicks = old ? 2 : stage === "early" ? 3 : 1;
  const b = RealEngineFixtureBuilder.forState(state)
    .withCorpHqSize(0)
    .withCorpCredits(old ? 5 : stage === "early" ? 21 : 20)
    .withRunnerCredits(old ? 1 : 11);
  function take(def: number) {
    const id = state.corp.rd.find(
      (i) => state.cardInstances[i]!.definitionId === def,
    )!;
    expect(id, String(def)).toBeDefined();
    removeFromAllZones(state, id);
    return id;
  }
  function addIceCopy(def: number, site: "hq" | "r1" | "rd") {
    const id = take(def);
    state.corp.servers.find((s) => s.id === site)!.ice.push(id);
    Object.assign(state.cardInstances[id]!, {
      zone: { side: "corp", zone: "serverIce", serverId: site },
      faceup: false,
      rezzed: false,
    });
  }
  for (const def of old ? [427, 405] : [432]) {
    const id = take(def);
    state.runner.scoreArea.push(id);
    Object.assign(state.cardInstances[id]!, {
      controller: "runner",
      zone: { side: "runner", zone: "scoreArea" },
      faceup: true,
      rezzed: true,
    });
  }
  for (const def of old ? [141, 226] : breaker ? [141, 283, 283] : [283, 283]) {
    const id = installRunnerProgramCopyForTest(state, def);
    if (def === 283) state.cardInstances[id]!.counters = { bit: 2 };
  }
  for (const def of [341, 336, 351]) {
    const id = installRunnerHardwareForTest(state, def);
    if (def === 336) state.cardInstances[id]!.counters = { bit: 1 };
  }
  if (old) {
    b.withRezzedCorpIceOnServer("hq", 451)
      .withRezzedCorpIceOnServer("rd", 491)
      .withCorpIceOnServer("rd", 457)
      .withCorpIceOnServer("r1", 444);
  } else {
    const active = { faceup: true, rezzed: true };
    b.withRunnerResourceInstalled(390, { bit: 12 })
      .withRezzedCorpIceOnServer("hq", 450)
      .withCorpRemoteRoot("hq", 562, 0, active)
      .withCorpRemoteRoot("hq", 572, 0, active)
      .withRezzedCorpIceOnServer("rd", 477)
      .withCorpIceOnServer("rd", 444)
      .withCorpIceOnServer("rd", 449)
      .withCorpIceOnServer("archives", 457)
      .withCorpIceOnServer("r1", 491)
      .withCorpIceOnServer("r2", 490)
      .withCorpRemoteRoot("r2", 523);
    for (const def of [450, 477, 475]) addIceCopy(def, "hq");
    if (stage === "late" || layer)
      addIceCopy(layer === "corridor" ? 451 : 491, "r1");
  }
  for (const def of old
    ? [431, 572, 475, 477, 451, 529]
    : [427, 405, 494, 541, 523, stage === "late" || layer ? 529 : 491]) {
    const id = take(def);
    state.corp.hq.push(id);
    Object.assign(state.cardInstances[id]!, {
      zone: { side: "corp", zone: "hq" },
      faceup: false,
      rezzed: false,
    });
  }
  expect(validateGameState(state).errors).toEqual([]);
  return state;
}

it.each([6, 7])(
  "checks the whole HQ defense after three legal income clicks from %i",
  (cash) => {
    const start = mixedHand("early");
    start.corp.credits = cash;
    const input = buildAiDecisionInput(start, "corp", {
      difficulty: "hard",
      profileId: "corp-maestro-v0.1-hard",
      ownDeckSnapshot: corp,
    });
    const allocation = allocateCorpCentralDefenseFromAiFacts({ input });
    expect(allocation).toMatchObject({
      status: "known",
      selectedServerId: "hq",
    });
    const draw = input.legalActions.find((a) => a.type === "draw_card")!;
    const need = corpMissingConcreteDefenseDrawNeed(
      input,
      draw,
      undefined,
      allocation,
      {
        knowledge: "known",
        disposition: "effect_missing",
      },
    );
    let end = start;
    for (let i = 0; i < 3; i++)
      end = play(end, read(end, "corp", "gain_credit"));
    verifyReplay(start, end);
    const hq = input.playerView.servers.find((s) => s.id === "hq")!;
    const payment = { credits: end.corp.credits, clicks: 0 };
    expect(payment.credits).toBe(cash + 3);
    const combined = assessGlobalDefenseEntrance(input, hq, payment);
    expect(combined).toMatchObject({
      knowledge: "known",
      fundedProtection: cash === 7,
    });
    if (cash === 7) {
      expect(combined).toMatchObject({ totalSelectedRezCost: 10 });
      for (const layer of hq.ice.filter((i) => !i.rezzed))
        expect(
          assessGlobalDefenseEntrance(input, hq, payment, {
            eligibleRezSources: new Set([layer.instanceId]),
          }),
        ).toMatchObject({ knowledge: "known", fundedProtection: false });
      expect(need).toBeUndefined();
    } else expect(need?.serverId).toBe("hq");
  },
);

it.each(["early", "late"] as const)(
  "prices the funded nonwinning steal in a mixed hand (%s)",
  (stage) => {
    const start = mixedHand(stage);
    const { summary: s, state } = diagnose(start, "Maestro");
    const c = s.probe.search!.strategicChoice!;
    const { rows } = validateCompetitionPriceReceipt(c);
    function quote(def: number, target = "r1") {
      const move = s.legal.find(
        (a) => a.definition === def && a.target === target,
      )!;
      return c.actionReviews!.find((r) => r.action === move.id)!;
    }
    const safe = quote(405);
    expect(safe.reason).toBe("priced");
    const row = rows!.find((r) => safe.slots.includes(r.index))!;
    expect(row.contested).toMatchObject({
      next: stage === "early",
      funded: true,
      theftWins: false,
    });
    expect(row.attack.terminal).toBe(true);
    // Neither the exposed sibling nor its other site may inherit the
    // contested conversion. Removing the active source still has no price.
    for (const def of [405, 427]) {
      const installed = quote(def);
      const built = quote(def, "new_remote");
      expect(installed.reason).toBe("priced");
      expect(built.reason).toBe("priced");
      const at = (slots: number[]) =>
        rows!.find((r) => slots.includes(r.index))!;
      expect(at(built.slots).total).toBe(at(installed.slots).total);
      expect(at(built.slots).attack.terminal).toBe(true);
      expect(quote(def, "r2").reason).toBe("unpriced_asset_loss");
    }
    const sibling = rows!.find((r) => quote(427).slots.includes(r.index))!;
    expect(sibling.attack.terminal).toBe(true);
    expect(sibling.contested).toBeUndefined();
    expect(c.block).toBeNull();
    if (stage === "early") {
      expect(c.options[row.index]!.outlook!.steps.map((x) => x.type)).toEqual([
        "install_card",
        "advance_card",
        "advance_card",
      ]);
      expect(s.legal.find((a) => a.id === s.choice)).toMatchObject({
        type: "install_card",
        definition: 491,
        target: "hq",
      });
      const draw = s.legal.find((a) => a.type === "draw_card")!;
      expect(c.actionReviews!.find((r) => r.action === draw.id)?.reason).toBe(
        "conditional_value",
      );
      const receipt = c.competition!;
      if (!("iceSearch" in receipt) || !receipt.iceSearch)
        throw Error("missing search price");
      const search = receipt.iceSearch;
      const { terms, estimate } = search;
      expect(terms).toMatchObject({
        stock: 32,
        agendas: 4,
        ice: 7,
        free: 9,
        installFloor: 4,
      });
      expect(estimate).toMatchObject({
        affordable: 0,
        effective: 3,
        benefit: 0,
        chance: 0,
        discards: 1,
      });
      expect(estimate.value).toBeCloseTo(-709.1125);
      expect(row.total).toBeGreaterThan(estimate.value!);
      expect(row.total).toBe(-705);
      expect(rows!.find((r) => r.index === c.selected)?.total).toBe(-700.125);
      expect(priceIceSearch({ ...terms, free: 10 })).toMatchObject({
        affordable: 2,
        chance: 2 / 32,
      });
      expect(priceIceSearch({ ...terms, free: 18 })).toMatchObject({
        affordable: 3,
        chance: 3 / 32,
        benefit: 2.5,
      });
      // More capital alone does not let a draw replace a better plan.
      const favorable = {
        ...terms,
        site: "rd" as const,
        hand: 4,
        free: 18,
        hqAccess: 0,
      };
      const leader = [
        { index: terms.anchor, total: terms.value, attack: { terminal: true } },
      ];
      const quote = {
        ...receipt.iceSearch,
        terms: favorable,
        estimate: priceIceSearch(favorable),
      };
      expect(profitableIceSearch(quote, [terms.anchor], leader)).toBe(true);
      expect(
        profitableIceSearch(
          quote,
          [terms.anchor],
          [{ ...leader[0]!, schedule: { kind: "next" } }],
        ),
      ).toBe(false);
      expect(
        profitableIceSearch(receipt.iceSearch, [terms.anchor], leader),
      ).toBe(false);
      const room = priceIceSearch({ ...terms, hand: 4 });
      expect(room.discards).toBe(0);
      expect(room.drawCost).toBeCloseTo(estimate.drawCost - 5);
      expect(() =>
        validateCompetitionPriceReceipt({
          ...c,
          competition: {
            ...receipt,
            iceSearch: {
              ...search,
              estimate: { ...estimate, affordable: 7 },
            },
          },
        }),
      ).toThrow("corp_explanation:ice_search");
      expect(row.attack.exposure).toBe(3.625);
      expect(row.components).toMatchObject({
        exposure: -39,
        threat: -238,
        timing: 7,
        potential: 3,
      });
    }
    if (stage === "late") {
      const sites = rows!.filter((r) => r.placement?.effort.trashCredits === 1);
      const exposed = sites.find((r) => r.placement!.server !== "r1")!;
      const guarded = sites.find((r) => r.placement!.server === "r1")!;
      expect(guarded.total).toBe(exposed.total);
      expect(guarded.placement).toMatchObject({
        reserved: false,
        removal: {
          funded: { cashSpent: 0 },
          afterActivation: { cashSpent: 2, rez: 2, netCostIfTrashed: 3 },
        },
      });
      expect(placementTie(sites, exposed)).toMatchObject({
        selected: guarded.index,
        comparisons: [{ criterion: "activated_break", delta: 2 }],
      });
      expect(s.legal.find((a) => a.id === s.choice)).toMatchObject({
        definition: 523,
        target: "new_remote",
      });
      const short = sites.map((r) =>
        r === guarded
          ? {
              ...r,
              placement: {
                ...guarded.placement!,
                supportRisk: {
                  ...guarded.placement!.supportRisk!,
                  freeAfterDefense: 1,
                },
              },
            }
          : r,
      );
      expect(placementTie(short, exposed)).toBeUndefined();
      expect(guarded.total).toBeGreaterThan(row.total);
    }
    verifyReplay(start, state);
  },
);

it.each([false, true])(
  "funds the same defense with an extra credit against a generic HQ search (reverse %s)",
  (reverse) => {
    const start = mixedHand("early");
    start.corp.credits = 6;
    const { summary: s, state } = diagnose(
      start,
      "Maestro",
      corp,
      true,
      false,
      reverse,
    );
    const c = s.probe.search!.strategicChoice!;
    const { reason } = validateCompetitionPriceReceipt(c);
    expect(reason).toBe("change");
    expect(c.competition).toMatchObject({
      measuredSearch: "hq",
      iceSearch: {
        index: c.reference,
        estimate: { preservesReserve: true, affordable: 0, chance: 0 },
      },
    });
    // The private turn forecast can now resolve the mandatory discard.
    // Taking all three credits preserves the same rez and one more credit.
    expect(s.legal.find((a) => a.id === s.choice)?.type).toBe("gain_credit");
    const result = c.options[c.selected]!.outlook!;
    expect(result.steps.map((step) => step.type)).toEqual([
      "gain_credit",
      "gain_credit",
      "gain_credit",
    ]);
    expect(result.after.attack?.rez).toBe(8);
    const rows = c.competition!.rows!;
    const winner = rows.find((r) => r.index === c.selected)!;
    const remote = rows.filter((r) => {
      const action = s.legal.find((a) => a.id === c.bindings[r.index]!.action);
      return action?.target === "r1" && r.demand?.free === 0;
    });
    expect(remote.length).toBeGreaterThan(0);
    expect(winner.demand?.free).toBe(1);
    expect(winner.total - Math.max(...remote.map((r) => r.total))).toBe(1);
    let end = state;
    for (let i = 0; i < 2; i++)
      end = play(end, read(end, "corp", "gain_credit"));
    expect(end.corp.credits).toBe(9);
    verifyReplay(start, end);
  },
);

it("commits two developments when the visible wall breaker is absent", () => {
  const start = mixedHand("early", false);
  releaseAiMatchRuntime(start.matchId);
  try {
    let state = start;
    const steps = [];
    for (let i = 0; i < 4; i++) {
      const result = diagnose(state, "Maestro", corp, true, true);
      const s = result.summary;
      const c = s.probe.search!.strategicChoice!;
      if (c.competition) validateCompetitionPriceReceipt(c);
      const action = s.legal.find((a) => a.id === s.choice)!;
      steps.push([action.type, action.definition]);
      state = result.state;
    }
    expect(steps).toEqual([
      ["rez_card", 523],
      ["install_card", 427],
      ["advance_card", 427],
      ["advance_card", 427],
    ]);
    const agenda = state.corp.servers.find((s) => s.id === "r1")!.root[0]!;
    expect(state.cardInstances[agenda]).toMatchObject({
      definitionId: 427,
      advancementCounters: 2,
    });
    verifyReplay(start, state);
  } finally {
    releaseAiMatchRuntime(start.matchId);
  }
});

it.each([true, false])(
  "executes both protected markers against a competing P2 search (memory %s)",
  (carry) => {
    const start = mixedHand("early", true, "corridor");
    start.corp.credits = 23;
    releaseAiMatchRuntime(start.matchId);
    try {
      let state = start;
      const agenda = start.corp.hq.find(
        (i) => start.cardInstances[i]!.definitionId === 427,
      )!;
      const steps = ["install_card", "advance_card", "advance_card"];
      for (let i = 0; i < 3; i++) {
        const result = diagnose(state, "Maestro", corp, true, carry);
        const s = result.summary;
        const c = s.probe.search!.strategicChoice!;
        validateCompetitionPriceReceipt(c);
        expect(s.legal.find((a) => a.id === s.choice)).toMatchObject({
          type: steps[i],
          source: agenda,
        });
        expect(
          c.options[c.selected]!.outlook!.steps.map((a) => a.type),
        ).toEqual(steps.slice(i));
        if (i === 1) {
          expect(
            s.legal.find((a) => a.id === c.bindings[c.reference]!.action)?.type,
          ).toBe("draw_card");
          expect(
            c.competition!.rows!.find((r) => r.index === c.selected)?.schedule,
          ).toMatchObject({
            kind: "next",
            advance: 3,
            funding: 0,
            access: 0,
            jointRez: 18,
          });
        }
        state = result.state;
      }
      expect(state.cardInstances[agenda]!.advancementCounters).toBe(2);
      const close = diagnose(state, "Maestro", corp, true, carry);
      expect(close.summary.choice).toBe(
        read(state, "corp", "end_turn").actionId,
      );
      state = passRunnerAndDraw(close.state);
      for (let i = 0; i < 4; i++) {
        const result = diagnose(state, "Maestro", corp, true, carry);
        expect(
          result.summary.legal.find((a) => a.id === result.summary.choice),
        ).toMatchObject({
          type: i === 3 ? "score_agenda" : "advance_card",
          source: agenda,
        });
        state = result.state;
      }
      expect(state.corp.scoreArea).toContain(agenda);
      expect(state.corp.credits).toBe(18);
      verifyReplay(start, state);
    } finally {
      releaseAiMatchRuntime(start.matchId);
    }
  },
);

it.each([2, 3])(
  "preserves the vacant scoring site across %i clicks",
  (clicks) => {
    const start = mixedHand("early", true, "wall");
    start.corp.clicks = clicks;
    releaseAiMatchRuntime(start.matchId);
    try {
      let state = start;
      for (let i = 0; i < clicks; i++) {
        const result = diagnose(state, "Maestro", corp, true, true);
        const s = result.summary,
          c = s.probe.search!.strategicChoice!;
        const { rows } = validateCompetitionPriceReceipt(c);
        const chosen = s.legal.find((a) => a.id === s.choice)!;
        if (!i || (clicks === 3 && i === 2)) {
          const reference = rows!.find((r) => r.index === c.reference)!;
          expect(reference.siteUse).toMatchObject({ required: 6, points: 2 });
          expect(reference.placement).toMatchObject({
            spent: 0,
            server: "r1",
            removal: { funded: { cashSpent: 0 } },
          });
          expect(rows!.find((r) => r.index === c.selected)?.total).toBe(
            reference.total,
          );
          expect(chosen).toMatchObject({
            type: "install_card",
            definition: i ? 541 : 523,
            target: "new_remote",
          });
          expect(c.competition).toMatchObject({
            tieBreak: { comparisons: [{ criterion: "preserve_score_site" }] },
          });
          const short = structuredClone(rows!);
          const late = short.find((r) => r.index === reference.siteUse!.route)!;
          late.schedule!.jointRez =
            c.options[c.reference]!.outlook!.after.cash - 4;
          expect(
            placementTie(
              short.filter((r) => r.total === reference.total),
              short.find((r) => r.index === c.reference)!,
              short,
              c,
            ),
          ).toBeUndefined();
          const guarded = structuredClone(rows!);
          guarded.find(
            (r) => r.index === c.reference,
          )!.placement!.removal.funded!.cashSpent = 1;
          expect(
            placementTie(
              guarded.filter((r) => r.total === reference.total),
              guarded.find((r) => r.index === c.reference)!,
              guarded,
              c,
            ),
          ).toBeUndefined();
        } else if (clicks === 3) {
          expect(chosen.type).toBe("draw_card");
          expect(c.options[c.reference]!.defense?.kind).toBe(
            "score_protection_draw",
          );
          expect(c.bindings[c.reference]!.need).toBeTruthy();
        } else expect(chosen.type).toBe("gain_credit");
        state = result.state;
      }
      expect(state.corp.servers.find((s) => s.id === "r1")!.root).toHaveLength(
        0,
      );
      expect(state.corp.clicks).toBe(0);
      verifyReplay(start, state);
    } finally {
      releaseAiMatchRuntime(start.matchId);
    }
  },
);

it.each(["r1", "new_remote"])(
  "checks actual campaign displacement on a later score via %s",
  (site) => {
    const start = mixedHand("early", true, "wall");
    const held = (def: number) =>
      start.corp.hq.find((i) => start.cardInstances[i]!.definitionId === def)!;
    const asset = held(523),
      agenda = held(405);
    let state = play(start, read(start, "corp", "install_card", asset, site));
    for (let i = 0; i < 2; i++)
      state = play(state, read(state, "corp", "gain_credit"));
    state = passRunnerAndDraw(play(state, read(state, "corp", "end_turn")));
    const install = read(state, "corp", "install_card", agenda, "r1");
    expect(!!install.payload?.rootReplacement).toBe(site === "r1");
    state = play(state, install);
    expect(state.corp.clicks).toBe(2);
    for (const steps of [2, 3]) {
      for (let i = 0; i < steps; i++)
        state = play(state, read(state, "corp", "advance_card", agenda));
      if (steps === 2)
        state = passRunnerAndDraw(play(state, read(state, "corp", "end_turn")));
    }
    state = play(state, read(state, "corp", "score_agenda", agenda));
    expect(state.corp.scoreArea).toContain(agenda);
    expect(state.corp.credits).toBe(18);
    expect(state.corp.archives.includes(asset)).toBe(site === "r1");
    verifyReplay(start, state);
  },
);

function protectionTurn(credits: number, breaker = true) {
  let state = mixedHand("early", breaker, "wall");
  state.corp.credits = credits;
  for (const def of [523, 541]) {
    const card = state.corp.hq.find(i => state.cardInstances[i]!.definitionId === def)!;
    state = play(state, read(state, "corp", "install_card", card, "new_remote"));
    if (def === 523) state = play(state, read(state, "corp", "draw_card"));
  }
  state = passRunnerAndDraw(play(state, read(state, "corp", "end_turn")));
  expect(validateGameState(state).errors).toEqual([]);
  return state;
}

function measuredStep(state: ReturnType<typeof mixedHand>) {
  const { summary, state: after } = diagnose(state, "Maestro", corp, true, true);
  const c = summary.probe.search!.strategicChoice!;
  if (c.competition) validateCompetitionPriceReceipt(c);
  const action = summary.legal.find(a => a.id === summary.choice)!;
  return { after, action, c, summary };
}

it("keeps the free score after the fifth step bound to its native variant", () => {
  const start = protectionTurn(29);
  const own = (definition: number) =>
    start.corp.hq.find(i => start.cardInstances[i]!.definitionId === definition)!;
  const agenda = own(427);
  let state = play(start, read(start, "corp", "install_card", own(451), "r1"));
  state = play(state, read(state, "corp", "install_card", agenda, "r1"));
  state = play(state, read(state, "corp", "advance_card", agenda));
  state = passRunnerAndDraw(play(state, read(state, "corp", "end_turn")));
  const operation = read(state, "corp", "play_operation", own(509));
  let projected = createCorpTurnForecast(state, true).start(operation.actionId);
  state = play(state, operation);
  for (let i = 0; i < 4; i++) {
    if (!projected.known) throw Error(projected.reason);
    const advance = read(state, "corp", "advance_card", agenda);
    const options = projected.continuations.filter(o => o.matches(advance));
    expect(options).toHaveLength(1);
    projected = options[0]!.project();
    state = play(state, advance);
  }
  if (!projected.known) throw Error(projected.reason);
  const scores = getLegalActions(state, "corp").filter(a =>
    a.type === "score_agenda" && a.source === agenda);
  expect(scores.length).toBeGreaterThan(1);
  expect(projected.continuations).toHaveLength(scores.length);
  for (const option of projected.continuations) {
    expect(option.type).toBe("score_agenda");
    expect(scores.filter(option.matches)).toHaveLength(1);
  }
  verifyReplay(start, state);
});

it("plans the funded five-step stop from the first click", () => {
  const state = protectionTurn(29);
  releaseAiMatchRuntime(state.matchId);
  try {
    const { c, action, after, summary } = measuredStep(state);
    expect(action).toMatchObject({ type: "install_card", definition: 451 });
    const row = c.competition!.rows!.find(r => r.index === c.selected)!;
    expect(c.options[c.selected]!.outlook!.steps.map(s => s.type)).toEqual([
      "install_card", "play_operation", "install_card", "advance_card", "advance_card",
    ]);
    expect(row.schedule).toMatchObject({
      kind: "next", access: 0, points: 3, advance: 3, funding: 0, jointRez: 18,
    });
    const layer = summary.legal.find(a => a.definition === 451 && a.target === "r1")!;
    const endings = c.competition!.rows!.find(r => c.bindings[r.index]!.action === layer.id)!.endings!;
    expect(endings.some(e => e.scoreTrade?.kind === "extra_layer" &&
      e.scoreTrade.accessGain === 1 && e.scoreTrade.reserveDelta === 4 &&
      e.scoreTrade.delay === 12 && e.scoreTrade.margin > 0)).toBe(true);
    const fast = summary.legal.find(a => a.definition === 405 && a.target === "r1")!;
    expect(c.competition!.rows!.find(r => c.bindings[r.index]!.action === fast.id)
      ?.schedule).toMatchObject({ kind: "next", points: 2, access: 1 });
    verifyReplay(state, after);
  } finally { releaseAiMatchRuntime(state.matchId); }
});

it("revalidates the funded score against a bound draw and both P2 draw variants", () => {
  const start = protectionTurn(29);
  const ice = start.corp.hq.find(i => start.cardInstances[i]!.definitionId === 451)!;
  const agenda = start.corp.hq.find(i => start.cardInstances[i]!.definitionId === 427)!;
  // Fix only the first ICE location. The four remaining steps must be free.
  let state = play(start, read(start, "corp", "install_card", ice, "r1"));
  releaseAiMatchRuntime(state.matchId);
  try {
    for (const [i, type] of ["play_operation", "install_card", "advance_card", "advance_card"].entries()) {
      const { action, after, c } = measuredStep(state);
      expect(action).toMatchObject(i ? { type, source: agenda } : { type, definition: 509 });
      if (!i) {
        expect(c.options[c.reference]!.defense?.kind).toBe("score_protection_draw");
        expect(c.competition).toMatchObject({
          reason: "change",
          scoreOverSearch: { index: c.selected, window: "next", points: 3, reserve: 18, advances: 3 },
        });
      }
      if (i === 2) {
        expect(c.bindings[c.reference]?.priority).toBe("P2");
        expect(c.competition).toMatchObject({ measuredSearch: "rd", reason: "change" });
      }
      state = after;
    }
    expect(state.corp.credits).toBe(21);
    expect(state.cardInstances[agenda]!.advancementCounters).toBe(2);
    state = play(state, read(state, "corp", "end_turn"));
    state = play(state, read(state, "runner", "start_run", undefined, "r1"));
    const chosen = chooseRunDefense(state);
    expect(chosen).toMatchObject({ type: "rez_ice", source: ice });
    state = play(state, chosen);
    state = play(state, chooseRunDefense(state));
    state = play(state, read(state, "runner", "continue_run"));
    expect(state.run).toBeUndefined();
    expect(state.corp.credits).toBe(17);
    state = passRunnerAndDraw(state);
    // The live Score owner must select the full scoring variant as well.
    for (let i = 0; i < 4; i++) {
      const result = diagnose(state, "Maestro", corp, true, true);
      expect(result.summary.legal.find(a => a.id === result.summary.choice))
        .toMatchObject({ type: i === 3 ? "score_agenda" : "advance_card", source: agenda });
      state = result.state;
    }
    expect(state.corp.scoreArea).toContain(agenda);
    expect(state.corp.credits).toBe(14);
    verifyReplay(start, state);
  } finally { releaseAiMatchRuntime(start.matchId); }
});

it("saves the paid click when the existing wall already stops the Runner", () => {
  const start = protectionTurn(29, false);
  releaseAiMatchRuntime(start.matchId);
  try {
    const { after, action, summary, c } = measuredStep(start);
    const operation = summary.legal.find(a => a.definition === 509)!;
    const paid = c.competition!.rows!.find(r => c.bindings[r.index]!.action === operation.id)!;
    expect(paid.scoreTrade).toMatchObject({
      kind: "same_date", accessGain: 0, correction: -4,
    });
    expect(action.definition).not.toBe(509);
    expect(action.definition).not.toBe(451);
    expect(c.competition!.rows!.find(r => r.index === c.selected)?.schedule)
      .toMatchObject({ kind: "next", points: 3, access: 0 });
    verifyReplay(start, after);
  } finally { releaseAiMatchRuntime(start.matchId); }
});

it("does not promise a protected conversion without the joint reserve", () => {
  const start = protectionTurn(21);
  const ice = start.corp.hq.find(i => start.cardInstances[i]!.definitionId === 451)!;
  const state = play(start, read(start, "corp", "install_card", ice, "r1"));
  releaseAiMatchRuntime(state.matchId);
  try {
    const { action, c, after } = measuredStep(state);
    expect(action.type).toBe("draw_card");
    expect(c.competition).toMatchObject({ reason: "conditional_reference" });
    expect(c.competition!.rows!.some(r => r.schedule?.kind === "next")).toBe(false);
    verifyReplay(start, after);
  } finally { releaseAiMatchRuntime(start.matchId); }
});

it("releases a stalled agenda slot to Oldboy's support installation", () => {
  const start = mixedHand("oldboy");
  const result = diagnose(start, "Oldboy");
  expect(
    result.summary.legal.find((a) => a.id === result.summary.choice),
  ).toMatchObject({ type: "install_card", definition: 529, target: "r1" });
  verifyReplay(start, result.state);
});

it.each([1, 3])(
  "checks a stalled agenda slot against an immediate run with %i credits",
  (credits) => {
    const start = mixedHand("oldboy");
    start.runner.credits = credits;
    const input = buildAiDecisionInput(start, "corp", {
      difficulty: "hard",
      profileId: "corp-ai-v0.9-hard",
      ownDeckSnapshot: corp,
    });
    const hand = input.playerView.own.gripOrHq;
    const agenda = hand.find((c) => c.type === "agenda")!;
    const candidates = buildActionSemanticCandidates({
      legalActions: input.legalActions,
      observerSide: "corp",
      stateVersion: start.stateVersion,
      visibleSourceDefinitionsByInstanceId: Object.fromEntries(
        hand.map((c) => [c.instanceId, c.definitionId!]),
      ),
    });
    const support = read(
      start,
      "corp",
      "install_card",
      hand.find((c) => c.definitionId === 529)!.instanceId,
      "r1",
    );
    const candidate = candidates.find((c) => c.actionId === support.actionId)!;
    // Isolate placement from competing HQ draws. Corrosion needs three
    // credits to break the Crystal Wall before the support is active.
    const signal = corpGlobalIceSupportAssetInstallSignal(
      input,
      candidate,
      [
        {
          projectId: "stalled",
          agendaInstanceId: agenda.instanceId,
          agendaPoints: agenda.agendaPoints!,
          serverId: "r1",
          phase: "install_agenda",
          routeAssessment: "corp_score_protection_required",
          sameTurnCloseout: false,
          terminalScore: false,
          feasible: false,
          deadlinePressure: false,
          evidenceCode: "corp_score_protection_required:r1",
        },
      ],
      candidates,
    );
    if (credits === 1) expect(signal?.serverId).toBe("r1");
    else expect(signal).toBeUndefined();
  },
);

it.each(["late", "oldboy"] as const)(
  "revalidates the delayed wall support on approach (%s)",
  (stage) => {
    const start = mixedHand(stage);
    const bot = stage === "oldboy" ? "Oldboy" : "Maestro";
    const card = start.corp.hq.find(
      (i) => start.cardInstances[i]!.definitionId === 529,
    )!;
    // Fix the exposed placement to isolate the original activation decision.
    let placed = play(
      start,
      read(start, "corp", "install_card", card, "new_remote"),
    );
    if (stage === "oldboy")
      placed = play(placed, read(placed, "corp", "gain_credit"));
    const end = diagnose(placed, bot);
    expect(end.summary.choice).toBe(read(placed, "corp", "end_turn").actionId);
    expect(end.state.cardInstances[card]!.rezzed).toBe(false);
    if (stage === "late") {
      const review = end.summary.probe.search!.strategicChoice!.closingRez!;
      expect(
        review.reviews.find(
          (x) => x.action === read(placed, "corp", "rez_card", card).actionId,
        ),
      ).toMatchObject({
        reason: "wait_for_approach",
        reactive: { cashIfRemoved: 20, cashIfUsed: 19 },
      });
    }
    const site = stage === "oldboy" ? "rd" : "r1";
    const run = play(
      end.state,
      read(end.state, "runner", "start_run", undefined, site),
    );
    releaseAiMatchRuntime(start.matchId);
    try {
      const first = chooseRunDefense(run, bot);
      expect(first).toMatchObject({ type: "rez_card", source: card });
      const ready = play(run, first);
      const second = chooseRunDefense(ready, bot);
      expect(second).toMatchObject({
        type: "rez_ice",
        costs: [{ credits: stage === "oldboy" ? 3 : 1 }],
      });
      verifyReplay(start, play(ready, second));
    } finally {
      releaseAiMatchRuntime(start.matchId);
    }
  },
);
