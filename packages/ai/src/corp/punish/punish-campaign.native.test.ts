import {
  applyAction,
  createGame,
  getLegalActions,
  hashState,
  playerRuleQueries,
  replayEvents,
  validateGameState,
} from "@netgrid/engine";
import {
  ORIGINALSET_DEFAULT_DECKS,
  type DeckDefinition,
} from "@netgrid/shared";
import { afterEach, expect, it } from "vitest";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import { RealEngineFixtureBuilder } from "../../evaluation/real-engine-fixture-builder";
import { residentPlanPortfolioSnapshot } from "../../plans/resident-plan-portfolio-memory";
import { buildAiDecisionInput } from "../../runtime/ai-decision-input";
import { releaseAiMatchRuntime } from "../../runtime/match-runtime-memory";
import { punishForAction } from "./punish-outlook";
import {
  withDecisionLocalCorpPunishRouteQuotes,
  buildBoundedCorpPunishRouteRequests,
} from "./punish-route-quote-input";
import type { PunishState } from "./punish-types";

const SCORCHED = 514;
const BLOOD_CAT = 522;
const LELAND = 379;
const BIOWEAPONS = 402;
const WALL = 491;
const HUNTER = 461;
const matches = new Set<string>();

afterEach(() => {
  for (const id of matches) releaseAiMatchRuntime(id);
  matches.clear();
});

function position(options: {
  clicks: number;
  credits: number;
  score?: boolean;
  cat?: "active" | "inactive";
  leland?: number;
  debt?: number;
  grant?: boolean;
}) {
  const corpDeck: DeckDefinition = {
    id: "punish-current-turn",
    name: "Current turn",
    identity: ORIGINALSET_DEFAULT_DECKS.corp.identity,
    side: "corp",
    cards: [
      SCORCHED, BLOOD_CAT, BIOWEAPONS, WALL, HUNTER, 404,
      ...(options.grant ? [117] : []),
    ].map((id) => ({
      id,
      quantity: id === 404 ? 8 : 1,
    })),
  };
  const initial = createGame({
    seed: "punish-current-turn",
    setupMode: "completed",
    traceRulesProfile: "classic_blind",
    corpDeck,
    runnerDeck: {
      id: "runner-prevention",
      name: "Prevention",
      identity: ORIGINALSET_DEFAULT_DECKS.runner.identity,
      side: "runner",
      cards: [
        { id: LELAND, quantity: 1 },
        { id: 251, quantity: 12 },
      ],
    },
  });
  matches.add(initial.matchId);
  const builder = RealEngineFixtureBuilder.forState(initial)
    .withCorpHqSize(0)
    .withCorpCardInHq(SCORCHED)
    .withCorpCredits(options.credits)
    .withRezzedCorpIceOnServer("rd", HUNTER)
    .withRunnerCredits(options.leland ?? 1)
    .withRunnerTags(options.cat ? 0 : 1);
  if (options.score)
    builder
      .withCorpRemoteRoot("r1", BIOWEAPONS, 3)
      .withRezzedCorpIceOnServer("r1", WALL);
  if (options.cat) {
    const active = options.cat === "active";
    builder.withCorpRemoteRoot("r2", BLOOD_CAT, 0, {
      rezzed: active,
      faceup: active,
    });
  }
  if (options.leland !== undefined) builder.withRunnerResourceInstalled(LELAND);
  builder.withRunnerGripSize(3);
  initial.phase = "corp_action_phase";
  initial.timingPoint = "corp_action.main";
  initial.corp.clicks = options.clicks;
  if (options.debt) {
    initial.actionEconomy = {
      ...initial.actionEconomy,
      corpCreditForfeitDebt: { remaining: options.debt },
    };
  }
  if (options.grant)
    builder.withCorpRemoteRoot("r3", 117, 1, { rezzed: true, faceup: true });
  expect(validateGameState(initial).ok).toBe(true);
  let state = initial;
  if (options.grant) {
    const source = initial.corp.servers.find((s) => s.id === "r3")!.root[0]!;
    const grant = getLegalActions(initial, "corp").find(
      (a) => a.source === source && a.type === "activated_card_ability",
    )!;
    const r = applyAction(initial, {
      matchId: initial.matchId,
      side: "corp",
      actionId: grant.actionId,
      clientKnownStateVersion: initial.stateVersion,
    });
    if (!r.ok) throw Error(r.error.code);
    state = r.state;
    expect(state.corpTemporaryInstallRezCredits?.remaining).toBe(3);
  }
  const input = () =>
    buildAiDecisionInput(state, "corp", {
      difficulty: "hard",
      ownDeckSnapshot: {
        deckSnapshotId: corpDeck.id,
        side: "corp",
        cards: corpDeck.cards.map(({ id, quantity }) => ({
          cardId: id,
          quantity,
        })),
      },
    });
  function act() {
    const current = input();
    const d = chooseAiAction(current, playerRuleQueries(state, "corp"));
    expect(d.fallbackUsed).toBe(false);
    const plan = d.decisionDebug?.planFirstDecision;
    const root = residentPlanPortfolioSnapshot(current)?.instances.find(
      (instance) => instance.instanceId === plan?.rootPlanInstanceId,
    );
    const action = current.legalActions.find((a) => a.actionId === d.actionId)!;
    expect(action.expiresAtStateVersion).toBe(state.stateVersion);
    const r = applyAction(state, {
      matchId: state.matchId,
      side: "corp",
      actionId: action.actionId,
      clientKnownStateVersion: state.stateVersion,
      ...(d.selectedChoices ? { selectedChoices: d.selectedChoices } : {}),
    });
    if (!r.ok) throw Error(r.error.message);
    state = r.state;
    return { action, plan, root, d };
  }
  function respond(option: "bid_0" | "prevent" | "pass") {
    const reply = getLegalActions(state, "runner").find(
      (a) => a.type === "resolve_choice",
    )!;
    const choice = reply.choiceRequirements![0]!;
    if (option === "bid_0") expect(choice.optionIds).toEqual(["bid_0"]);
    else expect(choice.optionIds).toContain("pass");
    const active = choice.optionIds!.filter((id) => id !== "pass");
    expect(active).toHaveLength(1);
    const r = applyAction(state, {
      matchId: state.matchId,
      side: "runner",
      actionId: reply.actionId,
      clientKnownStateVersion: state.stateVersion,
      selectedChoices: {
        choiceId: choice.choiceId,
        selectedOptionIds: option === "pass" ? ["pass"] : active,
      },
    });
    if (!r.ok) throw Error(r.error.message);
    state = r.state;
  }
  function finish() {
    expect(state.winner).toBe("corp");
    expect(state.eventLog.at(-1)?.publicPayload.gameEndReason).toBe("flatline");
    checkReplay();
  }
  function checkReplay() {
    expect(validateGameState(state).ok).toBe(true);
    const replay = replayEvents(
      initial,
      state.eventLog.slice(initial.eventLog.length),
    );
    if (!replay.ok) throw Error("Punish replay failed");
    expect(hashState(replay.state)).toBe(hashState(state));
  }
  return { input, act, respond, checkReplay, finish, current: () => state };
}

