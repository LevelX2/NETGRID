import {
  assertRunnerMayTrashCorpCards,
  runnerMayTrashCorpCards,
} from "../../ability-engine/runner-corp-trash-prohibition";
import {
  canonicalCapabilityId,
  engineCardByDefinitionId,
} from "@netgrid/cards/engine";
import type { CardInstanceId, GameState, LegalAction } from "@netgrid/shared";
import { persistentFortCounterExposureActive } from "../mechanics/fort-counter-exposure";
import { runnerGripDiscardPrices } from "../payment/runner-grip-discard-price";
import { runnerTrashBlockedInFort } from "../run/fort-trash-protection";
import { openInstalledIceTrashAttempt } from "../run/installed-ice-trash-protection";
import { definitionFor } from "../state/card-server-lookup";
import { publicInstallationOf } from "../state/public-installation";
import { discardHandCard } from "../state/zone-mutation";
import { runnerRemembersInstalledExposure } from "../view/installed-exposure-memory";
import type { buildLegalAction } from "./action-builders";

function sourceBinding(state: GameState, id: CardInstanceId) {
  const instance = state.cardInstances[id];
  if (
    !instance?.faceup ||
    instance.controller !== "runner" ||
    !state.runner.rig.resources.includes(id)
  )
    return;
  return engineCardByDefinitionId(instance.definitionId)?.engine
    .runnerDiscardPriceRootTrash;
}
function eligibleBlackIce(state: GameState) {
  return state.corp.servers.flatMap((server) =>
    server.ice.flatMap((id) => {
      const instance = state.cardInstances[id];
      if (
        !instance ||
        instance.zone.side !== "corp" ||
        instance.zone.zone !== "serverIce" ||
        instance.zone.serverId !== server.id ||
        (!instance.rezzed &&
          !instance.faceup &&
          !instance.publiclyKnownInstallation &&
          !runnerRemembersInstalledExposure(state, id, "ice"))
      )
        return [];
      const target = definitionFor(state, id);
      return target.type === "ice" &&
        target.subtypes.some((s) => s.replaceAll(" ", "_") === "black_ice") &&
        typeof target.rezCost === "number"
        ? [
            {
              id,
              serverId: server.id,
              threshold: target.rezCost,
              definitionId: target.id,
              title: target.title,
            },
          ]
        : [];
    }),
  );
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
export function runnerDiscardForRootTrashActions(
  state: GameState,
  build: typeof buildLegalAction,
) {
  if (
    !runnerMayTrashCorpCards(state) ||
    state.activeSide !== "runner" ||
    state.phase !== "runner_action_phase" ||
    state.runner.clicks < 1
  )
    return [];
  const sources = state.runner.rig.resources.flatMap((id) => {
    const spec = sourceBinding(state, id);
    return spec ? [{ id, spec }] : [];
  });
  if (!sources.length) return [];
  const discards = runnerGripDiscardPrices(state);
  if (!discards.length) return [];
  return sources.flatMap(({ id, spec }) => {
    const source = definitionFor(state, id);
    const blackIce = spec.kind === "discard_grip_then_trash_public_black_ice";
    const targets = (
      blackIce ? eligibleBlackIce(state) : eligibleTargets(state)
    ).filter((target) => !runnerTrashBlockedInFort(state, target.id));
    const cap = canonicalCapabilityId(source.id, spec.capabilityKey);
    return targets.flatMap((target) =>
      discards.flatMap((discard) => {
        if (blackIce && discard.price < target.threshold) return [];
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
            ...(blackIce
              ? { runnerDiscardForBlackIce: true }
              : { runnerDiscardForRootTrash: true }),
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
        const targetRef =
          state.cardInstances[target.id]!.owner === "runner"
            ? target.id
            : publicInstallationOf(state, target.id);
        a.actionId += `:${discard.id}:${targetRef}`;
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
  assertRunnerMayTrashCorpCards(state);
  const spec = sourceBinding(state, action.source);
  const blackIce = spec?.kind === "discard_grip_then_trash_public_black_ice";
  const target = (
    blackIce ? eligibleBlackIce(state) : eligibleTargets(state)
  ).find((x) => x.id === p?.targetCardId);
  const discard = runnerGripDiscardPrices(state).find(
    (x) => x.id === p?.runnerRootTrashDiscardId,
  );
  if (
    action.side !== "runner" ||
    state.activeSide !== "runner" ||
    state.phase !== "runner_action_phase" ||
    !spec ||
    (blackIce
      ? p?.runnerDiscardForBlackIce !== true
      : p?.runnerDiscardForRootTrash !== true) ||
    action.expiresAtStateVersion !== state.stateVersion ||
    action.abilityRef?.sourceCardInstanceId !== action.source ||
    action.abilityRef.sourceAbilityId !==
      canonicalCapabilityId(
        definitionFor(state, action.source).id,
        spec.capabilityKey,
      ) ||
    state.runner.clicks < 1 ||
    !target ||
    !discard ||
    target.definitionId !== p?.runnerRootTrashTargetDefinitionId ||
    target.threshold !== p?.runnerRootTrashThreshold ||
    discard.definitionId !== p?.runnerRootTrashDiscardDefinitionId ||
    discard.price !== p?.runnerRootTrashDiscardPrice ||
    (blackIce && discard.price < target.threshold)
  )
    throw Error("runner_discard_root_trash_offer_invalid");
  spend(state, "runner");
  discardHandCard(state, "runner", discard.id);
  const sourceDefinitionId = definitionFor(state, action.source).id;
  const attemptsTrash = blackIce || discard.price > target.threshold;
  const suspended =
    blackIce &&
    openInstalledIceTrashAttempt(state, action, target.id, sourceDefinitionId);
  if (attemptsTrash && !suspended) trash(state, target.id, action);
  // Damage Control can still defer the move even without a rez/prevention offer.
  const pending =
    blackIce && state.cardInstances[target.id]?.zone.zone === "serverIce";
  action.payload = {
    ...action.payload,
    runnerRootTrashResult: !attemptsTrash
      ? "insufficient"
      : pending
        ? "attempted"
        : "trashed",
    actionCostClicks: 1,
    sourceDefinitionId,
  };
}
