import type { CardInstanceId, GameState, LegalAction } from "@netgrid/shared";
import { canonicalCapabilityId } from "@netgrid/cards/engine";
import { CARD_DEFINITIONS_BY_ID } from "../../card-definitions";
import { cardImplementationForDefinitionId } from "../../card-implementations/registry";
import { projectedIceSubtypeSet } from "../../ability-engine/encounter-rolled-ice-subtype";
import { buildLegalAction } from "../turn/action-builders";
import {
  availableRunnerRunCreditPool,
  spendRunnerRunCredits,
} from "./run-duration-payment";

const kind = "convert_just_passed_ice_subtype";

export function passedIceSubtypeConversionActions(
  state: GameState,
): LegalAction[] {
  const run = state.run;
  const receipt = run?.fullyBrokenByOneBreakerPending;
  if (
    !run ||
    run.phase !== "movement" ||
    state.timingPoint !== "run.jack_out_window" ||
    state.activeSide !== "runner" ||
    !receipt ||
    run.fullyBrokenPassedIcePendingId !== receipt.iceId ||
    !run.fullyBrokenIceIds?.includes(receipt.iceId)
  )
    return [];
  const source = state.cardInstances[receipt.breakerId];
  const target = state.cardInstances[receipt.iceId];
  const targetServer =
    target?.zone.side === "corp" && target.zone.zone === "serverIce"
      ? target.zone.serverId
      : undefined;
  if (
    !source ||
    !target ||
    !target.rezzed ||
    !target.faceup ||
    target.zone.side !== "corp" ||
    target.zone.zone !== "serverIce" ||
    !state.corp.servers.some(
      (s) => s.id === targetServer && s.ice.includes(receipt.iceId),
    ) ||
    source.controller !== "runner" ||
    source.maintenance ||
    !source.faceup ||
    !state.runner.rig.programs.includes(receipt.breakerId)
  )
    return [];
  const rule = cardImplementationForDefinitionId(
    source.definitionId,
  )?.runnerUtilityLongtail;
  const definition = CARD_DEFINITIONS_BY_ID[target.definitionId];
  if (
    rule?.kind !== kind ||
    rule.visibility !== "public" ||
    definition?.type !== "ice" ||
    availableRunnerRunCreditPool({ state }) < rule.credits
  )
    return [];
  const types = projectedIceSubtypeSet(definition, target);
  const abilityId = canonicalCapabilityId(
    source.definitionId,
    rule.capabilityKey,
  );
  return rule.from
    .filter((subtype) => types.includes(subtype))
    .map((subtype) =>
      buildLegalAction(
        state,
        "runner",
        "trigger_ability",
        `${CARD_DEFINITIONS_BY_ID[source.definitionId]?.title ?? ""}: ${subtype === "wall" ? "Wall" : "Sentry"} → Code Gate`,
        receipt.breakerId,
        [{ credits: rule.credits }],
        {
          cardId: receipt.breakerId,
          sourceDefinitionId: source.definitionId,
          runnerUtilityAbility: kind,
          selectedSubtype: subtype,
          cardImplementationCapabilityBindingKind: "card_spec_capability_key",
          cardImplementationAbilityKey: rule.capabilityKey,
          cardImplementationAbilityId: abilityId,
          targetIceId: receipt.iceId,
          targetIceDefinitionId: target.definitionId,
          convertedIceSubtypeFrom: subtype,
          convertedIceSubtypeTo: rule.to,
          cardImplementationTrashSourceCost: true,
        },
        {
          abilityRef: {
            sourceCardInstanceId: receipt.breakerId,
            sourceAbilityId: abilityId,
          },
          effectRef: `effect.${abilityId}`,
        },
      ),
    );
}

export function executePassedIceSubtypeConversion(
  state: GameState,
  action: LegalAction,
  trashSource: (
    state: GameState,
    id: CardInstanceId,
    action: LegalAction,
  ) => void,
): void {
  const expected = passedIceSubtypeConversionActions(state).find(
    (candidate) => candidate.actionId === action.actionId,
  );
  const source = expected && state.cardInstances[expected.source];
  const rule =
    source &&
    cardImplementationForDefinitionId(source.definitionId)
      ?.runnerUtilityLongtail;
  const targetId = expected?.payload?.targetIceId;
  const from = expected?.payload?.convertedIceSubtypeFrom;
  if (
    !expected ||
    action.side !== "runner" ||
    action.source !== expected.source ||
    rule?.kind !== kind ||
    typeof targetId !== "string" ||
    (from !== "wall" && from !== "sentry")
  )
    throw Error("passed_ice_subtype_conversion_not_offered");
  const payment = spendRunnerRunCredits(
    { state },
    rule.credits,
    undefined,
    action,
  );
  if (!payment.paid)
    throw Error("passed_ice_subtype_conversion_payment_failed");
  const target = state.cardInstances[targetId]!;
  target.installedIceSubtypeConversions = [
    ...new Set<"wall" | "sentry">([
      ...(target.installedIceSubtypeConversions ?? []),
      from,
    ]),
  ].sort();
  delete state.run!.fullyBrokenByOneBreakerPending;
  trashSource(state, expected.source, action);
  action.payload = {
    ...expected.payload,
    ...action.payload,
    convertedIceSubtypeApplied: true,
    convertedIceSubtypeFrom: from,
    convertedIceSubtypeTo: rule.to,
    sourceTrashed: true,
  };
}
