import type { CorpStrategyProbe } from "../../plans/corp-strategy-probe";
import { corpContext } from "../../runtime/plan-first/corp";
import { candidates as visibleCandidates } from "../../../../../tests/maintenance-window/repair-reactive-group/ai-fixture";
import { expectedPlanId } from "../../test-fixtures/expected-plan-id.test-support";
import {
  applyAction,
  createGameAfterSetup,
  createCorpTurnForecast,
  getLegalActions,
} from "@netgrid/engine";
import { DEMO_DECKS, type GameState, type LegalAction } from "@netgrid/shared";
import { expect, it } from "vitest";
import { buildAiDecisionInput } from "../../runtime/ai-decision-input";
import { buildAiDecisionInputDto } from "../../input-dto";
import { buildActionSemanticCandidates } from "../../action-semantic-candidate";
import { positionOutlooks } from "../../plans/corp-position-search";
import {
  inspectIceSaleLayers,
  assessCorpIceLiquidation,
} from "../defense/corp-ice-liquidation";
import { assessCorpEconomyFundingRoute } from "./economy-routes";
import { visibleSourceDefinitionsByInstanceId } from "../../runtime/visible-source-definitions";
import { buildActionCardSemanticProfilesByDefinitionId } from "../../actions/action-card-semantic-profiles";

const SYD = 134;
const WALL = 491;
const deck = {
  ...DEMO_DECKS.demo_corp_001,
  id: "ice-liquidation-corp",
  cards: [
    ...DEMO_DECKS.demo_corp_001.cards,
    { id: SYD, quantity: 1 },
    { id: WALL, quantity: 2 },
  ],
};
function fixture() {
  let state = createGameAfterSetup({
    seed: "e553-liquidation",
    corpDeck: deck,
    runnerDeck: DEMO_DECKS.demo_runner_001,
  });
  state = apply(
    state,
    getLegalActions(state, "corp").find((a) => a.type === "mandatory_draw")!,
  );
  for (const id of state.corp.hq) {
    state.cardInstances[id]!.zone = { side: "corp", zone: "rd" };
    state.corp.rd.push(id);
  }
  state.corp.hq = [];
  const walls = Object.values(state.cardInstances)
    .filter((c) => c.definitionId === WALL)
    .slice(0, 2);
  const syd = Object.values(state.cardInstances).find(
    (c) => c.definitionId === SYD,
  )!;
  state.corp.servers.push({
    id: "r1",
    kind: "remote",
    label: "Remote 1",
    ice: walls.map((c) => c.instanceId),
    root: [syd.instanceId],
  });
  for (const c of [...walls, syd]) {
    state.corp.hq = state.corp.hq.filter((id) => id !== c.instanceId);
    state.corp.rd = state.corp.rd.filter((id) => id !== c.instanceId);
    c.zone = {
      side: "corp",
      zone: c === syd ? "serverRoot" : "serverIce",
      serverId: "r1",
    };
    c.rezzed = true;
    c.faceup = true;
  }
  state.corp.credits = 0;
  return state;
}
function inputFor(state: GameState) {
  return buildAiDecisionInput(state, "corp", {
    decisionId: `sale:${state.stateVersion}`,
    profileId: "ice-liquidation",
    ownDeckSnapshot: {
      deckSnapshotId: deck.id,
      side: "corp",
      cards: deck.cards.map((c) => ({ cardId: c.id, quantity: c.quantity })),
    },
  });
}
function apply(state: GameState, action: LegalAction) {
  const result = applyAction(state, {
    matchId: state.matchId,
    side: "corp",
    actionId: action.actionId,
    clientKnownStateVersion: state.stateVersion,
    idempotencyKey: `${state.stateVersion}:${action.actionId}`,
  });
  if (!result.ok) throw new Error(result.error.message);
  return result.state;
}
function route(state: GameState, gap: number, bound = true) {
  const input = inputFor(state);
  const candidates = buildActionSemanticCandidates({
    legalActions: input.legalActions,
    observerSide: "corp",
    stateVersion: state.stateVersion,
  });
  return assessCorpEconomyFundingRoute(
    { input, actionCandidates: candidates, turnKey: "corp:1" },
    {
      kind: "parent_funding",
      needId: "fund-exact-score",
      ...(bound
        ? { parentPlanInstanceId: expectedPlanId("corp.score_agenda", "exact") }
        : {}),
      parentNeedId: "score-credit-gap",
      gap,
      actionIds: candidates.map((c) => c.actionId),
      urgentForScore: false,
      evidenceCode: "test_bound_funding",
    },
  );
}
it("funds an exact need from one redundant static layer and revalidates the real post-sale board", () => {
  const state = fixture();
  const input = inputFor(state);
  expect(input.playerView.runnerNextTurnCreditClicks).toBe(3);
  const sales = input.legalActions.filter(
    (a) => a.payload?.gainedCredits === 4,
  );
  expect(sales).toHaveLength(2);
  const saleCandidates = buildActionSemanticCandidates({
    legalActions: input.legalActions,
    observerSide: "corp",
    stateVersion: state.stateVersion,
    visibleSourceDefinitionsByInstanceId: visibleSourceDefinitionsByInstanceId(
      input.playerView,
    ),
    cardSemanticProfilesByDefinitionId:
      buildActionCardSemanticProfilesByDefinitionId(),
  }).filter((c) => sales.some((a) => a.actionId === c.actionId));
  expect(saleCandidates).toHaveLength(2);
  for (const candidate of saleCandidates) {
    expect(candidate.functionalEffects).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          target: "economy.own_rezzed_ice_liquidation",
          amount: 4,
        }),
        expect.objectContaining({
          target: "chosen_own_rezzed_ice",
          kind: "ice_trash",
        }),
      ]),
    );
  }
  expect(sales.map((a) => assessCorpIceLiquidation(input, a))).toEqual([
    expect.objectContaining({ status: "preserved" }),
    expect.objectContaining({ status: "preserved" }),
  ]);
  const funding = route(state, 4);
  expect(sales.map((a) => a.actionId)).toContain(funding.headActionId);
  const selected = sales.find((a) => a.actionId === funding.headActionId)!;
  const target = selected.payload?.targetCardId;
  if (typeof target !== "string") throw Error("Current ICE sale lacks a physical target");
  const layers = state.corp.servers.find((s) => s.id === "r1")!.ice;
  expect(layers).toContain(target);
  expect(state.cardInstances[target]!.rezzed).toBe(true);
  expect(state.cardInstances[selected.source]!.definitionId).toBe(SYD);
  const after = apply(state, selected);
  // Printed Syd Meyer: exactly one click and 4C for the chosen rezzed ICE.
  expect(after.corp.credits).toBe(4);
  expect(after.corp.clicks).toBe(state.corp.clicks - 1);
  expect(after.corp.archives).toContain(target);
  expect(after.corp.servers.find((s) => s.id === "r1")!.ice).toEqual(
    layers.filter((id) => id !== target),
  );
  const post = inputFor(after);
  const lastSale = post.legalActions.find(
    (a) => a.payload?.gainedCredits === 4,
  )!;
  expect(assessCorpIceLiquidation(post, lastSale)).toMatchObject({
    status: "blocked",
    reason: "last_defense_layer",
  });
  expect(route(state, 8)).toMatchObject({ status: "uncovered" });
  expect(route(state, 4, false).headActionId).toBeUndefined();
});
it("does not certify stale actions or missing post-removal protection facts", () => {
  const input = inputFor(fixture());
  const sale = input.legalActions.find((a) => a.payload?.gainedCredits === 4)!;
  expect(
    assessCorpIceLiquidation(input, {
      ...sale,
      expiresAtStateVersion: input.playerView.stateVersion - 1,
    }).status,
  ).toBe("unknown");
  const remote = input.playerView.servers.find((s) => s.id === "r1")!;
  delete remote.ice[0]!.effectiveRunQuote;
  expect(assessCorpIceLiquidation(input, sale).status).toBe("unknown");
});

