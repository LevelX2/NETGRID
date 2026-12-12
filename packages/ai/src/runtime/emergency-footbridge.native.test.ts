import { afterEach, expect, it } from "vitest";
import { chooseAiAction } from "../ai-runtime-public-entrypoints";
import { resetResidentPlanPortfolioMemory } from "../plans/resident-plan-portfolio-memory";
import { buildAiDecisionInputDto } from "../input-dto";
import { nativeInput } from "../../../../tests/maintenance-window/final-support/fixture";
import {
  base,
  encounter,
  resolve,
  apply,
  offer,
  assertReplay,
  FOOTBRIDGE,
} from "../../../../tests/maintenance-window/emergency-footbridge/fixture";
import { getLegalActions, getPlayerView } from "@netgrid/engine";
import { type GameState, type Side } from "@netgrid/shared";
import { automaticRunIncomeFacts } from "../corp/economy/automatic-run-income-choice";
import { currentRunRemainingIce } from "./current-encounter";
import { currentRunEncounterPath } from "../run-analysis/current-run-path-context";
import {
  putCorpIceOnServer,
  toRunnerTurnFromCorpMain,
} from "../../../engine/src/test-fixtures/mechanic-smoke-fixtures";
afterEach(resetResidentPlanPortfolioMemory);
function decide(state: GameState, side: Side, forced = false) {
  const input = nativeInput(state, side);
  Object.assign(input, buildAiDecisionInputDto(input));
  const decision = chooseAiAction(input);
  expect(decision.fallbackUsed).toBe(false);
  expect(decision.timeoutUsed).not.toBe(true);
  const plan = decision.decisionDebug!.planFirstDecision!;
  expect(plan.selectedStep.planInstanceId).toBe(plan.leafExecutorInstanceId);
  if (forced)
    expect(plan.leafExecutorInstanceId).toBe("rules.window_resolution");
  else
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
    plan,
    decision,
    after: apply(state, action, decision.selectedChoices),
  };
}
it.each([true, false])(
  "takes the Engine-bound bypass through the native run owner (known target=%s)",
  (rezzed) => {
    const f = encounter({ rezzed });
    const head = decide(f.state, "runner", true);
    expect(head.action.type).toBe("continue_run");
    const scheduled = head.after;
    const input = nativeInput(scheduled, "runner");
    Object.assign(input, buildAiDecisionInputDto(input));
    const target = getPlayerView(scheduled, "runner").servers.find(
      (s) => s.id === "hq",
    )!.ice[0]!;
    expect(input.playerView.run!.nextApproachBypassIceIds).toEqual([
      target.instanceId,
    ]);
    expect(currentRunRemainingIce(input)).toEqual([]);
    expect(
      currentRunEncounterPath(
        input,
        "hq",
        input.playerView.servers.find((s) => s.id === "hq")!.ice,
      ),
    ).toEqual([]);
    const d = decide(scheduled, "runner");
    expect(d.plan.selectedPlan?.moduleId).toBe("runner.convert_run_window");
    expect(d.action.type).toBe("continue_run");
    expect(d.after.run!.position.kind).toBe("server");
    expect(d.after.corp.credits).toBe(f.state.corp.credits + 3);
    assertReplay(f.before, d.after);
    const drift = structuredClone(input);
    drift.playerView.run!.nextApproachBypassIceIds = [
      "not-an-installed-position",
    ];
    expect(() => buildAiDecisionInputDto(drift)).toThrow(/bypass binding/);
  },
);
it.each([0, 3])(
  "resolves credit allocation natively with debt %s, preserving liquidity or avoiding forfeiture",
  (debt) => {
    const f = encounter({ investment: true });
    f.state.actionEconomy = {
      ...f.state.actionEconomy,
      corpCreditForfeitDebt: { remaining: debt },
    };
    const before = structuredClone(f.state);
    const pending = resolve(f.state);
    expect(pending.pendingChoice).toBeDefined();
    const d = decide(pending, "corp");
    expect(d.plan.selectedPlan?.moduleId).toBe("corp.economy");
    expect(d.action.type).toBe("resolve_choice");
    expect(d.after.pendingChoice).toBeUndefined();
    expect(d.after.run!.nextApproachBypasses).toHaveLength(1);
    expect(d.decision.selectedChoices?.selectedOptionIds).toEqual([
      `redirect_${debt}`,
    ]);
    expect(d.after.corp.credits).toBe(before.corp.credits + 3 - debt);
    const projected = d.plan.turnPlanning?.consideredLines?.find(
      (line) => line.firstActionId === d.action.actionId,
    );
    expect(projected?.projectedEndState).toMatchObject({
      creditMinimum: d.after.corp.credits,
      creditMaximum: d.after.corp.credits,
    });
    const drift = structuredClone(d.input);
    drift.playerView.publicEvents.at(
      -1,
    )!.publicPayload.creditGainReplacement!.opened!.sourceCardInstanceId =
      "foreign";
    expect(() => automaticRunIncomeFacts(drift)).toThrow(
      "automatic_run_income_receipt_invalid",
    );
    assertReplay(before, d.after);
  },
);
it("does not claim a bypass after the routine was broken", () => {
  const f = encounter();
  // Controlled broken-subroutine checkpoint; the following choices and transitions are native.
  f.state.run!.brokenSubroutineIndexes = [0];
  const before = structuredClone(f.state);
  const movement = resolve(f.state);
  const d = decide(movement, "runner");
  expect(d.input.playerView.run!.nextApproachBypassIceIds).toBeUndefined();
  expect(d.action.type).toBe("jack_out");
  expect(d.after.run).toBeUndefined();
  expect(d.after.corp.credits).toBe(before.corp.credits);
  assertReplay(before, d.after);
});
it("keeps ordinary alternatives when preparation supplies no reliable protection, and declines the affordable harmful rez", () => {
  const f = base();
  const inner = putCorpIceOnServer(f.state, "hq", 89);
  Object.assign(f.state.cardInstances[inner]!, { rezzed: true, faceup: true });
  for (const id of [...f.state.corp.hq])
    if (id !== f.source) {
      f.state.corp.hq = f.state.corp.hq.filter((x) => x !== id);
      f.state.corp.rd.push(id);
      f.state.cardInstances[id]!.zone = { side: "corp", zone: "rd" };
    }
  const d = decide(f.state, "corp");
  expect(
    getLegalActions(f.state, "corp").some(
      (a) => a.type === "install_card" && a.source === f.source,
    ),
  ).toBe(true);
  expect(d.action.type).not.toBe("install_card");
  expect(d.after.cardInstances[f.source]!.zone.zone).toBe("hq");
  assertReplay(f.state, d.after);
  // Controlled preparation isolates the later real rez decision; this is not a claimed AI install.
  const installed = apply(
    f.state,
    offer(
      f.state,
      "corp",
      "install_card",
      (a) =>
        a.source === f.source &&
        a.payload?.serverId === "hq" &&
        a.payload?.iceInstallIndex === 1,
    ),
  );
  let state = toRunnerTurnFromCorpMain(installed);
  state = apply(
    state,
    offer(state, "runner", "start_run", (a) => a.payload?.serverId === "hq"),
  );
  expect(
    getLegalActions(state, "corp").some(
      (a) => a.type === "rez_ice" && a.source === f.source,
    ),
  ).toBe(true);
  const rez = decide(state, "corp");
  expect(rez.plan.selectedPlan?.moduleId).toBe("corp.defend_servers");
  expect(rez.action.type).not.toBe("rez_ice");
  expect(rez.after.cardInstances[f.source]!.rezzed).toBe(false);
  assertReplay(state, rez.after);
});
