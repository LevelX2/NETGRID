import type { GameState } from "@netgrid/shared";
import { cardImplementationForDefinitionId } from "../../card-implementations/registry";
import { definitionFor } from "../state/card-server-lookup";
import { currentAccessIdentity } from "../state/maintenance-state";

function closed(
  value: unknown,
  keys: string[],
): value is Record<string, unknown> {
  return (
    typeof value === "object" &&
    value !== null &&
    !Array.isArray(value) &&
    Object.keys(value).length === keys.length &&
    Object.keys(value).every((key) => keys.includes(key))
  );
}

export function validateMaintenanceAccessState(
  errors: string[],
  state: GameState,
): void {
  const accessId = currentAccessIdentity(state);
  const decisions = state.run?.accessProtectionDecisions;
  if (
    decisions !== undefined &&
    (!closed(decisions, ["accessId", "sourceCardIds"]) ||
      !accessId ||
      decisions.accessId !== accessId ||
      !Array.isArray(decisions.sourceCardIds) ||
      decisions.sourceCardIds.some(
        (id) => typeof id !== "string" || !state.cardInstances[id],
      ) ||
      new Set(decisions.sourceCardIds).size !== decisions.sourceCardIds.length)
  )
    errors.push("Maintenance decision has invalid access binding.");
  const contributions = state.run?.accessTrashContributions;
  if (contributions === undefined) return;
  if (!Array.isArray(contributions)) {
    errors.push("Access trash contributions must be an array.");
    return;
  }
  const seen = new Set<string>();
  for (const c of contributions) {
    if (
      !closed(c, [
        "accessId",
        "sourceCardInstanceId",
        "sourceDefinitionId",
        "sourceTitle",
        "targetCardInstanceId",
        "serverId",
        "amount",
      ])
    ) {
      errors.push("Access trash contribution has an invalid shape.");
      continue;
    }
    const source = state.cardInstances[c.sourceCardInstanceId];
    const rule =
      source &&
      cardImplementationForDefinitionId(source.definitionId)?.maintenance
        ?.accessProtection;
    if (
      !source ||
      source.definitionId !== c.sourceDefinitionId ||
      !rule ||
      rule.contribution.amount !== c.amount ||
      definitionFor(state, c.sourceCardInstanceId).title !== c.sourceTitle
    )
      errors.push("Access trash contribution has invalid source provenance.");
    const target = state.cardInstances[c.targetCardInstanceId];
    if (
      !accessId ||
      c.accessId !== accessId ||
      c.targetCardInstanceId !== state.run?.accessedCardId ||
      c.serverId !== state.run?.breach?.serverId ||
      !target ||
      !Number.isSafeInteger(c.amount) ||
      c.amount <= 0 ||
      c.sourceCardInstanceId === c.targetCardInstanceId ||
      !Array.isArray(decisions?.sourceCardIds) ||
      !decisions.sourceCardIds.includes(c.sourceCardInstanceId)
    )
      errors.push(
        "Access trash contribution has invalid current access binding.",
      );
    if (seen.has(c.sourceCardInstanceId))
      errors.push("Duplicate current access source contribution.");
    seen.add(c.sourceCardInstanceId);
  }
}
