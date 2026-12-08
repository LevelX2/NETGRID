import {
  applyAction,
  createGameAfterSetup,
  getLegalActions,
  validateGameState,
} from "@netgrid/engine";
import type {
  DeckDefinition,
  GameState,
  LegalAction,
  PlayerAction,
} from "@netgrid/shared";
import catalog from "../../../../../data/decks/standard-deck-catalog-1.0.0.json";
import {
  removeEverywhere,
  scoreCorpAgendaForTest,
} from "../../../../engine/src/test-fixtures/mechanic-smoke-fixtures";
import { beginCorpDevelopmentTurn } from "../../../../engine/src/mechanics/corp-development";
import { spendCorpAgendaPoints } from "../../../../engine/src/game/state/corp-agenda-point-cost";
import { RealEngineFixtureBuilder } from "../real-engine-fixture-builder";
import { buildAiDecisionInput } from "../../runtime/ai-decision-input";

export type TerminalScorePosition =
  | "rezzed_stop"
  | "rez_reserve"
  | "unknown_rezzed_topology";

const entry = catalog.decks.find(
  (deck) =>
    deck.standardDeckId ===
    "standard_classic_corp_remote_lab_deflection_2026_07_01",
)!;
const corpDeck: DeckDefinition = {
  id: "current-terminal-score-corp",
  name: "Current terminal score model",
  side: "corp",
  identity: entry.identityCardId,
  cards: entry.cards.map((card) => ({
    id: card.cardId,
    quantity: card.quantity,
  })),
};
const runnerDeck: DeckDefinition = {
  id: "current-terminal-score-runner",
  name: "Controlled public Runner rig",
  side: "runner",
  identity: 587,
  cards: [251, 366, 373, 377, 385].map((id) => ({ id, quantity: 3 })),
};

export function nativeStep(
  state: GameState,
  action: LegalAction,
  selectedChoices?: PlayerAction["selectedChoices"],
): GameState {
  const result = applyAction(state, {
    matchId: state.matchId,
    side: action.side,
    actionId: action.actionId,
    clientKnownStateVersion: state.stateVersion,
    ...(selectedChoices ? { selectedChoices } : {}),
  });
  if (!result.ok) throw Error(JSON.stringify(result.error));
  return result.state;
}

/** Controlled current boards; no historical event prefix or saved AI input. */
export function terminalScoreHorizonFixture(
  position: TerminalScorePosition,
  credits = position === "rezzed_stop" ? 4 : position === "rez_reserve" ? 6 : 5,
) {
  let state = createGameAfterSetup({
    matchId: `current-terminal-score-${position}`,
    seed: `current-terminal-score-${position}`,
    corpDeck,
    runnerDeck,
  });
  state = nativeStep(
    state,
    getLegalActions(state, "corp").find((a) => a.type === "mandatory_draw")!,
  );
  if (position !== "rezzed_stop")
    state = nativeStep(
      state,
      getLegalActions(state, "corp").find((a) => a.type === "gain_credit")!,
    );
  const builder = RealEngineFixtureBuilder.forState(state)
    .withCorpHqSize(0)
    .withCorpCredits(credits)
    .withRunnerCredits(
      position === "rezzed_stop" ? 52 : position === "rez_reserve" ? 3 : 37,
    );

  const fromRd = (definitionId: number) => {
    const card = state.corp.rd
      .map((id) => state.cardInstances[id]!)
      .find((card) => card.definitionId === definitionId);
    if (!card) throw Error(`Missing controlled card ${definitionId}`);
    removeEverywhere(state, card.instanceId);
    return card;
  };
  const hq = (definitionId: number) => {
    const card = fromRd(definitionId);
    state.corp.hq.push(card.instanceId);
    Object.assign(card, {
      zone: { side: "corp", zone: "hq" },
      faceup: false,
      rezzed: false,
    });
    return card.instanceId;
  };
  const install = (
    serverId: "hq" | "rd" | "r1",
    definitionId: number,
    rezzed: boolean,
    placement: "ice" | "root" = "ice",
  ) => {
    let server = state.corp.servers.find((s) => s.id === serverId);
    if (!server) {
      server = {
        id: serverId,
        kind: "remote",
        label: "Score model",
        ice: [],
        root: [],
      };
      state.corp.servers.push(server);
    }
    const card = fromRd(definitionId);
    server[placement].push(card.instanceId);
    Object.assign(card, {
      zone: {
        side: "corp",
        zone: placement === "ice" ? "serverIce" : "serverRoot",
        serverId,
      },
      faceup: rezzed,
      rezzed,
    });
    return card.instanceId;
  };
  if (position === "unknown_rezzed_topology") {
    scoreCorpAgendaForTest(state, 8);
    scoreCorpAgendaForTest(state, 7);
    builder
      .withRunnerResourceInstalled(385)
      .withRunnerResourceInstalled(377)
      .withRunnerResourceInstalled(373);
    install("hq", 14, true);
    install("hq", 24, true, "root");
    install("rd", 12, true);
    install("rd", 24, true, "root");
    install("r1", 19, true);
    install("r1", 12, true);
  } else {
    scoreCorpAgendaForTest(state, 7);
    scoreCorpAgendaForTest(state, 7);
    scoreCorpAgendaForTest(state, 6);
    builder.withRunnerResourceInstalled(366, {
      bit: position === "rezzed_stop" ? 9 : 3,
    });
    if (position === "rezzed_stop") {
      for (const definitionId of [8, 5]) {
        const card = fromRd(definitionId);
        state.runner.scoreArea.push(card.instanceId);
        Object.assign(card, {
          controller: "runner",
          zone: { side: "runner", zone: "scoreArea" },
          faceup: true,
          rezzed: true,
        });
      }
      builder.withRunnerResourceInstalled(373);
      install("hq", 18, true);
      install("hq", 13, false);
      install("hq", 12, false);
      install("hq", 24, true, "root");
      install("rd", 14, true);
      install("rd", 14, false);
      install("r1", 19, false);
      install("r1", 15, false);
      install("r1", 17, true);
      install("r1", 26, false, "root");
    } else {
      spendCorpAgendaPoints(state, 1);
      builder
        .withRunnerProgramInstalled(251)
        .withRunnerResourceInstalled(385)
        .withRunnerResourceInstalled(377);
      state.runner.memoryUsed = 2;
      install("hq", 14, true);
      install("hq", 24, true, "root");
      install("rd", 13, true);
      install("r1", 12, true);
      install("r1", 17, false);
    }
  }
  const shorter = hq(7),
    longer = hq(8);
  hq(5);
  if (position !== "unknown_rezzed_topology") {
    // Keep this score-horizon control below the competing HQ exposure: the
    // two held agendas left after either install are mixed with two concrete
    // non-agenda cards. Otherwise today's exact HQ inventory owns a separate
    // five-credit protection claim and the shorter route is not funded.
    hq(29);
    hq(30);
  }
  const superserum = position === "unknown_rezzed_topology" ? hq(6) : undefined;
  // All controlled installations predate the current Corp turn.
  beginCorpDevelopmentTurn(state);
  const validation = validateGameState(state);
  if (!validation.ok) throw Error(JSON.stringify(validation));
  const readInput = (current = state) =>
    buildAiDecisionInput(current, "corp", {
      difficulty: "hard",
      ownDeckSnapshot: {
        deckSnapshotId: corpDeck.id,
        side: "corp",
        cards: corpDeck.cards.map((card) => ({
          cardId: card.id,
          quantity: card.quantity,
        })),
      },
    });
  return { state, readInput, shorter, longer, superserum };
}
