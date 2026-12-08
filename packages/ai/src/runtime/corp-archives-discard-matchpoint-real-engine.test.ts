import { beforeEach, expect, it } from "vitest";
import {
  applyAction,
  createGameAfterSetup,
  getLegalActions,
  getPlayerView,
  hashState,
  replayEvents,
} from "@netgrid/engine";
import type { DeckDefinition, GameState } from "@netgrid/shared";
import {
  apply,
  assertReplay,
  offer,
} from "../../../../tests/maintenance-window/repair-reactive-group/fixture";
import catalog from "../../../../data/decks/standard-deck-catalog-1.0.0.json";
import { chooseCorpAction } from "../index";
import { ensureRunnerTurnFlags } from "../../../engine/src/game/state/turn-flags-counters";
import { assessCorpArchivesPaidAccess } from "../corp/defense/corp-defense-layer-certification";
import { resetResidentPlanPortfolioMemory } from "../plans/resident-plan-portfolio-memory";
import { RealEngineFixtureBuilder } from "../evaluation/real-engine-fixture-builder";
import { buildAiDecisionInput } from "./ai-decision-input";
import { selectedCorpDiscardChoiceOptionIds } from "./corp-discard-choice-selection";

beforeEach(() => resetResidentPlanPortfolioMemory());

function fixture(layers?: {
  runnerCredits: number;
  corpCredits: number;
  rezzed: boolean;
  innerIce?: number;
  creditSource?: "scored_reserve" | "root_rez_income";
  runnerActionDebt?: number;
}) {
  const deck = (id: string, side: "corp" | "runner") => {
    const d = catalog.decks.find((x) => x.standardDeckId === id)!;
    return {
      id,
      side,
      name: d.name,
      identity: d.identityCardId,
      cards: d.cards.map((c) => ({ id: c.cardId, quantity: c.quantity })),
    };
  };
  const corpDeck = deck("standard_corp_syds_ice_pfandhaus_2026_07_09", "corp");
  const runnerDeck = deck("standard_runner_bit_denial_lock", "runner");
  const creditSource =
    layers?.creditSource === "scored_reserve"
      ? 656
      : layers?.creditSource === "root_rez_income"
        ? 594
        : undefined;
  if (creditSource && !corpDeck.cards.some(({ id }) => id === creditSource))
    corpDeck.cards.push({ id: creditSource, quantity: 1 });
  if (layers) {
    const wall = corpDeck.cards.find(({ id }) => id === 449);
    if (wall) wall.quantity = Math.max(2, wall.quantity);
    else corpDeck.cards.push({ id: 449, quantity: 2 });
    if (!runnerDeck.cards.some(({ id }) => id === 251))
      runnerDeck.cards.push({ id: 251, quantity: 1 });
    if (
      layers.innerIce &&
      !corpDeck.cards.some(({ id }) => id === layers.innerIce)
    )
      corpDeck.cards.push({ id: layers.innerIce, quantity: 1 });
  }
  let state = createGameAfterSetup({
    seed: "existing-archives-discard-matchpoint",
    agendaPointsToWin: 7,
    corpDeck,
    runnerDeck,
    traceRulesProfile: "modern_open",
  });
  const draw = getLegalActions(state, "corp").find(
    (a) => a.type === "mandatory_draw",
  )!;
  const drawn = applyAction(state, {
    matchId: state.matchId,
    side: "corp",
    actionId: draw.actionId,
    clientKnownStateVersion: state.stateVersion,
  });
  if (!drawn.ok) throw Error(drawn.error.message);
  state = drawn.state;
  const setup = RealEngineFixtureBuilder.forState(state)
    .withCorpHqSize(0)
    .withCorpCredits(layers?.corpCredits ?? 5);
  if (layers)
    setup
      .withRunnerCredits(layers.runnerCredits)
      .withRunnerProgramInstalled(251);
  if (creditSource) {
    setup.withCorpRemoteRoot("r1", creditSource, creditSource === 656 ? 4 : 0);
    if (creditSource === 656) {
      state = apply(
        state,
        offer(
          state,
          "corp",
          (action) =>
            action.type === "score_agenda" &&
            state.cardInstances[action.source]?.definitionId === 656,
        ),
      );
    }
  }
  const moved = new Set<string>();
  const place = (definition: number, zone: "hq" | "archives") => {
    const card = Object.values(state.cardInstances).find(
      (c) => c.definitionId === definition && !moved.has(c.instanceId),
    )!;
    moved.add(card.instanceId);
    state.corp.rd = state.corp.rd.filter((id) => id !== card.instanceId);
    state.corp.hq = state.corp.hq.filter((id) => id !== card.instanceId);
    state.corp.archives = state.corp.archives.filter(
      (id) => id !== card.instanceId,
    );
    state.corp[zone].push(card.instanceId);
    card.zone = { side: "corp", zone };
    card.faceup = zone === "archives";
    return card.instanceId;
  };
  if (layers) {
    const archives = state.corp.servers.find(({ id }) => id === "archives")!;
    for (const definition of [layers.innerIce ?? 449, 449]) {
      const wall = place(definition, "archives");
      state.corp.archives.pop();
      archives.ice.push(wall);
      Object.assign(state.cardInstances[wall]!, {
        zone: { side: "corp", zone: "serverIce", serverId: "archives" },
        faceup: layers.rezzed,
        rezzed: layers.rezzed,
      });
    }
  }
  const existing = place(409, "archives");
  place(409, "hq");
  place(409, "hq");
  place(65, "hq");
  place(428, "hq");
  place(22, "hq");
  place(73, "hq");
  for (let n = 0; n < 2; n++) {
    const scoredId = place(66, "archives");
    state.corp.archives = state.corp.archives.filter((id) => id !== scoredId);
    state.runner.scoreArea.push(scoredId);
    state.cardInstances[scoredId]!.zone = { side: "runner", zone: "scoreArea" };
    state.cardInstances[scoredId]!.controller = "runner";
  }
  if (layers?.runnerActionDebt !== undefined)
    ensureRunnerTurnFlags(state).forgoNextActionsPending =
      layers.runnerActionDebt;
  state.corp.clicks = 0;
  const end = getLegalActions(state, "corp").find(
    (a) => a.type === "end_turn",
  )!;
  const ended = applyAction(state, {
    matchId: state.matchId,
    side: "corp",
    actionId: end.actionId,
    clientKnownStateVersion: state.stateVersion,
  });
  if (!ended.ok) throw Error(ended.error.message);
  return { state: ended.state, corpDeck, existing };
}

