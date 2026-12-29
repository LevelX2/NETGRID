import { expect, it } from "vitest";
import {
  applyAction,
  getLegalActions,
  getPlayerView,
  hashState,
  traceCorpBaseStrength,
} from "../../../packages/engine/src/index";
import { removeFromAllZones } from "../../../packages/engine/src/game/state/zone-mutation";
import {
  putCorpRootInRemote,
  scoreCorpAgendaForTest,
} from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import {
  main,
  startAgenda,
  startRun,
  startOperation,
  action,
  apply,
  select,
  income,
  finishTraceWithZeroBids,
  replayMatches,
} from "./fixture";

it("pays repeated income, disables it on overload and restores only through affordable normal maintenance", () => {
  const f = main(),
    id = f.sources[0]!,
    initial = structuredClone(f.state);
  let state = apply(f.state, income(f.state, id));
  state = apply(state, income(state, id));
  expect(state.corp.credits).toBe(initial.corp.credits + 4);
  expect(state.corp.clicks).toBe(initial.corp.clicks - 2);
  state = startAgenda({ ...f, state }).state;
  state = select(state, "boost");
  state = finishTraceWithZeroBids(state);
  expect(state.cardInstances[id]!.maintenance).toBe(true);
  expect(() => income(state, id)).toThrow();
  for (const [clicks, credits] of [
    [0, 5],
    [5, 0],
  ]) {
    const poor = structuredClone(state);
    poor.corp.clicks = clicks!;
    poor.corp.credits = credits!;
    expect(
      getLegalActions(poor, "corp").some(
        (a) => a.type === "repair_card" && a.source === id,
      ),
    ).toBe(false);
  }
  const before = state;
  state = apply(
    state,
    action(state, "corp", (a) => a.type === "repair_card" && a.source === id),
  );
  expect(state.corp.credits).toBe(before.corp.credits - 1);
  expect(state.corp.clicks).toBe(before.corp.clicks - 1);
  expect(state.cardInstances[id]!.maintenance).not.toBe(true);
  state = apply(state, income(state, id));
  replayMatches(initial, state);
  const derezzed = structuredClone(before);
  derezzed.cardInstances[id]!.rezzed = false;
  const maintained = apply(
    derezzed,
    action(
      derezzed,
      "corp",
      (a) => a.type === "repair_card" && a.source === id,
    ),
  );
  expect(maintained.cardInstances[id]!.rezzed).toBe(false);
});

it.each(["modern_open", "classic_blind", "classic_blind_corp_ties"] as const)(
  "stacks independently, preserves payment limits, snapshots and replay in %s",
  (profile) => {
    const f = startAgenda(main(2, profile));
    expect(f.state.trace?.traceLimit).toBe(2);
    expect(
      getPlayerView(f.state, "runner").trace?.startBoostQuote,
    ).toBeUndefined();
    const passed = select(select(f.state, "pass"), "pass");
    expect(traceCorpBaseStrength(passed.trace!)).toBe(
      profile === "modern_open" ? 2 : 0,
    );
    expect(passed.cardInstances[f.sources[0]!]!.maintenance).not.toBe(true);
    let state = select(f.state, "boost");
    expect(traceCorpBaseStrength(state.trace!)).toBe(
      profile === "modern_open" ? 5 : 3,
    );
    const snapshot = structuredClone(state);
    expect(hashState(snapshot)).toBe(hashState(state));
    state = select(snapshot, "boost");
    expect(traceCorpBaseStrength(state.trace!)).toBe(
      profile === "modern_open" ? 8 : 6,
    );
    expect(state.trace?.effectiveTraceLimit).toBe(2);
    expect(state.trace?.corpBid).toBeUndefined();
    for (const id of f.sources)
      expect(state.cardInstances[id]!.maintenance).toBe(true);
    expect(state.pendingChoice?.source).toBe(`trace:${state.trace!.traceId}`);
    const completed = finishTraceWithZeroBids(state);
    expect(completed.runner.tags).toBe(f.state.runner.tags + 1);
    expect(completed.trace).toBeUndefined();
    const next = startAgenda({ ...f, state: completed }).state;
    expect(next.trace?.baseStrengthBonus).toBeUndefined();
    expect(next.trace?.status).toBe("corp_bid");
    replayMatches(f.initial, next);
    replayMatches(f.initial, finishTraceWithZeroBids(passed));
  },
);

