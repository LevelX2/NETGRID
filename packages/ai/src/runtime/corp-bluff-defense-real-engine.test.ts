import { CORP_DEFENSE_PORTFOLIO_INSTANCE_ID } from "../plans/compact-plan-identity";
import { beginCorpDevelopmentTurn } from "../../../engine/src/mechanics/corp-development";
import { beforeEach, expect, it } from "vitest";
import {
  applyAction,
  createGameAfterSetup,
  getLegalActions,
  getPlayerView,
  hashState,
  replayEvents,
} from "@netgrid/engine";
import type { GameState, Side } from "@netgrid/shared";
import catalog from "../../../../data/decks/standard-deck-catalog-1.0.0.json";
import { RealEngineFixtureBuilder } from "../evaluation/real-engine-fixture-builder";
import { chooseCorpAction, chooseRunnerAction } from "../index";
import { resetResidentPlanPortfolioMemory } from "../plans/resident-plan-portfolio-memory";
import { corpBluffDefenseNeed } from "../corp/defense/corp-bluff-defense";
import { buildAiDecisionInput } from "./ai-decision-input";
import { corpRdRecyclingSignals } from "../corp/ambush/corp-access-zone-preparation";
import { buildActionSemanticCandidates } from "../action-semantic-candidate";
import { buildActionCardSemanticProfilesByDefinitionId } from "../actions/action-card-semantic-profiles";
import { buildCorpAmbushPlanSignals } from "../corp/ambush/corp-ambush-plan-signals";
import { visibleSourceDefinitionsByInstanceId } from "./visible-source-definitions";

const BEL = 112;
const DOG = 79;
const RIDDLER = 92;
const FUBAR = 146;
const decks = Object.fromEntries(
  (["corp", "runner"] as const).map((side) => {
    const id =
      side === "corp"
        ? "standard_proteus_corp_hidden_node_control_2026_05_25"
        : "standard_proteus_runner_breaker_lab_2026_05_25";
    const entry = catalog.decks.find((d) => d.standardDeckId === id)!;
    return [
      side,
      {
        id,
        name: entry.name,
        side,
        identity: entry.identityCardId,
        cards: entry.cards.map((c) => ({ id: c.cardId, quantity: c.quantity })),
      },
    ];
  }),
);
beforeEach(() => resetResidentPlanPortfolioMemory());
function fixture(ice = DOG, credits = 6) {
  let state = createGameAfterSetup({
    seed: `bluff-defense-${ice}`,
    corpDeck: decks.corp!,
    runnerDeck: decks.runner!,
  });
  state = act(
    state,
    "corp",
    getLegalActions(state, "corp").find((a) => a.type === "mandatory_draw")!
      .actionId,
  );
  RealEngineFixtureBuilder.forState(state)
    .withCorpHqSize(0)
    .withCorpCredits(credits)
    .withCorpRemoteRoot("r1", BEL)
    .withCorpIceOnServer("r1", ice)
    .withRunnerCredits(6)
    .withRunnerProgramInstalled(151);
  state.turnSerial = 12;
  state.runnerTurnRunHistory = { current: null, previous: [] };
  beginCorpDevelopmentTurn(state);
  return state;
}
function input(state: GameState, side: Side = "corp") {
  const deck = decks[side]!;
  return buildAiDecisionInput(state, side, {
    difficulty: "hard",
    ownDeckSnapshot: {
      deckSnapshotId: deck.id,
      side,
      cards: deck.cards.map((c) => ({ cardId: c.id, quantity: c.quantity })),
    },
  });
}
function act(
  state: GameState,
  side: Side,
  actionId: string,
  choices?: Record<string, unknown>,
) {
  const result = applyAction(state, {
    matchId: state.matchId,
    side,
    actionId,
    clientKnownStateVersion: state.stateVersion,
    ...(choices ? { selectedChoices: choices } : {}),
  });
  if (!result.ok) throw Error(result.error.message);
  return result.state;
}
function turnAction(state: GameState, side: Side, type: "end_turn" | "mandatory_draw") {
  expect(state.activeSide).toBe(side);
  const action = getLegalActions(state, side).find((offer) => offer.type === type)!;
  expect(action).toMatchObject({
    source: "game_rule",
    costs: [],
    expiresAtStateVersion: state.stateVersion,
  });
  return act(state, side, action.actionId);
}

