import { expect, it } from "vitest";
import {
  applyAction,
  createCorpTurnForecast,
  createGameAfterSetup,
  getLegalActions,
  getPlayerView,
  hashState,
  replayEvents,
  validateGameState,
} from "@netgrid/engine";
import {
  DEMO_DECKS,
  type AiDecisionInput,
  type GameState,
  type LegalAction,
} from "@netgrid/shared";
import { corpIceInstallHasCurrentCompleteRezQuote } from "../corp/defense/corp-defense-domain-signals";
import type { CorpPositionOutlook } from "../plans/corp-position-search";
import {
  explainCreditVsProtectionDraw,
  explainProtectionDrawCopyBound,
  type CorpStrategyBatch,
} from "../simulation";
import {
  assessBestFundedCorpScoreProtection,
  type CorpFundedRemoteAccessRiskNeed,
} from "../runtime/corp-funded-score-protection";
import type { AiDeckStrategyDeckSnapshot } from "../deck-strategy-snapshot";
import { corpScoreDefenseEffectSuitableIceDensity } from "../runtime/corp-economy/corp-score-defense-draw-density";

type Frame = CorpStrategyBatch["windows"][number];
const ice = 491;
const defaultNonIce = 521;
const fort = "new_remote";
const need = "controlled-protection-need";
const project = "controlled-protection-project";

function legal(s: GameState, type: string) {
  const x = getLegalActions(s, "corp").find((a) => a.type === type);
  if (!x) throw Error(`native_draw:no_offer:${type}`);
  return x;
}
function apply(s: GameState, a: LegalAction) {
  const r = applyAction(s, {
    matchId: s.matchId,
    side: a.side,
    actionId: a.actionId,
    clientKnownStateVersion: a.expiresAtStateVersion,
  });
  if (!r.ok) throw Error(`native_draw:${r.error.code}:${r.error.message}`);
  expect(hashState(r.state)).toBe(r.stateHash);
  return r.state;
}

function pairedOrigins() {
  let s = createGameAfterSetup({
    seed: "corp-protection-draw-known-terms",
    corpDeck: {
      ...DEMO_DECKS.demo_corp_001,
      cards: [
        ...DEMO_DECKS.demo_corp_001.cards.filter(
          (x) => x.id !== ice && x.id !== defaultNonIce,
        ),
        { id: ice, quantity: 2 },
        { id: defaultNonIce, quantity: 1 },
      ],
    },
    runnerDeck: DEMO_DECKS.demo_runner_001,
  });
  s = apply(s, legal(s, "mandatory_draw"));
  // Move two controlled copies to the (still hidden) stack as fixture setup.
  const cards = [ice, defaultNonIce].map(
    (def) =>
      Object.values(s.cardInstances).find((x) => x.definitionId === def)!,
  );
  for (const c of cards) {
    expect(c).toBeDefined();
    s.corp.hq = s.corp.hq.filter((id) => id !== c.instanceId);
    s.corp.rd = s.corp.rd.filter((id) => id !== c.instanceId);
    c.zone = { side: "corp", zone: "rd" };
    c.faceup = false;
    c.rezzed = false;
  }
  const otherIce = Object.values(s.cardInstances).find(
    (x) => x.definitionId === ice && x.instanceId !== cards[0]!.instanceId,
  )!;
  s.corp.hq = s.corp.hq.filter((id) => id !== otherIce.instanceId);
  s.corp.rd = s.corp.rd.filter((id) => id !== otherIce.instanceId);
  s.corp.archives.push(otherIce.instanceId);
  otherIce.zone = { side: "corp", zone: "archives" };
  otherIce.faceup = true;
  otherIce.rezzed = false;
  s.corp.credits = 2;
  const swapped = structuredClone(s);
  s.corp.rd.unshift(cards[0]!.instanceId, cards[1]!.instanceId);
  swapped.corp.rd.unshift(cards[1]!.instanceId, cards[0]!.instanceId);
  return {
    states: [s, swapped] as const,
    iceId: cards[0]!.instanceId,
    nonIceId: cards[1]!.instanceId,
    otherIceId: otherIce.instanceId,
  };
}