it("revalidates source, side, choice, state and pre-payment timing; captures no late sources and retains paid strength after source loss", () => {
  const f = main(3);
  f.state.cardInstances[f.sources[1]!]!.rezzed = false;
  f.state.cardInstances[f.sources[2]!]!.maintenance = true;
  const opened = startAgenda(f),
    state = opened.state,
    choice = state.pendingChoice!;
  expect(state.trace?.startBoostSources).toHaveLength(1);
  const a = action(state, "corp", (a) => a.type === "resolve_choice"),
    hash = hashState(state);
  const p = {
    matchId: state.matchId,
    side: "corp" as const,
    actionId: a.actionId,
    clientKnownStateVersion: state.stateVersion,
    selectedChoices: {
      choiceId: choice.choiceId,
      selectedOptionIds: ["boost"],
    },
  };
  for (const change of [
    { side: "runner" as const },
    { clientKnownStateVersion: state.stateVersion - 1 },
    {
      selectedChoices: {
        choiceId: choice.choiceId,
        selectedOptionIds: ["foreign"],
      },
    },
  ]) {
    expect(applyAction(state, { ...p, ...change }).ok).toBe(false);
    expect(hashState(state)).toBe(hash);
  }
  const invalid = structuredClone(state);
  invalid.cardInstances[f.sources[0]!]!.rezzed = false;
  expect(applyAction(invalid, p).ok).toBe(false);
  let paid = select(state, "boost");
  expect(applyAction(paid, p).ok).toBe(false);
  replayMatches(opened.initial, paid);
  // Controlled post-payment source-loss and late-rez premises.
  paid = structuredClone(paid);
  removeFromAllZones(paid, f.sources[0]!);
  paid.corp.archives.push(f.sources[0]!);
  Object.assign(paid.cardInstances[f.sources[0]!]!, {
    zone: { side: "corp", zone: "archives" },
    faceup: true,
    rezzed: false,
  });
  paid.cardInstances[f.sources[1]!]!.rezzed = true;
  expect(traceCorpBaseStrength(paid.trace!)).toBe(5);
  expect(paid.trace?.startBoostSources).toBeUndefined();
  expect(getLegalActions(paid, "corp").some((a) => a.type === "rez_card")).toBe(
    false,
  );
  const completed = finishTraceWithZeroBids(paid);
  expect(completed.runner.tags).toBe(f.state.runner.tags + 1);
  expect(completed.cardInstances[f.sources[1]!]!.maintenance).not.toBe(true);
});

it("boosts native operation and ICE traces, including an already overloaded Argus; Phantom Transmitter retains final failure", () => {
  const op = startOperation(main());
  const boosted = select(op.state, "boost");
  expect(traceCorpBaseStrength(boosted.trace!)).toBe(9);
  replayMatches(op.initial, finishTraceWithZeroBids(boosted));
  for (const argus of [false, true]) {
    const f = startRun(main(), argus, true, true);
    if (argus) expect(f.state.cardInstances[f.ice]!.maintenance).toBe(true);
    let state = select(f.state, "boost");
    expect(state.trace?.status).toBe("start_reaction");
    const option = state.pendingChoice!.options.find((o) => o.id !== "pass")!;
    const credits = [state.corp.credits, state.runner.credits];
    state = select(state, option.id);
    expect(state.trace).toBeUndefined();
    expect(state.runner.tags).toBe(f.initial.runner.tags);
    expect([state.corp.credits, state.runner.credits]).toEqual(credits);
    expect(state.cardInstances[f.sources[0]!]!.maintenance).toBe(true);
    expect(state.eventLog.at(-1)?.publicPayload.traceSuccessful).toBe(false);
    replayMatches(f.initial, state);
  }
});

it("resumes the next captured source after Investment Firm without duplicate cost, income or strength", () => {
  const f = main(2);
  scoreCorpAgendaForTest(f.state, 638);
  const firm = putCorpRootInRemote(f.state, 541);
  Object.assign(f.state.cardInstances[firm]!, { rezzed: true, faceup: true });
  const begun = startAgenda(f);
  let state = select(begun.state, "boost");
  expect(state.pendingChoice?.source).toContain("investment_firm.credit_gain:");
  expect(
    state.pendingMaintenanceEntryCreditRewards?.suspendedChoice?.source,
  ).toContain("trace_start_boost:");
  expect(state.trace?.baseStrengthBonus).toBe(3);
  state = select(state, "redirect_0");
  expect(state.pendingChoice?.stateVersion).toBe(state.stateVersion);
  state = select(state, "boost");
  expect(state.trace?.baseStrengthBonus).toBe(6);
  expect(state.corp.credits).toBe(begun.state.corp.credits + 2);
  replayMatches(begun.initial, finishTraceWithZeroBids(state));
});

it("suspends and resumes the Runner reaction after overload income without exposing a noncurrent choice", () => {
  const f = main();
  scoreCorpAgendaForTest(f.state, 638);
  const firm = putCorpRootInRemote(f.state, 541);
  Object.assign(f.state.cardInstances[firm]!, { rezzed: true, faceup: true });
  const begun = startRun(f, false, true);
  let state = select(begun.state, "boost");
  expect(
    state.pendingMaintenanceEntryCreditRewards?.suspendedChoice?.source,
  ).toContain("trace_start_reaction:");
  expect(
    getPlayerView(state, "runner").trace?.startReactionQuote,
  ).toBeUndefined();
  state = select(state, "redirect_0");
  expect(
    getPlayerView(state, "runner").trace?.startReactionQuote?.stateVersion,
  ).toBe(state.stateVersion);
  state = select(
    state,
    state.pendingChoice!.options.find((o) => o.id !== "pass")!.id,
  );
  expect(state.trace).toBeUndefined();
  expect(state.corp.credits).toBe(begun.state.corp.credits + 2);
  replayMatches(begun.initial, state);
});