function startRun(state: GameState) {
  state.activeSide = "runner";
  state.phase = "runner_action_phase";
  state.timingPoint = "runner_action.main";
  state.runner.clicks = 4;
  state.runnerTurnRunHistory.current = [];
  return act(
    state,
    "runner",
    getLegalActions(state, "runner").find(
      (a) => a.type === "start_run" && a.payload?.serverId === "r1",
    )!.actionId,
  );
}
function chooseAndApply(state: GameState, side: Side) {
  const i = input(state, side);
  const decision = (side === "corp" ? chooseCorpAction : chooseRunnerAction)(i);
  const action = i.legalActions.find((a) => a.actionId === decision.actionId)!;
  expect(action).toBeDefined();
  expect(decision.fallbackUsed).toBe(false);
  if (side === "corp")
    expect(decision.decisionDebug?.planFirstDecision?.route).toMatchObject({
      actionId: action.actionId,
      stateVersion: state.stateVersion,
    });
  return {
    state: act(state, side, action.actionId, decision.selectedChoices),
    decision,
    action,
  };
}
function installedBait(i: ReturnType<typeof input>) {
  const remote = i.playerView.servers.find((s) => s.id === "r1")!;
  const bait = remote.root.find((card) => card.definitionId === BEL)!;
  const ice = remote.ice.find((card) => card.definitionId === DOG)!;
  expect(bait).toBeDefined();
  expect(ice).toBeDefined();
  return { remote, bait, ice };
}

function expectDefenseAction(
  step: ReturnType<typeof chooseAndApply>,
  type: "rez_ice" | "activated_card_ability",
  source: string,
  credits: number,
) {
  expect(step.action).toMatchObject({ type, source, costs: [{ credits }] });
  expect(step.decision.decisionDebug?.planFirstDecision).toMatchObject({
    leafExecutorInstanceId: CORP_DEFENSE_PORTFOLIO_INSTANCE_ID,
    selectedPlan: {
      instanceId: CORP_DEFENSE_PORTFOLIO_INSTANCE_ID,
      moduleId: "corp.defend_servers",
    },
    route: {
      planInstanceId: CORP_DEFENSE_PORTFOLIO_INSTANCE_ID,
      actionId: step.action.actionId,
    },
  });
}

it("funds the exact installed decoy ICE before committing the last credit elsewhere", () => {
  const state = fixture(DOG, 4);
  const i = input(state);
  const { remote, bait } = installedBait(i);
  expect(
    corpBluffDefenseNeed(i, remote.id, bait.instanceId, 0),
  ).toMatchObject({
    fundingGap: 1,
    requiredCredits: 5,
    outcome: "access_cost",
  });
  const next = chooseAndApply(state, "corp");
  expect(next.action).toMatchObject({
    type: "gain_credit", source: "basic_action", costs: [{ clicks: 1 }],
  });
  expect(next.state.corp.clicks).toBe(state.corp.clicks - 1);
  expect(
    next.decision.decisionDebug?.planFirstDecision?.portfolio.find(
      (instance) => instance.instanceId === next.decision.decisionDebug?.planFirstDecision?.leafExecutorInstanceId,
    ),
  ).toMatchObject({
    moduleId: "corp.economy",
    dedupeKey: expect.stringContaining("ambush-defense-funding"),
  });
  expect(
    next.decision.decisionDebug?.planFirstDecision?.portfolio.find(
      (instance) => instance.instanceId === next.decision.decisionDebug?.planFirstDecision?.rootPlanInstanceId,
    )?.moduleId,
  ).toBe("corp.ambush_and_bluff");
  expect(next.state.corp.credits).toBe(5);
});
it("does not count next-run Bad Publicity as cash extracted by bait ICE", () => {
  const state = fixture(DOG, 6);
  state.corp.badPublicity = 5;
  const decisionInput = input(state);
  expect(decisionInput.playerView.runnerNextRunBadPublicityCredits).toBe(5);
  const { remote, bait } = installedBait(decisionInput);
  expect(
    corpBluffDefenseNeed(decisionInput, remote.id, bait.instanceId, 0),
  ).toBeUndefined();
});

