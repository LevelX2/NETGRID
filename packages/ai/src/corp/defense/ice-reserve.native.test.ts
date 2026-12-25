import { afterEach, expect, it } from "vitest";
import type { CorpIceReserveQuote, GameState } from "@netgrid/shared";
import {
  applyAction,
  getLegalActions,
  hashState,
  replayEvents,
} from "@netgrid/engine";
import {
  iceReserveFixture,
  prepareIceReserve,
  approachIceReserve,
} from "../../../../engine/src/test-fixtures/ice-reserve-fixture";
import { putCorpIceOnServer } from "../../../../engine/src/test-fixtures/mechanic-smoke-fixtures";
import { removeFromAllZones } from "../../../../engine/src/game/state/zone-mutation";
import { buildAiDecisionInput } from "../../runtime/ai-decision-input";
import { buildAiDecisionInputDto } from "../../input-dto";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import { resetResidentPlanPortfolioMemory } from "../../plans/resident-plan-portfolio-memory";
import { buildActionSemanticCandidates } from "../../action-semantic-candidate";
import { boundCurrentStepProjection } from "../../plans/turn-projection";
import { AI_HINTS_BY_CARD } from "../../ai-hints";
afterEach(resetResidentPlanPortfolioMemory);

function choose(state: GameState) {
  const counts = new Map<number, number>();
  for (const c of Object.values(state.cardInstances))
    if (c.owner === "corp")
      counts.set(c.definitionId, (counts.get(c.definitionId) ?? 0) + 1);
  const input = buildAiDecisionInput(state, "corp", {
    difficulty: "hard",
    ownDeckSnapshot: {
      deckSnapshotId: "ice-reserve",
      side: "corp",
      cards: [...counts].map(([cardId, quantity]) => ({ cardId, quantity })),
    },
  });
  Object.assign(input, buildAiDecisionInputDto(input));
  const decision = chooseAiAction(input);
  const action = input.legalActions.find(
    (a) => a.actionId === decision.actionId,
  )!;
  expect(decision).toMatchObject({ fallbackUsed: false, timeoutUsed: false });
  expect(decision.decisionDebug?.planFirstDecision).toMatchObject({
    selectedPlan: { moduleId: "corp.defend_servers" },
    route: { actionId: action.actionId, stateVersion: state.stateVersion },
  });
  const r = applyAction(state, {
    matchId: state.matchId,
    side: "corp",
    actionId: action.actionId,
    clientKnownStateVersion: state.stateVersion,
    ...(decision.selectedChoices
      ? { selectedChoices: decision.selectedChoices }
      : {}),
  });
  if (!r.ok) throw Error(r.error.message);
  return { state: r.state, action, decision, input };
}
it.each([false, true])(
  "executes the reserve through the final-fort choice with inactive outer ICE=%s",
  (inactive) => {
    const f = iceReserveFixture();
    const outer = inactive ? putCorpIceOnServer(f.state, "hq", 589) : undefined;
    for (const id of [...f.state.corp.hq]) {
      const c = f.state.cardInstances[id]!;
      if (id === f.source || c.definitionId === 6) continue;
      removeFromAllZones(f.state, id);
      f.state.corp.rd.push(id);
      c.zone = { side: "corp", zone: "rd" };
    }
    f.state.corp.clicks = 2;
    f.state.corp.credits = 12;
    const before = structuredClone(f.state);
    expect(AI_HINTS_BY_CARD.get(1229)?.iceReserve).toMatchObject({
      installDiscount: 2,
      prepareActions: 1,
    });
    let chosen = choose(f.state);
    expect(chosen.action).toMatchObject({
      type: "install_card",
      source: f.source,
      payload: { serverId: "hq" },
    });
    chosen = choose(chosen.state);
    expect(chosen.action).toMatchObject({ type: "rez_card", source: f.source });
    chosen = choose(chosen.state);
    expect(chosen.action).toMatchObject({
      type: "trigger_ability",
      source: f.source,
      payload: { targetCardId: f.target },
    });
    expect(chosen.state.cardInstances[f.target]!.iceReserve?.sourceCardId).toBe(
      f.source,
    );
    let state = approachIceReserve(chosen.state);
    chosen = choose(state);
    expect(chosen.action.type).toBe("resolve_choice");
    expect(chosen.state.corp.servers.find((s) => s.id === "hq")!.ice[0]).toBe(
      f.target,
    );
    expect(chosen.state.cardInstances[f.target]!.rezzed).toBe(false);
    state = choose(chosen.state).state;
    expect(state.cardInstances[f.target]!.rezzed).toBe(true);
    if (outer) expect(state.cardInstances[outer]!.rezzed).toBe(false);
    const replay = replayEvents(
      before,
      state.eventLog.slice(before.eventLog.length),
    );
    expect(replay.ok).toBe(true);
    expect(replay.actualFinalStateHash).toBe(hashState(state));
  },
);
it("natively declines affordable Minotaur without outer rezzed wall or code gate", () => {
  const f = iceReserveFixture(89);
  const state = approachIceReserve(
    prepareIceReserve(f.state, f.source, f.target),
  );
  const action = getLegalActions(state, "corp").find(
    (a) => a.type === "resolve_choice",
  )!;
  const quote: CorpIceReserveQuote = JSON.parse(
    String(action.payload?.corpIceReserveQuoteJson),
  );
  const target = quote.targets.find((option) => option.targetId === f.target);
  expect(target).toMatchObject({ complete: true, installCredits: 0 });
  if (!target?.complete) throw Error("Missing bound reserve target");
  expect(state.corp.credits).toBeGreaterThan(target.conditionalCredits);
  const selected = choose(state);
  expect(selected.decision.selectedChoices?.selectedOptionIds).toEqual([
    "decline",
  ]);
  expect(selected.state.corp.credits).toBe(state.corp.credits);
  expect(selected.state.cardInstances[f.target]!.iceReserve).toBeDefined();
});

