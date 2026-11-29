import type {
  CardDefinitionId,
  CardInstanceId,
  GameState,
  LegalAction,
  RunId,
  ServerId,
} from "@netgrid/shared";
import { isInstalledRunnerCard } from "../mechanics/maintenance-state";

export type EncounterIceStrengthBinding = {
  runId: RunId;
  stateVersion: number;
  sourceServerId: Exclude<ServerId, "new_remote">;
  targetIceId: CardInstanceId;
  targetDefinitionId: CardDefinitionId;
};

function currentTarget(
  state: GameState,
  serverId: Exclude<ServerId, "new_remote">,
): EncounterIceStrengthBinding | undefined {
  const run = state.run;
  if (
    state.timingPoint !== "run.encounter_ice" ||
    run?.phase !== "encounter_ice" ||
    !run.encounteredIceId ||
    run.position.kind !== "ice" ||
    run.position.serverId !== serverId
  )
    return undefined;
  const server = state.corp.servers.find(
    (candidate) => candidate.id === serverId,
  );
  const target = state.cardInstances[run.encounteredIceId];
  if (
    !server ||
    server.ice[run.position.iceIndex] !== run.encounteredIceId ||
    !target?.rezzed ||
    target.controller !== "corp" ||
    target.zone.side !== "corp" ||
    target.zone.zone !== "serverIce" ||
    target.zone.serverId !== serverId
  )
    return undefined;
  return {
    runId: run.runId,
    stateVersion: state.stateVersion,
    sourceServerId: serverId,
    targetIceId: run.encounteredIceId,
    targetDefinitionId: target.definitionId,
  };
}

/** This pre-cost lookup requires the actual active Root source on the target fort. */
export function currentEncounterIceStrengthTarget(
  state: GameState,
  sourceId: CardInstanceId,
  targetMode:
    | "encountered_ice_on_source_fort"
    | "encountered_ice" = "encountered_ice_on_source_fort",
): EncounterIceStrengthBinding | undefined {
  const source = state.cardInstances[sourceId];
  if (targetMode === "encountered_ice") {
    if (
      source?.controller !== "runner" ||
      source.maintenance ||
      !isInstalledRunnerCard(state, sourceId) ||
      state.run?.position.kind !== "ice"
    )
      return undefined;
    return currentTarget(state, state.run.position.serverId);
  }
  if (
    !source?.rezzed ||
    source.controller !== "corp" ||
    source.zone.side !== "corp" ||
    source.zone.zone !== "serverRoot"
  )
    return undefined;
  const sourceServerId = source.zone.serverId;
  if (
    !state.corp.servers.some(
      (server) =>
        server.id === sourceServerId && server.root.includes(sourceId),
    )
  )
    return undefined;
  return currentTarget(state, sourceServerId);
}

export function validateEncounterIceStrengthAction(
  state: GameState,
  action: LegalAction,
  sourceId: CardInstanceId,
  targetMode:
    | "encountered_ice_on_source_fort"
    | "encountered_ice" = "encountered_ice_on_source_fort",
): EncounterIceStrengthBinding {
  const binding = currentEncounterIceStrengthTarget(
    state,
    sourceId,
    targetMode,
  );
  if (
    !binding ||
    action.payload?.targetCardId !== binding.targetIceId ||
    action.payload.targetDefinitionId !== binding.targetDefinitionId ||
    action.payload.encounterStrengthRunId !== binding.runId ||
    action.payload.encounterStrengthStateVersion !== binding.stateVersion ||
    action.payload.encounterStrengthSourceServerId !== binding.sourceServerId
  )
    throw new Error(
      "Encounter-Stärkebonus hat keine aktuelle Ziel-, Fort-, Run- oder Zustandsbindung.",
    );
  return binding;
}

/** The target and encounter must survive cost payment. Source activity is intentionally not required after its paid trash. */
export function addEncounterIceStrengthBonus(
  state: GameState,
  binding: EncounterIceStrengthBinding,
  sourceId: CardInstanceId,
  sourceDefinitionId: CardDefinitionId,
  amount: number,
): void {
  const current = currentTarget(state, binding.sourceServerId);
  if (
    !current ||
    current.runId !== binding.runId ||
    current.stateVersion !== binding.stateVersion ||
    current.targetIceId !== binding.targetIceId ||
    current.targetDefinitionId !== binding.targetDefinitionId
  )
    throw new Error(
      "Das gebundene Encounter-Stärkeziel hat sich während der Kostenbezahlung verändert.",
    );
  if (
    !Number.isSafeInteger(amount) ||
    amount === 0 ||
    state.cardInstances[sourceId]?.definitionId !== sourceDefinitionId
  )
    throw new Error(
      "Encounter-Stärkeänderung benötigt eine gebundene Quelle und einen ganzzahligen Betrag ungleich null.",
    );
  const run = state.run!;
  run.encounterIceStrengthBonuses = [
    ...(run.encounterIceStrengthBonuses ?? []),
    {
      sourceCardInstanceId: sourceId,
      sourceDefinitionId,
      targetIceId: binding.targetIceId,
      runId: binding.runId,
      activationStateVersion: binding.stateVersion,
      amount,
      expires: "encounter_end",
    },
  ];
}

/** The container is current-encounter state, cleared at every entry and exit. No source-status lookup after payment. */
export function encounterIceStrengthBonusFor(
  state: GameState,
  iceId: CardInstanceId,
): number {
  const run = state.run;
  if (run?.phase !== "encounter_ice" || run.encounteredIceId !== iceId)
    return 0;
  return (run.encounterIceStrengthBonuses ?? []).reduce((sum, record) => {
    if (
      record.runId !== run.runId ||
      record.targetIceId !== iceId ||
      record.expires !== "encounter_end" ||
      !Number.isSafeInteger(record.amount) ||
      record.amount === 0 ||
      !Number.isSafeInteger(record.activationStateVersion) ||
      record.activationStateVersion > state.stateVersion
    )
      throw new Error(
        "Ungültiger an das aktuelle Encounter gebundener ICE-Stärkebonus.",
      );
    return sum + record.amount;
  }, 0);
}

export function clearEncounterIceStrengthBonuses(
  run: NonNullable<GameState["run"]>,
): void {
  delete run.encounterIceStrengthBonuses;
}
