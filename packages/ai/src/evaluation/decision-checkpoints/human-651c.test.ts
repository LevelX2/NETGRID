import { planningCardByDefinitionId } from "@netgrid/cards/planning";
import { assessRunnerAccessTrashImpactFromPlanningCard } from "../../access/runner-access-trash-impact";
import { assessRunnerAccessTrashImpact } from "../../runner/run-window/runner-access-trash-impact";
import { evaluateRunnerRunTargets } from "../../runner-run-target-evaluation";
import { readFileSync } from "node:fs";
import { afterEach, expect, it } from "vitest";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import { buildAiDecisionInputDto } from "../../input-dto";
import { resetResidentPlanPortfolioMemory } from "../../plans/resident-plan-portfolio-memory";
import type { AiDecisionInputWithDeckCapabilities } from "../../runtime/ai-decision-input";
import { restoreAiRuntimeCheckpoint } from "./runtime-checkpoint";

afterEach(resetResidentPlanPortfolioMemory);

function decide(index: number) {
  const capture = JSON.parse(
    readFileSync(
      new URL(
        `../../../../../data/scenarios/ai-decision-checkpoints/cp-651c-d${index}.json`,
        import.meta.url,
      ),
      "utf8",
    ),
  );
  expect(capture.provenance).toBe(
    "reconstructed_from_persisted_decision_sources",
  );
  expect(
    Object.values(capture.validation).every((value) => value === true),
  ).toBe(true);
  expect(capture.validation.humanPrivateHandExcluded).toBe(true);
  addMeasuredBudget(capture.input, index);
  const input: AiDecisionInputWithDeckCapabilities = {
    ...capture.input,
    ...buildAiDecisionInputDto(capture.input),
  };
  expect(input.matchId).toBe("match_651cdfaa1d3ecd89");
  restoreAiRuntimeCheckpoint(
    input,
    input.ownDeckSnapshot!.deckSnapshotId,
    capture.runtime,
  );
  const before = JSON.stringify({
    view: input.playerView,
    legal: input.legalActions,
  });
  const decision = chooseAiAction(input);
  expect(
    JSON.stringify({ view: input.playerView, legal: input.legalActions }) ===
      before,
  ).toBe(true);
  expect(decision.fallbackUsed || decision.timeoutUsed).toBe(false);
  const action = input.legalActions.find(
    (candidate) => candidate.actionId === decision.actionId,
  )!;
  expect(action).toBeDefined();
  const plan = decision.decisionDebug!.planFirstDecision!;
  expect(plan.route).toMatchObject({
    actionId: action.actionId,
    stateVersion: input.playerView.stateVersion,
  });
  return { input, action, plan };
}

