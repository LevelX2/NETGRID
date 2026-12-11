import { describe, expect, it } from "vitest";
import { createRuntimeCardsById } from "../../packages/catalog/src/index";
import { engineCardByDefinitionId } from "../../packages/cards/src/engine/index";
import {
  applyAction,
  getLegalActions,
  getPlayerView,
} from "../../packages/engine/src/index";
import {
  SELECTABLE_CARD_SETS,
  matchCardPoolFromSelection,
  matchCardPoolSetIds,
} from "../../packages/shared/src/index";
import { agendaPoints } from "../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import {
  ALL_IDS,
  apply,
  choose,
  encounteredIce,
  installedCorp,
  installedRunner,
  installRunnerProgramForTest,
  moveCorpCardToHq,
  offer,
  replayCheck,
  resolveUnopposedIce,
  scoredAgenda,
} from "./fixture";

describe("imported expansion sets", () => {
  it("selects both canonical addon sets through the normal match pool", () => {
    for (const id of ["chrysalid-matrix", "repeat-intrusion-patterns"])
      expect(SELECTABLE_CARD_SETS.some((set) => set.setId === id)).toBe(true);
    const pool = matchCardPoolFromSelection({
      "originalset-v1": true,
      "chrysalid-matrix": true,
      "repeat-intrusion-patterns": true,
    });
    expect(matchCardPoolSetIds(pool)).toEqual([
      "originalset-v1",
      "chrysalid-matrix",
      "repeat-intrusion-patterns",
    ]);
  });

  it.each(ALL_IDS)(
    "registers card %s as a normal playable CardSpec with German and English rules",
    (id) => {
      const card = createRuntimeCardsById()[id]!;
      expect(card.statuses).toMatchObject({
        playable: true,
        human_playable: true,
        ai_supported: true,
        deck_legal: true,
      });
      expect(card.localizations?.de?.rulesText).toBeTruthy();
      expect(engineCardByDefinitionId(id)?.engine.characteristics.faction).toBe(
        "onr1996_neutral",
      );
    },
  );
});

it("resolves Accounting Firewall's two separate 2-credit gains without ending the run", () => {
  const { state: before } = encounteredIce(1023);
  const after = resolveUnopposedIce(before);
  expect(after.corp.credits).toBe(before.corp.credits + 4);
  expect(after.run).toBeDefined();
  expect(after.runner.credits).toBe(before.runner.credits);
  replayCheck(before, after);
});

it("resolves Electric Tripwire's two separate net-damage subroutines", () => {
  const { state: before } = encounteredIce(1119);
  const after = resolveUnopposedIce(before);
  expect(after.runner.grip).toHaveLength(before.runner.grip.length - 2);
  expect(after.run).toBeDefined();
  replayCheck(before, after);
});

it("resolves Legionnaire's three independent traces and End the run", () => {
  const { state: before } = encounteredIce(1126);
  const after = resolveUnopposedIce(before);
  expect(after.runner.grip).toHaveLength(before.runner.grip.length - 3);
  expect(after.run).toBeUndefined();
  expect(after.trace).toBeUndefined();
  replayCheck(before, after);
});

it("keeps Legionnaire's printed trace limits separate from the bid and permits three failed zero bids", () => {
  const { state: before } = encounteredIce(1126);
  const after = resolveUnopposedIce(before, "zero");
  expect(after.runner.grip).toHaveLength(before.runner.grip.length);
  expect(after.run).toBeUndefined();
  replayCheck(before, after);
});

it("ends the run on Padlock with its native 7-credit rez and strength 6", () => {
  const definition = engineCardByDefinitionId(1133)!;
  expect(definition.engine.characteristics.numeric.rezCost).toBe(7);
  expect(definition.engine.characteristics.strength).toEqual({
    kind: "fixed",
    value: 6,
  });
  const { state: before } = encounteredIce(1133);
  const after = resolveUnopposedIce(before);
  expect(after.run).toBeUndefined();
  replayCheck(before, after);
});

it("trashes a program, deals net damage and ends the run on Pretty Boy", () => {
  const { state: before } = encounteredIce(1139, [226]);
  const programs = before.runner.rig.programs.length;
  const after = resolveUnopposedIce(before);
  expect(after.runner.rig.programs).toHaveLength(programs - 1);
  expect(after.runner.grip).toHaveLength(before.runner.grip.length - 1);
  expect(after.run).toBeUndefined();
  replayCheck(before, after);
});

it("adds Beneficial Merger's bonus only when scored, while retaining printed points 2", () => {
  expect(
    engineCardByDefinitionId(1102)!.engine.characteristics.numeric,
  ).toMatchObject({ advancementRequirement: 5, agendaPoints: 2 });
  const f = scoredAgenda(1102);
  expect(agendaPoints(f.state, "corp")).toBe(
    agendaPoints(f.before, "corp") + 3,
  );
  expect(agendaPoints(f.state, "runner")).toBe(
    agendaPoints(f.before, "runner"),
  );
  replayCheck(f.before, f.state);
});

