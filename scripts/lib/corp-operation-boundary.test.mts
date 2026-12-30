import assert from "node:assert/strict";
import { test } from "node:test";
import { quoteCorpAction } from "../../packages/ai/src/simulation/corp-action-quote.ts";
import { creditThreshold } from "../../packages/ai/src/simulation/corp-first-click.ts";
import {
  compareCorpFirstClick,
  evaluateDeterministicCorpStrategy,
  simulateAiGame,
  type CorpStrategicInput,
} from "../../packages/ai/src/simulation";
import { start } from "../corp-linear-full-dev01.mts";
import { G2_REFERENCE } from "../corp-g2-native.mts";
import { prepare } from "../corp-paired-decks.mts";
import {
  applyAction,
  createCorpTurnForecast,
  createGameAfterSetup,
  getLegalActions,
  getPlayerView,
  hashState,
  replayEvents,
  validateGameState,
} from "../../packages/engine/src/index.ts";
import {
  DEMO_DECKS,
  type AiDecisionInput,
  type GameState,
  type LegalAction,
} from "../../packages/shared/src/index.ts";
import {
  inspectOperationBoundary,
  safeOperationPrefix,
} from "./corp-operation-boundary.mts";

function apply(s: GameState, a: LegalAction) {
  const result = applyAction(s, {
    matchId: s.matchId,
    side: a.side,
    actionId: a.actionId,
    clientKnownStateVersion: a.expiresAtStateVersion,
  });
  if (!result.ok) throw Error(result.error.code);
  return result.state;
}
function testOrigin(id: number) {
  const deck = DEMO_DECKS.demo_corp_001;
  let s = createGameAfterSetup({
    seed: "corp-operation-boundary-native-fixture",
    corpDeck: {
      ...deck,
      cards: [...deck.cards.filter((c) => c.id !== id), { id, quantity: 1 }],
    },
    runnerDeck: DEMO_DECKS.demo_runner_001,
  });
  const mandatory = getLegalActions(s, "corp").find(
    (a) => a.type === "mandatory_draw",
  )!;
  s = apply(s, mandatory);
  const c = Object.values(s.cardInstances).find((x) => x.definitionId === id)!;
  s.corp.rd = s.corp.rd.filter((i) => i !== c.instanceId);
  s.corp.hq = s.corp.hq.filter((i) => i !== c.instanceId);
  s.corp.hq.push(c.instanceId);
  c.zone = { side: "corp", zone: "hq" };
  c.faceup = false;
  s.corp.credits = 8;
  assert(validateGameState(s).ok);
  return { s, source: c.instanceId };
}
function observe(s: GameState, selector: (a: LegalAction) => boolean) {
  const playerView = getPlayerView(s, "corp");
  const input = {
    side: "corp",
    playerView,
    legalActions: playerView.legalActions,
  } as AiDecisionInput;
  const action = input.legalActions.find(selector);
  assert(action);
  const version = playerView.stateVersion;
  return {
    input,
    action,
    version,
    result: safeOperationPrefix(
      input,
      { version, action },
      createCorpTurnForecast(s),
    ),
  };
}

test("same visible operation terms for two hidden orders, with separate real outcomes", () => {
  const { s, source } = testOrigin(628); // Send Backup, plain non-overloaded draw fixture.
  const swapped = structuredClone(s);
  [swapped.corp.rd[0], swapped.corp.rd[2]] = [
    swapped.corp.rd[2]!,
    swapped.corp.rd[0]!,
  ];
  assert(validateGameState(swapped).ok);
  const choose = (a: LegalAction) =>
    a.type === "play_operation" && a.source === source;
  const a = observe(s, choose),
    b = observe(swapped, choose);
  assert.deepEqual(a.input.playerView, b.input.playerView);
  assert.deepEqual(a.result, b.result);
  assert(a.result);
  assert.equal(a.result.boundary, "information_boundary");
  assert.deepEqual(a.result.required, { clicks: 1, credits: 0 });
  assert.equal(a.result.effects.offeredGrossDraw, 2);
  assert.equal(a.result.effects.handSourceConsumedByOrdinaryPlay, 1);
  assert.equal(a.result.effects.netHandAfterKnownAction, null);
  const before = hashState(s);
  const first = inspectOperationBoundary(
    s,
    a.input,
    a.action,
    0,
    "information_boundary",
  );
  assert(first);
  assert.deepEqual(first.safe, a.result);
  assert.deepEqual(first.firstConfirmedCause, {
    version: a.version,
    depth: 1,
    type: "play_operation",
    code: "information_boundary",
    signals: ["rd_count_decreased"],
  });
  assert.deepEqual(
    inspectOperationBoundary(
      swapped,
      b.input,
      b.action,
      0,
      "information_boundary",
    ),
    first,
  );
  assert.equal(hashState(s), before);
  const sa = apply(s, a.action),
    sb = apply(swapped, b.action);
  assert.notDeepEqual([...sa.corp.hq].sort(), [...sb.corp.hq].sort());
  for (const [before, after] of [
    [s, sa],
    [swapped, sb],
  ] as const) {
    const replay = replayEvents(
      before,
      after.eventLog.slice(before.eventLog.length),
    );
    assert(replay.ok);
    assert.equal(replay.actualFinalStateHash, hashState(after));
  }
});