it("funds a lethal route across two basic clicks before scoring, keeping one parent and repricing each step", () => {
  const game = position({ clicks: 3, credits: 1, score: true });
  expect(game.input().legalActions.some((a) => a.type === "advance_card")).toBe(
    true,
  );
  const roots = new Set();
  for (const gap of [2, 1, 0]) {
    const { plan, root, action } = game.act();
    expect(root?.moduleId).toBe("corp.punish_campaign");
    roots.add(root!.instanceId);
    const route = (root!.moduleState as PunishState).signal.routeContract!;
    expect(route).toMatchObject({
      quoteStateVersion: action.expiresAtStateVersion,
      horizon: gap ? "fund" : "execute",
      fundingGap: gap,
    });
    expect(plan?.priority?.effectiveClass).toBe("P1");
    expect(plan?.selectedPlan).toMatchObject({
      moduleId: gap ? "corp.economy" : "corp.execute_punish_sequence",
      parentInstanceId: root!.instanceId,
      parentNeedId: gap ? route.fundingNeedId : route.executionNeedId,
    });
    if (gap) {
      expect(action).toMatchObject({
        type: "gain_credit",
        source: "basic_action",
      });
      expect(route.fundingActionIds).toEqual([action.actionId]);
    } else expect(action.actionId).toBe(route.currentHeadActionId);
  }
  expect(roots.size).toBe(1);
  game.finish();
});

it("reserves the damage click and does not promise a late second payment", () => {
  const game = position({ clicks: 2, credits: 1, score: true });
  expect(game.input().legalActions.some((a) => a.type === "gain_credit")).toBe(
    true,
  );
  expect(game.act().plan?.selectedPlan?.moduleId).toBe("corp.score_agenda");
  expect(game.act().action.type).toBe("score_agenda");
  expect(game.current().winner).toBeNull();
});

it("deducts a single income debt once and still reserves the damage click", () => {
  const funded = position({ clicks: 3, credits: 2, debt: 1, score: true });
  for (const balance of [2, 3]) {
    const { action, plan } = funded.act();
    expect(action.type).toBe("gain_credit");
    expect(plan?.priority?.effectiveClass).toBe("P1");
    expect(funded.current().corp.credits).toBe(balance);
  }
  expect(funded.act().action.type).toBe("play_operation");
  funded.finish();
});

it("keeps the scoring line when an outstanding debt consumes the first of two needed credits", () => {
  const short = position({ clicks: 3, credits: 1, debt: 1, score: true });
  expect(short.act().plan?.selectedPlan?.moduleId).toBe("corp.score_agenda");
  expect(short.act().action.type).toBe("score_agenda");
  short.checkReplay();
});

