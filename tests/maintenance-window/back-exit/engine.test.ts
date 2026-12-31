import { expect, it } from "vitest";
import { hiddenTwin, playerOutput } from "../../../packages/engine/src/test-fixtures/hidden-information-twin";
import {
  applyAction,
  getPlayerView,
  getLegalActions,
  hashState,
} from "../../../packages/engine/src/index";
import {
  fixture,
  run,
  finishRun,
  chooseCards,
  apply,
  offer,
  assertReplay,
} from "./fixture";
import {
  scoreCorpAgendaForTest,
  moveRunnerCardToGrip,
  putCorpRootInRemote,
} from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import { uninstallCorpInstalledCardToHq } from "../../../packages/engine/src/game/state/zone-mutation";

it.each(["target_left", "credit_spent", "source_overloaded"] as const)(
  "revalidates the complete bound route without partial payment: %s",
  (change) => {
    const f = fixture(),
      state = run(f);
    if (change === "target_left")
      uninstallCorpInstalledCardToHq(state, f.target);
    if (change === "credit_spent") state.corp.credits = 0;
    if (change === "source_overloaded")
      state.cardInstances[f.sources[0]!]!.maintenance = true;
    const before = hashState(state);
    const action = offer(state, "corp", (a) => a.type === "resolve_choice");
    const result = applyAction(state, {
      matchId: state.matchId,
      side: "corp",
      actionId: action.actionId,
      clientKnownStateVersion: state.stateVersion,
      selectedChoices: {
        choiceId: state.pendingChoice!.choiceId,
        selectedOptionIds: [f.target],
      },
    });
    expect(result.ok).toBe(false);
    expect(hashState(state)).toBe(before);
  },
);
it("leaves a rescued agenda exposed to an ordinary later HQ access", () => {
  const f = fixture();
  let state = finishRun(chooseCards(run(f), [f.target]));
  // Isolate the ordinary HQ access pool before the second replay fragment.
  for (const id of state.corp.hq.filter((id) => id !== f.target)) {
    state.corp.rd.push(id);
    state.cardInstances[id]!.zone = { side: "corp", zone: "rd" };
  }
  state.corp.hq = [f.target];
  const before = structuredClone(state);
  state = apply(
    state,
    offer(
      state,
      "runner",
      (a) => a.type === "start_run" && a.payload?.serverId === "hq",
    ),
  );
  expect(state.pendingChoice).toBeUndefined();
  state = apply(
    state,
    offer(state, "runner", (a) => a.type === "access_card"),
  );
  state = apply(
    state,
    offer(state, "runner", (a) => a.type === "steal_agenda"),
  );
  expect(state.runner.scoreArea).toContain(f.target);
  assertReplay(before, state);
});

