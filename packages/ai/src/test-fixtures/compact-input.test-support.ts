import type { AiRuntimeCheckpointV1 } from "../evaluation/decision-checkpoints/runtime-checkpoint";
import { currentStoredAiInputs } from "../evaluation/decision-checkpoints/stored-ai-input.test-support";
import type { AiDecisionInputWithDeckCapabilities } from "../runtime/ai-decision-input";
import type { LegalAction } from "@netgrid/shared";
import { readFileSync } from "node:fs";

type FixtureInput = {
  legalActions: unknown;
  playerView: { legalActions: unknown };
};

function copyActions(input: FixtureInput): LegalAction[] {
  if (
    input?.legalActions !== "copy:playerView.legalActions" ||
    !Array.isArray(input.playerView?.legalActions)
  )
    throw new Error("Invalid compact fixture legalActions reference or source");
  return structuredClone(input.playerView.legalActions);
}

// A cached position must not share mutable data with another test or its view.
export function restoreFixtureInput<T extends FixtureInput>(stored: T) {
  return {
    ...currentStoredAiInputs(stored),
    legalActions: copyActions(stored),
  };
}

type DecisionReplay = {
  stateVersion: number;
  stateHash: string;
  input: AiDecisionInputWithDeckCapabilities;
  runtime: AiRuntimeCheckpointV1;
  validation: Record<string, boolean>;
};

// Single-use JSON parses are already private. Only duplicate the referenced list.
export function readCompactReplay<T = DecisionReplay>(url: URL): T {
  const file = JSON.parse(readFileSync(url, "utf8"));
  const replay = file?.checkpoint;
  if (
    file?.encoding !== "netgrid-compact-replay-v1" ||
    replay?.schemaVersion !== "netgrid-ai-decision-checkpoint-replay-v1"
  )
    throw new Error(`Invalid compact replay: ${url.pathname}`);
  assertReplayFacts(replay.validation);
  const actions = copyActions(replay.input);
  replay.input.legalActions = actions;
  return currentStoredAiInputs(replay);
}

// These facts describe the recorded position. Runtime behavior is checked separately.
export function assertReplayFacts(facts: Record<string, boolean>) {
  for (const key of [
    "snapshotHashMatches",
    "sideSafeInput",
    "inputMatchesActor",
    "inputMatchesStateVersion",
    "legalActionSetMatchesHistoricalAudit",
    "actorStateMatchesHistoricalSnapshot",
    "publicEventPrefixComplete",
    "deckConsumersMatchPersistedProjection",
    "humanPrivateHandExcluded",
  ]) {
    if (facts?.[key] !== true) throw new Error(`Invalid replay fact: ${key}`);
  }
  for (const [key, value] of Object.entries(facts)) {
    if (value !== true) throw new Error(`Invalid replay fact: ${key}`);
  }
}