it("rezzes funded bait ICE, charges an actual break and only then recycles the bait", () => {
  let state = startRun(fixture());
  const { remote, bait, ice } = installedBait(input(state));
  expect(state.run?.approachedIceId).toBe(ice.instanceId);
  const first = chooseAndApply(state, "corp");
  expectDefenseAction(first, "rez_ice", ice.instanceId, 5);
  expect(first.state.cardInstances[ice.instanceId]!.rezzed).toBe(true);
  expect(first.state.corp.credits).toBe(state.corp.credits - 5);
  state = first.state;
  const runnerBefore = state.runner.credits;
  let broken = false;
  let recycled = false;
  for (let n = 0; n < 20 && state.run; n++) {
    const side = getLegalActions(state, state.activeSide).length
      ? state.activeSide
      : state.activeSide === "corp"
        ? "runner"
        : "corp";
    const next = chooseAndApply(state, side);
    if (next.action.type === "break_subroutine") {
      expect(next.action.costs).toEqual([{ credits: 1 }]);
      expect(state.run?.encounteredIceId).toBe(ice.instanceId);
      expect(next.state.runner.credits).toBe(state.runner.credits - 1);
      broken = true;
    }
    if (next.action.type === "rez_card" && next.action.source === bait.instanceId) {
      expect(broken).toBe(true);
      expect(next.action.payload?.serverId).toBe(remote.id);
      expect(next.state.corp.rd).toContain(bait.instanceId);
      expect(state.runner.credits).toBeLessThan(runnerBefore);
      expect(state.run?.position.kind).toBe("server");
      const lines =
        next.decision.decisionDebug?.planFirstDecision?.turnPlanning
          ?.consideredLines;
      const pass = getLegalActions(state, "corp").find(
        (offer) => offer.type === "decline_rez" && offer.payload?.serverId === remote.id,
      )!;
      expect(pass.expiresAtStateVersion).toBe(state.stateVersion);
      const decline = lines?.find((line) => line.firstActionId === pass.actionId);
      expect(decline?.steps).toHaveLength(1);
      expect(decline?.stopReason).toBe("observation_boundary");
      recycled = true;
    }
    state = next.state;
  }
  expect(recycled).toBe(true);
  expect(state.runner.credits).toBeLessThan(runnerBefore);
});
it("quotes and executes Riddler's paid stop with a publicly selected nonmatching Fubar", () => {
  let state = fixture(RIDDLER, 8);
  RealEngineFixtureBuilder.forState(state).withRunnerProgramInstalled(FUBAR);
  const fubarId = state.runner.rig.programs.find(
    (id) => state.cardInstances[id]!.definitionId === FUBAR,
  )!;
  state.cardInstances[fubarId]!.selectedSubtype = "sentry";
  state = startRun(state);
  const before = hashState(state);
  const corp = input(state).playerView.servers.find((s) => s.id === "r1")!
    .ice.find((card) => card.instanceId === state.run!.approachedIceId)!;
  expect(corp.definitionId).toBe(RIDDLER);
  expect(corp.effectivePostRezRunQuote).toMatchObject({
    complete: true,
    paidEncounterDefense: {
      creditCost: 2,
      exchange: {
        complete: true,
        runnerBreakUnavailable: { reason: "no_visible_eligible_breaker" },
      },
    },
  });
  const runnerIce = getPlayerView(state, "runner").servers.find((s) => s.id === "r1")!.ice;
  expect(runnerIce).toHaveLength(1);
  expect(runnerIce.every((ice) => !ice.effectivePostRezRunQuote)).toBe(true);
  expect(hashState(state)).toBe(before);
  const rez = chooseAndApply(state, "corp");
  expectDefenseAction(rez, "rez_ice", corp.instanceId, 2);
  expect(rez.state.corp.credits).toBe(6);
  state = rez.state;
  while (state.timingPoint === "run.approach_ice")
    state = chooseAndApply(state, "corp").state;
  const paid = chooseAndApply(state, "corp");
  expectDefenseAction(paid, "activated_card_ability", corp.instanceId, 2);
  expect(paid.state.run?.encounterAdditionalSubroutines).toMatchObject([{
    sourceCardInstanceId: corp.instanceId,
    sourceDefinitionId: RIDDLER,
    subroutineKind: "end_the_run",
  }]);
  expect(paid.state.corp.credits).toBe(4);
});
it("does not fund stale ICE quotes or consume an independent scoring reserve", () => {
  const i = input(fixture(DOG, 4));
  const { remote, bait, ice } = installedBait(i);
  expect(corpBluffDefenseNeed(i, remote.id, bait.instanceId, 4)).toBeUndefined();
  ice.effectiveRezCostQuote!.expiresAtStateVersion--;
  expect(corpBluffDefenseNeed(i, remote.id, bait.instanceId, 0)).toBeUndefined();
});
it("does not rez a paid-ability shell when only the rez can be afforded", () => {
  const state = startRun(fixture(RIDDLER, 3));
  expect(chooseAndApply(state, "corp").action.type).toBe("decline_rez");
});
it("keeps an unconfigured subtype unknown and quotes a configured matching breaker", () => {
  let state = fixture(RIDDLER, 8);
  RealEngineFixtureBuilder.forState(state).withRunnerProgramInstalled(FUBAR);
  const id = state.runner.rig.programs.find(
    (id) => state.cardInstances[id]!.definitionId === FUBAR,
  )!;
  state = startRun(state);
  const read = () =>
    input(state).playerView.servers.find((s) => s.id === "r1")!.ice.find(
      (ice) => ice.instanceId === state.run!.approachedIceId,
    )!.effectivePostRezRunQuote;
  expect(read()).toMatchObject({
    complete: true,
    paidEncounterDefense: {
      exchange: {
        complete: false,
        reason: "visible_runner_break_projection_unknown",
      },
    },
  });
  // Unknown exact break cost does not erase the affordable, quoted paid-stop
  // opportunity. Defense still owns the rez; the quote remains unknown.
  expect(chooseAndApply(state, "corp").action.type).toBe("rez_ice");
  state.cardInstances[id]!.selectedSubtype = "code_gate";
  const breakerRef = state.cardInstances[id]!.publicInstallation;
  expect(breakerRef).toBeDefined();
  expect(breakerRef).not.toBe(id);
  expect(input(state).playerView.opponent.rig).toEqual(expect.arrayContaining([
    expect.objectContaining({ instanceId: breakerRef, definitionId: FUBAR, known: true }),
  ]));
  expect(read()).toMatchObject({
    complete: true,
    paidEncounterDefense: {
      exchange: {
        complete: true,
        runnerBreak: { breakerCardId: breakerRef, requiredCredits: 3 },
      },
    },
  });
});
it("prefers an available taxing remote over naked placement and preserves Score's reserved remote", () => {
  const state = fixture(DOG, 8);
  RealEngineFixtureBuilder.forState(state).withCorpCardInHq(BEL);
  const i = input(state);
  const candidates = buildActionSemanticCandidates({
    legalActions: i.legalActions,
    observerSide: "corp",
    stateVersion: i.playerView.stateVersion,
    visibleSourceDefinitionsByInstanceId: Object.fromEntries(
      i.playerView.own.gripOrHq.map((c) => [c.instanceId, c.definitionId!]),
    ),
  });
  const routes = corpRdRecyclingSignals(i, candidates).filter(
    (s) => s.phase === "install",
  );
  expect(routes.map((s) => s.serverId)).toEqual(["r1", "new_remote"]);
  expect(routes[0]!.defenseNeed?.outcome).toBe("access_cost");
  expect(routes[1]!.defenseNeed).toBeUndefined();
  expect(routes[0]!.ambushId).not.toBe(routes[1]!.ambushId);
  expect(routes[0]!.actionIds).not.toEqual(routes[1]!.actionIds);
  expect(
    corpRdRecyclingSignals(
      i,
      candidates,
      undefined,
      new Set(["r1"]),
    ).find((s) => s.phase === "install")?.serverId,
  ).toBe("new_remote");
});

