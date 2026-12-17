import { applyAction, hashState, replayEvents } from "@netgrid/engine";
import { expect, it } from "vitest";
import { DEMO_DECKS, type GameState, type LegalAction } from "@netgrid/shared";
import { removeFromAllZones } from "../../../../engine/src/game/state/zone-mutation";
import { installRunnerProgramCopyForTest } from "../../../../engine/src/test-fixtures/mechanic-smoke-fixtures";
import { addCorpCardToHqForTest } from "../../../../engine/src/test-fixtures/index-test-helpers";
import { addRunnerHandCard } from "../../../../../tests/cards/electronic-interference/fixture";
import { runnerDeck } from "../../../../../tests/cards/brazen-ai/fixture";
import {
  exposureRun,
  exposureRunFixture,
  media,
  rockerboy,
  solo,
} from "../../../../../tests/cards/exposure-run/fixture";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import { buildAiDecisionInput } from "../../runtime/ai-decision-input";
import { evaluateRunnerRunTargets } from "../../runner-run-target-evaluation";

function inputFor(s: GameState, branch: string) {
  const side = s.activeSide;
  const cards =
    side === "runner"
      ? [
          ...runnerDeck.cards,
          { id: exposureRun, quantity: 1 },
          { id: media, quantity: 1 },
          { id: rockerboy, quantity: 1 },
          { id: solo, quantity: 1 },
        ]
      : [
          ...DEMO_DECKS.demo_corp_001.cards,
          { id: 1103, quantity: 1 },
          { id: 578, quantity: 1 },
          { id: 588, quantity: 1 },
          { id: 470, quantity: 1 },
          { id: 491, quantity: 2 },
        ];
  return buildAiDecisionInput(s, side, {
    difficulty: "hard",
    profileId: `crew-exposure-run-${branch}-${side}`,
    ownDeckSnapshot: {
      side,
      deckSnapshotId: `exposure-run-native-${side}`,
      cards: [
        ...new Map(
          cards.map(({ id, quantity }) => [id, { cardId: id, quantity }]),
        ).values(),
      ],
    },
  });
}

function native(s: GameState, branch: string) {
  const input = inputFor(s, branch);
  const decision = chooseAiAction(input);
  expect(decision).toMatchObject({ fallbackUsed: false, timeoutUsed: false });
  const selected = input.legalActions.find(
    (a) => a.actionId === decision.actionId,
  )!;
  expect(selected).toBeDefined();
  return {
    selected,
    choices: decision.selectedChoices,
    alternatives: decision.decisionDebug?.actionAlternatives,
  };
}

function execute(
  s: GameState,
  selected: LegalAction,
  branch: string,
  choices?: ReturnType<typeof native>["choices"],
): GameState {
  const result = applyAction(s, {
    matchId: s.matchId,
    side: s.activeSide,
    actionId: selected.actionId,
    clientKnownStateVersion: s.stateVersion,
    idempotencyKey: `exposure-run-${branch}:${s.stateVersion}`,
    ...(choices ? { selectedChoices: choices } : {}),
  });
  if (!result.ok) throw Error(result.error.message);
  return result.state;
}

