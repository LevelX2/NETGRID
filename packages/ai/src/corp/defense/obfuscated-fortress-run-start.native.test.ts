import { printedRez } from "../../test-fixtures/printed-card.test-support";
import { afterEach, expect, it } from "vitest";
import {
  createGameAfterSetup,
  hashState,
  replayEvents,
} from "../../../../engine/src/index";
import { toRunnerTurnFromCorpMain } from "../../../../engine/src/test-fixtures/mechanic-smoke-fixtures";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import { buildAiDecisionInput } from "../../runtime/ai-decision-input";
import { resetResidentPlanPortfolioMemory } from "../../plans/resident-plan-portfolio-memory";
import {
  apply,
  corpDeck,
  handCard,
  install,
  offer,
  runnerDeck,
} from "../../../../../tests/maintenance-window/switchyard/fixture";

const deck = {
  ...corpDeck,
  id: "native-run-spend-cap-corp",
  cards: [
    ...corpDeck.cards,
    { id: 124, quantity: 1 },
    { id: 132, quantity: 1 },
  ],
};

afterEach(() => resetResidentPlanPortfolioMemory());

function start({ mixed = false, active = false } = {}) {
  let state = createGameAfterSetup({
    seed: "native-run-spend-cap",
    runnerDeck,
    corpDeck: deck,
  });
  state = apply(
    state,
    offer(state, "corp", (a) => a.type === "mandatory_draw"),
  );
  state.corp.credits = 100;
  state.corp.clicks = 12;
  const source = install(state, 124, "hq");
  state = install(source.state, 491, "hq").state;
  if (active)
    state = apply(
      state,
      offer(
        state,
        "corp",
        (a) => a.type === "rez_card" && a.source === source.id,
      ),
    );
  const siren = mixed ? install(state, 132, "new_remote") : undefined;
  state = siren?.state ?? state;
  const initial = toRunnerTurnFromCorpMain(state);
  handCard(initial, 588);
  state = apply(
    initial,
    offer(
      initial,
      "runner",
      (a) => a.type === "start_run" && a.payload?.serverId === "hq",
    ),
  );
  return { initial, state, sourceId: source.id, siren };
}

function decide(state: ReturnType<typeof start>["state"]) {
  const input = buildAiDecisionInput(state, "corp", {
    difficulty: "normal",
    decisionId: "native-run-spend-cap",
    ownDeckSnapshot: {
      deckSnapshotId: deck.id,
      side: "corp",
      cards: deck.cards.map(({ id, quantity }) => ({ cardId: id, quantity })),
    },
  });
  const ai = chooseAiAction(input);
  const action = input.legalActions.find((a) => a.actionId === ai.actionId)!;
  expect(ai.fallbackUsed).toBe(false);
  expect(action.type).toBe("resolve_choice");
  expect(ai.decisionDebug?.planFirstDecision?.selectedPlan?.moduleId).toBe(
    "corp.defend_servers",
  );
  expect(ai.decisionDebug?.planFirstDecision?.route).toMatchObject({
    actionId: action.actionId,
    stateVersion: state.stateVersion,
    planInstanceId:
      ai.decisionDebug?.planFirstDecision?.selectedStep?.planInstanceId,
  });
  return { ai, input, next: apply(state, action, ai.selectedChoices) };
}

function replay(
  initial: ReturnType<typeof start>["initial"],
  next: ReturnType<typeof start>["state"],
) {
  const result = replayEvents(
    initial,
    next.eventLog.slice(initial.eventLog.length),
  );
  expect(result.ok).toBe(true);
  expect(result.actualFinalStateHash).toBe(hashState(next));
}

it("binds a Corp run-start choice without spending on an unproved paid declaration", () => {
  const { initial, state, sourceId } = start();
  expect(state.timingPoint).toBe("runner_action.main");
  expect(state.pendingChoice?.options.map(({ id }) => id).sort()).toEqual([
    `obfuscated_rez_${sourceId}`,
    "pass",
  ]);
  const { ai, input, next } = decide(state);
  const rezOption = input.playerView.pendingChoice!.options.find(
    (option) => option.id === `obfuscated_rez_${sourceId}`,
  )!;
  expect(rezOption.metadata?.creditCost).toBe(printedRez(124));
  expect(ai.selectedChoices?.selectedOptionIds).toEqual(["pass"]);
  expect(next.corp.credits).toBe(state.corp.credits);
  expect(next.cardInstances[sourceId]?.rezzed).toBe(false);
  expect(next.run?.attackedServerId).toBe("hq");
  expect(next.pendingChoice?.source ?? "").not.toContain("runner_spend_cap");
  replay(initial, next);

  const invalid = structuredClone(input);
  delete invalid.playerView.pendingChoice!.options.find(
    (option) => option.id === rezOption.id,
  )!.metadata!.creditCost;
  expect(() => chooseAiAction(invalid)).toThrow("missing_plan_module_coverage");
});

it("does not suppress the positively assessed legal redirect in a mixed menu", () => {
  const { initial, state, sourceId, siren } = start({ mixed: true });
  const { ai, next, input } = decide(state);
  expect(
    input.playerView.pendingChoice?.options.map((option) => option.id),
  ).toContain(`redirect_${siren!.id}`);
  expect(input.playerView.own.gripOrHq.map((card) => card.type)).toContain(
    "agenda",
  );
  expect(ai.selectedChoices?.selectedOptionIds).toEqual([
    `redirect_${siren!.id}`,
  ]);
  expect(next.run?.attackedServerId).toBe(siren!.serverId);
  expect(next.corp.credits).toBe(state.corp.credits - 1);
  expect(next.cardInstances[sourceId]?.rezzed).toBe(false);
  replay(initial, next);
});

it("keeps the active, mandatory Runner declaration when the Corp has no other utility to select", () => {
  const { initial, state, sourceId } = start({ active: true });
  expect(state.pendingChoice?.side).toBe("runner");
  expect(state.pendingChoice?.source).toBe(
    `corp.start_of_run_redirect.runner_spend_cap:${state.run?.runId}:${sourceId}:hq`,
  );
  const choice = state.pendingChoice!;
  expect(choice.sourceCardInstanceId).toBe(sourceId);
  const spend = choice.options.find((option) => option.value === 1)!;
  expect(spend).toBeDefined();
  const next = apply(state, offer(state, "runner", (a) => a.type === "resolve_choice"), {
    choiceId: choice.choiceId, selectedOptionIds: [spend.id],
  });
  expect(next.run?.runCreditSpendCap?.announcedSpendCap).toBe(1);
  expect(next.run?.runCreditSpendCap?.spentDuringRun).toBe(0);
  expect(next.runner.credits).toBe(state.runner.credits);
  replay(initial, next);
});
