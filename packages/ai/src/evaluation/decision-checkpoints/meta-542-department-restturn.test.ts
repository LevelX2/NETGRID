import { readCompactReplay } from "../../test-fixtures/compact-input.test-support";
import { afterEach, describe, it, expect, vi } from "vitest";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import {
  resetResidentPlanPortfolioMemory,
  residentPlanPortfolioSnapshot,
} from "../../plans/resident-plan-portfolio-memory";
import type { EconomyState } from "../../corp/economy/economy-types";
import type { CorpScoreProjectSignal } from "../../plans/corp-score-contracts";
import {
  restoreAiRuntimeCheckpoint,
  type AiRuntimeCheckpointV1,
} from "./runtime-checkpoint";
import type { AiDecisionInputWithDeckCapabilities } from "../../runtime/ai-decision-input";
import { buildActionSemanticCandidates } from "../../action-semantic-candidate";
import { visibleSourceDefinitionsByInstanceId } from "../../runtime/visible-source-definitions";
import { buildActionCardSemanticProfilesByDefinitionId } from "../../actions/action-card-semantic-profiles";
import * as discovery from "../../corp/economy/economy-discovery";
import * as defenseWindow from "../../corp/defense/corp-funded-continuation-window";
import { expectCurrentPlanBinding } from "../../test-fixtures/current-plan-binding.test-support";

