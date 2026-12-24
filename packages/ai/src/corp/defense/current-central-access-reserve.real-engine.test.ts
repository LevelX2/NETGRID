import { beforeEach, expect, it } from "vitest";
import {
  applyAction,
  createGameAfterSetup,
  getLegalActions,
  getPlayerView,
  hashState,
  replayEvents,
} from "@netgrid/engine";
import { planningCardByDefinitionId } from "@netgrid/cards/planning";
import type {
  DeckDefinition,
  GameState,
  LegalAction,
  Side,
} from "@netgrid/shared";
import catalog from "../../../../../data/decks/standard-deck-catalog-1.0.0.json";
import scoreDrawFixture from "../../evaluation/decision-checkpoints/fixtures/meta-ten-repairs/506-g39-d306.json";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import { resetResidentPlanPortfolioMemory } from "../../plans/resident-plan-portfolio-memory";
import { buildAiDecisionInput } from "../../runtime/ai-decision-input";
import { corpCurrentRunAgendaExposure } from "./corp-server-protection-reserve";

function standardDeck(id: string, side: Side): DeckDefinition {
  const definition = catalog.decks.find((deck) => deck.standardDeckId === id);
  if (!definition || definition.side !== side)
    throw new Error("Missing standard deck " + id);
  return {
    id,
    name: definition.name,
    side,
    identity: definition.identityCardId,
    cards: definition.cards.map(({ cardId, quantity }) => ({
      id: cardId,
      quantity,
    })),
  };
}

const runnerDeck = standardDeck("standard_runner_adb10896", "runner");
// Freeze the authored deck population: this control requires two Deadeyes,
// an installed node and the original agenda exposure, independent of deck edits.
const corpDeck: DeckDefinition = {
  id: "current-central-access-control",
  name: "Current central access control",
  side: "corp",
  identity: scoreDrawFixture.input.ownDeckSnapshot.identityCardId,
  cards: scoreDrawFixture.input.ownDeckSnapshot.cards.map(
    ({ cardId, quantity }) => ({ id: cardId, quantity }),
  ),
};

function play(
  state: GameState,
  side: Side,
  predicate: (action: LegalAction) => boolean,
) {
  const action = getLegalActions(state, side).find(predicate);
  if (!action) throw new Error("Missing native action at " + state.timingPoint);
  const result = applyAction(state, {
    matchId: state.matchId,
    side,
    actionId: action.actionId,
    clientKnownStateVersion: state.stateVersion,
  });
  if (!result.ok) throw new Error(result.error.message);
  return result.state;
}

function firstRunnerTurn() {
  let state = createGameAfterSetup({
    seed: "meta-920-r01-dfb371d4dea26385-009",
    runnerDeck,
    corpDeck,
    traceRulesProfile: "modern_open",
  });
  state = play(state, "corp", (a) => a.type === "mandatory_draw");
  for (const [sourceId, serverId] of [
    [12, "hq"],
    [25, "new_remote"],
    [12, "rd"],
  ] as const) {
    state = play(
      state,
      "corp",
      (a) =>
        a.type === "install_card" &&
        state.cardInstances[a.source]?.definitionId === sourceId &&
        a.payload?.serverId === serverId,
    );
  }
  return play(state, "corp", (a) => a.type === "end_turn");
}

