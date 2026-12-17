import { planningCardByDefinitionId } from "@netgrid/cards/planning";
import type { AiDecisionInput, VisibleCard } from "@netgrid/shared";
import type { ActionSemanticCandidate } from "../../action-semantic-candidate-types";
import { actionMatchesCurrentDecision } from "../../actions/current-legal-action";
import { visibleNegotiationReplacementCost } from "../../actions/negotiated-choice-facts";

export function installedTrashShieldProfile(card: VisibleCard) {
  const engine =
    card.known && card.definitionId !== undefined
      ? planningCardByDefinitionId(card.definitionId)?.engine
      : undefined;
  return (
    engine?.runnerInstalledCorpTrashProhibition ??
    engine?.runnerHardwareTrashReplacement
  );
}

function covers(shield: VisibleCard, receiver: VisibleCard) {
  const rule = installedTrashShieldProfile(shield);
  if (!rule || !receiver.known || receiver.controller !== "runner")
    return false;
  return rule.kind === "protect_installed_runner_hardware" ||
    rule.kind === "return_hardware_to_grip"
    ? receiver.type === "hardware"
    : receiver.type === "resource" &&
        receiver.definitionId !== shield.definitionId;
}

export function installsUsefulTrashShield(
  input: AiDecisionInput,
  candidates: readonly ActionSemanticCandidate[],
): string | undefined {
  const view = input.playerView;
  if (
    input.side !== "runner" ||
    view.pendingChoice ||
    view.run ||
    view.own.credits < 4
  )
    return;
  const rig = (view.own.rig ?? []).filter(
    (c) => c.known && c.controller === "runner",
  );
  const shields = rig.filter(
    (c) => c.faceup && !c.maintenance && installedTrashShieldProfile(c),
  );
  for (const candidate of candidates) {
    const action = input.legalActions.find(
      (a) => a.actionId === candidate.actionId,
    );
    if (
      !action ||
      action.type !== "install_card" ||
      !actionMatchesCurrentDecision(input, action)
    )
      continue;
    const source = view.own.gripOrHq.find(
      (c) => c.instanceId === action.source && c.known,
    );
    if (!source || !installedTrashShieldProfile(source)) continue;
    if (shields.some((shield) => shield.definitionId === source.definitionId))
      continue;
    const value = rig
      .filter(
        (receiver) =>
          covers(source, receiver) &&
          !shields.some((active) => covers(active, receiver)),
      )
      .reduce(
        (sum, receiver) => sum + visibleNegotiationReplacementCost(receiver),
        0,
      );
    if (value >= (view.own.tags > 0 ? 4 : 7)) return action.actionId;
  }
}

/** Don't buy the removal of one redundant shield with no present change to
 * the public protected rig. This makes no prediction about hidden cards. */
export function corpRemovalWouldLeaveSameTrashShield(
  input: AiDecisionInput,
  id: string | undefined,
): boolean {
  if (input.side !== "corp") return false;
  const rig = input.playerView.opponent.rig ?? [];
  const target = rig.find(
    (c) => c.instanceId === id && c.faceup && !c.maintenance,
  );
  if (!target || !installedTrashShieldProfile(target)) return false;
  const sources = rig.filter(
    (c) =>
      c.instanceId !== id &&
      c.controller === "runner" &&
      c.faceup &&
      !c.maintenance &&
      installedTrashShieldProfile(c)?.kind ===
        installedTrashShieldProfile(target)?.kind &&
      c.definitionId === target.definitionId,
  );
  return sources.length > 0;
}
