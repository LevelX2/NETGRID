import { afterEach, expect, it, vi } from "vitest";
import {
  applyAction,
  buildMatchPlayerOffer,
  createGameAfterSetup,
  getLegalActions,
  getPlayerView,
  hashState,
  replayEvents,
  validateGameState,
} from "@netgrid/engine";
import { CARD_DEFINITIONS_BY_ID } from "../../../../engine/src/card-definitions";
import type { DeckDefinition, GameState, LegalAction } from "@netgrid/shared";
import {
  apply,
  installRunnerProgramForTest,
  keepOnlyCorpHqCard,
  moveCorpCardToHq,
  putCorpIceOnServer,
  putCorpRootInRemote,
  removeEverywhere,
  toRunnerTurnFromCorpMain,
} from "../../../../engine/src/test-fixtures/mechanic-smoke-fixtures";
import { metaTenStandardDecks } from "../../evaluation/meta-ten-standard-decks.test-support";
import { buildAiDecisionInput } from "../../runtime/ai-decision-input";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import { resetResidentPlanPortfolioMemory } from "../../plans/resident-plan-portfolio-memory";
import { validateEncounterStrengthPreparationQuote } from "./encounter-strength-preparation-quote";
import { buildAiDecisionInputDto } from "../../input-dto";
import { validateIceCounterRepairQuote } from "./ice-counter-repair-quote";
import { buildActionSemanticCandidates } from "../../action-semantic-candidate";
import { buildActionCardSemanticProfilesByDefinitionId } from "../../actions/action-card-semantic-profiles";
import { visibleSourceDefinitionsByInstanceId } from "../../runtime/visible-source-definitions";
import { iceCounterRepairSignal } from "./ice-counter-repair";
import { mergeDefenseSignals } from "./defense-discovery-support";
import { validDefenseSignals } from "./defense-validation";

afterEach(() => {
  resetResidentPlanPortfolioMemory();
  vi.restoreAllMocks();
});

function deck(id: string, additions: number[]): DeckDefinition {
  const d = metaTenStandardDecks.decks.find((d) => d.standardDeckId === id)!;
  const cards = d.cards.map((c) => ({ id: c.cardId, quantity: c.quantity }));
  for (const id of additions) {
    if (cards.some((c) => c.id === id)) continue;
    const replaced = cards.find(
      (c) =>
        c.quantity > 1 &&
        ["operation", "event", "resource"].includes(
          CARD_DEFINITIONS_BY_ID[c.id]!.type,
        ),
    );
    if (!replaced) throw new Error("Native deck replacement unavailable");
    replaced.quantity--;
    cards.push({ id, quantity: 1 });
  }
  return {
    id: d.standardDeckId,
    name: d.name,
    side: d.side,
    identity: d.identityCardId,
    cards,
  };
}

