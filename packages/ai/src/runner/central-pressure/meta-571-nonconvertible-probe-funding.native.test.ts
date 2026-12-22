import { getPlayerView, validateGameState } from "@netgrid/engine";
import { currentStoredAiInputs } from "../../evaluation/decision-checkpoints/stored-ai-input.test-support";
import {
  removeFromAllZones,
  ensureSpecialZones,
} from "../../../../engine/src/game/state/zone-mutation";
import { currentRunnerMainBoardCompanion } from "../../evaluation/decision-checkpoints/search-preparation-quote.test-support";
import { buildAiDecisionInput } from "../../runtime/ai-decision-input";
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
function decideFixture(name: string, ordinaryProbe = false) {
  const fixture = currentStoredAiInputs(JSON.parse(
    readFileSync(
      new URL(
        "../../../../../data/scenarios/ai-decision-checkpoints/" + name,
        import.meta.url,
      ),
      "utf8",
    ),
  )) as {
    input: AiDecisionInputWithDeckCapabilities;
    runtime: AiRuntimeCheckpointV1;
    validation: Record<string, boolean>;
  };
  expect(Object.values(fixture.validation)).toEqual(Array(9).fill(true));
  let { input, runtime } = fixture;
  if (
    ordinaryProbe &&
    input.playerView.own.agendaPoints >= input.playerView.agendaPointsToWin - 1
  ) {
    // A filename cannot establish ordinary-probe purpose. Author a current
    // below-matchpoint board using physical scored-card membership instead.
    const { state } = currentRunnerMainBoardCompanion(input);
    while (
      getPlayerView(state, "runner").own.agendaPoints >=
      state.agendaPointsToWin - 1
    ) {
      const id = state.runner.scoreArea[0];
      if (!id)
        throw Error("Missing physical scored card for ordinary-probe control");
      removeFromAllZones(state, id);
      ensureSpecialZones(state).removedFromGame.push(id);
      state.cardInstances[id]!.zone = {
        side: "special",
        zone: "removed_from_game",
        visibility: "public",
      };
    }
    expect(validateGameState(state)).toEqual({ ok: true, errors: [] });
    input = buildAiDecisionInput(state, "runner", {
      difficulty: input.difficulty,
      ownDeckSnapshot: input.ownDeckSnapshot!,
    });
    expect(input.playerView.own.agendaPoints).toBeLessThan(
      input.playerView.agendaPointsToWin - 1,
    );
    runtime = { schemaVersion: "ai-runtime-checkpoint-v1" };
  }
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
  "keeps inadmissible probe funding absent while allowing independent saving: %s",
  (name, server) => {
    const { input, decision, portfolio } = decideFixture(name, true);
    const parent = portfolio.instances.find(
      (p) =>
        p.moduleId === "runner.pressure_central" && p.target?.id === server,
    );
    expect(parent?.moduleState).toMatchObject({ signal: { reachable: false } });
    const declaredNeed = (
      parent?.moduleState as { signal?: { supportNeedId?: string } }
    )?.signal?.supportNeedId;
    // A published unmet need is not an active funding assignment.
    expect(
      portfolio.instances.some(
        (p) =>
          p.executionState === "executor" &&
          p.parentInstanceId === parent?.instanceId &&
          declaredNeed !== undefined &&
          p.parentNeedId === declaredNeed,
      ),
    ).toBe(false);
    const bank = portfolio.instances.find(
      (p) => p.moduleId === "runner.credit_bank",
    )!;
    expect(bank.moduleState).not.toHaveProperty("signal.runFunding");
    if (
      decision.decisionDebug?.planFirstDecision?.selectedPlan?.moduleId ===
      "runner.credit_bank"
    ) {
      expect(bank.parentInstanceId).toBeUndefined();
      expect(bank.moduleState).toMatchObject({ signal: { phase: "build" } });
      expect(
        input.legalActions.find((a) => a.actionId === decision.actionId),
      ).toMatchObject({
        source: bank.target!.id,
        type: "activated_card_ability",
        payload: {
          cardImplementationAddsHostedCredits: true,
          hostedCreditAddAmount: 3,
        },
      });
    } else {
      expect(
        input.legalActions.find((a) => a.actionId === decision.actionId)?.type,
      ).toBe("draw_card");
      expect(bank.moduleState).toMatchObject({
        signal: { phase: "hold", actionIds: [] },
      });
    }
  },
);

it.each([2, 3, 4])(
  "does not spend stored value on an unconvertible central probe; independent saving remains valid (G%i)",
  (game) => {
    const f = currentStoredAiInputs(JSON.parse(
      readFileSync(
        new URL(
          "../../../../../data/scenarios/ai-decision-checkpoints/cp-meta571-g" +
            game +
            "-nonconvertible-probe-funding.json",
          import.meta.url,
        ),
        "utf8",
      ),
    )) as {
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
    const bankPlan = portfolio.instances.find(
      (p) => p.moduleId === "runner.credit_bank",
    );
    const bankSignal = (
      bankPlan?.moduleState as {
        signal?: { runFunding?: unknown; phase?: string };
      }
    )?.signal;
    expect(bankSignal?.runFunding).toBeUndefined();
    expect(bankSignal?.phase).not.toBe("cash_out");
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
    const declaredNeed = (
      parent?.moduleState as { signal?: { supportNeedId?: string } }
    )?.signal?.supportNeedId;
    // A published unmet need is not an active funding assignment.
    expect(
      portfolio.instances.some(
        (p) =>
          p.executionState === "executor" &&
          p.parentInstanceId === parent?.instanceId &&
          declaredNeed !== undefined &&
          p.parentNeedId === declaredNeed,
      ),
    ).toBe(false);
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

it("retains genuinely covered Bank funding for the actual matchpoint access", () => {
  const { input, decision, portfolio } = decideFixture(
    "cp-meta571-terminal-central-funding.json",
  );
  expect(input.playerView.own.agendaPoints).toBe(
    input.playerView.agendaPointsToWin - 1,
  );
  const { root, executor, action } = expectCurrentPlanBinding(input, decision, {
    root: "runner.pressure_central",
    executor: "runner.credit_bank",
    target: { kind: "server", id: "rd" },
  });
  const bank = portfolio.instances.find(
    (p) => p.instanceId === executor.instanceId,
  )!;
  expect(action.type).toBe("activated_card_ability");
  expect(root.openNeedIds).toContain(bank.parentNeedId);
  expect(bank.moduleState).toMatchObject({
    signal: {
      phase: "cash_out",
      runFunding: {
        parentPlanInstanceId: root.instanceId,
        needId: bank.parentNeedId,
        routeAssessment: {
          status: "covered_guaranteed",
          horizon: "same_turn",
          projectedGap: 0,
        },
      },
    },
  });
});
