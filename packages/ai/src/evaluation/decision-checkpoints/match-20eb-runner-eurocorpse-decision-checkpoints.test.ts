import { expectCurrentPlanBinding } from "../../test-fixtures/current-plan-binding.test-support";
import {
  applyAction,
  getLegalActions,
  getPlayerView,
  hashGameState,
} from "@netgrid/engine";
import { describe, expect, it } from "vitest";

import repeatedEarlyBankJson from "../../../../../data/scenarios/ai-decision-checkpoints/cp-20eb-01-background-bank-cadence-d39.json";
import viableRunLockReleaseJson from "../../../../../data/scenarios/ai-decision-checkpoints/cp-20eb-02-viable-run-lock-release-d54.json";
import emptyEurocorpseJson from "../../../../../data/scenarios/ai-decision-checkpoints/cp-20eb-03-no-empty-eurocorpse-d55.json";
import hostBeforeOverflowJson from "../../../../../data/scenarios/ai-decision-checkpoints/cp-20eb-04-host-breaker-before-overflow-d59.json";
import lateBankWithoutNeedJson from "../../../../../data/scenarios/ai-decision-checkpoints/cp-20eb-05-no-late-bank-without-need-d129.json";
import firstEarlyBankLoadJson from "../../../../../data/scenarios/ai-decision-checkpoints/cp-20eb-06-first-early-bank-load-control-d38.json";
import { bindHistoricalRunEventCadence } from "./checkpoint-cadence-fixture.test-support";
import type { AiDecisionCheckpointV1 } from "./checkpoint-types";
import { runAiDecisionCheckpoint } from "./checkpoint-runner";
import { residentPlanPortfolioSnapshot } from "../../plans/resident-plan-portfolio-memory";

const KRASH = 251;
const unlock = { type: "trigger_ability", abilityId: "pay_to_remove_run_lock" };
const STREETWARE_DEFINITION_ID = 208;

