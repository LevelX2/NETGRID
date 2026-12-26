import { expect, it } from "vitest";
import {
  projectEngineEventToServerRecord,
  projectReplayEventsForPerspective,
} from "../../apps/server/src/event-projection";
import {
  getPlayerView,
  hashState,
  replayEvents,
  validateGameState,
} from "../../packages/engine/src/index";
import type { GameState, Side } from "../../packages/shared/src/index";
import {
  hiddenTwin,
  playerOutput,
} from "../../packages/engine/src/test-fixtures/hidden-information-twin";
import { schlaghundHit } from "../../packages/engine/src/test-fixtures/schlaghund-damage";
import {
  firstDamageRewardFixture,
  setGripCount,
  startDamageEncounter,
  sufferEncounterDamage,
} from "../../packages/engine/src/test-fixtures/first-damage-reward-fixture";
import { paidStressTestFixture } from "../../packages/engine/src/test-fixtures/paid-stress-test";
import {
  apply,
  applyChoice,
  installRunnerResourceForTest,
  installRunnerHardwareForTest,
  putCorpCardOnTopOfRd,
} from "../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import { nativeInput } from "../maintenance-window/final-support/fixture";

function sideOutput(state: GameState, side: Side) {
  const events = state.eventLog.map((event) =>
    projectEngineEventToServerRecord(state.matchId, event, false, 0),
  );
  return {
    ...playerOutput(state, side),
    replay: projectReplayEventsForPerspective(events, side),
    ai: nativeInput(state, side),
  };
}

function corpOutput(state: GameState) {
  return sideOutput(state, "corp");
}

it("keeps the physical ICE copy out of replacement and prevention receipts", () => {
  const { state } = firstDamageRewardFixture(1);
  setGripCount(state, 1);
  const initial = startDamageEncounter(state, 469);
  initial.reinforcedWindowHold = { runner: true };
  const ice = initial.run!.encounteredIceId!;
  const spare = Object.values(initial.cardInstances).find(
    (c) => c.definitionId === 469 && c.instanceId !== ice,
  )!;
  const twin = hiddenTwin(initial, ice, spare.instanceId);
  const output = (position: GameState) => sideOutput(position, "runner");
  expect(output(twin)).toEqual(output(initial));
  const hit = sufferEncounterDamage(initial);
  const other = sufferEncounterDamage(twin);
  expect(hit.pendingChoice?.source).toBe("v121.replacement.damage");
  expect(hit.imminentEvent!.payload.damageId).not.toEqual(
    other.imminentEvent!.payload.damageId,
  );
  expect(output(other)).toEqual(output(hit));
  const declined = applyChoice(hit, "runner", "pass");
  const alternative = applyChoice(other, "runner", "pass");
  expect(declined.pendingChoice?.source).toBe(
    "v120.event_modification.prevent",
  );
  expect(declined.imminentEvent!.eventId).toBe(hit.imminentEvent!.eventId);
  expect(hit.eventLog.at(-1)?.publicPayload.originalEventId).toBe(
    hit.imminentEvent!.eventId,
  );
  expect(declined.eventLog.at(-1)?.publicPayload.imminentEventId).toBe(
    hit.imminentEvent!.eventId,
  );
  expect(output(alternative)).toEqual(output(declined));
  const end = applyChoice(declined, "runner", "pass");
  const otherEnd = applyChoice(alternative, "runner", "pass");
  expect(end.winner).toBe("corp");
  expect(output(otherEnd)).toEqual(output(end));
  for (const [start, final] of [
    [initial, end],
    [twin, otherEnd],
  ] as const) {
    expect(validateGameState(final).errors).toEqual([]);
    const replay = replayEvents(
      start,
      final.eventLog.slice(start.eventLog.length),
    );
    expect(replay.ok).toBe(true);
    expect(replay.actualFinalStateHash).toBe(hashState(final));
  }
});