test("fully predictable Accounts Receivable separates cost, gross and net", () => {
  const { s, source } = testOrigin(493);
  const start = hashState(s);
  const a = observe(
    s,
    (x) => x.type === "play_operation" && x.source === source,
  );
  assert(a.result);
  assert.equal(a.result.boundary, "first_action_projected");
  assert.equal(
    inspectOperationBoundary(s, a.input, a.action, 0, "information_boundary"),
    null,
  );
  assert.deepEqual(a.result.required, { clicks: 1, credits: 5 });
  assert.equal(a.result.effects.offeredGrossCredit, 9);
  assert.equal(a.result.effects.netCreditsAfterKnownAction, 4);
  assert.equal(a.result.effects.netHandAfterKnownAction, -1);
  const money = observe(s, (x) => x.type === "gain_credit");
  assert.equal(money.result?.version, a.result.version);
  assert.equal(money.result?.effects.netCreditsAfterKnownAction, 1);
  assert.equal(hashState(s), start);
});

test("the first credit only unlocks the exact native continuation at the quoted price", () => {
  const { s, source } = testOrigin(493);
  const check = (cash: number, clicks: number, recipient = source) => {
    s.corp.credits = cash;
    s.corp.clicks = clicks;
    assert(validateGameState(s).ok);
    const { input, action } = observe(s, (a) => a.type === "gain_credit");
    const step = createCorpTurnForecast(s, true).start(action.actionId);
    assert(step.known);
    const order = {
      kind: "prepare_operation",
      funding: "probe",
      operation: recipient,
      target: 5,
      gain: 1,
      balance: cash + 1,
      remaining: Math.max(0, 4 - cash),
    } as const;
    return creditThreshold(input, order, step);
  };
  assert.deepEqual(check(4, 2), {
    purpose: "prepare_operation",
    target: 5,
    status: "newly_payable",
    price: 5,
    clicks: 1,
  });
  assert.equal(check(3, 2)?.status, "still_short");
  assert.equal(check(5, 2)?.status, "already_covered");
  assert.equal(check(4, 1)?.status, "no_time");
  assert.equal(check(4, 2, "different-copy")?.status, "payment_unproven");
});

test("an advance without serverId still requires the bound agenda in the right fort", () => {
  const { s, source } = testOrigin(656);
  const install = getLegalActions(s, "corp").find(
    (a) =>
      a.type === "install_card" &&
      a.source === source &&
      a.payload?.serverId === "new_remote",
  );
  assert(install);
  const ready = apply(s, install);
  ready.corp.credits = 0;
  assert(validateGameState(ready).ok);
  const fort = ready.corp.servers.find((s) => s.root.includes(source))!.id;
  const { input, action } = observe(ready, (a) => a.type === "gain_credit");
  const step = createCorpTurnForecast(ready, true).start(action.actionId);
  assert(step.known);
  const order = {
    kind: "score",
    funding: "probe",
    target: 1,
    gain: 1,
    balance: 1,
    remaining: 0,
    need: "advance",
    project: "probe",
    agenda: source,
    fort,
    basis: "score_route_gap",
    deadline: "current_turn",
  } as const;
  assert.equal(creditThreshold(input, order, step)?.status, "newly_payable");
  assert.equal(
    creditThreshold(input, { ...order, fort: "hq" }, step)?.status,
    "payment_unproven",
  );
  const after = apply(ready, action);
  const advance = getLegalActions(after, "corp").find(
    (a) => a.type === "advance_card" && a.source === source,
  );
  assert(advance);
  assert.equal(advance.payload?.serverId, undefined);
  assert.equal(apply(after, advance).corp.credits, 0);
});

