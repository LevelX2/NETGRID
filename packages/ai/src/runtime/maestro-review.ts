import { reviewRisks } from "../corp/defense/corp-action-risk-projection";
import type { AiDecisionInputWithDeckCapabilities as Input } from "./ai-decision-input-types";
import type { ForecastQuote } from "./maestro-forecast";
import type { LegalAction } from "@netgrid/shared";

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

// Explicit local access only. Neither matching an action nor cloning the
// wire record can issue another synchronous request to the server.
export function readPlanReview(
  input: Input,
  quote: ForecastQuote,
  head: string,
  path: number[],
) {
  const reply = quote({ kind: "position", head, path });
  if (
    reply.kind !== "position" ||
    reply.prefix !== reviewPrefix(input, head, path)
  )
    throw Error("maestro:position_quote");
  const { value, prefix, pending } = reply;
  const version = value.playerView.stateVersion;
  const reads = new Map<string, () => string>();
  const byAction = new WeakMap<LegalAction, () => string>();
  for (const actionId of pending) {
    let json: string | undefined;
    reads.set(actionId, () => {
      if (json === undefined) {
        const answer = quote({ kind: "risk", prefix, version, actionId });
        if (
          answer.kind !== "risk" ||
          answer.prefix !== prefix ||
          typeof answer.value !== "string"
        )
          throw Error("maestro:risk_quote");
        json = answer.value;
      }
      return json;
    });
  }
  for (const actions of [value.legalActions, value.playerView.legalActions]) {
    for (const action of actions) {
      const read = reads.get(action.actionId);
      if (read) byAction.set(action, read);
    }
  }
  return { ...value, [reviewRisks]: byAction };
}
