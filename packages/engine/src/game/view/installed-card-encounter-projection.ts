import type { CardInstanceId, GameState, VisibleCard } from "@netgrid/shared";
import { consumePreparedIceEncounters } from "../../ability-engine/prepared-ice-encounters";
import {
  installedCardEncounterProfile,
  hasPublicInstalledCardEncounterInputs,
  captureInstalledCardEncounterSnapshot,
  requireInstalledCardEncounterSnapshot,
} from "../../ability-engine/encounter-installed-card-snapshot";

/** Conditional on encountering this ICE with the same publicly installed cards.
 * Only the encounter-local state is cloned. No future offer, payment or choice
 * is manufactured. The actual entry mutation owns the count and both results. */
export function installedCardEncounterProjection(
  state: GameState,
  iceId: CardInstanceId,
):
  | { complete: true; state: GameState; current: boolean }
  | {
      complete: false;
      reason: NonNullable<
        VisibleCard["effectiveRunQuoteUnavailable"]
      >["reason"];
    } {
  const profile = installedCardEncounterProfile(state, iceId);
  const prepared = preparedIceEncounterQuote(state, iceId);
  if ((!profile && !prepared) || state.cardInstances[iceId]?.maintenance)
    return { complete: true, state, current: true };
  if (
    state.run?.phase === "encounter_ice" &&
    state.run.encounteredIceId === iceId
  ) {
    if (profile) requireInstalledCardEncounterSnapshot(state, iceId);
    return { complete: true, state, current: true };
  }
  // Inspect public presence before any hidden definition. Resources are outside
  // the declared count, including concealed resources.
  if (profile && !hasPublicInstalledCardEncounterInputs(state, iceId))
    return { complete: false, reason: "installed_card_visibility_unproven" };
  const server = state.corp.servers.find((s) => s.ice.includes(iceId));
  if (!server || !state.cardInstances[iceId]?.rezzed)
    return { complete: false, reason: "encounter_position_or_rez_unproven" };
  const run =
    state.run && state.run.attackedServerId === server.id
      ? structuredClone(state.run)
      : undefined;
  const projected: GameState = {
    ...state,
    timingPoint: "run.encounter_ice",
    run: {
      ...run,
      runId: state.run?.runId ?? 0,
      attackedServerId: server.id,
      phase: "encounter_ice",
      position: {
        kind: "ice",
        serverId: server.id,
        iceIndex: server.ice.indexOf(iceId),
      },
      encounteredIceId: iceId,
      brokenSubroutineIndexes: [],
      resolvedSubroutineIndexes: [],
      successful: false,
    },
  };
  delete projected.run!.encounterInstalledCardSnapshot;
  delete projected.run!.encounterIceStrengthBonuses;
  delete projected.run!.encounterAdditionalSubroutines;
  delete projected.run!.encounterIceRunnerReductionProtection;
  delete projected.run!.encounterTemporaryIceStrengthModifiers;
  delete projected.run!.encounterTemporaryTraceCredits;
  delete projected.run!.encounterEndIceCounters;
  captureInstalledCardEncounterSnapshot(projected, iceId);
  if (prepared) {
    projected.preparedIceEncounters = (state.preparedIceEncounters ?? [])
      .filter((r) => r.targetIceId === iceId)
      .map((r) => ({ ...r, runId: projected.run!.runId }));
    consumePreparedIceEncounters(projected);
  }
  return { complete: true, state: projected, current: false };
}

/** A conditional entry receipt, never a promised run or a future action. */
export function preparedIceEncounterQuote(
  state: GameState,
  iceId: CardInstanceId,
) {
  if (!state.preparedIceEncounters?.length) return undefined;
  const server = state.corp.servers.find((s) => s.ice.includes(iceId));
  if (!server || (state.run && state.run.attackedServerId !== server.id))
    return undefined;
  const records = state.preparedIceEncounters.filter(
    (r) => r.targetIceId === iceId && r.runId === (state.run?.runId ?? null),
  );
  if (!records.length) return undefined;
  return {
    assumption: "same_installations_at_first_target_encounter" as const,
    stateVersion: state.stateVersion,
    boundRunId: state.run?.runId ?? null,
    sources: records.map(
      ({
        sourceCardInstanceId,
        sourceDefinitionId,
        amount,
        createdAtStateVersion,
      }) => ({
        sourceCardInstanceId,
        sourceDefinitionId,
        amount,
        createdAtStateVersion,
      }),
    ),
  };
}
