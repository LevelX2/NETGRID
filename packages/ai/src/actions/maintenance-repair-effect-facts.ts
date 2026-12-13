import {
  canonicalCapabilityId,
  planningCardByDefinitionId,
} from "@netgrid/cards/planning";
import type {
  AiDecisionInput,
  LegalAction,
  VisibleCard,
} from "@netgrid/shared";
import { actionMatchesCurrentDecision } from "./current-legal-action";

/** Current installed-target facts, not a claim that restoring them is valuable. */
export function currentMaintenanceRepairEffectFacts(
  input: AiDecisionInput,
  action: LegalAction,
) {
  if (
    !actionMatchesCurrentDecision(input, action) ||
    input.playerView.run ||
    input.playerView.pendingChoice ||
    input.playerView.activeSide !== input.side ||
    input.playerView.timingPoint !== `${input.side}_action.main` ||
    action.payload?.cardImplementationEffectKind !== "repair_maintained_cards"
  )
    return;
  const installed =
    input.side === "runner"
      ? (input.playerView.own.rig ?? [])
      : input.playerView.servers.flatMap((s) => [...s.root, ...s.ice]);
  const activated = action.type === "activated_card_ability",
    onPlay = action.type === "play_operation" && input.side === "corp";
  if (!activated && !onPlay) return;
  const source = (activated ? installed : input.playerView.own.gripOrHq).find(
    (c) => c.instanceId === action.source,
  );
  if (
    !source?.known ||
    !source.definitionId ||
    source.controller !== input.side ||
    source.owner !== input.side ||
    source.maintenance ||
    (activated && source.rezzed !== true) ||
    (onPlay && source.type !== "operation")
  )
    return;
  const card = planningCardByDefinitionId(source.definitionId);
  const abilities = card?.engine.abilities?.filter(
    (a) =>
      a.kind === (activated ? "activated" : "on_play") &&
      a.capabilityKey === action.payload?.cardImplementationAbilityKey &&
      a.effects[0]?.kind === "repair_maintained_cards" &&
      (a.effects.length === 1 ||
        (onPlay &&
          a.effects.length === 2 &&
          a.effects[1]?.kind === "draw_cards" &&
          ["corp", "controller"].includes(a.effects[1].recipient) &&
          Number.isSafeInteger(a.effects[1].amount) &&
          a.effects[1].amount >= 0)),
  );
  const ability = abilities?.length === 1 ? abilities[0] : undefined,
    effect = ability?.effects[0];
  if (
    !ability ||
    effect?.kind !== "repair_maintained_cards" ||
    action.payload?.cardImplementationCapabilityBindingKind !==
      "card_spec_capability_key" ||
    action.payload.cardImplementationAbilityId !==
      canonicalCapabilityId(source.definitionId, ability.capabilityKey) ||
    (action.abilityRef &&
      (action.abilityRef.sourceCardInstanceId !== source.instanceId ||
        action.abilityRef.sourceAbilityId !==
          action.payload.cardImplementationAbilityId))
  )
    return;
  if (
    ability.kind === "activated" &&
    (ability.timing !== `${input.side}_main` ||
      action.payload?.cardImplementationAbilityTiming !== ability.timing ||
      ability.condition ||
      ability.limit)
  )
    return;
  if (
    ability.kind === "on_play" &&
    (ability.costs !== "printed" || ability.condition)
  )
    return;
  const first = activated
      ? action.payload.maintenanceRepairTargetId
      : action.payload.targetCardId,
    second = action.payload.maintenanceRepairSecondTargetId;
  if (
    typeof first !== "string" ||
    (second !== undefined && typeof second !== "string")
  )
    return;
  const ids = [first, ...(typeof second === "string" ? [second] : [])];
  if (
    ids.length < effect.minTargets ||
    ids.length > effect.maxTargets ||
    new Set(ids).size !== ids.length ||
    (effect.excludeSource && ids.includes(source.instanceId))
  )
    return;
  const policy = effect.payment;
  if (
    policy.kind === "fixed_per_target"
      ? policy.modifiers !== "ignore" ||
        !Number.isSafeInteger(policy.credits) ||
        policy.credits < 0
      : policy.kind !== "printed_repair_credits" ||
        policy.modifiers !== "ignore" ||
        !Number.isSafeInteger(policy.reductionPerTarget) ||
        policy.reductionPerTarget < 0 ||
        !Number.isSafeInteger(policy.minimumPerTarget) ||
        policy.minimumPerTarget < 0
  )
    return;
  const targets: Array<{
    card: VisibleCard;
    printedCredits: number;
    payableCredits: number;
  }> = [];
  for (const id of ids) {
    const target = installed.find((c) => c.instanceId === id),
      repair = target?.definitionId
        ? planningCardByDefinitionId(target.definitionId)?.engine.maintenance
            ?.repair
        : undefined;
    if (
      !target?.known ||
      !target.definitionId ||
      target.owner !== input.side ||
      target.controller !== input.side ||
      target.maintenance !== true ||
      !repair ||
      !Number.isSafeInteger(repair.credits) ||
      repair.credits < 0
    )
      return;
    targets.push({
      card: target,
      printedCredits: repair.credits,
      payableCredits:
        policy.kind === "fixed_per_target"
          ? policy.credits
          : Math.max(
              policy.minimumPerTarget,
              repair.credits - policy.reductionPerTarget,
            ),
    });
  }
  const targetCredits = targets.reduce((n, t) => n + t.payableCredits, 0);
  if (action.payload.maintenanceRepairCredits !== targetCredits) return;
  let clicks = 0,
    credits = targetCredits,
    sourceEntersMaintenance = false;
  if (ability.kind === "activated") {
    for (const cost of ability.costs) {
      if (!Number.isSafeInteger(cost.amount) || cost.amount < 0) return;
      if (cost.kind === "action") clicks += cost.amount;
      else if (cost.kind === "credit") credits += cost.amount;
      else if (
        cost.kind === "enter_maintenance" &&
        cost.amount === 1 &&
        !sourceEntersMaintenance
      )
        sourceEntersMaintenance = true;
      else return;
    }
  } else {
    const printed = card?.engine.characteristics.playCost;
    if (
      printed?.kind !== "fixed" ||
      !Number.isSafeInteger(printed.credits) ||
      printed.credits < 0
    )
      return;
    clicks = 1;
    credits += printed.credits;
  }
  if (
    !Number.isSafeInteger(clicks) ||
    !Number.isSafeInteger(credits) ||
    action.costs.length !== (sourceEntersMaintenance ? 2 : 1)
  )
    return;
  const firstCost = action.costs[0]!;
  if (
    Object.keys(firstCost).some((k) => k !== "clicks" && k !== "credits") ||
    (firstCost.clicks ?? 0) !== clicks ||
    (firstCost.credits ?? 0) !== credits
  )
    return;
  if (
    sourceEntersMaintenance &&
    (Object.keys(action.costs[1]!).length !== 1 ||
      action.costs[1]?.maintenanceSourceCardId !== source.instanceId)
  )
    return;
  return {
    source,
    sourceCardInstanceId: source.instanceId,
    sourceDefinitionId: source.definitionId,
    sourceAbilityId: action.payload.cardImplementationAbilityId,
    sourceEntersMaintenance,
    drawCount:
      ability.effects[1]?.kind === "draw_cards" ? ability.effects[1].amount : 0,
    targets,
    targetCredits,
    cost: { clicks, credits },
  };
}
