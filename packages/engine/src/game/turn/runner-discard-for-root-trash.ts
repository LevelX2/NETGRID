import {
  canonicalCapabilityId,
  engineCardByDefinitionId,
} from "@netgrid/cards/engine";
import type { CardInstanceId, GameState, LegalAction } from "@netgrid/shared";
import { persistentFortCounterExposureActive } from "../mechanics/fort-counter-exposure";
import { minimumPlayCostCredits } from "../payment/play-cost";
import { definitionFor } from "../state/card-server-lookup";
import { discardHandCard } from "../state/zone-mutation";
import type { buildLegalAction } from "./action-builders";

function sources(state: GameState) {
  return state.runner.rig.resources.filter((id) => {
    const instance = state.cardInstances[id];
    return (
      instance?.faceup &&
      instance.controller === "runner" &&
      engineCardByDefinitionId(instance.definitionId)?.engine
        .runnerDiscardPriceRootTrash?.kind ===
        "discard_grip_then_trash_cheaper_public_root"
    );
  });
}
function eligibleTargets(state: GameState) {
  return state.corp.servers.flatMap((server) =>
    server.root.flatMap((id) => {
      const instance = state.cardInstances[id];
      if (
        !instance ||
        instance.zone.side !== "corp" ||
        instance.zone.zone !== "serverRoot" ||
        instance.zone.serverId !== server.id ||
        (!instance.rezzed &&
          !instance.faceup &&
          !persistentFortCounterExposureActive(state, server.id))
      )
        return [];
      const target = definitionFor(state, id);
      return (target.type === "asset" || target.type === "upgrade") &&
        typeof target.trashCost === "number"
        ? [
            {
              id,
              serverId: server.id,
              threshold: target.trashCost,
              definitionId: target.id,
              title: target.title,
            },
          ]
        : [];
    }),
  );
}
function gripCosts(state: GameState) {
  return state.runner.grip
    .filter((id) => state.cardInstances[id]?.owner === "runner")
    .map((id) => {
      const card = definitionFor(state, id);
      return {
        id,
        definitionId: card.id,
        title: card.title,
        price:
          card.type === "event"
            ? minimumPlayCostCredits(card)
            : (card.installCost ?? 0),
      };
    });
}
export function runnerDiscardForRootTrashActions(
  state: GameState,
  build: typeof buildLegalAction,
) {
  if (
    state.activeSide !== "runner" ||
    state.phase !== "runner_action_phase" ||
    state.runner.clicks < 1
  )
    return [];
  const sourceIds = sources(state);
  if (!sourceIds.length) return [];
  const targets = eligibleTargets(state),
    discards = gripCosts(state);
  return sourceIds.flatMap((id) => {
    const source = definitionFor(state, id);
    const spec = engineCardByDefinitionId(source.id)!.engine
      .runnerDiscardPriceRootTrash!;
    const cap = canonicalCapabilityId(source.id, spec.capabilityKey);
    return targets.flatMap((target) =>
      discards.map((discard) => {
        const a = build(
          state,
          "runner",
          "trigger_ability",
          `${source.title}: ${discard.title} → ${target.title}`,
          id,
          [{ clicks: 1 }],
          {
            cardId: id,
            sourceDefinitionId: source.id,
            runnerDiscardForRootTrash: true,
            cardImplementationCapabilityBindingKind: "card_spec_capability_key",
            cardImplementationAbilityKey: spec.capabilityKey,
            cardImplementationAbilityId: cap,
            targetCardId: target.id,
            serverId: target.serverId,
            runnerRootTrashTargetDefinitionId: target.definitionId,
            runnerRootTrashDiscardId: discard.id,
            runnerRootTrashDiscardDefinitionId: discard.definitionId,
            runnerRootTrashDiscardPrice: discard.price,
            runnerRootTrashThreshold: target.threshold,
          },
          { abilityRef: { sourceCardInstanceId: id, sourceAbilityId: cap } },
        );
        a.actionId += `:${discard.id}:${target.id}`;
        a.visibility = "private_to_actor";
        return a;
      }),
    );
  });
}
export function resolveRunnerDiscardForRootTrash(
  state: GameState,
  action: LegalAction,
  spend: (state: GameState, side: "runner") => void,
  trash: (state: GameState, id: CardInstanceId, action: LegalAction) => void,
) {
  const p = action.payload;
  const target = eligibleTargets(state).find((x) => x.id === p?.targetCardId);
  const discard = gripCosts(state).find(
    (x) => x.id === p?.runnerRootTrashDiscardId,
  );
  if (
    action.side !== "runner" ||
    state.activeSide !== "runner" ||
    state.phase !== "runner_action_phase" ||
    !sources(state).includes(action.source) ||
    state.runner.clicks < 1 ||
    !target ||
    !discard ||
    target.definitionId !== p?.runnerRootTrashTargetDefinitionId ||
    target.threshold !== p?.runnerRootTrashThreshold ||
    discard.definitionId !== p?.runnerRootTrashDiscardDefinitionId ||
    discard.price !== p?.runnerRootTrashDiscardPrice
  )
    throw Error("runner_discard_root_trash_offer_invalid");
  spend(state, "runner");
  discardHandCard(state, "runner", discard.id);
  if (discard.price > target.threshold) trash(state, target.id, action);
  action.payload = {
    ...action.payload,
    runnerRootTrashResult:
      discard.price > target.threshold ? "trashed" : "insufficient",
    actionCostClicks: 1,
    sourceDefinitionId: definitionFor(state, action.source).id,
  };
}