function corpInput(state: GameState, corpDeck: DeckDefinition) {
  return buildAiDecisionInput(state, "corp", {
    difficulty: "hard",
    ownDeckSnapshot: {
      deckSnapshotId: corpDeck.id,
      side: "corp",
      cards: corpDeck.cards.map(({ id: cardId, quantity }) => ({
        cardId,
        quantity,
      })),
    },
  });
}

it("binds a nonagenda discard through the existing hand owner and replays the native choice", () => {
  const { state, corpDeck, existing } = fixture();
  const input = corpInput(state, corpDeck);
  expect(
    input.playerView.own.heapOrArchives.find((c) => c.instanceId === existing)
      ?.agendaPoints,
  ).toBe(2);
  const before = hashState(state);
  const decision = chooseCorpAction(input);
  const native = getLegalActions(state, "corp").find(
    (a) => a.actionId === decision.actionId,
  )!;
  expect(native.type).toBe("resolve_choice");
  const pf = decision.decisionDebug!.planFirstDecision!;
  expect(pf.selectedPlan!.moduleId).toBe("corp.hand_and_agenda_management");
  expect(pf.selectedPlan!.phase).toBe("discard_window");
  expect(decision.selectedChoices!.choiceId).toBe(
    state.pendingChoice!.choiceId,
  );
  const options = decision.selectedChoices!.selectedOptionIds;
  if (!Array.isArray(options) || decision.selectedChoices === undefined) {
    throw Error("exact_discard_options_required");
  }
  expect(options).toHaveLength(1);
  const selected = state.pendingChoice!.options.find(
    (o) => o.id === options[0],
  )!;
  const card = state.cardInstances[String(selected.value)]!;
  expect(card.definitionId).not.toBe(409);
  expect(card.definitionId).not.toBe(428);
  expect(card.definitionId).not.toBe(65);
  expect(hashState(state)).toBe(before);
  const result = applyAction(state, {
    matchId: state.matchId,
    side: "corp",
    actionId: native.actionId,
    clientKnownStateVersion: state.stateVersion,
    selectedChoices: decision.selectedChoices,
  });
  if (!result.ok) throw Error(result.error.message);
  expect(result.state.corp.hq).toHaveLength(5);
  const replay = replayEvents(state, [result.event]);
  expect(replay.ok).toBe(true);
  expect(hashState(replay.state)).toBe(hashState(result.state));
});