function native(
  seed: string,
  runnerCredits = 3,
  protectedCentrals = true,
  iceDefinition = 491,
  breakerDefinition = 248,
  sourceDefinition = 624,
) {
  const corpDeck = deck("standard_corp_code_rot_bitte_eintreten_2026_07_16", [
    sourceDefinition,
    491,
    456,
    iceDefinition,
  ]);
  const runnerDeck = deck("standard_runner_rd_express_v2", [
    248,
    breakerDefinition,
  ]);
  expect(corpDeck.cards.reduce((n, c) => n + c.quantity, 0)).toBe(45);
  expect(runnerDeck.cards.reduce((n, c) => n + c.quantity, 0)).toBe(45);
  let state = createGameAfterSetup({ seed, corpDeck, runnerDeck });
  state = apply(state, "corp", (a) => a.type === "mandatory_draw");
  state.corp.credits = 6;
  state.runner.credits = runnerCredits;
  const source = moveCorpCardToHq(state, sourceDefinition);
  const agenda = putCorpRootInRemote(state, 63);
  const ice = putCorpIceOnServer(state, "r1", iceDefinition);
  state.cardInstances[ice]!.rezzed = true;
  state.cardInstances[ice]!.faceup = true;
  const breaker = installRunnerProgramForTest(state, breakerDefinition);
  if (protectedCentrals)
    for (const [server, definition] of [
      ["hq", 456],
      ["rd", 473],
    ] as const) {
      const id = putCorpIceOnServer(state, server, definition);
      state.cardInstances[id]!.rezzed = true;
      state.cardInstances[id]!.faceup = true;
    }
  keepOnlyCorpHqCard(state, source);
  const agendas = Object.entries(state.cardInstances).filter(
    ([id, c]) =>
      id !== agenda &&
      c.owner === "corp" &&
      CARD_DEFINITIONS_BY_ID[c.definitionId]?.type === "agenda",
  );
  function scored(index: number, points: number): string[] | undefined {
    if (points >= 5 && points < 7) return [];
    if (index >= agendas.length || points >= 7) return undefined;
    const [id, c] = agendas[index]!;
    const take = scored(
      index + 1,
      points + CARD_DEFINITIONS_BY_ID[c.definitionId]!.agendaPoints!,
    );
    return take ? [id, ...take] : scored(index + 1, points);
  }
  for (const id of scored(0, 0)!) {
    removeEverywhere(state, id);
    state.runner.scoreArea.push(id);
    Object.assign(state.cardInstances[id]!, {
      controller: "runner",
      zone: { side: "runner", zone: "scoreArea" },
      faceup: true,
      rezzed: false,
      advancementCounters: 0,
    });
  }
  expect(validateGameState(state)).toMatchObject({ ok: true });
  const input = (s: GameState) =>
    buildAiDecisionInput(s, "corp", {
      difficulty: "hard",
      decisionId: `${seed}:${s.stateVersion}`,
      ownDeckSnapshot: {
        deckSnapshotId: corpDeck.id,
        side: "corp",
        cards: corpDeck.cards.map((c) => ({
          cardId: c.id,
          quantity: c.quantity,
        })),
      },
    });
  return {
    state,
    initial: structuredClone(state),
    source,
    agenda,
    ice,
    breaker,
    input,
  };
}

function execute(
  state: GameState,
  action: LegalAction,
  selectedChoices?: Record<string, unknown>,
) {
  const r = applyAction(state, {
    matchId: state.matchId,
    side: action.side,
    actionId: action.actionId,
    clientKnownStateVersion: state.stateVersion,
    ...(selectedChoices ? { selectedChoices } : {}),
  });
  if (!r.ok) throw new Error(r.error.message);
  expect(validateGameState(r.state)).toMatchObject({ ok: true });
  return r.state;
}
function chosen(f: ReturnType<typeof native>, state: GameState) {
  const input = f.input(state),
    d = chooseAiAction(input),
    p = d.decisionDebug!.planFirstDecision!;
  expect(d.fallbackUsed).toBe(false);
  expect(d.timeoutUsed).toBe(false);
  const action = input.legalActions.find((a) => a.actionId === d.actionId)!;
  expect(p.route).toMatchObject({
    actionId: action.actionId,
    stateVersion: state.stateVersion,
    planInstanceId: p.selectedStep!.planInstanceId,
    stepId: p.selectedStep!.stepId,
  });
  return { action, plan: p.selectedPlan! };
}
function replay(initial: GameState, state: GameState) {
  const r = replayEvents(
    initial,
    state.eventLog.slice(initial.eventLog.length),
  );
  expect(r.ok).toBe(true);
  expect(r.actualFinalStateHash).toBe(hashState(state));
}
function installed(f: ReturnType<typeof native>) {
  return apply(
    f.state,
    "corp",
    (a) =>
      a.type === "install_card" &&
      a.source === f.source &&
      a.payload?.serverId === "r1",
  );
}
function approach(f: ReturnType<typeof native>, state = installed(f)) {
  state = toRunnerTurnFromCorpMain(state);
  return apply(
    state,
    "runner",
    (a) => a.type === "start_run" && a.payload?.serverId === "r1",
  );
}
function offered(f: ReturnType<typeof native>, state = f.state) {
  const input = f.input(state),
    action = input.legalActions.find(
      (a) =>
        a.source === f.source &&
        (a.type === "rez_card" ||
          (a.type === "install_card" && a.payload?.serverId === "r1")),
    )!;
  return {
    input,
    action,
    quote: validateEncounterStrengthPreparationQuote(
      JSON.parse(
        String(action.payload?.corpEncounterStrengthPreparationQuoteJson),
      ),
    ),
  };
}

