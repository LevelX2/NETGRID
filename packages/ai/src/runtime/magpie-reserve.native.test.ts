import { afterEach, expect, it } from "vitest";
import { applyAction } from "@netgrid/engine";
import type { GameState } from "@netgrid/shared";
import { chooseAiAction } from "../ai-runtime-public-entrypoints";
import { buildAiDecisionInput } from "./ai-decision-input";
import {
  resetResidentPlanPortfolioMemory,
  residentPlanPortfolioSnapshot,
} from "../plans/resident-plan-portfolio-memory";
import { firestorm } from "../../../../tests/cards/virtual-firestorm/fixture";
import { gladiatorEncounter } from "../../../../tests/cards/gladiator-2-0/fixture";
import {
  apply,
  applyChoice,
} from "../../../engine/src/test-fixtures/mechanic-smoke-fixtures";

afterEach(resetResidentPlanPortfolioMemory);
function openCapture(covered: boolean) {
  const f = gladiatorEncounter({
    definitionId: firestorm,
    rezCost: 8,
    amount: 1,
    secondBreakerDefinitionId: covered ? 266 : 248,
    utilityDefinitionId: 1324,
    caseId: covered ? "magpie-covered" : "magpie-open",
  });
  const opening = apply(
    f.encounter,
    "runner",
    (a) => a.type === "continue_run",
  );
  return { ...f, state: applyChoice(opening, "corp", "card_" + f.breaker) };
}
function chooseCapture(state: GameState) {
  const counts = new Map<number, number>();
  for (const c of Object.values(state.cardInstances))
    if (c.owner === "runner" && c.instanceId !== state.runner.identity)
      counts.set(c.definitionId, (counts.get(c.definitionId) ?? 0) + 1);
  const input = buildAiDecisionInput(state, "runner", {
    difficulty: "hard",
    eventTail: state.eventLog,
    ownDeckSnapshot: {
      deckSnapshotId: "magpie-reserve",
      side: "runner",
      cards: [...counts].map(([cardId, quantity]) => ({ cardId, quantity })),
    },
  });
  const decision = chooseAiAction(input);
  const owner = residentPlanPortfolioSnapshot(input)?.instances.find(
    (p) => p.executionState === "executor",
  );
  expect(owner?.moduleId).toBe("runner.develop_board_and_hand");
  expect(decision.fallbackUsed || decision.timeoutUsed).toBe(false);
  if (!decision.actionId || !decision.selectedChoices)
    throw Error("magpie_reserve_decision_missing");
  const result = applyAction(state, {
    matchId: state.matchId,
    side: "runner",
    actionId: decision.actionId,
    selectedChoices: decision.selectedChoices,
    clientKnownStateVersion: state.stateVersion,
  });
  if (!result.ok) throw Error(result.error.message);
  return { result, decision };
}
it("binds the captured breaker to Development and executes its real continuation", () => {
  const { state, breaker, nonBreaker } = openCapture(false);
  const { result, decision } = chooseCapture(state);
  expect(decision.selectedChoices?.selectedOptionIds).toEqual([
    "store:" + breaker,
  ]);
  expect(
    result.state.cardInstances[breaker]?.programReserve?.sourceCardId,
  ).toBe(nonBreaker);
}, 30000);

it("declines the same legal offer when another copy already covers the role", () => {
  const { state, breaker } = openCapture(true);
  expect(
    state.pendingChoice?.options.some((o) => o.id === "store:" + breaker),
  ).toBe(true);
  const { result, decision } = chooseCapture(state);
  expect(decision.selectedChoices?.selectedOptionIds).toEqual(["decline"]);
  expect(result.state.runner.heap).toContain(breaker);
}, 30000);
