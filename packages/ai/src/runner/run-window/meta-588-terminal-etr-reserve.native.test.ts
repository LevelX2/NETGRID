import { expectedPlanId } from "../../test-fixtures/expected-plan-id.test-support";
import { readFileSync } from "node:fs";
import { afterEach, expect, it } from "vitest";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import { buildAiDecisionInputDto } from "../../input-dto";
import { restoreAiRuntimeCheckpoint } from "../../evaluation/decision-checkpoints/runtime-checkpoint";
import { resetResidentPlanPortfolioMemory } from "../../plans/resident-plan-portfolio-memory";
import { runnerRunRiskContractReassessment } from "./run-window-assessment";
import { pureEndRunEncounterPayment } from "./run-window-pure-etr-economics";
import type { RunnerRunOrigin } from "../../plans/runner-run-origin-contract";
import type { LegalAction } from "@netgrid/shared";
function native(fixture = "cp-meta588-terminal-etr-reserve.json") {
  const cp = JSON.parse(
    readFileSync(
      new URL(
        `../../../../../data/scenarios/ai-decision-checkpoints/${fixture}`,
        import.meta.url,
      ),
      "utf8",
    ),
  );
  const input = { ...cp.input, ...buildAiDecisionInputDto(cp.input) };
  const signal = cp.runtime.residentPlanPortfolio.instances.find(
    (p: { moduleId: string }) => p.moduleId === "runner.contest_remote",
  ).moduleState.signal;
  const origin = {
    runRiskContract: signal.runRiskContract,
    accessCommitment: signal.accessCommitment,
  } as RunnerRunOrigin;
  const action = input.legalActions.find(
    (a: LegalAction) =>
      a.type === "break_subroutine" &&
      typeof a.payload?.subroutineIndex === "number" &&
      input.playerView.run.encounteredIce.effectiveRunQuote.subroutines[
        a.payload.subroutineIndex
      ]?.type === "end_the_run",
  );
  return { cp, input, origin, action };
}
afterEach(resetResidentPlanPortfolioMemory);
it("retains the same terminal risk decision after passing the paid encounter", () => {
  const { input, origin, action } = native();
  expect(input.playerView.run.encounteredIce.definitionId).toBe(435);
  expect(action.payload).toMatchObject({
    iceId: input.playerView.run.encounteredIce.instanceId, subroutineIndex: 1,
  });
  expect(input.playerView.own.rig.find((c: { instanceId: string }) => c.instanceId === action.source)?.definitionId).toBe(214);
  // Printed AI Boon: 1C to break. Only the last ETR is still pending.
  const continueOffer = input.legalActions.find((a: LegalAction) => a.type === "continue_run" && a.payload?.encounterContinue);
  expect(continueOffer?.payload?.unbrokenSubroutineCount).toBe(1);
  expect(continueOffer?.payload?.encounterWillEndRun).toBe(true);
  const paid = pureEndRunEncounterPayment(input, action)!;
  expect(paid).toMatchObject({ cost: 1, cashCost: 1, liquidCreditsAfterPayment: 2 });
  // Controlled projection after paying and passing (this checkpoint has no full
  // engine state); not a claimed native transition or a fresh legal offer.
  input.playerView.timingPoint = "run.jack_out_window";
  input.playerView.run.phase = "movement";
  input.playerView.run.position.iceIndex -= 1;
  input.playerView.own.credits = paid.liquidCreditsAfterPayment;
  expect(pureEndRunEncounterPayment(input, action)).toBeUndefined();
  expect(runnerRunRiskContractReassessment(input, origin)).toMatchObject({
    decision: "preserve_continuation",
    currentReserveQuote: { requiredCredits: 0, creditGap: 0, handBufferGap: 0 },
  });
  origin.runRiskContract!.reserveQuote.riskTolerance = "standard";
  expect(runnerRunRiskContractReassessment(input, origin)?.decision).toBe(
    "prefer_jack_out",
  );
});
it("spends an affordable mandatory ETR payment on the last action of the bound terminal contest", () => {
  const { cp, input, action } = native();
  expect(Object.values(cp.validation).every(Boolean)).toBe(true);
  restoreAiRuntimeCheckpoint(
    input,
    input.ownDeckSnapshot.deckSnapshotId,
    cp.runtime,
  );
  const before = JSON.stringify(input),
    d = chooseAiAction(input),
    p = d.decisionDebug!.planFirstDecision!;
  expect(d.actionId).toBe(action.actionId);
  expect(d.fallbackUsed).toBe(false);
  expect(d.timeoutUsed).toBe(false);
  expect(p.rootPlanInstanceId).toBe(expectedPlanId("runner.contest_remote", "remote:r1"));
  expect(p.selectedPlan!.moduleId).toBe("runner.convert_run_window");
  expect(p.route).toMatchObject({
    actionId: action.actionId,
    stateVersion: 260,
  });
  expect(JSON.stringify(input)).toBe(before);
});
it.each(["ordinary_run", "no_current_deadline"] as const)(
  "preserves the reserve boundary %s",
  (boundary) => {
    const { input, origin, action } = native();
    if (boundary === "ordinary_run")
      origin.runRiskContract!.reserveQuote.riskTolerance = "standard";
    if (boundary === "no_current_deadline")
      input.playerView.opponent.agendaPoints = 0;
    expect(
      runnerRunRiskContractReassessment(
        input,
        origin,
        pureEndRunEncounterPayment(input, action),
      )?.decision,
    ).toBe("prefer_jack_out");
  },
);

