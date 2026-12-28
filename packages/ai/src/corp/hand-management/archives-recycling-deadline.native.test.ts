import { printedRez } from "../../test-fixtures/printed-card.test-support";
import { afterEach, expect, it } from "vitest";
import type { DeckDefinition, GameState, LegalAction } from "@netgrid/shared";
import {
  applyAction,
  createGameAfterSetup,
  getLegalActions,
  getPlayerView,
  hashState,
  replayEvents,
  validateGameState,
} from "@netgrid/engine";
import { RealEngineFixtureBuilder } from "../../evaluation/real-engine-fixture-builder";
import { buildAiDecisionInput } from "../../runtime/ai-decision-input";
import { buildAiDecisionInputDto } from "../../input-dto";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import type { AiDeckStrategyDeckSnapshot } from "../../deck-strategy-snapshot";
import { releaseAiMatchRuntime } from "../../runtime/match-runtime-memory";
import fixture from "../../runner/hand-development/fixtures/wartungsfenster-test-decks.json";
import { PlanResolutionFailure } from "../../plans/plan-resolution-failure";

const matches = new Set<string>();
afterEach(() => {
  for (const id of matches) releaseAiMatchRuntime(id);
  matches.clear();
});

function apply(
  state: GameState,
  action: LegalAction,
  choices?: Record<string, unknown>,
) {
  const before = structuredClone(state);
  const result = applyAction(state, {
    matchId: state.matchId,
    side: action.side,
    actionId: action.actionId,
    clientKnownStateVersion: state.stateVersion,
    ...(choices ? { selectedChoices: choices } : {}),
  });
  expect(result.ok).toBe(true);
  if (!result.ok) throw Error(result.error.code);
  expect(validateGameState(result.state).ok).toBe(true);
  const replay = replayEvents(before, [result.event]);
  expect(replay.ok).toBe(true);
  expect(replay.errors).toEqual([]);
  expect(replay.actualFinalStateHash).toBe(hashState(result.state));
  return result.state;
}

function initial(mode = "funded", preserveVirus = false) {
  const matchId = `native-archives-draw-deadline-${mode}`;
  matches.add(matchId);
  const runnerDeck = fixture.decks.runner as DeckDefinition;
  let state = createGameAfterSetup({
    matchId,
    seed: matchId,
    corpDeck: fixture.decks.corp as DeckDefinition,
    runnerDeck: preserveVirus
      ? { ...runnerDeck, cards: [...runnerDeck.cards, { id: 367, quantity: 1 }] }
      : runnerDeck,
  });
  state = apply(
    state,
    getLegalActions(state, "corp").find((a) => a.type === "mandatory_draw")!,
  );
  RealEngineFixtureBuilder.forState(state)
    .withCorpCredits(43)
    .withRunnerCredits(0)
    .withCorpHqSize(0)
    .withCorpRemoteRoot("r1", 646, 5)
    .withRezzedCorpIceOnServer("hq", 622)
    .withRezzedCorpIceOnServer("rd", 654)
    .withRezzedCorpIceOnServer("archives", 635);
  const source = state.corp.servers
    .flatMap((s) => s.root)
    .find((id) => state.cardInstances[id]!.definitionId === 646)!;
  state = apply(
    state,
    getLegalActions(state, "corp").find(
      (a) => a.type === "score_agenda" && a.source === source,
    )!,
  );
  RealEngineFixtureBuilder.forState(state).withCorpRemoteRoot("r1", 675);
  const server = state.corp.servers.find((s) => s.id === "r1")!;
  const cold = server.root.find(
    (id) => state.cardInstances[id]!.definitionId === 675,
  )!;
  server.root = server.root.filter((id) => id !== cold);
  state.corp.archives.push(cold);
  Object.assign(state.cardInstances[cold]!, {
    zone: { side: "corp", zone: "archives" },
    faceup: true,
    rezzed: false,
  });
  for (const id of state.corp.rd.splice(0)) {
    state.corp.archives.push(id);
    Object.assign(state.cardInstances[id]!, {
      zone: { side: "corp", zone: "archives" },
      faceup: mode !== "source_only",
      rezzed: false,
    });
  }
  if (mode === "zero_pool") state.corp.credits = 0;
  if (mode === "no_function_action") state.corp.clicks = 1;
  if (mode.startsWith("mandatory_two"))
    state.purgeableRunnerVirusCounters = { corp: { skivviss: 1 } };
  if (preserveVirus)
    RealEngineFixtureBuilder.forState(state).withRunnerResourceInstalled(367);
  if (mode === "mandatory_two_short_actions") state.corp.clicks = 2;
  if (mode === "mandatory_two_few_targets") {
    const remaining = getPlayerView(state, "corp").own.heapOrArchives.find(
      (card) =>
        card.instanceId !== cold && card.faceup && card.type !== "agenda",
    )!;
    for (const id of state.corp.archives)
      state.cardInstances[id]!.faceup =
        id === cold || id === remaining.instanceId;
  }
  expect(validateGameState(state).ok).toBe(true);
  expect(state.cardInstances[source]!.counters?.rebuild).toBe(3);
  expect(state.corp.rd).toEqual([]);
  return { state, source, cold };
}