function corpInput(state: GameState) {
  return buildAiDecisionInput(state, "corp", {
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
}

beforeEach(resetResidentPlanPortfolioMemory);

it("stops committed terminal R&D multiaccess while future HQ retains its own forecast", () => {
  const state = firstRunnerTurn();
  const ordinary = play(
    state,
    "runner",
    (a) => a.type === "start_run" && a.payload?.serverId === "rd",
  );
  expect(
    corpCurrentRunAgendaExposure(corpInput(ordinary), "rd")?.maximumPoints,
  ).toBe(3);

  const multiaccess = play(
    state,
    "runner",
    (a) =>
      a.type === "play_event" &&
      state.cardInstances[a.source]?.definitionId === 293 &&
      a.payload?.serverId === "rd",
  );
  const input = corpInput(multiaccess);
  const view = input.playerView;
  const quote = view.corpCurrentCentralAccessQuote;
  expect(quote).toMatchObject({
    runId: multiaccess.run?.runId,
    stateVersion: multiaccess.stateVersion,
    serverId: "rd",
    accessCount: 3,
  });
  for (const serverId of ["hq", "rd"] as const) {
    expect(
      view.corpCentralAccessQuotes?.find(
        (entry) => entry.serverId === serverId,
      ),
    ).toMatchObject({
      serverId,
      stateVersion: multiaccess.stateVersion,
      complete: true,
      effectiveAccessCount: 1,
    });
  }
  expect(getPlayerView(multiaccess, "runner")).not.toHaveProperty(
    "corpCurrentCentralAccessQuote",
  );
  expect(corpCurrentRunAgendaExposure(input, "rd")?.maximumPoints).toBe(7);
  expect(
    corpCurrentRunAgendaExposure(
      {
        ...input,
        playerView: {
          ...view,
          corpCurrentCentralAccessQuote: {
            ...quote!,
            stateVersion: multiaccess.stateVersion - 1,
          },
        },
      },
      "rd",
    ),
  ).toBeUndefined();

  const rdIce = multiaccess.run?.approachedIceId;
  const hqIce = multiaccess.corp.servers.find((server) => server.id === "hq")
    ?.ice[0];
  if (!rdIce || !hqIce || multiaccess.run?.position.serverId !== "rd")
    throw Error("Missing bound current R&D/HQ ICE");
  expect(
    multiaccess.corp.servers.find((server) => server.id === "rd")?.ice,
  ).toContain(rdIce);
  expect(rdIce).not.toBe(hqIce);
  const printedRez = planningCardByDefinitionId(
    multiaccess.cardInstances[rdIce]!.definitionId,
  )?.engine.characteristics.numeric.rezCost;
  if (typeof printedRez !== "number" || printedRez <= 0)
    throw Error("Missing positive printed rez price");
  const action = input.legalActions.find(
    (entry) => entry.type === "rez_ice" && entry.source === rdIce,
  );
  if (!action) throw Error("Missing current legal R&D rez");
  // No noisy icebreaker has been used in this new run, so Deadeye has no rebate.
  expect(action.costs.reduce((sum, cost) => sum + (cost.credits ?? 0), 0)).toBe(
    printedRez,
  );
  expect(action.expiresAtStateVersion).toBe(multiaccess.stateVersion);
  expect(multiaccess.corp.credits).toBeGreaterThanOrEqual(printedRez);
  // Controlled parallel state: same committed run and threatened Fort, no funds.
  const unfunded = structuredClone(multiaccess);
  unfunded.corp.credits = 0;
  const unfundedInput = corpInput(unfunded);
  expect(
    unfundedInput.legalActions.some(
      (entry) => entry.type === "rez_ice" && entry.source === rdIce,
    ),
  ).toBe(false);
  expect(corpCurrentRunAgendaExposure(unfundedInput, "rd")?.maximumPoints).toBe(
    7,
  );
  const decision = chooseAiAction(input);
  expect(decision).toMatchObject({
    actionId: action.actionId,
    fallbackUsed: false,
    timeoutUsed: false,
  });
  expect(
    decision.decisionDebug?.planFirstDecision?.selectedPlan?.moduleId,
  ).toBe("corp.defend_servers");
  const pf = decision.decisionDebug?.planFirstDecision;
  if (!pf?.selectedStep) throw Error("Missing Defense execution step");
  expect(pf.route).toMatchObject({
    actionId: action.actionId,
    stateVersion: multiaccess.stateVersion,
    planInstanceId: pf.selectedStep.planInstanceId,
    stepId: pf.selectedStep.stepId,
  });
  const rezzed = play(
    multiaccess,
    "corp",
    (a) => a.actionId === decision.actionId,
  );
  expect(rezzed.cardInstances[rdIce]?.rezzed).toBe(true);
  expect(rezzed.cardInstances[hqIce]?.rezzed).toBe(false);
  expect(rezzed.corp.credits).toBe(multiaccess.corp.credits - printedRez);
  const stopped = play(rezzed, "runner", (a) => a.type === "continue_run");
  expect(stopped.run).toBeUndefined();
  expect(getPlayerView(stopped, "runner").own.agendaPoints).toBe(0);
  const replay = replayEvents(
    multiaccess,
    stopped.eventLog.slice(multiaccess.eventLog.length),
  );
  expect(replay.ok).toBe(true);
  if (replay.ok) expect(hashState(replay.state)).toBe(hashState(stopped));
});

it("binds the live access to R&D when an event enters through HQ", () => {
  const state = firstRunnerTurn();
  const redirected = play(
    state,
    "runner",
    (a) =>
      a.type === "play_event" &&
      state.cardInstances[a.source]?.definitionId === 318,
  );
  const input = corpInput(redirected);
  expect(input.playerView.run?.attackedServerId).toBe("hq");
  expect(input.playerView.corpCurrentCentralAccessQuote).toMatchObject({
    serverId: "rd",
    accessCount: 1,
  });
  expect(corpCurrentRunAgendaExposure(input, "hq")?.expectedPoints).toBe(
    15 / 39,
  );
  expect(corpCurrentRunAgendaExposure(input, "rd")).toBeUndefined();
});
