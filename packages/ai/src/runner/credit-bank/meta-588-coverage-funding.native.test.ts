import { afterEach, expect, it } from "vitest";
import {
  bindRunnerCreditBankCoverageFunding,
  runnerCreditBankCoverageParentValue,
} from "./credit-bank-coverage-funding";
import {
  coverageBank588,
  release588Fixtures,
} from "./meta-588-coverage-funding.test-support";
import type { RunnerCoverageGapSignal } from "../../plans/runner-coverage-contracts";
import type { RunnerCreditBankSignal } from "./credit-bank-types";

afterEach(release588Fixtures);
const bind = (
  f: ReturnType<ReturnType<typeof coverageBank588>["bindingContext"]>,
) =>
  bindRunnerCreditBankCoverageFunding(
    f.input,
    f.candidates,
    f.gaps,
    f.banks,
    f.development,
  );
const expectBound = (
  f: ReturnType<ReturnType<typeof coverageBank588>["bindingContext"]>,
) => {
  const result = bind(f);
  expect(result.creditBanks.filter((b) => b.coverageFunding)).toHaveLength(1);
  expect(result.coverageGaps.filter((g) => g.bankFunding)).toHaveLength(1);
  return result;
};

it.each([false, true])(
  "uses one sufficient payout and then installs the current Sentry answer (restored: %s)",
  (restored) => {
    const native = coverageBank588();
    let chosen = native.decide();
    if (restored) chosen = native.restart(chosen);
    expect(chosen.action).toMatchObject({
      type: "activated_card_ability",
      source: native.banks[0],
      payload: { cardImplementationAbilityKey: "withdraw_credits" },
    });
    expect(
      chosen.decision.decisionDebug?.planFirstDecision?.selectedPlan?.moduleId,
    ).toBe("runner.credit_bank");
    const bank = chosen.portfolio.instances.find(
      (p) =>
        p.moduleId === "runner.credit_bank" &&
        (p.moduleState as { signal: RunnerCreditBankSignal }).signal
          .coverageFunding?.actionId === chosen.action.actionId,
    )!;
    expect(bank).toBeDefined();
    const signal = (bank.moduleState as { signal: RunnerCreditBankSignal })
        .signal,
      need = signal.coverageFunding!;
    expect(signal.priorityClass).toBe("P4");
    expect(need).toMatchObject({
      stateVersion: native.state.stateVersion,
      targetDefinitionId: 214,
      bankId: chosen.action.source,
    });
    expect(need.gap).toBe(need.targetCredits - native.state.runner.credits);
    expect(need.replacedBasicClicks).toBe(need.gap);
    expect(
      native.state.runner.credits + signal.estimatedPayout,
    ).toBeGreaterThanOrEqual(need.targetCredits);
    const otherStored =
      native.state.cardInstances[native.banks[1]!]!.counters!.bit!;
    expect(native.state.runner.credits + otherStored).toBeLessThan(
      need.targetCredits,
    );
    const parent = chosen.portfolio.instances.find(
      (p) => p.instanceId === bank.parentInstanceId,
    )!;
    expect(parent).toBeDefined();
    expect(parent.openNeedIds).toContain(bank.parentNeedId);
    expect(
      runnerCreditBankCoverageParentValue(
        parent,
        need,
        native.state.stateVersion,
      ),
    ).toBeGreaterThan(0);
    expect(
      runnerCreditBankCoverageParentValue(
        parent,
        need,
        native.state.stateVersion + 1,
      ),
    ).toBeUndefined();
    const withdrawn = structuredClone(parent);
    (
      withdrawn.moduleState as { gap: RunnerCoverageGapSignal }
    ).gap.answerInHand = false;
    expect(
      runnerCreditBankCoverageParentValue(
        withdrawn,
        need,
        native.state.stateVersion,
      ),
    ).toBeUndefined();
    const context = native.bindingContext();
    const cost = context.development.find((d) => d.definitionId === 214)!
      .fundingNeed!.installOrPlayCost;
    expect(need.targetCredits).toBeGreaterThan(cost);
    const before = native.state;
    native.apply(chosen.action, chosen.decision.selectedChoices);
    expect(native.state.runner.credits).toBe(
      before.runner.credits + signal.estimatedPayout,
    );
    const next = native.decide();
    expect(next.action).toMatchObject({
      type: "install_card",
      source: native.answer,
    });
    expect(
      next.decision.decisionDebug?.planFirstDecision?.selectedPlan?.moduleId,
    ).toBe("runner.rig_and_coverage");
    native.apply(next.action, next.decision.selectedChoices);
    expect(native.state.runner.rig.programs).toContain(native.answer);
    expect(native.state.runner.credits).toBe(
      before.runner.credits + signal.estimatedPayout - cost,
    );
    expect(native.state.runner.credits).toBeGreaterThanOrEqual(
      need.targetCredits - cost,
    );
    expect(native.state.runner.clicks).toBe(before.runner.clicks - 2);
    expect(native.state.cardInstances[native.banks[1]!]!.counters!.bit).toBe(
      otherStored,
    );
    native.replay();
  },
);