function input(state: GameState) {
  const current = buildAiDecisionInput(state, "corp", {
    difficulty: "hard",
    ownDeckSnapshot: fixture.snapshots.corp as AiDeckStrategyDeckSnapshot,
  });
  Object.assign(current, buildAiDecisionInputDto(current));
  expect(current).not.toHaveProperty("testOnlyGameState");
  expect(current.playerView.opponent).not.toHaveProperty("gripOrHq");
  return current;
}

function choose(state: GameState) {
  const current = input(state),
    before = hashState(state);
  const decision = chooseAiAction(current);
  const action = current.legalActions.find(
    (a) => a.actionId === decision.actionId,
  );
  expect(action).toBeDefined();
  expect(decision).toMatchObject({ fallbackUsed: false, timeoutUsed: false });
  expect(hashState(state)).toBe(before);
  return { input: current, decision, action: action! };
}

it("can prepare the free recycling source with an empty pool", () => {
  const f = initial("zero_pool");
  expect(printedRez(675)).toBe(0);
  const recovery = choose(f.state);
  expect(recovery.action).toMatchObject({
    type: "activated_card_ability",
    source: f.source,
    payload: { targetCardId: f.cold },
  });
  const clicks = f.state.corp.clicks;
  const installed = apply(f.state, recovery.action, recovery.decision.selectedChoices);
  expect(installed.corp.servers.some((server) => server.root.includes(f.cold))).toBe(true);
  expect(installed.corp.archives).not.toContain(f.cold);
  expect(installed.corp.credits).toBe(0);
  expect(installed.corp.clicks).toBe(clicks - 1);
  expect(installed.cardInstances[f.source]!.counters?.rebuild).toBe(2);
  const rez = choose(installed);
  expect(rez.decision.selectedChoices?.selectedOptionIds).toEqual(["rez"]);
  const rezzed = apply(installed, rez.action, rez.decision.selectedChoices);
  expect(rezzed.cardInstances[f.cold]!.rezzed).toBe(true);
  expect(rezzed.corp.credits).toBe(0);
  expect(rezzed.corp.rd).toHaveLength(0);
});
it.each([
  { requiredDrawCount: 1, preserveVirus: false, recycles: 1 },
  { requiredDrawCount: 2, preserveVirus: false, recycles: 1 },
  { requiredDrawCount: 2, preserveVirus: true, recycles: 2 },
])(
  "recovers, rezzes and covers $requiredDrawCount mandatory draws (Code Viral Cache: $preserveVirus)",
  ({ requiredDrawCount, preserveVirus, recycles }) => {
    const f = initial(requiredDrawCount === 1 ? "funded" : "mandatory_two", preserveVirus);
    let state = f.state;
    const before = structuredClone(state),
      recovery = choose(state);
    expect(recovery.input.playerView.corpMandatoryBaseDrawQuote).toMatchObject({
      baseCount: requiredDrawCount,
      virusDrawCount: requiredDrawCount - 1,
    });
    expect(recovery.action).toMatchObject({
      type: "activated_card_ability",
      source: f.source,
      payload: { targetCardId: f.cold },
    });
    expect(recovery.decision.decisionDebug?.planFirstDecision).toMatchObject({
      selectedPlan: { moduleId: "corp.defend_servers" },
      priority: { effectiveClass: "P3" },
      route: {
        actionId: recovery.action.actionId,
        stateVersion: state.stateVersion,
      },
    });
    const executor =
      recovery.decision.decisionDebug!.planFirstDecision!
        .leafExecutorInstanceId;
    state = apply(state, recovery.action, recovery.decision.selectedChoices);
    expect(state.cardInstances[f.source]!.counters?.rebuild).toBe(2);
    expect(state.cardInstances[f.cold]!.rezzed).toBe(false);
    expect(state.corp.rd).toEqual([]);
    const rez = choose(state);
    expect(rez.input.playerView.pendingChoice?.source).toBe(
      "corp.archives_root_install_rez",
    );
    expect(rez.input.playerView.corpMandatoryBaseDrawQuote).toMatchObject({
      baseCount: requiredDrawCount,
      virusDrawCount: requiredDrawCount - 1,
    });
    expect(rez.decision.selectedChoices?.selectedOptionIds).toEqual(["rez"]);
    expect(
      rez.decision.decisionDebug?.planFirstDecision?.selectedPlan?.moduleId,
    ).toBe("corp.defend_servers");
    expect(
      rez.decision.decisionDebug?.planFirstDecision?.leafExecutorInstanceId,
    ).toBe(executor);
    const cash = state.corp.credits;
    state = apply(state, rez.action, rez.decision.selectedChoices);
    expect(state.corp.credits).toBe(cash - printedRez(675));
    expect(state.cardInstances[f.cold]!.rezzed).toBe(true);
    expect(state.cardInstances[f.cold]!.maintenance).not.toBe(true);
    expect(state.corp.rd).toEqual([]);
    for (let count = 0; count < recycles; count++) {
      const recycle = choose(state);
      expect(recycle.action).toMatchObject({
        type: "activated_card_ability",
        source: f.cold,
      });
      expect(
        recycle.decision.decisionDebug?.planFirstDecision?.selectedPlan
          ?.moduleId,
      ).toBe("corp.hand_and_agenda_management");
      state = apply(state, recycle.action, recycle.decision.selectedChoices);
      const target = choose(state);
      expect(target.input.playerView.pendingChoice?.kind).toBe("select_cards");
      expect(
        target.decision.decisionDebug?.planFirstDecision?.selectedPlan
          ?.moduleId,
      ).toBe("corp.hand_and_agenda_management");
      state = apply(state, target.action, target.decision.selectedChoices);
      expect(state.corp.rd).toHaveLength(count + 1);
    }
    if (recycles < requiredDrawCount) {
      const purge = choose(state);
      expect(purge.action.type).toBe("purge_runner_virus_counters");
      expect(purge.decision.decisionDebug?.planFirstDecision).toMatchObject({
        selectedPlan: { moduleId: "corp.respond_to_virus_pressure" },
        route: { actionId: purge.action.actionId, stateVersion: state.stateVersion },
      });
      state = apply(state, purge.action, purge.decision.selectedChoices);
      expect(state.corpActionDebt?.forgoActionsPending).toBe(3);
      expect(state.purgeableRunnerVirusCounters?.corp?.skivviss).toBeUndefined();
    }
    expect(state.pendingChoice).toBeUndefined();
    expect(state.corp.rd).toHaveLength(recycles);
    expect(getPlayerView(state, "corp").corpMandatoryBaseDrawQuote?.baseCount).toBe(recycles);
    expect(state.corp.clicks).toBe(2 - recycles);
    expect(state.cardInstances[state.corp.rd[0]!]!.definitionId).not.toBe(675);
    expect(state.cardInstances[state.corp.rd[0]!]!.faceup).toBe(false);
    const replay = replayEvents(
      before,
      state.eventLog.filter((e) => e.stateVersionAfter > before.stateVersion),
    );
    expect(replay.ok).toBe(true);
    expect(replay.errors).toEqual([]);
    expect(replay.actualFinalStateHash).toBe(hashState(state));
  },
);

