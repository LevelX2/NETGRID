import { afterEach, expect, it } from "vitest";
import { chooseAiAction } from "../ai-runtime-public-entrypoints";
import { resetResidentPlanPortfolioMemory } from "../plans/resident-plan-portfolio-memory";
import { buildAiDecisionInputDto } from "../input-dto";
import { nativeInput } from "../../../../tests/maintenance-window/final-support/fixture";
import {
  base,
  encounterChain,
  apply,
  offer,
  choose,
  continueRun,
  currentCondition,
  breakRoutine,
  assertReplay,
  withOptionalDrawAmount,
} from "../../../../tests/maintenance-window/auditor/fixture";
import {
  toRunnerTurnFromCorpMain,
  moveCorpCardToHq,
  scoreRunnerAgendaForTest,
} from "../../../engine/src/test-fixtures/mechanic-smoke-fixtures";
import {
  addCorpCardToHqForTest,
  addRezzedCorpRootForTest,
  addRezzedCorpIceForTest,
  enterEncounterFromMovementWindow,
} from "../../../engine/src/test-fixtures/index-test-helpers";
import {
  getPlayerView,
  buildMatchPlayerOffer,
} from "../../../engine/src/index";
import type { GameState, Side } from "../../../shared/src/index";

afterEach(resetResidentPlanPortfolioMemory);
function decide(state: GameState, side: Side, owner: string) {
  const input = nativeInput(state, side);
  Object.assign(input, buildAiDecisionInputDto(input));
  const decision = chooseAiAction(input);
  expect(decision.fallbackUsed).toBe(false);
  expect(decision.timeoutUsed).not.toBe(true);
  const plan = decision.decisionDebug!.planFirstDecision!;
  expect(
    plan.selectedPlan?.moduleId,
    JSON.stringify({
      selected: plan.selectedPlan,
      dispositions: plan.dispositions,
      heads: plan.turnPlanning?.heads,
    }),
  ).toBe(owner);
  expect(plan.selectedStep.planInstanceId).toBe(plan.leafExecutorInstanceId);
  expect(plan.route).toMatchObject({
    actionId: decision.actionId,
    stateVersion: state.stateVersion,
    stepId: plan.selectedStep.stepId,
    planInstanceId: plan.leafExecutorInstanceId,
  });
  const action = input.legalActions.find(
    (a) => a.actionId === decision.actionId,
  )!;
  return {
    input,
    action,
    decision,
    after: apply(state, action, decision.selectedChoices),
  };
}
function reduceHand(state: GameState, size: number) {
  while (state.corp.hq.length > size) {
    const id = state.corp.hq.pop()!;
    state.corp.rd.push(id);
    state.cardInstances[id]!.zone = { side: "corp", zone: "rd" };
  }
}
function trimRd(state: GameState, count: number) {
  while (state.corp.rd.length > count) {
    const id = state.corp.rd.pop()!;
    state.corp.archives.push(id);
    state.cardInstances[id]!.zone = { side: "corp", zone: "archives" };
  }
}
it.each([
  { hand: 1, rd: 10, replacement: false, amount: 1 },
  { hand: 5, rd: 10, replacement: false, amount: 0 },
  { hand: 1, rd: 1, replacement: false, amount: 0 },
  { hand: 1, rd: 2, replacement: false, amount: 1 },
  { hand: 1, rd: 2, replacement: true, amount: 0 },
  { hand: 1, rd: 3, replacement: true, amount: 1 },
])(
  "uses the native Hand head for a legacy optional-draw fixture and preserves the full mandatory horizon: %j",
  ({ hand, rd, replacement, amount }) => {
    const f = encounterChain();
    withOptionalDrawAmount(f.state, f.source, 1);
    reduceHand(f.state, hand);
    if (replacement)
      addRezzedCorpRootForTest(f.state, 29, "r20", "auditor-spg");
    trimRd(f.state, rd);
    const before = structuredClone(f.state);
    let s = continueRun(f.state);
    const view = getPlayerView(s, "corp");
    const drawOptionIndex = view.pendingChoice!.options.findIndex(
      (option) => option.id === "draw_1",
    );
    expect(view.pendingChoice!.options[drawOptionIndex]!.corpDrawChoiceQuote).toMatchObject({
      baseDrawCount: 1,
      nextMandatoryBaseDrawCount: 1,
      requiredRdCount: replacement ? 3 : 2,
    });
    expect(
      buildMatchPlayerOffer(view).pendingChoice!.options[drawOptionIndex]!,
    ).not.toHaveProperty("corpDrawChoiceQuote");
    const d = decide(s, "corp", "corp.hand_and_agenda_management");
    expect(d.decision.selectedChoices?.selectedOptionIds).toEqual([
      "draw_" + amount,
    ]);
    s = d.after;
    for (let n = 0; s.pendingChoice && n < 4; n++)
      s = decide(s, "corp", "corp.hand_and_agenda_management").after;
    s = continueRun(s);
    s = apply(s, offer(s, "runner", "jack_out"));
    s = apply(s, offer(s, "runner", "end_turn"));
    s = apply(s, offer(s, "corp", "mandatory_draw"));
    expect(s.winner).toBeNull();
    assertReplay(before, s);
  },
);

