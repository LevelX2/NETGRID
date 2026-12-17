import type { CardInstanceId, GameState, LegalAction } from "@netgrid/shared";
import {
  activeCardImplementationModifiersForCorpRoot,
  corpServerIdForInstalledCard,
  isPublicRezzedCorpRootModifier,
} from "./card-implementation-modifiers";

/** Called by the common trash mutation before the source leaves installation.
 * No snapshot on derez, uninstall, inactive trash, or trash outside a run. */
export function snapshotPersistentTrashCostModifiersForSource(
  state: GameState,
  sourceId: CardInstanceId,
  action?: LegalAction,
): void {
  const run = state.run;
  if (!run) return;
  const serverId = corpServerIdForInstalledCard(state, sourceId);
  if (!serverId) return;
  const snapshots = activeCardImplementationModifiersForCorpRoot(
    state,
    "trash_cost",
  )
    .filter(
      ({ sourceCardInstanceId, modifier }) =>
        sourceCardInstanceId === sourceId &&
        modifier.persistsUntilRunEndIfSourceTrashed === true &&
        modifier.sameServerAsSource &&
        modifier.operation === "increase" &&
        isPublicRezzedCorpRootModifier(modifier),
    )
    .map(({ modifier, sourceDefinition }) => ({
      runId: run.runId,
      sourceCardInstanceId: sourceId,
      sourceDefinitionId: sourceDefinition.id,
      sourceTitle: sourceDefinition.title,
      serverId,
      amount: modifier.amount,
      appliesToCardType: modifier.appliesTo.cardType,
      targetScope: modifier.targetScope ?? ("installed" as const),
      includeSource: modifier.includeSource === true,
    }));
  if (!snapshots.length) return;
  run.trashCostModifierSnapshots = [
    ...(run.trashCostModifierSnapshots ?? []),
    ...snapshots,
  ];
  if (action)
    action.payload = {
      ...action.payload,
      runTrashCostPersistedJson: JSON.stringify([
        ...JSON.parse(
          String(action.payload?.runTrashCostPersistedJson ?? "[]"),
        ),
        ...snapshots,
      ]),
    };
}

/** Every normal, unsuccessful, redirected or interrupted run end uses this. */
export function clearRunTrashCostModifiers(
  state: GameState,
  action?: LegalAction,
): void {
  const snapshots = state.run?.trashCostModifierSnapshots;
  if (!snapshots?.length) return;
  if (action)
    action.payload = {
      ...action.payload,
      runTrashCostExpiredJson: JSON.stringify(snapshots),
    };
  delete state.run!.trashCostModifierSnapshots;
}
