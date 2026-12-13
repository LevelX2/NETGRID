import { readFileSync } from "node:fs";
import { afterEach, expect, it } from "vitest";
import {
  getLegalActions,
  hashState,
  replayEvents,
  validateGameState,
} from "@netgrid/engine";
import type { GameState } from "@netgrid/shared";
import { corpVisibleBoardCompanion } from "./corp-visible-board-companion.test-support";
import { nativeStep } from "./terminal-score-horizon.native.test-support";
import {
  buildAiDecisionInput,
  type AiDecisionInputWithDeckCapabilities,
} from "../../runtime/ai-decision-input";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import { resetResidentPlanPortfolioMemory } from "../../plans/resident-plan-portfolio-memory";
import { expectCurrentPlanBinding } from "../../test-fixtures/current-plan-binding.test-support";

afterEach(() => resetResidentPlanPortfolioMemory());

// Public board and own HQ from AI duel panzer-1213-4, turn 12.
// The companion creates the hidden zones and all current actions afresh.
function start(modify?: (s: GameState) => void) {
  const view: AiDecisionInputWithDeckCapabilities = JSON.parse(
    readFileSync(
      new URL("./fixtures/panzer-bozo/duel-turn-12.json", import.meta.url),
      "utf8",
    ),
  );
  return corpVisibleBoardCompanion(view, modify ? { modify } : {});
}

function next(
  state: GameState,
  base: AiDecisionInputWithDeckCapabilities,
  owner?: string,
) {
  const input = buildAiDecisionInput(state, "corp", {
    difficulty: base.difficulty,
    ownDeckSnapshot: base.ownDeckSnapshot!,
  });
  const choice = chooseAiAction(input);
  const a = input.legalActions.find((a) => a.actionId === choice.actionId)!;
  const expected =
    owner ??
    ([
      "install_card",
      "advance_card",
      "score_agenda",
      "rez_card",
      "activated_card_ability",
    ].includes(a.type)
      ? score
      : undefined);
  if (expected)
    expectCurrentPlanBinding(input, choice, {
      root: expected,
      executor: expected,
    });

  return { a, after: nativeStep(state, a, choice.selectedChoices) };
}
const score = "corp.score_agenda";
function prepare() {
  const { state: before, input } = start();
  const bank = input.playerView.own.gripOrHq.find(
    (c) => c.definitionId === 559,
  )!;
  expect(input.playerView.opponent.agendaPoints).toBe(6);
  expect(input.playerView.own.credits).toBe(7);
  const first = next(before, input, score);
  expect([first.a.type, first.a.source, first.a.payload?.serverId]).toEqual([
    "install_card",
    bank.instanceId,
    "new_remote",
  ]);
  let state = first.after;
  for (let n = 1; n <= 2; n++) {
    const step = next(state, input, score);
    expect([step.a.type, step.a.source]).toEqual([
      "advance_card",
      bank.instanceId,
    ]);
    state = step.after;
    expect(state.cardInstances[bank.instanceId]!.advancementCounters).toBe(n);
  }
  expect(state.corp.clicks).toBe(0);
  expect(
    state.corp.hq.filter((id) =>
      [406, 418].includes(state.cardInstances[id]!.definitionId),
    ),
  ).toHaveLength(2);
  return { state, bank, input, before };
}
it("can prepare the transfer at match point while both agendas stay in HQ", () => {
  const ready = prepare();
  const { bank, before, input } = ready;
  let state = ready.state;
  const actions: string[] = [];
  let passes = 0;
  for (let n = 0; n < 16 && !state.corp.scoreArea.length; n++) {
    if (state.activeSide === "runner") {
      expect(++passes).toBe(1);
      expect(state.corp.credits).toBe(5);
      expect(state.corp.hq).toHaveLength(5);
      state = nativeStep(
        state,
        getLegalActions(state, "runner").find((a) => a.type === "end_turn")!,
      );
    } else {
      const offer = next(state, input);
      state = offer.after;
      actions.push(offer.a.type);
      if (offer.a.type === "mandatory_draw") expect(state.corp.credits).toBe(3);
      if (offer.a.type === "install_card")
        expect(offer.a.payload?.serverId).toBe("new_remote");
      if (
        offer.a.type === "rez_card" ||
        offer.a.type === "activated_card_ability"
      )
        expect(offer.a.source).toBe(bank.instanceId);
    }
  }
  expect(passes).toBe(1);
  expect(actions).toEqual([
    "end_turn",
    "mandatory_draw",
    "install_card",
    "rez_card",
    "activated_card_ability",
    "resolve_choice",
    "advance_card",
    "score_agenda",
  ]);
  expect(state.corp.credits).toBe(2);
  expect(state.corp.scoreArea).toHaveLength(1);
  expect(state.cardInstances[bank.instanceId]!.advancementCounters).toBe(0);
  expect(validateGameState(state).ok).toBe(true);
  expect(
    replayEvents(before, state.eventLog.slice(before.eventLog.length)),
  ).toMatchObject({ ok: true, actualFinalStateHash: hashState(state) });
});
it("replans without exposing an agenda if the Runner trashes the prepared asset", () => {
  const ready = prepare();
  const { bank, before, input } = ready;
  let state = next(ready.state, input).after;
  for (const type of [
    "start_run",
    "continue_run",
    "decline_rez",
    "access_card",
    "trash_accessed_card",
    "end_turn",
  ]) {
    const legal = getLegalActions(
      state,
      type === "decline_rez" ? "corp" : "runner",
    );

    const a = legal.find(
      (a) =>
        a.type === type &&
        (type !== "start_run" || a.payload?.serverId === "r1"),
    );
    expect(a).toBeDefined();
    state = nativeStep(state, a!);
  }
  expect(state.corp.archives).toContain(bank.instanceId);
  expect(state.runner.credits).toBe(before.runner.credits - 1);
  for (let n = 0; n < 6 && state.activeSide === "corp"; n++) {
    const step = next(state, input);
    expect(step.a.source).not.toBe(bank.instanceId);
    if (step.a.type === "install_card")
      expect([406, 418]).not.toContain(
        state.cardInstances[step.a.source!]!.definitionId,
      );
    state = step.after;
  }
  expect(state.corp.scoreArea).toHaveLength(0);
  expect(
    replayEvents(before, state.eventLog.slice(before.eventLog.length)),
  ).toMatchObject({ ok: true, actualFinalStateHash: hashState(state) });
});
it.each([
  ["cash", 4, 3],
  ["clicks", 7, 2],
  ["exact", 5, 3],
] as const)(
  "reserves the deposits, lease and last advance (%s)",
  (mode, credits, clicks) => {
    const { state, input } = start((s) => {
      s.corp.credits = credits;
      s.corp.clicks = clicks;
    });
    const bank = input.playerView.own.gripOrHq.find(
      (c) => c.definitionId === 559,
    )!;
    expect(
      input.legalActions.some(
        (a) => a.type === "install_card" && a.source === bank.instanceId,
      ),
    ).toBe(true);
    expect(input.legalActions.some((a) => a.type === "gain_credit")).toBe(true);
    const step = next(state, input);
    expect(step.a.source === bank.instanceId).toBe(mode === "exact");
  },
);

