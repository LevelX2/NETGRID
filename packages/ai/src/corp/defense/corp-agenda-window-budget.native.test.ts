import {
  applyAction,
  createGameAfterSetup,
  getLegalActions,
} from "@netgrid/engine";
import type { GameState, LegalAction } from "@netgrid/shared";
import { expect, it } from "vitest";
import { RealEngineFixtureBuilder } from "../../evaluation/real-engine-fixture-builder";
import { buildAiDecisionInput } from "../../runtime/ai-decision-input";
import {
  assessCorpAgendaWindowRisk,
  type AgendaRiskNotes,
} from "./corp-agenda-window-risk";

function corpStep(state: GameState, type: LegalAction["type"]): GameState {
  const action = getLegalActions(state, "corp").find(
    (candidate) => candidate.type === type,
  );
  if (!action) throw new Error("missing legal Corp action " + type);
  const result = applyAction(state, {
    matchId: state.matchId,
    side: "corp",
    actionId: action.actionId,
    clientKnownStateVersion: state.stateVersion,
  });
  if (!result.ok) throw new Error(result.error.message);
  return result.state;
}

function budgetPosition(credits: number) {
  const cards = [403, 449, 473, 588].map((id) => ({ id, quantity: 3 }));
  const state = corpStep(
    createGameAfterSetup({
      seed: "corp-joint-rez-cost",
      runnerDeck: {
        id: "joint-runner",
        name: "Runner",
        side: "runner",
        identity: 587,
        cards: [271, 309, 307, 320].map((id) => ({ id, quantity: 3 })),
      },
      corpDeck: {
        id: "joint-corp",
        name: "Corp",
        side: "corp",
        identity: 3,
        cards,
      },
    }),
    "mandatory_draw",
  );
  RealEngineFixtureBuilder.forState(state)
    .withCorpHqSize(0)
    .withCorpRemoteRoot("r1", 403)
    .withCorpIceOnServer("r1", 449)
    .withCorpRemoteRoot("r2", 588)
    .withCorpIceOnServer("r2", 473)
    .withCorpCredits(credits)
    .withRunnerGripSize(0);
  return buildAiDecisionInput(state, "corp", {
    difficulty: "hard",
    ownDeckSnapshot: {
      deckSnapshotId: "joint-corp",
      side: "corp",
      cards: cards.map(({ id, quantity }) => ({ cardId: id, quantity })),
    },
  });
}
it("prices each shared ICE once and distinguishes an unfunded union from no defense", () => {
  const input = budgetPosition(3);
  const notes: AgendaRiskNotes = new WeakMap();
  const limited = assessCorpAgendaWindowRisk(input, 1, undefined, notes);
  expect(limited).toEqual(assessCorpAgendaWindowRisk(input, 1));
  expect(limited).toMatchObject({
    knowledge: "unknown",
    reason: "joint_defense_and_score_budget_unfunded",
  });
  expect(limited).not.toHaveProperty("maximumAccessiblePoints");
  const ids = ["r1", "r2"].map(
    (server) =>
      input.playerView.servers.find((s) => s.id === server)!.ice[0]!.instanceId,
  );
  expect(notes.get(limited)).toEqual({
    kind: "joint_budget",
    available: 3,
    reserve: 1,
    rez: 3,
    shortfall: 1,
    items: [
      { server: "r1", source: ids[0], credits: 1 },
      { server: "r2", source: ids[1], credits: 2 },
    ],
  });
  const covered = assessCorpAgendaWindowRisk(input, 0, undefined, notes);
  expect(covered).toMatchObject({ knowledge: "known", jointRezCredits: 3 });
  expect(notes.has(covered)).toBe(false);
  const one = assessCorpAgendaWindowRisk(input, 1, new Set([ids[1]!]), notes);
  expect(one).toMatchObject({ knowledge: "known", jointRezCredits: 2 });
  expect(notes.has(one)).toBe(false);
  expect(assessCorpAgendaWindowRisk(budgetPosition(4), 1)).toMatchObject({
    knowledge: "known",
    jointRezCredits: 3,
  });
});
