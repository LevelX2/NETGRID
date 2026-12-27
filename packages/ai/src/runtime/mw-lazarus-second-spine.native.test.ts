import { afterEach, expect, it } from "vitest";
import {
  buildMatchPlayerOffer,
  getPlayerView,
  hashState,
  validateGameState,
} from "@netgrid/engine";
import type { GameState, PlayerView } from "@netgrid/shared";
import { chooseAiAction } from "../ai-runtime-public-entrypoints";
import { buildAiDecisionInputDto } from "../input-dto";
import { resetResidentPlanPortfolioMemory } from "../plans/resident-plan-portfolio-memory";
import { moveRunnerCardCopyToGrip } from "../../../engine/src/test-fixtures/mechanic-smoke-fixtures";
import {
  apply,
  assertReplay,
  encounter,
  fixture,
  offer,
  threaten,
} from "../../../../tests/maintenance-window/bodyguard/fixture";
import { input } from "../../../../tests/maintenance-window/repair-reactive-group/ai-fixture";
import { nextSideTurn } from "../../../../tests/maintenance-window/spindle/fixture";
import { startInstallRepairDevelopments } from "../runner/hand-development/start-install-overload";
import { buildActionSemanticCandidates } from "../action-semantic-candidate";

const LAZARUS = 1325;
const SPINE = 1326;
const PROGRAM = 224;
const SPINE_TARGET = 598;
afterEach(resetResidentPlanPortfolioMemory);

function decision(state: GameState, moduleId: string) {
  const view = input(state);
  const before = hashState(state);
  const result = chooseAiAction(view);
  expect(hashState(state)).toBe(before);
  expect(result.fallbackUsed || result.timeoutUsed).toBe(false);
  expect(result.decisionDebug?.planFirstDecision?.selectedPlan?.moduleId).toBe(
    moduleId,
  );
  expect(result.decisionDebug?.planFirstDecision?.route?.actionId).toBe(
    result.actionId,
  );
  const action = view.legalActions.find((a) => a.actionId === result.actionId)!;
  expect(action.type).toBe("resolve_choice");
  return { view, result, action };
}

it("Lazarus IX spends a native counter on the chosen installed program and accounts for the run ending", () => {
  const f = fixture([LAZARUS, PROGRAM]);
  const source = f.installed[LAZARUS]![0]!,
    target = f.installed[PROGRAM]![0]!;
  const pending = threaten(encounter(f), target);
  const { result, action, view } = decision(
    pending,
    "runner.convert_run_window",
  );
  const ids = result.selectedChoices?.selectedOptionIds;
  if (!Array.isArray(ids) || ids.length !== 1) throw Error("missing protection selection");
  const selection = ids[0];
  const options = view.playerView.pendingChoice!.options;
  expect(selection).not.toBe("pass");
  const protection = options.find(
    (o) => o.id === selection,
  )?.runnerTrashPreventionQuote;
  expect(protection?.complete).toBe(true);
  if (!protection?.complete) throw Error("missing Lazarus continuation proof");
  expect(
    protection.outcomes.some(
      (o) =>
        o.protectedTargetId === target &&
        o.runEnded &&
        !o.lostProgramInstanceIds.includes(target),
    ),
  ).toBe(true);
  const bindingFacts = ({
    label: _label,
    publicLabel: _publicLabel,
    ...facts
  }: (typeof options)[number]) => facts;
  expect(
    buildAiDecisionInputDto(view).playerView.pendingChoice?.options.map(bindingFacts),
  ).toEqual(options.map(bindingFacts));
  expect(JSON.stringify(buildMatchPlayerOffer(view.playerView as PlayerView))).not.toContain(
    "runnerTrashPreventionQuote",
  );
  const targetChoice = apply(pending, action, result.selectedChoices);
  const next = decision(targetChoice, "runner.convert_run_window");
  expect(next.result.selectedChoices?.selectedOptionIds).toEqual([target]);
  const saved = apply(targetChoice, next.action, next.result.selectedChoices);
  expect(saved.cardInstances[source]!.counters?.emergency_power).toBe(2);
  expect(saved.runner.rig.programs).toContain(target);
  expect(saved.run).toBeUndefined();
  expect(validateGameState(saved).ok).toBe(true);
  assertReplay(pending, saved);
});

it("Lazarus IX rejects a stale prevention quote and offers no unpaid protection", () => {
  const f = fixture([LAZARUS, PROGRAM]);
  const source = f.installed[LAZARUS]![0]!,
    target = f.installed[PROGRAM]![0]!;
  const pending = threaten(encounter(f), target);
  const stale = input(pending);
  const pass = stale.playerView.pendingChoice!.options.find(
    (o) => o.id === "pass",
  )!;
  pass.runnerTrashPreventionQuote!.stateVersion++;
  expect(() => chooseAiAction(stale)).toThrow();
  f.state.cardInstances[source]!.counters = { emergency_power: 0 };
  const lost = threaten(encounter(f), target);
  expect(lost.pendingChoice).toBeUndefined();
  expect(lost.runner.heap).toContain(target);
  expect(lost.run).toBeDefined();
});

