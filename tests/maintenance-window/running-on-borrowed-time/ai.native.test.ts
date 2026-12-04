import { afterEach, expect, it } from "vitest";
import { applyAction, getPlayerView } from "../../../packages/engine/src/index";
import { buildAiDecisionInput } from "../../../packages/ai/src/runtime/ai-decision-input";
import { chooseAiAction } from "../../../packages/ai/src/ai-runtime-public-entrypoints";
import { resetResidentPlanPortfolioMemory } from "../../../packages/ai/src/plans/resident-plan-portfolio-memory";
import { encounterIce } from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import {
  addInstalledRunnerProgramForTest,
  addRezzedCorpRootForTest,
} from "../../../packages/engine/src/test-fixtures/index-test-helpers";
import {
  encounterFixture,
  repairFixture,
  repairs,
  scored,
  subs,
  corpDeck,
  assertReplay,
} from "./fixture";
import type { GameState } from "../../../packages/shared/src/index";

import {
  fixture as sheetPileFixture,
  corpDeck as sheetPileCorpDeck,
} from "../sheet-pile/fixture";

afterEach(resetResidentPlanPortfolioMemory);
function decide(state: GameState, deck = corpDeck) {
  const input = buildAiDecisionInput(state, "corp", {
    difficulty: "hard",
    decisionId: "borrowed-native",
    ownDeckSnapshot: {
      deckSnapshotId: deck.id,
      side: "corp",
      cards: [...deck.cards, { id: 702, quantity: 2 }].map((c) => ({
        cardId: c.id,
        quantity: c.quantity,
      })),
    },
  });
  const d = chooseAiAction(input);
  expect(d.fallbackUsed).toBe(false);
  expect(d.timeoutUsed).toBe(false);
  const debug = d.decisionDebug!.planFirstDecision!;
  expect(debug.selectedPlan?.moduleId).toBe("corp.defend_servers");
  expect(debug.route).toMatchObject({
    actionId: d.actionId,
    stateVersion: state.stateVersion,
    planInstanceId: debug.selectedStep!.planInstanceId,
    stepId: debug.selectedStep!.stepId,
  });
  const legal = input.legalActions.find((a) => a.actionId === d.actionId)!;
  expect(legal).toBeDefined();
  const r = applyAction(state, {
    matchId: state.matchId,
    side: "corp",
    actionId: d.actionId!,
    clientKnownStateVersion: state.stateVersion,
    ...(d.selectedChoices ? { selectedChoices: d.selectedChoices } : {}),
  });
  if (!r.ok) throw Error(JSON.stringify(r.error));
  assertReplay(state, r.state);
  return { state: r.state, d, input, legal };
}
it("resolves the genuine Mule choice before granting the scored agenda contribution", () => {
  const f = encounterFixture();
  const state = encounterIce(f.state, "rd", 691);
  const r = decide(state);
  expect(r.d.selectedChoices?.selectedOptionIds).toEqual(["use"]);
  expect(r.input.playerView.pendingChoice?.stateVersion).toBe(
    state.stateVersion,
  );
  expect(r.state.pendingChoice).toBeUndefined();
  expect(subs(r.state).map((s) => s.type)).toEqual([
    "trash_installed_program",
    "runner_lose_credits",
    "end_the_run",
    "end_the_run",
  ]);
  expect(
    getPlayerView(
      r.state,
      "runner",
    ).run?.encounteredIce?.effectiveRunQuote?.subroutines.at(-1)
      ?.sourceDefinitionId,
  ).toBe(702);
});
it.each([
  [2, "decline"],
  [4, "use"],
] as const)(
  "compares both resolved Sheet Pile options with two scored agendas (%s credits: %s)",
  (credits, option) => {
    const f = sheetPileFixture({ strain: 1 });
    const before = f.before;
    scored(before, 2);
    // Early Worm pays separately for every subroutine; Jackhammer breaks for free.
    Object.assign(before.cardInstances[f.breaker]!, { definitionId: 31 });
    before.runner.credits = credits;
    const state = encounterIce(before, "rd", 703);
    const view = getPlayerView(state, "corp");
    const q = view.run!.encounteredIce!.currentEncounterDefenseQuotes!.find(
      (quote) => quote.kind === "ice_strength",
    )!;
    if (q.kind !== "ice_strength" || !q.complete)
      throw Error("missing strength quote");
    expect(q.beforeChoice).toEqual(view.run!.encounteredIce!.effectiveRunQuote);
    expect(q.remainingEndTheRunCount).toBe(3);
    expect(
      q.before.subroutines.filter((s) => s.type === "end_the_run"),
    ).toHaveLength(3);
    expect(
      q.after.subroutines.filter((s) => s.type === "end_the_run"),
    ).toHaveLength(3);
    expect(q.beforeExchange).toMatchObject({
      hardEndTheRunSubroutineCount: 3,
      runnerBreak: { requiredCredits: 3 },
    });
    expect(q.afterExchange).toMatchObject({
      hardEndTheRunSubroutineCount: 3,
      runnerBreak: { requiredCredits: 5 },
    });
    const r = decide(state, sheetPileCorpDeck);
    expect(r.d.selectedChoices?.selectedOptionIds).toEqual([option]);
    expect(r.state.pendingChoice).toBeUndefined();
    expect(
      getPlayerView(r.state, "corp").run!.encounteredIce!.effectiveRunQuote,
    ).toEqual(option === "use" ? q.after : q.before);
    expect(subs(r.state).filter((s) => s.type === "end_the_run")).toHaveLength(
      3,
    );
    expect(r.state.cardInstances[f.ice]!.counters?.strain).toBe(1);
    expect(JSON.stringify(getPlayerView(state, "runner"))).not.toContain(
      "currentEncounterDefenseQuotes",
    );
  },
);
it("repairs through the existing Defense route using both strength and lost subroutine cost", () => {
  const f = repairFixture();
  const state = f.state;
  const fort = state.corp.servers.find((s) => s.id === "hq")!;
  fort.ice = fort.ice.filter((id) => id !== f.ice);
  state.corp.servers.push({
    id: "r1",
    kind: "remote",
    label: "Remote 1",
    root: [],
    ice: [f.ice],
  });
  state.cardInstances[f.ice]!.zone = {
    side: "corp",
    zone: "serverIce",
    serverId: "r1",
  };
  state.cardInstances[f.ice]!.counters = { strain: 6 };
  addInstalledRunnerProgramForTest(state, 266, "borrowed-breaker");
  addRezzedCorpRootForTest(state, 702, "r1", "exposed-agenda");
  scored(state, 2, "runner");
  state.runner.credits = 4;
  const before = structuredClone(state);
  const action = repairs(before).find(
    (a) => a.payload?.targetCardId === f.ice,
  )!;
  const q = JSON.parse(String(action.payload?.corpIceCounterRepairQuoteJson));
  expect(q.complete).toBe(true);
  expect(
    q.before.subroutines.filter(
      (s: { type: string }) => s.type === "end_the_run",
    ),
  ).toHaveLength(2);
  expect(
    q.after.subroutines.filter(
      (s: { type: string }) => s.type === "end_the_run",
    ),
  ).toHaveLength(1);
  expect(q.beforeExchange.hardEndTheRunSubroutineCount).toBe(2);
  expect(q.afterExchange.hardEndTheRunSubroutineCount).toBe(1);
  const r = decide(before);
  expect(r.legal.actionId).toBe(action.actionId);
  expect(r.state.cardInstances[f.ice]!.counters?.strain ?? 0).toBe(0);
  expect(r.state.corp.credits).toBe(before.corp.credits - 1);
});