it.each(["reserved", "stopped"] as const)(
  "installs a native access trap outside a %s remote",
  (condition) => {
    const trapDefinition = 557;
    const wallDefinition = 449;
    const deck = {
      ...decks.corp!,
      cards: [
        ...decks.corp!.cards,
        { id: trapDefinition, quantity: 1 },
        { id: wallDefinition, quantity: 1 },
      ],
    };
    let state = createGameAfterSetup({
      seed: `ordinary-ambush-${condition}`,
      corpDeck: deck,
      runnerDeck: decks.runner!,
    });
    state = act(
      state,
      "corp",
      getLegalActions(state, "corp").find(
        (offer) => offer.type === "mandatory_draw",
      )!.actionId,
    );
    const board = RealEngineFixtureBuilder.forState(state)
      .withCorpHqSize(0)
      .withCorpCardInHq(trapDefinition)
      .withCorpCredits(12)
      .withRunnerCredits(0)
      .withCorpIceOnServer("r2", DOG);
    if (condition === "stopped")
      board.withRezzedCorpIceOnServer("r1", wallDefinition);
    else board.withCorpIceOnServer("r1", wallDefinition);
    const decisionInput = buildAiDecisionInput(state, "corp", {
      difficulty: "hard",
      ownDeckSnapshot: {
        deckSnapshotId: deck.id,
        side: "corp",
        cards: deck.cards.map((card) => ({
          cardId: card.id,
          quantity: card.quantity,
        })),
      },
    });
    const intent = decisionInput.ownCorpStrategicIntent!;
    decisionInput.ownCorpStrategicIntent = {
      ...intent,
      punishPlan: ["corp.ambush_bluff"],
      rejectedIntents: [],
      confidence: "high",
    };
    const trap = decisionInput.playerView.own.gripOrHq.find(
      (card) => card.definitionId === trapDefinition,
    )!;
    const offers = decisionInput.legalActions.filter(
      (offer) =>
        offer.type === "install_card" && offer.source === trap.instanceId,
    );
    expect(offers.map((offer) => offer.payload?.serverId)).toEqual(
      expect.arrayContaining(["r1", "r2", "new_remote"]),
    );
    const candidates = buildActionSemanticCandidates({
      legalActions: decisionInput.legalActions,
      observerSide: "corp",
      stateVersion: state.stateVersion,
      visibleSourceDefinitionsByInstanceId:
        visibleSourceDefinitionsByInstanceId(decisionInput.playerView),
      cardSemanticProfilesByDefinitionId:
        buildActionCardSemanticProfilesByDefinitionId(),
    });
    const signal = buildCorpAmbushPlanSignals({
      input: decisionInput,
      candidates,
      previous: undefined,
      reservedScoreServerIds: new Set(condition === "reserved" ? ["r1"] : []),
    }).find((candidate) => candidate.sourceInstanceId === trap.instanceId)!;
    expect(signal.serverId).toBe("r2");
    const install = offers.find(
      (offer) => offer.actionId === signal.installRoute?.actionId,
    )!;
    expect(install?.payload?.serverId).toBe("r2");

    if (condition === "stopped") {
      const decision = chooseCorpAction(decisionInput);
      expect(decision.actionId).toBe(install.actionId);
      expect(
        decision.decisionDebug?.planFirstDecision?.selectedPlan?.moduleId,
      ).toBe("corp.ambush_and_bluff");
    }
    const after = act(state, "corp", install.actionId);
    expect(
      after.corp.servers.find((server) => server.id === "r2")?.root,
    ).toContain(trap.instanceId);
    const replay = replayEvents(state, after.eventLog.slice(state.eventLog.length));
    expect(replay.ok).toBe(true);
    expect(hashState(replay.state)).toBe(hashState(after));
  },
);