it.each([
  "no_function_action",
  "source_only",
  "mandatory_two_short_actions",
  "mandatory_two_few_targets",
])("does not admit incomplete recycling preparation: %s", (mode) => {
  const f = initial(mode),
    head = choose(f.state);
  expect(head.action.payload?.targetCardId).not.toBe(f.cold);
});

it.each(["missing_quote", "more_draws", "no_remaining_target"])(
  "rechecks the actual optional rez frame: %s",
  (mode) => {
    const f = initial(`fresh_rez_${mode}`);
    const recovery = getLegalActions(f.state, "corp").find(
      (action) =>
        action.source === f.source && action.payload?.targetCardId === f.cold,
    )!;
    const state = apply(f.state, recovery);
    if (mode === "more_draws")
      state.purgeableRunnerVirusCounters = { corp: { skivviss: 2 } };
    if (mode === "no_remaining_target")
      for (const id of state.corp.archives)
        state.cardInstances[id]!.faceup = false;
    expect(validateGameState(state).ok).toBe(true);
    const current = input(state);
    expect(current.playerView.pendingChoice?.source).toBe(
      "corp.archives_root_install_rez",
    );
    if (mode === "missing_quote") {
      delete current.playerView.corpMandatoryBaseDrawQuote;
      expect(() => chooseAiAction(current)).toThrow(PlanResolutionFailure);
    } else {
      const decision = chooseAiAction(current);
      expect(decision).toMatchObject({
        fallbackUsed: false,
        timeoutUsed: false,
      });
      expect(decision.selectedChoices?.selectedOptionIds).toEqual(["decline"]);
    }
  },
);

it("fails visibly if the current mandatory-draw fact is missing", () => {
  const f = initial("missing_quote"),
    current = input(f.state);
  delete current.playerView.corpMandatoryBaseDrawQuote;
  expect(() => chooseAiAction(current)).toThrow(PlanResolutionFailure);
});