function gripTwins(initial: GameState, definition: number) {
  const { grip, stack } = initial.runner;
  const card = [...grip, ...stack].find(
    (id) => initial.cardInstances[id]!.definitionId === definition,
  )!;
  const inGrip = grip.includes(card);
  const twin = hiddenTwin(initial, card, (inGrip ? stack : grip)[0]!);
  const [without, withCard] = inGrip
    ? ([twin, initial] as const)
    : ([initial, twin] as const);
  expect(corpOutput(withCard)).toEqual(corpOutput(without));
  return { without, withCard };
}

it.each([
  [290, 3],
  [170, 11],
] as const)(
  "holds the same replacement and prevention responses with or without grip card %i",
  (definition, grip) => {
    const { initial } = schlaghundHit({
      grip,
      replacement: false,
      extraRunnerCards: [definition],
    });
    initial.reinforcedWindowHold = { runner: true };
    const { without, withCard } = gripTwins(initial, definition);
    function open(state: GameState, count: number) {
      const next = apply(
        state,
        "corp",
        (a) => a.payload?.v1921AssetAbility === "schlaghund_tag_damage",
      );
      expect(next.pendingChoice?.source).toBe("v121.replacement.damage");
      expect(getPlayerView(next, "runner").pendingChoice!.options).toHaveLength(
        count,
      );
      expect(validateGameState(next).errors).toEqual([]);
      return next;
    }
    const empty = open(without, 1);
    const choice = open(withCard, 2);
    expect(corpOutput(empty)).toEqual(corpOutput(choice));
    const declined = applyChoice(choice, "runner", "pass");
    const passed = applyChoice(empty, "runner", "pass");
    expect(passed.pendingChoice?.source).toBe(
      "v120.event_modification.prevent",
    );
    expect(corpOutput(passed)).toEqual(corpOutput(declined));
    for (const [start, waiting] of [
      [without, passed],
      [withCard, declined],
    ] as const) {
      const end = applyChoice(waiting, "runner", "pass");
      expect(end.executionStack).toBeUndefined();
      expect(end.winner).toBe(grip === 3 ? "corp" : null);
      expect(validateGameState(end).errors).toEqual([]);
      const replay = replayEvents(
        start,
        end.eventLog.slice(start.eventLog.length),
      );
      expect(replay.ok).toBe(true);
      expect(replay.actualFinalStateHash).toBe(hashState(end));
    }
  },
);

it.each([2, 3])(
  "only adds the protected replacement pass for lethal net damage with %i cards before play",
  (grip) => {
    const { initial, event } = paidStressTestFixture(1, false);
    setGripCount(initial, grip);
    initial.reinforcedWindowHold = { runner: true };
    const pending = apply(
      initial,
      "runner",
      (a) => a.type === "play_event" && a.source === event,
    );
    expect(pending.runner.grip).toHaveLength(grip - 1);
    const lethal = grip === 2;
    expect(pending.pendingChoice?.source).toBe(
      lethal ? "v121.replacement.damage" : "v120.event_modification.prevent",
    );
    const prevent = lethal ? applyChoice(pending, "runner", "pass") : pending;
    expect(prevent.pendingChoice?.source).toBe(
      "v120.event_modification.prevent",
    );
    const after = applyChoice(prevent, "runner", "pass");
    const end = lethal ? after : applyChoice(after, "runner", "decline");
    expect(end.runner.credits).toBe(lethal ? 0 : 5);
    expect(end.winner).toBe(lethal ? "corp" : null);
    expect(end.executionStack).toBeUndefined();
    expect(validateGameState(end).errors).toEqual([]);
    const replay = replayEvents(
      initial,
      end.eventLog.slice(initial.eventLog.length),
    );
    expect(replay.ok).toBe(true);
    expect(replay.actualFinalStateHash).toBe(hashState(end));
  },
);