it.each([0, 1, 2, 3, 4, 5])(
  "offers and resolves Research Technology drawing %s cards",
  (amount) => {
    const f = scoredAgenda(1108);
    expect(f.state.pendingChoice?.options.map((option) => option.id)).toEqual([
      "draw_0",
      "draw_1",
      "draw_2",
      "draw_3",
      "draw_4",
      "draw_5",
    ]);
    const hand = f.state.corp.hq.length;
    const after = choose(f.state, `draw_${amount}`);
    expect(after.corp.hq).toHaveLength(hand + amount);
    expect(after.pendingChoice).toBeUndefined();
    replayCheck(f.before, after);
  },
);

it("pays Short Development Cycle's 2 credits, returns one action and draws one card", () => {
  let state = installedCorp(1164).state;
  moveCorpCardToHq(state, 1153);
  const before = structuredClone(state);
  state = apply(state, offer(state, "corp", "play_operation", 1153));
  expect(state.corp.credits).toBe(before.corp.credits - 2);
  expect(state.corp.clicks).toBe(before.corp.clicks);
  expect(state.corp.hq).toHaveLength(before.corp.hq.length);
  replayCheck(before, state);
});

it("advances Microkernal before and after rez and spends a counter for two cards without an action", () => {
  const f = installedCorp(1164);
  let state = apply(f.state, offer(f.state, "corp", "advance_card", 1164));
  state = apply(state, offer(state, "corp", "rez_card", 1164));
  state = apply(state, offer(state, "corp", "advance_card", 1164));
  const hand = state.corp.hq.length,
    clicks = state.corp.clicks,
    credits = state.corp.credits;
  state = apply(state, offer(state, "corp", "activated_card_ability", 1164));
  expect(state.corp.hq).toHaveLength(hand + 2);
  expect(state.corp.clicks).toBe(clicks);
  expect(state.corp.credits).toBe(credits);
  state = apply(state, offer(state, "corp", "activated_card_ability", 1164));
  expect(state.corp.hq).toHaveLength(hand + 4);
  expect(
    getLegalActions(state, "corp").some(
      (action) =>
        action.type === "activated_card_ability" && action.source === f.source,
    ),
  ).toBe(false);
  replayCheck(f.before, state);
});

it("installs Code-Net Prototype at zero cost and grants one real credit", () => {
  const f = installedRunner(1182);
  expect(f.state.runner.credits).toBe(f.before.runner.credits + 1);
  expect(f.state.runner.rig.programs).toContain(f.source);
  replayCheck(f.before, f.state);
});

it("installs Encryption Algorithm with its printed cost, memory and strength", () => {
  const f = installedRunner(1183);
  expect(f.state.runner.credits).toBe(f.before.runner.credits - 3);
  expect(engineCardByDefinitionId(1183)!.engine.characteristics).toMatchObject({
    numeric: { memoryCost: 1 },
    strength: { kind: "fixed", value: 2 },
  });
  replayCheck(f.before, f.state);
});

it("pays Encryption Algorithm's base-link and link-increase prices in a real classic trace", () => {
  const f = encounteredIce(1126, [1183]);
  const before = f.state;
  const source = before.runner.rig.programs.find(
    (id) => before.cardInstances[id]!.definitionId === 1183,
  )!;
  let state = apply(before, offer(before, "runner", "continue_run"));
  state = choose(state, "bid_3");
  expect(getPlayerView(state, "runner").trace).not.toHaveProperty("corpBid");
  const baseOption = state.pendingChoice?.options.find((option) =>
    JSON.stringify(option).includes(source),
  );
  if (!baseOption)
    throw Error(
      `Missing Encryption Algorithm base link: ${JSON.stringify(state.pendingChoice)}`,
    );
  const credits = state.runner.credits;
  state = choose(state, baseOption.id);
  expect(state.runner.credits).toBe(credits - 1);
  expect(state.trace?.baseLinkValue).toBe(2);
  // Classic link bids consume the selected card's printed modifier: 2 credits for +1 link.
  state = choose(state, "bid_2");
  expect(state.runner.credits).toBe(credits - 3);
  expect(state.runner.grip).toHaveLength(before.runner.grip.length);
  replayCheck(before, state);
});

it("pays Encryption Algorithm with Misdirection's finite non-noisy run credits", () => {
  const f = installedRunner(1188, 636);
  const source = installRunnerProgramForTest(f.state, 1183);
  f.state.runner.credits = 0;
  const before = structuredClone(f.state);
  let state = apply(
    before,
    getLegalActions(before, "runner").find(
      (action) =>
        action.type === "start_run" && action.payload?.serverId === "rd",
    )!,
  );
  expect(state.cardInstances[f.source]!.counters?.bit).toBe(3);
  const breaks = getLegalActions(state, "runner").filter(
    (action) =>
      action.type === "break_subroutine" &&
      action.source === source &&
      action.payload?.subroutineIndex === 0,
  );
  expect(breaks.length).toBeGreaterThan(0);
  state = apply(state, breaks[0]!);
  expect(state.runner.credits).toBe(0);
  expect(state.cardInstances[f.source]!.counters?.bit).toBe(2);
  expect(state.run?.brokenSubroutineIndexes).toContain(0);
  replayCheck(before, state);
});

