import {
  applyAction,
  getLegalActions,
  hashState,
  replayEvents,
} from "@netgrid/engine";
import { DEMO_DECKS, type GameState, type Side } from "@netgrid/shared";
import { afterEach, expect, it } from "vitest";
import {
  chooseExchangeValue,
  corporatePayoff,
  payoffFixture,
  playPayoff,
} from "../../../../../tests/cards/negotiated-exchange/fixture";
import { apply } from "../../../../engine/src/test-fixtures/mechanic-smoke-fixtures";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import { resetResidentPlanPortfolioMemory } from "../../plans/resident-plan-portfolio-memory";
import { buildAiDecisionInput } from "../../runtime/ai-decision-input";

afterEach(resetResidentPlanPortfolioMemory);

function take(s: GameState, side: Side, moduleId: string, branch: string) {
  const cards =
    side === "corp"
      ? [
          ...DEMO_DECKS.demo_corp_001.cards,
          { id: corporatePayoff, quantity: 1 },
        ]
      : DEMO_DECKS.demo_runner_001.cards;
  const input = buildAiDecisionInput(s, side, {
    difficulty: "hard",
    profileId: `payoff-${branch}-${side}`,
    ownDeckSnapshot: {
      side,
      deckSnapshotId: `payoff-${branch}-${side}`,
      cards: cards.map(({ id, quantity }) => ({ cardId: id, quantity })),
    },
  });
  const d = chooseAiAction(input);
  const a = getLegalActions(s, side).find((x) => x.actionId === d.actionId);
  expect(d).toMatchObject({ fallbackUsed: false, timeoutUsed: false });
  expect(a).toBeDefined();
  const plan = d.decisionDebug?.planFirstDecision;
  expect(plan?.selectedPlan?.moduleId).toBe(moduleId);
  expect(plan?.route).toMatchObject({
    actionId: a!.actionId,
    stateVersion: s.stateVersion,
    planInstanceId: plan?.leafExecutorInstanceId,
  });
  expect(plan?.route?.stepId).toBe(plan?.selectedStep?.stepId);
  const applied = applyAction(s, {
    matchId: s.matchId,
    side,
    actionId: a!.actionId,
    clientKnownStateVersion: s.stateVersion,
    ...(d.selectedChoices ? { selectedChoices: d.selectedChoices } : {}),
  });
  if (!applied.ok) throw Error(applied.error.message);
  return { action: a!, d, state: applied.state };
}

const corp = "corp.punish_campaign";
const runner = "runner.defense_and_recovery";

it("plays the 0-credit operation, binds three credits and the exposed Runner hardware, then the Runner decides natively", () => {
  const f = payoffFixture();
  // This is a pressure decision, not a race against a ready-to-score agenda.
  for (const server of f.start.corp.servers)
    server.root = server.root.filter((id) => id !== f.agenda);
  f.start.corp.rd.push(f.agenda);
  f.start.cardInstances[f.agenda]!.zone = { side: "corp", zone: "rd" };
  const other = f.start.corp.hq.filter((id) => id !== f.source);
  f.start.corp.hq = [f.source];
  for (const id of other) {
    f.start.corp.rd.push(id);
    f.start.cardInstances[id]!.zone = { side: "corp", zone: "rd" };
  }
  const launched = take(f.start, "corp", corp, "high");
  expect(launched.action).toMatchObject({
    type: "play_operation",
    source: f.source,
  });
  const priced = take(launched.state, "corp", corp, "high");
  expect(priced.state.pendingChoice?.negotiatedExchange?.amount).toBe(3);
  const addressed = take(priced.state, "corp", corp, "high");
  expect(
    addressed.state.pendingChoice?.negotiatedExchange?.targets,
  ).toMatchObject([{ instanceId: f.hardware, definitionId: 668 }]);
  const chosen = take(addressed.state, "runner", runner, "high");
  expect(chosen.state.specialZones?.removedFromGame).toEqual([f.hardware]);
  expect(chosen.state.runner.credits).toBe(5);
  expect(chosen.state.corp.credits).toBe(3);
  const noDeal = chooseExchangeValue(addressed.state, "decline");
  expect(noDeal.runner.rig.hardware).toContain(f.hardware);
  expect(noDeal.runner.credits).toBe(2);
  const earnInstead = apply(f.start, "corp", (a) => a.type === "gain_credit");
  expect(earnInstead.runner.rig.hardware).toContain(f.hardware);
  expect(earnInstead.corp.credits).toBe(7);
  for (const after of [chosen.state, noDeal, earnInstead])
    expect(
      replayEvents(f.start, after.eventLog.slice(f.start.eventLog.length))
        .actualFinalStateHash,
    ).toBe(hashState(after));
});

it("declines the same replacement at one credit and verifies the worse legal acceptance", () => {
  const f = payoffFixture();
  const binding = chooseExchangeValue(playPayoff(f), 1);
  const addressed = chooseExchangeValue(binding, f.hardware);
  const declined = take(addressed, "runner", runner, "low");
  const worse = chooseExchangeValue(addressed, "accept");
  expect(declined.state.runner.rig.hardware).toContain(f.hardware);
  expect(declined.state.runner.credits).toBe(2);
  expect(worse.runner.rig.hardware).not.toContain(f.hardware);
  expect(worse.runner.credits).toBe(3);
});