it("consumes the native Footbridge bypass before assessing the following Auditor through the DTO", () => {
  const f = encounterChain([1250, 1251], { breaker: true });
  let state = continueRun(f.state);
  expect(state.run!.lastIcePassage?.executedSubroutineCount).toBe(1);
  state = continueRun(state);
  expect(state.run!.lastIcePassage).toMatchObject({
    iceId: f.iceIds[1],
    kind: "bypassed",
    executedSubroutineCount: 0,
    passageNumber: 2,
  });
  state = continueRun(state);
  expect(currentCondition(state)?.status).toBe("not_met");
  const first = decide(state, "runner", "runner.convert_run_window");
  expect(
    first.input.playerView.run!.encounteredIce!.effectiveRunQuote!.subroutines.find(
      (s) => s.type === "end_the_run_if_last_passage_resolved",
    )?.lastPassageCondition,
  ).toMatchObject({ status: "not_met", passageNumber: 2 });
  const actions = [first.action];
  state = first.after;
  for (let n = 0; n < 6 && state.run?.phase === "encounter_ice"; n++) {
    const next = decide(state, "runner", "runner.convert_run_window");
    actions.push(next.action);
    state = next.after;
  }
  expect(state.pendingChoice).toBeUndefined();
  // Stopping the conditional ETR would now be wasted; the AI may spend
  // on the separate genuine damage instead.
  expect(actions.filter((a) => a.type === "break_subroutine").map((a) => a.payload?.subroutineIndex)).toEqual([0]);
  expect(state.runner.grip).toHaveLength(f.state.runner.grip.length);
  expect(state.runner.credits).toBeLessThan(f.state.runner.credits);
  expect(state.run!.position.kind).toBe("server");
  expect(state.run!.lastIcePassage).toMatchObject({
    kind: "encounter", passageNumber: 3, executedSubroutineCount: 1,
  });
  assertReplay(f.before, state);
});

it("keeps a copied two-card draw bound through the native Hand decision and execution", () => {
  const f = encounterChain();
  withOptionalDrawAmount(f.state, f.source, 2);
  reduceHand(f.state, 1);
  const before = structuredClone(f.state);
  const opened = continueRun(f.state);
  const d = decide(opened, "corp", "corp.hand_and_agenda_management");
  expect(d.decision.selectedChoices?.selectedOptionIds).toEqual(["draw_2"]);
  expect(d.after.corp.hq).toHaveLength(3);
  assertReplay(before, continueRun(d.after));
});

it("executes damage in the native Runner continuation on public temporary ICE", () => {
  const f = base();
  let s = apply(
    f.state,
    offer(
      f.state,
      "corp",
      "install_card",
      (a) => a.source === f.source && a.payload?.serverId === "hq",
    ),
  );
  s = toRunnerTurnFromCorpMain(s);
  reduceHand(s, 0);
  addRezzedCorpRootForTest(s, 570, "r1", "auditor-dreff");
  const source = addCorpCardToHqForTest(s, 1250, "auditor-temporary");
  const before = structuredClone(s);
  s = apply(
    s,
    offer(s, "runner", "start_run", (a) => a.payload?.serverId === "r1"),
  );
  s = choose(s, s.pendingChoice!.options.find((o) => o.value === source)!.id);
  const grip = s.runner.grip.length;
  const input = nativeInput(s, "runner");
  Object.assign(input, buildAiDecisionInputDto(input));
  const decision = chooseAiAction(input);
  expect(decision.fallbackUsed || decision.timeoutUsed).toBe(false);
  const action = input.legalActions.find((a) => a.actionId === decision.actionId)!;
  expect(action.type).toBe("continue_run");
  s = apply(s, action, decision.selectedChoices);
  expect(s.runner.grip).toHaveLength(grip - 1);
  expect(s.corp.archives).toContain(source);
  expect(s.cardInstances[source]!.rezzed).toBe(false);
  assertReplay(before, s);
});

