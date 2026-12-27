import { printedRez } from "../../test-fixtures/printed-card.test-support";
import { afterEach, expect, it } from "vitest";
import { createRuntimeCardsById } from "@netgrid/catalog";
import {
  applyAction,
  createGameAfterSetup,
  getLegalActions,
  hashState,
  replayEvents,
} from "@netgrid/engine";
import {
  ONR_V1_1_2K_CORP_DECK,
  ONR_V1_1_2K_RUNNER_DECK,
  apply,
  moveCorpCardToHq,
  toRunnerTurnFromCorpMain,
} from "../../../../engine/src/test-fixtures/mechanic-smoke-fixtures";
import { buildAiDecisionInput } from "../../runtime/ai-decision-input";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import { AI_HINTS_BY_CARD } from "../../ai-hints";
import { resetResidentPlanPortfolioMemory } from "../../plans/resident-plan-portfolio-memory";

afterEach(resetResidentPlanPortfolioMemory);

it("publishes Security Zone under the existing identity with ordinary static protection hints", () => {
  const card = createRuntimeCardsById()[626]!;
  expect(card).toMatchObject({
    title: "Security Zone",
    setId: "maintenance-window",
    statuses: { ai_supported: true, engine_supported: true },
  });
  const hint = AI_HINTS_BY_CARD.get(626)!;
  expect(hint.planRoles).toHaveLength(2);
  expect(new Set(hint.planRoles)).toEqual(new Set(["remote_upgrade_tax", "protect_remote"]));
  expect(hint.costProfile?.credits).toBe(printedRez(626));
  expect(hint.requiredMechanics).toHaveLength(6);
  expect(new Set(hint.requiredMechanics)).toEqual(new Set([
    "install_remote",
    "lifecycle",
    "modifiers",
    "rez_card",
    "trash_cost",
    "trash_on_access",
  ]));
  expect(hint.roles).not.toContain("unique");
  expect(JSON.stringify(hint)).not.toContain("maintenance");
});

function nativeAccess(cash: number) {
  let state = createGameAfterSetup({
    seed: "security-zone-native-" + cash,
    runnerDeck: ONR_V1_1_2K_RUNNER_DECK,
    corpDeck: {
      ...ONR_V1_1_2K_CORP_DECK,
      cards: [
        ...ONR_V1_1_2K_CORP_DECK.cards.filter(
          (c) => ![626, 538].includes(c.id),
        ),
        { id: 626, quantity: 1 },
        { id: 538, quantity: 1 },
      ],
    },
  });
  state = apply(state, "corp", (a) => a.type === "mandatory_draw");
  state.corp.credits = 30;
  state.corp.clicks = 6;
  state.runner.credits = cash;
  const source = moveCorpCardToHq(state, 626);
  const target = moveCorpCardToHq(state, 538);
  const initial = structuredClone(state);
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
  state = apply(
    state,
    "corp",
    (a) => a.type === "rez_card" && a.source === source,
  );
  state = toRunnerTurnFromCorpMain(state);
  state = apply(
    state,
    "runner",
    (a) => a.type === "start_run" && a.payload?.serverId === "r1",
  );
  state = apply(state, "runner", (a) => a.type === "access_card");
  expect(state.run?.accessedCardId).toBe(target);
  expect(getLegalActions(state, "corp")).toEqual([]);
  return { state, source, target, initial };
}

it.each([
  [20, "trash_accessed_card"],
  [9, "decline_trash"],
] as const)(
  "uses the current Engine price through the native Runner owner with cash=%s",
  (cash, expectedType) => {
    const f = nativeAccess(cash);
    const input = buildAiDecisionInput(f.state, "runner", {
      difficulty: "hard",
      decisionId: "security-zone-access-" + cash,
      ownDeckSnapshot: {
        deckSnapshotId: "security-zone-native-runner",
        side: "runner",
        cards: ONR_V1_1_2K_RUNNER_DECK.cards.map((c) => ({
          cardId: c.id,
          quantity: c.quantity,
        })),
      },
    });
    const trash = input.legalActions.find(
      (a) => a.type === "trash_accessed_card",
    );
    if (cash >= 10) expect(trash?.costs).toEqual([{ credits: 10 }]);
    else expect(trash).toBeUndefined();
    expect(
      input.legalActions.some((a) =>
        ["enter_maintenance", "decline_maintenance", "repair_card"].includes(
          a.type,
        ),
      ),
    ).toBe(false);
    const decision = chooseAiAction(input);
    const plan = decision.decisionDebug!.planFirstDecision!;
    const action = input.legalActions.find(
      (a) => a.actionId === decision.actionId,
    )!;
    expect(action.type).toBe(expectedType);
    expect(decision.fallbackUsed).toBe(false);
    expect(decision.timeoutUsed).toBe(false);
    expect(plan.selectedPlan?.moduleId).toBe("runner.convert_run_window");
    expect(plan.route).toMatchObject({
      actionId: action.actionId,
      stateVersion: f.state.stateVersion,
      planInstanceId: plan.selectedStep!.planInstanceId,
      stepId: plan.selectedStep!.stepId,
    });
    const result = applyAction(f.state, {
      matchId: f.state.matchId,
      side: "runner",
      actionId: action.actionId,
      clientKnownStateVersion: f.state.stateVersion,
    });
    if (!result.ok) throw Error(result.error.message);
    expect(result.state.runner.credits).toBe(
      cash - (expectedType === "trash_accessed_card" ? 10 : 0),
    );
    expect(result.state.cardInstances[f.source]!.maintenance).toBeUndefined();
    const replay = replayEvents(
      f.initial,
      result.state.eventLog.slice(f.initial.eventLog.length),
    );
    expect(replay.ok).toBe(true);
    expect(replay.actualFinalStateHash).toBe(hashState(result.state));
  },
);
