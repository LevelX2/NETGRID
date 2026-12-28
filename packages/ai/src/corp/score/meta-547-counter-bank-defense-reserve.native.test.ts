import { hasActiveCentralStop } from "../defense/central-installment-budget";
import { removeFromAllZones } from "../../../../engine/src/game/state/zone-mutation";
import { getLegalActions } from "@netgrid/engine";
import { printedRez } from "../../test-fixtures/printed-card.test-support";
import { apply, toRunnerTurnFromCorpMain } from "../../../../engine/src/test-fixtures/mechanic-smoke-fixtures";
import { afterEach, describe, expect, it } from "vitest";
import { resetResidentPlanPortfolioMemory } from "../../plans/resident-plan-portfolio-memory";
import { buildAiDecisionInput } from "../../runtime/ai-decision-input";
import { actionClickCost, actionCreditCost } from "../../runtime/action-cost";
import { corpFundedCentralProtectionReserve } from "../defense/corp-server-protection-reserve";
import {
  scoreCheckpoint,
  scoreCheckpointDecision,
  applyScoreCheckpointDecision,
  expectScoreCheckpointReplay,
} from "./score-checkpoint.native.test-support";

afterEach(resetResidentPlanPortfolioMemory);

describe("counter-bank preparation preserves current Defense funding", () => {
  it.each([265, 275])(
    "preserves the actual funded bank/score head D%s",
    (decisionNumber) => {
      const { state, input } = scoreCheckpoint(
        `cp-meta-547-r1-g1-d${decisionNumber}`,
      );
      const banks = input.playerView.servers
        .flatMap((s) => s.root)
        .filter(
          (card) =>
            card.counterBankPreparationQuote?.sourceCardId === card.instanceId,
        );
      expect(banks.length).toBeGreaterThan(0);
      const counters = banks.map(
        (card) => card.counterBankPreparationQuote!.advancementCounters,
      );
      if (decisionNumber === 265)
        expect(counters.every((n) => n === 0)).toBe(true);
      else expect(Math.max(...counters)).toBeGreaterThan(0);
      const reserve = corpFundedCentralProtectionReserve(input);
      const { decision, action, root } = scoreCheckpointDecision(input);
      expect(action.type).toBe("install_card");
      const agenda = input.playerView.own.gripOrHq.find(
        (c) => c.instanceId === action.source,
      )!;
      expect(agenda.type).toBe("agenda");
      expect(root.moduleId).toBe("corp.score_agenda");
      const installed = applyScoreCheckpointDecision(state, decision);
      expect(installed.corp.credits).toBe(
        state.corp.credits - actionCreditCost(action),
      );
      expect(installed.corp.clicks).toBe(
        state.corp.clicks - actionClickCost(action),
      );
      expect(installed.corp.credits).toBeGreaterThanOrEqual(reserve);
      expect(installed.corp.servers.flatMap((s) => s.root)).toContain(
        agenda.instanceId,
      );
      for (const bank of banks)
        expect(
          installed.cardInstances[bank.instanceId]!.advancementCounters,
        ).toBe(state.cardInstances[bank.instanceId]!.advancementCounters);
      expectScoreCheckpointReplay(state, installed);
    },
  );

  it.each([true, false])("routes the bank payout with an active R&D stop = %s", (active) => {
    const { state, input } = scoreCheckpoint("cp-meta-547-r1-g5-d315", {
      modify(board) {
        if (active) return;
        const rd = board.corp.servers.find((s) => s.id === "rd")!;
        // Leave Fire Wall as the only possible stop in the unfunded case.
        for (const id of [...rd.ice]) {
          if (!board.cardInstances[id]!.rezzed) continue;
          removeFromAllZones(board, id);
          board.corp.archives.push(id);
          board.cardInstances[id]!.zone = { side: "corp", zone: "archives" };
          board.cardInstances[id]!.rezzed = false;
        }
      },
    });
    expect(hasActiveCentralStop(input, "rd")).toBe(active);
    const { decision, action, root, executor, plan } = scoreCheckpointDecision(input);
    const bank = input.playerView.servers
      .flatMap((s) => s.root)
      .find((c) => c.instanceId === action.source)!;
    expect(bank.counterBankPreparationQuote).toBeDefined();
    expect(bank.definitionId).toBe(559);
    if (active) {
      expect(root.moduleId).toBe("corp.score_agenda");
      expect(executor.instanceId).toBe(root.instanceId);
    } else {
      expect(root.moduleId).toBe("corp.defend_servers");
      expect(executor.moduleId).toBe("corp.economy");
      expect(executor.parentInstanceId).toBe(root.instanceId);
    }
    expect(action).toMatchObject({
      type: "activated_card_ability",
      payload: {
        cardImplementationAdvancementCounterCost: 1,
        gainCreditsAmount: 1,
      },
    });
    expect(actionClickCost(action)).toBe(0);
    const after = applyScoreCheckpointDecision(state, decision);
    expect(after.corp.credits).toBe(
      state.corp.credits + 1,
    );
    expect(after.cardInstances[bank.instanceId]!.advancementCounters).toBe(
      bank.advancementCounters! - 1,
    );
    const next = buildAiDecisionInput(after, "corp", {
      ownDeckSnapshot: input.ownDeckSnapshot!,
      difficulty: input.difficulty,
      profileId: input.profileId,
    });
    const newlyFunded = next.playerView.servers
      .filter((s) => s.id === "hq" || s.id === "rd")
      .flatMap((s) => s.ice)
      .filter((ice) => {
        const quote = ice.effectiveRezCostQuote;
        return (
          !ice.rezzed &&
          quote?.complete &&
          quote.finalCredits > state.corp.credits &&
          quote.finalCredits <= after.corp.credits
        );
      });
    expect(newlyFunded.length).toBeGreaterThan(0);
    for (const ice of newlyFunded)
      expect(ice.effectiveRezCostQuote?.expiresAtStateVersion).toBe(
        after.stateVersion,
      );
    // Independent printed Fire Wall price and actual native Rez at R&D.
    const fireWall = newlyFunded.find((ice) => ice.definitionId === 457)!;
    if (!active)
      expect(plan.selectedStep?.needId).toBe(
        `terminal-central-rez-reserve:rd:${fireWall.instanceId}`,
      );
    const cost = printedRez(457);
    const quote = fireWall.effectiveRezCostQuote;
    if (!quote?.complete) throw Error("Missing funded native Rez quote");
    expect(quote.finalCredits).toBe(cost);
    const approach = (s: typeof state) => apply(
      toRunnerTurnFromCorpMain(s), "runner",
      (a) => a.type === "start_run" && a.payload?.serverId === "rd",
    );
    const unfunded = approach(state);
    expect(getLegalActions(unfunded, "corp").some(
      (a) => a.type === "rez_ice" && a.source === fireWall.instanceId,
    )).toBe(false);
    const funded = approach(after);
    const rezzed = apply(funded, "corp",
      (a) => a.type === "rez_ice" && a.source === fireWall.instanceId,
    );
    expect(rezzed.cardInstances[fireWall.instanceId]!.rezzed).toBe(true);
    expect(rezzed.corp.credits).toBe(funded.corp.credits - cost);
    expectScoreCheckpointReplay(state, rezzed);
  });

  it("does not immediately spend the funded fifth credit buying the same counter back", () => {
    const { state, input } = scoreCheckpoint("cp-meta-547-r1-g5-d316");
    const bank = input.playerView.servers
      .flatMap((s) => s.root)
      .find(
        (c) => c.counterBankPreparationQuote?.sourceCardId === c.instanceId,
      )!;
    expect(bank.counterBankPreparationQuote!.advancementCounters).toBe(0);
    const fundedCentralIce = input.playerView.servers
      .filter((s) => s.id === "hq" || s.id === "rd")
      .flatMap((s) => s.ice)
      .flatMap((ice) => {
        const quote = ice.effectiveRezCostQuote;
        return !ice.rezzed &&
          quote?.complete &&
          quote.finalCredits === input.playerView.own.credits
          ? [{ ice, credits: quote.finalCredits }]
          : [];
      });
    expect(fundedCentralIce.length).toBeGreaterThan(0);
    const repurchases = input.legalActions.filter(
      (a) => a.type === "advance_card" && a.source === bank.instanceId,
    );
    expect(repurchases.length).toBeGreaterThan(0);
    for (const purchase of repurchases)
      expect(
        input.playerView.own.credits - actionCreditCost(purchase),
      ).toBeLessThan(fundedCentralIce[0]!.credits);
    const { decision, action, root } = scoreCheckpointDecision(input);
    expect(repurchases.some((a) => a.actionId === action.actionId)).toBe(false);
    expect(action.type).toBe("install_card");
    expect(
      input.playerView.own.gripOrHq.find((c) => c.instanceId === action.source)
        ?.type,
    ).toBe("agenda");
    expect(root.moduleId).toBe("corp.score_agenda");
    const after = applyScoreCheckpointDecision(state, decision);
    expect(after.corp.credits).toBeGreaterThanOrEqual(
      fundedCentralIce[0]!.credits,
    );
    expect(after.corp.servers.flatMap((s) => s.root)).toContain(action.source);
    expectScoreCheckpointReplay(state, after);
  });
});
