import { afterEach, expect, it } from "vitest";
import { applyAction, getPlayerView } from "@netgrid/engine";
import {
  fixture,
  offer,
  apply,
  choose,
  assertReplay,
  corpDeck,
  runnerDeck,
} from "../../../../../tests/chrysalid-matrix/little-blinking-light/fixture";
import { buildAiDecisionInput } from "../../runtime/ai-decision-input";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import { resetResidentPlanPortfolioMemory } from "../../plans/resident-plan-portfolio-memory";
import { buildActionCardSemanticProfilesByDefinitionId } from "../../actions/action-card-semantic-profiles";
import type { GameState, Side } from "@netgrid/shared";
import { removeFromAllZones } from "../../../../engine/src/game/state/zone-mutation";
import { toRunnerTurnFromCorpMain } from "../../../../engine/src/test-fixtures/mechanic-smoke-fixtures";

afterEach(resetResidentPlanPortfolioMemory);
function decide(state: GameState, side: Side) {
  const deck = side === "corp" ? corpDeck : runnerDeck;
  const input = buildAiDecisionInput(state, side, {
    difficulty: "hard",
    ownDeckSnapshot: {
      deckSnapshotId: deck.id,
      side,
      cards: deck.cards.map((c) => ({ cardId: c.id, quantity: c.quantity })),
    },
  });
  const decision = chooseAiAction(input);
  expect(decision.fallbackUsed || decision.timeoutUsed).toBe(false);
  const plan = decision.decisionDebug!.planFirstDecision!;
  expect(plan.route).toMatchObject({
    actionId: decision.actionId,
    stateVersion: state.stateVersion,
    planInstanceId: plan.selectedStep!.planInstanceId,
    stepId: plan.selectedStep!.stepId,
  });
  const result = applyAction(state, {
    matchId: state.matchId,
    side,
    actionId: decision.actionId!,
    clientKnownStateVersion: state.stateVersion,
    ...(decision.selectedChoices
      ? { selectedChoices: decision.selectedChoices }
      : {}),
  });
  if (!result.ok) throw Error(JSON.stringify(result.error));
  return { input, decision, plan, state: result.state };
}

it.each([false, true])(
  "binds the Defense target from current public utility, with Raptor already depleted = %s",
  (inactive) => {
    const f = fixture([266, 226]);
    const raptor = f.state.runner.rig.programs.find(
      (id) => f.state.cardInstances[id]!.definitionId === 266,
    )!;
    const codecracker = f.state.runner.rig.programs.find(
      (id) => f.state.cardInstances[id]!.definitionId === 226,
    )!;
    if (inactive)
      f.state.cardInstances[raptor]!.counters = { breaker_strength_penalty: 2 };
    const s = apply(f.state, offer(f.state, "runner", "continue_run"));
    const result = decide(s, "corp");
    expect(result.plan.selectedPlan?.moduleId).toBe("corp.defend_servers");
    const target = inactive ? codecracker : raptor;
    const other = inactive ? raptor : codecracker;
    const option = s.pendingChoice!.options.find((entry) => entry.value === target);
    expect(option).toBeDefined();
    const targetRef = s.cardInstances[target]!.publicInstallation;
    expect(targetRef).toBeDefined();
    expect(targetRef).not.toBe(target);
    const expectedOptionId = `card_${targetRef}`;
    const publicOption = result.input.playerView.pendingChoice?.options.find(
      (entry) => entry.id === expectedOptionId,
    );
    expect(publicOption).toMatchObject({ value: targetRef });
    expect(result.decision.selectedChoices?.selectedOptionIds).toEqual([
      expectedOptionId,
    ]);
    expect(
      result.state.cardInstances[target]!.counters?.breaker_strength_penalty,
    ).toBe(1);
    expect(
      result.state.cardInstances[other]!.counters?.breaker_strength_penalty ?? 0,
    ).toBe(s.cardInstances[other]!.counters?.breaker_strength_penalty ?? 0);
    expect(result.state.pendingChoice).toBeUndefined();
    expect(result.state.activeSide).toBe("runner");
    assertReplay(s, result.state);
    expect(
      buildActionCardSemanticProfilesByDefinitionId()[1027]!.functionalEffects,
    ).toContainEqual(
      expect.objectContaining({
        kind: "persistent_counter_effect",
        amount: 1,
        target: "corp_ice.icebreaker_strength_penalty",
      }),
    );
  },
);

it("installs the defense plan head and pays the native rez before the targeted reaction", () => {
  const f = fixture([]);
  let s = f.beforeInstall;
  for (const id of [...s.corp.hq]) {
    if (id === f.ice) continue;
    removeFromAllZones(s, id);
    s.corp.rd.push(id);
    Object.assign(s.cardInstances[id]!, {
      zone: { side: "corp", zone: "rd" },
      faceup: false,
    });
  }
  s.corp.credits = 4;
  const before = structuredClone(s);
  const install = decide(s, "corp");
  const installAction = install.input.legalActions.find(
    (a) => a.actionId === install.decision.actionId,
  )!;
  expect(installAction).toMatchObject({ type: "install_card", source: f.ice });
  expect(install.plan.selectedPlan?.moduleId).toBe("corp.defend_servers");
  const serverId = installAction.payload!.serverId;
  s = toRunnerTurnFromCorpMain(install.state);
  s = apply(
    s,
    offer(s, "runner", "start_run", (a) => a.payload?.serverId === serverId),
  );
  const rez = decide(s, "corp");
  expect(
    rez.input.legalActions.find((a) => a.actionId === rez.decision.actionId),
  ).toMatchObject({ type: "rez_ice", source: f.ice });
  expect(rez.plan.selectedPlan?.moduleId).toBe("corp.defend_servers");
  expect(rez.state.cardInstances[f.ice]!.rezzed).toBe(true);
  expect(rez.state.corp.credits).toBe(s.corp.credits - 4);
  assertReplay(before, rez.state);
});

it("executes native decisions for the entire still-unbroken encounter packet", () => {
  const f = fixture([266, 226]);
  let s = f.state;
  let decisions = 0;
  while (s.run?.phase === "encounter_ice" && decisions < 12) {
    s = decide(s, s.pendingChoice?.side ?? s.activeSide).state;
    decisions++;
  }
  expect(decisions).toBeGreaterThan(0);
  expect(decisions).toBeLessThan(12);
  expect(s.pendingChoice).toBeUndefined();
  expect(s.run?.phase).not.toBe("encounter_ice");
  assertReplay(f.state, s);
});

it("uses the Engine's reduced strength in the next native Runner break decision", () => {
  const f = fixture([266]);
  const target = f.state.runner.rig.programs[0]!;
  let s = apply(f.state, offer(f.state, "runner", "continue_run"));
  s = choose(s, target);
  expect(
    getPlayerView(s, "runner").own.rig!.find((c) => c.instanceId === target)
      ?.strength,
  ).toBe(0);
  const before = structuredClone(s);
  const first = decide(s, "runner");
  expect(first.plan.selectedPlan?.moduleId).toBe("runner.convert_run_window");
  expect(
    first.input.legalActions.find((a) => a.actionId === first.decision.actionId)
      ?.type,
  ).toBe("pump_breaker");
  s = first.state;
  const second = decide(s, "runner");
  expect(
    second.input.legalActions.find(
      (a) => a.actionId === second.decision.actionId,
    )?.type,
  ).toBe("break_subroutine");
  expect(second.state.run!.brokenSubroutineIndexes).toContain(1);
  assertReplay(before, second.state);
});
