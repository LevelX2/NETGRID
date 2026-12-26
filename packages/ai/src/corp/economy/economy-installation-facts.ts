import type {
  AiDecisionInput,
  LegalAction,
  VisibleCard,
} from "@netgrid/shared";
import type { ActionSemanticCandidate } from "../../action-semantic-candidate-types";
import { actionMatchesCurrentDecision } from "../../actions/current-legal-action";
import { PlanResolutionFailure } from "../../plans/plan-resolution-failure";

type InstallationPrice =
  | { status: "missing" | "incomplete" }
  | { status: "unpayable"; rezCredits: number }
  | { status: "payable"; rezCredits: number; generalCreditsAfterSetup: number };

// This is the Engine's post-install quote. Future income cannot fund setup.
export function readEconomyInstallationPrice(
  input: AiDecisionInput,
  action: LegalAction | undefined,
  candidate: ActionSemanticCandidate,
  card: VisibleCard,
  targetServerId: string,
): InstallationPrice {
  const raw = action?.payload?.corpEconomyRootInstallationPriceJson;
  if (!action || typeof raw !== "string") return { status: "missing" };
  const invalid = () =>
    new PlanResolutionFailure("engine_quote_contract_failed", {
      side: input.side,
      stateVersion: input.playerView.stateVersion,
      timingPoint: input.playerView.timingPoint,
      legalActionTypes: input.legalActions.map((a) => a.type),
      unresolvedActionIds: [action.actionId],
      owner: "rules_contract",
      removalCondition:
        "Bind the Economy installation price to the current source, offered fort and paid setup.",
    });
  let quote: Record<string, unknown>;
  try {
    quote = JSON.parse(raw);
  } catch {
    throw invalid();
  }
  if (
    !quote ||
    quote.schemaVersion !== "corp-economy-root-installation-price-v1" ||
    !actionMatchesCurrentDecision(input, action) ||
    action.type !== "install_card" ||
    action.payload?.placement !== "root" ||
    action.payload.serverId !== targetServerId ||
    action.source !== card.instanceId ||
    quote.sourceCardId !== card.instanceId ||
    quote.sourceDefinitionId !== card.definitionId ||
    quote.targetServerId !== targetServerId ||
    quote.actionId !== action.actionId ||
    quote.actionId !== candidate.actionId ||
    quote.stateVersion !== input.playerView.stateVersion ||
    typeof quote.complete !== "boolean"
  )
    throw invalid();
  if (!quote.complete) return { status: "incomplete" };
  if (
    typeof quote.payable !== "boolean" ||
    quote.installCredits !== candidate.costProfile.creditCost ||
    typeof quote.rezCredits !== "number" ||
    !Number.isSafeInteger(quote.rezCredits) ||
    quote.rezCredits < 0
  )
    throw invalid();
  if (!quote.payable)
    return { status: "unpayable", rezCredits: quote.rezCredits };
  const after = quote.generalCreditsAfterSetup;
  if (typeof after !== "number" || !Number.isSafeInteger(after) || after < 0)
    throw invalid();
  return {
    status: "payable",
    rezCredits: quote.rezCredits,
    generalCreditsAfterSetup: after,
  };
}

export function economyCampaignTarget(
  action: LegalAction | undefined,
  candidate: ActionSemanticCandidate,
): string | undefined {
  const payloadServerId = action?.payload?.serverId;
  if (typeof payloadServerId === "string" && payloadServerId.length > 0) {
    return payloadServerId;
  }
  return candidate.targetContext?.selectedTargets.find(
    (target) => target.targetKind === "server" && target.targetId.length > 0,
  )?.targetId;
}