it("installs and rezzes reusable encounter support through Defense with its delayed strain declared", () => {
  const f = native("c21-reusable-preparation");
  const original = hashState(f.state);
  const install = offered(f);
  expect(install.quote).toMatchObject({
    complete: true,
    context: "install",
    actionId: install.action.actionId,
    stateVersion: f.state.stateVersion,
    sourceCardInstanceId: f.source,
    sourceDefinitionId: 624,
    sourceTrashed: false,
    encounterEndCounter: { counterType: "strain", amount: 1 },
  });
  expect(hashState(f.state)).toBe(original);
  const selectedInstall = chosen(f, f.state);
  expect(selectedInstall.plan.moduleId).toBe("corp.defend_servers");
  expect(selectedInstall.action.actionId).toBe(install.action.actionId);
  const state = approach(f);
  const rez = offered(f, state);
  expect(rez.action.costs).toEqual([{ credits: 2 }]);
  expect(rez.quote).toMatchObject({
    complete: true,
    context: "rez",
    sourceTrashed: false,
    runId: state.run!.runId,
  });
  const selected = chosen(f, state);
  expect(selected.plan.moduleId).toBe("corp.defend_servers");
  expect(selected.action.actionId).toBe(rez.action.actionId);
  const after = execute(state, selected.action);
  expect(after.corp.credits).toBe(state.corp.credits - 2);
  expect(after.cardInstances[f.source]!.rezzed).toBe(true);
  expect(
    JSON.stringify(buildMatchPlayerOffer(getPlayerView(state, "corp"))),
  ).not.toContain("corpEncounterStrengthPreparationQuoteJson");
  replay(f.initial, after);
});

function repairFixture(seed: string, strain = 3, runnerCredits = 3) {
  const f = native(seed, runnerCredits);
  let state = installed(f);
  state = apply(
    state,
    "corp",
    (a) => a.type === "rez_card" && a.source === f.source,
  );
  state.cardInstances[f.ice]!.strengthModifier = 3;
  state.cardInstances[f.ice]!.counters = { strain, power: 2 };
  const initial = structuredClone(state);
  return { f, state, initial };
}

it("repairs strain through the real Defense plan, removes only those counters, and replays", () => {
  const { f, state, initial } = repairFixture("c21-strain-repair-native");
  const hash = hashState(state);
  const input = f.input(state);
  const action = input.legalActions.find(
    (a) =>
      a.source === f.source &&
      a.payload?.cardImplementationAbilityKey === "remove_local_ice_strain",
  )!;
  expect(action).toBeDefined();
  const quote = validateIceCounterRepairQuote(
    JSON.parse(String(action.payload?.corpIceCounterRepairQuoteJson)),
  );
  expect(quote).toMatchObject({
    complete: true,
    countersRemoved: 3,
    creditCost: 1,
    clickCost: 1,
    targetIceInstanceId: f.ice,
    sourceCardInstanceId: f.source,
    before: { effectiveStrength: 2 },
    after: { effectiveStrength: 5 },
    beforeExchange: { runnerBreak: { canPayFromCurrentCredits: true } },
    afterExchange: { runnerBreak: { canPayFromCurrentCredits: false } },
  });
  expect(hashState(state)).toBe(hash);
  const transported = buildAiDecisionInputDto(input);
  expect(
    transported.legalActions.find((a) => a.actionId === action.actionId)
      ?.payload?.corpIceCounterRepairQuoteJson,
  ).toBe(action.payload?.corpIceCounterRepairQuoteJson);
  const selection = chosen(f, state);
  expect(selection.plan.moduleId).toBe("corp.defend_servers");
  expect(selection.action.actionId).toBe(action.actionId);
  const after = execute(state, selection.action);
  expect(after.corp.credits).toBe(state.corp.credits - 1);
  expect(after.corp.clicks).toBe(state.corp.clicks - 1);
  expect(after.cardInstances[f.ice]!.counters).toEqual({ power: 2 });
  expect(after.cardInstances[f.source]!.rezzed).toBe(true);
  expect(
    JSON.stringify(buildMatchPlayerOffer(getPlayerView(state, "corp"))),
  ).not.toContain("corpIceCounterRepairQuoteJson");
  expect(JSON.stringify(getPlayerView(state, "runner"))).not.toContain(
    "corpIceCounterRepairQuoteJson",
  );
  replay(initial, after);
});

