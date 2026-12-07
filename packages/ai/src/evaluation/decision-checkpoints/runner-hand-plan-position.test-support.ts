import { createGameAfterSetup, validateGameState } from "@netgrid/engine";
import type { DeckDefinition } from "@netgrid/shared";
import { RealEngineFixtureBuilder } from "../real-engine-fixture-builder";
import { buildAiDecisionInput, type AiDecisionInputWithDeckCapabilities } from "../../runtime/ai-decision-input";
import { CARD_DEFINITIONS_BY_ID } from "../../../../engine/src/card-definitions";
import { beginCorpDevelopmentTurn } from "../../../../engine/src/mechanics/corp-development";
import { runnerProgramUsesMemory } from "../../../../engine/src/game/state/runner-program-trash";
import { runnerInstalledProgramMemoryCost } from "../../../../engine/src/game/install/runner-program-install-memory";

/** A declared current hand-planning control, not a reconstruction of hidden
 * cards or prior turns. Preserve the held definitions, installed roles and
 * known public topology; other own cards remain in Stack. Hidden Corp cards
 * are declared neutral operations, and each unknown root a face-down BBS. */
export function runnerHandPlanPosition(source: AiDecisionInputWithDeckCapabilities) {
  const { playerView: view, ownDeckSnapshot: deck } = source;
  if (!deck || source.side !== "runner" || view.run || view.pendingChoice ||
      view.timingPoint !== "runner_action.main" || !view.own.identity.definitionId ||
      !view.opponent.identity.definitionId) throw Error("A current main-action hand control is required");
  const runnerDeck: DeckDefinition = {
    id: deck.deckSnapshotId, name: "Current hand-planning control", side: "runner",
    identity: view.own.identity.definitionId,
    cards: deck.cards.map(c => ({ id: c.cardId, quantity: c.quantity })),
  };
  const counts = new Map<number, number>([[22, 30]]);
  for (const server of view.servers) for (const card of [...server.ice, ...server.root]) {
    if (!card.known && server.ice.includes(card)) throw Error("Unknown ICE requires a separate explicit control");
    const definition = card.known ? card.definitionId : 521;
    if (!definition) throw Error("Missing known public definition");
    counts.set(definition, (counts.get(definition) ?? 0) + 1);
  }
  const state = createGameAfterSetup({
    seed: "current-runner-hand-plan", matchId: source.matchId!,
    runnerDeck, corpDeck: {
      id: "declared-hand-control-opponent", name: "Declared opponent", side: "corp",
      identity: view.opponent.identity.definitionId,
      cards: [...counts].map(([id, quantity]) => ({ id, quantity })),
    },
    agendaPointsToWin: view.agendaPointsToWin, traceRulesProfile: view.traceRulesProfile!,
  });
  state.stateVersion = view.stateVersion;
  state.turnSerial = view.turnSerial!;
  state.activeSide = "runner";
  state.phase = "runner_action_phase";
  state.timingPoint = "runner_action.main";
  state.runnerTurnRunHistory = { current: [], previous: [] };
  const builder = RealEngineFixtureBuilder.forState(state);
  builder.withRunnerGripSize(0).withRunnerCredits(view.own.credits).withRunnerClicks(view.own.clicks)
    .withRunnerTags(view.own.tags).withCorpCredits(view.opponent.credits);
  for (const card of view.own.gripOrHq) {
    if (!card.definitionId) throw Error("Missing held definition");
    builder.withRunnerCardInGrip(card.definitionId);
  }
  for (const card of view.own.rig ?? []) {
    if (!card.definitionId) throw Error("Missing installed definition");
    if (card.type === "program") builder.withRunnerProgramInstalled(card.definitionId);
    else if (card.type === "resource") builder.withRunnerResourceInstalled(card.definitionId);
    else throw Error("This hand control needs an explicit hardware placement");
  }
  for (const server of view.servers) {
    for (const card of server.ice) {
      if (card.rezzed) builder.withRezzedCorpIceOnServer(server.id, card.definitionId!);
      else builder.withCorpIceOnServer(server.id, card.definitionId!);
    }
    for (const card of server.root) builder.withCorpRemoteRoot(server.id,
      card.known ? card.definitionId! : 521, card.advancementCounters ?? 0,
      { faceup: card.known && (card.faceup === true || card.rezzed === true), rezzed: card.rezzed === true });
  }
  state.runner.memoryLimit = view.own.memoryLimit!;
  state.runner.memoryUsed = state.runner.rig.programs.reduce((sum, id) =>
    sum + (runnerProgramUsesMemory(state, id) ? runnerInstalledProgramMemoryCost(
      state.cardInstances[id]!, CARD_DEFINITIONS_BY_ID[state.cardInstances[id]!.definitionId]!,
    ) : 0), 0);
  beginCorpDevelopmentTurn(state);
  const validation = validateGameState(state);
  if (!validation.ok) throw Error(JSON.stringify(validation.errors));
  const input = buildAiDecisionInput(state, "runner", {
    ownDeckSnapshot: deck, difficulty: source.difficulty, profileId: source.profileId,
  });
  return { state, input };
}
