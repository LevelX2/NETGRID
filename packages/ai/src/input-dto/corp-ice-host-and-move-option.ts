import { isChoiceSourceOf } from "@netgrid/shared";
import type { VisibleChoiceRequest } from "@netgrid/shared";
import type { ChoiceContext } from "./choice-context";
import { isNonNegativeSafeInteger } from "./values";

type Option = VisibleChoiceRequest["options"][number];
type Metadata = Option["metadata"];

export function sanitizeCorpIceHostAndMoveOption(
  context: ChoiceContext,
  option: Option,
  previous: Metadata,
): Metadata {
  const { choice, playerViewSide, playerViewStateVersion, servers } = context;
  const source = choice.source;
  if (
    playerViewSide !== "corp" ||
    choice.side !== "corp" ||
    choice.stateVersion !== playerViewStateVersion ||
    option.id === "decline"
  )
    return previous;
  const metadata = option.metadata;
  if (source === "corp.start_ice_convoy") {
    const from = servers.find(({ id }) => id === metadata?.sourceServerId);
    const to = servers.find(({ id }) => id === metadata?.targetServerId);
    const fromIndex = metadata?.sourceIcePosition,
      toIndex = metadata?.targetIcePosition;
    const co = metadata?.targetCardInstanceId;
    if (
      !metadata ||
      !from ||
      !to ||
      from.id === to.id ||
      option.value !== to.id ||
      !isNonNegativeSafeInteger(fromIndex) ||
      !isNonNegativeSafeInteger(toIndex) ||
      from.ice[fromIndex]?.instanceId !== choice.sourceCardInstanceId ||
      (co !== undefined &&
        (from.ice[fromIndex - 1]?.instanceId !== co ||
          !from.ice[fromIndex - 1]?.known)) ||
      toIndex !== to.ice.length + Number(co !== undefined) ||
      !isNonNegativeSafeInteger(metadata.amount)
    )
      throw Error("corp_start_ice_convoy_choice_metadata_invalid");
    return {
      amount: metadata.amount,
      sourceServerId: from.id,
      targetServerId: to.id,
      sourceIcePosition: fromIndex,
      targetIcePosition: toIndex,
      ...(co !== undefined ? { targetCardInstanceId: co } : {}),
    };
  }
  if (isChoiceSourceOf(source, "subroutine.corp_burn_hosted_ice")) {
    const pay = context.publicSetAside?.find(
      (c) =>
        c.known &&
        c.type === "ice" &&
        c.hostedOn === choice.sourceCardInstanceId &&
        c.instanceId === metadata?.sourceCardInstanceId,
    );
    const target = context.opponentRig?.find(
      (c) =>
        c.known &&
        c.type === "program" &&
        c.instanceId === metadata?.targetCardInstanceId,
    );
    if (
      !pay ||
      !target ||
      pay.definitionId === undefined ||
      target.definitionId === undefined ||
      option.value !== target.instanceId ||
      pay.definitionId !== metadata?.sourceDefinitionId ||
      target.definitionId !== metadata?.targetDefinitionId
    )
      throw Error("corp_burn_hosted_ice_choice_metadata_invalid");
    return {
      sourceCardInstanceId: pay.instanceId,
      sourceDefinitionId: pay.definitionId,
      targetCardInstanceId: target.instanceId,
      targetDefinitionId: target.definitionId,
    };
  }
  if (source === "corp.ice_redistribution:place") {
    const ice = servers
      .flatMap((s) => s.ice)
      .find(
        (c) =>
          c.known &&
          c.type === "ice" &&
          c.instanceId === metadata?.sourceCardInstanceId,
      );
    const target = servers.find((s) => s.id === metadata?.targetServerId);
    const position = metadata?.targetIcePosition;
    if (
      !ice ||
      !target ||
      option.value !== target.id ||
      !isNonNegativeSafeInteger(position) ||
      position > target.ice.length + choice.options.length ||
      option.id !== `place_${target.id}_${position}`
    )
      throw Error("corp_ice_redistribution_place_metadata_invalid");
    return {
      sourceCardInstanceId: ice.instanceId,
      targetServerId: target.id,
      targetIcePosition: position,
    };
  }
  if (source === "corp.ice_redistribution:rez") {
    const ice = servers
      .flatMap((s) => s.ice)
      .find(
        (c) =>
          c.known &&
          c.type === "ice" &&
          !c.rezzed &&
          c.instanceId === metadata?.targetCardInstanceId,
      );
    if (
      !ice ||
      option.value !== ice.instanceId ||
      !metadata ||
      !isNonNegativeSafeInteger(metadata.creditCost) ||
      !isNonNegativeSafeInteger(metadata.amount)
    )
      throw Error("corp_ice_redistribution_rez_metadata_invalid");
    return {
      targetCardInstanceId: ice.instanceId,
      creditCost: metadata.creditCost,
      amount: metadata.amount,
    };
  }
  return previous;
}
