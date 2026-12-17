import { afterEach, expect, it } from "vitest";
import { chooseCorpAction } from "../index";
import { buildAiDecisionInput } from "./ai-decision-input";
import { resetResidentPlanPortfolioMemory } from "../plans/resident-plan-portfolio-memory";
import { getLegalActions, getPlayerView, hashState } from "@netgrid/engine";
import type { GameState } from "@netgrid/shared";
import {
  addCorpCardToHqForTest,
  addRezzedCorpRootForTest,
} from "../../../engine/src/test-fixtures/index-test-helpers";
import {
  apply,
  setupCritical,
} from "../../../../tests/chrysalid-matrix/critical-path-maintenance/fixture";

afterEach(resetResidentPlanPortfolioMemory);

function decision(state: GameState) {
  const count = new Map<number, number>();
  for (const card of Object.values(state.cardInstances))
    if (card.owner === "corp")
      count.set(card.definitionId, (count.get(card.definitionId) ?? 0) + 1);
  const input = buildAiDecisionInput(state, "corp", {
    difficulty: "hard",
    ownDeckSnapshot: {
      deckSnapshotId: "native-chrysalid-critical-path",
      side: "corp",
      cards: [...count].map(([cardId, quantity]) => ({ cardId, quantity })),
    },
  });
  const hash = hashState(state);
  const chosen = chooseCorpAction(input);
  const action = getLegalActions(state, "corp").find(
    (a) => a.actionId === chosen.actionId,
  )!;
  expect(hashState(state)).toBe(hash);
  expect(chosen.fallbackUsed).toBe(false);
  expect(chosen.timeoutUsed).toBe(false);
  return {
    chosen,
    action,
    after: apply(state, action, chosen.selectedChoices),
    input,
  };
}

function pressure(credits: number, tag: string, clicks: number) {
  const f = setupCritical(credits, tag, clicks);
  f.state.corpBonusAgendaPoints = 2;
  for (const id of f.state.corp.hq.splice(0)) {
    f.state.corp.rd.push(id);
    f.state.cardInstances[id]!.zone = { side: "corp", zone: "rd" };
  }
  for (let i = 0; i < 3; i++)
    addCorpCardToHqForTest(f.state, 500, `defensive-tutor-discard-${i}`);
  const agenda = addRezzedCorpRootForTest(f.state, 5, "r1", "agenda-to-defend");
  const a = f.state.cardInstances[agenda]!;
  a.rezzed = false;
  a.faceup = false;
  return f;
}

it.each([
  { clicks: 3, alternative: "click", paid: 2 },
  { clicks: 0, alternative: "credits", paid: 6 },
] as const)(
  "owns native activation with $alternative and takes a useful real R&D ICE without looking before paying",
  ({ clicks, alternative, paid }) => {
    const f = pressure(9, `native-${alternative}`, clicks);
    const first = decision(f.state);
    expect(first.action.source).toBe(f.source);
    expect(first.action.payload?.criticalPathMode).toBe(alternative);
    expect(
      first.chosen.decisionDebug?.planFirstDecision?.selectedPlan?.moduleId,
    ).toBe("corp.defend_servers");
    expect(first.input.playerView.pendingChoice).toBeUndefined();
    expect(JSON.stringify(first.input)).not.toContain(f.target);
    expect(first.after.corp.credits).toBe(9 - paid);
    expect(first.after.corpBonusAgendaPoints).toBe(1);
    expect(first.after.corp.permanentHandSizeLoss).toBe(1);
    const second = decision(first.after);
    expect(
      second.chosen.decisionDebug?.planFirstDecision?.selectedPlan?.moduleId,
    ).toBe("corp.defend_servers");
    expect(second.chosen.decisionDebug?.planFirstDecision?.route).toMatchObject(
      {
        actionId: second.action.actionId,
        stateVersion: first.after.stateVersion,
      },
    );
    const selections = second.chosen.selectedChoices?.selectedOptionIds;
    if (!Array.isArray(selections) || typeof selections[0] !== "string")
      throw Error("missing private drafted card");
    const target = first.after.pendingChoice!.options.find(
      (o) => o.id === selections[0],
    );
    expect(target?.metadata?.targetDefinitionId).toBe(456);
    expect(second.after.corp.hq).toContain(target!.value);
    expect(second.after.pendingChoice).toBeUndefined();
    expect(JSON.stringify(getPlayerView(second.after, "runner"))).not.toContain(
      target!.value,
    );
  },
);

it("preserves the agenda point and hand limit when the risky tutor is legally affordable but not needed", () => {
  const f = setupCritical(9, "no-pressure-native", 2);
  f.state.corpBonusAgendaPoints = 2;
  const result = decision(f.state);
  expect(
    result.input.legalActions.some((a) => a.payload?.criticalPathMode),
  ).toBe(true);
  expect(result.action.payload?.criticalPathMode).toBeUndefined();
  expect(result.after.pendingChoice?.source).not.toBe(
    "corp.paid_rd_maintenance_search",
  );
  expect(result.after.corp.permanentHandSizeLoss).toBeUndefined();
  expect(result.after.corpBonusAgendaPoints).toBe(2);
});
