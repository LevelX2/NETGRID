import { applyAction, replayEvents, hashState } from "@netgrid/engine";
import { expect, it } from "vitest";
import { position } from "./fortdruck.test-support";
import { corpVisibleBoardCompanion } from "./corp-visible-board-companion.test-support";
import { buildAiDecisionInput } from "../../runtime/ai-decision-input";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import { expectCurrentPlanBinding } from "../../test-fixtures/current-plan-binding.test-support";
import { resetResidentPlanPortfolioMemory } from "../../plans/resident-plan-portfolio-memory";

import { addInstalledRunnerProgramForTest } from "../../../../engine/src/test-fixtures/index-test-helpers";
import { trimRd } from "../../../../../tests/maintenance-window/shift-planner/fixture";
function markOverloadForSearch(s: import("@netgrid/shared").GameState) {
  const id = s.corp.servers.find((s) => s.id === "r2")!.root[0]!;
  expect(s.cardInstances[id]!.definitionId).toBe(671);
  Object.assign(s.cardInstances[id]!, {
    faceup: true,
    rezzed: true,
    maintenance: true,
  });
}
it.each(["breaker", "last_click", "low_credits"])(
  "withholds the optional four-card search under %s",
  (mode) => {
    const capture = position(56).input;
    resetResidentPlanPortfolioMemory();
    const { input } = corpVisibleBoardCompanion(capture, {
      modify(s) {
        markOverloadForSearch(s);
        if (mode === "breaker")
          addInstalledRunnerProgramForTest(s, 710, "early_breaker");
        if (mode === "last_click") s.corp.clicks = 1;
        if (mode === "low_credits") s.corp.credits = 1;
      },
    });
    const op = input.legalActions.find(
      (a) => a.type === "play_operation" && a.payload?.drawCardsAmount === 4,
    )!;
    expect(op).toBeDefined();
    const choice = chooseAiAction(input);
    expect(choice.actionId).not.toBe(op.actionId);
    expect(
      choice.decisionDebug?.planFirstDecision?.turnPlanning?.heads.some(
        (h) => h.actionId === op.actionId,
      ),
    ).toBe(false);
  },
);

// Keep the target and both legal draws the same. The native operation
// draws two cards here because no installed Corp card is overloaded.
function searchAtFundedRemote(shortRd: boolean) {
  const capture = position(19).input;
  resetResidentPlanPortfolioMemory();
  const { state, input } = corpVisibleBoardCompanion(capture, {
    modify(s) {
      const id = s.corp.rd.find(
        (i) => s.cardInstances[i]!.definitionId === 697,
      )!;
      s.corp.rd = [id, ...s.corp.rd.filter((i) => i !== id)];
      if (shortRd) trimRd(s, 4);
    },
  });
  const first = chooseAiAction(input);
  const { action } = expectCurrentPlanBinding(input, first, {
    root: "corp.hand_and_agenda_management",
    executor: "corp.hand_and_agenda_management",
  });
  const operation = input.legalActions.find(
    (a) => a.type === "play_operation" && a.payload?.drawCardsAmount === 2,
  )!;
  expect(operation).toBeDefined();
  expect(input.legalActions.some((a) => a.type === "draw_card")).toBe(true);
  const result = applyAction(state, {
    matchId: state.matchId,
    side: "corp",
    actionId: action.actionId,
    clientKnownStateVersion: state.stateVersion,
  });
  if (!result.ok) throw Error(result.error.message);
  const after = result.state;
  expect(after.corp.clicks).toBe(1);
  expect(after.corp.credits).toBe(state.corp.credits);
  expect(after.corp.hq).toHaveLength(state.corp.hq.length + 1);
  expect(after.corp.hq).toContain(state.corp.rd[0]);
  return { state, input, action, operation, after };
}

it("keeps three cards in R&D by taking the single draw when only four remain", () => {
  const { state, action, operation, after } = searchAtFundedRemote(true);
  expect(action.type).toBe("draw_card");
  expect(after.corp.rd).toHaveLength(3);
  expect(after.corp.hq).toContain(operation.source);
  expect(
    replayEvents(state, after.eventLog.slice(state.eventLog.length)),
  ).toMatchObject({ ok: true, actualFinalStateHash: hashState(after) });
});