it("keeps an extra replacement in the grip private during a Schlaghund hit", () => {
  const { initial, id } = schlaghundHit({ extraRunnerCards: [290] });
  const { without, withCard } = gripTwins(initial, 290);
  function hit(state: GameState) {
    expect(validateGameState(state).errors).toEqual([]);
    const opened = apply(
      state,
      "corp",
      (a) => a.payload?.v1921AssetAbility === "schlaghund_tag_damage",
    );
    expect(opened.executionStack?.[0]?.kind).toBe("trash_damage_source");
    return opened;
  }
  const ordinary = hit(without);
  const extra = hit(withCard);
  expect(getPlayerView(ordinary, "runner").pendingChoice!.options).toHaveLength(
    2,
  );
  expect(getPlayerView(extra, "runner").pendingChoice!.options).toHaveLength(3);
  expect(corpOutput(extra)).toEqual(corpOutput(ordinary));
  function finish(state: GameState, opened: GameState) {
    expect(opened.eventLog.at(-1)!.publicPayload).not.toHaveProperty(
      "replacementCandidateCount",
    );
    const option = getPlayerView(opened, "runner").pendingChoice!.options.find(
      (o) => o.metadata?.optionKind === "flatline_replacement_installed",
    )!;
    const end = applyChoice(opened, "runner", option.id);
    expect(end.executionStack).toBeUndefined();
    expect(validateGameState(end).errors).toEqual([]);
    const replay = replayEvents(
      state,
      end.eventLog.slice(state.eventLog.length),
    );
    expect(replay.ok).toBe(true);
    expect(replay.actualFinalStateHash).toBe(hashState(end));
    // Using the installed program makes the whole grip public in the heap.
    expect(end.corp.archives.filter((c) => c === id)).toHaveLength(1);
    expect(end.runner.grip).toHaveLength(0);
    return end.eventLog.at(-1)?.publicPayload.replacementOutcome;
  }
  expect(finish(withCard, extra)).toBe("replaced");
  expect(finish(without, ordinary)).toBe("replaced");
});

function hiddenResources(initial: GameState) {
  const hidden = installRunnerResourceForTest(initial, 190);
  Object.assign(initial.cardInstances[hidden]!, {
    faceup: false,
    rezzed: false,
  });
  const alternative = [...initial.runner.stack, ...initial.runner.grip].find(
    (id) => initial.cardInstances[id]!.definitionId === 198,
  )!;
  // Keep the other hidden card out of discards and draws for the entire probe.
  const deckSlot = initial.runner.stack.at(-1)!;
  const bolt =
    alternative === deckSlot
      ? initial
      : hiddenTwin(initial, alternative, deckSlot);
  const family = hiddenTwin(bolt, hidden, alternative);
  expect(corpOutput(family)).toEqual(corpOutput(bolt));
  return { bolt, family };
}