describe("match 20EB runner and Eurocorpse decision checkpoints", () => {
  it.each([
    [
      "lets a productive action outrank a repeated background-bank load",
      repeatedEarlyBankJson,
    ],
    [
      "does not load a delayed bank at opposing matchpoint without a funding need",
      lateBankWithoutNeedJson,
    ],
  ])("%s", (_label, json) => {
    expectCheckpointToPass(fixture(json));
  });

  it.each([
    ["D54", viableRunLockReleaseJson],
    ["D55", emptyEurocorpseJson],
    ["D59", hostBeforeOverflowJson],
  ] as const)(
    "pays the one-credit lock and leaves a legal HQ run at %s",
    (_name, json) => {
      const cp = fixture(json);
      const { input, decision } = expectCheckpointToPass(cp);
      const { root, executor, action, plan } = expectCurrentPlanBinding(
        input,
        decision!,
        {
          root: "runner.pressure_central",
          target: { kind: "server", id: "hq" },
        },
      );
      expect(root.instanceId).toBe(executor.instanceId);
      expect(plan.route).toMatchObject({ capabilityId: "pressure_hq_access" });
      expect(action).toMatchObject({
        type: "trigger_ability",
        source: "game_rule",
        costs: [{ clicks: 1, credits: 1 }],
        payload: { abilityId: unlock.abilityId },
      });
      const before = cp.engine.testOnlyGameState;
      expect(before.runnerTurnFlags!.runnerRunLockCreditCost).toBe(1);
      const state = structuredClone(before);
      state.eventLog = structuredClone(cp.engine.eventPrefix);
      const paid = applyAction(state, {
        matchId: before.matchId,
        side: "runner",
        actionId: action.actionId,
        clientKnownStateVersion: before.stateVersion,
      });
      if (!paid.ok) throw new Error(paid.error.message);
      expect(paid.state.runnerTurnFlags!.runnerRunLockCreditCost).toBe(0);
      expect(paid.state.runner.credits).toBe(before.runner.credits - 1);
      expect(paid.state.runner.clicks).toBe(before.runner.clicks - 1);
      expect(getLegalActions(paid.state, "runner")).toContainEqual(
        expect.objectContaining({
          type: "start_run",
          source: "basic_action",
          payload: expect.objectContaining({ serverId: "hq" }),
          expiresAtStateVersion: paid.state.stateVersion,
        }),
      );
    },
  );

  it("keeps early bank loading executable while current coverage search takes priority", () => {
    const control = mutateFixture(firstEarlyBankLoadJson, (checkpoint) => {
      // A three-credit remaining spending budget makes another load useful
      // inside the existing three-turn automatic payout horizon.
      checkpoint.engine.testOnlyGameState.runner.credits = 7;
      checkpoint.source.kind = "synthetic_companion";
      // Preserve the fixture's functional Coverage action and plan contract.
      // Financing readiness does not prescribe which equivalent search source wins.
      checkpoint.expectation.acceptableActions = [
        { type: "activated_card_ability", sourceDefinitionId: 389 },
        { type: "play_event", sourceDefinitionId: 326 },
      ];
    });
    const result = runAiDecisionCheckpoint(control);
    expect(result.ok, result.message).toBe(true);
    const bankSource = result.input.playerView.own.rig!.find(
      (card) => card.definitionId === STREETWARE_DEFINITION_ID,
    )!;
    expect(bankSource).toBeDefined();
    const bank = residentPlanPortfolioSnapshot(result.input)!.instances.find(
      (instance) =>
        instance.moduleId === "runner.credit_bank" &&
        instance.target?.kind === "bank" &&
        instance.target.id === bankSource.instanceId,
    )!;
    expect(bank).toBeDefined();
    const bankId = bank.instanceId;
    expect(
      result.decision?.decisionDebug?.planFirstDecision?.portfolio,
    ).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          instanceId: bankId,
          moduleId: "runner.credit_bank",
          viability: "ready",
          phase: "build",
          blockers: [],
        }),
      ]),
    );
    const bankAction = result.input.legalActions.find(
      (action) =>
        action.source === bankSource.instanceId &&
        action.payload?.cardImplementationAddsHostedCredits === true,
    );
    expect(bankAction).toBeDefined();
    expect(
      result.decision?.decisionDebug?.actionAlternatives?.find(
        (alternative) => alternative.actionId === bankAction!.actionId,
      )?.whyNot,
    ).toContain(`candidate_plan:${bankId}:ready`);
  });

  it("holds the native bank when its queued payout already covers the remaining budget", () => {
    const result = runAiDecisionCheckpoint(fixture(firstEarlyBankLoadJson));
    expect(result.ok, result.message).toBe(true);
    const bankSource = result.input.playerView.own.rig!.find(
      (card) => card.definitionId === STREETWARE_DEFINITION_ID,
    )!;
    expect(bankSource).toBeDefined();
    const bank = residentPlanPortfolioSnapshot(result.input)!.instances.find(
      (instance) =>
        instance.moduleId === "runner.credit_bank" &&
        instance.target?.kind === "bank" &&
        instance.target.id === bankSource.instanceId,
    )!;
    expect(bank).toBeDefined();
    expect(bank.moduleState).toMatchObject({
      phase: "hold",
      signal: {
        evidenceCodes: expect.arrayContaining([
          "runner_credit_bank_automatic_remaining_budget:1",
          "runner_credit_bank_automatic_marginal_payout:0",
          "runner_credit_bank_automatic_incremental_advantage:-1",
        ]),
      },
    });
    expect(
      result.input.legalActions.some(
        (action) =>
          action.source === bankSource.instanceId &&
          action.payload?.cardImplementationAddsHostedCredits === true,
      ),
    ).toBe(true);
  });

  it("does not release the run lock without a follow-up click", () => {
    const noFollowUpClick = mutateFixture(
      viableRunLockReleaseJson,
      (checkpoint) => {
        checkpoint.engine.testOnlyGameState.runner.clicks = 1;
        checkpoint.source.kind = "synthetic_companion";
        checkpoint.source.findingId = "20EB-C02-NO-FOLLOW-UP-CLICK";
        checkpoint.expectation = {
          forbiddenActions: [unlock],
        };
      },
    );

    expectCheckpointToPass(noFollowUpClick);
  });

  it("keeps a hostable Eurocorpse development below a productive P4 central-pressure run", () => {
    const hostableBreaker = mutateFixture(emptyEurocorpseJson, (checkpoint) => {
      const state = checkpoint.engine.testOnlyGameState;
      const krash = state.runner.stack.find(
        (id) => state.cardInstances[id]!.definitionId === KRASH,
      );
      if (!krash) throw new Error("Missing Krash in stack");
      state.runner.stack = state.runner.stack.filter(
        (instanceId) => instanceId !== krash,
      );
      state.runner.grip.push(krash);
      state.runnerTurnFlags!.runnerRunLockCreditCost = 0;
      state.cardInstances[krash] = {
        ...state.cardInstances[krash]!,
        zone: { side: "runner", zone: "grip" },
      };
      checkpoint.source.kind = "synthetic_companion";
      checkpoint.source.findingId = "20EB-C03-HOSTABLE-EUROCORPSE";
      checkpoint.expectation = {
        acceptableActions: [{ type: "start_run", targetServerId: "rd" }],
        planExecution: {
          acceptablePlanKinds: ["runner.pressure_central"],
          acceptableCapabilities: ["pressure_rd_information"],
          requiredAssessmentEvidence: ["target:rd"],
        },
      };
    });

    expectCheckpointToPass(hostableBreaker);
  });

  it("keeps draw or a funded run-lock release available below the hand limit", () => {
    const belowHandLimit = mutateFixture(
      hostBeforeOverflowJson,
      (checkpoint) => {
        const state = checkpoint.engine.testOnlyGameState;
        const expendableId = state.runner.grip.find(
          (instanceId) =>
            state.cardInstances[instanceId]!.definitionId !== KRASH,
        );
        if (!expendableId) throw new Error("Expected an expendable grip card");
        state.runner.grip = state.runner.grip.filter(
          (instanceId) => instanceId !== expendableId,
        );
        state.runner.heap.push(expendableId);
        state.cardInstances[expendableId] = {
          ...state.cardInstances[expendableId]!,
          zone: { side: "runner", zone: "heap" },
        };
        checkpoint.source.kind = "synthetic_companion";
        checkpoint.source.findingId = "20EB-C04-DRAW-BELOW-HAND-LIMIT";
        checkpoint.expectation = {
          acceptableActions: [{ type: "draw_card" }, unlock],
        };
      },
    );

    expectCheckpointToPass(belowHandLimit);
  });

  it("honors the coverage owner search preference at a one-card cap", () => {
    const noMeaningfulAlternative = mutateFixture(
      repeatedEarlyBankJson,
      (checkpoint) => {
        const state = checkpoint.engine.testOnlyGameState;
        state.runner.maxHandSize = 1;
        state.runner.coreDamage += Math.max(
          0,
          getPlayerView(state, "runner").own.maxHandSize - 1,
        );
        checkpoint.source.kind = "synthetic_companion";
        checkpoint.source.findingId =
          "20EB-C05-REPEATED-BANK-WITHOUT-MEANINGFUL-ALTERNATIVE";
        checkpoint.expectation = {
          acceptableActions: [
            {
              type: "activated_card_ability",
              sourceDefinitionId: 389,
            },
          ],
          forbiddenActions: [
            {
              type: "activated_card_ability",
              sourceDefinitionId: STREETWARE_DEFINITION_ID,
            },
          ],
          planExecution: {
            acceptablePlanKinds: ["runner.rig_and_coverage"],
            acceptableCapabilities: ["search_answer_breaker_code_gate"],
            requiredAssessmentEvidence: [
              "deck_strategy_open_code_gate_coverage",
            ],
          },
        };
      },
    );

    expectCheckpointToPass(noMeaningfulAlternative);
  });
});

function fixture(value: unknown): AiDecisionCheckpointV1 {
  return bindHistoricalRunEventCadence(
    structuredClone(value) as AiDecisionCheckpointV1,
    [
      "cp-20eb-03-no-empty-eurocorpse-d55",
      "cp-20eb-05-no-late-bank-without-need-d129",
    ],
  );
}

function mutateFixture(
  value: unknown,
  mutation: (fixture: AiDecisionCheckpointV1) => void,
): AiDecisionCheckpointV1 {
  const result = fixture(value);
  mutation(result);
  result.engine.stateHash = hashGameState(result.engine.testOnlyGameState);
  return result;
}

function expectCheckpointToPass(checkpoint: AiDecisionCheckpointV1) {
  const result = runAiDecisionCheckpoint(checkpoint);
  expect(
    result.ok,
    `${result.code}: ${result.message}; evidence=${JSON.stringify(result.decision?.evidence ?? [])}`,
  ).toBe(true);
  return result;
}