it("uses the last click to install a newly drawn four-advance agenda in the funded remote", () => {
  const { state, input, action, operation, after } = searchAtFundedRemote(false);
  expect(action.actionId).toBe(operation.actionId);
  expect(after.corp.rd).toHaveLength(state.corp.rd.length - 2);
  expect(after.corp.hq).not.toContain(operation.source);
  expect(after.corp.hq).toContain(state.corp.rd[1]);
  const next = buildAiDecisionInput(after, "corp", {
    difficulty: input.difficulty,
    ownDeckSnapshot: input.ownDeckSnapshot!,
  });
  const choice = chooseAiAction(next);
  const route = next.legalActions.find((a) => a.actionId === choice.actionId)!;
  expect([route.type, route.source, route.payload?.serverId]).toEqual([
    "install_card",
    after.corp.hq.find((i) => after.cardInstances[i]!.definitionId === 697),
    "r1",
  ]);
  const installed = applyAction(after, {
    matchId: after.matchId,
    side: "corp",
    actionId: route.actionId,
    clientKnownStateVersion: after.stateVersion,
  });
  if (!installed.ok) throw Error(installed.error.message);
  expect(
    installed.state.corp.servers.find((s) => s.id === "r1")!.root,
  ).toContain(route.source);
  expect(
    replayEvents(state, installed.state.eventLog.slice(state.eventLog.length)),
  ).toMatchObject({
    ok: true,
    actualFinalStateHash: hashState(installed.state),
  });
});
it("does not commit the four-advance agenda after a visible breaker appears", () => {
  const capture = position(19).input;
  resetResidentPlanPortfolioMemory();
  const { input } = corpVisibleBoardCompanion(capture, {
    modify(s) {
      const id = s.corp.rd.find(
        (i) => s.cardInstances[i]!.definitionId === 697,
      )!;
      s.corp.rd = s.corp.rd.filter((i) => i !== id);
      s.corp.hq.push(id);
      s.cardInstances[id]!.zone = { ...s.cardInstances[s.corp.hq[0]!]!.zone };
      s.corp.clicks = 1;
      addInstalledRunnerProgramForTest(s, 158, "visible_breaker");
    },
  });
  const agenda = input.playerView.own.gripOrHq.find(
    (c) => c.definitionId === 697,
  )!;
  const install = input.legalActions.find(
    (a) =>
      a.source === agenda.instanceId &&
      a.type === "install_card" &&
      a.payload?.serverId === "r1",
  );
  expect(install).toBeDefined();
  const choice = chooseAiAction(input);
  expect(choice.actionId).not.toBe(install!.actionId);
  expect(choice.fallbackUsed || choice.timeoutUsed).toBe(false);
});
// Controlled present-rule positions, not historical continuations. The
// order is authored here and never provided to the chooser.
it.each([true, false])(
  "ends the search at observation and replans (agenda drawn: %s)",
  (hit) => {
    const capture = position(56).input;
    resetResidentPlanPortfolioMemory();
    const { state, input } = corpVisibleBoardCompanion(capture, {
      modify(s) {
        markOverloadForSearch(s);
        const wanted = hit ? [702, 705, 624, 695] : [705, 624, 695, 654];
        const top = wanted.map(
          (def) =>
            s.corp.rd.find((id) => s.cardInstances[id]!.definitionId === def)!,
        );
        s.corp.rd = [...top, ...s.corp.rd.filter((id) => !top.includes(id))];
      },
    });
    const first = chooseAiAction(input);
    const { action } = expectCurrentPlanBinding(input, first, {
      root: "corp.hand_and_agenda_management",
    });
    expect(action.payload?.drawCardsAmount).toBe(4);
    const result = applyAction(state, {
      matchId: state.matchId,
      side: "corp",
      actionId: action.actionId,
      clientKnownStateVersion: state.stateVersion,
    });
    if (!result.ok) throw Error(result.error.message);
    const after = result.state;
    expect(after.corp.credits).toBe(state.corp.credits);
    expect(after.corp.clicks).toBe(2);
    expect(after.corp.hq).toHaveLength(8);
    expect(
      after.corp.hq.some((id) => after.cardInstances[id]?.definitionId === 702),
    ).toBe(hit);
    expect(
      replayEvents(state, after.eventLog.slice(state.eventLog.length)),
    ).toMatchObject({ ok: true, actualFinalStateHash: hashState(after) });
    const next = buildAiDecisionInput(after, "corp", {
      difficulty: input.difficulty,
      ownDeckSnapshot: input.ownDeckSnapshot!,
    });
    const choice = chooseAiAction(next);
    const route = next.legalActions.find(
      (a) => a.actionId === choice.actionId,
    )!;
    expect(route.type).toBe("install_card");
    const applied = applyAction(after, {
      matchId: after.matchId,
      side: "corp",
      actionId: route.actionId,
      clientKnownStateVersion: after.stateVersion,
    });
    if (!applied.ok) throw Error(applied.error.message);
    const finalInput = buildAiDecisionInput(applied.state, "corp", {
      difficulty: input.difficulty,
      ownDeckSnapshot: input.ownDeckSnapshot!,
    });
    const last = chooseAiAction(finalInput);
    const lastAction = finalInput.legalActions.find(
      (a) => a.actionId === last.actionId,
    )!;
    expect([
      after.cardInstances[route.source!]!.definitionId,
      route.payload?.serverId,
    ]).toEqual(hit ? [705, "r2"] : [709, "hq"]);
    const done = applyAction(applied.state, {
      matchId: applied.state.matchId,
      side: "corp",
      actionId: lastAction.actionId,
      clientKnownStateVersion: applied.state.stateVersion,
      ...(last.selectedChoices
        ? { selectedChoices: last.selectedChoices }
        : {}),
    });
    if (!done.ok) throw Error(done.error.message);
    expect(
      replayEvents(state, done.state.eventLog.slice(state.eventLog.length)),
    ).toMatchObject({ ok: true, actualFinalStateHash: hashState(done.state) });
    expect(lastAction.type).not.toBe("draw_card");
    expect(route.type).not.toBe("draw_card");
    expect(route.expiresAtStateVersion).toBe(after.stateVersion);
  },
);
