import { engineCardByDefinitionId } from "@netgrid/cards/engine";
import type {
  CardDefinitionId,
  CardInstanceId,
  GameState,
  LegalAction,
} from "@netgrid/shared";
export const RUNNER_PUBLIC_ZONE_RESOURCE_TRASH =
  "operation_unique_public_resource_trash";
export function finishRunnerPublicZoneDisruption(
  state: GameState,
  action: LegalAction,
  sourceId: CardInstanceId,
  targetDefinitionId: CardDefinitionId,
  result: "trashed" | "prevented" | "removed",
) {
  const source = state.cardInstances[sourceId];
  const rule =
    source && engineCardByDefinitionId(source.definitionId)?.engine.corpUtility;
  if (
    !source ||
    !state.corp.archives.includes(sourceId) ||
    rule?.kind !== "trash_unique_resource_or_remove_heap_then_bad_publicity" ||
    !Number.isSafeInteger(rule.badPublicity) ||
    rule.badPublicity < 1
  )
    throw Error("operation_runner_public_zone_source_unbound");
  state.corp.badPublicity += rule.badPublicity;
  action.payload = {
    ...action.payload,
    sourceDefinitionId: source.definitionId,
    runnerPublicZoneSourceDefinitionId: source.definitionId,
    runnerPublicZoneTargetDefinitionId: targetDefinitionId,
    runnerPublicZoneResult: result,
    runnerPublicZoneBadPublicity: rule.badPublicity,
  };
}