it("installs the empty-R&D rescue before score funding, then recycles after the last click", () => {
  let state = fixture();
  RealEngineFixtureBuilder.forState(state)
    .withCorpCardInHq(BEL)
    .withCorpCardInHq(60)
    .withCorpCardInHq(63)
    .withCorpCredits(2);
  for (const id of state.corp.rd) {
    state.corp.archives.push(id);
    state.cardInstances[id] = {
      ...state.cardInstances[id]!,
      zone: { side: "corp", zone: "archives" },
      faceup: false,
    };
  }
  state.corp.rd = [];
  state.corp.clicks = 1;
  const sourceId = state.corp.hq.find(
    (id) => state.cardInstances[id]!.definitionId === BEL,
  )!;
  const installed = chooseAndApply(state, "corp");
  expect(installed.action).toMatchObject({
    type: "install_card",
    source: sourceId,
    costs: [{ clicks: 1 }],
    payload: { cardId: sourceId, placement: "root", serverId: "new_remote" },
  });
  const remote = installed.state.corp.servers.find((s) => s.root.includes(sourceId))!;
  expect(remote.id).not.toBe("r1");
  expect(
    installed.decision.decisionDebug?.planFirstDecision?.selectedPlan?.moduleId,
  ).toBe("corp.ambush_and_bluff");
  state = installed.state;
  expect(state.corp.clicks).toBe(0);
  const before = hashState(state);
  const legal = getLegalActions(state, "corp");
  expect(
    legal.some((a) => a.type === "rez_card" && a.payload?.cardId === sourceId),
  ).toBe(true);
  expect(
    legal.some((a) =>
      ["gain_credit", "draw_card", "install_card", "advance_card"].includes(
        a.type,
      ),
    ),
  ).toBe(false);
  expect(hashState(state)).toBe(before);
  const recycled = chooseAndApply(state, "corp");
  expect(recycled.action).toMatchObject({
    type: "rez_card",
    source: sourceId,
    costs: [{ credits: 0 }],
    payload: { cardId: sourceId, serverId: remote.id },
  });
  expect(
    recycled.decision.decisionDebug?.planFirstDecision?.selectedPlan?.moduleId,
  ).toBe("corp.ambush_and_bluff");
  expect(recycled.state.corp.rd).toEqual([sourceId]);
  expect(recycled.state.corp.clicks).toBe(0);
  expect(recycled.state.corp.credits).toBe(2);
  state = turnAction(recycled.state, "corp", "end_turn");
  state = turnAction(state, "runner", "end_turn");
  expect(state.corp.rd).toEqual([sourceId]);
  state = turnAction(state, "corp", "mandatory_draw");
  expect(state.corp.rd).toHaveLength(0);
  expect(state.corp.hq).toContain(sourceId);
  expect(state.winner).toBeNull();
});