function spinePosition(credits: number) {
  const f = fixture([SPINE]);
  const source = f.installed[SPINE]![0]!;
  f.state.cardInstances[f.ice]!.rezzed = true;
  f.state.cardInstances[f.ice]!.faceup = true;
  let state = nextSideTurn(f.state);
  state = apply(state, offer(state, "corp", "mandatory_draw"));
  const target = moveRunnerCardCopyToGrip(state, SPINE_TARGET);
  for (const id of state.runner.grip.slice()) {
    if (id === target) continue;
    const card = state.cardInstances[id]!;

    state.runner.grip.splice(state.runner.grip.indexOf(id), 1);
    state.runner.stack.push(id);
    card.zone = { side: "runner", zone: "stack" };
  }
  if (credits > 0) {
    for (const eventDefinitionId of [595, 600]) {
      const events = state.runner.stack
        .filter(
          (id) => state.cardInstances[id]!.definitionId === eventDefinitionId,
        )
        .slice(0, 2);
      for (const id of events) {
        state.runner.stack.splice(state.runner.stack.indexOf(id), 1);
        state.runner.grip.push(id);
        state.cardInstances[id]!.zone = { side: "runner", zone: "grip" };
      }
    }
  }
  state.runner.credits = credits;
  return { state: nextSideTurn(state), source, target };
}

it("Die zweite Wirbelsäule uses a paid click-free install and binds its separate overload to Development", () => {
  const { state, source, target } = spinePosition(20);
  expect(getPlayerView(state, "corp").pendingChoice).toBeUndefined();
  const first = decision(state, "runner.develop_board_and_hand");
  const choice = first.view.playerView.pendingChoice!;
  const ids = first.result.selectedChoices?.selectedOptionIds;
  if (!Array.isArray(ids) || ids.length !== 1) throw Error("missing installation selection");
  const selected = choice.options.find(
    (o) => o.id === ids[0],
  )!;
  expect(selected.card?.instanceId).toBe(target);
  const paid = selected.runnerInstallAction!.costs.reduce(
    (sum, c) => sum + (c.credits ?? 0),
    0,
  );
  expect(paid).toBeGreaterThan(0);
  expect(
    JSON.stringify(buildMatchPlayerOffer(getPlayerView(state, "corp"))),
  ).not.toContain("runnerInstallAction");
  const installed = apply(state, first.action, first.result.selectedChoices);
  expect(installed.runner.rig.programs).toContain(target);
  expect(installed.runner.credits).toBe(state.runner.credits - paid);
  expect(installed.runner.clicks).toBe(state.runner.clicks);
  expect(installed.pendingChoice?.source).toBe("runner_start.install_overload");
  const second = decision(installed, "runner.develop_board_and_hand");
  expect(second.result.selectedChoices?.selectedOptionIds).toEqual([
    "overload",
  ]);
  const overloaded = apply(
    installed,
    second.action,
    second.result.selectedChoices,
  );
  expect(overloaded.runner.clicks).toBe(installed.runner.clicks + 1);
  expect(overloaded.cardInstances[source]!.maintenance).toBe(true);
  expect(overloaded.pendingChoice).toBeUndefined();
  assertReplay(state, overloaded);
});

it("Die zweite Wirbelsäule never offers the unfunded install or a bonus without it", () => {
  const { state, source, target } = spinePosition(0);
  expect(state.pendingChoice).toBeUndefined();
  expect(state.runner.grip).toContain(target);
  expect(state.cardInstances[source]!.maintenance).not.toBe(true);
  expect(state.pendingRunnerStartGripInstall).toBeUndefined();
});

it.each([false, true])(
  "prices Second Spine repair with a funded install in hand (%s)",
  (funded) => {
    const f = fixture([SPINE]);
    const source = f.installed[SPINE]![0]!;
    f.state.cardInstances[source]!.maintenance = true;
    for (const id of f.state.runner.grip.slice()) {
      f.state.runner.grip.splice(f.state.runner.grip.indexOf(id), 1);
      f.state.runner.stack.push(id);
      f.state.cardInstances[id]!.zone = { side: "runner", zone: "stack" };
    }
    const target = moveRunnerCardCopyToGrip(f.state, SPINE_TARGET);
    const view = input(f.state);
    const repair = view.legalActions.find(
      (a) => a.type === "repair_card" && a.source === source,
    )!;
    const install = view.legalActions.find(
      (a) => a.type === "install_card" && a.source === target,
    )!;
    const price = (a: typeof repair) =>
      a.costs.reduce((sum, c) => sum + (c.credits ?? 0), 0);
    f.state.runner.credits = price(repair) + price(install) - (funded ? 0 : 1);
    const current = input(f.state);
    expect(
      current.legalActions.some((a) => a.actionId === repair.actionId),
    ).toBe(true);
    expect(
      current.legalActions.some((a) => a.actionId === install.actionId),
    ).toBe(true);
    const candidates = buildActionSemanticCandidates({
      legalActions: current.legalActions,
      observerSide: "runner",
      stateVersion: f.state.stateVersion,
      visibleSourceDefinitionsByInstanceId: { [source]: SPINE },
    });
    const [route] = startInstallRepairDevelopments(current, candidates);
    expect(route?.actionIds).toEqual([repair.actionId]);
    expect(route?.value! > 0).toBe(funded);
    const decision = chooseAiAction(current);
    expect(decision.fallbackUsed || decision.timeoutUsed).toBe(false);
    if (!funded) expect(decision.actionId).not.toBe(repair.actionId);
    const fixed = apply(f.state, repair);
    expect(fixed.cardInstances[source]!.maintenance).not.toBe(true);
    expect(fixed.runner.credits).toBe(f.state.runner.credits - price(repair));
    assertReplay(f.state, fixed);
  },
);
