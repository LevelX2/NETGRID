import { corpStartIncomeProfile } from "./start-income-profile";
import { sanitizeCorpStartIncomeQuote } from "../../actions/corp-start-income-quote";
import { validateAiHintOntologyFields } from "../../hint-ontology";
import { deriveCardSpecAiHint } from "../../card-spec-ai-hint-compiler";
import { listPlanningCardsWithFacts } from "@netgrid/cards/planning";
import { afterEach, expect, it } from "vitest";
import {
  buildMatchPlayerOffer,
  createGameAfterSetup,
  getPlayerView,
  hashState,
} from "@netgrid/engine";
import {
  corpStartCreditProfile,
  planningCardByDefinitionId,
} from "@netgrid/cards/planning";
import { AI_HINTS_BY_CARD } from "../../ai-hints";
import { buildActionCardSemanticProfilesByDefinitionId } from "../../actions/action-card-semantic-profiles";
import { buildAiDecisionInputDto } from "../../input-dto";
import { chooseCorpAction } from "../../index";
import { resetResidentPlanPortfolioMemory } from "../../plans/resident-plan-portfolio-memory";
import type { CampaignCheck } from "./campaign-review";
import type { CorpStrategyProbe } from "../../plans/corp-strategy-probe";
import { corpContext } from "../../runtime/plan-first/corp";
import { inspectInstallation } from "../../plans/corp-installation-review";
import { corpEconomyDevelopmentCampaigns } from "./economy-signals";
import { readEconomyInstallationPrice } from "./economy-installation-facts";
import {
  input,
  candidates,
  exactHq,
} from "../../../../../tests/maintenance-window/repair-reactive-group/ai-fixture";
import {
  apply,
  offer,
  assertReplay,
} from "../../../../../tests/maintenance-window/repair-reactive-group/fixture";
import {
  corpDeck,
  fixture,
  runnerTurn,
  endRunnerTurn,
  run,
} from "../../../../../tests/maintenance-window/cycles-for-lease/fixture";
import { DEMO_DECKS } from "@netgrid/shared";
import {
  moveCorpCardToHq,
} from "../../../../engine/src/test-fixtures/mechanic-smoke-fixtures";
import { createRemote } from "../../../../engine/src/game/state/zone-mutation";
import type { GameState, PlayerView } from "@netgrid/shared";

afterEach(resetResidentPlanPortfolioMemory);
function decide(state: GameState) {
  const i = input(state, "corp"),
    d = chooseCorpAction(i),
    a = offer(state, "corp", (a) => a.actionId === d.actionId),
    p = d.decisionDebug!.planFirstDecision!;
  expect(d.fallbackUsed).toBe(false);
  expect(d.timeoutUsed).toBe(false);
  expect(p.route).toMatchObject({
    actionId: a.actionId,
    stateVersion: state.stateVersion,
    stepId: p.selectedStep!.stepId,
  });
  return { i, d, a, p, after: apply(state, a, d.selectedChoices) };
}
function protect(state: GameState, fort: string): GameState {
  moveCorpCardToHq(state, 449);
  const ice = state.corp.hq.find(
    (id) => state.cardInstances[id]!.definitionId === 449,
  )!;
  state = apply(
    state,
    offer(
      state,
      "corp",
      (a) =>
        a.type === "install_card" &&
        a.source === ice &&
        a.payload?.serverId === fort,
    ),
  );
  // Configure the pre-replay protected board. The actual install event above
  // invalidates any older successful-run observation for the now changed fort.
  Object.assign(state.cardInstances[ice]!, { rezzed: true, faceup: true });
  return state;
}

const legacyConditionalTerm = (amount: number) => ({
  condition: { kind: "source_fort_no_successful_run_last_runner_turn" as const },
  effects: [{
    kind: "gain_credits", recipient: "controller", amount, visibility: "public",
  }],
});
function legacyConditionalEntry(amount: number) {
  const entry = listPlanningCardsWithFacts().find((c) => c.facts.id === 706)!;
  const engine = structuredClone(entry.planning.engine);
  Reflect.deleteProperty(engine.lifecycle!, "on_runner_start_corp_fort_income_bank");
  Object.assign(engine.lifecycle!, { start_of_corp_turn: [legacyConditionalTerm(amount)] });
  return { ...entry, planning: { ...entry.planning, engine } };
}

