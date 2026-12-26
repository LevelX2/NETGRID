import assert from "node:assert/strict";
import { test } from "node:test";
import {
  voicemail,
  enter,
  proceed,
  choose,
} from "../../tests/chrysalid-matrix/voicemail/fixture";
import {
  simulateAiGame,
  maestroPlanCompetition,
  type CorpStrategyBatch,
} from "../../packages/ai/src/simulation";
import {
  developmentStart,
  iceOpening,
} from "../../packages/ai/src/simulation/corp-competition.test-support";
import { applyAction } from "../../packages/engine/src/index";
import { putCorpRootInRemote } from "../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import {
  rezFixture,
  definitionId,
} from "../../tests/maintenance-window/basic-native-batch/fixture";
import {
  apply,
  assertReplay,
  offered,
  fortFixture,
} from "../../tests/maintenance-window/fort-strength-relay/fixture";
import {
  appliedCosts,
  recordCommand,
  decisionControl,
  compareDecisionControls,
} from "./corp-decision-control.mts";

function sample(mode: "reference" | "maestro", details: boolean) {
  const commands: ReturnType<typeof recordCommand>[] = [];
  const batches: CorpStrategyBatch[] = [];
  const game = simulateAiGame({
    ...(mode === "reference"
      ? { ...developmentStart(), maxActions: 24 }
      : iceOpening(1, "two_incomes")),
    ...(mode === "maestro" ? { corpOrderTrial: maestroPlanCompetition } : {}),
    ...(details ? { corpDecisionDetails: true } : {}),
    corpStrategyCapture: (b) => batches.push(b),
    diagnosticAppliedActionCapture: (d) => commands.push(recordCommand(d)),
  });
  assert(game.replayOk && !game.errors.length && batches.length === 1);
  assert.equal(commands.length, game.actions);
  return decisionControl(batches[0]!, commands);
}

test("reference control binds costs and the following command as well as plan, executor, route and step", () => {
  const base = sample("reference", false),
    detailed = sample("reference", true);
  compareDecisionControls(base, detailed);
  const window = detailed.windows.find(
    (w) => w.resolution.kind === "plan" && w.next,
  );
  assert(window && window.executor && window.resolution.kind === "plan");
  for (const change of [
    { executor: "other" },
    { resolution: { ...window.resolution, routeKey: "wrong" } },
    { resolution: { ...window.resolution, stepId: "wrong" } },
    { resolution: { ...window.resolution, planId: "wrong" } },
    { executed: { ...window.executed, version: -1 } },
    { executed: { ...window.executed, selection: "wrong" } },
    { executed: { ...window.executed, site: "wrong" } },
    {
      executed: {
        ...window.executed,
        cost: {
          ...window.executed.cost,
          journal: { ...window.executed.cost.journal, credits: 99 },
        },
      },
    },
    { next: null },
  ]) {
    const changed = structuredClone(detailed);
    Object.assign(
      changed.windows.find((w) => w.index === window.index)!,
      change,
    );
    assert.throws(
      () => compareDecisionControls(base, changed),
      /binding_drift/,
    );
  }
  const different = structuredClone(detailed);
  different.steps[0] = "different";
  assert.throws(
    () => compareDecisionControls(base, different),
    /command_drift:0/,
  );
});

test("Maestro control binds actual ICE and plan continuations", () => {
  const base = sample("maestro", false),
    detailed = sample("maestro", true);
  compareDecisionControls(base, detailed);
  assert.equal(detailed.iceDestinations?.[0]?.execution, "confirmed");
  assert(detailed.planExecutions?.length);
  for (const key of ["iceDestinations", "planExecutions"] as const) {
    const changed = structuredClone(detailed);
    Object.assign(changed, { [key]: [] });
    assert.throws(
      () => compareDecisionControls(base, changed),
      /continuation_drift/,
    );
  }
});

test("an operation can pay a separate discounted ICE cost in the same command", () => {
  const state = rezFixture("Digiconda", 6);
  const a = offered(
    state,
    "corp",
    (a) => a.type === "play_operation" && a.payload?.variableRezValue === 3,
  );
  const after = apply(state, a);
  const receipt = appliedCosts(state, after, a);
  assert.equal(receipt.journal.credits, 0);
  assert.equal(receipt.rez?.status, "paid");
  assert.equal(receipt.rez.credits, 6);
  assert.equal(receipt.after.credits, 0);
  assert.throws(
    () =>
      appliedCosts(state, after, {
        ...a,
        expiresAtStateVersion: state.stateVersion - 1,
      }),
    /cost_binding/,
  );
  assertReplay(state, after);
});

test("ICE payment belongs to the chosen allocation, even with a price on the opening command", () => {
  const { state } = fortFixture([], definitionId("Millipede"));
  const pool = putCorpRootInRemote(state, 657);
  Object.assign(state.cardInstances[pool]!, {
    faceup: true,
    rezzed: true,
    counters: { bit: 5 },
  });
  const start = apply(
    state,
    offered(
      state,
      "runner",
      (a) => a.type === "start_run" && a.payload?.serverId === "hq",
    ),
  );
  const rez = offered(start, "corp", (a) => a.type === "rez_ice");
  const wait = apply(start, rez);
  const quote = appliedCosts(start, wait, rez);
  assert.equal(quote.rez?.status, "pending");
  assert.equal(quote.rez.quote, quote.offered.credits);
  assert.deepEqual(quote.before, quote.after);
  assert.equal(wait.cardInstances[pool]!.counters?.bit, 5);
  const choice = offered(wait, "corp", (a) => a.type === "resolve_choice");
  const result = applyAction(wait, {
    matchId: wait.matchId,
    side: "corp",
    actionId: choice.actionId,
    clientKnownStateVersion: wait.stateVersion,
    selectedChoices: {
      choiceId: wait.pendingChoice!.choiceId,
      selectedOptionIds: [`ice_rez_credit:${pool}`],
      selectedOptionAmounts: [2],
    },
  });
  if (!result.ok) throw Error(result.error.message);
  const receipt = appliedCosts(wait, result.state, choice);
  assert.equal(receipt.rez?.status, "paid");
  assert.equal(receipt.rez.origin, rez.actionId);
  assert.equal(receipt.rez.credits, quote.rez.quote);
  assert.equal(receipt.rez.hosted, 2);
  assert.equal(
    receipt.rez.regular,
    receipt.before.credits - receipt.after.credits,
  );
  assert.equal(result.state.cardInstances[pool]!.counters?.bit, 3);
  assertReplay(state, result.state);
});

test("a paid jack-out binds the extra price only at resolution", () => {
  const { s, ice } = voicemail();
  const encounter = enter(s, ice);
  encounter.run!.jackOutAdditionalCostForRun = 2;
  const wait = choose(proceed(encounter), "pay");
  const a = offered(wait, "runner", (a) => a.type === "resolve_choice");
  const after = choose(wait, "jack_out");
  const receipt = appliedCosts(wait, after, a);
  assert.equal(receipt.offered.credits, 0);
  assert.equal(receipt.journal.credits, 2);
  assert.equal(receipt.before.credits - receipt.after.credits, 2);
  assertReplay(encounter, after);
});