it("keeps two native Overhaul repair amounts separate through Defense discovery and controlled execution", () => {
  // At nine credits, the visible breaker can afford the 6→8 line but not
  // the 6→10 line. Both repairs are legal and improve the same installed ICE.
  const f = native("overhaul-distinct-repair-amounts", 9, true, 691, 251, 669);
  const state = f.state;
  state.cardInstances[f.ice]!.counters = { strain: 2, power: 2 };
  const initial = structuredClone(state);
  const input = f.input(state);
  const options = input.legalActions
    .filter(
      (a) =>
        a.type === "play_operation" &&
        a.source === f.source &&
        a.payload?.targetCardId === f.ice &&
        a.payload?.iceRepairAmount !== undefined,
    )
    .sort(
      (a, b) =>
        Number(a.payload?.iceRepairAmount) - Number(b.payload?.iceRepairAmount),
    );
  expect(options.map((a) => a.payload?.iceRepairAmount)).toEqual([1, 2]);
  const quotes = options.map((a) =>
    validateIceCounterRepairQuote(
      JSON.parse(String(a.payload?.corpIceCounterRepairQuoteJson)),
    ),
  );
  expect(quotes).toMatchObject([
    {
      complete: true,
      afterExchange: {
        runnerBreak: {
          normalCreditsRequired: 8,
          canPayFromCurrentCredits: true,
        },
      },
    },
    {
      complete: true,
      afterExchange: {
        runnerBreak: {
          normalCreditsRequired: 10,
          canPayFromCurrentCredits: false,
        },
      },
    },
  ]);
  const candidates = buildActionSemanticCandidates({
    legalActions: options,
    observerSide: "corp",
    stateVersion: state.stateVersion,
    visibleSourceDefinitionsByInstanceId: visibleSourceDefinitionsByInstanceId(
      input.playerView,
    ),
    cardSemanticProfilesByDefinitionId:
      buildActionCardSemanticProfilesByDefinitionId(),
  });
  const bids = candidates.map(
    (candidate) => iceCounterRepairSignal(input, candidate, [])!,
  );
  expect(bids.map((bid) => bid.actionIds)).toEqual(
    options.map((action) => [action.actionId]),
  );
  expect(bids[1]!.value).toBeGreaterThan(bids[0]!.value);
  expect(
    validDefenseSignals(mergeDefenseSignals(bids), {
      input,
      actionCandidates: candidates,
      turnKey: "overhaul-amount",
    }),
  ).toEqual(bids);

  // The full free scheduler must no longer abort. Its other plans may still
  // win; the actual repairs are checked here as controlled native branches.
  chosen(f, state);
  const partial = execute(state, options[0]!);
  expect(partial.cardInstances[f.ice]!.counters).toEqual({
    strain: 1,
    power: 2,
  });
  replay(initial, partial);
  const after = execute(state, options[1]!);
  expect(after.corp.clicks).toBe(state.corp.clicks - 1);
  expect(after.corp.credits).toBe(state.corp.credits);
  expect(after.cardInstances[f.ice]!.counters).toEqual({ power: 2 });
  replay(initial, after);
});