function defenseFixture(credits: number) {
  const { state, source } = base("auditor-defense");
  reduceHand(state, 0);
  moveCorpCardToHq(state, 1250);
  expect(state.corp.hq).toEqual([source]);
  addCorpCardToHqForTest(state, 599, "auditor-scored-first");
  scoreRunnerAgendaForTest(state, 599);
  addCorpCardToHqForTest(state, 617, "auditor-scored-second");
  scoreRunnerAgendaForTest(state, 617);
  expect(getPlayerView(state, "runner").own.agendaPoints).toBe(5);
  const outer = addRezzedCorpIceForTest(
    state,
    1250,
    "rd",
    "auditor-defense-outer",
  );
  state.corp.clicks = 1;
  state.corp.credits = credits;
  state.runner.credits = 1;
  return { state, source, outer };
}

it("selects a funded inner Defense installation, rezzes it and ends the run after the outer passage", () => {
  let { state, source, outer } = defenseFixture(4);
  const before = structuredClone(state);
  const install = decide(state, "corp", "corp.defend_servers");
  expect(install.action).toMatchObject({ type: "install_card", source });
  expect(install.action.payload).toMatchObject({
    serverId: "rd",
    iceInstallIndex: 0,
  });
  expect(install.after.corp.clicks).toBe(0);
  expect(install.after.corp.credits).toBe(3);
  state = toRunnerTurnFromCorpMain(install.after);
  state = apply(
    state,
    offer(state, "runner", "start_run", (a) => a.payload?.serverId === "rd"),
  );
  state = enterEncounterFromMovementWindow(state);
  expect(state.run!.encounteredIceId).toBe(outer);
  expect(currentCondition(state)?.status).toBe("not_met");
  state = continueRun(state);
  expect(state.pendingChoice).toBeUndefined();
  expect(state.run!.lastIcePassage?.executedSubroutineCount).toBe(2);
  state = continueRun(state);
  const rez = decide(state, "corp", "corp.defend_servers");
  expect(rez.action).toMatchObject({ type: "rez_ice", source });
  expect(rez.after.corp.credits).toBe(0);
  state = rez.after;
  expect(state.run!.encounteredIceId).toBe(source);
  expect(currentCondition(state)?.status).toBe("met");
  state = continueRun(state);
  expect(state.pendingChoice).toBeUndefined();
  expect(state.run).toBeUndefined();
  assertReplay(before, state);
});

it("funds the missing rez credit instead of spending the last action on an unfunded inner layer", () => {
  const { state, source } = defenseFixture(3);
  const before = structuredClone(state);
  expect(
    offer(
      state,
      "corp",
      "install_card",
      (a) => a.source === source && a.payload?.serverId === "rd",
    ).costs,
  ).toEqual([{ clicks: 1, credits: 1 }]);
  const funding = decide(state, "corp", "corp.economy");
  expect(funding.action.type).toBe("gain_credit");
  expect(funding.after.corp.credits).toBe(4);
  expect(funding.after.corp.hq).toContain(source);
  assertReplay(before, funding.after);
});

it.each([false, true])(
  "uses current Engine passage facts for a native Runner continuation: previous executed = %s",
  (executed) => {
    const f = encounterChain([1250], { breaker: true });
    let s = f.state;
    if (executed) s = continueRun(s);
    else {
      s = breakRoutine(s, 0);
      s = breakRoutine(s, 1);
    }
    if (!executed) s = continueRun(s);
    s = continueRun(s);
    expect(currentCondition(s)?.status).toBe(executed ? "met" : "not_met");
    const before = structuredClone(s);
    const stopped: Array<number | undefined> = [];
    for (let n = 0; n < 6 && s.run?.phase === "encounter_ice"; n++) {
      const d = decide(s, "runner", "runner.convert_run_window");
      if (d.action.type === "break_subroutine") {
        const index = d.action.payload?.subroutineIndex;
        if (typeof index !== "number") throw Error("missing subroutine index");
        stopped.push(index);
      }
      s = d.after;
      expect(s.pendingChoice).toBeUndefined();
    }
    expect(s.run?.phase).toBe("movement");
    expect(stopped).toContain(0);
    expect(stopped.includes(1)).toBe(executed);
    assertReplay(before, s);
  },
);
