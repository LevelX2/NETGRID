import { planInstanceIdForProposal } from "../plans/plan-instance";
import { readFileSync } from "node:fs";
import { afterEach, describe, expect, it } from "vitest";
import type { AiDecisionInputWithDeckCapabilities } from "./ai-decision-input";
import { chooseAiAction } from "../ai-runtime-public-entrypoints";
import {
  resetResidentPlanPortfolioMemory,
  residentPlanPortfolioSnapshot,
} from "../plans/resident-plan-portfolio-memory";
import { buildAiDecisionInputDto } from "../input-dto";
import { corpServerProtectionClaims } from "../corp/defense/corp-server-protection-reserve";
import { PlanResolutionFailure } from "../plans/plan-resolution-failure";
import {
  currentCorpHostedBankCycleQuotes,
  corpHostedBankCycleForParentFunding,
} from "../corp/economy/hosted-credit-bank-cycle";
import { buildActionSemanticCandidates } from "../action-semantic-candidate";
import { corpVisibleCardEconomyWithdrawals } from "../corp/economy/economy-signals";
import { restoreResidentPlanPortfolioMemorySnapshot } from "../plans/resident-plan-portfolio-memory";
import { restoreStrategicIntentMemorySnapshot } from "../strategic-intent-memory";
import type {
  CorpEconomyParentFundingSignal,
  EconomyState,
} from "../corp/economy/economy-types";

type StoredBankInput = Omit<
  AiDecisionInputWithDeckCapabilities,
  "legalActions"
> & {
  legalActions: unknown;
};

function restoreBankInput(
  stored: StoredBankInput,
): AiDecisionInputWithDeckCapabilities {
  if (
    stored.legalActions !== "copy:playerView.legalActions" ||
    !Array.isArray(stored.playerView?.legalActions)
  )
    throw new Error(
      "SP-456: invalid legalActions reference or missing playerView.legalActions",
    );
  // Each test may edit nested quotes without changing its view or the captured source.
  return {
    ...structuredClone(stored),
    legalActions: structuredClone(stored.playerView.legalActions),
  };
}

function readBankCycle() {
  const file = JSON.parse(
    readFileSync(
      new URL(
        "../../../../data/scenarios/ai-decision-checkpoints/cp-meta-472-sp456-bank-cycle.json",
        import.meta.url,
      ),
      "utf8",
    ),
  );
  if (
    file.encoding !== "netgrid-bank-cycle-compact-v1" ||
    file.checkpoint?.schemaVersion !==
      "netgrid-bank-cycle-side-safe-regression-v1"
  )
    throw new Error("SP-456: invalid bank cycle fixture format");
  return file.checkpoint as {
    beforeInput: StoredBankInput;
    boundaries: Array<{
      name: string;
      input: StoredBankInput;
      expectedAction: string;
    }>;
    scoreParentSignal: CorpEconomyParentFundingSignal;
    defenseParentSignal: CorpEconomyParentFundingSignal;
    steps: Array<{
      input: StoredBankInput;
      expected: { actionId: string };
    }>;
  };
}

const bankCycle = readBankCycle();
function checkpoint() {
  const {
    beforeInput,
    steps,
    boundaries,
    scoreParentSignal,
    defenseParentSignal,
  } = bankCycle;
  return {
    beforeInput,
    steps,
    boundaries,
    scoreParentSignal: structuredClone(scoreParentSignal),
    defenseParentSignal: structuredClone(defenseParentSignal),
  };
}