it("prefers actual income on a safely reachable remote, without spending hypothetical credits before the AP encounter", () => {
  const f = exposureRunFixture({ keepAgenda: true });
  f.state.agendaPointsToWin = 2;
  f.state.runner.credits = 25;
  // A visible vanilla agenda isolates the payoff from unrelated access effects.
  removeFromAllZones(f.state, f.root);
  f.state.corp.hq.push(f.root);
  Object.assign(f.state.cardInstances[f.root]!, {
    faceup: false,
    zone: { side: "corp", zone: "hq" },
  });
  const agenda = addCorpCardToHqForTest(
    f.state,
    588,
    "exposure-visible-simple-agenda",
  );
  removeFromAllZones(f.state, agenda);
  f.state.corp.servers
    .find((server) => server.id === f.serverId)!
    .root.push(agenda);
  Object.assign(f.state.cardInstances[agenda]!, {
    faceup: true,
    zone: { side: "corp", zone: "serverRoot", serverId: f.serverId },
  });
  // Use a funded certified run rather than policy's low-credit/damage
  // reserve branch. The Corp visibly protects both competing centrals.
  addRunnerHandCard(f.state, "exposure-known-killer", 252);
  installRunnerProgramCopyForTest(f.state, 252);
  for (const serverId of ["hq", "rd"] as const) {
    const wall = addCorpCardToHqForTest(
      f.state,
      491,
      `exposure-central-wall-${serverId}`,
    );
    removeFromAllZones(f.state, wall);
    f.state.corp.servers
      .find((server) => server.id === serverId)!
      .ice.push(wall);
    Object.assign(f.state.cardInstances[wall]!, {
      faceup: true,
      rezzed: true,
      zone: { side: "corp", zone: "serverIce", serverId },
    });
  }

  for (const id of f.state.runner.grip.filter((id) => id !== f.event)) {
    removeFromAllZones(f.state, id);
    f.state.runner.heap.unshift(id);
    f.state.cardInstances[id]!.zone = { side: "runner", zone: "heap" };
  }
  // Keep enough grip cards to survive a real Neural Blade encounter,
  // without adding another event that could replace the run.
  for (let i = 0; i < 3; i++)
    addRunnerHandCard(f.state, `exposure-grip-reserve-${i}`, 1178);

  const source = inputFor(f.state, "initial");
  const evaluations = evaluateRunnerRunTargets({ input: source });
  const event = source.legalActions.find(
    (a) => a.type === "play_event" && a.source === f.event,
  )!;
  const basic = source.legalActions.find(
    (a) => a.type === "start_run" && a.payload?.serverId === f.serverId,
  )!;
  const eventQuote = evaluations.find((r) => r.actionId === event.actionId)!;
  const basicQuote = evaluations.find((r) => r.actionId === basic.actionId)!;
  expect(eventQuote.runActionPayoff.economyValue).toBeGreaterThan(
    basicQuote.runActionPayoff.economyValue,
  );
  expect(eventQuote.routeQuote?.availableCredits).toBe(
    basicQuote.routeQuote?.availableCredits,
  );
  expect(f.state.runner.credits).toBe(25);
  const first = native(f.state, "chosen");
  expect(first.selected.actionId).toBe(event.actionId);
  const ranked = first.alternatives?.find((a) => !a.selected && !a.excluded);
  const rankedOffer = source.legalActions.find(
    (action) => action.actionId === ranked?.actionId,
  )!;
  expect(rankedOffer?.type).toBe("gain_credit");
  function finish(
    opening: LegalAction,
    branch: string,
    choices?: ReturnType<typeof native>["choices"],
  ) {
    let next = execute(f.state, opening, branch, choices);
    for (let i = 0; next.run && !next.winner && i < 16; i++) {
      const choice = native(next, branch);
      next = execute(next, choice.selected, branch, choice.choices);
    }
    expect(
      replayEvents(f.state, next.eventLog.slice(f.state.eventLog.length))
        .actualFinalStateHash,
    ).toBe(hashState(next));
    return next;
  }
  const chosen = finish(first.selected, "chosen", first.choices);
  const alternative = finish(basic, "basic");
  const strongestOther = finish(rankedOffer, "gain-credit-alternative");
  expect(strongestOther.winner).toBeNull();
  expect(strongestOther.runner.credits).toBe(f.state.runner.credits + 1);
  expect(chosen.winner).toBe("runner");
  expect(alternative.winner).toBe("runner");
  expect(chosen.runner.credits - alternative.runner.credits).toBe(4);
});

it("does not treat hidden ICE or the hidden remote card as an income source before exposure", () => {
  const f = exposureRunFixture({ rez: false });
  const input = inputFor(f.state, "hidden-route");
  const offer = input.legalActions.find(
    (a) => a.type === "play_event" && a.source === f.event,
  )!;
  const route = evaluateRunnerRunTargets({ input }).find(
    (r) => r.actionId === offer.actionId,
  )!;
  expect(route.runActionPayoff.economyValue).toBe(0);
  expect(route.runActionProjection.crewOccurrenceCredits).toBe(4);
  expect(route.routeQuote?.availableCredits).toBe(0);
});
