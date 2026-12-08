import { evaluateRunnerRunTargets } from "../../runner-run-target-evaluation";
import { buildPlanningStateIdentity } from "../../plans/turn-planning-contracts";
import assert from "node:assert/strict";
import { afterEach, describe, expect, it } from "vitest";
import { getLegalActions } from "@netgrid/engine";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import { buildAiDecisionInputDto } from "../../input-dto";
import { reconstructBeliefState } from "../../belief-state";
import { residentPlanPortfolioSnapshot } from "../../plans/resident-plan-portfolio-memory";
import { persistentIncomeInstallRecovery } from "../../runner/hand-development/runner-persistent-install-evaluation";
import {
  applyMeta557Step,
  expectMeta557Replay,
  meta557Window,
  releaseMeta557Windows,
  restoreMeta557Window,
} from "./meta557-current-window.test-support";

afterEach(releaseMeta557Windows);

function incomeOffer(input: ReturnType<typeof meta557Window>["input"]) {
  const card = input.playerView.own.gripOrHq.find(
    (c) => c.definitionId === 257,
  );
  assert.ok(card);
  const action = input.legalActions.find(
    (a) =>
      a.type === "install_card" &&
      a.source === card.instanceId &&
      !a.payload?.runnerProgramTrashBeforeInstall,
  );
  assert.ok(action);
  const cost = action.costs.reduce((sum, c) => sum + (c.credits ?? 0), 0);
  return { card, action, cost };
}