function observation(s: GameState) {
  const v = getPlayerView(s, "corp");
  const draw = legal(s, "draw_card"),
    credit = legal(s, "gain_credit");
  const forecast = createCorpTurnForecast(s);
  expect(forecast.start(draw.actionId)).toEqual({
    known: false,
    reason: "information_boundary",
  });
  const money = forecast.start(credit.actionId);
  if (!money.known) throw Error(money.reason);
  const {
    credits: cash,
    clicks,
    gripOrHq,
    maxHandSize: capacity,
    stackOrRdCount: remaining,
  } = v.own;
  const version = v.stateVersion;
  // This is a controlled support observation, not a production planner
  // measurement. The needs are fixed; the legal offers, view, limits and
  // money successor are supplied by the Engine. No draw result is an input.
  const board: CorpPositionOutlook["before"] = {
    points: v.own.agendaPoints,
    runnerPoints: v.opponent.agendaPoints,
    cash,
    free: cash,
    clicks,
    agendas: 0,
    progress: 0,
    nextTurn: 0,
    secondTurn: 0,
    ice: 0,
    activeIce: 0,
    pressureHQ: 0,
    overload: 0,
    futureBudget: false,
    attack: null,
    window: "pending_resolution",
  };
  const make = (
    after: typeof board,
    steps: CorpPositionOutlook["steps"],
    stop: string,
  ): CorpPositionOutlook => ({
    before: board,
    after,
    steps,
    stop,
    nodes: 1,
    limited: false,
    unlocked: [],
  });
  const aDraw = make(board, [], "information_boundary");
  const aCredit = make(
    { ...board, cash: money.view.own.credits, clicks: money.view.own.clicks },
    [
      {
        type: "gain_credit",
        cashAfter: money.view.own.credits,
        clicksAfter: money.view.own.clicks,
        credits: 0,
        clicks: 1,
        financed: false,
      },
    ],
    "expanded",
  );
  const support = {
    actionId: draw.actionId,
    need,
    project,
    fort,
    kind: "score_protection_draw",
  };
  const immediate = { clicks: 1, credits: 0, agendaPoints: 0 };
  const frame = {
    index: version,
    before: { stateVersion: version },
    kind: "plan",
    features: { corpCredits: cash, clicks, installRezOnlyCredits: 0 },
    observation: {
      index: version,
      version,
      hand: { size: gripOrHq.length, limit: capacity },
      legal: [draw, credit].map((a) => ({
        action: a.actionId,
        type: a.type,
        site: null,
        card: null,
      })),
      scoring: { portfolio: true },
      draws: [
        {
          version,
          action: draw.actionId,
          need,
          project,
          fort,
          hand: gripOrHq.length,
          capacity,
          clicks,
          hardClicks: 0,
          drawClicks: 1,
          creditReserve: 3,
          exposed: false,
          cards: 1,
          net: 1,
          sameTurn: clicks > 1 && gripOrHq.length <= capacity,
          cleanup: clicks > 1 && gripOrHq.length === capacity,
          remaining,
          suitable: 1,
          reconciled: 1,
        },
      ],
    },
    domain: {
      resources: { selected: [support], finalSupport: [support] },
      search: {
        strategicChoice: {
          index: version,
          version,
          block: null,
          values: [0, 0],
          options: [
            {
              role: "score",
              provider: "defense",
              defense: { kind: "score_protection_draw" },
              forecast: { steps: [{ use: draw.type }] },
              outlook: aDraw,
              immediate,
            },
            {
              role: "economy",
              provider: "economy",
              forecast: { steps: [{ use: credit.type }] },
              outlook: aCredit,
              immediate,
            },
          ],
          bindings: [
            { action: draw.actionId, need, site: fort },
            { action: credit.actionId },
          ],
        },
      },
    },
  } as unknown as Frame;
  return {
    frame,
    visible: { own: v.own, opponent: v.opponent, legal: v.legalActions },
    report: explainCreditVsProtectionDraw(frame),
    draw,
  };
}