it.each([
  "small_gain",
  "already_denied",
  "no_etr",
  "unrezzed",
  "no_strain",
  "empty_remote",
] as const)("does not waste a repair action for %s", (kind) => {
  const { f, state } = repairFixture(
    `c21-strain-repair-${kind}`,
    kind === "small_gain" ? 1 : 3,
    kind === "already_denied" ? 0 : 20,
  );
  if (kind === "no_etr") state.cardInstances[f.ice]!.definitionId = 461;
  if (kind === "unrezzed") {
    state.cardInstances[f.ice]!.rezzed = false;
    state.cardInstances[f.ice]!.faceup = false;
  }
  if (kind === "no_strain") delete state.cardInstances[f.ice]!.counters!.strain;
  if (kind === "empty_remote") {
    removeEverywhere(state, f.agenda);
    state.corp.rd.push(f.agenda);
    state.cardInstances[f.agenda]!.zone = { side: "corp", zone: "rd" };
  }
  const selection = chosen(f, state);
  expect(selection.action.payload?.cardImplementationAbilityKey).not.toBe(
    "remove_local_ice_strain",
  );
  const initial = structuredClone(state);
  replay(initial, execute(state, selection.action));
});

it.each([
  "actionId",
  "stateVersion",
  "targetIceInstanceId",
  "targetServerId",
  "countersRemoved",
  "creditCost",
  "clickCost",
] as const)(
  "rejects %s drift in repair facts instead of selecting the damaged offer",
  (key) => {
    const { f, state } = repairFixture(`c21-strain-repair-drift-${key}`);
    const input = f.input(state);
    const action = input.legalActions.find(
      (a) => a.payload?.corpIceCounterRepairQuoteJson,
    )!;
    const q = JSON.parse(String(action.payload!.corpIceCounterRepairQuoteJson));
    q[key] = typeof q[key] === "number" ? q[key] + 1 : q[key] + ":wrong";
    action.payload!.corpIceCounterRepairQuoteJson = JSON.stringify(q);
    expect(() => chooseAiAction(input)).toThrow("engine_quote_contract_failed");
  },
);

it.each(["actionId", "stateVersion", "sourceTrashed"] as const)(
  "rejects %s drift on the preparation through the normal owner",
  (field) => {
    const f = native("c21-reusable-preparation-drift-" + field);
    const state = approach(f);
    const input = f.input(state);
    const rez = input.legalActions.find(
      (a) => a.type === "rez_card" && a.source === f.source,
    )!;
    const q = JSON.parse(
      String(rez.payload!.corpEncounterStrengthPreparationQuoteJson),
    );
    if (field === "actionId") q.actionId += "changed";
    if (field === "stateVersion") q.stateVersion++;
    if (field === "sourceTrashed") q.sourceTrashed = true;
    rez.payload!.corpEncounterStrengthPreparationQuoteJson = JSON.stringify(q);
    expect(() => chooseAiAction(input)).toThrow("engine_quote_contract_failed");
  },
);

it("retains the hidden-identity boundary instead of inspecting concealed Runner cards", () => {
  const f = native("c21-reusable-preparation-hidden");
  f.state.cardInstances[f.breaker]!.faceup = false;
  const one = offered(f).quote;
  expect(one).toMatchObject({
    complete: false,
    reason: "installed_runner_visibility_unproven",
    sourceTrashed: false,
  });
  f.state.cardInstances[f.breaker]!.definitionId = 249;
  expect(offered(f).quote).toEqual(one);
  expect(one).not.toHaveProperty("after");
});

it("defers repair with concealed Runner identities without inspecting their definitions", () => {
  const { f, state } = repairFixture("c21-repair-hidden-identity");
  state.cardInstances[f.breaker]!.faceup = false;
  const read = () => {
    const input = f.input(state);
    const action = input.legalActions.find(
      (a) => a.payload?.corpIceCounterRepairQuoteJson,
    )!;
    return validateIceCounterRepairQuote(
      JSON.parse(String(action.payload?.corpIceCounterRepairQuoteJson)),
    );
  };
  const one = read();
  expect(one).toMatchObject({
    complete: false,
    reason: "installed_runner_visibility_unproven",
  });
  state.cardInstances[f.breaker]!.definitionId = 249;
  expect(read()).toEqual(one);
  expect(one).not.toHaveProperty("after");
  expect(
    chosen(f, state).action.payload?.cardImplementationAbilityKey,
  ).not.toBe("remove_local_ice_strain");
});

