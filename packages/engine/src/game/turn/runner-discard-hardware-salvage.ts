import { applyCreditGain } from "../economy/credit-gain";
import {
  canonicalCapabilityId,
  engineCardByDefinitionId,
} from "@netgrid/cards/engine";
import type { CardInstanceId, GameState, LegalAction } from "@netgrid/shared";
import { runnerGripDiscardPrices } from "../payment/runner-grip-discard-price";
import { definitionFor } from "../state/card-server-lookup";
import { discardHandCard } from "../state/zone-mutation";
import type { buildLegalAction } from "./action-builders";

function binding(state: GameState, id: CardInstanceId) {
  const c = state.cardInstances[id];
  if (
    !c?.faceup ||
    c.controller !== "runner" ||
    c.maintenance ||
    !state.runner.rig.resources.includes(id)
  )
    return;
  const rule = engineCardByDefinitionId(c.definitionId)?.engine
    .runnerDiscardHardwareSalvage;
  if (!rule) return;
  return {
    rule,
    definition: definitionFor(state, id),
    capability: canonicalCapabilityId(c.definitionId, rule.capabilityKey),
  };
}
function accessible(state: GameState) {
  return (
    state.activeSide === "runner" &&
    state.timingPoint === "runner_action.main" &&
    !state.run &&
    !state.pendingChoice &&
    state.runner.clicks >= 1
  );
}
function payout(card: ReturnType<typeof runnerGripDiscardPrices>[number]) {
  return card.cardType === "hardware" ? Math.ceil(card.price / 2) : 0;
}
export function runnerHardwareSalvageActions(
  state: GameState,
  build: typeof buildLegalAction,
) {
  if (!accessible(state)) return [];
  const sources = state.runner.rig.resources.flatMap((id) => {
    const spec = binding(state, id);
    return spec ? [{ id, ...spec }] : [];
  });
  if (!sources.length) return [];
  return runnerGripDiscardPrices(state).flatMap((discard) =>
    sources.map(({ id, rule, definition, capability }) => {
      const a = build(
        state,
        "runner",
        "trigger_ability",
        `${definition.title}: ${discard.title} abwerfen`,
        id,
        [{ clicks: 1 }],
        {
          cardId: id,
          sourceDefinitionId: definition.id,
          runnerDiscardHardwareSalvage: true,
          salvageDiscardId: discard.id,
          salvageDiscardDefinitionId: discard.definitionId,
          salvageDiscardPrintedPrice: discard.price,
          salvageDiscardIsHardware: discard.cardType === "hardware",
          salvageRewardCredits: payout(discard),
          cardImplementationCapabilityBindingKind: "card_spec_capability_key",
          cardImplementationAbilityKey: rule.capabilityKey,
          cardImplementationAbilityId: capability,
        },
        {
          abilityRef: { sourceCardInstanceId: id, sourceAbilityId: capability },
        },
      );
      a.actionId += `:salvage:${discard.id}`;
      a.visibility = "private_to_actor";
      return a;
    }),
  );
}
export function resolveHardwareSalvage(
  state: GameState,
  action: LegalAction,
  spendClick: (state: GameState, side: "runner") => void,
) {
  const p = action.payload;
  const source = binding(state, action.source);
  const discard = runnerGripDiscardPrices(state).find(
    (card) => card.id === p?.salvageDiscardId,
  );
  if (
    !accessible(state) ||
    !source ||
    !p ||
    !discard ||
    action.side !== "runner" ||
    action.expiresAtStateVersion !== state.stateVersion ||
    action.abilityRef?.sourceCardInstanceId !== action.source ||
    action.abilityRef.sourceAbilityId !== source.capability ||
    p.cardId !== action.source ||
    p.sourceDefinitionId !== source.definition.id ||
    p.salvageDiscardDefinitionId !== discard.definitionId ||
    p.salvageDiscardPrintedPrice !== discard.price ||
    p.salvageDiscardIsHardware !== (discard.cardType === "hardware") ||
    p.salvageRewardCredits !== payout(discard) ||
    action.costs.length !== 1 ||
    action.costs[0]?.clicks !== 1
  )
    throw Error("runner_hardware_salvage_offer_unbound");
  spendClick(state, "runner");
  discardHandCard(state, "runner", discard.id);
  const credits = payout(discard);
  const earned =
    credits === 0
      ? 0
      : applyCreditGain(state, {
          side: "runner",
          baseAmount: credits,
          source: {
            kind: "card_effect",
            sourceDefinitionId: source.definition.id,
            sourceCardId: action.source,
            gainOrdinal: 1,
            reason: "runner_hardware_salvage",
          },
        }).creditedAmount;
  action.payload = {
    ...p,
    salvageResolved: true,
    salvageRewardCredits: earned,
    salvageCreditsAfter: state.runner.credits,
  };
}