test("direct basic draw crosses the boundary without a played operation or known future net", () => {
  const { s } = testOrigin(628);
  const a = observe(s, (x) => x.type === "draw_card");
  assert(a.result);
  assert.equal(a.result.boundary, "information_boundary");
  assert.equal(a.result.effects.offeredGrossDraw, 1);
  assert.equal(a.result.effects.handSourceConsumedByOrdinaryPlay, null);
  assert.equal(a.result.effects.netHandAfterKnownAction, null);
  assert.equal(
    safeOperationPrefix(a.input, { version: a.version - 1, action: a.action }),
    null,
  );
  const altered = { ...a.action, costs: [{ clicks: 0 }] };
  assert.equal(
    safeOperationPrefix(a.input, { version: a.version, action: altered }),
    null,
  );
});

function firstClickInputs(seed: string, maxActions: number) {
  const inputs = new Map<number, CorpStrategicInput>();
  const game = simulateAiGame({
    replayPolicy: "always",
    ...start,
    seed,
    maxActions,
    deckPerformance: false,
    deckSnapshots: {
      corp: prepare(start.corp).snapshot,
      runner: prepare(start.runner).snapshot,
    },
    corpStrategyCapture(batch) {
      assert.equal(
        batch.windows.filter((w) => w.domain?.search.strategicChoice?.values)
          .length,
        inputs.size,
      );
    },
    corpStrategyExperiment: {
      ...G2_REFERENCE,
      firstClick: true,
      evaluate(input) {
        const c = compareCorpFirstClick(input);
        assert(!inputs.has(c.version));
        inputs.set(c.version, input);
        return c.values ?? evaluateDeterministicCorpStrategy(input);
      },
    },
  });
  assert(game.replayOk);
  assert.deepEqual(game.errors, []);
  return inputs;
}

test("the one-click trial compares all slots before acting", () => {
  const inputs = firstClickInputs(start.seed, 89);
  const income = inputs.get(22);
  assert(income, "missing income comparison");
  const tied = compareCorpFirstClick(income);
  assert.equal(tied.abstain, "tie");
  assert.equal(tied.values, null);
  assert.deepEqual(
    tied.rows.map((r) => r.quote?.effects.netCreditsAfterKnownAction),
    [3, 1],
  );

  // Sensitivity on the same captured resource terms, not another played state.
  const cash = income.context.position.corpCredits;
  const demand = {
    ...income,
    context: {
      ...income.context,
      intent: {
        ...income.context.intent,
        reserve: {
          kind: "credits",
          required: cash,
          available: cash,
          satisfied: true,
        },
      },
    },
    alternatives: income.alternatives.map((o) => {
      const b = o.outlook!.before;
      return {
        ...o,
        outlook: {
          ...o.outlook!,
          before: { ...b, free: 0, attack: { ...b.attack!, rez: cash } },
        },
      };
    }),
  };
  assert.deepEqual(compareCorpFirstClick(demand).values, [-1, -2]);
  assert.deepEqual(
    compareCorpFirstClick({
      ...demand,
      alternatives: [...demand.alternatives].reverse(),
    }).values,
    [-2, -1],
  );
  assert.throws(
    () =>
      compareCorpFirstClick({
        ...demand,
        alternatives: [demand.alternatives[0]!, income.alternatives[1]!],
      }),
    /mixed_origins/,
  );
  const drawInput = inputs.get(50);
  assert(drawInput, "missing draw comparison");
  const draw = compareCorpFirstClick(drawInput);
  assert.deepEqual(
    draw.scenarios.map((s) => s.scores[1]!.utilityToTieCredit),
    [1, 6, 6],
  );
  assert.equal(draw.values, null);
  // The planner may prefer advancing over installing in the later turn.
  // Exercise the three comparator slots on a single controlled Engine view.
  const { s, source } = testOrigin(628);
  const {
    input,
    action: operation,
    version,
  } = observe(s, (a) => a.type === "play_operation" && a.source === source);
  const credit = input.legalActions.find((a) => a.type === "gain_credit");
  const install = input.legalActions.find((a) => a.type === "install_card");
  assert(credit && install);
  const own = input.playerView.own;
  const before = {
    cash: own.credits,
    free: own.credits,
    clicks: own.clicks,
    overload: Math.max(0, own.gripOrHq.length - own.maxHandSize),
  };
  const forecast = createCorpTurnForecast(s);
  type Offer = CorpStrategicInput["alternatives"][number];
  function slot(action: LegalAction) {
    assert.equal(action.expiresAtStateVersion, version);
    const step = forecast.start(action.actionId);
    const quote = quoteCorpAction(input, action, () => step);
    if (action.type === "install_card") assert.equal(quote, null);
    else assert(quote);
    const firstClick: NonNullable<Offer["firstClick"]> = quote
      ? {
          ...quote,
          kind: "resource",
          handLimit: own.maxHandSize,
          restricted: !!own.installRezOnlyCredits,
          terminal: step.known ? step.terminal : null,
          cashOnly: action.type === "gain_credit" && step.known,
          threshold: null,
          protection: null,
        }
      : { kind: "other", version };
    return {
      outlook: { before },
      forecast: { steps: [{ use: action.type }] as readonly { use: string }[] },
      immediate: quote ? quote.required : action.costs[0],
      firstClick,
    } as Offer;
  }
  // Only the comparator's inputs are relevant here. No plan is executed.
  const comparison = {
    schema: "corp-strategy-options-v2",
    portfolio: true,
    context: {
      position: {
        corpCredits: own.credits,
        clicks: own.clicks,
        hqCards: own.gripOrHq.length,
      },
      intent: { reserve: { kind: "none" } },
    } as CorpStrategicInput["context"],
    alternatives: [operation, credit, install].map(slot),
  } satisfies CorpStrategicInput;
  const mixed = compareCorpFirstClick(comparison);
  assert.equal(mixed.values, null);
  assert.equal(mixed.rows[0]?.quote?.effects.netCreditsAfterKnownAction, null);
  assert.deepEqual(
    compareCorpFirstClick({
      ...comparison,
      alternatives: [...comparison.alternatives].reverse(),
    }).rows.map((r) => [r.command, r.reason]),
    [...mixed.rows].reverse().map((r) => [r.command, r.reason]),
  );
  assert.deepEqual(
    Object.fromEntries(mixed.rows.map((r) => [r.command, r.reason])),
    {
      gain_credit: null,
      play_operation: "information_boundary",
      install_card: "other_action",
    },
  );
});