describe("pairing 557 current preparation and post-install income", () => {
  it.each([
    [false, false],
    [false, true],
    [true, false],
    [true, true],
  ])(
    "executes current R&D preparation without stale funding, DTO=%s restored=%s",
    (dto, restored) => {
      const f = meta557Window("unowned-funded-liquidity"),
        initial = structuredClone(f.state);
      const input = dto
        ? { ...f.input, ...buildAiDecisionInputDto(f.input) }
        : f.input;
      const warm = restored ? restoreMeta557Window(input) : undefined;
      const before = JSON.stringify(input),
        result = chooseAiAction(input),
        pf = result.decisionDebug?.planFirstDecision;
      const action = input.legalActions.find(
        (a) => a.actionId === result.actionId,
      );
      assert.ok(action?.source);
      expect(result).toMatchObject({ fallbackUsed: false, timeoutUsed: false });
      expect(f.state.cardInstances[action.source]?.definitionId).toBe(298);
      expect(reconstructBeliefState(input).rndTopFreshness).toMatchObject({
        knownTopDefinitionId: 508,
        knownSequenceDefinitionIds: [508],
      });
      expect(pf?.selectedPlan).toMatchObject({
        moduleId: "runner.pressure_central",
        target: { kind: "server", id: "rd" },
      });
      expect(pf?.route).toMatchObject({
        actionId: action.actionId,
        stateVersion: f.state.stateVersion,
        planInstanceId: pf?.leafExecutorInstanceId,
      });
      expect(pf?.turnPlanning?.coverage).toMatchObject({
        status: "pass",
        coveragePercent: 100,
        missingActionCount: 0,
        conflictingActionCount: 0,
      });
      const portfolio = residentPlanPortfolioSnapshot(input);
      assert.ok(portfolio?.instances.length);
      expect(
        portfolio.instances.some(
          (i) =>
            i.parentNeedId === "run-support:central:hq" ||
            i.parentNeedId === "run-support:central:rd",
        ),
      ).toBe(false);
      if (warm) {
        expect(result.actionId).toBe(warm.actionId);
        expect(pf?.rootPlanInstanceId).toBe(
          warm.decisionDebug?.planFirstDecision?.rootPlanInstanceId,
        );
        expect(pf?.leafExecutorInstanceId).toBe(
          warm.decisionDebug?.planFirstDecision?.leafExecutorInstanceId,
        );
      }
      expect(JSON.stringify(input)).toBe(before);
      const next = applyMeta557Step(f.state, action, result.selectedChoices);
      expect(next.runner.grip).not.toContain(action.source);
      expect(next.runner.heap).toContain(action.source);
      expectMeta557Replay(initial, next);
    },
  );

  it.each(["install-income-order", "install-income-order-tight"] as const)(
    "prefers income to basic credits within explicit economy alternatives: %s",
    (kind) => {
      const f = meta557Window(kind),
        initial = structuredClone(f.state);
      const input = structuredClone(f.input);
      // Component comparison of income and basic credits. Full run competition
      // is covered below; these offers are all still current Engine actions.
      const runIds = new Set(
        evaluateRunnerRunTargets({ input }).map((t) => t.actionId),
      );
      input.legalActions = input.legalActions.filter(
        (a) => !runIds.has(a.actionId),
      );
      input.playerView.legalActions = input.legalActions;
      input.planningStateIdentity = buildPlanningStateIdentity(input);
      const { card, action, cost } = incomeOffer(input);
      expect(
        persistentIncomeInstallRecovery(
          input,
          card,
          action,
          cost,
          input.playerView.own.credits - cost,
        ),
      ).toMatchObject({ incomePerClick: 2, recoveryClicks: 2, creditGain: 4 });
      // Compare the income investment with credit preparation, independently
      // of another destination's already payable Run.
      input.legalActions = input.legalActions.filter(
        (a) =>
          a.type !== "start_run" &&
          !(a.type === "play_event" && a.payload?.serverId),
      );
      input.playerView.legalActions = input.legalActions;
      input.planningStateIdentity = buildPlanningStateIdentity(input);
      const warm = restoreMeta557Window(input),
        before = JSON.stringify(input);
      const result = chooseAiAction(input),
        pf = result.decisionDebug?.planFirstDecision;
      const selected = input.legalActions.find(
        (a) => a.actionId === result.actionId,
      );
      assert.ok(selected?.source);
      expect(selected.type).toBe("install_card");
      expect(["runner.develop_board_and_hand", "runner.credit_bank"]).toContain(
        pf?.selectedPlan?.moduleId,
      );
      expect(
        pf?.portfolio.find(
          (p) =>
            p.moduleId === "runner.develop_board_and_hand" &&
            p.target?.id === "257",
        ),
      ).toMatchObject({
        viability: "ready",
        phase: "execute",
        openNeedIds: [],
      });
      expect(result).toMatchObject({ fallbackUsed: false, timeoutUsed: false });
      expect(result.actionId).toBe(warm.actionId);
      expect(pf?.route).toMatchObject({
        actionId: result.actionId,
        stateVersion: f.state.stateVersion,
      });
      expect(JSON.stringify(input)).toBe(before);
      const next = applyMeta557Step(f.state, selected, result.selectedChoices);
      expect(next.runner.grip).not.toContain(selected.source);
      expect(next.cardInstances[selected.source]?.zone.zone).toBe("rig");
      expect(initial.runner.credits - next.runner.credits).toBe(
        selected.costs.reduce((sum, c) => sum + (c.credits ?? 0), 0),
      );
      expectMeta557Replay(initial, next);
    },
  );

  it("takes native already funded R&D before optional income installation", () => {
    const f = meta557Window("install-income-order"),
      initial = structuredClone(f.state);
    const result = chooseAiAction(f.input);
    const selected = f.input.legalActions.find(
      (a) => a.actionId === result.actionId,
    )!;
    const route = evaluateRunnerRunTargets({ input: f.input }).find(
      (t) => t.actionId === selected.actionId,
    )!;
    expect(selected).toMatchObject({
      type: "start_run",
      payload: { serverId: "rd" },
    });
    expect(route).toMatchObject({
      recommendation: "run_now",
      routeQuote: { fundingGap: 0 },
    });
    expect(route.creditsAfterRun).toBeGreaterThanOrEqual(0);
    const next = applyMeta557Step(f.state, selected, result.selectedChoices);
    expect(next.run?.attackedServerId).toBe("rd");
    expect(next.runner.grip).toContain(incomeOffer(f.input).card.instanceId);
    expectMeta557Replay(initial, next);
  });

  it.each(["install-income-order", "install-income-order-tight"] as const)(
    "executes conditional income only after the actual paid installation: %s",
    (kind) => {
      const f = meta557Window(kind),
        initial = structuredClone(f.state);
      const { card, action, cost } = incomeOffer(f.input);
      let state = applyMeta557Step(f.state, action);
      expect(state.runner.credits).toBe(initial.runner.credits - cost);
      for (let use = 0; use < 2; use++) {
        const gain = getLegalActions(state, "runner").find(
          (a) =>
            a.source === card.instanceId &&
            a.type === "activated_card_ability" &&
            a.payload?.gainCreditsAmount === 2,
        );
        assert.ok(gain);
        expect(gain.costs).toEqual([{ clicks: 1 }]);
        const credits = state.runner.credits,
          clicks = state.runner.clicks;
        state = applyMeta557Step(state, gain);
        expect(state.runner.credits).toBe(credits + 2);
        expect(state.runner.clicks).toBe(clicks - 1);
      }
      expect(state.runner.credits).toBe(initial.runner.credits - cost + 4);
      expectMeta557Replay(initial, state);
    },
  );

  describe("controlled recovery predicate counterfacts", () => {
    it.each([
      "last_click",
      "insufficient_mu",
      "stale_action",
      "missing_action",
      "tagged",
      "matchpoint",
      "already_has_income",
      "finite_bank",
    ])("does not treat conditional income as current cash: %s", (kind) => {
      const f = meta557Window("install-income-order");
      const { input } = f,
        { card, action, cost } = incomeOffer(input);
      const remaining = input.playerView.own.credits - cost;
      expect(
        persistentIncomeInstallRecovery(input, card, action, cost, remaining),
      ).toMatchObject({ incomePerClick: 2, creditGain: 4 });
      if (kind === "last_click") input.playerView.own.clicks = 1;
      if (kind === "insufficient_mu")
        input.playerView.own.memoryUsed = input.playerView.own.memoryLimit!;
      if (kind === "stale_action") action.expiresAtStateVersion--;
      if (kind === "missing_action")
        input.legalActions = input.legalActions.filter(
          (a) => a.actionId !== action.actionId,
        );
      if (kind === "tagged") input.playerView.own.tags = 1;
      if (kind === "matchpoint")
        input.playerView.own.agendaPoints =
          input.playerView.agendaPointsToWin - 1;
      if (kind === "already_has_income")
        input.playerView.own.rig!.push({
          ...card,
          instanceId: "controlled_installed_income",
        });
      if (kind === "finite_bank") card.definitionId = 390;
      expect(
        persistentIncomeInstallRecovery(input, card, action, cost, remaining),
      ).toBeUndefined();
    });
  });
});
