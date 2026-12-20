import {
  applyAction,
  createGameAfterSetup,
  getLegalActions,
} from "@netgrid/engine";
import type { GameState, LegalAction } from "@netgrid/shared";
import { expect, it } from "vitest";
import { RealEngineFixtureBuilder } from "../../evaluation/real-engine-fixture-builder";
import { buildAiDecisionInput } from "../../runtime/ai-decision-input";
import { readCorpActionRiskProjection } from "./corp-action-risk-projection";
import { inspectAgendaDefenseSets } from "./corp-agenda-window-alternatives";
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

function budgetPosition(credits: number, extraIce = false) {
  const extra = extraIce ? [441, 444, 450, 457, 464, 482] : [];
  const cards = [403, 449, 473, 588, ...extra].map((id) => ({
    id,
    quantity: 3,
  }));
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
  for (const id of extra)
    RealEngineFixtureBuilder.forState(state).withCorpIceOnServer("r3", id);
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

function reviewPosition(extraIce = false) {
  const initial = budgetPosition(3, extraIce);
  const end = initial.legalActions.find((a) => a.type === "end_turn")!;
  const exit = readCorpActionRiskProjection(initial, end);
  if (!exit.complete || !exit.runnerWindow.complete)
    throw Error("missing_runner_exit");
  const input = {
    ...initial,
    playerView: {
      ...exit.runnerWindow.projectedView,
      legalActions: [],
      publicEvents: [],
    },
    legalActions: [],
  };
  const notes: AgendaRiskNotes = new WeakMap();
  const risk = assessCorpAgendaWindowRisk(input, 1, undefined, notes);
  const bill = notes.get(risk);
  if (bill?.kind !== "joint_budget") throw Error("missing_joint_failure");
  return { input, bill, risk };
}

it("re-quotes each allowed defense without granting all forts their local best protection", () => {
  const { input, bill, risk } = reviewPosition();
  const audit = inspectAgendaDefenseSets(input, "r1", bill);
  if (audit.kind !== "enumerated") throw Error("missing_enumeration");
  expect(audit).toMatchObject({
    quoted: 3,
    unfunded: 1,
    open: 0,
    blocksTarget: 1,
  });
  expect(audit.rows).toHaveLength(4);
  const local = bill.items.find((i) => i.server === "r1")!;
  const other = bill.items.find((i) => i.server === "r2")!;
  expect(audit.rows[audit.minimumAccessMask!]).toMatchObject({
    kind: "quoted",
    eligible: [local.source],
    selected: [local],
    rez: 1,
    access: { numerator: 0 },
  });
  const elsewhere = audit.rows.find(
    (row) => row.eligible.length === 1 && row.eligible[0] === other.source,
  );
  expect(elsewhere).toMatchObject({
    kind: "quoted",
    selected: [other],
    rez: 2,
    access: { numerator: 1 },
  });
  expect(audit.rows[0]).toMatchObject({ kind: "quoted", selected: [], rez: 0 });
  expect(audit.rows.at(-1)).toMatchObject({ kind: "unfunded", shortfall: 1 });
  expect(assessCorpAgendaWindowRisk(input, 1)).toEqual(risk);
  expect(() =>
    inspectAgendaDefenseSets(input, "r1", { ...bill, items: [] }),
  ).toThrow(/original/);
  expect(() =>
    inspectAgendaDefenseSets(input, "r1", { ...bill, available: 4 }),
  ).toThrow(/window/);
});

it("reports the physical source bound without silently dropping defensive options", () => {
  const { input, bill } = reviewPosition(true);
  const review = inspectAgendaDefenseSets(input, "r1", bill);
  expect(review).toMatchObject({ kind: "limit", sourceLimit: 7 });
  expect(review.sources).toHaveLength(8);
  expect(review).not.toHaveProperty("rows");
});
