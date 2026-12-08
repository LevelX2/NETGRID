import { expectCurrentPlanBinding } from "../../test-fixtures/current-plan-binding.test-support";
import { readFileSync } from "node:fs";
import { afterEach, expect, it } from "vitest";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import {
  restoreAiRuntimeCheckpoint,
  type AiRuntimeCheckpointV1,
} from "../../evaluation/decision-checkpoints/runtime-checkpoint";
import {
  resetResidentPlanPortfolioMemory,
  residentPlanPortfolioSnapshot,
} from "../../plans/resident-plan-portfolio-memory";
import { buildPlanningStateIdentity } from "../../plans/turn-planning-contracts";
import type { AiDecisionInputWithDeckCapabilities } from "../../runtime/ai-decision-input";
afterEach(resetResidentPlanPortfolioMemory);
function decideFixture(name: string) {
  const fixture = JSON.parse(
    readFileSync(
      new URL(
        "../../../../../data/scenarios/ai-decision-checkpoints/" + name,
        import.meta.url,
      ),
      "utf8",
    ),
  ) as {
    input: AiDecisionInputWithDeckCapabilities;
    runtime: AiRuntimeCheckpointV1;
    validation: Record<string, boolean>;
  };
  expect(Object.values(fixture.validation)).toEqual(Array(9).fill(true));
  const { input, runtime } = fixture;
  input.planningStateIdentity = buildPlanningStateIdentity(input);
  restoreAiRuntimeCheckpoint(
    input,
    input.ownDeckSnapshot!.deckSnapshotId,
    runtime,
  );
  const before = JSON.stringify(input),
    decision = chooseAiAction(input);
  expect(JSON.stringify(input)).toBe(before);
  expect(decision).toMatchObject({ fallbackUsed: false, timeoutUsed: false });
  expect(input.legalActions.some((a) => a.actionId === decision.actionId)).toBe(
    true,
  );
  return { input, decision, portfolio: residentPlanPortfolioSnapshot(input)! };
}

it.each([
  ["cp-meta571-terminal-central-funding.json", "rd"],
  ["cp-meta571-partial-known-funding.json", "hq"],
])(
  "keeps bank funding on hold when %s cannot substantiate its information probe",
  (name, server) => {
    const { decision, portfolio } = decideFixture(name);
    expect(decision.actionId).toBe("r8");
    const parent = portfolio.instances.find(
      (p) =>
        p.moduleId === "runner.pressure_central" && p.target?.id === server,
    );
    expect(parent?.moduleState).toMatchObject({ signal: { reachable: false } });
    expect(
      (parent?.moduleState as { signal?: { supportNeedId?: string } })?.signal
        ?.supportNeedId,
    ).toBeUndefined();
    expect(
      portfolio.instances.find((p) => p.moduleId === "runner.credit_bank")
        ?.moduleState,
    ).toMatchObject({ signal: { phase: "hold", actionIds: [] } });
  },
);

it.each([2, 3, 4])(
  "does not spend stored value on an unconvertible central probe; independent saving remains valid (G%i)",
  (game) => {
    const f = JSON.parse(
      readFileSync(
        new URL(
          "../../../../../data/scenarios/ai-decision-checkpoints/cp-meta571-g" +
            game +
            "-nonconvertible-probe-funding.json",
          import.meta.url,
        ),
        "utf8",
      ),
    ) as {
      input: AiDecisionInputWithDeckCapabilities;
      runtime: AiRuntimeCheckpointV1;
      validation: Record<string, boolean>;
    };
    expect(Object.values(f.validation)).toEqual(Array(9).fill(true));
    const { input, runtime } = f;
    input.planningStateIdentity = buildPlanningStateIdentity(input);
    restoreAiRuntimeCheckpoint(
      input,
      input.ownDeckSnapshot!.deckSnapshotId,
      runtime,
    );
    const before = JSON.stringify(input),
      decision = chooseAiAction(input),
      portfolio = residentPlanPortfolioSnapshot(input)!;
    expect(JSON.stringify(input)).toBe(before);
    expect(decision).toMatchObject({ fallbackUsed: false, timeoutUsed: false });
    expect(
      input.legalActions.some((a) => a.actionId === decision.actionId),
    ).toBe(true);

    const parent = portfolio.instances.find(
      (p) => p.moduleId === "runner.pressure_central" && p.target?.id === "rd",
    );
    expect(parent?.moduleState).toMatchObject({
      signal: {
        reachable: false,
        evidenceCode:
          "runner_central_information_probe_known_path_not_admitted:rd",
      },
    });
    expect(
      (parent?.moduleState as { signal?: { supportNeedId?: string } })?.signal
        ?.supportNeedId,
    ).toBeUndefined();
    const bank = portfolio.instances.find(
      (p) => p.moduleId === "runner.credit_bank",
    );
    if (
      decision.decisionDebug?.planFirstDecision?.selectedPlan?.moduleId ===
      "runner.credit_bank"
    ) {
      const action = input.legalActions.find(
        (a) => a.actionId === decision.actionId,
      )!;
      expect(action).toMatchObject({
        type: "activated_card_ability",
        source: bank!.target!.id,
        payload: {
          cardImplementationAddsHostedCredits: true,
          hostedCreditAddAmount: 3,
        },
      });
      expect(bank?.moduleState).toMatchObject({
        signal: { phase: "build", currentStoredCredits: 6 },
      });
      expectCurrentPlanBinding(input, decision, {
        root: "runner.credit_bank",
        executor: "runner.credit_bank",
      });
      expect(bank?.parentInstanceId).toBeUndefined();
    } else
      expect(bank?.moduleState).toMatchObject({
        signal: { phase: "hold", currentStoredCredits: 6 },
      });
    expect(
      (bank?.moduleState as { signal?: { runFunding?: unknown } })?.signal
        ?.runFunding,
    ).toBeUndefined();
  },
);
