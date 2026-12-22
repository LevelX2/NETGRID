import { aiVariationKey, type GameState, type Side } from "@netgrid/shared";
import { AiDecisionChronicle } from "../input-dto";
import {
  getStrategicIntentMemorySnapshot,
  restoreStrategicIntentMemorySnapshot,
  type StrategicIntentMemoryScope,
  type StrategicIntentMemorySnapshot,
} from "../strategic-intent-memory";
import {
  buildAiDecisionInput,
  type AiDecisionInputOptions,
  type AiDecisionInputWithDeckCapabilities,
} from "./ai-decision-input";

export type AiDecisionInputJobOptions = Pick<
  AiDecisionInputOptions,
  "difficulty" | "actionNumber" | "ownDeckSnapshot" | "expectedDeckSnapshot"
> & { decisionId: string; profileId: string };

/** Everything `buildAiDecisionInput` reads, in transferable form. It holds the
 * authoritative state and is meant for the server's own input step only. The
 * planner receives nothing but the resulting side-filtered input. */
export type AiDecisionInputJob = {
  state: GameState;
  side: Side;
  options: AiDecisionInputJobOptions;
  strategicIntent?: StrategicIntentMemorySnapshot;
};

export function createAiDecisionInputJob(
  state: GameState,
  side: Side,
  options: AiDecisionInputJobOptions,
): AiDecisionInputJob {
  const strategicIntent = getStrategicIntentMemorySnapshot(
    memoryScope(state, side, options),
    options.ownDeckSnapshot.deckSnapshotId,
  );
  return {
    state,
    side,
    options,
    ...(strategicIntent ? { strategicIntent } : {}),
  };
}

/** The caller releases the match runtime afterwards. */
export function runAiDecisionInputJob(
  job: AiDecisionInputJob,
): AiDecisionInputWithDeckCapabilities {
  const { state, side, options, strategicIntent } = job;
  restoreStrategicIntentMemorySnapshot(
    memoryScope(state, side, options),
    strategicIntent,
    options.ownDeckSnapshot.deckSnapshotId,
  );
  return buildAiDecisionInput(state, side, {
    ...options,
    chronicle: new AiDecisionChronicle(),
  });
}

function memoryScope(
  state: GameState,
  side: Side,
  options: AiDecisionInputJobOptions,
): StrategicIntentMemoryScope {
  return {
    side,
    profileId: options.profileId,
    decisionId: options.decisionId,
    variationKey: aiVariationKey(state.seed),
    playerView: { winner: state.winner, stateVersion: state.stateVersion },
  };
}