it("D18 still protects a two-card hand before probing unknown ICE", () => {
  const { action, plan } = decide(18);
  expect(action.type).toBe("install_card");
  expect(plan.selectedPlan?.moduleId).toBe("runner.defense_and_recovery");
});
it("D21 spends one speculative credit on the last contest without certifying the ICE", () => {
  const { input, action, plan } = decide(21);
  expect(action).toMatchObject({
    type: "start_run",
    payload: { serverId: "r1" },
  });
  expect(plan.selectedPlan?.moduleId).toBe("runner.contest_remote");
  const remote = () =>
    evaluateRunnerRunTargets({ input }).find((t) => t.targetServerId === "r1")!;
  expect(remote().prerunReserveQuote).toMatchObject({
    requiredCredits: 2,
    handBufferGap: 0,
    status: "satisfied",
  });
  expect(remote().routeQuote?.reachability).toBe("conditional_access");
  const root = input.playerView.servers.find((s) => s.id === "r1")!.root[0]!;
  root.advancementCounters = 1;
  expect(remote().prerunReserveQuote).toMatchObject({
    requiredCredits: 3,
    status: "blocked",
  });
});
it("D109 denies the installed toll while keeping the next access", () => {
  const { input, action, plan } = decide(109);
  const assessment = (budget: number) =>
    assessRunnerAccessTrashImpact({
      input,
      trashAction: action,
      economyReserve: 12,
      minimumCreditFloor: 2,
      parentReservedCredits: budget,
    });
  const affordable = assessment(0);
  expect(affordable).toMatchObject({
    recommendation: "trash",
    creditsAfterTrash: 2,
  });
  expect(affordable?.visibleImpactValue).toBeGreaterThan(0);
  expect(assessment(3)?.recommendation).toBe("decline");
  expect(action.type).toBe("trash_accessed_card");
  expect(plan.selectedPlan?.moduleId).toBe("runner.convert_run_window");
  expect(
    plan.assessmentEvidenceCodes.some((e) => e.includes("defense_or_tax")),
  ).toBe(true);
});
it("only values a potential hardware loss while a legal target remains", () => {
  const { input } = decide(109);
  const assessment = () =>
    assessRunnerAccessTrashImpactFromPlanningCard({
      planningCard: planningCardByDefinitionId(1239)!,
      accessed: { known: true, definitionId: 1239 },
      runnerCredits: 5,
      trashCost: 1,
      economyReserve: 2,
      decisionContext: input,
    });
  expect(assessment()?.impactClasses).toContain("program_or_hardware_loss");
  input.playerView.own.rig = input.playerView.own.rig!.filter(
    (card) => card.type !== "hardware",
  );
  expect(assessment()?.impactClasses).not.toContain("program_or_hardware_loss");
});
it.each([93, 130, 131])(
  "D%i prepares the contested remote with the measured repair prefix",
  (i) => {
    const { action, plan } = decide(i);
    expect(action).toMatchObject({
      type: "repair_card",
      source: i === 93 ? "c4dt" : "c40p",
    });
    expect(plan.selectedPlan).toMatchObject({
      moduleId: "runner.contest_remote",
      target: { id: "r2" },
    });
    expect(plan.route?.capabilityId).toBe("contest_remote");
  },
);
it("D132 keeps current funds when the repair cannot improve the budget", () => {
  const { action } = decide(132);
  expect(action.type).toBe("gain_credit");
});
it("D138 retains the run-window owner after passing the first sentry", () => {
  const { action, plan } = decide(138);
  expect(action.type).toBe("continue_run");
  expect(plan.selectedPlan?.moduleId).toBe("runner.convert_run_window");
});
// The historical offers predate the aggregate prefix quote. Add only the
// independently observed budgets from bound engineProbe branches, never
// a projected action ID. Native tests exercise the quote producer.
function addMeasuredBudget(
  input: AiDecisionInputWithDeckCapabilities,
  i: number,
) {
  const values: Partial<
    Record<number, [number, number, number, number, number]>
  > = {
    93: [2, 5, 1, 2, 6],
    130: [1, 3, 2, 4, 9],
    131: [1, 3, 1, 2, 8],
    132: [1, 3, 0, 0, 7],
  };
  if (!values[i]) return;
  const [
    repairClicks,
    repairCredits,
    incomeClicks,
    incomeCredits,
    remainingCredits,
  ] = values[i]!;
  const own = input.playerView.own;
  const action = input.legalActions.find(
    (a) =>
      a.type === "repair_card" && a.source === (i === 93 ? "c4dt" : "c40p"),
  )!;
  action.runnerIncomeRunPreparation = {
    actionId: action.actionId,
    stateVersion: input.playerView.stateVersion,
    sourceCardInstanceId: action.source,
    clicksBefore: own.clicks,
    creditsBefore: own.credits,
    routes: [
      {
        incomeSourceId: "c40p",
        targetServerId: "r2",
        repairClicks,
        repairCredits,
        incomeClicks,
        incomeCredits,
        activationCredits: 0,
        creditedGain: 4,
        entryCost: 0,
        remainingCredits,
      },
    ],
  };
}
