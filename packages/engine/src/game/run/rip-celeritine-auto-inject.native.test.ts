import { expect, it } from "vitest";
import {
  getLegalActions,
  getPlayerView,
  hashState,
  replayEvents,
  validateGameState,
} from "../../index";
import {
  apply,
  applyChoice,
  applyChoices,
} from "../../test-fixtures/mechanic-smoke-fixtures";
import {
  celeritineAutoInject,
  celeritineAutoInjectFixture,
  basicInjectionRun,
  installInjector,
} from "../../../../../tests/cards/celeritine-auto-inject/fixture";
import {
  boostRun,
  celeritineBooster,
} from "../../../../../tests/cards/celeritine-booster/fixture";

type State = ReturnType<typeof celeritineAutoInjectFixture>["state"];
const pass = (state: State) => applyChoice(state, "runner", "end");
const applyPay = (state: State) => applyChoice(state, "runner", "pay");
const receipt = (state: State, side: "runner" | "corp") =>
  getPlayerView(state, side).publicEvents.at(-1)!.publicPayload;

function verify(before: State, after: State) {
  expect(validateGameState(after)).toEqual({ ok: true, errors: [] });
  expect(
    replayEvents(before, after.eventLog.slice(before.eventLog.length))
      .actualFinalStateHash,
  ).toBe(hashState(after));
}

function nextRunnerTurn(state: State) {
  state = apply(state, "runner", (a) => a.type === "end_turn");
  if (state.pendingChoice?.source === "discard_phase")
    state = applyChoices(
      state,
      "runner",
      state.pendingChoice.options
        .slice(0, state.pendingChoice.minSelections)
        .map((o) => o.id),
    );
  state = apply(state, "corp", (a) => a.type === "mandatory_draw");
  state = apply(state, "corp", (a) => a.type === "end_turn");
  if (state.pendingChoice?.source === "discard_phase")
    state = applyChoices(
      state,
      "corp",
      state.pendingChoice.options
        .slice(0, state.pendingChoice.minSelections)
        .map((o) => o.id),
    );
  return state;
}

it("borrows before Net Matrix, repays on an immediate abort, and only the second actual start damages", () => {
  const f = celeritineAutoInjectFixture({
    credits: 0,
    tags: 2,
    installedCopies: 1,
  });
  f.state.runnerPermanentMeatDamagePrevention = true;
  const view = getPlayerView(f.state, "runner");
  expect(view.own.runnerRunAdvanceQuote).toMatchObject({
    sourceDefinitionIds: [celeritineAutoInject],
    runNumber: 1,
    advance: 3,
    due: 3,
    meatDamage: 0,
  });
  expect(
    getPlayerView(f.state, "corp").own.runnerRunAdvanceQuote,
  ).toBeUndefined();
  const ordinary = getLegalActions(f.state, "runner").find(
    (a) => a.type === "start_run" && a.payload?.serverId === "rd",
  );
  expect(ordinary?.payload?.scoredRunStartTollForecastUnpayable).toBe(false);
  const first = basicInjectionRun(f.state);
  expect(first.runner.credits).toBe(3);
  expect(first.run?.attackedServerId).toBe("rd");
  expect(first.run?.runnerRunTemporaryCredits).toBeUndefined();
  expect(first.run?.runnerCreditRepaymentsAtRunEnd).toEqual([{
    sourceCardInstanceId: f.injectors[0], sourceDefinitionId: celeritineAutoInject,
    credits: 3, unpreventableMeatDamage: 0,
  }]);
  expect(first.pendingChoice?.options.map((choice) => choice.id)).toEqual([
    "pay",
    "end",
  ]);
  for (const side of ["runner", "corp"] as const)
    expect(receipt(first, side)).toMatchObject({
      runStartAdvanceSourceDefinitionIds: String(celeritineAutoInject),
      runStartAdvanceGrantedCredits: 3,
      runStartAdvanceRunNumber: 1,
      runStartAdvanceMeatDamageAtEnd: 0,
    });
  const ended = pass(first);
  expect(ended.runner.credits).toBe(0);
  expect(ended.runner.grip).toEqual(f.state.runner.grip);
  expect(receipt(ended, "corp")).toMatchObject({
    runCreditRepayment: {
      entries: [{ incident: 0, sourceDefinitionId: celeritineAutoInject, due: 3, paid: 3, meatDamage: null }],
    },
  });
  const second = basicInjectionRun(ended);
  expect(receipt(second, "runner")).toMatchObject({
    runStartAdvanceRunNumber: 2,
    runStartAdvanceMeatDamageAtEnd: 1,
  });
  const twice = pass(second);
  expect(twice.runner.credits).toBe(0);
  expect(twice.runner.grip.length).toBe(ended.runner.grip.length - 1);
  expect(receipt(twice, "corp")).toMatchObject({
    runCreditRepayment: {
      entries: [{ incident: 0, sourceDefinitionId: celeritineAutoInject, due: 3, paid: 3, meatDamage: { amount: 1, cardsTrashed: 1, flatline: false } }],
    },
    damageCannotBePrevented: true,
  });
  verify(f.state, twice);

  const thirdTurn = nextRunnerTurn(twice);
  expect(
    getPlayerView(thirdTurn, "runner").own.runnerRunAdvanceQuote?.runNumber,
  ).toBe(1);
  const fresh = pass(basicInjectionRun(thirdTurn));
  expect(fresh.runner.grip).toEqual(thirdTurn.runner.grip);
  verify(f.state, fresh);
});