it("enforces the terminal batch guard against a low redundant-agenda score on native options", () => {
  const { state, corpDeck } = fixture();
  const input = corpInput(state, corpDeck);
  const choice = input.playerView.pendingChoice!;
  expect(input.playerView.agendaPointsToWin).toBe(7);
  expect(input.playerView.opponent.agendaPoints).toBe(4);
  expect(
    input.playerView.servers.find((s) => s.id === "archives")!.ice,
  ).toHaveLength(0);
  const selection = selectedCorpDiscardChoiceOptionIds(
    input,
    choice,
    choice.options,
    (_input, card) => ({
      total: card.type === "agenda" ? -1_000 : 0,
      planDisposition: "redundant",
    }),
  );
  expect(selection?.exposedAgendaPoints).toBe(0);
  expect(selection?.terminalAgendaExposure).toBe(false);
  const action = getLegalActions(state, "corp").find(
    (a) => a.type === "resolve_choice",
  )!;
  const applied = applyAction(state, {
    matchId: state.matchId,
    side: "corp",
    actionId: action.actionId,
    clientKnownStateVersion: state.stateVersion,
    selectedChoices: {
      choiceId: choice.choiceId,
      selectedOptionIds: selection!.selectedOptionIds,
    },
  });
  expect(applied.ok).toBe(true);
});

function visitLayeredArchives(state: GameState, preparationClicks: number) {
  for (let click = 0; click < preparationClicks; click++) {
    state = apply(
      state,
      offer(state, "runner", (action) => action.type === "gain_credit"),
    );
  }
  state = apply(
    state,
    offer(
      state,
      "runner",
      (action) =>
        action.type === "start_run" && action.payload?.serverId === "archives",
    ),
  );
  let rezzes = 0;
  let breaks = 0;
  for (let step = 0; state.run && !state.winner && step < 24; step++) {
    const corp = getLegalActions(state, "corp");
    const runner = getLegalActions(state, "runner");
    const action =
      corp.find(
        (candidate) =>
          candidate.type === "rez_card" &&
          state.cardInstances[candidate.source]?.definitionId === 594,
      ) ??
      corp.find((candidate) => candidate.type === "rez_ice") ??
      runner.find((candidate) => candidate.type === "break_subroutine") ??
      runner.find((candidate) =>
        ["steal_agenda", "access_card", "continue_run"].includes(
          candidate.type,
        ),
      ) ??
      corp.find((candidate) =>
        ["decline_rez", "continue_run"].includes(candidate.type),
      );
    expect(action, state.timingPoint).toBeDefined();
    rezzes += Number(action!.type === "rez_ice");
    breaks += Number(action!.type === "break_subroutine");
    state = apply(state, action!);
  }
  if (!state.winner) expect(state.run).toBeUndefined();
  return { state, rezzes, breaks };
}

