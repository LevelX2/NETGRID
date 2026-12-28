import { afterEach, expect, it } from "vitest";
import { cardSpec } from "../../../packages/cards/src/specs/maintenance-window/mw_c60_spot-check.card-spec";
import { planningCardFactsByDefinitionId } from "../../../packages/cards/src/planning";
import { chooseAiAction } from "../../../packages/ai/src/ai-runtime-public-entrypoints";
import { resetResidentPlanPortfolioMemory } from "../../../packages/ai/src/plans/resident-plan-portfolio-memory";
import { buildAiDecisionInputDto } from "../../../packages/ai/src/input-dto";
import { nativeInput } from "../final-support/fixture";
import {
  toRunnerTurnFromCorpMain,
  moveCorpCardToHq,
  scoreCorpAgendaForTest,
} from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import { addRezzedCorpRootForTest } from "../../../packages/engine/src/test-fixtures/index-test-helpers";
import {
  getLegalActions,
  getPlayerView,
} from "../../../packages/engine/src/index";
import {
  base,
  encounter,
  installFixture,
  legacyRewardFixture,
  roll,
  finishRun,
  apply,
  offer,
  assertReplay,
} from "./fixture";
import { readPostInstallFortRunQuote } from "../../../packages/ai/src/corp/defense/post-install-fort-run-quote";
afterEach(resetResidentPlanPortfolioMemory);
function decide(state: Parameters<typeof nativeInput>[0], owner: string) {
  const input = nativeInput(state, "corp");
  Object.assign(input, buildAiDecisionInputDto(input));
  const decision = chooseAiAction(input);
  expect(decision.fallbackUsed).toBe(false);
  expect(decision.timeoutUsed).not.toBe(true);
  const plan = decision.decisionDebug!.planFirstDecision!;
  expect(plan.selectedPlan?.moduleId).toBe(owner);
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
    decision,
    action,
    after: apply(state, action, decision.selectedChoices),
  };
}
function reduceHand(state: Parameters<typeof nativeInput>[0], size: number) {
  while (state.corp.hq.length > size) {
    const id = state.corp.hq.pop()!;
    state.corp.rd.push(id);
    state.cardInstances[id]!.zone = { side: "corp", zone: "rd" };
  }
}
function trimRd(state: Parameters<typeof nativeInput>[0], count: number) {
  while (state.corp.rd.length > count) {
    const id = state.corp.rd.pop()!;
    state.corp.archives.push(id);
    state.cardInstances[id]!.zone = { side: "corp", zone: "archives" };
  }
}
it.each([
  { rd: 10, hand: 1, replacement: false, amount: 1 },
  { rd: 10, hand: 5, replacement: false, amount: 0 },
  { rd: 1, hand: 1, replacement: false, amount: 0 },
  { rd: 2, hand: 1, replacement: false, amount: 1 },
  { rd: 2, hand: 1, replacement: true, amount: 0 },
  { rd: 3, hand: 1, replacement: true, amount: 1 },
])(
  "binds the legacy draw fixture native Hand head to capacity and the complete draw horizon: %j",
  ({ rd, hand, replacement, amount }) => {
    const f = legacyRewardFixture("draw");
    reduceHand(f.state, hand);
    if (replacement)
      addRezzedCorpRootForTest(f.state, 29, "r20", "spot-ai-spg");
    trimRd(f.state, rd);
    const before = structuredClone(f.state);
    let state = roll(f.state);
    const choice = getPlayerView(state, "corp").pendingChoice!;
    expect(
      choice.options.find((option) => option.value === 1)?.corpDrawChoiceQuote,
    ).toMatchObject({
      baseDrawCount: 1,
      nextMandatoryBaseDrawCount: 1,
      requiredRdCount: replacement ? 3 : 2,
    });
    const d = decide(state, "corp.hand_and_agenda_management");
    expect(d.decision.selectedChoices?.selectedOptionIds).toEqual([
      `draw_${amount}`,
    ]);
    state = d.after;
    for (let n = 0; state.pendingChoice && n < 4; n++)
      state = decide(state, "corp.hand_and_agenda_management").after;
    state = finishRun(state);
    expect(state.run).toBeUndefined();
    expect(state.winner).toBeNull();
    state = apply(state, offer(state, "runner", "end_turn"));
    state = apply(state, offer(state, "corp", "mandatory_draw"));
    expect(state.winner).toBeNull();
    assertReplay(before, state);
  },
);