it.each([
  [599, false],
  [674, false],
  [674, true],
] as const)(
  "returns a local %s (rezzed %s), pays once, loses advancement and preserves the breach",
  (definition, rezzed) => {
    const f = fixture(definition, rezzed);
    const before = structuredClone(f.state);
    let s = run(f);
    expect(s.run?.successful).toBe(true);
    expect(s.run?.breach).toBeUndefined();
    expect(s.pendingChoice?.source).toBe("successful_run.corp_root_to_hq");
    expect(s.pendingChoice?.options.map((o) => o.value)).toEqual([f.target]);
    expect(getPlayerView(s, "runner").pendingChoice).toBeUndefined();
    const ownChoice = getPlayerView(s, "corp").pendingChoice!;
    expect(ownChoice.options[0]?.card?.definitionId).toBe(definition);
    s = chooseCards(s, [f.target]);
    expect(s.corp.hq).toContain(f.target);
    expect(s.corp.credits).toBe(before.corp.credits - 1);
    expect(s.cardInstances[f.sources[0]!]!.maintenance).toBe(true);
    if (definition === 599)
      expect(before.cardInstances[f.target]!.advancementCounters).toBe(2);
    expect(s.cardInstances[f.target]!.advancementCounters).toBe(0);
    expect(s.cardInstances[f.target]!.zone.zone).toBe("hq");
    expect(s.run?.successful).toBe(true);
    expect(s.run?.breach).toBeDefined();
    expect(s.corp.servers.find((x) => x.id === f.serverId)?.root).toEqual(
      f.sources,
    );
    expect(
      getLegalActions(s, "runner").some((a) => a.type === "access_card"),
    ).toBe(true);
    const event = getPlayerView(s, "runner").publicEvents.at(-1)!;
    expect(JSON.stringify(event)).not.toContain(f.target);
    if (!rezzed)
      expect(
        event.publicPayload.corpRootToHqTargetDefinitionId,
      ).toBeUndefined();
    else
      expect(event.publicPayload.corpRootToHqTargetDefinitionId).toBe(
        definition,
      );
    s = apply(
      s,
      offer(s, "runner", (a) => a.type === "access_card"),
    );
    expect(
      getLegalActions(s, "runner").some(
        (a) => a.type === "trash_accessed_card",
      ),
    ).toBe(true);
    assertReplay(before, s);
  },
);
it("binds the offer to its fort without distinguishing hidden Back Exit targets", () => {
  const f = fixture(674, false, 2);
  const other = [...f.state.corp.hq, ...f.state.corp.rd].find(
    id => f.state.cardInstances[id]!.definitionId === 675,
  )!;
  const twin = { ...f, target: other, state: hiddenTwin(f.state, f.target, other) };
  function sequence(input: typeof f) {
    const first = run(input);
    const second = chooseCards(first, []);
    const done = chooseCards(second, [input.target]);
    assertReplay(input.state, done);
    for (const state of [first, second]) {
      for (const side of ["corp", "runner"] as const) {
        expect(getPlayerView(state, side).publicEvents.at(-1)!.publicPayload).toMatchObject({
          corpRootToHqOpenedDefinitionId: 700, corpRootToHqOpenedServerId: input.serverId,
        });
      }
    }
    return [input.state, first, second, done].map(state => playerOutput(state, "runner"));
  }
  expect(sequence(twin)).toEqual(sequence(f));
});

it("declines for free; independent copies recheck targets instead of sharing a limit", () => {
  const f = fixture(599, false, 2),
    before = structuredClone(f.state);
  let s = run(f);
  const first = s.pendingChoice!.sourceCardInstanceId!;
  s = chooseCards(s, []);
  expect(s.pendingChoice?.sourceCardInstanceId).not.toBe(first);
  expect(s.corp.credits).toBe(before.corp.credits);
  expect(s.cardInstances[first]!.maintenance).toBeUndefined();
  s = chooseCards(s, [f.target]);
  expect(s.corp.credits).toBe(before.corp.credits - 1);
  expect(s.pendingChoice).toBeUndefined();
  expect(s.run?.breach).toBeDefined();
  assertReplay(before, s);
});
it.each([
  "no_credit",
  "overloaded",
  "derezzed",
  "wrong_fort",
  "no_target",
] as const)(
  "does not offer or partially pay an unavailable route: %s",
  (condition) => {
    const f = fixture();
    const source = f.state.cardInstances[f.sources[0]!]!;
    if (condition === "no_credit") f.state.corp.credits = 0;
    if (condition === "overloaded") source.maintenance = true;
    if (condition === "derezzed") {
      source.rezzed = false;
      source.faceup = false;
    }
    if (condition === "wrong_fort") {
      const old = f.state.corp.servers.find((s) => s.id === f.serverId)!;
      old.root = old.root.filter((id) => id !== f.sources[0]);
      f.state.corp.servers.find((s) => s.id === "hq")!.root.push(f.sources[0]!);
      source.zone = { side: "corp", zone: "serverRoot", serverId: "hq" };
    }
    if (condition === "no_target") {
      const old = f.state.corp.servers.find((s) => s.id === f.serverId)!;
      old.root = old.root.filter((id) => id !== f.target);
      f.state.corp.hq.push(f.target);
      f.state.cardInstances[f.target]!.zone = { side: "corp", zone: "hq" };
      f.state.cardInstances[f.target]!.counters = {};
    }
    const before = structuredClone(f.state),
      s = run(f);
    expect(s.pendingChoice).toBeUndefined();
    expect(s.corp.credits).toBe(before.corp.credits);
    expect(s.cardInstances[f.sources[0]!]!.maintenance).toBe(
      source.maintenance,
    );
    assertReplay(before, s);
  },
);
it("rejects foreign, source and stale selections atomically", () => {
  const f = fixture(),
    s = run(f),
    before = hashState(s);
  const a = offer(s, "corp", (a) => a.type === "resolve_choice");
  for (const selected of [
    [f.sources[0]!],
    [s.corp.hq[0]!],
    [f.target, f.target],
  ]) {
    const result = applyAction(s, {
      matchId: s.matchId,
      side: "corp",
      actionId: a.actionId,
      clientKnownStateVersion: s.stateVersion,
      selectedChoices: {
        choiceId: s.pendingChoice!.choiceId,
        selectedOptionIds: selected,
      },
    });
    expect(result.ok).toBe(false);
    expect(hashState(s)).toBe(before);
  }
  const completed = chooseCards(s, [f.target]);
  const stale = applyAction(completed, {
    matchId: s.matchId,
    side: "corp",
    actionId: a.actionId,
    clientKnownStateVersion: s.stateVersion,
    selectedChoices: {
      choiceId: s.pendingChoice!.choiceId,
      selectedOptionIds: [f.target],
    },
  });
  expect(stale.ok).toBe(false);
});

