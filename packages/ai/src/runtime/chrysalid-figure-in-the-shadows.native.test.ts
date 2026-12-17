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
  moveFigure,
  setupFigure,
  startFigureRun,
} from "../../../../tests/chrysalid-matrix/figure-in-the-shadows/fixture";

afterEach(resetResidentPlanPortfolioMemory);

function nativeInput(state: GameState) {
  const counts = new Map<number, number>();
  for (const card of Object.values(state.cardInstances))
    if (card.owner === "corp")
      counts.set(card.definitionId, (counts.get(card.definitionId) ?? 0) + 1);
  return buildAiDecisionInput(state, "corp", {
    difficulty: "hard",
    ownDeckSnapshot: {
      deckSnapshotId: "native-chrysalid-sysop",
      side: "corp",
      cards: [...counts].map(([cardId, quantity]) => ({ cardId, quantity })),
    },
  });
}

function useDefense(state: GameState) {
  const input = nativeInput(state);
  const original = hashState(state);
  const decision = chooseCorpAction(input);
  expect(hashState(state)).toBe(original);
  expect(decision.fallbackUsed).toBe(false);
  expect(decision.timeoutUsed).toBe(false);
  const route = decision.decisionDebug?.planFirstDecision;
  expect(route?.selectedPlan?.moduleId).toBe("corp.defend_servers");
  expect(route?.route).toMatchObject({
    actionId: decision.actionId,
    stateVersion: state.stateVersion,
    planInstanceId: route?.selectedStep?.planInstanceId,
  });
  const action = getLegalActions(state, "corp").find(
    (a) => a.actionId === decision.actionId,
  )!;
  return {
    input,
    decision,
    after: apply(state, action, decision.selectedChoices),
  };
}

it("uses the exact affordable HQ-only Sysop route during the actual HQ run", () => {
  const f = startFigureRun(2, "ai-positive");
  const { after, decision } = useDefense(f.open);
  expect(decision.selectedChoices?.selectedOptionIds).toEqual([
    `install:${f.target}:hq`,
  ]);
  expect(after.corp.credits).toBe(0);
  expect(after.cardInstances[f.target]!.rezzed).toBe(true);
  expect(after.cardInstances[f.target]!.zone).toMatchObject({
    zone: "serverRoot",
    serverId: "hq",
  });
  expect(after.corp.archives).toContain(f.source);
});

it.each([
  { credits: 1, attacked: "hq" },
  { credits: 2, attacked: "rd" },
] as const)(
  "declines to trash the source for an unavailable or strategically irrelevant placement ($credits, $attacked)",
  ({ credits, attacked }) => {
    const f = startFigureRun(
      credits,
      `ai-negative-${attacked}`,
      1016,
      attacked,
    );
    const { after, input, decision } = useDefense(f.open);
    const runner = getPlayerView(f.open, "runner");
    expect(runner.pendingChoice?.options).toBe(undefined);
    expect(JSON.stringify(runner)).not.toContain(f.target);
    expect(
      input.playerView.pendingChoice?.options.some((o) => o.value === f.secret),
    ).toBe(false);
    expect(decision.selectedChoices?.selectedOptionIds).toEqual(["decline"]);
    expect(after.corp.credits).toBe(credits);
    expect(after.cardInstances[f.target]!.rezzed).toBe(false);
    expect(after.corp.hq).toContain(f.target);
  },
);

it.each([
  [3, "decline"],
  [4, "rez"],
] as const)(
  "evaluates the independent re-rez at %s initial credits",
  (credits, option) => {
    const f = moveFigure(credits, `ai-rez-${credits}`);
    const { after, decision } = useDefense(f.moved);
    expect(decision.selectedChoices?.selectedOptionIds).toEqual([option]);
    expect(after.cardInstances[f.target]!.rezzed).toBe(option === "rez");
    expect(after.cardInstances[f.target]!.zone).toMatchObject({
      zone: "serverRoot",
      serverId: "rd",
    });
    expect(after.corp.credits).toBe(1);
  },
);

it("selects an affordable main-phase install when HQ contains an exposed agenda", () => {
  const { state } = setupFigure(5, "native-main-install");
  const target = addCorpCardToHqForTest(state, 1016, "sysop-hq");
  addCorpCardToHqForTest(state, 5, "vulnerable-hq-agenda");
  const first = useDefense(state);
  expect(first.after.pendingChoice?.source).toBe("corp.root_support_install");
  const followup = useDefense(first.after);
  expect(followup.after.corp.credits).toBe(3);
  expect(followup.after.cardInstances[target]!.rezzed).toBe(true);
});

it("selects a profitable move from an empty HQ to guard the existing agenda fort", () => {
  const { state } = setupFigure(6, "native-main-move");
  // This is a true empty HQ: otherwise ICE installations can outrank the
  // relocation on the same board. Preserve all instances in their own R&D.
  for (const id of state.corp.hq.splice(0)) {
    state.corp.rd.push(id);
    state.cardInstances[id]!.zone = { side: "corp", zone: "rd" };
  }
  const target = addRezzedCorpRootForTest(
    state,
    30,
    "hq",
    "move-native-street-enforcer",
  );
  const agenda = addRezzedCorpRootForTest(state, 5, "r2", "exposed-remote");
  state.cardInstances[agenda]!.rezzed = false;
  const first = useDefense(state);
  const action = first.input.legalActions.find(
    (a) => a.actionId === first.decision.actionId,
  );
  expect(first.after.pendingChoice?.source, action?.label).toBe(
    "corp.root_support_rez",
  );
  const followup = useDefense(first.after);
  expect(followup.after.corp.credits).toBe(3);
  expect(followup.after.cardInstances[target]).toMatchObject({
    rezzed: true,
    zone: { zone: "serverRoot", serverId: "r2" },
  });
});