type Capture = {
  input: AiDecisionInputWithDeckCapabilities;
  runtime: AiRuntimeCheckpointV1;
};
function capture(game: number, d: number): Capture {
  return namedCapture(`cp-meta-542-before-g${game}-d${d}-department.json`);
}
function namedCapture(name: string): Capture {
  return readCompactReplay(
    new URL(
      `../../../../../data/scenarios/ai-decision-checkpoints/${name}`,
      import.meta.url,
    ),
  );
}
function replay(game: number, d: number) {
  return replayCapture(capture(game, d));
}
function replayCapture(f: Capture, restore = true) {
  const viewBefore = structuredClone(f.input.playerView);
  if (restore) {
    resetResidentPlanPortfolioMemory();
    restoreAiRuntimeCheckpoint(
      f.input,
      f.input.ownDeckSnapshot!.deckSnapshotId,
      f.runtime,
    );
  }
  const decision = chooseAiAction(f.input);
  expect(decision.fallbackUsed).toBe(false);
  expect(decision.timeoutUsed).toBe(false);
  expect(f.input.playerView).toEqual(viewBefore);
  const selected = f.input.legalActions.find(
    (x) => x.actionId === decision.actionId,
  );
  if (!selected) throw new Error("Native current action missing");
  expect(selected.expiresAtStateVersion).toBe(f.input.playerView.stateVersion);
  const plan = decision.decisionDebug?.planFirstDecision;
  expect(plan?.route?.actionId).toBe(selected.actionId);
  expect(plan?.route?.stateVersion).toBe(f.input.playerView.stateVersion);
  expect(plan?.selectedStep?.planInstanceId).toBe(
    plan?.selectedPlan?.instanceId,
  );
  return { f, decision, selected, plan };
}
afterEach(() => vi.restoreAllMocks());
describe("SP-611 native Department rest-turn comparison", () => {
  it("finishes the begun native cycle with its current payout despite an already funded budget", () => {
    const first = replayCapture(
      namedCapture("cp-meta-542-cycle-payoff-d421.json"),
    );
    expect(first.selected.payload?.hostedCreditAddAmount).toBe(3);
    expect(
      first.plan?.portfolio.find(
        (instance) => instance.instanceId === first.plan?.rootPlanInstanceId,
      ),
    ).toMatchObject({
      moduleId: "corp.economy",
      dedupeKey: expect.stringContaining("economy-hosted-bank-cycle"),
    });
    const second = replayCapture(
      namedCapture("cp-meta-542-cycle-payoff-d422.json"),
      false,
    );
    expect(second.selected.payload?.hostedCreditTakeAmount).toBe(3);
    expect(second.plan?.selectedPlan?.moduleId).toBe("corp.economy");
    expect(
      second.plan?.portfolio.find(
        (instance) => instance.instanceId === second.plan?.rootPlanInstanceId,
      ),
    ).toMatchObject({
      moduleId: "corp.economy",
      dedupeKey: expect.stringContaining("economy-visible-card-payout"),
    });
    expect(second.f.input.playerView.own.credits).toBe(13);
    expect(second.f.input.playerView.own.clicks).toBe(1);
  });
  it.each([
    ["cp-meta-542-r1-g2-d370-cycle-entry.json"],
    ["cp-meta-542-r1-g2-d371-funding-boundary.json"],
  ])(
    "keeps the finite bank investment while the Remote proof is incomplete: %s",
    (name) => {
      const observed: Parameters<
        typeof discovery.buildCorpEconomySignals
      >[0][] = [];
      const original = discovery.buildCorpEconomySignals;
      vi.spyOn(discovery, "buildCorpEconomySignals").mockImplementation(
        (params) => {
          const result = original(params);
          observed.push(params);
          expect(
            result.some(
              (n) =>
                n.kind === "develop_campaign" && n.hostedCreditBankInvestment,
            ),
          ).toBe(true);
          return result;
        },
      );
      const { selected, plan } = replayCapture(namedCapture(name));
      expect(
        observed.some((p) =>
          p.remoteProjects.some(
            (r) => r.phase === "assessment_unknown" && r.need === undefined,
          ),
        ),
      ).toBe(true);
      expect(selected.payload?.hostedCreditAddAmount).toBe(3);
      expect(
        plan?.portfolio.find(
          (instance) => instance.instanceId === plan?.rootPlanInstanceId,
        ),
      ).toMatchObject({
        moduleId: "corp.economy",
        dedupeKey: expect.stringContaining("economy-hosted-bank-investment"),
      });
    },
  );
  it("uses an empty active bank instead of two unbound Basic credits", () => {
    const { f, selected, plan } = replayCapture(
      namedCapture("cp-meta-542-r1-g2-d421-idle-department.json"),
    );
    expect(f.input.playerView.stateVersion).toBe(420);
    expect(selected.payload?.hostedCreditAddAmount).toBe(3);
    expect(
      plan?.portfolio.find(
        (instance) => instance.instanceId === plan?.rootPlanInstanceId,
      ),
    ).toMatchObject({
      moduleId: "corp.economy",
      dedupeKey: expect.stringContaining("economy-hosted-bank-cycle"),
    });
    expect(
      JSON.parse(String(selected.payload!.hostedCreditBankCycleQuoteJson)),
    ).toMatchObject({
      currentHostedCredits: 0,
      currentClicks: 2,
      cashoutCredits: 3,
      extraLiquidCredits: 1,
    });
  });
  it("builds the finite future Score budget while the native Score route is still blocked", () => {
    const { f, selected, plan } = replayCapture(
      namedCapture("cp-meta-542-r1-g19-d179-parent-funding.json"),
    );
    expect(selected.payload?.hostedCreditAddAmount).toBe(3);
    expect(
      plan?.portfolio.find(
        (instance) => instance.instanceId === plan?.rootPlanInstanceId,
      ),
    ).toMatchObject({
      moduleId: "corp.economy",
      dedupeKey: expect.stringContaining("economy-hosted-bank-investment"),
    });
    expect(plan?.selectedPlan?.moduleId).toBe("corp.economy");
    const portfolio = residentPlanPortfolioSnapshot(f.input)!;
    const executor = portfolio.instances.find(
      (p) => p.instanceId === portfolio.executorInstanceId,
    )!;
    expect((executor.moduleState as EconomyState).signal).toMatchObject({
      hostedCreditBankInvestment: {
        targetCredits: 8,
        storedCredits: 0,
        additionalLoadExecutions: 1,
        canCarryAcrossTurn: false,
      },
    });
    const score = portfolio.instances.find((p) => {
      if (p.moduleId !== "corp.score_agenda") return false;
      const { signal } = p.moduleState as { signal: CorpScoreProjectSignal };
      return signal.agendaDefinitionId === 427 && signal.serverId === "r1";
    })!;
    expect(score.moduleState).toMatchObject({
      signal: {
        feasible: false,
        routeAssessment: "corp_score_protection_funding_gap",
      },
    });
  });
  it("continues the profitable current load with its Economy plan, step and route", () => {
    const { f, selected, plan } = replay(4, 441);
    expect(selected.payload?.hostedCreditAddAmount).toBe(3);
    expect(plan?.selectedPlan?.moduleId).toBe("corp.economy");
    expect(plan?.selectedPlan?.dedupeKey).toContain(
      "economy-hosted-bank-investment",
    );
    expect(f.input.playerView.stateVersion).toBe(440);
  });
  it("keeps the quoted complete unsafe-bank horizon inside the still-unfunded investment", () => {
    const original = discovery.buildCorpEconomySignals;
    const observed: ReturnType<typeof original>[] = [];
    vi.spyOn(discovery, "buildCorpEconomySignals").mockImplementation(
      (params) => {
        const result = original(params);
        observed.push(result);
        return result;
      },
    );
    replay(4, 441);
    const needs = observed.flat();
    expect(needs.some((n) => n.kind === "convert_visible_card_payout")).toBe(
      false,
    );
    const investment = needs.find(
      (n) => n.kind === "develop_campaign" && n.hostedCreditBankInvestment,
    );
    if (investment?.kind !== "develop_campaign")
      throw Error("Missing admitted bank investment");
    expect(investment.hostedCreditBankInvestment).toMatchObject({
      stateVersion: 440,
      storedCredits: 3,
      creditsPerLoad: 3,
      targetCredits: 15,
      additionalLoadExecutions: 1,
      canCarryAcrossTurn: false,
    });
    expect(investment.payback).toMatchObject({
      projectedCredits: 6,
      projectedNetCredits: 2,
      horizonTurns: 0,
    });
  });
  it("preserves the Defense-owned installation unlocked by an early payout", () => {
    const original = defenseWindow.corpFundedDefenseContinuationWindow;
    const observed: ReturnType<typeof original>[] = [];
    vi.spyOn(
      defenseWindow,
      "corpFundedDefenseContinuationWindow",
    ).mockImplementation((params) => {
      const result = original(params);
      observed.push(result);
      return result;
    });
    const { f, selected } = replay(2, 95);
    expect(selected.payload?.hostedCreditTakeAmount).toBe(3);
    const definitions = visibleSourceDefinitionsByInstanceId(
      f.input.playerView,
    );
    const installation = f.input.legalActions.find(
      (action) =>
        action.type === "install_card" &&
        definitions[action.source] === 444 &&
        action.payload?.serverId === "rd",
    );
    expect(installation).toBeDefined();
    expect(observed.flatMap((window) => window.actionIds)).toContain(
      installation?.actionId,
    );
  });
  it("uses the already funded protected Score installation at G4 D273", () => {
    const { f, decision } = replay(4, 273);
    const { action, root, plan } = expectCurrentPlanBinding(f.input, decision, {
      root: "corp.score_agenda",
    });
    const definitions = visibleSourceDefinitionsByInstanceId(
      f.input.playerView,
    );
    expect(definitions[action.source]).toBe(405);
    expect(action).toMatchObject({
      type: "install_card",
      costs: [{ clicks: 1 }],
      payload: { serverId: "r1" },
    });
    const project = (root.moduleState as { signal: CorpScoreProjectSignal })
      .signal;
    expect(project).toMatchObject({
      feasible: true,
      routeAssessment: "corp_engine_certified_mature_remote_score_install",
      fundingMilestone: {
        targetCredits: 5,
        observedCredits: 6,
        remainingGap: 0,
      },
      protectionNeed: {
        agendaInstallProtection: {
          actionId: action.actionId,
          observedAtStateVersion: f.input.playerView.stateVersion,
          assessment: {
            knowledge: "known",
            fundedProtection: true,
            preservesScoreCreditReserve: true,
          },
        },
      },
    });
    // The payout remains legal, but its r2 funding need is not a prerequisite
    // of the already protected, fully financed r1 Score route.
    expect(f.input.legalActions).toContainEqual(
      expect.objectContaining({
        type: "activated_card_ability",
        payload: expect.objectContaining({ hostedCreditTakeAmount: 3 }),
      }),
    );
    expect(plan.priority?.effectiveClass).toBe("P4");
  });
  it("keeps the terminal Score funding window at G29 D482", () => {
    const { selected, plan } = replay(29, 482);
    expect(selected.payload?.hostedCreditTakeAmount).toBe(3);
    expect(
      plan?.portfolio.find(
        (instance) => instance.instanceId === plan?.rootPlanInstanceId,
      )?.moduleId,
    ).toBe("corp.score_agenda");
    expect(plan?.priority?.effectiveClass).toBe("P1");
  });
  it("loads the bank once the quoted central route eliminates the extra install window at G15 D314", () => {
    const observed: ReturnType<
      typeof defenseWindow.corpFundedDefenseContinuationWindow
    >[] = [];
    const original = defenseWindow.corpFundedDefenseContinuationWindow;
    vi.spyOn(
      defenseWindow,
      "corpFundedDefenseContinuationWindow",
    ).mockImplementation((params) => {
      const result = original(params);
      observed.push(result);
      return result;
    });
    const { selected, plan } = replay(15, 314);
    expect(selected.payload?.hostedCreditAddAmount).toBe(3);
    expect(plan?.selectedPlan?.moduleId).toBe("corp.economy");
    expect(observed).toContainEqual({ actionIds: [], unknown: [] });
  });
  it("keeps missing Engine installation quotes explicitly unknown in the payout-window proof", () => {
    const { input } = capture(2, 95);
    for (const action of input.legalActions)
      if (action.type === "install_card" && action.payload?.placement === "ice")
        action.payload.postInstallRezQuoteComplete = false;
    const candidates = buildActionSemanticCandidates({
      legalActions: input.legalActions,
      observerSide: "corp",
      stateVersion: input.playerView.stateVersion,
      visibleSourceDefinitionsByInstanceId:
        visibleSourceDefinitionsByInstanceId(input.playerView),
      cardSemanticProfilesByDefinitionId:
        buildActionCardSemanticProfilesByDefinitionId(),
    });
    const window = defenseWindow.corpFundedDefenseContinuationWindow({
      input,
      candidates,
      centralAllocation: undefined,
      remoteProjects: [],
      scoreProjects: [],
      available: { credits: 8, clicks: 1, corpCreditGainDebt: 0 },
    });
    expect(window.actionIds).toEqual([]);
    expect(window.unknown.length).toBeGreaterThan(0);
  });
});
