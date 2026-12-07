import { afterEach, expect, it } from "vitest";
import {
  applyAction,
  getLegalActions,
  hashState,
  quoteCorpPunishRoute,
} from "@netgrid/engine";
import type { GameState } from "@netgrid/shared";
import {
  moveCorpCardToHq,
  scoreCorpAgendaForTest,
} from "../../../engine/src/test-fixtures/mechanic-smoke-fixtures";
import {
  fixture,
  apply,
  replay,
} from "../../../../tests/maintenance-window/emergency-mandate/fixture";
import { buildAiDecisionInput } from "./ai-decision-input";
import { chooseAiAction } from "../ai-runtime-public-entrypoints";
import { resetResidentPlanPortfolioMemory } from "../plans/resident-plan-portfolio-memory";
import { withDecisionLocalCorpPunishRouteQuotes } from "../corp/punish/punish-route-quote-input";

afterEach(resetResidentPlanPortfolioMemory);
function input(state: GameState) {
  const counts = new Map<number, number>();
  for (const [id, c] of Object.entries(state.cardInstances))
    if (c.owner === "corp" && id !== state.corp.identity)
      counts.set(c.definitionId, (counts.get(c.definitionId) ?? 0) + 1);
  return buildAiDecisionInput(state, "corp", {
    difficulty: "hard",
    eventTail: state.eventLog,
    ownDeckSnapshot: {
      deckSnapshotId: "first-tag-damage-native",
      side: "corp",
      cards: [...counts].map(([cardId, quantity]) => ({ cardId, quantity })),
    },
  });
}
function setup(copies: number, hand: number) {
  const state = fixture(copies, false, false);
  state.runner.tags = 1;
  state.corp.credits = 1;
  state.corp.clicks = 3;
  const tag = moveCorpCardToHq(state, 499);
  for (const id of state.corp.hq.slice())
    if (id !== tag) {
      state.corp.hq.splice(state.corp.hq.indexOf(id), 1);
      state.corp.rd.push(id);
      state.cardInstances[id]!.zone = { side: "corp", zone: "rd" };
    }
  for (const id of state.runner.grip.slice(hand)) {
    state.runner.grip.splice(state.runner.grip.indexOf(id), 1);
    state.runner.stack.push(id);
    state.cardInstances[id]!.zone = { side: "runner", zone: "stack" };
  }
  return { state, tag };
}
it.each([
  [1, 1],
  [2, 3],
])(
  "converts the native tag head into a terminal Punish route (%i sources, %i grip)",
  (copies, hand) => {
    const { state, tag } = setup(copies!, hand!),
      before = structuredClone(state),
      hash = hashState(state);
    const provider = (request: Parameters<typeof quoteCorpPunishRoute>[1]) =>
      quoteCorpPunishRoute(state, request);
    const i = withDecisionLocalCorpPunishRouteQuotes(input(state), provider);
    expect(i.playerView.corpPunishRouteQuoteSet?.routes).toContainEqual(
      expect.objectContaining({
        complete: true,
        damageEnvelope: expect.objectContaining({
          rawDamage: expect.objectContaining({ net: copies! * 2 }),
          effectiveDamage: { minimum: copies! * 2, maximum: copies! * 2 },
        }),
      }),
    );
    const d = chooseAiAction(i, { quoteCorpPunishRoute: provider });
    expect(hashState(state)).toBe(hash);
    const action = i.legalActions.find((a) => a.actionId === d.actionId)!;
    expect(action).toMatchObject({ type: "play_operation", source: tag });
    expect(d.fallbackUsed || d.timeoutUsed).toBe(false);
    const plan = d.decisionDebug!.planFirstDecision!;
    expect(plan.selectedPlan?.moduleId).toBe("corp.execute_punish_sequence");
    expect(plan.route).toMatchObject({
      actionId: action.actionId,
      stateVersion: state.stateVersion,
    });
    const result = applyAction(state, {
      matchId: state.matchId,
      side: "corp",
      actionId: action.actionId,
      clientKnownStateVersion: state.stateVersion,
    });
    expect(result.ok).toBe(true);
    if (!result.ok) throw Error(result.error.message);
    expect(result.state.winner).toBe("corp");
    replay(before, result.state);
  },
);
it("keeps additional tag pressure distinct from a terminal damage route", () => {
  const { state, tag } = setup(0, 1),
    before = structuredClone(state),
    provider = (r: Parameters<typeof quoteCorpPunishRoute>[1]) =>
      quoteCorpPunishRoute(state, r);
  const i = withDecisionLocalCorpPunishRouteQuotes(input(state), provider),
    d = chooseAiAction(i, { quoteCorpPunishRoute: provider });
  expect(
    i.playerView.corpPunishRouteQuoteSet?.routes[0]?.damageEnvelope.rawDamage
      .total,
  ).toBe(0);
  const after = apply(
    state,
    getLegalActions(state, "corp").find((a) => a.source === tag)!,
  );
  expect(after.winner).toBeNull();
  replay(before, after);
  expect(JSON.stringify(d.decisionDebug)).not.toContain(
    "corp_punish_opportunity:terminal_flatline",
  );
});
it("does not renew the receipt trigger when its agenda is scored later in the same turn", () => {
  const f = setup(0, 1);
  f.state.corp.credits = 2;
  let state = apply(
    f.state,
    getLegalActions(f.state, "corp").find((a) => a.source === f.tag)!,
  );
  scoreCorpAgendaForTest(state, 724);
  const next = moveCorpCardToHq(state, 499),
    before = structuredClone(state),
    i = input(state),
    d = chooseAiAction(i, {
      quoteCorpPunishRoute: (r) => quoteCorpPunishRoute(state, r),
    });
  const after = apply(
    state,
    getLegalActions(state, "corp").find(
      (a) => a.type === "play_operation" && a.source === next,
    )!,
  );
  expect(after.winner).toBeNull();
  replay(before, after);
  expect(d.decisionDebug?.planFirstDecision?.priority?.effectiveClass).not.toBe(
    "P1",
  );
});
