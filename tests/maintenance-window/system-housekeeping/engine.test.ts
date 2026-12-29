import { expect, it } from "vitest";
import {
  applyAction,
  buildMatchPlayerOffer,
  getLegalActions,
  getPlayerView,
  hashState,
} from "../../../packages/engine/src/index";
import { cardSpec } from "../../../packages/cards/src/specs/maintenance-window/mw_c32_system-housekeeping.card-spec";
import { moveCorpCardToHq } from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import { exactHq } from "../repair-reactive-group/ai-fixture";
import {
  apply,
  assertReplay,
  choose,
  fixture,
  offer,
  operation,
  trimRd,
} from "./fixture";

it("offers actor-private draw and ICE-location presentation without revealing unrezzed ICE in events", () => {
  const f = fixture();
  f.state.cardInstances[f.ice]!.faceup = false;
  f.state.cardInstances[f.ice]!.rezzed = false;
  const before = structuredClone(f.state);
  const iceIndex = before.corp.servers.find(s => s.id === "hq")!.ice.indexOf(f.ice);
  const runner = getPlayerView(before, "runner");
  expect(runner.servers.find(s => s.id === "hq")!.ice[iceIndex]!.known).toBe(false);
  const view = buildMatchPlayerOffer(getPlayerView(before, "corp"));
  const actions = view.legalActions.filter(a => a.source === f.source);
  const draw = actions.find(a => a.payload?.virusHandMode === "draw_bottom")!;
  const purge = actions.find(a => a.payload?.targetCardId === f.ice)!;
  expect(draw.payload?.virusHandPresentationDrawCount).toBe(2);
  expect(purge.payload).toMatchObject({
    virusHandPresentationDrawCount: 1,
    virusHandPresentationTargetServerId: "hq",
    virusHandPresentationTargetCardDefinitionId: 658,
    virusHandPresentationTargetIcePosition: iceIndex + 1,
  });
  const state = apply(before, operation(before, f.source, "purge_location", f.ice));
  const publicEvents = JSON.stringify(getPlayerView(state, "runner").publicEvents.slice(before.eventLog.length));
  expect(publicEvents).not.toContain("virusHandPresentation");
  expect(publicEvents).not.toContain(purge.payload!.virusHandPresentationTargetCardTitle);
  expect(getPlayerView(state, "runner").servers.find(s => s.id === "hq")!.ice[iceIndex]!.known).toBe(false);
  assertReplay(before, state);
});