it("preserves the physical bank, clear and cashout through the actual authored profile and typed hints", () => {
  const hint = AI_HINTS_BY_CARD.get(706)!;
  expect(hint.quality?.strategyCovered).toBe(true);
  const requiredEffects = [
    expect.objectContaining({ kind: "counter_economy", amount: 2, target: "economy.corp_fort_income_bank" }),
    expect.objectContaining({ kind: "counter_economy", timing: "successful_run", target: "economy.clear_corp_fort_income_bank" }),
    expect.objectContaining({ target: "economy.hosted_credit_cashout", amountKind: "all_available" }),
  ];
  const actualEffects = buildActionCardSemanticProfilesByDefinitionId()[706]!.functionalEffects;
  for (const effects of [hint.effects, actualEffects]) {
    expect(effects).toEqual(expect.arrayContaining(requiredEffects));
    expect(effects?.some((e) => ["start_of_turn_economy", "conditional_start_of_turn_economy"].includes(e.kind))).toBe(false);
  }
  expect(corpStartCreditProfile(planningCardByDefinitionId(706)!.engine)).toBeUndefined();
  // Declared active unprotected native fixture: the successful run clears
  // the exact bank; its credits cannot fund the next Corp turn.
  const f = fixture([706], true);
  const initial = structuredClone(f.state);
  let state = runnerTurn(f.state);
  const source = f.sources[0]!;
  const credits = state.corp.credits;
  expect(state.cardInstances[source]!.counters?.bit).toBe(2);
  state = run(state, f.servers[0]!);
  expect(state.cardInstances[source]!.counters?.bit ?? 0).toBe(0);
  state = endRunnerTurn(state);
  expect(state.corp.credits).toBe(credits);
  assertReplay(initial, state);
});

it("retains generic typed support for legacy conditional start-credit cards", () => {
  for (const amount of [1, 3, 5]) {
    const entry = legacyConditionalEntry(amount);
    const compiled = deriveCardSpecAiHint(entry);
    expect(compiled.effects).toContainEqual(
      expect.objectContaining({
        kind: "conditional_start_of_turn_economy", amount,
        incomeCondition: { kind: "source_fort_no_successful_run_last_runner_turn" },
      }),
    );
    expect(corpStartCreditProfile(entry.planning.engine)).toEqual([
      { condition: "source_fort_no_successful_run_last_runner_turn", credits: amount },
    ]);
  }
  expect(AI_HINTS_BY_CARD.get(637)!.effects).toContainEqual(
    expect.objectContaining({ kind: "start_of_turn_economy", amount: 1 }),
  );
});

function campaignSetup(credits: number) {
  let state = createGameAfterSetup({
    seed: "conditional-income-native-install",
    corpDeck,
    runnerDeck: DEMO_DECKS.demo_runner_001,
  });
  state = apply(
    state,
    offer(state, "corp", (a) => a.type === "mandatory_draw"),
  );
  moveCorpCardToHq(state, 706);
  const source = state.corp.hq.find(
    (id) => state.cardInstances[id]!.definitionId === 706,
  )!;
  exactHq(state, [source]);
  const fort = createRemote(state).id;
  state = protect(state, fort);
  state.corp.credits = credits;
  state.corp.clicks = 3;
  return { state, source, fort };
}

