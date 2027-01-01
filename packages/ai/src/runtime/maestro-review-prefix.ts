import type { AiDecisionInputWithDeckCapabilities as Input } from "./ai-decision-input-types";

// Identical actions and state versions can occur on different native paths.
export function reviewPrefix(
  input: Input,
  head: string,
  path: readonly number[],
) {
  return JSON.stringify([
    input.matchId,
    input.decisionId,
    input.playerView.stateVersion,
    head,
    ...path,
  ]);
}
