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
  "keeps other install modes classified when handing development to Sentry coverage (resume=%s)",
  (resume) => {
    const input = structuredClone(
      checkpoint.input,
    ) as unknown as AiDecisionInputWithDeckCapabilities;
    const runtime = structuredClone(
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
    const trace = decision.decisionDebug!.planFirstDecision!;
    const portfolio = residentPlanPortfolioSnapshot(input)!;
    expect(
      portfolio.instances.find(
        (p) => p.instanceId === trace.rootPlanInstanceId,
      ),
    ).toMatchObject({
      moduleId: "runner.pressure_central",
      target: { kind: "server", id: "rd" },
    });
    expect(trace.route).toMatchObject({
      actionId: action.actionId,
      stateVersion: input.playerView.stateVersion,
      stepId: trace.selectedStep!.stepId,
    });
    const modes = input.legalActions.filter(
      (a) =>
        a.type === "install_card" &&
        a.payload?.cardId === "cxd" &&
        !a.payload.runnerProgramTrashBeforeInstall,
    );
    expect(modes).toHaveLength(3);
    const source = input.playerView.own.gripOrHq.find(
      (c) => c.instanceId === modes[0]!.source,
    )!;
    expect(source.definitionId).toBe(150);
    expect(modes.map((a) => a.payload?.selectedSubtype).sort()).toEqual([
      "code_gate",
      "sentry",
      "wall",
    ]);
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
  },
);