it.each([
  {
    runnerCredits: 4,
    corpCredits: 2,
    rezzed: false,
    expectedRezzes: 2,
    winsWithAgenda: true,
  },
  {
    runnerCredits: 1,
    corpCredits: 2,
    rezzed: false,
    expectedRezzes: 2,
    winsWithAgenda: true,
  },
  {
    runnerCredits: 1,
    corpCredits: 2,
    rezzed: true,
    expectedRezzes: 0,
    winsWithAgenda: true,
  },
  {
    runnerCredits: 4,
    corpCredits: 1,
    rezzed: false,
    expectedRezzes: 1,
    winsWithAgenda: true,
  },
  {
    runnerCredits: 0,
    corpCredits: 1,
    rezzed: false,
    expectedRezzes: 1,
    winsWithAgenda: true,
  },
  {
    runnerCredits: 2,
    corpCredits: 1,
    rezzed: false,
    expectedRezzes: 1,
    winsWithAgenda: true,
    runnerActionDebt: 3,
  },
  {
    runnerCredits: 0,
    corpCredits: 2,
    rezzed: false,
    expectedRezzes: 2,
    winsWithAgenda: false,
  },
  {
    runnerCredits: 0,
    corpCredits: 1,
    rezzed: false,
    expectedRezzes: 2,
    winsWithAgenda: false,
    creditSource: "scored_reserve" as const,
  },
  {
    runnerCredits: 0,
    corpCredits: 1,
    rezzed: false,
    expectedRezzes: 2,
    winsWithAgenda: false,
    creditSource: "root_rez_income" as const,
  },
])(
  "compares the real Archives outcome of the cleanup choices (%j)",
  (scenario) => {
    const { state, corpDeck } = fixture(scenario);
    const input = corpInput(state, corpDeck);
    const choice = state.pendingChoice!;
    const agendaOption = choice.options.find(
      (option) =>
        state.cardInstances[String(option.value)]?.definitionId === 409,
    )!;
    const archives = input.playerView.servers.find(
      ({ id }) => id === "archives",
    )!;
    expect(input.playerView.opponent.agendaPoints).toBe(4);
    expect(archives.ice.map((ice) => ice.definitionId)).toEqual([449, 449]);
    const runnerTurnClicks = 4 - (scenario.runnerActionDebt ?? 0);
    expect(input.playerView.runnerNextTurnBasicClicks).toBe(runnerTurnClicks);
    expect(input.playerView.runnerNextTurnCreditClicks).toBe(
      runnerTurnClicks - 1,
    );
    if (!scenario.rezzed) {
      expect(archives.corpArchivesFixedRezComposition).toMatchObject({
        stateVersion: state.stateVersion,
        iceOrder: archives.ice.map((ice) => ice.instanceId),
      });
      const ceiling =
        scenario.creditSource === "root_rez_income"
          ? undefined
          : scenario.corpCredits +
            (scenario.creditSource === "scored_reserve" ? 5 : 0);
      expect(archives.corpArchivesFixedRezComposition?.rezCreditCeiling).toBe(
        ceiling,
      );
    }
    expect(
      getPlayerView(state, "runner").servers.find(({ id }) => id === "archives")
        ?.corpArchivesFixedRezComposition,
    ).toBeUndefined();
    expect(
      assessCorpArchivesPaidAccess(input, archives, "next_runner_turn"),
    ).toBe(scenario.winsWithAgenda ? "reachable" : "unknown");

    const decision = chooseCorpAction(input);
    const action = offer(
      state,
      "corp",
      (candidate) => candidate.actionId === decision.actionId,
    );
    expect(action.type).toBe("resolve_choice");
    expect(
      decision.decisionDebug?.planFirstDecision?.selectedPlan,
    ).toMatchObject({
      moduleId: "corp.hand_and_agenda_management",
      phase: "discard_window",
    });
    const selectedChoices = decision.selectedChoices;
    if (
      !selectedChoices ||
      !Array.isArray(selectedChoices.selectedOptionIds) ||
      selectedChoices.selectedOptionIds.length !== 1
    )
      throw Error("Expected one native discard option.");
    const [optionId] = selectedChoices.selectedOptionIds;
    const selected = choice.options.find((option) => option.id === optionId)!;
    const preparationClicks = Math.min(
      runnerTurnClicks - 1,
      4 - scenario.runnerCredits,
    );
    const applyDiscardAndRun = (
      selectedChoices: NonNullable<typeof decision.selectedChoices>,
    ) => {
      const afterDiscard = apply(state, action, selectedChoices);
      expect(afterDiscard.runner.clicks).toBe(runnerTurnClicks);
      return visitLayeredArchives(afterDiscard, preparationClicks);
    };
    const actual = applyDiscardAndRun(selectedChoices);
    expect(actual.state.winner).toBeNull();
    expect(actual.rezzes).toBe(scenario.expectedRezzes);
    expect(actual.breaks).toBe(
      scenario.expectedRezzes === 1 || !scenario.winsWithAgenda ? 1 : 2,
    );
    expect(actual.state.runner.credits).toBe(
      scenario.runnerCredits + preparationClicks - 2 * actual.breaks,
    );
    if (scenario.creditSource === "scored_reserve") {
      const reserve = actual.state.corp.scoreArea.find(
        (id) => actual.state.cardInstances[id]?.definitionId === 656,
      )!;
      expect(actual.state.cardInstances[reserve]?.counters?.bit).toBe(3);
      expect(actual.state.corp.credits).toBe(1);
    }
    if (scenario.creditSource === "root_rez_income")
      expect(
        Object.values(actual.state.cardInstances).find(
          (card) => card.definitionId === 594,
        )?.rezzed,
      ).toBe(true);
    if (scenario.winsWithAgenda)
      expect([409, 65, 428]).not.toContain(
        state.cardInstances[String(selected.value)]?.definitionId,
      );
    assertReplay(state, actual.state);

    const alternative = applyDiscardAndRun({
      choiceId: choice.choiceId,
      selectedOptionIds: [agendaOption.id],
    });
    if (scenario.winsWithAgenda) {
      expect(alternative.state).toMatchObject({
        winner: "runner",
        gameEndReason: "agenda_points",
      });
    } else {
      expect(alternative.state.winner).toBeNull();
      expect(alternative.state.corp.archives).toContain(
        String(agendaOption.value),
      );
    }
    expect(alternative.rezzes).toBe(actual.rezzes);
    expect(alternative.breaks).toBe(actual.breaks);
    assertReplay(state, alternative.state);
  },
);

