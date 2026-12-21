import {
  type PlayerView,
  type VisibleCard,
  type VisibleChoiceRequest,
} from "@netgrid/shared";
import { isExistingRunServerId } from "./values";

export function sanitizeChoiceOptionMetadata(
  value: unknown,
  ownRig: readonly VisibleCard[],
  servers: readonly PlayerView["servers"][number][],
):
  | NonNullable<VisibleChoiceRequest["options"][number]["metadata"]>
  | undefined {
  if (!value || typeof value !== "object" || Array.isArray(value))
    return undefined;
  const metadata = value as Record<string, unknown>;
  const result: NonNullable<
    VisibleChoiceRequest["options"][number]["metadata"]
  > = {};
  const ids = metadata.licenseTrashTargetDefinitionIds;
  const price = metadata.licenseTrashPrintedInstallCredits;
  const count = metadata.licenseTrashTargetCount;
  if (
    typeof ids === "string" &&
    /^[1-9]\d*(,[1-9]\d*)?$/.test(ids) &&
    (count === 1 || count === 2) &&
    ids.split(",").length === count &&
    typeof price === "number" &&
    Number.isSafeInteger(price) &&
    price >= 0
  ) {
    result.licenseTrashTargetDefinitionIds = ids;
    result.licenseTrashPrintedInstallCredits = price;
    result.licenseTrashTargetCount = count;
  }
  const amount = metadata.amount;
  if (typeof amount === "number" && Number.isSafeInteger(amount) && amount >= 0)
    result.amount = amount;
  if (metadata.discardCreditGainUnknown === true) {
    if (metadata.discardCreditGain !== undefined)
      throw Error("corp_discard_reward_unknown_with_amount");
    result.discardCreditGainUnknown = true;
  } else if (metadata.discardCreditGain !== undefined) {
    if (
      typeof metadata.discardCreditGain !== "number" ||
      !Number.isSafeInteger(metadata.discardCreditGain) ||
      metadata.discardCreditGain < 0
    )
      throw Error("corp_discard_reward_amount_invalid");
    result.discardCreditGain = metadata.discardCreditGain;
  }
  const creditCost = metadata.creditCost;
  if (
    typeof creditCost === "number" &&
    Number.isInteger(creditCost) &&
    creditCost >= 0
  )
    result.creditCost = creditCost;
  const postBidTraceLinkDelta = metadata.postBidTraceLinkDelta;
  if (
    typeof postBidTraceLinkDelta === "number" &&
    Number.isInteger(postBidTraceLinkDelta) &&
    postBidTraceLinkDelta > 0
  )
    result.postBidTraceLinkDelta = postBidTraceLinkDelta;
  const delayedInstallRemainingCounters =
    metadata.delayedInstallRemainingCounters;
  if (
    typeof delayedInstallRemainingCounters === "number" &&
    Number.isInteger(delayedInstallRemainingCounters) &&
    delayedInstallRemainingCounters >= 0
  )
    result.delayedInstallRemainingCounters = delayedInstallRemainingCounters;
  if (typeof metadata.delayedInstallRequiresProgramTrash === "boolean") {
    result.delayedInstallRequiresProgramTrash =
      metadata.delayedInstallRequiresProgramTrash;
  }
  const targetServerId = metadata.targetServerId;
  const targetIcePosition = metadata.targetIcePosition;
  const targetServer =
    typeof targetServerId === "string"
      ? servers.find((server) => server.id === targetServerId)
      : undefined;
  if (
    targetServer &&
    isExistingRunServerId(targetServerId) &&
    typeof targetIcePosition === "number" &&
    Number.isSafeInteger(targetIcePosition) &&
    targetIcePosition >= 0 &&
    targetIcePosition < targetServer.ice.length
  ) {
    result.targetServerId = targetServerId;
    result.targetIcePosition = targetIcePosition;
  }
  const sourceCardInstanceId = metadata.sourceCardInstanceId;
  if (
    typeof sourceCardInstanceId === "string" &&
    ownRig.some(
      (card) => card.known && card.instanceId === sourceCardInstanceId,
    )
  ) {
    result.sourceCardInstanceId = sourceCardInstanceId;
  }
  const targetCardInstanceId = metadata.targetCardInstanceId;
  if (
    typeof targetCardInstanceId === "string" &&
    servers.some((server) =>
      server.ice.some(
        (card) => card.known && card.instanceId === targetCardInstanceId,
      ),
    )
  ) {
    result.targetCardInstanceId = targetCardInstanceId;
  }
  return Object.keys(result).length > 0 ? result : undefined;
}
