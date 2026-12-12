import type { AiDecisionInput, LegalAction } from "@netgrid/shared";
import { expect } from "vitest";

type OfferContext = Pick<AiDecisionInput, "legalActions" | "playerView" | "side"> | readonly LegalAction[];

/** Resolve one current offer by its game meaning, before comparing any ID. */
export function currentOffer(
  context: OfferContext,
  type: LegalAction["type"],
  serverId?: string,
  choiceId?: string,
): LegalAction {
  const actions = "legalActions" in context ? context.legalActions : context;
  if ("legalActions" in context && type === "resolve_choice") {
    const pending = context.playerView.pendingChoice;
    expect(pending?.choiceId).toBeTruthy();
    if (choiceId !== undefined) expect(choiceId).toBe(pending!.choiceId);
    choiceId = pending!.choiceId;
  }
  const basic = type === "gain_credit" || type === "draw_card" || type === "start_run";
  const matches = actions.filter(
    (action) =>
      action.type === type &&
      (!basic || action.source === "basic_action") &&
      (serverId === undefined || action.payload?.serverId === serverId) &&
      (choiceId === undefined ||
        action.choiceRequirements?.some((req) => req.choiceId === choiceId)),
  );
  expect(
    matches,
    `Current ${type} offer ${serverId ?? ""} ${choiceId ?? ""}`,
  ).toHaveLength(1);
  const action = matches[0]!;
  if ("legalActions" in context) {
    expect(action.side).toBe(context.side);
    expect(action.expiresAtStateVersion).toBe(context.playerView.stateVersion);
  }
  if (basic) {
    expect(action.costs).toEqual([{ clicks: 1 }]);
  }
  return action;
}

/** Bind the basic run once, even when the candidate list is empty. */
export function byCurrentRun(context: OfferContext, serverId: string) {
  const { actionId } = currentOffer(context, "start_run", serverId);
  return (candidate: { actionId?: string }) => candidate.actionId === actionId;
}