it("keeps the free ETR break after paying Skeleton's strength in the same terminal contest", () => {
  const { cp, input, origin, action } = native(
    "cp-meta590-free-terminal-etr.json",
  );
  expect(Object.values(cp.validation).every(Boolean)).toBe(true);
  const payment = pureEndRunEncounterPayment(input, action);
  expect(input.playerView.run.encounteredIce.definitionId).toBe(473);
  expect(action.payload).toMatchObject({ iceId: input.playerView.run.encounteredIce.instanceId, subroutineIndex: 0 });
  expect(input.playerView.own.rig.find((c: { instanceId: string }) => c.instanceId === action.source)?.definitionId).toBe(153);
  expect(payment).toMatchObject({ cost: 0, cashCost: 0, liquidCreditsAfterPayment: 3 });
  expect(
    runnerRunRiskContractReassessment(input, origin, payment),
  ).toMatchObject({ decision: "preserve_continuation" });
  restoreAiRuntimeCheckpoint(
    input,
    input.ownDeckSnapshot.deckSnapshotId,
    cp.runtime,
  );
  const before = JSON.stringify({
      playerView: input.playerView,
      legalActions: input.legalActions,
    }),
    decision = chooseAiAction(input);
  expect(decision.actionId).toBe(action.actionId);
  expect(decision.fallbackUsed).toBe(false);
  expect(decision.timeoutUsed).toBe(false);
  expect(decision.decisionDebug!.planFirstDecision).toMatchObject({
    rootPlanInstanceId: expectedPlanId("runner.contest_remote", "remote:r1"),
    selectedPlan: { moduleId: "runner.convert_run_window" },
    route: { actionId: action.actionId, stateVersion: 342 },
  });
  expect(
    JSON.stringify({
      playerView: input.playerView,
      legalActions: input.legalActions,
    }) === before,
  ).toBe(true);
});
it.each(["ordinary_run"] as const)(
  "keeps the free-break reserve boundary %s",
  (boundary) => {
    const { input, origin, action } = native(
      "cp-meta590-free-terminal-etr.json",
    );
    if (boundary === "ordinary_run")
      origin.runRiskContract!.reserveQuote.riskTolerance = "standard";
    expect(
      runnerRunRiskContractReassessment(
        input,
        origin,
        pureEndRunEncounterPayment(input, action),
      )?.decision,
    ).toBe("prefer_jack_out");
  },
);

it.each([0, 1, 3])(
  "keeps the current terminal contest with %s main actions left",
  (clicks) => {
    const { input, origin, action } = native();
    input.playerView.own.clicks = clicks;
    expect(
      runnerRunRiskContractReassessment(
        input,
        origin,
        pureEndRunEncounterPayment(input, action),
      ),
    ).toMatchObject({
      decision: "preserve_continuation",
      currentReserveQuote: {
        riskTolerance: "terminal_remote_last_chance",
        requiredCredits: 0,
        creditGap: 0,
      },
    });
  },
);

it.each(["unaffordable", "stale"] as const)(
  "does not certify an %s current payment",
  (boundary) => {
    const { input, action } = native();
    if (boundary === "unaffordable") input.playerView.own.credits = 0;
    else action.expiresAtStateVersion -= 1;
    expect(pureEndRunEncounterPayment(input, action)).toBeUndefined();
  },
);