it("binds each non-outer installation variant to the full Engine after-board and rejects swapped quotes", () => {
  const f = installFixture(),
    view = getPlayerView(f.state, "corp");
  const source = view.own.gripOrHq.find((c) => c.instanceId === f.source)!;
  const actions = getLegalActions(f.state, "corp").filter(
    (a) =>
      a.type === "install_card" &&
      a.source === f.source &&
      a.payload?.serverId === "hq",
  );
  for (const action of actions) {
    const params = {
      action,
      source,
      currentIce: view.servers.find((s) => s.id === "hq")!.ice,
      targetServerId: "hq",
      stateVersion: f.state.stateVersion,
    };
    const read = readPostInstallFortRunQuote(params);
    expect(read.status).toBe("known");
    if (read.status !== "known") throw Error(JSON.stringify(read));
    expect(read.quote.iceOrder).toEqual(
      apply(f.state, action).corp.servers.find((s) => s.id === "hq")!.ice,
    );
    const changed = {
      ...action,
      payload: {
        ...action.payload,
        postInstallFortRunQuoteJson:
          actions[(actions.indexOf(action) + 1) % 3]!.payload!
            .postInstallFortRunQuoteJson,
      },
    };
    expect(
      readPostInstallFortRunQuote({ ...params, action: changed }),
    ).toMatchObject({
      status: "unknown",
      reason: "post_install_fort_quote_drift",
    });
  }
});

it("keeps repeated live damage-or-credit subroutines in the Runner's effective quote and deterministic replay", () => {
  const f = encounter("spot-repeat-current");
  f.state.cardInstances[f.source]!.counters = {
    ...f.state.cardInstances[f.source]!.counters,
    mark: 1,
  };
  const before = structuredClone(f.state);
  const input = nativeInput(f.state, "runner");
  Object.assign(input, buildAiDecisionInputDto(input));
  const quote = input.playerView.run!.encounteredIce!.effectiveRunQuote!;
  expect(
    quote.subroutines.filter(
      (subroutine) => subroutine.type === "random_damage",
    ),
  ).toHaveLength(2);
  const state = finishRun(roll(f.state));
  const resolved = state.eventLog
    .slice(before.eventLog.length)
    .flatMap(
      (event) =>
        (event.publicPayload.resolvedEffects ?? []) as {
          subroutineType?: string;
          dieRoll?: number;
        }[],
    );
  const dice = resolved.filter(
    (effect) => effect.subroutineType === "random_damage",
  );
  expect(dice).toHaveLength(2);
  for (const effect of dice) expect(effect.dieRoll).toBeGreaterThanOrEqual(1);
  expect(state.run).toBeUndefined();
  expect(state.corp.hq).toEqual(before.corp.hq);
  assertReplay(before, state);
});

it("selects and pays a real Defense install head, then rezzes that installed source", () => {
  let { state, source } = base("spot-check-native-preparation");
  reduceHand(state, 0);
  moveCorpCardToHq(state, 1223);
  const agenda = state.corp.rd.find(
    (id) =>
      planningCardFactsByDefinitionId(state.cardInstances[id]!.definitionId)
        ?.type === "agenda",
  )!;
  moveCorpCardToHq(state, state.cardInstances[agenda]!.definitionId);
  state.corp.clicks = 1;
  state.corp.credits = cardSpec.engine.characteristics.numeric.rezCost;
  state.runner.credits = 1;
  const before = structuredClone(state);
  const install = decide(state, "corp.defend_servers");
  expect(install.action).toMatchObject({ type: "install_card", source });
  expect(["hq", "rd"]).toContain(install.action.payload?.serverId);
  expect(install.after.corp.clicks).toBe(0);
  state = toRunnerTurnFromCorpMain(install.after);
  state = apply(
    state,
    offer(
      state,
      "runner",
      "start_run",
      (a) => a.payload?.serverId === install.action.payload?.serverId,
    ),
  );
  const rez = decide(state, "corp.defend_servers");
  expect(rez.action).toMatchObject({ type: "rez_ice", source });
  expect(rez.after.corp.credits).toBe(0);
  expect(rez.after.cardInstances[source]!.rezzed).toBe(true);
  assertReplay(before, rez.after);
});
