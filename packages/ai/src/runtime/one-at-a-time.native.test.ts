import { afterEach, expect, it } from "vitest";
import { getLegalActions } from "@netgrid/engine";
import { buildAiDecisionInput } from "./ai-decision-input";
import { chooseAiAction } from "../ai-runtime-public-entrypoints";
import {
  resetResidentPlanPortfolioMemory,
  residentPlanPortfolioSnapshot,
} from "../plans/resident-plan-portfolio-memory";
import { selectedStoredAccessLimit } from "../corp/defense/stored-access-limit";
import { moveCorpCardToHq } from "../../../engine/src/test-fixtures/mechanic-smoke-fixtures";
import {
  runnerPosition,
  prepared,
  run,
  corpDeck,
  apply,
  offer,
  assertReplay,
  toRunnerTurnFromCorpMain,
  finishRun,
} from "../../../../tests/maintenance-window/one-at-a-time/fixture";
afterEach(() => resetResidentPlanPortfolioMemory());
function decide(state: ReturnType<typeof prepared>["state"]) {
  const input = buildAiDecisionInput(state, "corp", {
    difficulty: "hard",
    decisionId: "one-at-a-time",
    ownDeckSnapshot: {
      deckSnapshotId: corpDeck.id,
      side: "corp",
      cards: corpDeck.cards.map((c) => ({
        cardId: c.id,
        quantity: c.quantity,
      })),
    },
  });
  const d = chooseAiAction(input);
  expect(d.fallbackUsed).toBe(false);
  expect(d.timeoutUsed).toBe(false);
  const action = input.legalActions.find((a) => a.actionId === d.actionId)!;
  return { input, d, action };
}
it.each(["hq", "rd"] as const)(
  "Defense spends the source against committed %s multiaccess and binds its native choice",
  (server) => {
    const f = runnerPosition(server);
    const start = structuredClone(f.state),
      state = run(f, "prep");
    const { input, d, action } = decide(state);
    expect(d.decisionDebug?.planFirstDecision?.selectedPlan?.moduleId).toBe(
      "corp.defend_servers",
    );
    expect(d.selectedChoices?.selectedOptionIds).toEqual(["use"]);
    expect(d.decisionDebug?.planFirstDecision?.route).toMatchObject({
      actionId: d.actionId,
      stateVersion: state.stateVersion,
      planInstanceId:
        d.decisionDebug!.planFirstDecision!.selectedStep!.planInstanceId,
      stepId: d.decisionDebug!.planFirstDecision!.selectedStep!.stepId,
    });
    expect(() => selectedStoredAccessLimit(input, action)).toThrow();
    const drift = structuredClone(input);
    drift.playerView.stateVersion++;
    expect(() =>
      selectedStoredAccessLimit(
        drift,
        action,
        residentPlanPortfolioSnapshot(input),
      ),
    ).toThrow();
    const end = apply(state, action, d.selectedChoices);
    expect(end.cardInstances[f.sources[0]!]!.zone.zone).toBe("archives");
    expect(
      end.run?.breach?.queue.filter((e) => e.zone === server),
    ).toHaveLength(1);
    assertReplay(start, finishRun(end));
  },
);
it("Defense preserves an affordable one-shot source against ordinary single access", () => {
  const f = runnerPosition("rd", 1, 0),
    state = run(f),
    { d, action } = decide(state);
  expect(state.corp.credits).toBeGreaterThan(3);
  expect(d.decisionDebug?.planFirstDecision?.selectedPlan?.moduleId).toBe(
    "corp.defend_servers",
  );
  expect(d.selectedChoices?.selectedOptionIds).toEqual(["decline"]);
  const end = apply(state, action, d.selectedChoices);
  expect(end.cardInstances[f.sources[0]!]!.zone.zone).toBe("serverRoot");
  expect(end.corp.credits).toBe(state.corp.credits);
});
it("chooses a real installation head, pays its rez and later resolves its reaction", () => {
  // Start before installing the source, with visible repeated R&D pressure.
  const f = runnerPosition("rd", 0, 2);
  while (f.state.runner.clicks > 0)
    f.state = apply(
      f.state,
      offer(f.state, "runner", (a) => a.type === "gain_credit"),
    );
  f.state = apply(
    f.state,
    offer(f.state, "runner", (a) => a.type === "end_turn"),
  );
  while (f.state.pendingChoice?.source === "discard_phase") {
    const c = f.state.pendingChoice;
    f.state = apply(
      f.state,
      offer(f.state, c.side, (a) => a.type === "resolve_choice"),
      {
        choiceId: c.choiceId,
        selectedOptionIds: c.options.slice(0, c.minSelections).map((o) => o.id),
      },
    );
  }
  f.state = apply(
    f.state,
    offer(f.state, "corp", (a) => a.type === "mandatory_draw"),
  );
  const id = moveCorpCardToHq(f.state, 1234);
  // A bounded preparation position: this is the only card in HQ; basic draw,
  // economy and both legal install forts still compete in the native planner.
  for (const other of f.state.corp.hq.filter((c) => c !== id)) {
    f.state.corp.hq = f.state.corp.hq.filter((c) => c !== other);
    f.state.corp.rd.push(other);
    f.state.cardInstances[other]!.zone = { side: "corp", zone: "rd" };
  }
  // Use the last action to prepare current, known protection; a fresh draw
  // would have no remaining installation action this turn.
  while (f.state.corp.clicks > 1)
    f.state = apply(
      f.state,
      offer(f.state, "corp", (a) => a.type === "gain_credit"),
    );
  const start = structuredClone(f.state);
  let state = f.state;
  const { input, d, action } = decide(state);
  expect(d.decisionDebug?.planFirstDecision?.selectedPlan?.moduleId).toBe(
    "corp.defend_servers",
  );
  expect(action).toMatchObject({
    type: "install_card",
    source: id,
    payload: { serverId: "rd" },
  });
  const planning = d.decisionDebug!.planFirstDecision!.turnPlanning!;
  expect(planning.heads).toEqual(
    expect.arrayContaining([
      expect.objectContaining({
        actionId: action.actionId,
        witnessValid: true,
        selectedInLine: true,
        moduleId: "corp.defend_servers",
      }),
    ]),
  );
  expect(planning.search?.expandedNodeCount).toBeGreaterThan(0);
  const preparation = JSON.parse(
    String(action.payload?.corpStoredAccessLimitQuoteJson),
  );
  expect(preparation).toMatchObject({
    context: "install",
    complete: true,
    currentClicks: 1,
    currentCredits: 0,
    remainingRezCredits: 1,
    creditsAfterPreparation: state.corp.credits - 1,
    beforeStoredAccesses: 3,
    afterStoredAccesses: 1,
  });
  state = apply(state, action, d.selectedChoices);
  // A normal main-phase or movement rez remains a separately assessed head.
  const rz = decide(state);
  expect(rz.action).toMatchObject({ type: "rez_card", source: id });
  state = apply(state, rz.action, rz.d.selectedChoices);
  expect(state.cardInstances[id]!.rezzed).toBe(true);
  state = toRunnerTurnFromCorpMain(state);
  state = run({ ...f, state, sources: [id] });
  const response = decide(state);
  expect(response.d.selectedChoices?.selectedOptionIds).toEqual(["use"]);
  state = apply(state, response.action, response.d.selectedChoices);
  expect(state.cardInstances[id]!.zone.zone).toBe("archives");
  expect(state.run?.breach?.queue.filter((e) => e.zone === "rd")).toHaveLength(
    1,
  );
  assertReplay(start, finishRun(state));
});