const TRAP = 557;
const EXPERIMENTAL_AI = 535;
const SEALED_SHIPMENT = 723;
const CITY_SURVEILLANCE = 525;

function accessTrapPosition(definitionId: number, credits: number, clicks = 1) {
  const deck = {
    ...decks.corp!,
    cards: [...decks.corp!.cards, { id: definitionId, quantity: 1 }],
  };
  let state = createGameAfterSetup({
    seed: ["access-trap", definitionId, credits, clicks].join("-"),
    corpDeck: deck,
    runnerDeck: decks.runner!,
  });
  const mandatory = getLegalActions(state, "corp").find(
    (action) => action.type === "mandatory_draw",
  )!;
  state = act(state, "corp", mandatory.actionId);
  RealEngineFixtureBuilder.forState(state)
    .withCorpHqSize(0)
    .withCorpCardInHq(definitionId)
    .withCorpCredits(credits)
    .withRunnerGripSize(3);
  if (definitionId === EXPERIMENTAL_AI)
    RealEngineFixtureBuilder.forState(state).withRunnerProgramInstalled(151);
  state.corp.clicks = clicks;
  const sourceId = state.corp.hq.find(
    (id) => state.cardInstances[id]?.definitionId === definitionId,
  )!;
  expect(sourceId).toBeDefined();
  const decisionInput = (current: GameState) => {
    const input = buildAiDecisionInput(current, "corp", {
      difficulty: "hard",
      ownDeckSnapshot: {
        deckSnapshotId: deck.id,
        side: "corp",
        cards: deck.cards.map(({ id, quantity }) => ({ cardId: id, quantity })),
      },
    });
    input.ownCorpStrategicIntent = {
      ...input.ownCorpStrategicIntent!,
      punishPlan: ["corp.ambush_bluff"],
      rejectedIntents: [],
      confidence: "high",
    };
    return input;
  };
  return { state, sourceId, decisionInput };
}

