import "../../test-fixtures/maintenance-access-catalog-fixture.test-support";
import { expect, it } from "vitest";
import { readFileSync } from "node:fs";
import type { GameState } from "@netgrid/shared";
import {
  createGameAfterSetup,
  getLegalActions,
  validateGameState,
  hashState,
  replayEvents,
} from "@netgrid/engine";
import { maintenanceEntryFacts } from "../../../../engine/src/game/view/maintenance-entry-facts";
import { buildAiDecisionInput } from "../../runtime/ai-decision-input";
import { validMaintenanceEntryFacts } from "../../actions/maintenance-entry-facts";
import { validateMaintenancePreparationQuote } from "../../actions/maintenance-preparation-facts";
import { maintenanceEntryMatchesActor } from "../../corp/defense/maintenance-entry-binding";
import { buildAiDecisionInputDto } from "../../input-dto";
import {
  ONR_V1_1_2K_CORP_DECK,
  ONR_V1_1_2K_RUNNER_DECK,
  apply,
  moveCorpCardToHq,
  moveRunnerCardToGrip,
  keepOnlyCorpHqCards,
  putCorpIceOnServer,
  putCorpIceCopyOnServer,
  toRunnerTurnFromCorpMain,
} from "../../../../engine/src/test-fixtures/mechanic-smoke-fixtures";
const original = JSON.parse(
  readFileSync(
    new URL("./fixtures/floodgate-entry-budget-257.json", import.meta.url),
    "utf8",
  ),
) as {
  state: GameState;
  actorContext: Parameters<typeof buildAiDecisionInput>[2];
};
function packet() {
  const input = buildAiDecisionInput(
    structuredClone(original.state),
    "corp",
    original.actorContext,
  );
  const action = input.legalActions.find(
    (a) => a.type === "rez_card" && a.source === "c3va",
  )!;
  validateMaintenancePreparationQuote(action);
  const quote = action.corpMaintenancePreparationQuote!;
  if (!quote.complete || !quote.entryFacts.complete)
    throw Error("Actual complete Entry packet missing");
  return { input, action, quote, facts: quote.entryFacts };
}
it.each([-1, 0.5, Infinity, NaN, Number.MAX_SAFE_INTEGER + 1])(
  "rejects the actual packet's invalid outer count %s",
  (count) => {
    const p = packet();
    p.facts.ice[0]!.runQuote.iceGeometry = {
      kind: "installed",
      outerIceCount: count,
    };
    expect(validMaintenanceEntryFacts(p.facts)).toBe(false);
    expect(() => buildAiDecisionInputDto(p.input)).toThrow(
      "invalid_corp_maintenance_preparation_quote",
    );
  },
);
it("preserves genuine optionality, without replacing a missing position with zero at the Actor fence", () => {
  const p = packet();
  Reflect.deleteProperty(p.facts.ice[0]!.runQuote, "iceGeometry");
  expect(validMaintenanceEntryFacts(p.facts)).toBe(true);
  expect(p.facts.ice[0]!.runQuote.iceGeometry).toBeUndefined();
  expect(maintenanceEntryMatchesActor(p.input, p.quote)).toBe(false);
});
it("rejects a jointly changed quote and visible count against the actual fort order", () => {
  const p = packet(),
    row = p.facts.ice[0]!,
    visible = p.input.playerView.servers
      .find((s) => s.id === p.quote.targetServerId)!
      .ice.find((c) => c.instanceId === row.instanceId)!;
  row.runQuote.iceGeometry = { kind: "installed", outerIceCount: 1 };
  visible.effectiveRunQuote!.iceGeometry = {
    kind: "installed",
    outerIceCount: 1,
  };
  expect(validMaintenanceEntryFacts(p.facts)).toBe(true);
  expect(maintenanceEntryMatchesActor(p.input, p.quote)).toBe(false);
});
it("still rejects an unknown nested position alias", () => {
  const p = packet();
  Reflect.set(p.facts.ice[0]!.runQuote, "iceGeometryAlias", 0);
  expect(validMaintenanceEntryFacts(p.facts)).toBe(false);
});
it("validates real inner and outer Deep Bore encounter strengths through the existing Engine projector", () => {
  const corpDeck = {
    ...ONR_V1_1_2K_CORP_DECK,
    cards: [
      ...ONR_V1_1_2K_CORP_DECK.cards.filter(
        (c) => ![626, 538, 444].includes(c.id),
      ),
      { id: 626, quantity: 1 },
      { id: 538, quantity: 1 },
      { id: 444, quantity: 2 },
    ],
  };
  const runnerDeck = {
    ...ONR_V1_1_2K_RUNNER_DECK,
    cards: [...ONR_V1_1_2K_RUNNER_DECK.cards, { id: 664, quantity: 1 }],
  };
  let state = createGameAfterSetup({
    seed: "maintenance-entry-position",
    corpDeck,
    runnerDeck,
  });
  state = apply(state, "corp", (a) => a.type === "mandatory_draw");
  state.corp.credits = 50;
  state.corp.clicks = 10;
  state.runner.credits = 50;
  const target = moveCorpCardToHq(state, 538),
    source = moveCorpCardToHq(state, 626);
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
  state = apply(
    state,
    "corp",
    (a) =>
      a.type === "install_card" &&
      a.source === source &&
      a.payload?.serverId === "r1",
  );
  const inner = putCorpIceOnServer(state, "r1", 444),
    outer = putCorpIceCopyOnServer(state, "r1", 444);
  for (const id of [inner, outer]) {
    state.cardInstances[id]!.rezzed = true;
    state.cardInstances[id]!.faceup = true;
  }
  keepOnlyCorpHqCards(state, []);
  state = toRunnerTurnFromCorpMain(state);
  const deep = moveRunnerCardToGrip(state, 664),
    before = structuredClone(state);
  state = apply(
    state,
    "runner",
    (a) => a.type === "install_card" && a.source === deep,
  );
  expect(state.runner.memoryUsed - before.runner.memoryUsed).toBe(2);
  expect(before.runner.credits - state.runner.credits).toBe(6);
  state = apply(state, "runner", (a) => a.type === "end_turn");
  state = apply(state, "corp", (a) => a.type === "mandatory_draw");
  expect(validateGameState(state)).toEqual({ ok: true, errors: [] });
  const input = buildAiDecisionInput(state, "corp", {
    difficulty: "hard",
    ownDeckSnapshot: {
      deckSnapshotId: corpDeck.id,
      side: "corp",
      cards: corpDeck.cards.map((c) => ({
        cardId: c.id,
        quantity: c.quantity,
      })),
    },
  });
  const action = input.legalActions.find(
    (a) => a.type === "rez_card" && a.source === source,
  )!;
  const quote = validateMaintenancePreparationQuote(action)!;
  // The existing full payment domain remains deliberately unavailable for
  // this new runner family; this test does not widen that separate owner.
  expect(quote).toMatchObject({
    complete: false,
    reason: "runner_payment_projection_required",
  });
  state = apply(state, "corp", (a) => a.actionId === action.actionId);
  const facts = maintenanceEntryFacts(state, "r1");
  if (!facts.complete) throw Error(JSON.stringify(facts));
  expect(facts.rig.find((c) => c.instanceId === deep)!.strength).toBe(2);
  expect(
    facts.ice.map((c) => ({
      id: c.instanceId,
      geometry: c.runQuote.iceGeometry,
      strength: c.breakers.find((b) => b.instanceId === deep)
        ?.effectiveStrength,
    })),
  ).toEqual([
    {
      id: outer,
      geometry: { kind: "installed", outerIceCount: 0 },
      strength: 2,
    },
    {
      id: inner,
      geometry: { kind: "installed", outerIceCount: 1 },
      strength: 3,
    },
  ]);
  expect(validMaintenanceEntryFacts(facts)).toBe(true);
  const row = facts.ice.find((c) => c.instanceId === inner)!;
  Reflect.deleteProperty(row.runQuote, "iceGeometry");
  expect(validMaintenanceEntryFacts(facts)).toBe(false);
  row.runQuote.iceGeometry = { kind: "installed", outerIceCount: 1 };
  row.breakers.find((b) => b.instanceId === deep)!.effectiveStrength = 2;
  expect(validMaintenanceEntryFacts(facts)).toBe(false);
  const replay = replayEvents(
    before,
    state.eventLog.slice(before.eventLog.length),
  );
  expect(replay.ok).toBe(true);
  expect(replay.actualFinalStateHash).toBe(hashState(state));
});