test("a blind operation at full HQ gives no guaranteed net income", () => {
  const inputs = firstClickInputs("corp-operation-hq-25", 26);
  const op = [...inputs.values()]
    .map(compareCorpFirstClick)
    .find(
      ({ rows }) =>
        rows.some(
          (r) =>
            r.command === "play_operation" && r.quote?.available.hand === 5,
        ) && rows.some((r) => r.command === "gain_credit"),
    );
  assert(op, "missing operation and credit comparison with five cards in HQ");
  const row = op.rows.find((r) => r.command === "play_operation");
  assert(row?.quote);
  assert.equal(row.quote.handLimit, 5);
  assert.equal(row.reason, "information_boundary");
  assert.equal(row.quote.effects.offeredGrossCredit, 2);
  assert.equal(row.quote.effects.netCreditsAfterKnownAction, null);
  const score = op.scenarios[0]!.scores[row.index]!;
  assert.equal(score.receiptToMatchCreditCash, 1);
  assert.equal(score.handIfOrdinary, 5);
  assert.equal(score.delta, null);
  assert.equal(op.values, null);
});

test("rejects ambiguous or stale roots and never attributes a later stop to the first step", () => {
  const { s, source } = testOrigin(628);
  const a = observe(
    s,
    (x) => x.type === "play_operation" && x.source === source,
  );
  const inspect = (
    input: AiDecisionInput,
    steps = 0,
    stop = "information_boundary",
  ) => inspectOperationBoundary(s, input, a.action, steps, stop);
  assert.equal(
    inspect({ ...a.input, legalActions: [...a.input.legalActions, a.action] }),
    null,
  );
  assert.equal(inspect({ ...a.input, matchId: "other-match" }), null);
  assert.equal(
    inspect({
      ...a.input,
      playerView: { ...a.input.playerView, stateVersion: a.version - 1 },
    }),
    null,
  );
  assert.equal(inspect(a.input, 1), null);
  assert.equal(inspect(a.input, 0, "pending_resolution"), null);
});