it.each([
  { definitionId: TRAP, credits: 0, rezCredits: 0 },
  { definitionId: EXPERIMENTAL_AI, credits: 1, rezCredits: 2 },
])(
  "keeps $definitionId in HQ when the last click cannot fund access",
  ({ definitionId, credits, rezCredits }) => {
    const { state, sourceId, decisionInput } = accessTrapPosition(
      definitionId,
      credits,
    );
    const input = decisionInput(state);
    const install = input.legalActions.find(
      (action) => action.type === "install_card" && action.source === sourceId,
    )!;
    expect(install.payload).toMatchObject({
      postInstallRezQuoteComplete: true,
      postInstallRezQuoteCardId: sourceId,
      postInstallRezQuoteTargetServerId: "new_remote",
      postInstallRezQuoteExpiresAtStateVersion: state.stateVersion,
      postInstallRezQuoteFinalCredits: rezCredits,
      postInstallRezQuoteMandatoryAgendaPointCost: 0,
    });
    const decision = chooseCorpAction(input);
    const selected = input.legalActions.find(
      (action) => action.actionId === decision.actionId,
    )!;
    expect(selected.type).not.toBe("install_card");
    expect(decision.fallbackUsed).toBe(false);
    expect(act(state, "corp", selected.actionId).corp.hq).toContain(sourceId);
  },
);

it("funds access before the paid trap can take the last click", () => {
  const { state, sourceId, decisionInput } = accessTrapPosition(TRAP, 3, 2);
  RealEngineFixtureBuilder.forState(state)
    .withRezzedCorpIceOnServer("hq", DOG)
    .withRezzedCorpIceOnServer("rd", 70);
  const input = decisionInput(state);
  const decision = chooseCorpAction(input);
  const funding = input.legalActions.find(
    (action) => action.actionId === decision.actionId,
  )!;
  expect(funding.type).toBe("gain_credit");
  const funded = act(state, "corp", funding.actionId);
  expect(funded.corp.credits).toBe(4);
  expect(funded.corp.clicks).toBe(1);

  const next = decisionInput(funded);
  const setup = chooseCorpAction(next);
  const install = next.legalActions.find(
    (action) => action.actionId === setup.actionId,
  )!;
  expect(install).toMatchObject({ type: "install_card", source: sourceId });
  expect(setup.decisionDebug?.planFirstDecision?.selectedPlan?.moduleId).toBe(
    "corp.ambush_and_bluff",
  );
});