it.each([333, 339])(
  "does not count the hidden damage prevention behind public hardware %i",
  (hardware) => {
    const { initial } = schlaghundHit({
      grip: 10,
      replacement: false,
      fridge: hardware === 333,
      extraRunnerCards: hardware === 333 ? [190, 198] : [190, 198, 339],
    });
    if (hardware === 339) installRunnerHardwareForTest(initial, 339);
    const { bolt, family } = hiddenResources(initial);
    function hit(state: GameState) {
      const opened = apply(
        state,
        "corp",
        (a) => a.payload?.v1921AssetAbility === "schlaghund_tag_damage",
      );
      expect(validateGameState(opened).errors).toEqual([]);
      return opened;
    }
    const ordinary = hit(family);
    const extra = hit(bolt);
    expect(extra.eventModificationWindow!.candidates.length).toBe(
      ordinary.eventModificationWindow!.candidates.length + 1,
    );
    expect(extra.pendingChoice?.side).toBe("runner");
    expect(extra.eventLog.at(-1)?.publicPayload).not.toHaveProperty(
      "candidateCount",
    );
    if (hardware === 333) {
      expect(ordinary.pendingChoice?.side).toBe("runner");
      expect(corpOutput(extra)).toEqual(corpOutput(ordinary));
    } else {
      // Bolt-Hole 118 precedes the Corp bypass decision at priority 119.
      // Compare the Corp's own offers only once it has the right to act.
      expect(ordinary.pendingChoice?.side).toBe("corp");
      expect(ordinary.eventLog.at(-1)?.publicPayload.candidateCount).toBe(1);
      const held = structuredClone(family);
      held.reinforcedWindowHold = { corp: true };
      expect(sideOutput(hit(held), "runner")).toEqual(
        sideOutput(ordinary, "runner"),
      );
      const passed = applyChoice(extra, "runner", "pass");
      expect(getPlayerView(passed, "corp").pendingChoice!.options).toEqual(
        getPlayerView(ordinary, "corp").pendingChoice!.options,
      );
    }

    function protectedHit(state: GameState) {
      const start = structuredClone(state);
      start.reinforcedWindowHold = { runner: true };
      const opened = hit(start);
      const early = applyChoice(opened, "runner", "pass");
      expect(early.pendingChoice?.side).toBe("runner");
      const late = applyChoice(early, "runner", "pass");
      expect(
        late.eventLog.at(-1)?.publicPayload.damagePreventionSourceDefinitionIds,
      ).toBe("");
      expect(late.pendingChoice?.side).toBe(
        hardware === 339 ? "corp" : "runner",
      );
      const end =
        hardware === 339
          ? applyChoice(late, "corp", "damage_prevention_bypass_pay_0")
          : applyChoice(late, "runner", "pass");
      if (hardware === 333) expect(end.winner).toBe("corp");
      else expect(end.runner.grip).toEqual(start.runner.grip);
      expect(end.pendingChoice).toBeUndefined();
      expect(end.executionStack).toBeUndefined();
      expect(validateGameState(end).errors).toEqual([]);
      const replay = replayEvents(
        start,
        end.eventLog.slice(start.eventLog.length),
      );
      expect(replay.ok).toBe(true);
      expect(replay.actualFinalStateHash).toBe(hashState(end));
      return [opened, early, late, end].map(corpOutput);
    }
    expect(protectedHit(family)).toEqual(protectedHit(bolt));
  },
);

it("keeps a concealed post-meat reaction private through both passes and trash", () => {
  const { initial, id } = schlaghundHit({
    grip: 10,
    replacement: false,
    response: true,
    extraRunnerCards: [198],
  });
  const concealed = initial.runner.rig.resources.find(
    (card) => initial.cardInstances[card]!.definitionId === 199,
  )!;
  const alternate = [...initial.runner.stack, ...initial.runner.grip].find(
    (card) => initial.cardInstances[card]!.definitionId === 198,
  )!;
  const withCard = initial.runner.stack.includes(alternate)
    ? initial
    : hiddenTwin(initial, alternate, initial.runner.stack.at(-1)!);
  const without = hiddenTwin(withCard, concealed, alternate);
  function open(start: GameState) {
    return apply(
      start,
      "corp",
      (a) => a.payload?.v1921AssetAbility === "schlaghund_tag_damage",
    );
  }
  expect(open(without).pendingChoice).toBeUndefined();
  expect(open(withCard).pendingChoice?.source).toContain(
    "hidden_resource.post_meat_damage",
  );
  function finish(start: GameState, canRespond: boolean) {
    start.reinforcedWindowHold = { runner: true };
    const hit = open(start);
    const prevention = applyChoice(hit, "runner", "pass");
    const response = applyChoice(prevention, "runner", "pass");
    expect(response.pendingChoice?.source).toContain(
      "hidden_resource.post_meat_damage",
    );
    expect(response.corp.archives).not.toContain(id);
    const options = getPlayerView(response, "runner").pendingChoice!.options;
    expect(options).toHaveLength(canRespond ? 2 : 1);
    expect(validateGameState(response).errors).toEqual([]);
    if (canRespond) {
      const use = response.pendingChoice!.options.find((o) => o.id !== "pass")!;
      const shown = applyChoice(response, "runner", use.id);
      expect(shown.corp.hq).toHaveLength(start.corp.hq.length - 2);
      expect(shown.corp.archives).toContain(id);
      expect(shown.eventLog.at(-1)!.publicPayload.sourceDefinitionId).toBe(199);
    }
    const end = applyChoice(response, "runner", "pass");
    expect(end.corp.archives.filter((card) => card === id)).toHaveLength(1);
    expect(end.pendingChoice).toBeUndefined();
    expect(end.executionStack).toBeUndefined();
    expect(end.corp.hq).toEqual(start.corp.hq);
    expect(validateGameState(end).errors).toEqual([]);
    const replay = replayEvents(
      start,
      end.eventLog.slice(start.eventLog.length),
    );
    expect(replay.ok).toBe(true);
    expect(replay.actualFinalStateHash).toBe(hashState(end));
    return [start, hit, prevention, response, end].map(corpOutput);
  }
  expect(finish(without, false)).toEqual(finish(withCard, true));
});