it("keeps a native unpaid rez separate from an absent or incomplete price", () => {
  const { state, source, fort } = campaignSetup(1);
  const i = input(state, "corp");
  const a = i.legalActions.find(
    (x) => x.type === "install_card" && x.source === source && x.payload?.serverId === fort,
  )!;
  const card = i.playerView.own.gripOrHq.find((x) => x.instanceId === source)!;
  const c = candidates(i).find((x) => x.actionId === a.actionId)!;
  const price = JSON.parse(String(a.payload?.corpEconomyRootInstallationPriceJson));
  const read = (update: Record<string, unknown>) =>
    readEconomyInstallationPrice(
      i,
      {
        ...a,
        payload: {
          ...a.payload,
          corpEconomyRootInstallationPriceJson: JSON.stringify({ ...price, ...update }),
        },
      },
      c,
      card,
      fort,
    );
  expect(price).toMatchObject({ complete: true, payable: false, rezCredits: 2 });
  expect(readEconomyInstallationPrice(i, a, c, card, fort)).toEqual({
    status: "unpayable",
    rezCredits: 2,
  });
  const strategy: CorpStrategyProbe = {};
  const context = corpContext(i, candidates(i), undefined, undefined, strategy);
  const checks = strategy.resources!.campaigns;
  const examined = checks.find((row) => row.action === a.actionId)!;
  expect(examined).toMatchObject({
    source, site: fort, version: state.stateVersion, definition: 706, phase: "install",
    result: "campaign_price_unavailable", credits: 1,
    income: { cadence: "automatic_start_of_turn", startCondition: "bank_cleared_on_success" },
    installation: { status: "unpayable", rezCredits: 2 },
  });
  expect(examined.payback).toBeUndefined();
  expect(examined.setup).toBeUndefined();
  expect(corpEconomyDevelopmentCampaigns(i, [c], [])).toEqual([]);
  expect(inspectInstallation(context, a, "economy", checks).reason).toBe(examined.result);
  expect(() => inspectInstallation(context, a, "economy", undefined))
    .toThrow("corp_position:missing_campaign_review");
  for (const change of [
    { version: state.stateVersion - 1 }, { site: "new_remote" },
    { source: "foreign" }, { definition: 117 }, { phase: "rez" as const },
  ])
    expect(() => inspectInstallation(context, a, "economy", [{ ...examined, ...change }]))
      .toThrow("corp_position:campaign_binding");
  expect(() => inspectInstallation(context, a, "economy", [examined, examined]))
    .toThrow("corp_position:campaign_binding");
  expect(readEconomyInstallationPrice(i, undefined, c, card, fort)).toEqual({
    status: "missing",
  });
  expect(read({ complete: false })).toEqual({ status: "incomplete" });
  for (const change of [
    { stateVersion: price.stateVersion - 1 },
    { targetServerId: "new_remote" },
    { sourceCardId: "foreign" },
    { actionId: "other-offer" },
  ])
    expect(() => read(change)).toThrow(/engine_quote_contract_failed/);
  expect(() =>
    readEconomyInstallationPrice(i, a, { ...c, actionId: "other-offer" }, card, fort),
  ).toThrow(/engine_quote_contract_failed/);
});

