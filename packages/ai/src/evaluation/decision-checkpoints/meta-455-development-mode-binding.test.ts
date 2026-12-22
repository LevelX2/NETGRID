import { currentStoredAiInputs } from "./stored-ai-input.test-support";
import { runnerInstallDefinitionCoversCoverageGap } from "../../runner/rig-coverage/coverage-plan-module";
import { rolesForDeckDoctrineCard } from "../../deck-doctrine-card-roles";
import { expectCurrentPlanBinding } from "../../test-fixtures/current-plan-binding.test-support";
import { expect, it } from "vitest";
import checkpoint from "../../../../../data/scenarios/ai-decision-checkpoints/cp-meta-455-r7-g4-d143.json";
import type { AiDecisionInputWithDeckCapabilities } from "../../runtime/ai-decision-input";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import {
  resetResidentPlanPortfolioMemory,
  residentPlanPortfolioSnapshot,
  restoreResidentPlanPortfolioMemorySnapshot,
} from "../../plans/resident-plan-portfolio-memory";
import {
  restoreAiRuntimeCheckpoint,
  type AiRuntimeCheckpointV1,
} from "./runtime-checkpoint";

it.each([false, true])(
  "keeps all subtype offers distinct while taking the currently funded R&D route (resume=%s)",
  (resume) => {
    const input = currentStoredAiInputs(
      checkpoint.input,
    ) as unknown as AiDecisionInputWithDeckCapabilities;
    const runtime = currentStoredAiInputs(
      checkpoint.runtime,
    ) as unknown as AiRuntimeCheckpointV1;
    resetResidentPlanPortfolioMemory();
    restoreAiRuntimeCheckpoint(
      input,
      input.ownDeckSnapshot!.deckSnapshotId,
      runtime,
    );
    if (resume)
      restoreResidentPlanPortfolioMemorySnapshot(
        input,
        runtime.residentPlanPortfolio!,
      );
    const decision = chooseAiAction(input);
    const action = input.legalActions.find(
      (a) => a.actionId === decision.actionId,
    )!;
    expect(decision.fallbackUsed).toBe(false);
    expect(action.type).toBe("start_run");
    expect(action.payload?.serverId).toBe("rd");
    expectCurrentPlanBinding(input, decision, {
      root: "runner.pressure_central",
      executor: "runner.pressure_central",
    });
    const source = input.playerView.own.gripOrHq.find(
      (c) => c.definitionId === 150,
    )!;
    const modes = input.legalActions.filter(
      (a) =>
        a.type === "install_card" &&
        a.payload?.cardId === source.instanceId &&
        !a.payload.runnerProgramTrashBeforeInstall,
    );
    expect(modes).toHaveLength(3);
    const trace = decision.decisionDebug!.planFirstDecision!;
    const portfolio = residentPlanPortfolioSnapshot(input)!;
    const developmentActions = portfolio.instances
      .filter((p) => p.moduleId === "runner.develop_board_and_hand")
      .flatMap(
        (p) =>
          (p.moduleState as { signal?: { actionIds?: string[] } }).signal
            ?.actionIds ?? [],
      );
    for (const mode of modes.filter(
      (a) => a.payload?.selectedSubtype !== "sentry",
    )) {
      const disposition = trace.dispositions.find(
        (d) => d.actionId === mode.actionId,
      );
      expect(
        developmentActions.includes(mode.actionId) ||
          disposition?.disposition === "explicitly_nonproductive",
      ).toBe(true);
    }
    for (const role of [
      "breaker_sentry",
      "breaker_wall",
      "breaker_code_gate",
    ] as const) {
      const matching = modes.filter((a) =>
        runnerInstallDefinitionCoversCoverageGap(
          source.definitionId!,
          rolesForDeckDoctrineCard(source.definitionId!),
          role,
          a.payload?.selectedSubtype,
        ),
      );
      expect(matching).toHaveLength(1);
      expect(`breaker_${matching[0]!.payload!.selectedSubtype}`).toBe(role);
    }
  },
);