it("keeps overload through run/turn end and derez/rez; maintenance alone removes it without rezzing", () => {
  const f = fixture(),
    before = structuredClone(f.state);
  let s = chooseCards(run(f), [f.target]);
  const source = f.sources[0]!;
  expect(getLegalActions(s, "corp").some((a) => a.type === "repair_card")).toBe(
    false,
  );
  s = finishRun(s);
  expect(s.cardInstances[source]!.maintenance).toBe(true);
  expect(getLegalActions(s, "corp").some((a) => a.type === "repair_card")).toBe(
    false,
  );
  while (s.runner.clicks > 0)
    s = apply(
      s,
      offer(s, "runner", (a) => a.type === "gain_credit"),
    );
  s = apply(
    s,
    offer(s, "runner", (a) => a.type === "end_turn"),
  );
  s = apply(
    s,
    offer(s, "corp", (a) => a.type === "mandatory_draw"),
  );
  expect(s.cardInstances[source]!.maintenance).toBe(true);
  assertReplay(before, s);

  // Controlled derez boundary; both native rez and native maintenance must preserve their distinct roles.
  s.cardInstances[source]!.rezzed = false;
  s.cardInstances[source]!.faceup = false;
  const derezzed = structuredClone(s);
  const rezzed = apply(
    s,
    offer(s, "corp", (a) => a.type === "rez_card" && a.source === source),
  );
  expect(rezzed.cardInstances[source]!.maintenance).toBe(true);
  assertReplay(derezzed, rezzed);
  s.corp.credits = 1;
  expect(
    getLegalActions(s, "corp").some(
      (a) => a.type === "repair_card" && a.source === source,
    ),
  ).toBe(false);
  s.corp.credits = 2;
  const repairBefore = structuredClone(s);
  const clicks = s.corp.clicks;
  s = apply(
    s,
    offer(s, "corp", (a) => a.type === "repair_card" && a.source === source),
  );
  expect(s.cardInstances[source]!.maintenance).toBeUndefined();
  expect(s.cardInstances[source]!.rezzed).toBe(false);
  expect(s.corp.credits).toBe(0);
  expect(s.corp.clicks).toBe(clicks - 1);
  assertReplay(repairBefore, s);
  const leaving = structuredClone(derezzed);
  uninstallCorpInstalledCardToHq(leaving, source);
  expect(leaving.cardInstances[source]!.maintenance).toBeUndefined();
});
it("pays before overload income and resumes the same breach after a credit replacement", () => {
  const f = fixture();
  scoreCorpAgendaForTest(f.state, 638);
  const firm = putCorpRootInRemote(f.state, 541);
  f.state.cardInstances[firm]!.rezzed = true;
  f.state.cardInstances[firm]!.faceup = true;
  f.state.corp.credits = 0;
  expect(run(f).pendingChoice).toBeUndefined(); // Future reward cannot fund the price.
  f.state.corp.credits = 1;
  const before = structuredClone(f.state);
  let s = chooseCards(run(f), [f.target]);
  expect(s.corp.credits).toBe(0);
  expect(s.pendingChoice?.source).toContain("investment_firm.credit_gain:");
  expect(s.corp.hq.filter((id) => id === f.target)).toHaveLength(1);
  s = chooseCards(s, ["redirect_0"]);
  expect(s.corp.credits).toBe(2);
  expect(s.cardInstances[f.sources[0]!]!.maintenance).toBe(true);
  expect(
    s.run?.breach?.queue.some((entry) => entry.cardInstanceId === f.target),
  ).toBe(false);
  expect(s.activeSide).toBe("runner");
  s = finishRun(s);
  expect(s.corp.credits).toBe(2);
  assertReplay(before, s);
});
it("does not leave a second copy's choice after the only target is returned", () => {
  const f = fixture(599, false, 2),
    before = structuredClone(f.state);
  const opened = run(f),
    first = opened.pendingChoice!.sourceCardInstanceId!;
  const s = chooseCards(opened, [f.target]);
  expect(s.pendingChoice).toBeUndefined();
  expect(s.cardInstances[first]!.maintenance).toBe(true);
  expect(
    s.cardInstances[f.sources.find((id) => id !== first)!]!.maintenance,
  ).toBeUndefined();
  expect(s.run?.breach?.queue).toHaveLength(2);
  assertReplay(before, s);
});