it("binds a positive current choice payment separately from the later rez", () => {
  const f = iceReserveFixture();
  let state = f.state;
  for (let i = 0; i < 3; i++) {
    const c = Object.values(state.cardInstances).find(
      (c) =>
        c.definitionId === 491 &&
        c.instanceId !== f.target &&
        c.zone.zone !== "serverIce",
    )!;
    removeFromAllZones(state, c.instanceId);
    state.corp.servers.find((s) => s.id === "hq")!.ice.push(c.instanceId);
    c.zone = { side: "corp", zone: "serverIce", serverId: "hq" };
    c.faceup = false;
    c.rezzed = false;
  }
  state = approachIceReserve(prepareIceReserve(state, f.source, f.target));
  const selected = choose(state);
  const quote: CorpIceReserveQuote = JSON.parse(
    String(selected.action.payload?.corpIceReserveQuoteJson),
  );
  const target = quote.targets.find((option) => option.targetId === f.target);
  if (!target?.complete) throw Error("Missing bound reserve target");
  expect(selected.decision.selectedChoices?.selectedOptionIds).toEqual([
    target.optionId,
  ]);
  const candidate = buildActionSemanticCandidates({
    legalActions: selected.input.legalActions,
    observerSide: "corp",
    stateVersion: state.stateVersion,
  }).find((option) => option.actionId === selected.action.actionId)!;
  expect(boundCurrentStepProjection(selected.input, candidate)).toMatchObject({
    liquidCreditCost: 1,
    boundaryKind: "engine_continuation",
  });
  expect(state.corp.credits - selected.state.corp.credits).toBe(1);
  expect(selected.state.corp.servers.find((server) => server.id === "hq")!.ice)
    .toContain(f.target);
  expect(selected.state.cardInstances[f.target]!.rezzed).toBe(false);
});