it.each(["corp", "ice", "server", "empty"] as const)(
  "purges only the chosen %s location, replaces the operation, and bypasses action-forfeit preservation",
  (kind) => {
    const f = fixture();
    f.state.cardInstances[f.ice]!.counters = { pattel: 7, virus: 4, power: 3 };
    f.state.cardInstances[f.ice]!.maintenance = true;
    f.state.poxCountersByServer = { hq: 9, rd: 2 };
    f.state.serverAgendaCostCountersByServer = { hq: 3 };
    f.state.purgeableRunnerVirusCounters = {
      corp: { pipe: 8, highlighter: 5, thought: 3 },
      servers: { hq: { socket_hq: 6 }, rd: { socket_rd: 2 } },
      effects: {
        one: { counterType: "scaldan", amount: 5 },
        two: { counterType: "garbage", amount: 4, serverId: "rd" },
      },
    };
    // Explicit fixture placement: the installed protection must not trigger for an operation.
    const cache = Object.values(f.state.cardInstances).find(
      (c) => c.definitionId === 367,
    )!;
    f.state.runner.stack = f.state.runner.stack.filter(
      (id) => id !== cache.instanceId,
    );
    f.state.runner.grip = f.state.runner.grip.filter(
      (id) => id !== cache.instanceId,
    );
    f.state.runner.rig.resources.push(cache.instanceId);
    cache.zone = { side: "runner", zone: "rig" };
    cache.faceup = true;
    cache.rezzed = true;
    const before = structuredClone(f.state);
    const action = operation(
      before,
      f.source,
      "purge_location",
      kind === "server" ? "hq" : kind === "empty" ? "archives" : kind,
    );
    const state = apply(before, action);
    expect(state.corp.clicks).toBe(before.corp.clicks - 1);
    expect(state.corp.credits).toBe(before.corp.credits);
    expect(state.corp.hq.length).toBe(before.corp.hq.length);
    expect(state.corp.hq).toContain(before.corp.rd[0]);
    expect(state.corp.archives).toContain(f.source);
    expect(state.pendingChoice).toBeUndefined();
    expect(state.runner.rig.resources).toContain(cache.instanceId);
    expect(state.cardInstances[f.ice]!.maintenance).toBe(true);
    expect(state.cardInstances[f.ice]!.counters).toEqual(
      kind === "ice" ? { power: 3 } : before.cardInstances[f.ice]!.counters,
    );
    expect(state.poxCountersByServer).toEqual(
      kind === "server" ? { rd: 2 } : before.poxCountersByServer,
    );
    expect(state.serverAgendaCostCountersByServer).toEqual(
      kind === "server" ? {} : { hq: 3 },
    );
    expect(state.purgeableRunnerVirusCounters?.corp).toEqual(
      kind === "corp" ? {} : before.purgeableRunnerVirusCounters!.corp,
    );
    expect(state.purgeableRunnerVirusCounters?.servers?.hq).toEqual(
      kind === "server" ? {} : { socket_hq: 6 },
    );
    expect(state.purgeableRunnerVirusCounters?.effects?.one).toEqual(
      kind === "corp"
        ? undefined
        : before.purgeableRunnerVirusCounters!.effects!.one,
    );
    expect(state.purgeableRunnerVirusCounters?.effects?.two).toEqual(
      before.purgeableRunnerVirusCounters!.effects!.two,
    );
    expect(state.randomCounter).toBe(before.randomCounter);
    if (kind !== "empty")
      expect(
        state.eventLog.at(-1)?.publicPayload.counterMutations,
      ).toBeDefined();
    assertReplay(before, state);
  },
);

it("keeps an unrezzed purge target's identity private while publishing only its counter position", () => {
  const f = fixture();
  f.state.cardInstances[f.ice]!.rezzed = false;
  f.state.cardInstances[f.ice]!.faceup = false;
  f.state.cardInstances[f.ice]!.counters = { pattel: 6 };
  const before = structuredClone(f.state);
  const state = apply(
    before,
    operation(before, f.source, "purge_location", f.ice),
  );
  const events = JSON.stringify(
    getPlayerView(state, "runner").publicEvents.slice(before.eventLog.length),
  );
  expect(events).not.toContain(f.ice);
  expect(events).not.toContain("Argus");
  const iceIndex = before.corp.servers
    .find((s) => s.id === "hq")!
    .ice.indexOf(f.ice);
  const visibleTarget = getPlayerView(state, "runner").servers.find(
    (s) => s.id === "hq",
  )!.ice[iceIndex]!;
  expect(visibleTarget.definitionId).toBeUndefined();
  assertReplay(before, state);
});

it("updates Pattel strength and Pox installation prices from the actual cleared location, keeping the other location intact", () => {
  const f = fixture();
  f.state.cardInstances[f.ice]!.counters = { pattel: 3 };
  f.state.cardInstances[f.ice]!.rezzed = true;
  f.state.poxCountersByServer = { hq: 4 };
  const installTarget = Object.values(f.state.cardInstances).find(
    (c) => c.definitionId === 658 && c.instanceId !== f.ice,
  )!.instanceId;
  exactHq(f.state, [...new Set([...f.state.corp.hq, installTarget])]);
  const cost = (state: typeof f.state) =>
    offer(
      state,
      "corp",
      (a) =>
        a.type === "install_card" &&
        a.source === installTarget &&
        a.payload?.serverId === "hq",
    ).costs[0]!.credits!;
  const strength = (state: typeof f.state) =>
    getPlayerView(state, "corp")
      .servers.find((s) => s.id === "hq")!
      .ice.find((c) => c.instanceId === f.ice)!.strength!;
  const before = structuredClone(f.state);
  const originalStrength = strength(before),
    originalCost = cost(before);
  const iceCleared = apply(
    before,
    operation(before, f.source, "purge_location", "ice"),
  );
  expect(strength(iceCleared)).toBe(originalStrength + 3);
  expect(cost(iceCleared)).toBe(originalCost);
  assertReplay(before, iceCleared);
  const fortCleared = apply(
    before,
    operation(before, f.source, "purge_location", "hq"),
  );
  expect(strength(fortCleared)).toBe(originalStrength);
  expect(cost(fortCleared)).toBe(originalCost - 2); // Pox: one credit per two counters.
  assertReplay(before, fortCleared);
});