it("seals the before-draw answer over two native hidden-order paths", () => {
  const { states, iceId, nonIceId } = pairedOrigins();
  states.forEach((s) =>
    expect(validateGameState(s)).toMatchObject({ ok: true }),
  );
  expect(hashState(states[0])).not.toBe(hashState(states[1]));
  const [a, b] = states.map(observation);
  expect(a!.visible).toEqual(b!.visible);
  expect(a!.report).toEqual(b!.report);
  const bounds = states.map((state, index) => {
    const test = index === 0 ? a! : b!;
    const l = boundInput(state, test.frame);
    return explainProtectionDrawCopyBound(test.frame, l.input, l.need);
  });
  expect(bounds[0]).toEqual(bounds[1]);
  if (process.env.NETGRID_BOUND_ICE_REPORT === "1")
    console.log(JSON.stringify({ kind: "draw_copy_bound", ...bounds[0] }));
  expect(bounds[0]).toMatchObject({
    suitableCopies: expect.any(Number),
    excludedLate: 0,
    excludedCost: 0,
    upperBound: expect.any(Number),
    missing: ["candidate_bound_install_rez_and_cash_envelope"],
  });
  expect(a!.report).toHaveLength(1);
  expect(a!.report[0]).toMatchObject({
    credit: {
      availableBefore: 2,
      availableAfter: 3,
      scoreReserve: { status: "reached" },
    },
    draw: {
      inventory: { status: "confirmed", suitableCopies: 1 },
      funding: { status: "open", reason: "missing_install_and_rez_quote" },
    },
  });
  const outcomes = states.map((s, i) => {
    const after = apply(s, [a!, b!][i]!.draw);
    const drawn = after.corp.hq.find((id) => !s.corp.hq.includes(id));
    const offered = getLegalActions(after, "corp").find(
      (a) =>
        a.type === "install_card" &&
        a.source === drawn &&
        a.payload?.serverId === fort &&
        a.payload?.postInstallRezQuoteCardId === drawn,
    );
    const replay = replayEvents(s, after.eventLog.slice(s.eventLog.length));
    expect(replay.ok).toBe(true);
    expect(replay.actualFinalStateHash).toBe(hashState(after));
    expect(after.stateVersion).toBe(s.stateVersion + 1);
    return {
      drawn,
      offered,
      hash: hashState(after),
      version: after.stateVersion,
    };
  });
  const fitted = outcomes.find((x) => x.drawn === iceId);
  const other = outcomes.find((x) => x.drawn === nonIceId);
  expect(fitted?.offered?.payload).toMatchObject({
    postInstallRezQuoteCardId: iceId,
    postInstallRezQuoteComplete: true,
    postInstallRezQuoteFinalCredits: 3,
    postInstallRezQuoteExpiresAtStateVersion: fitted?.version,
  });
  expect(other).toBeDefined();
  expect(other?.offered).toBeUndefined();
  if (process.env.NETGRID_BOUND_ICE_REPORT === "1")
    console.log(
      JSON.stringify({
        kind: "native_draw",
        preVersion: a!.report[0]!.version,
        postVersion: fitted!.version,
        sameReport: true,
        records: [
          { matched: true, hash: fitted!.hash },
          { matched: false, hash: other!.hash },
        ],
      }),
    );
});

it("refuses a real but different copy, another fort and an old versions' price", () => {
  const { states, iceId, otherIceId } = pairedOrigins();
  const prior = states[0];
  const after = apply(prior, legal(prior, "draw_card"));
  const offer = getLegalActions(after, "corp").find(
    (a) =>
      a.type === "install_card" &&
      a.source === iceId &&
      a.payload?.serverId === fort,
  );
  expect(offer).toBeDefined();
  const sideInput = (s: GameState) =>
    ({ playerView: getPlayerView(s, "corp") }) as unknown as AiDecisionInput;
  const available = corpIceInstallHasCurrentCompleteRezQuote;
  expect(available(sideInput(after), offer!, iceId, fort)).toBe(true);
  expect(available(sideInput(after), offer!, otherIceId, fort)).toBe(false);
  expect(available(sideInput(after), offer!, iceId, "rd")).toBe(false);
  const later = apply(after, legal(after, "gain_credit"));
  expect(later.corp.credits).toBe(3);
  expect(available(sideInput(later), offer!, iceId, fort)).toBe(false);
  const current = getLegalActions(later, "corp").find(
    (a) =>
      a.type === "install_card" &&
      a.source === iceId &&
      a.payload?.serverId === fort,
  );
  expect(available(sideInput(later), current!, iceId, fort)).toBe(true);
  const replay = replayEvents(
    prior,
    later.eventLog.slice(prior.eventLog.length),
  );
  expect(replay.ok).toBe(true);
  expect(replay.actualFinalStateHash).toBe(hashState(later));
});

