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
import * as implementations from "../../../../engine/src/card-implementations/registry";
import { buildAiDecisionInputDto } from "../../input-dto";
import { validateEncounterStrengthPreparationQuote } from "./encounter-strength-preparation-quote";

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

function native(seed: string, runnerCredits = 3, protectedCentrals = true) {
  const corpDeck = deck(
    "standard_corp_code_rot_bitte_eintreten_2026_07_16",
    [624, 491, 456],
  );
  const runnerDeck = deck("standard_runner_rd_express_v2", [248]);
  expect(corpDeck.cards.reduce((n, c) => n + c.quantity, 0)).toBe(45);
  expect(runnerDeck.cards.reduce((n, c) => n + c.quantity, 0)).toBe(45);
  let state = createGameAfterSetup({ seed, corpDeck, runnerDeck });
  state = apply(state, "corp", (a) => a.type === "mandatory_draw");
  state.corp.credits = 6;
  state.runner.credits = runnerCredits;
  const source = moveCorpCardToHq(state, 624);
  const agenda = putCorpRootInRemote(state, 63);
  const ice = putCorpIceOnServer(state, "r1", 491);
  state.cardInstances[ice]!.rezzed = true;
  state.cardInstances[ice]!.faceup = true;
  const breaker = installRunnerProgramForTest(state, 248);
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

function execute(state: GameState, action: LegalAction) {
  const r = applyAction(state, {
    matchId: state.matchId,
    side: action.side,
    actionId: action.actionId,
    clientKnownStateVersion: state.stateVersion,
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

it("proactively installs the exact support for a terminal visible break threat through Defense", () => {
  const f = native("c21-preparation-install"),
    before = hashState(f.state);
  const install = f
    .input(f.state)
    .legalActions.find(
      (a) =>
        a.type === "install_card" &&
        a.source === f.source &&
        a.payload?.serverId === "r1",
    )!;
  expect(
    JSON.parse(
      String(install.payload?.corpEncounterStrengthPreparationQuoteJson),
    ),
  ).toMatchObject({
    complete: true,
    condition: "same_board_and_visible_runner_budget",
    context: "install",
    actionId: install.actionId,
    stateVersion: f.state.stateVersion,
    runId: null,
    sourceCardInstanceId: f.source,
    sourceServerId: null,
    targetServerId: "r1",
    targetIceInstanceId: f.ice,
    iceOrder: [f.ice],
    actionCredits: 0,
    actionClicks: 1,
    rezCredits: 1,
    activationCredits: 1,
    corpCreditsAfterPreparationAndUse: 4,
    beforeExchange: { runnerBreak: { canPayFromCurrentCredits: true } },
    afterExchange: { runnerBreak: { canPayFromCurrentCredits: false } },
  });
  const { action, plan } = chosen(f, f.state);
  expect(hashState(f.state)).toBe(before);
  expect(plan.moduleId).toBe("corp.defend_servers");
  expect(action).toMatchObject({
    type: "install_card",
    source: f.source,
    payload: { serverId: "r1", placement: "root" },
  });
  const state = execute(f.state, action);
  expect(state.corp.clicks).toBe(f.state.corp.clicks - 1);
  expect(state.corp.credits).toBe(f.state.corp.credits);
  expect(
    state.eventLog.map((e) => JSON.stringify(e.publicPayload)).join(""),
  ).not.toContain("corpEncounterStrengthPreparationQuoteJson");
  expect(offered(f, state).quote).toMatchObject({
    complete: false,
    reason: "not_bound_install_or_current_approach",
  });
  replay(f.initial, state);
});

it("pays the actual approach rez then the separately requoted encounter ability and changes legal breaking", () => {
  const f = native("c21-preparation-rez"),
    start = approach(f);
  const { action, plan } = chosen(f, start);
  expect(plan.moduleId).toBe("corp.defend_servers");
  expect(action).toMatchObject({ type: "rez_card", source: f.source });
  expect(offered(f, start).quote).toMatchObject({
    complete: true,
    context: "rez",
    actionId: action.actionId,
    runId: start.run!.runId,
    stateVersion: start.stateVersion,
    sourceServerId: "r1",
    actionCredits: 1,
    actionClicks: 0,
    rezCredits: 1,
    activationCredits: 1,
    corpCreditsAfterPreparationAndUse: 4,
  });
  let state = execute(start, action);
  expect(state.corp.credits).toBe(start.corp.credits - 1);
  expect(state.timingPoint).toBe("run.encounter_ice");
  const controlStart = structuredClone(state);
  const paid = chosen(f, state);
  expect(paid.plan.moduleId).toBe("corp.defend_servers");
  expect(paid.action).toMatchObject({
    type: "activated_card_ability",
    source: f.source,
  });
  state = execute(state, paid.action);
  expect(state.corp.credits).toBe(start.corp.credits - 2);
  expect(state.corp.archives).toContain(f.source);
  expect(
    f.input(state).playerView.servers.find((s) => s.id === "r1")!.ice[0]!
      .strength,
  ).toBe(4);
  let control = controlStart;
  for (let n = 0; n < 3; n++) {
    control = apply(control, "corp", (a) => a.type === "continue_run");
    control = apply(
      control,
      "runner",
      (a) => a.type === "pump_breaker" && a.payload?.breakerId === f.breaker,
    );
    state = apply(
      state,
      "runner",
      (a) => a.type === "pump_breaker" && a.payload?.breakerId === f.breaker,
    );
  }
  control = apply(control, "corp", (a) => a.type === "continue_run");
  expect(
    getLegalActions(control, "runner").some(
      (a) => a.type === "break_subroutine" && a.payload?.iceId === f.ice,
    ),
  ).toBe(true);
  expect(
    getLegalActions(state, "runner").some(
      (a) => a.type === "break_subroutine" && a.payload?.iceId === f.ice,
    ),
  ).toBe(false);
  replay(f.initial, control);
  replay(f.initial, state);
});

it("preserves the existing competing terminal central-defense draw", () => {
  const f = native("c21-preparation-central-first", 3, false),
    d = chosen(f, f.state);
  expect(d.plan.moduleId).toBe("corp.defend_servers");
  expect(d.action.type).toBe("draw_card");
});

it("does not install or rez when the same visible breaker can afford both strengths", () => {
  const f = native("c21-preparation-both-payable", 20);
  expect(chosen(f, f.state).action.source).not.toBe(f.source);
  const start = approach(f),
    d = chosen(f, start);
  expect(d.action).toMatchObject({ type: "decline_rez" });
  const state = execute(start, d.action);
  expect(state.corp.credits).toBe(start.corp.credits);
  expect(state.cardInstances[f.source]!.rezzed).toBe(false);
  replay(f.initial, state);
});

it("executes AI-selected installation then approach rez then separately offered paid activation with replay", () => {
  const f = native("c21-preparation-whole-route");
  const install = chosen(f, f.state);
  expect(install.action).toMatchObject({
    type: "install_card",
    source: f.source,
  });
  let state = execute(f.state, install.action);
  state = approach(f, state);
  const rez = chosen(f, state);
  expect(rez.action).toMatchObject({ type: "rez_card", source: f.source });
  state = execute(state, rez.action);
  const activate = chosen(f, state);
  expect(activate.action).toMatchObject({
    type: "activated_card_ability",
    source: f.source,
  });
  state = execute(state, activate.action);
  expect(state.corp.credits).toBe(4);
  expect(state.corp.archives).toContain(f.source);
  replay(f.initial, state);
});

it("scores an already complete agenda instead of installing unnecessary support", () => {
  const f = native("c21-preparation-score-first");
  f.state.cardInstances[f.agenda]!.advancementCounters = 4;
  const d = chosen(f, f.state);
  expect(d.plan.moduleId).toBe("corp.score_agenda");
  expect(d.action.type).toBe("score_agenda");
  replay(f.state, execute(f.state, d.action));
});

it("keeps an unfunded future activation explicitly incomplete even when the rez itself is legal", () => {
  const f = native("c21-preparation-unfunded"),
    start = approach(f);
  start.corp.credits = 1;
  const { action, quote } = offered(f, start);
  expect(action.type).toBe("rez_card");
  expect(quote).toMatchObject({
    complete: false,
    reason: "preparation_and_activation_not_funded",
  });
  expect(chosen(f, start).action.type).toBe("decline_rez");
});

it("does not spend on a layer that already denies the visible break", () => {
  const f = native("c21-preparation-already-blocked", 0);
  expect(chosen(f, f.state).action.source).not.toBe(f.source);
  expect(chosen(f, approach(f)).action.type).toBe("decline_rez");
});

it.each([
  "action",
  "source",
  "fort",
  "target",
  "order",
  "run",
  "version",
  "cost",
  "negative_cost",
  "after_credits",
  "nested",
  "missing",
])("rejects %s drift without a scalar or hint substitute", (kind) => {
  const f = native(`c21-preparation-drift-${kind}`),
    { input, action, quote: q } = offered(f);
  if (!q.complete) throw new Error("Complete native setup quote required");
  if (kind === "action") q.actionId += "changed";
  if (kind === "source") q.sourceCardInstanceId = f.ice;
  if (kind === "fort") q.targetServerId = "hq";
  if (kind === "target") q.targetIceInstanceId = f.source;
  if (kind === "order") q.iceOrder = [];
  if (kind === "run") q.runId = 1;
  if (kind === "version") q.stateVersion++;
  if (kind === "cost") q.actionCredits++;
  if (kind === "negative_cost")
    action.costs = [{ credits: -1 }, { credits: 1 }, { clicks: 1 }];
  if (kind === "after_credits") q.corpCreditsAfterPreparationAndUse++;
  if (kind === "nested")
    Object.assign(q.after.subroutines[0]!, { futureEffect: true });
  action.payload!.corpEncounterStrengthPreparationQuoteJson = JSON.stringify(q);
  if (kind === "missing")
    delete action.payload!.corpEncounterStrengthPreparationQuoteJson;
  expect(() => chooseAiAction(input)).toThrow(
    kind === "negative_cost"
      ? "invalid_legal_action_cost"
      : "engine_quote_contract_failed",
  );
  if (kind === "nested") expect(() => buildAiDecisionInputDto(input)).toThrow();
});

it("keeps opaque installed identities outside setup facts and strips private quotes from offers/events", () => {
  const f = native("c21-preparation-hidden");
  f.state.cardInstances[f.breaker]!.faceup = false;
  const first = offered(f).quote;
  f.state.cardInstances[f.breaker]!.definitionId = 249;
  const second = offered(f).quote;
  expect(second).toEqual(first);
  expect(first).toMatchObject({
    complete: false,
    reason: "installed_runner_visibility_unproven",
  });
  expect(first).not.toHaveProperty("before");
  expect(
    JSON.stringify(buildMatchPlayerOffer(getPlayerView(f.state, "corp"))),
  ).not.toContain("corpEncounterStrengthPreparationQuoteJson");
  expect(JSON.stringify(getPlayerView(f.state, "runner"))).not.toContain(
    "corpEncounterStrengthPreparationQuoteJson",
  );
  expect(
    f.state.eventLog.map((e) => JSON.stringify(e.publicPayload)).join(""),
  ).not.toContain("corpEncounterStrengthPreparationQuoteJson");
});

it.each(["source_nested", "source_lifecycle", "background_nested"])(
  "leaves %s mechanics unprojected",
  (kind) => {
    const f = native(`c21-preparation-unknown-${kind}`),
      real = implementations.cardImplementationForDefinitionId;
    vi.spyOn(
      implementations,
      "cardImplementationForDefinitionId",
    ).mockImplementation((id) => {
      const original = real(id);
      if (!original) return original;
      const copy = structuredClone(original);
      if (id === 624 && kind === "source_nested")
        Object.assign(copy.abilities![0]!.effects[0]!, { futureAmount: 2 });
      if (id === 624 && kind === "source_lifecycle")
        Object.assign(copy, {
          lifecycle: {
            on_rez: [
              {
                kind: "gain_credits",
                recipient: "corp",
                amount: 1,
                visibility: "public",
              },
            ],
          },
        });
      if (id === 63 && kind === "background_nested")
        Object.assign(copy.accessEffects![0]!.effects[0]!, {
          futureObserver: true,
        });
      return copy;
    });
    expect(offered(f).quote.complete).toBe(false);
    expect(chosen(f, f.state).action.source).not.toBe(f.source);
  },
);

it("uses the canonical pre-clamp contribution and matches an actual later activation", () => {
  const f = native("c21-preparation-preclamp");
  f.state.cardInstances[f.ice]!.strengthModifier = -3;
  const initial = structuredClone(f.state),
    q = offered(f).quote;
  expect(q).toMatchObject({
    complete: true,
    before: { effectiveStrength: -1, encounterStrength: -1 },
    after: { effectiveStrength: 1, encounterStrength: 1 },
  });
  let state = approach(f);
  state = execute(state, offered(f, state).action);
  const action = getLegalActions(state, "corp").find(
    (a) => a.type === "activated_card_ability" && a.source === f.source,
  )!;
  state = execute(state, action);
  expect(
    getPlayerView(state, "corp").servers.find((s) => s.id === "r1")!.ice[0]!
      .strength,
  ).toBe(1);
  replay(initial, state);
});

it("leaves a multi-layer projection explicitly open rather than inferring joint support", () => {
  const f = native("c21-preparation-multiple-layers");
  putCorpIceOnServer(f.state, "r1", 463);
  expect(offered(f).quote).toMatchObject({
    complete: false,
    reason: "single_installed_ice_required",
  });
  expect(chosen(f, f.state).action.source).not.toBe(f.source);
});

it("does not rez same-fort encounter support while another physical fort is approached", () => {
  const f = native("c21-preparation-wrong-fort");
  let state = toRunnerTurnFromCorpMain(installed(f));
  state = apply(
    state,
    "runner",
    (a) => a.type === "start_run" && a.payload?.serverId === "hq",
  );
  expect(offered(f, state).quote).toMatchObject({
    complete: false,
    reason: "not_bound_install_or_current_approach",
  });
  const d = chosen(f, state);
  expect(d.action.source).not.toBe(f.source);
  replay(f.initial, execute(state, d.action));
});