it("does not offer Misdirection's credits to a noisy breaker's paid ability", () => {
  const f = installedRunner(1188);
  const noisy = installRunnerProgramForTest(f.state, 33);
  f.state.runner.credits = 0;
  const before = structuredClone(f.state);
  const state = apply(
    before,
    getLegalActions(before, "runner").find(
      (action) =>
        action.type === "start_run" && action.payload?.serverId === "rd",
    )!,
  );
  expect(state.cardInstances[f.source]!.counters?.bit).toBe(3);
  expect(
    engineCardByDefinitionId(33)!.engine.characteristics.subtypes,
  ).toContain("noisy");
  expect(
    getLegalActions(state, "runner").some(
      (action) =>
        action.source === noisy &&
        ["pump_breaker", "break_subroutine"].includes(action.type),
    ),
  ).toBe(false);
  replayCheck(before, state);
});

it("loads Misdirection with two credits and adds rather than refills one credit per run", () => {
  const f = installedRunner(1188);
  expect(f.state.cardInstances[f.source]!.counters?.bit).toBe(2);
  let state = apply(
    f.state,
    getLegalActions(f.state, "runner").find(
      (action) =>
        action.type === "start_run" && action.payload?.serverId === "rd",
    )!,
  );
  expect(state.cardInstances[f.source]!.counters?.bit).toBe(3);
  state = resolveUnopposedIce(state);
  const jack = getLegalActions(state, "runner").find(
    (action) => action.type === "jack_out",
  );
  if (!jack)
    throw Error(
      `Missing pre-encounter jack-out: ${JSON.stringify(getLegalActions(state, "runner"))}`,
    );
  state = apply(state, jack);
  state = apply(
    state,
    getLegalActions(state, "runner").find(
      (action) =>
        action.type === "start_run" && action.payload?.serverId === "rd",
    )!,
  );
  expect(state.cardInstances[f.source]!.counters?.bit).toBe(4);
  replayCheck(f.before, state);
});

it("trashes Bio-Status Implants to draw two cards without spending an action", () => {
  expect(
    engineCardByDefinitionId(1215)!.engine.characteristics.subtypes,
  ).toContain("cybernetics");
  const f = installedRunner(1215);
  const before = f.state;
  const action = offer(before, "runner", "activated_card_ability", 1215);
  const after = apply(before, action);
  expect(after.runner.grip).toHaveLength(before.runner.grip.length + 2);
  expect(after.runner.clicks).toBe(before.runner.clicks);
  expect(after.runner.heap).toContain(f.source);
  expect(
    getLegalActions(after, "runner").some(
      (candidate) => candidate.source === f.source,
    ),
  ).toBe(false);
  const rejected = applyAction(after, {
    matchId: after.matchId,
    side: "runner",
    actionId: action.actionId,
    clientKnownStateVersion: before.stateVersion,
  });
  expect(rejected.ok).toBe(false);
  expect(getPlayerView(after, "corp").opponent.handCount).toBe(
    after.runner.grip.length,
  );
  replayCheck(f.before, after);
});

it.each([1182, 226])(
  "uses Code-Net Prototype to prevent program %s from being trashed and returns the source for zero credits",
  (targetDefinitionId) => {
    const f = encounteredIce(1139, [1182, 226]);
    const before = f.state;
    const source = before.runner.rig.programs.find(
      (id) => before.cardInstances[id]!.definitionId === 1182,
    )!;
    const target = before.runner.rig.programs.find(
      (id) => before.cardInstances[id]!.definitionId === targetDefinitionId,
    )!;
    let state = apply(before, offer(before, "runner", "continue_run"));
    const targetChoice = state.pendingChoice;
    if (!targetChoice || targetChoice.side !== "corp")
      throw Error(
        `Missing program target choice: ${JSON.stringify(targetChoice)}`,
      );
    const targetOption = targetChoice.options.find((option) =>
      JSON.stringify(option).includes(target),
    );
    if (!targetOption)
      throw Error(
        `Missing exact program target ${target}: ${JSON.stringify(targetChoice)}`,
      );
    state = choose(state, targetOption.id);
    const prevention = state.pendingChoice;
    if (!prevention || prevention.side !== "runner")
      throw Error(`Missing program prevention: ${JSON.stringify(prevention)}`);
    const prevent = prevention.options.find((option) =>
      JSON.stringify(option).includes(source),
    );
    if (!prevent)
      throw Error(
        `Missing Code-Net prevention source ${source}: ${JSON.stringify(prevention)}`,
      );
    const credits = state.runner.credits;
    state = choose(state, prevent.id);
    expect(state.pendingChoice?.presentationKey).toBe(
      "trash_prevention_targets",
    );
    state = choose(state, target);
    expect(state.runner.credits).toBe(credits);
    expect(state.runner.grip).toContain(source);
    expect(state.runner.heap).not.toContain(target);
    if (target !== source) expect(state.runner.rig.programs).toContain(target);
    replayCheck(before, state);
  },
);
