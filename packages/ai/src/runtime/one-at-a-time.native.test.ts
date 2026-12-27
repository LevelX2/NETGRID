import { afterEach, expect, it } from "vitest";
import { buildAiDecisionInput } from "./ai-decision-input";
import { chooseAiAction } from "../ai-runtime-public-entrypoints";
import { resetResidentPlanPortfolioMemory } from "../plans/resident-plan-portfolio-memory";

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
it("chooses a real installation head, pays its rez and protects the next breach", () => {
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
  // economy and all legal install forts still compete in the native planner.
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
  const { d, action } = decide(state);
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
  expect(planning.consideredLines).toContainEqual(
    expect.objectContaining({
      lineId: planning.selectedLine.lineId,
      firstActionId: action.actionId,
    }),
  );
  const preparation = JSON.parse(
    String(action.payload?.corpStoredAccessLimitQuoteJson),
  );
  expect(preparation).toMatchObject({
    context: "install",
    complete: true,
    currentClicks: 1,
    currentCredits: 0,
    remainingRezCredits: 3,
    creditsAfterPreparation: state.corp.credits - 3,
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
  expect(state.pendingChoice).toBeUndefined();
  expect(state.cardInstances[id]!.zone.zone).toBe("serverRoot");
  expect(state.run?.breach?.queue.map((e) => e.zone)).toEqual([
    "remote_root",
    "rd",
  ]);
  expect(state.run?.breach?.queue[0]?.cardInstanceId).toBe(id);
  assertReplay(start, finishRun(state));
});

it.each(["shield", "empty", "access_trigger"] as const)(
  "Defense only spends three credits on single access when another upgrade is protected (%s)",
  (mode) => {
    const protectedRoot = mode !== "empty";
    const f = prepared("rd", 0, true, mode === "access_trigger");
    const id = moveCorpCardToHq(f.state, 1234);
    const serverId = protectedRoot ? "rd" : "hq";
    let state = apply(
      f.state,
      offer(
        f.state,
        "corp",
        (a) =>
          a.type === "install_card" &&
          a.source === id &&
          a.payload?.serverId === serverId,
      ),
    );
    while (state.corp.clicks > 0)
      state = apply(
        state,
        offer(state, "corp", (a) => a.type === "gain_credit"),
      );
    const rz = offer(
      state,
      "corp",
      (a) => a.type === "rez_card" && a.source === id,
    );
    expect(
      JSON.parse(String(rz.payload?.corpStoredAccessLimitQuoteJson)),
    ).toMatchObject({
      complete: true,
      protectedUpgrades: protectedRoot ? 1 : 0,
      upgradesWithAccessEffects: mode === "access_trigger" ? 1 : 0,
      currentCredits: 3,
    });
    const { d, action } = decide(state);
    if (mode !== "shield") {
      expect(action.actionId).not.toBe(rz.actionId);
      return;
    }
    expect(d.decisionDebug?.planFirstDecision?.selectedPlan?.moduleId).toBe(
      "corp.defend_servers",
    );
    expect(action.actionId).toBe(rz.actionId);
    const next = apply(state, action, d.selectedChoices);
    expect(next.corp.credits).toBe(state.corp.credits - 3);
    expect(next.cardInstances[id]!.rezzed).toBe(true);
    assertReplay(state, next);
  },
);