it("quotes installation, rez, the sold layer and the actual remaining path without granting the money", () => {
  let state = fixture();
  const remote = state.corp.servers.find((s) => s.id === "r1")!;
  const id = remote.root.pop()!;
  const card = state.cardInstances[id]!;
  card.zone = { side: "corp", zone: "hq" };
  card.rezzed = false;
  card.faceup = false;
  state.corp.hq.push(id);
  state.corp.credits = 5;
  const input = inputFor(state);
  const install = input.legalActions.find(
    (a) =>
      a.type === "install_card" &&
      a.source === id &&
      a.payload?.serverId === "r1",
  )!;
  const strategy: CorpStrategyProbe = {};
  corpContext(input, visibleCandidates(input), undefined, undefined, strategy, undefined, undefined, true);
  expect(strategy.resources!.admittedIncome.find(n =>
    n.actions.includes(install.actionId) && n.kind === "develop_campaign"
  )?.campaign).toMatchObject({
    source: id, definition: SYD, projectedCredits: 0, cadence: "ice_sale_preparation",
    sale: { credits: 4, clicks: 1 },
  });
  const q = install.corpIceSaleQuote;
  if (!q?.complete) throw Error("missing sale forecast");
  expect(q.choices).toHaveLength(2);
  // Same real position, two different funding requests. Do not select
  // a sale just because the Engine offers two eligible targets.
  const forecast = createCorpTurnForecast(state, true);
  const liquidation = inspectIceSaleLayers(input, install, SYD)!;
  const gain = input.legalActions.find((a) => a.type === "gain_credit")!;
  const compare = (required: number) => {
    const offers = [
      {
        binding: { action: install.actionId, candidate: "prepare" },
        option: {
          provider: "economy",
          campaign: { cadence: "ice_sale_preparation" },
          liquidation,
          immediate: { clicks: 1, credits: 0 },
        },
      },
      {
        binding: { action: gain.actionId, candidate: "need" },
        option: {
          provider: "economy",
          funding: { kind: "defense", target: required, balance: 6, gain: 1 },
          forecast: { steps: [] },
          immediate: { clicks: 1, credits: 0 },
        },
      },
    ];
    type Args = Parameters<typeof positionOutlooks>;
    return positionOutlooks(
      createCorpTurnForecast(state, true),
      { input, funding: new Map() } as unknown as Args[1],
      {
        position: {
          turnSerial: 0,
          clicks: state.corp.clicks,
          corpCredits: 5,
          hqPressure: 0,
          rdPressure: 0,
          remotePressure: 0,
        },
        tools: [],
        deck: { automatic: { primary: [] } },
        intent: { reserve: { kind: "credits", required } },
        pointsToWin: 7,
      } as unknown as Args[2],
      offers as unknown as Args[3],
      true,
      true,
      true,
    )[0]!;
  };
  expect(compare(5).receipts).toMatchObject({
    funded: false,
    sales: 0,
    protectedSales: 2,
  });
  expect(compare(7).receipts).toMatchObject({
    funded: true,
    sales: 2,
    protectedSales: 2,
  });
  expect(compare(12).receipts).toMatchObject({ funded: false, sales: 0 });
  expect(state.corp.credits).toBe(5);
  const broken = structuredClone(input);
  broken.legalActions.find((a) => a.actionId === install.actionId)!
    .corpIceSaleQuote!.stateVersion++;
  expect(() => buildAiDecisionInputDto(broken)).toThrow(
    "corp_ice_sale:invalid_projection",
  );
  const placed = forecast.start(install.actionId);
  if (!placed.known) throw Error(placed.reason);
  const ready = placed.continuations
    .find((m) => m.type === "rez_card" && m.source === id)!
    .project();
  if (!ready.known) throw Error(ready.reason);
  const sales = ready.continuations.filter((m) => m.activation === "ice_sale");
  expect(sales).toHaveLength(q.choices.length);
  state = apply(state, install);
  const rez = inputFor(state).legalActions.find(
    (a) => a.type === "rez_card" && a.source === id,
  )!;
  expect(rez.corpIceSaleQuote).toMatchObject({
    stage: "rez",
    complete: true,
    choices: q.choices,
  });
  state = apply(state, rez);
  expect(state.corp.credits).toBe(5 - q.setupCredits);
  for (const path of q.choices) {
    const sale = inputFor(state).legalActions.find(
      (a) => a.source === id && a.payload?.targetCardId === path.ice,
    )!;
    expect(sale.corpIceSaleQuote).toMatchObject({
      stage: "sell",
      complete: true,
      choices: [path],
    });
    const offer = sales.find((m) => m.saleTarget === path.ice)!;
    expect(offer.matches(sale)).toBe(true);
    expect(
      offer.matches({
        ...sale,
        payload: { ...sale.payload, targetCardId: "other" },
      }),
    ).toBe(false);
    const sold = offer.project();
    if (!sold.known) throw Error(sold.reason);
    const post = apply(state, sale);
    expect([sold.view.own.credits, sold.view.own.clicks]).toEqual([
      post.corp.credits,
      post.corp.clicks,
    ]);
    expect(
      sold.view.servers
        .flatMap((s) => s.ice)
        .some((c) => c.instanceId === path.ice),
    ).toBe(false);
    expect([post.corp.credits, post.corp.clicks]).toEqual([
      path.credits,
      path.clicks,
    ]);
    const remaining = inputFor(post).playerView.servers.find(
      (s) => s.id === path.server,
    )!.ice;
    const projected = path.board.servers.find((s) => s.id === path.server)!.ice;
    expect(projected).toHaveLength(1);
    expect(projected[0]!.instanceId).toBe(remaining[0]!.instanceId);
    expect(projected[0]!.effectiveRunQuote).toEqual(
      remaining[0]!.effectiveRunQuote,
    );
  }
  const last = fixture();
  last.corp.clicks = 1;
  const lone =
    last.cardInstances[last.corp.servers.find((s) => s.id === "r1")!.ice[1]!]!;
  lone.rezzed = false;
  lone.faceup = false;
  const one = inputFor(last);
  const a = one.legalActions.find((a) => a.payload?.gainedCredits === 4)!;
  expect(assessCorpIceLiquidation(one, a).status).toBe("blocked");
});
it("preserves the Engine income forecast through the side-safe input and rejects malformed values", () => {
  const input = inputFor(fixture());
  input.playerView.runnerNextTurnCreditClicks = -1;
  expect(() => buildAiDecisionInputDto(input)).toThrow(
    "Invalid Engine Runner next-turn credit-click forecast",
  );
});
