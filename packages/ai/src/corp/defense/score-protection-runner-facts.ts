import { visibleRunnerHeapBreakerPreparations } from "../../runtime/corp-public-heap-breaker-preparation";
import { visibleRunnerNextTurnPreparationCreditGain } from "@netgrid/engine";
import type { AiDecisionInput } from "@netgrid/shared";

/** The same Runner preparation horizon applies to the exposed agenda
 * and to a conditional reserve defending it on the next Runner turn. */
export function scoreProtectionRunnerFacts(
  input: AiDecisionInput,
  preparationClicks = input.playerView.runnerNextTurnCreditClicks,
) {
  return {
    runnerRig: input.playerView.opponent.rig ?? [],
    runnerDeckCount: input.playerView.opponent.deckCount,
    runnerSetAside: input.playerView.specialZones?.setAside ?? [],
    ...(input.playerView.opponent.memoryUsed !== undefined
      ? { runnerMemoryUsed: input.playerView.opponent.memoryUsed }
      : {}),
    ...(input.playerView.opponent.memoryLimit !== undefined
      ? { runnerMemoryLimit: input.playerView.opponent.memoryLimit }
      : {}),
    runnerCredits: input.playerView.opponent.credits,
    runnerRunOnlyCredits:
      input.playerView.runnerNextRunBadPublicityCredits ?? 0,
    ...(input.playerView.activeSide === "corp" &&
    input.playerView.phase !== "run"
      ? {
          runnerCreditPoolHorizon: "next_runner_turn" as const,
          runnerPublicPreparedBreakers: visibleRunnerHeapBreakerPreparations(
            input,
            preparationClicks,
          ),
        }
      : {}),
    ...(input.playerView.activeSide === "corp" &&
    preparationClicks !== undefined
      ? {
          runnerPreparationCreditClicks:
            visibleRunnerNextTurnPreparationCreditGain(
              input.playerView.opponent.rig ?? [],
              preparationClicks,
            ),
        }
      : {}),
  };
}