it.each([
  {
    iceDefinition: 704,
    breakerDefinition: 629,
    runnerCredits: 2,
    useful: true,
  },
  {
    iceDefinition: 704,
    breakerDefinition: 629,
    runnerCredits: 8,
    useful: false,
  },
  {
    iceDefinition: 691,
    breakerDefinition: 631,
    runnerCredits: 5,
    useful: true,
  },
  {
    iceDefinition: 691,
    breakerDefinition: 631,
    runnerCredits: 9,
    useful: false,
  },
])(
  "prices the stopping packet on $iceDefinition at $runnerCredits Runner credits",
  ({ iceDefinition, breakerDefinition, runnerCredits, useful }) => {
    const f = native(
      `mixed-encounter-support:${iceDefinition}:${runnerCredits}`,
      runnerCredits,
      true,
      iceDefinition,
      breakerDefinition,
    );
    const preparation = offered(f);
    expect(preparation.quote, JSON.stringify(preparation.quote)).toMatchObject({
      complete: true,
      remainingEndTheRunCount: 1,
    });
    if (useful) expect(chosen(f, f.state).action.source).toBe(f.source);
    const state = approach(f);
    const rez = offered(f, state);
    expect(rez.quote).toMatchObject({
      complete: true,
      remainingEndTheRunCount: 1,
    });
    if (!rez.quote.complete) throw Error(rez.quote.reason);
    const stops = !rez.quote.beforeExchange.complete
      ? false
      : !rez.quote.beforeExchange.runnerBreakUnavailable &&
        rez.quote.beforeExchange.runnerBreak.canPayFromCurrentCredits &&
        rez.quote.afterExchange.complete &&
        (rez.quote.afterExchange.runnerBreakUnavailable ||
          !rez.quote.afterExchange.runnerBreak.canPayFromCurrentCredits);
    expect(Boolean(stops), JSON.stringify(rez.quote)).toBe(useful);
    const decision = chosen(f, state);
    if (!useful) {
      expect(decision.action.source).not.toBe(f.source);
      return;
    }
    expect(decision.action).toMatchObject({
      type: "rez_card",
      source: f.source,
    });
    let after = execute(state, decision.action),
      boosted = false;
    for (let n = 0; n < 16 && after.run; n++) {
      const corp = getLegalActions(after, "corp");
      if (corp.length) {
        if (
          after.pendingChoice?.source ===
          "ice_encounter.optional_counter_subroutine"
        ) {
          // Controlled branch of the explicitly conditional setup quote:
          // the other optional encounter augmentation is declined.
          const choice = after.pendingChoice;
          after = execute(
            after,
            corp.find((a) => a.type === "resolve_choice")!,
            { choiceId: choice.choiceId, selectedOptionIds: ["decline"] },
          );
          continue;
        }
        const head = chosen(f, after).action;
        if (head.source === f.source && head.type === "activated_card_ability")
          boosted = true;
        after = execute(after, head);
      } else {
        // Controlled Runner continuation through the unpayable packet; the
        // Corp's install/rez/boost choices above remain real free AI choices.
        const next = getLegalActions(after, "runner").find(
          (a) => a.type === "continue_run",
        );
        expect(next).toBeDefined();
        after = execute(after, next!);
      }
    }
    expect(boosted).toBe(true);
    expect(after.run).toBeUndefined();
    expect(after.runnerTurnFlags?.successfulRunThisTurn ?? false).toBe(false);
    expect(after.corp.servers.find((server) => server.id === "r1")!.root)
      .toContain(f.agenda);
    expect(after.runner.scoreArea).not.toContain(f.agenda);
    expect(after.cardInstances[f.ice]!.counters?.strain).toBe(1);
    replay(f.initial, after);
  },
);