describe("SP-456 compact bank cycle fixture", () => {
  it("isolates nested action edits from the view and other reads", () => {
    const stored = bankCycle.steps[0]!.input;
    const input = restoreBankInput(stored);
    const id = input.legalActions[0]!.actionId;
    input.legalActions[0]!.actionId = "changed";
    expect(input.playerView.legalActions[0]!.actionId).toBe(id);
    input.playerView.legalActions[0]!.actionId = "changed";
    expect(restoreBankInput(stored).legalActions[0]!.actionId).toBe(id);
  });
  it("rejects unknown references and missing action data", () => {
    const stored = bankCycle.beforeInput;
    expect(() =>
      restoreBankInput({ ...stored, legalActions: undefined }),
    ).toThrow("SP-456");
    const broken = structuredClone(stored);
    Reflect.deleteProperty(broken.playerView, "legalActions");
    expect(() => restoreBankInput(broken)).toThrow("SP-456");
  });
});

afterEach(resetResidentPlanPortfolioMemory);
function currentCashoutCheckpoint() {
  return JSON.parse(
    readFileSync(
      new URL(
        "../../../../data/scenarios/ai-decision-checkpoints/cp-meta-472-sp456-unbound-bank-cashout.json",
        import.meta.url,
      ),
      "utf8",
    ),
  ) as {
    input: AiDecisionInputWithDeckCapabilities;
    validation: Record<string, boolean>;
    runtime: {
      strategicIntent: Parameters<
        typeof restoreStrategicIntentMemorySnapshot
      >[1];
      residentPlanPortfolio: Parameters<
        typeof restoreResidentPlanPortfolioMemorySnapshot
      >[1];
    };
  };
}

function currentWithdrawalSignals(input: AiDecisionInputWithDeckCapabilities) {
  return corpVisibleCardEconomyWithdrawals(
    input,
    buildActionSemanticCandidates({
      legalActions: input.legalActions,
      observerSide: "corp",
      stateVersion: input.playerView.stateVersion,
    }),
  );
}

describe("SP-456 exact current all-pool withdrawal at R6 G1/D200", () => {
  it("selects the native fifteen-credit cashout through the existing Economy plan, step and route", () => {
    const cp = currentCashoutCheckpoint();
    expect(Object.values(cp.validation).every(Boolean)).toBe(true);
    restoreStrategicIntentMemorySnapshot(
      cp.input,
      cp.runtime.strategicIntent,
      cp.input.ownDeckSnapshot!.deckSnapshotId,
    );
    restoreResidentPlanPortfolioMemorySnapshot(
      cp.input,
      cp.runtime.residentPlanPortfolio,
    );
    const cashout = cp.input.legalActions.find(
      (action) => action.payload?.hostedCreditTakeMode === "all",
    )!;
    const decision = chooseAiAction(cp.input, {
      persistTacticalPlanMemory: false,
    });
    expect(decision.actionId).toBe(cashout.actionId);
    expect(decision.decisionDebug?.fallbackUsed).toBe(false);
    const plan = decision.decisionDebug?.planFirstDecision;
    expect(plan?.rootPlanInstanceId).toBe(
      planInstanceIdForProposal({
        moduleId: "corp.economy",
        dedupeKey: `economy-visible-card-payout:${cashout.source}`,
      }),
    );
    expect(plan?.priority?.effectiveClass).toBe("P4");
    expect(plan?.selectedStep?.planInstanceId).toBe(plan?.rootPlanInstanceId);
    expect(plan?.route).toMatchObject({
      planInstanceId: plan?.rootPlanInstanceId,
      stepId: plan?.selectedStep?.stepId,
      actionId: cashout.actionId,
      actionType: "activated_card_ability",
      semanticActionType: "economy.gain_credit",
      stateVersion: cp.input.playerView.stateVersion,
    });
    expect(currentWithdrawalSignals(cp.input)[0]?.conversion).toMatchObject({
      grossLiquidCreditGain: 15,
      netLiquidCreditGain: 15,
      payoutMode: "all_available",
      hostedCreditTakeMode: "all",
    });
    expect(currentWithdrawalSignals(buildAiDecisionInputDto(cp.input))).toEqual(
      currentWithdrawalSignals(cp.input),
    );
  });

  it("rejects an all-pool payout that disagrees with the currently visible bank", () => {
    const input = currentCashoutCheckpoint().input;
    const cashout = input.legalActions.find(
      (action) => action.payload?.hostedCreditTakeMode === "all",
    )!;
    const source = input.playerView.servers
      .flatMap((server) => server.root)
      .find((card) => card.instanceId === cashout.source)!;
    source.counters!.bit = 14;
    expect(currentWithdrawalSignals(input)).toEqual([]);
  });
});