it("charges repeat damage after installation midway through the turn, even if the earlier run was unsuccessful", () => {
  const f = celeritineAutoInjectFixture({ credits: 3, tags: 2, gripCopies: 1 });
  const oldRun = pass(basicInjectionRun(f.state));
  expect(oldRun.runner.credits).toBe(3);
  expect(oldRun.runner.grip).toEqual(f.state.runner.grip);
  const installed = installInjector(oldRun, f.injectors[0]!);
  expect(installed.runner.credits).toBe(0);
  expect(
    getPlayerView(installed, "runner").own.runnerRunAdvanceQuote,
  ).toMatchObject({ runNumber: 2, meatDamage: 1 });
  const ended = pass(basicInjectionRun(installed));
  expect(ended.runner.grip.length).toBe(installed.runner.grip.length - 1);
  expect(receipt(ended, "runner")).toMatchObject({
    runCreditRepayment: {
      entries: [{ incident: 0, sourceDefinitionId: celeritineAutoInject, due: 3, paid: 3, meatDamage: { amount: 1, cardsTrashed: 1, flatline: false } }],
    },
  });
  verify(f.state, ended);
});

it("repays both hardware copies and the Booster after an aborted run with two sequential Net Matrix sources", () => {
  const f = celeritineAutoInjectFixture({
    credits: 2,
    tags: 3,
    copies: 2,
    installedCopies: 2,
  });
  const initial = boostRun(f.state, f.boosterId);
  expect(initial.runner.credits).toBe(14);
  expect(
    initial.run?.runnerCreditRepaymentsAtRunEnd?.map((entry) => entry.credits),
  ).toEqual([6, 3, 3]);
  const paid = applyPay(initial);
  expect(paid.runner.credits).toBe(11);
  const ended = pass(paid);
  expect(ended.runner.credits).toBe(0);
  expect(receipt(ended, "corp")).toMatchObject({
    runCreditRepayment: {
      runId: initial.run!.runId, serverId: "rd",
      entries: [
        { incident: 0, sourceDefinitionId: celeritineBooster, due: 6, paid: 6, meatDamage: { amount: 1, cardsTrashed: 1, flatline: false } },
        { incident: 1, sourceDefinitionId: celeritineAutoInject, due: 3, paid: 3, meatDamage: null },
        { incident: 2, sourceDefinitionId: celeritineAutoInject, due: 3, paid: 2, meatDamage: null },
      ],
    },
  });
  const next = pass(basicInjectionRun(ended));
  expect(next.runner.grip.length).toBe(ended.runner.grip.length - 2);
  expect(receipt(next, "runner")).toMatchObject({
    runCreditRepayment: {
      entries: [
        { incident: 0, sourceDefinitionId: celeritineAutoInject, due: 3, paid: 3, meatDamage: { amount: 1, cardsTrashed: 1, flatline: false } },
        { incident: 1, sourceDefinitionId: celeritineAutoInject, due: 3, paid: 3, meatDamage: { amount: 1, cardsTrashed: 1, flatline: false } },
      ],
    },
  });
  verify(f.state, next);
});