it.each([
  "last_action",
  "one_credit_gap",
  "missing_hand_answer",
  "already_installable",
  "stale_cashout",
  "restricted_cashout",
  "preparation_required",
  "missing_development_budget",
] as const)("keeps ordinary funding when %s", (mode) => {
  let f = coverageBank588().bindingContext();
  expectBound(f);
  if (mode === "last_action")
    f = coverageBank588({ clicks: 1 }).bindingContext();
  if (mode === "one_credit_gap")
    f = coverageBank588({
      credits: f.input.playerView.own.credits + 2,
    }).bindingContext();
  if (mode === "already_installable")
    f = coverageBank588({
      credits: f.development.find((d) => d.definitionId === 214)!.fundingNeed!
        .targetCredits,
    }).bindingContext();
  if (mode === "missing_hand_answer") f.gaps[0]!.answerInHand = false;
  if (mode === "preparation_required")
    f.gaps[0]!.preparationActionIds = [
      "unit-required-preparation-before-install",
    ];
  if (mode === "missing_development_budget") f.development.length = 0;
  if (mode === "stale_cashout")
    for (const a of f.input.legalActions)
      if (a.payload?.cardImplementationAbilityKey === "withdraw_credits")
        a.expiresAtStateVersion--;
  if (mode === "restricted_cashout")
    for (const c of f.candidates)
      if (c.planOwnerBinding?.route === "cash_out" && c.economyProjection)
        c.economyProjection.creditRestriction = "restricted";
  const result = bind(f);
  expect(result.creditBanks.some((b) => b.coverageFunding)).toBe(false);
  expect(result.coverageGaps.some((g) => g.bankFunding)).toBe(false);
});

it("requires a currently offered same-speed income alternative and publishes only one bank provider", () => {
  const f = coverageBank588().bindingContext();
  const supported = expectBound(f);
  const missing = supported.creditBanks.find((b) => b.coverageFunding)!
    .coverageFunding!.gap;
  const basic = f.candidates.find((c) => c.actionType === "gain_credit")!;
  const other = structuredClone(basic);
  other.actionId = "unit-quoted-other-income";
  other.actionType = "activated_card_ability";
  other.sourceKind = "card";
  other.economyProjection!.netLiquidCreditGain = missing;
  other.economyProjection!.grossLiquidCreditGain = missing;
  other.legalActionRef = {
    ...other.legalActionRef,
    actionId: other.actionId,
    actionType: other.actionType,
  };
  const candidates = [...f.candidates, other];
  expect(
    bindRunnerCreditBankCoverageFunding(
      f.input,
      candidates,
      f.gaps,
      f.banks,
      f.development,
    ).creditBanks.some((b) => b.coverageFunding),
  ).toBe(true);
  const basicOffer = f.input.legalActions.find(
    (a) => a.actionId === basic.actionId,
  )!;
  const offer = {
    ...basicOffer,
    actionId: other.actionId,
    type: "activated_card_ability" as const,
    source: "unit-other-income",
    payload: { effectKind: "gain_credits", gainCreditsAmount: missing },
  };
  expect(
    bindRunnerCreditBankCoverageFunding(
      { ...f.input, legalActions: [...f.input.legalActions, offer] },
      candidates,
      f.gaps,
      f.banks,
      f.development,
    ).creditBanks.some((b) => b.coverageFunding),
  ).toBe(false);
});

it("keeps full action coverage when the answer is already funded and no bank payout is needed", () => {
  const baseline = coverageBank588().bindingContext(),
    target = baseline.development.find((d) => d.definitionId === 214)!
      .fundingNeed!.targetCredits;
  const native = coverageBank588({ credits: target }),
    chosen = native.decide();
  expect(
    chosen.input.legalActions.some(
      (a) => a.payload?.cardImplementationAbilityKey === "store_credits",
    ),
  ).toBe(true);
  expect(
    chosen.decision.decisionDebug?.planFirstDecision?.turnPlanning?.coverage,
  ).toMatchObject({
    status: "pass",
    missingActionIds: [],
    conflictingActionIds: [],
  });
  expect(chosen.action).toMatchObject({
    type: "install_card",
    source: native.answer,
  });
  expect(
    chosen.portfolio.instances
      .filter((p) => p.moduleId === "runner.credit_bank")
      .some(
        (p) =>
          (p.moduleState as { signal: RunnerCreditBankSignal }).signal
            .coverageFunding,
      ),
  ).toBe(false);
  native.apply(chosen.action, chosen.decision.selectedChoices);
  expect(native.state.runner.rig.programs).toContain(native.answer);
  native.replay();
});

it("retains productive current load IDs when a building bank is rebound to payout", () => {
  const f = coverageBank588().bindingContext(),
    result = expectBound(f);
  const bank = result.creditBanks.find((b) => b.coverageFunding)!;
  const original = f.banks.find((b) => b.bankId === bank.bankId)!;
  expect(original.actionIds.length).toBeGreaterThan(0);
  for (const id of original.actionIds)
    expect(bank.rejectedActionIds).toContain(id);
  expect(bank.rejectedActionIds).not.toContain(bank.coverageFunding!.actionId);
});

it("does not combine two small banks that still miss the complete breaker reserve", () => {
  const positive = coverageBank588().bindingContext();
  expectBound(positive);
  const native = coverageBank588({ stored: [2, 2] }),
    f = native.bindingContext();
  const need = f.development.find((d) => d.definitionId === 214)!.fundingNeed!;
  expect(f.banks).toHaveLength(2);
  expect(
    f.input.playerView.own.credits +
      f.banks.reduce((sum, b) => sum + b.estimatedPayout, 0),
  ).toBeLessThan(need.targetCredits);
  expect(bind(f).creditBanks.some((b) => b.coverageFunding)).toBe(false);
  expect(f.decision.actionId).not.toBeUndefined();
  expect(f.action.payload?.cardImplementationAbilityKey).not.toBe(
    "withdraw_credits",
  );
});