it.each(["held", "drawn", "agenda"] as const)(
  "draws first, then bottoms exactly one %s HQ card privately without shuffling",
  (pick) => {
    const f = fixture();
    const agenda = moveCorpCardToHq(f.state, 6);
    const held = moveCorpCardToHq(f.state, 91);
    exactHq(f.state, [f.source, agenda, held]);
    const before = structuredClone(f.state),
      rd = before.corp.rd.slice();
    let state = apply(before, operation(before, f.source));
    expect(state.pendingChoice?.minSelections).toBe(1);
    expect(state.pendingChoice?.maxSelections).toBe(1);
    expect(state.corp.hq).toEqual([agenda, held, ...rd.slice(0, 2)]);
    expect(state.pendingChoice?.options.map((o) => o.value)).toEqual(
      state.corp.hq,
    );
    expect(state.pendingChoice?.options.some((o) => o.value === f.source)).toBe(
      false,
    );
    const restoredChoice = getPlayerView(
      structuredClone(state),
      "corp",
    ).pendingChoice!;
    const originalChoice = getPlayerView(state, "corp").pendingChoice!;
    const choiceContract = (choice: typeof originalChoice) => ({
      ...choice,
      options: choice.options.map(({ label: _label, ...option }) => option),
    });
    expect(choiceContract(restoredChoice)).toEqual(
      choiceContract(originalChoice),
    );
    expect(getPlayerView(state, "runner").pendingChoice).toBeUndefined();
    const visibleChoice = buildMatchPlayerOffer(getPlayerView(state, "corp")).pendingChoice!;
    expect(visibleChoice.options.map((option) => option.card?.instanceId)).toEqual(state.corp.hq);
    expect(visibleChoice.options.every((option) => option.card?.known)).toBe(true);
    for (const option of visibleChoice.options) {
      expect(option.card?.definitionId).toBe(state.cardInstances[option.card!.instanceId]!.definitionId);
    }
    const target = pick === "held" ? held : pick === "agenda" ? agenda : rd[1]!;
    const choiceState = state;
    state = choose(state, target);
    expect(state.corp.rd).toEqual([...rd.slice(2), target]);
    expect(state.corp.hq.length).toBe(before.corp.hq.length);
    expect(state.cardInstances[target]!.faceup).toBe(false);
    expect(state.corp.credits).toBe(before.corp.credits);
    expect(state.corp.clicks).toBe(before.corp.clicks - 1);
    expect(state.randomCounter).toBe(before.randomCounter);
    expect(state.randomDrawRecords).toEqual(before.randomDrawRecords);
    expect(hashState(state)).toBe(hashState(choose(choiceState, target)));
    const publicEvents = JSON.stringify(
      getPlayerView(state, "runner").publicEvents.slice(before.eventLog.length),
    );
    for (const id of [agenda, held, ...rd.slice(0, 2)])
      expect(publicEvents).not.toContain(id);
    expect(state.corpHandArchiveSequence).toBeUndefined();
    assertReplay(before, state);
  },
);

it("diagnoses a mismatched private HQ option instead of projecting the wrong identity", () => {
  const f = fixture();
  const state = apply(f.state, operation(f.state, f.source));
  state.pendingChoice!.options[0]!.metadata!.targetDefinitionId = 684;
  expect(() => getPlayerView(state, "corp")).toThrow("CORP_HQ_BOTTOM_CHOICE_VIEW_BINDING_INVALID");
  expect(getPlayerView(state, "runner").pendingChoice).toBeUndefined();
});