function boundInput(s: GameState, frame: Frame) {
  const view = getPlayerView(s, "corp");
  if (!view.opponent.rig) throw Error("missing_fixture_rig");
  const scoreReserve = {
    hardClickReserve: 0,
    creditBreakdown: [{ reserveId: "advance", credits: 3 }],
  };
  const max = { numerator: 0, denominator: 1 };
  const baseline = assessBestFundedCorpScoreProtection({
    availableCorpCredits: view.own.credits,
    availableCorpClicks: view.own.clicks,
    availableCorpAgendaPoints: view.own.agendaPoints,
    scoreReserve,
    serverIce: [],
    runnerRig: view.opponent.rig,
    runnerCredits: view.opponent.credits,
    observedAtStateVersion: view.stateVersion,
    targetServerId: fort,
    maximumRunnerAccessSuccessProbability: max,
  });
  expect(baseline.knowledge).toBe("known");
  const desired: CorpFundedRemoteAccessRiskNeed = {
    parentProjectId: project,
    needId: need,
    targetServerId: fort,
    observedAtStateVersion: view.stateVersion,
    scoreReserve,
    baseline,
    objective: {
      kind: "funded_remote_access_risk",
      maximumRunnerAccessSuccessProbability: max,
      policySource: "controlled-test",
    },
  };
  // Created from the declared list, not the current hidden instance order.
  const snapshot: AiDeckStrategyDeckSnapshot = {
    deckSnapshotId: "controlled-list",
    side: "corp",
    cards: [
      ...DEMO_DECKS.demo_corp_001.cards
        .filter((x) => x.id !== ice && x.id !== defaultNonIce)
        .map((c) => ({ cardId: c.id, quantity: c.quantity })),
      { cardId: ice, quantity: 2 },
      { cardId: defaultNonIce, quantity: 1 },
    ],
  };
  const input = {
    side: "corp",
    playerView: view,
    legalActions: view.legalActions,
    actionNumber: frame.index,
    ownDeckSnapshot: snapshot,
  } as unknown as AiDecisionInput & { ownDeckSnapshot: AiDeckStrategyDeckSnapshot };
  const density = corpScoreDefenseEffectSuitableIceDensity(input, desired);
  expect(density.confidence).toBe("deck_snapshot");
  const suitable = density.remainingSuitableIceCount!;
  expect(density.suitableDefinitionIds).toContain(ice);
  const observed = frame.observation!.draws[0]!;
  // Feed the realistic current suitability into the controlled planning DTO;
  // the helper independently reconciles it to the native own deck population.
  observed.suitable = suitable;
  observed.reconciled = suitable;
  return { input, need: desired, suitable };
}

it("reconciles an Archives mirror once and leaves unknown or contradictory inventory open", () => {
  const s = pairedOrigins().states[0];
  const { frame } = observation(s);
  const x = boundInput(s, frame);
  expect(explainProtectionDrawCopyBound(frame, x.input, x.need)).toMatchObject({
    inventory: "confirmed",
    suitableCopies: x.suitable,
    upperBound: x.suitable,
  });
  const { ownDeckSnapshot: _, ...without } = x.input;
  expect(explainProtectionDrawCopyBound(frame, without, x.need)).toMatchObject({
    inventory: "unknown",
    suitableCopies: null,
    upperBound: null,
  });
  const inconsistent = structuredClone(frame);
  inconsistent.observation!.draws[0]!.reconciled = x.suitable - 1;
  expect(
    explainProtectionDrawCopyBound(inconsistent, x.input, x.need),
  ).toMatchObject({
    inventory: "contradictory",
    suitableCopies: null,
    upperBound: null,
  });
  const duplicate = {
    ...x.input,
    ownDeckSnapshot: {
      ...x.input.ownDeckSnapshot,
      cards: [...x.input.ownDeckSnapshot.cards, { cardId: ice, quantity: 1 }],
    },
  };
  expect(
    explainProtectionDrawCopyBound(frame, duplicate, x.need),
  ).toMatchObject({
    inventory: "unknown",
    suitableCopies: null,
    upperBound: null,
  });
});