it("does not hold a post-meat response on flatline despite a concealed resource", () => {
  const { initial } = schlaghundHit({
    grip: 3,
    replacement: false,
    response: true,
  });
  initial.reinforcedWindowHold = { runner: true };
  const hit = apply(
    initial,
    "corp",
    (a) => a.payload?.v1921AssetAbility === "schlaghund_tag_damage",
  );
  const prevent = applyChoice(hit, "runner", "pass");
  const end = applyChoice(prevent, "runner", "pass");
  expect(end.winner).toBe("corp");
  expect(end.pendingChoice).toBeUndefined();
  expect(end.executionStack).toBeUndefined();
});

it("keeps an extra tag avoidance private after resuming TRAP", () => {
  const { state } = firstDamageRewardFixture(1, {
    tagAnswers: true,
    hiddenResources: true,
  });
  installRunnerResourceForTest(state, 373);
  putCorpCardOnTopOfRd(state, 557);
  const { bolt, family } = hiddenResources(state);
  function trigger(initial: GameState, held = false) {
    const run = apply(
      initial,
      "runner",
      (a) => a.type === "start_run" && a.payload?.serverId === "rd",
    );
    const payment = apply(run, "runner", (a) => a.type === "access_card");
    const paid = applyChoice(payment, "corp", "pay");
    if (held) paid.reinforcedWindowHold = { runner: true };
    const tags = applyChoice(paid, "runner", "decline");
    expect(tags.imminentEvent?.eventType).toBe("add_tag");
    expect(validateGameState(tags).errors).toEqual([]);
    return tags;
  }
  const ordinary = trigger(bolt);
  const extra = trigger(family);
  expect(extra.eventModificationWindow!.candidates.length).toBe(
    ordinary.eventModificationWindow!.candidates.length + 1,
  );
  expect(corpOutput(extra)).toEqual(corpOutput(ordinary));
  function passTwice(initial: GameState) {
    const tags = trigger(initial, true);
    const next = applyChoice(tags, "runner", "pass");
    expect(next.runner.tags).toBe(0);
    expect(next.pendingChoice?.side).toBe("runner");
    const end = applyChoice(next, "runner", "pass");
    expect(end.runner.tags).toBe(1);
    expect(end.pendingChoice).toBeUndefined();
    expect(validateGameState(end).errors).toEqual([]);
    const replay = replayEvents(tags, end.eventLog.slice(tags.eventLog.length));
    expect(replay.ok).toBe(true);
    expect(replay.actualFinalStateHash).toBe(hashState(end));
    return [tags, next, end].map(corpOutput);
  }
  expect(passTwice(bolt)).toEqual(passTwice(family));
});
