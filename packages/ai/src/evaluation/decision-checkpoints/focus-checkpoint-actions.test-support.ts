import type { LegalAction } from "@netgrid/shared";
import { buildPlanningStateIdentity } from "../../plans/turn-planning-contracts";
import type { AiDecisionInputWithDeckCapabilities } from "../../runtime/ai-decision-input";

/** Isolate a component's legal competitors while retaining the entire view,
 * domain facts and resident planning context. Never reuse the old fingerprint. */
export function focusCheckpointActions(
  input: AiDecisionInputWithDeckCapabilities,
  keep: (action: LegalAction) => boolean,
): void {
  input.legalActions = input.legalActions.filter(keep);
  input.playerView.legalActions = input.legalActions;
  input.planningStateIdentity = buildPlanningStateIdentity(input);
}
