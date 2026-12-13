import type { GameState, LegalAction } from "@netgrid/shared";
import { cardImplementationForDefinitionId } from "../../card-implementations/registry";
import { isInstalledCorpRoot } from "../../mechanics/maintenance-state";
import { successfulRunServerId } from "./run-server-identities";

export function storedAccessLimitRule(definitionId: number) {
  const rules = cardImplementationForDefinitionId(
    definitionId,
  )?.successfulRunFollowups?.filter(
    (r) => r.kind === "corp_stored_access_limit",
  );
  if (!rules?.length) return;
  const rule = rules[0]!;
  if (
    rules.length !== 1 ||
    rule.timing !== "after_successful_run_before_first_access" ||
    rule.target !== "fort_contents" ||
    !Number.isSafeInteger(rule.maximum) ||
    rule.maximum < 1 ||
    rule.upgradeAccess !== "source_only" ||
    rule.visibility !== "public"
  )
    throw Error("stored_access_limit_rule_invalid");
  return rule;
}

/** Bind the protection to this breach before any root access or random draw. */
export function captureFortAccessLimit(
  state: GameState,
  run: NonNullable<GameState["run"]>,
  action?: LegalAction,
) {
  const serverId = successfulRunServerId(run);
  if (
    serverId === "archives" ||
    serverId !== (run.accessServerOverride ?? run.attackedServerId)
  )
    return;
  const server = state.corp.servers.find((s) => s.id === serverId);
  if (!server) throw Error("access_limit_fort_missing");
  for (const id of server.root) {
    const card = state.cardInstances[id]!;
    if (
      !card.rezzed ||
      card.maintenance ||
      card.controller !== "corp" ||
      !isInstalledCorpRoot(state, id)
    )
      continue;
    const rule = storedAccessLimitRule(card.definitionId);
    if (!rule) continue;
    if (run.storedAccessLimits?.some((l) => l.sourceCardInstanceId === id))
      continue;
    if (run.storedAccessLimits?.some((l) => l.serverId === serverId))
      throw Error("ambiguous_upgrade_access_protection");
    (run.storedAccessLimits ??= []).push({
      runId: run.runId,
      sourceCardInstanceId: id,
      sourceDefinitionId: card.definitionId,
      serverId,
      maximum: rule.maximum,
    });
    if (action)
      action.payload = {
        ...action.payload,
        storedAccessLimitSourceDefinitionId: card.definitionId,
        storedAccessLimitMaximum: rule.maximum,
        storedAccessLimitServerId: serverId,
      };
  }
}