describe("SP-456 actual Engine bank cycle through the normal Corp chooser", () => {
  it.each(["before", "two_click_unrezzed"])(
    "allows the bound Score preparation with the central stop still funded at %s",
    (name) => {
      const cp = checkpoint();
      const input = restoreBankInput(
        name === "before"
          ? cp.beforeInput
          : cp.boundaries.find((boundary) => boundary.name === name)!.input,
      );
      const decision = chooseAiAction(input);
      const action = input.legalActions.find(
        (candidate) => candidate.actionId === decision.actionId,
      )!;
      const { claims } = corpServerProtectionClaims(input);
      expect(claims).toContainEqual(
        expect.objectContaining({ serverId: "rd", credits: 1, terminal: true }),
      );
      expect(action).toMatchObject({
        type: "install_card",
        costs: [{ clicks: 1, credits: 1 }],
        payload: { serverId: "r2", placement: "ice" },
      });
      expect(input.playerView.own.credits - 1).toBeGreaterThanOrEqual(1);
      expect(decision.decisionDebug?.fallbackUsed).toBe(false);
      expect(
        decision.decisionDebug?.planFirstDecision?.selectedStep?.needId,
      ).toMatch(/^score-protection:.*:r2$/);
    },
  );
  it("revalidates the captured bank phases against their actual Score and Defense funding budgets", () => {
    const cp = checkpoint();
    for (const [index, stored] of cp.steps.entries()) {
      const step = {
        expected: stored.expected,
        input: restoreBankInput(stored.input),
      };
      const candidates = buildActionSemanticCandidates({
        legalActions: step.input.legalActions,
        observerSide: "corp",
        stateVersion: step.input.playerView.stateVersion,
      });
      if (index === 0) {
        const decision = chooseAiAction(step.input);
        const funding = residentPlanPortfolioSnapshot(step.input)!
          .instances.filter((instance) => instance.moduleId === "corp.economy")
          .map((instance) => (instance.moduleState as EconomyState).signal)
          .filter(
            (signal): signal is CorpEconomyParentFundingSignal =>
              signal.kind === "parent_funding",
          );
        const source = step.input.playerView.own.gripOrHq.find(
          (card) => card.definitionId === 415,
        );
        expect(source).toBeDefined();
        const short = funding.find((signal) =>
          signal.parentNeedId?.endsWith(source!.instanceId + ":r1"),
        )!;
        // The current one-credit need has an earlier basic conversion; the
        // historical longer sibling is no longer an admitted live parent.
        expect(short.gap).toBe(1);
        expect(
          corpHostedBankCycleForParentFunding(
            step.input,
            buildActionSemanticCandidates({
              legalActions: step.input.legalActions,
              observerSide: "corp",
              stateVersion: step.input.playerView.stateVersion,
            }),
            short,
          ),
        ).toBeUndefined();
        expect(decision.decisionDebug?.fallbackUsed).toBe(false);
      }
      if (index < 3) {
        const quote = corpHostedBankCycleForParentFunding(
          step.input,
          candidates,
          index === 0 ? cp.scoreParentSignal : cp.defenseParentSignal,
        );
        expect(quote).toMatchObject({
          actionId: step.expected.actionId,
          stateVersion: step.input.playerView.stateVersion,
          currentCredits: step.input.playerView.own.credits,
          currentClicks: step.input.playerView.own.clicks,
        });
        expect(quote!.netLiquidCreditGain).toBeGreaterThan(
          quote!.baselineLiquidCreditGain,
        );
      } else {
        const cashout = corpVisibleCardEconomyWithdrawals(
          step.input,
          candidates,
        ).find((signal) => signal.actionIds.includes(step.expected.actionId));
        expect(cashout?.conversion).toMatchObject({
          hostedCreditTakeMode: "all",
          grossLiquidCreditGain: 6,
          netLiquidCreditGain: 6,
        });
      }
    }
  });
  it("keeps the exact current root-rez quote across the side-safe DTO boundary", () => {
    const input = restoreBankInput(checkpoint().steps[0]!.input);
    const before = currentCorpHostedBankCycleQuotes(input);
    expect(before).toHaveLength(1);
    const dto = buildAiDecisionInputDto(input);
    expect(currentCorpHostedBankCycleQuotes(dto)).toEqual(before);
    expect(
      dto.legalActions.find((a) => a.actionId === before[0]!.actionId)?.payload
        ?.rootRez,
    ).toBe(true);
  });
  for (const name of [
    "unaffordable_rez",
    "one_click_load_unknown",
    "another_income_available",
  ])
    it("keeps the Engine-proved alternative at " + name, () => {
      const boundary = checkpoint().boundaries.find((b) => b.name === name)!;
      const decision = chooseAiAction(restoreBankInput(boundary.input));
      expect(decision.actionId).toBe(boundary.expectedAction);
      expect(decision.decisionDebug?.fallbackUsed).toBe(false);
    });
  it("does not reload a bank for a Score parent already funded by its current cashout", () => {
    const cp = checkpoint(),
      input = restoreBankInput(
        cp.boundaries.find((b) => b.name === "loaded_bank_two_clicks")!.input,
      );
    const candidates = buildActionSemanticCandidates({
      legalActions: input.legalActions,
      observerSide: "corp",
      stateVersion: input.playerView.stateVersion,
    });
    expect(
      currentCorpHostedBankCycleQuotes(input)[0]!.currentHostedCredits,
    ).toBe(cp.scoreParentSignal.gap);
    expect(
      corpHostedBankCycleForParentFunding(
        input,
        candidates,
        cp.scoreParentSignal,
      ),
    ).toBeUndefined();
  });
  it("does not consume all remaining clicks for an uninstalled ICE reserve", () => {
    const cp = checkpoint(),
      input = restoreBankInput(cp.steps[1]!.input);
    const candidates = buildActionSemanticCandidates({
      legalActions: input.legalActions,
      observerSide: "corp",
      stateVersion: input.playerView.stateVersion,
    });
    expect(
      corpHostedBankCycleForParentFunding(
        input,
        candidates,
        cp.defenseParentSignal,
      ),
    ).toBeDefined();
    cp.defenseParentSignal.incrementalDefenseReserve!.iceInstanceId =
      input.playerView.own.gripOrHq.find((c) => c.type === "ice")!.instanceId;
    expect(
      corpHostedBankCycleForParentFunding(
        input,
        candidates,
        cp.defenseParentSignal,
      ),
    ).toBeUndefined();
  });
  for (const field of [
    "stateVersion",
    "sourceServerId",
    "currentHostedCredits",
    "loadAbilityId",
    "setupCreditCost",
  ] as const)
    it("fails closed on inconsistent " + field, () => {
      const input = restoreBankInput(checkpoint().steps[0]!.input);
      const action = input.legalActions.find(
        (a) => a.payload?.hostedCreditBankCycleQuoteJson,
      )!;
      const quote = JSON.parse(
        String(action.payload!.hostedCreditBankCycleQuoteJson),
      );
      quote[field] =
        typeof quote[field] === "number" ? quote[field] + 1 : "invalid:binding";
      action.payload!.hostedCreditBankCycleQuoteJson = JSON.stringify(quote);
      expect(() => currentCorpHostedBankCycleQuotes(input)).toThrow(
        PlanResolutionFailure,
      );
    });
});
