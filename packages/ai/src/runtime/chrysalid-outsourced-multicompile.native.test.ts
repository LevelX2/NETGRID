import { afterEach, expect, it } from "vitest";
import { chooseCorpAction } from "../index";
import { buildAiDecisionInput } from "./ai-decision-input";
import { resetResidentPlanPortfolioMemory } from "../plans/resident-plan-portfolio-memory";
import { getLegalActions, getPlayerView, hashState } from "@netgrid/engine";
import type { GameState } from "@netgrid/shared";
import { addCorpCardToHqForTest } from "../../../engine/src/test-fixtures/index-test-helpers";
import {
  apply,
  setupMulticompile,
} from "../../../../tests/chrysalid-matrix/outsourced-multicompile/fixture";

afterEach(resetResidentPlanPortfolioMemory);
function actionFor(state: GameState) {
  const count = new Map<number, number>();
  for (const card of Object.values(state.cardInstances))
    if (card.owner === "corp")
      count.set(card.definitionId, (count.get(card.definitionId) ?? 0) + 1);
  const input = buildAiDecisionInput(state, "corp", {
    difficulty: "hard",
    ownDeckSnapshot: {
      deckSnapshotId: "native-chrysalid-multicompile",
      side: "corp",
      cards: [...count].map(([cardId, quantity]) => ({ cardId, quantity })),
    },
  });
  const hash = hashState(state);
  const decision = chooseCorpAction(input);
  expect(hashState(state)).toBe(hash);
  expect(decision.fallbackUsed).toBe(false);
  expect(decision.timeoutUsed).toBe(false);
  const action = getLegalActions(state, "corp").find(
    (a) => a.actionId === decision.actionId,
  )!;
  return {
    action,
    decision,
    input,
    after: apply(state, action, decision.selectedChoices),
  };
}
it("plays the actually affordable deployment for a pressured HQ, then plans and commits two distinct copies through native Defense", () => {
  const f = setupMulticompile(8, "ai-positive", 2);
  const privateAgenda = addCorpCardToHqForTest(f.state, 5, "agenda-in-hq");
  const started = actionFor(f.state);
  expect(started.action).toMatchObject({
    type: "play_operation",
    source: f.source,
  });
  expect(
    started.decision.decisionDebug?.planFirstDecision?.selectedPlan?.moduleId,
  ).toBe("corp.defend_servers");
  let next = started.after;
  const seen: string[] = [];
  for (let i = 0; i < 3; i++) {
    const current = actionFor(next);
    expect(
      current.decision.decisionDebug?.planFirstDecision?.selectedPlan?.moduleId,
    ).toBe("corp.defend_servers");
    expect(
      current.decision.decisionDebug?.planFirstDecision?.route,
    ).toMatchObject({
      actionId: current.action.actionId,
      stateVersion: next.stateVersion,
    });
    const selected = current.decision.selectedChoices?.selectedOptionIds;
    if (!Array.isArray(selected) || typeof selected[0] !== "string")
      throw Error("multicompile_native_choice_missing");
    seen.push(selected[0]);
    expect(JSON.stringify(getPlayerView(next, "runner"))).not.toContain(
      privateAgenda,
    );
    next = current.after;
  }
  expect(seen[0]).not.toBe(seen[1]);
  expect(seen[2]).toBe("commit");
  expect(next.corp.credits).toBe(3);
  expect([...next.corp.servers.find((s) => s.id === "hq")!.ice].sort()).toEqual(
    [...f.copies].sort(),
  );
  expect(f.copies.every((id) => next.cardInstances[id]!.rezzed)).toBe(true);
});

it.each([
  { credits: 4, title: 444, why: "unaffordable" },
  { credits: 10, title: 456, why: "no immediate defense pressure" },
])(
  "does not spend credits on the operation when $why",
  ({ credits, title }) => {
    const f = setupMulticompile(credits, `ai-negative-${title}`, 2, title);
    const result = actionFor(f.state);
    expect(result.action.source).not.toBe(f.source);
    expect(result.after.corp.hq).toContain(f.source);
    expect(result.after.pendingChoice?.source).not.toBe(
      "corp.paid_same_title_multicompile",
    );
    expect(result.after.corp.credits).toBeGreaterThanOrEqual(credits);
  },
);
