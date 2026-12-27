import {
  canonicalCapabilityId,
  engineCardByDefinitionId,
} from "@netgrid/cards/engine";
import {
  BAD_PUBLICITY_LOSS_THRESHOLD,
  type LegalAction,
  type PlayerView,
} from "@netgrid/shared";
import { CARD_DEFINITIONS_BY_ID } from "../../card-definitions";
import {
  onPlayCardImplementationClickCost,
  printedCostOnPlayImplementation,
} from "../../ability-engine/card-implementation-runtime-shared";
import { fixedPlayCostCredits } from "../payment/play-cost";

// Never enumerate actual response candidates here. Even the presence of a
// quote must be identical for two indistinguishable unrezzed installations.
function possiblePublicityResponse(view: PlayerView): boolean {
  const roots = view.servers.flatMap((server) => server.root);
  const sysop = roots.some(
    (card) =>
      card.rezzed && card.subtypes?.includes("sysop") && !card.maintenance,
  );
  return roots.some((card) => {
    if (!card.known || card.definitionId === undefined) return true;
    const rule = engineCardByDefinitionId(card.definitionId)?.engine
      .corpBadPublicityDefense;
    if (!rule || card.maintenance) return false;
    return card.rezzed
      ? sysop && view.opponent.credits >= rule.preventionCredits
      : view.opponent.credits >= rule.responseRezCredits;
  });
}

/** Only a direct printed-cost gain followed by unpreventable Core damage.
 * The publicity loss precedes simultaneous flatline in win-conditions.
 * No prediction across a possible Corp response, including a rez alone. */
export function quoteRunnerPublicityCloseout(
  view: PlayerView,
  action: LegalAction,
) {
  if (
    view.side !== "runner" ||
    view.activeSide !== "runner" ||
    view.winner ||
    view.timingPoint !== "runner_action.main" ||
    action.type !== "play_event"
  )
    return;
  const source = view.own.gripOrHq.find(
    (card) => card.instanceId === action.source,
  );
  if (
    !source?.known ||
    source.type !== "event" ||
    source.owner !== "runner" ||
    source.controller !== "runner" ||
    source.definitionId === undefined
  )
    return;
  const definition = CARD_DEFINITIONS_BY_ID[source.definitionId];
  if (definition?.type !== "event" || definition.playCost?.kind !== "fixed")
    return;
  const ability = printedCostOnPlayImplementation(definition);
  if (ability?.costs !== "printed" || ability.effects.length !== 2) return;
  const [gain, damage] = ability.effects;
  if (
    gain?.kind !== "add_bad_publicity" ||
    gain.amount !== 1 ||
    damage?.kind !== "damage" ||
    damage.recipient !== "runner" ||
    damage.damageType !== "core" ||
    damage.preventable !== false
  )
    return;
  const capability = engineCardByDefinitionId(
    definition.id,
  )?.engine.abilities?.find((item) => item.kind === "on_play");
  if (!capability) return;
  const abilityId = canonicalCapabilityId(
    definition.id,
    capability.capabilityKey,
  );
  const clicks = onPlayCardImplementationClickCost(ability);
  const credits = fixedPlayCostCredits(definition);
  const before = view.opponent.identity?.counterDisplays?.find(
    (counter) => counter.id === "bad_publicity",
  )?.amount;
  if (
    before === undefined ||
    before + gain.amount !== BAD_PUBLICITY_LOSS_THRESHOLD ||
    !(view.own.credits >= credits && view.own.clicks >= clicks)
  )
    return;

  const matches = (offer: LegalAction) =>
    offer.type === "play_event" &&
    offer.side === "runner" &&
    offer.timingPoint === view.timingPoint &&
    offer.expiresAtStateVersion === view.stateVersion &&
    offer.source === source.instanceId &&
    offer.abilityRef?.sourceCardInstanceId === source.instanceId &&
    offer.abilityRef.sourceAbilityId === abilityId &&
    offer.payload?.cardId === source.instanceId &&
    offer.payload.cardImplementationCapabilityBindingKind ===
      "card_spec_capability_key" &&
    offer.payload.cardImplementationAbilityId === abilityId &&
    offer.payload.cardImplementationAbilityKey === capability.capabilityKey &&
    offer.payload.damageType === damage.damageType &&
    offer.payload.damageAmount === damage.amount &&
    offer.payload.unpreventableDamage === true &&
    offer.payload.preventableDamage === false &&
    offer.costs.length === 1 &&
    offer.costs[0]?.credits === credits &&
    offer.costs[0].clicks === clicks &&
    Object.keys(offer.costs[0]).length === 2 &&
    !offer.targetRequirements.length &&
    !offer.choiceRequirements?.length;
  if (
    !matches(action) ||
    !view.legalActions.some(
      (offer) => offer.actionId === action.actionId && matches(offer),
    ) ||
    possiblePublicityResponse(view)
  )
    return;

  // damage-event-resolution discards at most the remaining grip and
  // stops before recording permanent Core damage on flatline.
  const remaining = view.own.gripOrHq.length - 1;
  const handCapacityDelta = remaining < damage.amount ? 0 : -damage.amount;
  if (view.own.maxHandSize + handCapacityDelta < 0) return;
  return {
    handCountDelta: -1 - Math.min(remaining, damage.amount),
    handCapacityDelta,
    actionId: action.actionId,
    stateVersion: view.stateVersion,
    source: source.instanceId,
    definitionId: definition.id,
    abilityId,
    clicks,
    credits,
    before,
    gain: gain.amount,
    coreDamage: damage.amount,
  };
}