it("installs, rezzes and earns the surviving bank payout through the native Economy plan", () => {
  const { state: start, source, fort } = campaignSetup(8);
  let state = start;
  const initial = structuredClone(state),
    hash = hashState(state),
    r = decide(state);
  expect(hashState(state)).toBe(hash);
  expect(r.a).toMatchObject({
    type: "install_card",
    source,
    payload: { serverId: fort },
  });
  expect(r.after.corp.hq).not.toContain(source);
  expect(r.after.cardInstances[source]).toMatchObject({
    zone: { zone: "serverRoot", serverId: fort },
    rezzed: false,
  });
  const price = JSON.parse(
    String(r.a.payload?.corpEconomyRootInstallationPriceJson),
  );
  expect(price).toMatchObject({
    complete: true,
    payable: true,
    actionId: r.a.actionId,
    sourceCardId: source,
    targetServerId: fort,
    stateVersion: state.stateVersion,
  });
  expect(
    buildMatchPlayerOffer(r.i.playerView as PlayerView).legalActions.every(
      (action) =>
        action.payload?.corpEconomyRootInstallationPriceJson === undefined,
    ),
  ).toBe(true);
  expect(r.p.selectedPlan?.moduleId).toBe("corp.economy");
  const checks: CampaignCheck[] = [];
  const reserve = corpEconomyDevelopmentCampaigns(r.i, candidates(r.i), [
    {
      projectId: "reserved-score-budget",
      phase: "select_agenda",
      agendaPoints: 2,
      sameTurnCloseout: false,
      terminalScore: false,
      feasible: false,
      evidenceCode: "controlled_score_reserve",
      fundingMilestone: {
        kind: "score_credit_milestone",
        basis: { kind: "score_conversion_floor" },
        observedCredits: 8,
        targetCredits: 7,
        remainingGap: 0,
        priorityClass: "P2",
        hardness: "hard",
        deadline: "current_turn",
        releaseCondition: "parent_invalidated_or_higher_priority_preemption",
      },
    },
  ], [], undefined, checks);
  const evaluated = checks.find((row) => row.action === r.a.actionId)!;
  expect(evaluated).toMatchObject({
    source, site: fort, result: "campaign_score_reserve",
    setup: { credits: 2, remainingGeneral: 6 },
    score: { projectId: "reserved-score-budget", spend: 2, protectedCredits: 7, preservesMilestone: false },
  });
  expect(evaluated.payback?.projectedNetCredits).toBeGreaterThan(0);
  expect(reserve.some((s) => s.actionIds.includes(r.a.actionId))).toBe(false);
  state = r.after;
  const next = decide(state);
  expect(next.a).toMatchObject({ type: "rez_card", source });
  expect(next.p.selectedPlan?.moduleId).toBe("corp.economy");
  expect(next.after.cardInstances[source]).toMatchObject({
    rezzed: true,
    zone: { zone: "serverRoot", serverId: fort },
  });
  expect(r.after.corp.credits).toBe(8);
  expect(next.after.corp.credits).toBe(6);
  expect(price).toMatchObject({
    installCredits: initial.corp.credits - r.after.corp.credits,
    rezCredits: r.after.corp.credits - next.after.corp.credits,
    generalCreditsAfterSetup: next.after.corp.credits,
  });
  state = next.after;
  const before = state.corp.credits;
  state = runnerTurn(state);
  expect(state.corp.credits).toBe(before);
  expect(state.cardInstances[source]!.counters?.bit).toBe(2);
  state = endRunnerTurn(state);
  expect(state.corp.credits).toBe(before + 2);
  expect(state.cardInstances[source]!.counters?.bit ?? 0).toBe(0);
  assertReplay(initial, state);
});

it.each(["first", "none", "local", "elsewhere"] as const)(
  "does not infer bank credits from %s prior Runner history when pricing future investments",
  (mode) => {
    const f = fixture([706], false);
    let state = f.state;
    if (mode !== "first") {
      state = runnerTurn(state);
      if (mode === "local" || mode === "elsewhere")
        state = run(state, mode === "local" ? f.servers[0]! : "archives");
      state = endRunnerTurn(state);
      state = apply(
        state,
        offer(state, "corp", (a) => a.type === "mandatory_draw"),
      );
    }
    state = protect(state, f.servers[0]!);
    state.corp.credits = 8;
    state.corp.clicks = 2;
    exactHq(state, []);
    const initial = structuredClone(state),
      r = decide(state),
      card = r.i.playerView.servers
        .flatMap((s) => s.root)
        .find((c) => c.instanceId === f.sources[0])!;
    expect(card.corpStartIncomeQuote).toBeUndefined();
    expect(card.counters?.bit ?? 0).toBe(0);
    expect(corpStartIncomeProfile(r.i, card, true)).toEqual({ credits: 2, currentStartPayoutCredits: 0, condition: "bank_cleared_on_success" });
    expect(r.a).toMatchObject({ type: "rez_card", source: f.sources[0] });
    expect(r.p.selectedPlan?.moduleId).toBe("corp.economy");
    expect(r.after.corp.credits).toBe(6);
    expect(buildAiDecisionInputDto(r.i).playerView.servers).toEqual(
      r.i.playerView.servers,
    );
    state = endRunnerTurn(runnerTurn(r.after));
    expect(state.corp.credits).toBe(8);
    assertReplay(initial, state);
    expect(
      JSON.stringify(buildMatchPlayerOffer(getPlayerView(initial, "corp"))),
    ).not.toContain("corpStartIncomeQuote");
    expect(JSON.stringify(getPlayerView(initial, "runner"))).not.toContain(
      "corpStartIncomeQuote",
    );
  },
);

