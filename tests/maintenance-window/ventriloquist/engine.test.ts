import { expect, it } from "vitest";
import { putCorpRootInRemote } from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import {
  getLegalActions,
  getPlayerView,
  applyAction,
  hashState,
} from "../../../packages/engine/src/index";
import {
  fixture,
  encounter,
  beginTrace,
  operationTrace,
  useLink,
  select,
  apply,
  action,
  replayMatches,
  finishTraceWithZeroBids,
} from "./fixture";
it("installs for four and one MU, pumps 2→5→8, breaks only Code Gates and resets encounter strength", () => {
  const f = fixture([1219], 659),
    source = f.installed[1219]![0]!;
  expect(f.before.runner.credits - f.state.runner.credits).toBe(4);
  expect(
    getPlayerView(f.state, "runner").own.rig!.find(
      (c) => c.instanceId === source,
    )?.memoryCost,
  ).toBe(1);
  let s = encounter(f);
  expect(
    getLegalActions(s, "runner").some(
      (a) => a.type === "break_subroutine" && a.source === source,
    ),
  ).toBe(false);
  const before = structuredClone(s);
  for (const strength of [5, 8]) {
    s = apply(
      s,
      action(
        s,
        "runner",
        (a) => a.type === "pump_breaker" && a.source === source,
      ),
    );
    expect(
      getPlayerView(s, "runner").own.rig!.find((c) => c.instanceId === source)
        ?.strength,
    ).toBe(strength);
  }
  s = apply(
    s,
    action(
      s,
      "runner",
      (a) => a.type === "break_subroutine" && a.source === source,
    ),
  );
  expect(before.runner.credits - s.runner.credits).toBe(5);
  s = apply(
    s,
    action(s, "runner", (a) => a.type === "continue_run"),
  );
  expect(
    getPlayerView(s, "runner").own.rig!.find((c) => c.instanceId === source)
      ?.strength,
  ).toBe(2);
  replayMatches(before, s);
  const sentry = fixture(),
    e = encounter(sentry);
  expect(
    getLegalActions(e, "runner").some(
      (a) =>
        a.type === "break_subroutine" &&
        a.source === sentry.installed[1219]![0],
    ),
  ).toBe(false);
});
it.each(["modern_open", "classic_blind", "classic_blind_corp_ties"] as const)(
  "binds two paid +4 contributions before both payments in %s, survives shutdown, snapshot and replay",
  (profile) => {
    const f = fixture([1219, 1219], 461, profile);
    f.state.runner.credits = 0;
    f.state.runner.clicks = 1;
    const before = structuredClone(f.state);
    let s = beginTrace(f);
    expect(s.trace?.status).toBe("start_reaction");
    expect(s.runner.clicks).toBe(0);
    for (const source of f.installed[1219]!) {
      s = useLink(s, source);
      expect(s.cardInstances[source]!.maintenance).toBe(true);
      expect(s.trace?.corpBid).toBeUndefined();
      expect(s.trace?.runnerBid).toBeUndefined();
      expect(s.runner.rig.programs).toContain(source);
    }
    expect(
      s.trace?.startLinkBonuses
        ?.map((c) => ({ source: c.sourceCardInstanceId, amount: c.amount }))
        .sort((a, b) => a.source.localeCompare(b.source)),
    ).toEqual(
      [...f.installed[1219]!]
        .sort((a, b) => a.localeCompare(b))
        .map((source) => ({ source, amount: 4 })),
    );
    expect(s.trace?.status).toBe("corp_bid");
    s = select(JSON.parse(JSON.stringify(s)), "bid_0");
    expect(s.trace?.runnerLink).toBe(8);
    s = finishTraceWithZeroBids(s);
    expect(s.runner.tags).toBe(0);
    expect(s.trace).toBeUndefined();
    replayMatches(before, s);
  },
);
it("works outside a run and adds to a selected base link; high bids and automatic success remain effective", () => {
  for (const crash of [false, true]) {
    const f = fixture(crash ? [1219, 48] : [1219, 362]);
    const opened = operationTrace(f);
    let s = useLink(opened.state, f.installed[1219]![0]!);
    expect(s.run).toBeUndefined();
    s = select(s, "bid_0");
    if (!crash) {
      expect(s.trace?.runnerLink).toBe(4);
      const base = s.pendingChoice!.options.find(
        (o) => o.value === f.installed[362]![0],
      )!;
      s = select(s, base.id);
      expect(s.trace?.runnerLink).toBe(5);
    }
    s = finishTraceWithZeroBids(s);
    expect(s.runner.tags).toBe(crash ? 2 : 0);
    expect(s.activeSide).toBe("corp");
    replayMatches(opened.before, s);
  }
  const f = fixture(),
    opened = operationTrace(f);
  let s = useLink(opened.state, f.installed[1219]![0]!);
  s = select(s, "bid_8");
  s = finishTraceWithZeroBids(s);
  expect(s.runner.tags).toBe(1);
  replayMatches(opened.before, s);
});
it.each(["run", "operation"] as const)(
  "preserves Corp boost or pass before multiple Runner link reactions in a native %s trace",
  (entry) => {
    for (const corpDecision of ["boost", "pass"]) {
      const f = fixture([1219, 1219]);
      const hub = putCorpRootInRemote(f.state, 726);
      Object.assign(f.state.cardInstances[hub]!, {
        rezzed: true,
        faceup: true,
      });
      const opened =
        entry === "operation"
          ? operationTrace(f)
          : { before: structuredClone(f.state), state: beginTrace(f) };
      let s = opened.state;
      expect(s.trace?.status).toBe("corp_start_reaction");
      expect(getPlayerView(s, "corp").trace?.startBoostQuote?.amount).toBe(3);
      expect(
        getPlayerView(s, "runner").trace?.startReactionQuote,
      ).toBeUndefined();
      s = select(s, corpDecision);
      for (const source of f.installed[1219]!) {
        expect(s.trace?.status).toBe("start_reaction");
        expect(s.trace?.startBoostSources).toBeUndefined();
        expect(getPlayerView(s, "corp").trace?.startBoostQuote).toBeUndefined();
        expect(
          getPlayerView(s, "runner").trace?.startReactionQuote?.stateVersion,
        ).toBe(s.stateVersion);
        s = useLink(s, source);
      }
      expect(s.trace?.status).toBe("corp_bid");
      expect(s.trace?.baseStrengthBonus).toBe(
        corpDecision === "boost" ? 3 : undefined,
      );
      expect(
        s.trace?.startLinkBonuses
          ?.map((c) => ({ source: c.sourceCardInstanceId, amount: c.amount }))
          .sort((a, b) => a.source.localeCompare(b.source)),
      ).toEqual(
        [...f.installed[1219]!]
          .sort((a, b) => a.localeCompare(b))
          .map((source) => ({ source, amount: 4 })),
      );
      expect(s.cardInstances[hub]!.maintenance === true).toBe(
        corpDecision === "boost",
      );
      s = select(s, "bid_0");
      expect(s.trace?.runnerLink).toBe(8);
      s = finishTraceWithZeroBids(s);
      expect(s.runner.tags).toBe(0);
      replayMatches(opened.before, s);
    }
  },
);
it("keeps other start reactions, ends paid bonuses with early failure and leaves the source overloaded", () => {
  const f = fixture([1219, 644, 48]),
    before = structuredClone(f.state);
  let s = useLink(beginTrace(f), f.installed[1219]![0]!);
  expect(s.trace?.status).toBe("start_reaction");
  expect(
    s.pendingChoice!.options.some((o) => o.value === f.installed[1219]![0]),
  ).toBe(false);
  s = useLink(s, f.installed[644]![0]!);
  expect(s.trace).toBeUndefined();
  expect(s.runner.tags).toBe(0);
  expect(s.cardInstances[f.installed[1219]![0]!]!.maintenance).toBe(true);
  expect(s.runner.heap).toContain(f.installed[644]![0]);
  replayMatches(before, s);
});
it("revalidates choices atomically and restores the decoder only through normal paid maintenance", () => {
  const f = fixture(),
    opened = beginTrace(f),
    source = f.installed[1219]![0]!;
  const offer = action(opened, "runner", (a) => a.type === "resolve_choice");
  const option = opened.pendingChoice!.options.find((o) => o.value === source)!;
  const hash = hashState(opened);
  for (const delta of [
    { side: "corp" as const },
    { clientKnownStateVersion: opened.stateVersion - 1 },
    {
      selectedChoices: {
        choiceId: opened.pendingChoice!.choiceId,
        selectedOptionIds: ["foreign"],
      },
    },
  ]) {
    expect(
      applyAction(opened, {
        matchId: opened.matchId,
        side: "runner",
        actionId: offer.actionId,
        clientKnownStateVersion: opened.stateVersion,
        selectedChoices: {
          choiceId: opened.pendingChoice!.choiceId,
          selectedOptionIds: [option.id],
        },
        ...delta,
      }).ok,
    ).toBe(false);
    expect(hashState(opened)).toBe(hash);
  }
  let s = finishTraceWithZeroBids(useLink(opened, source));
  expect(
    getLegalActions(s, "runner").some(
      (a) =>
        ["pump_breaker", "break_subroutine", "repair_card"].includes(a.type) &&
        a.source === source,
    ),
  ).toBe(false);
  while (s.run) {
    const options = getLegalActions(s, s.activeSide);
    const next =
      options.find((a) => a.type === "jack_out") ??
      options.find((a) => a.type === "continue_run");
    if (!next) throw Error("missing run exit");
    s = apply(s, next);
  }
  expect(s.cardInstances[source]!.maintenance).toBe(true);
  const cash = s.runner.credits,
    clicks = s.runner.clicks;
  s = apply(
    s,
    action(s, "runner", (a) => a.type === "repair_card" && a.source === source),
  );
  expect(s.runner.credits).toBe(cash - 2);
  expect(s.runner.clicks).toBe(clicks - 1);
  expect(s.cardInstances[source]!.maintenance).toBeUndefined();
  replayMatches(opened, s);
  const next = beginTrace({ ...f, state: s });
  expect(next.trace?.startLinkBonuses).toBeUndefined();
  expect(next.trace?.status).toBe("start_reaction");
});