it("uses the surviving empty bank instead of spending the next turn on single credits", () => {
  const { state: before, input } = start();
  const id = input.playerView.own.gripOrHq.find(
    (c) => c.definitionId === 559,
  )!.instanceId;
  let state = before;
  // The original three actions, followed by a Runner who leaves the asset alone.
  for (const type of [
    "gain_credit",
    "gain_credit",
    "install_card",
    "end_turn",
    "end_turn",
    "mandatory_draw",
  ]) {
    const action = getLegalActions(state, state.activeSide).find(
      (a) => a.type === type && (type !== "install_card" || a.source === id),
    )!;
    state = nativeStep(state, action);
  }
  expect(state.corp.credits).toBe(7);
  for (let n = 1; n <= 2; n++) {
    const step = next(state, input, score);
    expect([step.a.type, step.a.source]).toEqual(["advance_card", id]);
    state = step.after;
    expect(state.cardInstances[id]!.advancementCounters).toBe(n);
  }
  expect(
    replayEvents(before, state.eventLog.slice(before.eventLog.length)),
  ).toMatchObject({ ok: true, actualFinalStateHash: hashState(state) });
});
it("does not apply the reviewed risk allowance to a private copy", () => {
  const { state, input } = start();
  const copy = buildAiDecisionInput(state, "corp", {
    difficulty: input.difficulty,
    ownDeckSnapshot: {
      ...input.ownDeckSnapshot!,
      sourceDeckId: "private-copy",
    },
  });
  const bank = copy.playerView.own.gripOrHq.find(
    (c) => c.definitionId === 559,
  )!;
  expect(
    copy.legalActions.some(
      (a) => a.type === "install_card" && a.source === bank.instanceId,
    ),
  ).toBe(true);
  const choice = chooseAiAction(copy);
  expect(
    expectCurrentPlanBinding(copy, choice, {
      root: "corp.economy",
      executor: "corp.economy",
    }).action.type,
  ).toBe("gain_credit");
});

it("requires a real HQ consumer before requesting an agenda projection", () => {
  const { state, input } = start((s) => {
    for (const id of s.corp.hq.filter((id) =>
      [406, 418].includes(s.cardInstances[id]!.definitionId),
    )) {
      const other = s.corp.rd.find(
        (i) => s.cardInstances[i]!.definitionId === 73,
      )!;
      s.corp.hq[s.corp.hq.indexOf(id)] = other;
      s.corp.rd[s.corp.rd.indexOf(other)] = id;
      s.cardInstances[id]!.zone = { side: "corp", zone: "rd" };
      s.cardInstances[other]!.zone = { side: "corp", zone: "hq" };
    }
  });
  const bank = input.playerView.own.gripOrHq.find(
    (c) => c.definitionId === 559,
  )!;
  const install = input.legalActions.find(
    (a) => a.type === "install_card" && a.source === bank.instanceId,
  )!;
  expect(install).toBeDefined();
  expect(install.payload?.corpActionRiskProjectionJson).toBeUndefined();
  const choice = chooseAiAction(input);
  const a = input.legalActions.find((a) => a.actionId === choice.actionId)!;
  expect(
    choice.decisionDebug?.planFirstDecision?.selectedPlan?.moduleId,
  ).not.toBe(score);
  expect(
    validateGameState(nativeStep(state, a, choice.selectedChoices)).ok,
  ).toBe(true);
});