it("keeps the actual root rescue quote separate from its private unknown and numbered offers", () => {
  const f = fixture(675, false);
  const state = run(f);
  state.purgeableRunnerVirusCounters = { corp: { crumble: 4, garbage: 4 } };
  const action = offer(state, "corp", (a) => a.type === "resolve_choice");
  expect(action.corpRootToHqQuote).toMatchObject({
    complete: true,
    visibility: "corp_private",
    context: "resolve",
    actionId: action.actionId,
    targetServerId: f.serverId,
    targets: [
      {
        cardInstanceId: f.target,
        definitionId: 675,
        removal: { complete: true, alternativeTrash: false },
      },
    ],
  });
  const a = state.runner.grip[0]!,
    b = state.runner.stack.find(
      (id) =>
        state.cardInstances[id]!.definitionId !==
        state.cardInstances[a]!.definitionId,
    )!;
  const twin = hiddenTwin(state, a, b);
  expect(
    offer(twin, "corp", (a) => a.type === "resolve_choice").corpRootToHqQuote,
  ).toEqual(action.corpRootToHqQuote);
  expect(playerOutput(twin, "corp")).toEqual(playerOutput(state, "corp"));
  // Controlled concealed installed opposing source: only visibility can be
  // relied on. The actual choice stays legal but the quote is incomplete.
  const conceal = fixture(675, false, 1, [203]);
  const resource = moveRunnerCardToGrip(conceal.state, 203);
  conceal.state = apply(
    conceal.state,
    offer(
      conceal.state,
      "runner",
      (a) => a.type === "install_card" && a.source === resource,
    ),
  );
  conceal.state.cardInstances[resource]!.faceup = false;
  const unknown = run(conceal);
  const incomplete = offer(unknown, "corp", (a) => a.type === "resolve_choice");
  expect(incomplete.corpRootToHqQuote).toMatchObject({
    complete: false,
    reason: "unproven_runner_visibility",
  });
  expect(incomplete.corpRootToHqQuote).not.toHaveProperty("targets");
  expect(
    playerOutput(unknown, "corp").offer.legalActions.some(
      (a) => a.type === "resolve_choice",
    ),
  ).toBe(true);
  const unresolved = run(fixture(674, false));
  const pending = offer(unresolved, "corp", (a) => a.type === "resolve_choice");
  expect(pending.corpRootToHqQuote).toMatchObject({
    complete: true,
    targets: [
      { removal: { complete: false, reason: "unresolved_access_effects" } },
    ],
  });
});