it.each(["order", "state version"] as const)(
  "rejects an Archives composition proof with a mismatched %s",
  (mismatch) => {
    const { state, corpDeck } = fixture({
      runnerCredits: 4,
      corpCredits: 2,
      rezzed: false,
    });
    const input = corpInput(state, corpDeck);
    const archives = input.playerView.servers.find(
      ({ id }) => id === "archives",
    )!;
    expect(
      assessCorpArchivesPaidAccess(input, archives, "next_runner_turn"),
    ).toBe("reachable");
    const proof = archives.corpArchivesFixedRezComposition!;
    if (mismatch === "order") proof.iceOrder.reverse();
    else proof.stateVersion--;
    expect(
      assessCorpArchivesPaidAccess(input, archives, "next_runner_turn"),
    ).toBe("unknown");
  },
);

it("leaves a hypothetical rez-dependent change to another ICE outside the fixed-branch proof", () => {
  const { state, corpDeck } = fixture({
    runnerCredits: 12,
    corpCredits: 8,
    rezzed: false,
    innerIce: 88,
  });
  const input = corpInput(state, corpDeck);
  const archives = input.playerView.servers.find(
    ({ id }) => id === "archives",
  )!;
  expect(archives.ice.map(({ definitionId }) => definitionId)).toEqual([
    88, 449,
  ]);
  expect(archives.corpArchivesFixedRezComposition).toBeUndefined();
  expect(
    assessCorpArchivesPaidAccess(input, archives, "next_runner_turn"),
  ).toBe("unknown");
});

it("leaves Archives access open to verification when the Runner has no basic action left", () => {
  const { state, corpDeck } = fixture({
    runnerCredits: 2,
    corpCredits: 1,
    rezzed: false,
    runnerActionDebt: 4,
  });
  const input = corpInput(state, corpDeck);
  expect(input.playerView).toMatchObject({
    runnerNextTurnBasicClicks: 0,
    runnerNextTurnCreditClicks: 0,
  });
  const archives = input.playerView.servers.find(
    ({ id }) => id === "archives",
  )!;
  expect(
    assessCorpArchivesPaidAccess(input, archives, "next_runner_turn"),
  ).toBe("unknown");
  const decision = chooseCorpAction(input);
  const action = offer(
    state,
    "corp",
    (candidate) => candidate.actionId === decision.actionId,
  );
  const after = apply(state, action, decision.selectedChoices);
  expect(after.runner.clicks).toBe(0);
  expect(
    getLegalActions(after, "runner").some(
      (candidate) => candidate.type === "start_run",
    ),
  ).toBe(false);
  assertReplay(state, after);
});