it.each(["unprotected", "unfunded"] as const)(
  "does not prepare an %s conditional income investment",
  (mode) => {
    const f = fixture([706], false);
    if (mode !== "unprotected") f.state = protect(f.state, f.servers[0]!);
    f.state.corp.credits = mode === "unfunded" ? 1 : 8;
    f.state.corp.clicks = 2;
    exactHq(f.state, []);
    const i = input(f.state, "corp"),
      signals = corpEconomyDevelopmentCampaigns(i, candidates(i), []);
    expect(
      signals.filter(
        (s) => "sourceDefinitionId" in s && s.sourceDefinitionId === 706,
      ),
    ).toHaveLength(0);
    const r = decide(f.state);
    expect(r.a.type).not.toBe("rez_card");
  },
);

it.each(["version", "source", "negative", "extra"] as const)(
  "rejects %s malformed legacy quote facts even though C45 no longer emits them",
  (field) => {
    const f = fixture([706], false);
    const i = input(f.state, "corp");
    const card = i.playerView.servers.flatMap((s) => s.root)
      .find((c) => c.instanceId === f.sources[0])!;
    card.corpStartIncomeQuote = {
      schemaVersion: 1, scope: "previous_completed_runner_turn_before_gain_modifiers",
      stateVersion: i.playerView.stateVersion, sourceCardInstanceId: card.instanceId,
      sourceDefinitionId: card.definitionId!, sourceServerId: f.servers[0]!, baseCreditsDue: 2,
    };
    expect(() => sanitizeCorpStartIncomeQuote(card)).not.toThrow();
    const q = card.corpStartIncomeQuote;
    if (field === "version") q.stateVersion = -1;
    if (field === "source") q.sourceCardInstanceId += "_stale";
    if (field === "negative") q.baseCreditsDue = -1;
    if (field === "extra") Object.assign(q, { unboundPayout: 99 });
    expect(() => sanitizeCorpStartIncomeQuote(card)).toThrow(/quote_unbound/);
  },
);
it("rejects incomplete or unbound conditional hint effects", () => {
  const good = deriveCardSpecAiHint(legacyConditionalEntry(2));
  expect(validateAiHintOntologyFields(good).errors).toEqual([]);
  const bad = structuredClone(good);
  delete bad.effects!.find(
    (e) => e.kind === "conditional_start_of_turn_economy",
  )!.incomeCondition;
  expect(validateAiHintOntologyFields(bad).errors.length).toBeGreaterThan(0);
});

it("does not deduplicate independently declared equal unconditional terms in a conditional family", () => {
  const entry = legacyConditionalEntry(2);
  const engine = structuredClone(entry.planning.engine);
  const gain = {
    kind: "gain_credits",
    recipient: "controller",
    amount: 1,
    visibility: "public",
  };
  Object.assign(engine.lifecycle!, {
    start_of_corp_turn: [
      { effects: [gain, gain] },
      ...engine.lifecycle!.start_of_corp_turn!,
    ],
  });
  const hint = deriveCardSpecAiHint({
    ...entry,
    planning: { ...entry.planning, engine },
  });
  expect(hint.effects).toContainEqual(
    expect.objectContaining({ kind: "start_of_turn_economy", amount: 2 }),
  );
  expect(hint.effects).toContainEqual(
    expect.objectContaining({
      kind: "conditional_start_of_turn_economy",
      amount: 2,
    }),
  );
});
