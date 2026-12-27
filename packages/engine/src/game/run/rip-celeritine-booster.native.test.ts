import { expect, it } from "vitest";
import { removeFromAllZones } from "../state/zone-mutation";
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
} from "../../test-fixtures/mechanic-smoke-fixtures";
import {
  boostRun,
  celeritineBooster,
  celeritineBoosterFixture,
} from "../../../../../tests/cards/celeritine-booster/fixture";

type State = ReturnType<typeof celeritineBoosterFixture>["state"];

function verify(initial: State, result: State) {
  expect(validateGameState(result)).toEqual({ ok: true, errors: [] });
  expect(
    replayEvents(initial, result.eventLog.slice(initial.eventLog.length))
      .actualFinalStateHash,
  ).toBe(hashState(result));
}

const receipt = (state: State, side: "runner" | "corp") =>
  getPlayerView(state, side).publicEvents.at(-1)!.publicPayload;

it("puts six normal credits in the bank and collects all six even when immediately aborted", () => {
  const f = celeritineBoosterFixture({ credits: 0, tags: 2 });
  f.state.runnerPermanentMeatDamagePrevention = true;
  const options = getLegalActions(f.state, "runner").filter(
    (a) => a.type === "play_event" && a.source === f.boosterId,
  );
  expect(options.map((a) => a.payload?.serverId)).toEqual(
    expect.arrayContaining(["rd", "hq", "archives"]),
  );
  expect(
    options.every(
      (a) =>
        a.costs.length === 1 &&
        a.costs[0]?.clicks === 1 &&
        (a.costs[0]?.credits ?? 0) === 0,
    ),
  ).toBe(true);

  const run = boostRun(f.state, f.boosterId);
  expect(run.runner.credits).toBe(6);
  expect(run.run?.attackedServerId).toBe("rd");
  expect(run.runner.clicks).toBe(f.state.runner.clicks - 1);
  expect(run.run?.runnerCreditRepaymentsAtRunEnd).toEqual([{
    sourceCardInstanceId: f.boosterId, sourceDefinitionId: celeritineBooster,
    credits: 6, unpreventableMeatDamage: 1,
  }]);
  expect(run.run?.runnerRunTemporaryCredits).toBeUndefined();
  expect(run.pendingChoice?.options.map((entry) => entry.id)).toEqual([
    "pay",
    "end",
  ]);
  const beforeDamage = run.runner.grip.length;
  const ended = applyChoice(run, "runner", "end");
  expect(ended.run).toBeUndefined();
  expect(ended.runner.credits).toBe(0);
  expect(ended.runner.grip.length).toBe(beforeDamage - 1);
  expect(ended.runner.coreDamage).toBe(f.state.runner.coreDamage);
  for (const side of ["runner", "corp"] as const)
    expect(receipt(ended, side)).toMatchObject({
      runCreditRepayment: {
        entries: [{ incident: 0, sourceDefinitionId: celeritineBooster, due: 6, paid: 6, meatDamage: { amount: 1, cardsTrashed: 1, flatline: false } }],
      },
      damageCannotBePrevented: true,
    });
  verify(f.state, ended);
});

it.each([
  { starting: 6, paid: 6, balance: 4, short: 0 },
  { starting: 0, paid: 4, balance: 0, short: 2 },
])(
  "keeps paid run-start tolls spent before charging the full nominal debt ($starting credits at start)",
  ({ starting, paid, balance, short }) => {
    const f = celeritineBoosterFixture({
      credits: starting,
      tags: 2,
      copies: 2,
    });
    const first = boostRun(f.state, f.boosterId);
    const second = applyChoice(first, "runner", "pay");
    expect(second.runner.credits).toBe(starting + 4);
    const ended = applyChoice(second, "runner", "end");
    expect(ended.runner.credits).toBe(balance);
    expect(ended.runner.grip.length).toBe(first.runner.grip.length - 1);
    expect(receipt(ended, "corp")).toMatchObject({
      runCreditRepayment: {
        entries: [{ incident: 0, sourceDefinitionId: celeritineBooster, due: 6, paid, meatDamage: { amount: 1, cardsTrashed: 1, flatline: false } }],
      },
    });
    const [payment] = receipt(ended, "corp").runCreditRepayment!.entries;
    expect(payment!.due - payment!.paid).toBe(short);
    const subsequent = apply(ended, "runner", (a) => a.type === "gain_credit");
    expect(subsequent.runner.credits).toBe(balance + 1);
    verify(f.state, subsequent);
  },
);

it("also settles a genuinely successful Archives run with no card to access", () => {
  const f = celeritineBoosterFixture({ credits: 2, tags: 0, scored: false });
  const ended = boostRun(f.state, f.boosterId, "archives");
  expect(ended.run).toBeUndefined();
  expect(ended.runner.credits).toBe(2);
  expect(ended.runner.grip.length).toBe(f.state.runner.grip.length - 2);
  expect(receipt(ended, "runner")).toMatchObject({
    runCreditRepayment: {
      entries: [{ incident: 0, sourceDefinitionId: celeritineBooster, due: 6, paid: 6, meatDamage: { amount: 1, cardsTrashed: 1, flatline: false } }],
    },
  });
  verify(f.state, ended);
});

it("still collects the six credits before unavoidable damage flatlines an empty grip", () => {
  const f = celeritineBoosterFixture({ credits: 0, tags: 0, scored: false });
  for (const id of f.state.runner.grip.filter((id) => id !== f.boosterId)) {
    removeFromAllZones(f.state, id);
    f.state.runner.heap.unshift(id);
    f.state.cardInstances[id]!.zone = { side: "runner", zone: "heap" };
  }
  const ended = boostRun(f.state, f.boosterId, "archives");
  expect(ended.runner.credits).toBe(0);
  expect(ended.winner).toBe("corp");
  expect(receipt(ended, "corp")).toMatchObject({
    runCreditRepayment: {
      entries: [{ incident: 0, sourceDefinitionId: celeritineBooster, due: 6, paid: 6, meatDamage: { amount: 1, cardsTrashed: 0, flatline: true } }],
    },
    flatline: true,
  });
  verify(f.state, ended);
});
