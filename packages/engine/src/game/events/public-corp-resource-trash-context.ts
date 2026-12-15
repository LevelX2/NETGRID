import type { LegalAction } from "@netgrid/shared";

/** These fields describe an already-paid action on a public Runner resource. */
export function applyPublicCorpResourceTrashContext(
  legalAction: LegalAction,
  context: Record<string, unknown>,
): void {
  const payload = legalAction.payload;
  const result = payload?.runnerPublicZoneResult;
  if (result !== undefined) {
    if (
      !["attempted", "trashed", "prevented", "removed"].includes(
        String(result),
      ) ||
      !Number.isSafeInteger(payload?.runnerPublicZoneSourceDefinitionId) ||
      !Number.isSafeInteger(payload?.runnerPublicZoneTargetDefinitionId) ||
      (result !== "attempted" &&
        !Number.isSafeInteger(payload?.runnerPublicZoneBadPublicity))
    )
      throw Error("public_runner_zone_disruption_unbound");
    context.sourceDefinitionId = payload!.runnerPublicZoneSourceDefinitionId;
    context.runnerPublicZoneResult = result;
    context.runnerPublicZoneTargetDefinitionId =
      payload!.runnerPublicZoneTargetDefinitionId;
    if (result !== "attempted")
      context.runnerPublicZoneBadPublicity =
        payload!.runnerPublicZoneBadPublicity;
  }
  if (
    legalAction.side !== "corp" ||
    legalAction.type !== "trigger_ability" ||
    payload?.corpAbility !== "trash_installed_runner_resource_source"
  )
    return;
  if (payload.abilityKind === "corp_return_installed_runner_resource") {
    if (
      !Number.isSafeInteger(payload.corpReturnedRunnerResourceDefinitionId) ||
      !Number.isSafeInteger(payload.trashCostPaid)
    )
      throw Error("public_runner_resource_return_unbound");
    context.corpReturnedRunnerResourceDefinitionId =
      payload.corpReturnedRunnerResourceDefinitionId;
    context.corpResourceReturnCost = payload.trashCostPaid;
    return;
  }
  if (
    payload.abilityKind !== "corp_trash_installed_runner_resource" ||
    typeof payload.trashCannotBePrevented !== "boolean"
  )
    throw Error("public_corp_resource_trash_contract_missing");
  context.corpAbility = payload.corpAbility;
  context.trashCannotBePrevented = payload.trashCannotBePrevented;
}
