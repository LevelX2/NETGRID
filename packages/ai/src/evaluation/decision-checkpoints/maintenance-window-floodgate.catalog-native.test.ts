import { afterEach, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import type { DeckDefinition, GameState, LegalAction } from "@netgrid/shared";
import {
  createRuntimeCardPool,
  createRuntimeCardsById,
} from "@netgrid/catalog";
import {
  createDeckSnapshot,
  validateDeckSnapshot,
  type DeckFormatProfile,
} from "@netgrid/decks";
import {
  applyAction,
  createGameAfterSetup,
  getLegalActions,
  hashState,
  replayEvents,
  validateGameState,
} from "@netgrid/engine";
import {
  apply,
  applyChoice,
  keepOnlyCorpHqCard,
  keepOnlyCorpHqCards,
  moveCorpCardToHq,
  putCorpIceOnServer,
  toRunnerTurnFromCorpMain,
} from "../../../../engine/src/test-fixtures/mechanic-smoke-fixtures";
import { buildAiDecisionInput } from "../../runtime/ai-decision-input";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import { AI_HINTS_BY_CARD } from "../../ai-hints";
import { resetResidentPlanPortfolioMemory } from "../../plans/resident-plan-portfolio-memory";
import { metaTenStandardDecks } from "../meta-ten-standard-decks.test-support";

// Normal registry/catalog/generated hints; deliberately no vi.mock bootstrap.
afterEach(resetResidentPlanPortfolioMemory);
const ROOT = fileURLToPath(new URL("../../../../../", import.meta.url));
function deck(id: string): DeckDefinition {
  const d = metaTenStandardDecks.decks.find((d) => d.standardDeckId === id);
  if (!d) throw Error("missing standard deck");
  return {
    id: d.standardDeckId,
    name: d.name,
    side: d.side,
    identity: d.identityCardId,
    cards: d.cards.map((c) => ({ id: c.cardId, quantity: c.quantity })),
  };
}
function decks() {
  const runner = deck("standard_runner_rd_express_v2"),
    control = deck("standard_corp_mph465dv"),
    candidate = structuredClone(control);
  candidate.id = "c22_floodgate_mumie_candidate_20261128";
  candidate.name = "Mumie · Flutschott-Pilot";
  for (const id of [565, 585]) {
    expect(candidate.cards.find((c) => c.id === id)?.quantity).toBe(1);
    candidate.cards = candidate.cards.filter((c) => c.id !== id);
  }
  candidate.cards.push({ id: 626, quantity: 2 });
  return { runner, control, candidate };
}
it("keeps the named prototype outside the ordinary pool and validates all three exact 45-card decks under the unchanged normal profile", () => {
  const { runner, control, candidate } = decks(),
    all = createRuntimeCardsById(),
    base = createRuntimeCardPool({ excludedSetIds: ["testset"] }).cardsById;
  expect(all[626]).toMatchObject({
    setId: "testset",
    statuses: { ai_supported: true, engine_supported: true },
  });
  expect(base[626]).toBeUndefined();
  expect(AI_HINTS_BY_CARD.get(626)?.effects).toContainEqual(
    expect.objectContaining({
      target:
        "maintenance.current_access_trash_surcharge_replacing_own_passive",
      amount: 4,
      finite: true,
    }),
  );
  const profile = (
    JSON.parse(
      readFileSync(ROOT + "data/decks/deck-format-profiles-1.3.0.json", "utf8"),
    ).profiles as DeckFormatProfile[]
  ).find(
    (p) => p.profileId === "netgrid_private_local_classic_proteus_playtest_v1",
  )!;
  const pool = { ...base, 626: all[626]! };
  for (const d of [runner, control, candidate]) {
    expect(d.cards.reduce((n, c) => n + c.quantity, 0)).toBe(45);
    const snapshot = createDeckSnapshot(
      {
        deckId: d.id,
        deckVersion: "c22-pilot",
        name: d.name,
        side: d.side,
        identityCardId: d.identity,
        cards: d.cards.map((c) => ({ cardId: c.id, quantity: c.quantity })),
        cardPoolSnapshotId: profile.cardPoolSnapshotId,
        formatProfileId: profile.profileId,
        createdAt: "2026-11-28T00:00:00.000Z",
        updatedAt: "2026-11-28T00:00:00.000Z",
      },
      { cardsById: pool, profile },
      { snapshotId: d.id },
    );
    expect(
      validateDeckSnapshot(snapshot, { cardsById: pool, profile }),
    ).toMatchObject({ ok: true });
  }
  expect(control.cards.some((c) => c.id === 626)).toBe(false);
  expect(runner.cards.some((c) => c.id === 626)).toBe(false);
});

function native(cash: number) {
  const { runner, candidate } = decks();
  let state = createGameAfterSetup({
    seed: `c22-normal-catalog-${cash}`,
    corpDeck: candidate,
    runnerDeck: runner,
  });
  state = apply(state, "corp", (a) => a.type === "mandatory_draw");
  state.corp.credits = 20;
  state.corp.clicks = 6;
  state.runner.credits = cash;
  const source = moveCorpCardToHq(state, 626),
    target = moveCorpCardToHq(state, 538);
  state = apply(
    state,
    "corp",
    (a) =>
      a.type === "install_card" &&
      a.source === target &&
      a.payload?.serverId === "new_remote",
  );
  state = apply(
    state,
    "corp",
    (a) => a.type === "rez_card" && a.source === target,
  );
  for (const server of ["hq", "rd"] as const) {
    const ice = putCorpIceOnServer(state, server, 456);
    state.cardInstances[ice]!.rezzed = true;
    state.cardInstances[ice]!.faceup = true;
  }
  keepOnlyCorpHqCard(state, source);
  expect(validateGameState(state)).toMatchObject({ ok: true });
  const initial = structuredClone(state),
    input = (s: GameState) =>
      buildAiDecisionInput(s, "corp", {
        difficulty: "hard",
        decisionId: `normal:${s.stateVersion}`,
        ownDeckSnapshot: {
          deckSnapshotId: candidate.id,
          side: "corp",
          cards: candidate.cards.map((c) => ({
            cardId: c.id,
            quantity: c.quantity,
          })),
        },
      });
  return { state, source, target, initial, input };
}
function choose(
  state: GameState,
  input: ReturnType<ReturnType<typeof native>["input"]>,
  owner: string,
  type: string,
) {
  const decision = chooseAiAction(input),
    plan = decision.decisionDebug!.planFirstDecision!,
    action = input.legalActions.find((a) => a.actionId === decision.actionId)!;
  expect(decision.fallbackUsed).toBe(false);
  expect(decision.timeoutUsed).toBe(false);
  expect(plan.selectedPlan?.moduleId).toBe(owner);
  expect(action.type).toBe(type);
  expect(plan.route).toMatchObject({
    actionId: action.actionId,
    stateVersion: state.stateVersion,
    planInstanceId: plan.selectedStep!.planInstanceId,
    stepId: plan.selectedStep!.stepId,
  });
  return action;
}
function execute(state: GameState, action: LegalAction) {
  const result = applyAction(state, {
    matchId: state.matchId,
    side: "corp",
    actionId: action.actionId,
    clientKnownStateVersion: state.stateVersion,
  });
  if (!result.ok) throw Error(result.error.message);
  return result.state;
}
it("uses genuine conditional installation, paid rez and current maintenance through the normal catalog and actual declared pilot deck", () => {
  const f = native(9);
  let state = f.state;
  const credits = state.corp.credits,
    clicks = state.corp.clicks;
  state = execute(
    state,
    choose(state, f.input(state), "corp.defend_servers", "install_card"),
  );
  expect(state.corp.clicks).toBe(clicks - 1);
  expect(state.corp.credits).toBe(credits);
  state = execute(
    state,
    choose(state, f.input(state), "corp.defend_servers", "rez_card"),
  );
  expect(state.corp.credits).toBe(credits - 1);
  state = toRunnerTurnFromCorpMain(state);
  state = apply(
    state,
    "runner",
    (a) => a.type === "start_run" && a.payload?.serverId === "r1",
  );
  if (state.pendingChoice) {
    const q = state.pendingChoice,
      o = q.options.find((o) => o.value === f.target || o.id === f.target);
    if (!o) throw Error("missing actual access order");
    state = applyChoice(state, q.side, o.id);
  }
  state = apply(state, "runner", (a) => a.type === "access_card");
  expect(state.run?.accessedCardId).toBe(f.target);
  const action = choose(
    state,
    f.input(state),
    "corp.ambush_and_bluff",
    "enter_maintenance",
  );
  expect(action.payload?.amount).toBe(4);
  state = execute(state, action);
  expect(state.cardInstances[f.source]!.maintenance).toBe(true);
  expect(
    getLegalActions(state, "runner").some(
      (a) => a.type === "trash_accessed_card",
    ),
  ).toBe(false);
  state = apply(state, "runner", (a) => a.type === "decline_trash");
  const replay = replayEvents(
    f.initial,
    state.eventLog.slice(f.initial.eventLog.length),
  );
  expect(replay.ok).toBe(true);
  expect(replay.actualFinalStateHash).toBe(hashState(state));
  for (let n = 0; state.run && n < 12; n++)
    state = apply(state, "runner", (a) =>
      ["decline_trash", "access_card", "continue_run"].includes(a.type),
    );
  expect(state.run).toBeUndefined();
  state = apply(state, "runner", (a) => a.type === "end_turn");
  while (state.pendingChoice)
    state = applyChoice(
      state,
      state.pendingChoice.side,
      state.pendingChoice.options[0]!.id,
    );
  state = apply(state, "corp", (a) => a.type === "mandatory_draw");
  // Separate consistent repair snapshot, preserving the independently accepted
  // boundary: remove superior fresh HQ choices; do not force this investment.
  const continuous = replayEvents(
    f.initial,
    state.eventLog.slice(f.initial.eventLog.length),
  );
  expect(continuous.ok).toBe(true);
  expect(continuous.actualFinalStateHash).toBe(hashState(state));
  keepOnlyCorpHqCards(state, []);
  resetResidentPlanPortfolioMemory();
  expect(validateGameState(state)).toMatchObject({ ok: true });
  const repairInitial = structuredClone(state),
    repairCredits = state.corp.credits,
    repairClicks = state.corp.clicks;
  state = execute(
    state,
    choose(state, f.input(state), "corp.defend_servers", "repair_card"),
  );
  expect(state.corp.credits).toBe(repairCredits - 2);
  expect(state.corp.clicks).toBe(repairClicks - 1);
  expect(state.cardInstances[f.source]!.maintenance).toBeUndefined();
  const repaired = replayEvents(
    repairInitial,
    state.eventLog.slice(repairInitial.eventLog.length),
  );
  expect(repaired.ok).toBe(true);
  expect(repaired.actualFinalStateHash).toBe(hashState(state));
});
it("declines the same setup without visible marginal denial under normal generated hints", () => {
  const f = native(20),
    input = f.input(f.state),
    decision = chooseAiAction(input),
    action = input.legalActions.find((a) => a.actionId === decision.actionId)!;
  expect(decision.fallbackUsed).toBe(false);
  expect(decision.timeoutUsed).toBe(false);
  expect(action.source).not.toBe(f.source);
});
it("preserves the source and actually declines maintenance when both access prices are payable under normal wiring", () => {
  const f = native(20);
  let state = apply(
    f.state,
    "corp",
    (a) =>
      a.type === "install_card" &&
      a.source === f.source &&
      a.payload?.serverId === "r1",
  );
  state = apply(
    state,
    "corp",
    (a) => a.type === "rez_card" && a.source === f.source,
  );
  state = toRunnerTurnFromCorpMain(state);
  state = apply(
    state,
    "runner",
    (a) => a.type === "start_run" && a.payload?.serverId === "r1",
  );
  if (state.pendingChoice) {
    const q = state.pendingChoice,
      o = q.options.find((o) => o.value === f.target || o.id === f.target);
    if (!o) throw Error("missing actual access order");
    state = applyChoice(state, q.side, o.id);
  }
  state = apply(state, "runner", (a) => a.type === "access_card");
  const action = choose(
    state,
    f.input(state),
    "corp.ambush_and_bluff",
    "decline_maintenance",
  );
  state = execute(state, action);
  expect(state.cardInstances[f.source]!.maintenance).toBeUndefined();
  state = apply(state, "runner", (a) => a.type === "trash_accessed_card");
  expect(state.runner.credits).toBe(12);
  const replay = replayEvents(
    f.initial,
    state.eventLog.slice(f.initial.eventLog.length),
  );
  expect(replay.ok).toBe(true);
  expect(replay.actualFinalStateHash).toBe(hashState(state));
});