it.each([0, 1])(
  "distinguishes a payable prevention credit, runner pool %i",
  (leland) => {
    const game = position({ clicks: 1, credits: 3, leland });
    const actions = game.input().legalActions;
    expect(actions.some((a) => a.type === "trash_resource")).toBe(true);
    expect(actions.some((a) => a.type === "play_operation")).toBe(true);
    const { plan, action } = game.act();
    expect(plan?.selectedPlan?.moduleId).toBe("corp.execute_punish_sequence");
    expect(action.type).toBe("play_operation");
    if (leland) {
      expect(plan?.priority?.effectiveClass).toBe("P3");
      game.respond("prevent");
      expect(game.current().runner.credits).toBe(0);
      expect(game.current().runner.grip).toHaveLength(0);
      expect(game.current().winner).toBeNull();
      game.checkReplay();
    } else {
      expect(plan?.priority?.effectiveClass).toBe("P1");
      game.finish();
    }
  },
);

it.each(["prevent", "pass"] as const)(
  "gives the same damage bounds before the visible prevention decision, then resolves %s",
  (answer) => {
    const game = position({ clicks: 1, credits: 3, leland: 1 });
    const input = withDecisionLocalCorpPunishRouteQuotes(
      game.input(),
      playerRuleQueries(game.current(), "corp").quoteCorpPunishRoute,
    );
    const operation = input.legalActions.find(
      (a) => a.type === "play_operation",
    )!;
    const order = punishForAction(input, operation.actionId)!.orders[0]!;
    expect(order.damageAgainstGrip).toBe("response");
    expect(order.damage.effectiveDamage).toMatchObject({
      minimum: 3,
      maximum: 4,
    });
    expect(game.act().action.actionId).toBe(operation.actionId);
    game.respond(answer);
    if (answer === "pass") game.finish();
    else {
      expect(game.current().winner).toBeNull();
      game.checkReplay();
    }
  },
);

it("binds a rezzed trace asset to the exact bid, then re-quotes damage after the runner answer", () => {
  const game = position({ clicks: 2, credits: 4, cat: "active" });
  const { action, plan, root } = game.act();
  expect(action.type).toBe("activated_card_ability");
  expect(plan?.selectedPlan?.moduleId).toBe("corp.execute_punish_sequence");
  expect(plan?.priority?.effectiveClass).toBe("P1");
  const route = (root!.moduleState as PunishState).signal.routeContract!;
  expect(route).toMatchObject({
    currentHeadActionId: action.actionId,
    totalCorpCredits: 4,
    order: [
      { sourceCardInstanceId: action.source, kind: "trace_tag" },
      { sourceCardDefinitionId: SCORCHED, kind: "meat_damage" },
    ],
    traceBidBinding: {
      sourceCardInstanceId: action.source,
      sourceDefinitionId: BLOOD_CAT,
      amount: 1,
    },
  });
  expect(game.act().d.selectedChoices?.selectedOptionIds).toEqual(["bid_1"]);
  game.respond("bid_0");
  expect(game.current().runner.tags).toBe(1);
  const hit = game.act();
  expect(hit.root?.instanceId).toBe(root?.instanceId);
  expect(hit.plan?.selectedPlan?.parentNeedId).not.toBe(route.executionNeedId);
  expect(hit.action.type).toBe("play_operation");
  expect(hit.action.source).toBe(route.order![1]!.sourceCardInstanceId);
  game.finish();
});

it.each([
  { credits: 3, clicks: 2, win: false },
  { credits: 3, clicks: 3, win: true },
  { credits: 4, clicks: 2, win: true },
  { credits: 0, clicks: 2, win: false },
])("reserves a real trace bid before the hit with $credits free credits and $clicks clicks", ({ credits, clicks, win }) => {
  const game = position({ clicks, credits, cat: "active", grant: true });
  const first = game.act();
  if (!win) {
    expect(first.plan?.priority?.effectiveClass).not.toBe("P1");
    expect(first.root?.moduleId).toBe("corp.defend_servers");
    expect(game.current().winner).toBeNull();
    game.checkReplay();
    return;
  }
  expect(first.plan?.priority?.effectiveClass).toBe("P1");
  const route = (first.root!.moduleState as PunishState).signal.routeContract!;
  expect(route).toMatchObject({
    totalCorpCredits: 4, corpResponseCredits: 1, fundingGap: 4 - credits,
  });
  if (credits < 4) {
    expect(first.action.type).toBe("gain_credit");
    expect(route.traceBidBinding).toBeUndefined();
    expect(route.currentHeadActionId).toBeUndefined();
  }
  const trace = credits < 4 ? game.act() : first;
  expect(trace.action.source).toBe(route.order![0]!.sourceCardInstanceId);
  expect(trace.action.type).toBe("activated_card_ability");
  expect(game.act().d.selectedChoices?.selectedOptionIds).toEqual(["bid_1"]);
  game.respond("bid_0");
  expect(game.current().runner.tags).toBe(1);
  expect(game.act().action.source).toBe(route.order![1]!.sourceCardInstanceId);
  expect(game.current().corp.credits).toBe(3);
  game.finish();
});

it("does not promote an unrezzed asset to a current trace head", () => {
  const game = position({ clicks: 2, credits: 4, cat: "inactive" });
  expect(buildBoundedCorpPunishRouteRequests(game.input())).toEqual([]);
});