it.each([
  { definitionId: TRAP, credits: 9, payment: 4, tags: 1, needsRez: true },
  {
    definitionId: SEALED_SHIPMENT,
    credits: 2,
    payment: 2,
    tags: 0,
    needsRez: false,
  },
])(
  "delays reveal and pays the native access effect of $definitionId",
  ({ definitionId, credits, payment, tags, needsRez }) => {
    const {
      state: initial,
      sourceId,
      decisionInput,
    } = accessTrapPosition(definitionId, credits);
    const initialInput = decisionInput(initial);
    const installDecision = needsRez
      ? chooseCorpAction(initialInput)
      : undefined;
    const install = initialInput.legalActions.find((action) =>
      installDecision
        ? action.actionId === installDecision.actionId
        : action.type === "install_card" && action.source === sourceId,
    )!;
    expect(install).toMatchObject({ type: "install_card", source: sourceId });
    let state = act(initial, "corp", install.actionId);
    const remote = state.corp.servers.find((entry) =>
      entry.root.includes(sourceId),
    )!;

    const endInput = decisionInput(state);
    expect(
      endInput.legalActions.some(
        (action) => action.type === "rez_card" && action.source === sourceId,
      ),
    ).toBe(true);
    const end = chooseCorpAction(endInput);
    expect(
      endInput.legalActions.find((action) => action.actionId === end.actionId)
        ?.type,
    ).toBe("end_turn");
    state = act(state, "corp", end.actionId!);
    expect(state.cardInstances[sourceId]?.rezzed).toBe(false);
    expect(
      getPlayerView(state, "runner").servers.find(
        (entry) => entry.id === remote.id,
      )?.root,
    ).toMatchObject([{ known: false }]);

    const run = getLegalActions(state, "runner").find(
      (action) =>
        action.type === "start_run" && action.payload?.serverId === remote.id,
    )!;
    state = act(state, "runner", run.actionId);
    const rezzedSources: (string | undefined)[] = [];
    for (let step = 0; step < 8 && !state.pendingChoice; step++) {
      if (state.activeSide === "corp") {
        const current = decisionInput(state);
        const choice = chooseCorpAction(current);
        const action = current.legalActions.find(
          (offer) => offer.actionId === choice.actionId,
        )!;
        if (action.type === "rez_card") {
          rezzedSources.push(action.source);
          expect(state.timingPoint).toBe("run.movement_rez_window");
          expect(
            choice.decisionDebug?.planFirstDecision?.selectedPlan?.moduleId,
          ).toBe("corp.ambush_and_bluff");
        } else {
          expect(action.type).toBe("decline_rez");
        }
        state = act(state, "corp", action.actionId, choice.selectedChoices);
      } else {
        const action = getLegalActions(state, "runner").find(
          (offer) =>
            offer.type === "continue_run" || offer.type === "access_card",
        )!;
        state = act(state, "runner", action.actionId);
      }
    }
    expect(rezzedSources).toEqual(needsRez ? [sourceId] : []);
    expect(state.pendingChoice?.sourceCardInstanceId).toBe(sourceId);
    const pay = chooseCorpAction(decisionInput(state));
    expect(pay.selectedChoices?.selectedOptionIds).toEqual(["pay"]);
    expect(pay.decisionDebug?.planFirstDecision?.selectedPlan?.moduleId).toBe(
      "corp.ambush_and_bluff",
    );
    state = act(state, "corp", pay.actionId!, pay.selectedChoices);
    expect(state.corp.credits).toBe(credits - payment);
    expect(state.runner.tags).toBe(tags);
    expect(state.runner.grip).toHaveLength(0);

    const replay = replayEvents(
      initial,
      state.eventLog.slice(initial.eventLog.length),
    );
    expect(replay.ok).toBe(true);
    expect(hashState(replay.state)).toBe(hashState(state));
  },
);

it("still rezzes persistent draw-to-tag pressure in the Corp main window", () => {
  const { state, sourceId, decisionInput } = accessTrapPosition(
    CITY_SURVEILLANCE,
    9,
  );
  const install = getLegalActions(state, "corp").find(
    (action) => action.type === "install_card" && action.source === sourceId,
  )!;
  const installed = act(state, "corp", install.actionId);
  const input = decisionInput(installed);
  const decision = chooseCorpAction(input);
  const rez = input.legalActions.find(
    (action) => action.actionId === decision.actionId,
  )!;
  expect(rez).toMatchObject({ type: "rez_card", source: sourceId });
  expect(
    decision.decisionDebug?.planFirstDecision?.selectedPlan?.moduleId,
  ).toBe("corp.punish_campaign");
  expect(
    act(installed, "corp", rez.actionId).cardInstances[sourceId]?.rezzed,
  ).toBe(true);
});