it.each([0, 1, 2, 3])(
  "obeys normal deckout while drawing 2 from %s R&D cards",
  (count) => {
    const f = fixture();
    trimRd(f.state, count);
    const before = structuredClone(f.state);
    let state = apply(before, operation(before, f.source));
    expect(state.winner).toBe(count < 2 ? "runner" : null);
    if (count >= 2) state = choose(state, state.pendingChoice!.options[0]!.id);
    else expect(state.pendingChoice).toBeUndefined();
    expect(state.corpHandArchiveSequence).toBeUndefined();
    assertReplay(before, state);
  },
);

it("uses the normal draw replacement before the mandatory whole-HQ bottom choice, and loses on an empty purge draw", () => {
  const f = fixture(true),
    before = structuredClone(f.state);
  let state = apply(before, operation(before, f.source));
  expect(state.pendingChoice?.source).toContain(
    "strategic_planning_group_draw",
  );
  state = choose(state, state.pendingChoice!.options[0]!.id);
  expect(state.pendingChoice?.source).toContain(
    "corp_hand_archive.draw_bottom:",
  );
  state = choose(state, state.pendingChoice!.options[0]!.id);
  expect(state.pendingCorpDraw).toBeUndefined();
  assertReplay(before, state);
  const empty = fixture();
  trimRd(empty.state, 0);
  const emptyBefore = structuredClone(empty.state);
  const lost = apply(
    emptyBefore,
    operation(emptyBefore, empty.source, "purge_location", "corp"),
  );
  expect(lost.winner).toBe("runner");
  assertReplay(emptyBefore, lost);
});

it("binds exclusive modes, ordinary costs and current private choices; invalid/stale/wrong-side requests do not mutate", () => {
  const f = fixture();
  expect(cardSpec.identity.cardDefinitionId).toBe(684);
  expect(cardSpec.printings[0]!.rarity).toBe("common");
  const actions = getLegalActions(f.state, "corp").filter(
    (a) => a.source === f.source,
  );
  expect(
    actions.every((a) => a.costs[0]?.clicks === 1 && (a.costs[0]?.credits ?? 0) === 0),
  ).toBe(true);
  expect(
    actions.filter((a) => a.payload?.virusHandMode === "draw_bottom"),
  ).toHaveLength(1);
  expect(
    actions.find((a) => a.payload?.virusHandMode === "draw_bottom")?.payload
      ?.virusLocationKind,
  ).toBeUndefined();
  const broke = structuredClone(f.state);
  broke.corp.credits = 0;
  expect(getLegalActions(broke, "corp").some((a) => a.source === f.source)).toBe(true);
  broke.corp.clicks = 0;
  expect(getLegalActions(broke, "corp").some((a) => a.source === f.source)).toBe(false);
  const state = apply(f.state, operation(f.state, f.source));
  const a = offer(state, "corp", (x) => x.type === "resolve_choice");
  const hash = hashState(state);
  for (const selectedOptionIds of [
    [],
    [f.source],
    ["foreign"],
    state.pendingChoice!.options.slice(0, 2).map((o) => o.id),
  ]) {
    const result = applyAction(state, {
      matchId: state.matchId,
      side: "corp",
      actionId: a.actionId,
      clientKnownStateVersion: state.stateVersion,
      selectedChoices: {
        choiceId: state.pendingChoice!.choiceId,
        selectedOptionIds,
      },
    });
    expect(result.ok).toBe(false);
    expect(hashState(state)).toBe(hash);
    if (!result.ok)
      expect(JSON.stringify(result.error)).not.toContain(f.source);
  }
  for (const side of ["corp", "runner"] as const) {
    const result = applyAction(state, {
      matchId: state.matchId,
      side,
      actionId: a.actionId,
      clientKnownStateVersion: state.stateVersion - (side === "corp" ? 1 : 0),
    });
    expect(result.ok).toBe(false);
    expect(hashState(state)).toBe(hash);
  }
});