it("rules out a normal installation after the last click without excluding a later use", () => {
  const s = pairedOrigins().states[0];
  s.corp.clicks = 1;
  s.corp.credits = 3;
  // Ensure the draw without install stays within the hand limit, as required
  // by the pre-existing planning offer for a not-yet-exposed agenda.
  while (s.corp.hq.length >= getPlayerView(s, "corp").own.maxHandSize) {
    const id = s.corp.hq.shift()!;
    const c = s.cardInstances[id]!;
    s.corp.archives.push(id);
    c.zone = { side: "corp", zone: "archives" };
    c.faceup = true;
  }
  expect(validateGameState(s)).toMatchObject({ ok: true });
  const { frame, draw } = observation(s);
  const x = boundInput(s, frame);
  expect(explainProtectionDrawCopyBound(frame, x.input, x.need)).toMatchObject({
    routeScope: "ordinary_same_turn_installation",
    suitableCopies: x.suitable,
    excludedLate: x.suitable,
    excludedCost: 0,
    upperBound: 0,
    budget: { freeClicksAfterDraw: 0 },
  });
  if (process.env.NETGRID_BOUND_ICE_REPORT === "1")
    console.log(
      JSON.stringify({
        kind: "last_click_copy_bound",
        ...explainProtectionDrawCopyBound(frame, x.input, x.need),
      }),
    );
  const after = apply(s, draw);
  expect(after.corp.clicks).toBe(0);
  expect(
    getLegalActions(after, "corp").some((a) => a.type === "install_card"),
  ).toBe(false);
  expect(replayEvents(s, after.eventLog.slice(s.eventLog.length)).ok).toBe(
    true,
  );
});

it("only closes a funding gap with a bound optimistic envelope; still allows a money click that closes it", () => {
  const s = pairedOrigins().states[0];
  const { frame, draw } = observation(s);
  const x = boundInput(s, frame);
  expect(explainProtectionDrawCopyBound(frame, x.input, x.need)).toMatchObject({
    excludedCost: 0,
    upperBound: x.suitable,
    budget: { currentBoardInstallFloor: 0, paymentCeiling: null },
  });
  const evidence = {
    stateVersion: s.stateVersion,
    drawActionId: draw.actionId,
    protectionNeedId: need,
    fort,
    grossPaymentCeiling: 3,
    disjointReserve: 0,
    minimumByDefinition: new Map([[ice, 4]]),
  } as const;
  expect(
    explainProtectionDrawCopyBound(frame, x.input, x.need, evidence),
  ).toMatchObject({
    excludedCost: 1,
    upperBound: x.suitable - 1,
  });
  expect(
    explainProtectionDrawCopyBound(frame, x.input, x.need, {
      ...evidence,
      minimumByDefinition: new Map([[ice, 3]]),
    }),
  ).toMatchObject({
    excludedCost: 0,
    upperBound: x.suitable,
    budget: { paymentCeiling: 3 },
  });
  expect(
    explainProtectionDrawCopyBound(frame, x.input, x.need, {
      ...evidence,
      grossPaymentCeiling: 2,
      minimumByDefinition: new Map([[ice, 3]]),
    }),
  ).toMatchObject({
    excludedCost: 0,
    upperBound: x.suitable,
    budget: { paymentCeiling: null },
  });
  expect(
    explainProtectionDrawCopyBound(frame, x.input, x.need, {
      ...evidence,
      stateVersion: s.stateVersion - 1,
    }),
  ).toMatchObject({ excludedCost: 0, upperBound: x.suitable });
  expect(
    explainProtectionDrawCopyBound(frame, x.input, x.need, {
      ...evidence,
      minimumByDefinition: new Map(),
    }),
  ).toMatchObject({ excludedCost: 0, upperBound: x.suitable });
  expect(
    explainProtectionDrawCopyBound(frame, x.input, x.need, {
      ...evidence,
      minimumByDefinition: new Map([[ice, 3]]),
      disjointReserve: 0,
    })?.credit.scoreReserve.status,
  ).toBe("reached");
});
