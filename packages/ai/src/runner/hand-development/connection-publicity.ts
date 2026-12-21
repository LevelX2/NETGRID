import { planningCardByDefinitionId } from "@netgrid/cards/planning";
import type { AiDecisionInput, VisibleCard } from "@netgrid/shared";
import type { ActionSemanticCandidate } from "../../action-semantic-candidate-types";
import { actionMatchesCurrentDecision } from "../../actions/current-legal-action";
import type { RunnerRunTargetEvaluation } from "../../run-analysis/runner-run-target-types";
import { actionClickCost, actionCreditCost } from "../../runtime/action-cost";
import type { RunnerDevelopmentSignal } from "./development-types";

function connection(card: VisibleCard) {
  return card.type === "resource" && card.subtypes?.includes("connection");
}

function freeOptionalConnection(card: VisibleCard) {
  if (!card.known || !card.definitionId || !connection(card)) return false;
  const facts = planningCardByDefinitionId(card.definitionId)?.engine;
  return (
    facts?.characteristics.numeric.installCost === 0 &&
    !facts.unique &&
    facts.runnerUtilityLongtail?.kind ===
      "optional_extra_action_with_delayed_damage"
  );
}

/** Offer just the current step. No activation of an optional, damaging extra
 * action and no assumption about a future legal action or its choice IDs. */
export function connectionPublicityDevelopment(
  input: AiDecisionInput,
  candidates: readonly ActionSemanticCandidate[],
  targets: readonly RunnerRunTargetEvaluation[],
  handFloor: number,
): RunnerDevelopmentSignal[] {
  const view = input.playerView,
    own = view.own;
  if (
    input.side !== "runner" ||
    view.pendingChoice ||
    view.run ||
    own.tags > 0 ||
    !["hq", "rd"].every((id) =>
      targets.some(
        (t) =>
          t.targetServerId === id &&
          t.pathPassability === "blocked_missing_coverage",
      ),
    ) ||
    targets.some(
      (t) =>
        ["hq", "rd"].includes(t.targetServerId) &&
        t.pathPassability === "reachable",
    )
  )
    return [];
  const installed = (own.rig ?? []).filter(connection);
  if (!installed.every(freeOptionalConnection)) return [];
  const available = own.gripOrHq.filter(freeOptionalConnection);
  for (const payoff of own.gripOrHq) {
    if (!payoff.known || payoff.type !== "event" || !payoff.definitionId)
      continue;
    const engine = planningCardByDefinitionId(payoff.definitionId)?.engine;
    const effect = engine?.runnerEventLongtail;
    const cost = engine?.characteristics.playCost;
    if (
      effect?.kind !==
        "trash_installed_runner_connections_then_add_bad_publicity" ||
      effect.badPublicity <= 0 ||
      cost?.kind !== "fixed" ||
      own.credits < cost.credits
    )
      continue;
    const missing = effect.count - installed.length;
    if (
      missing < 0 ||
      own.clicks < missing + 1 ||
      own.gripOrHq.length - missing - 1 < handFloor
    )
      continue;
    const sources = missing === 0 ? [payoff] : available;
    const steps = sources.flatMap((card) => {
      const action = input.legalActions.find(
        (a) =>
          a.source === card.instanceId &&
          a.type === (missing ? "install_card" : "play_event") &&
          actionMatchesCurrentDecision(input, a) &&
          actionClickCost(a) === 1 &&
          actionCreditCost(a) === (missing ? 0 : cost.credits),
      );
      if (!action) return [];
      const offer = candidates.find(
        (c) =>
          c.actionId === action.actionId &&
          c.sourceCardInstanceId === card.instanceId &&
          c.sourceDefinitionId === card.definitionId &&
          c.stateVersion === view.stateVersion &&
          c.costProfile.additionalCosts.length === 0,
      );
      return offer ? [offer] : [];
    });
    const first = steps[0];
    if (!first?.sourceDefinitionId || steps.length < missing) continue;
    return [
      {
        developmentId: "connection-publicity:" + payoff.instanceId,
        definitionId: first.sourceDefinitionId,
        phase: "execute",
        purposeCode: "funded_connection_publicity",
        assignedDomainPlanIds: [],
        duplicateAlreadyInstalled: false,
        affordableOrSupportable: true,
        semanticActionTypes: [first.semanticActionType],
        actionIds: [first.actionId],
        priorityClass: "P4",
        value: 100,
        evidenceCode:
          "runner_connection_publicity:" +
          payoff.instanceId +
          ":missing:" +
          missing,
      },
    ];
  }
  return [];
}
