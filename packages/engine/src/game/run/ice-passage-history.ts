import type {
  CardInstanceId,
  CorpServer,
  GameState,
  LastIcePassageConditionQuote,
} from "@netgrid/shared";
import { renewServerPassOpportunity } from "./run-window-pass-key";
import { iceEncounterGeometry } from "./ice-encounter-geometry";

/** Encounter entry freezes the previous passage, including an explicit absence. */
export function bindEncounterPassageContext(
  state: GameState,
  iceId: CardInstanceId,
): void {
  const run = state.run;
  if (!run || run.encounteredIceId !== iceId)
    throw Error("ice_passage_encounter_binding_invalid");
  run.encounterPassageContext = {
    runId: run.runId,
    iceId,
    startedAtStateVersion: state.stateVersion,
    previousPassage: run.lastIcePassage
      ? structuredClone(run.lastIcePassage)
      : null,
  };
  run.executedSubroutineCountThisEncounter = 0;
  delete run.bypassedCurrentIce;
}

/** Only actual movement creates a passage; encounter exit and redirection do not. */
export function recordCompletedIcePassage(
  state: GameState,
  iceId: CardInstanceId,
  server: CorpServer,
): void {
  const run = state.run;
  const card = state.cardInstances[iceId];
  if (!run || !card) throw Error("ice_passage_source_missing");
  const encountered =
    run.encounteredIceId === iceId &&
    (card.rezzed || iceEncounterGeometry(state, iceId)?.kind === "temporary");
  const kind = run.bypassedCurrentIce
    ? "bypassed"
    : encountered
      ? "encounter"
      : "unrezzed";
  run.lastIcePassage = {
    runId: run.runId,
    passageNumber: (run.lastIcePassage?.passageNumber ?? 0) + 1,
    ...(server.id === run.attackedServerId && server.ice[0] === iceId
      ? { innermostServerId: server.id }
      : {}),
    iceId,
    stateVersion: state.stateVersion,
    kind,
    executedSubroutineCount:
      kind === "encounter"
        ? (run.executedSubroutineCountThisEncounter ?? 0)
        : 0,
  };
  if (run.lastIcePassage.innermostServerId === server.id)
    renewServerPassOpportunity(run, server.id);
  delete run.bypassedCurrentIce;
}

export function lastIcePassageConditionQuote(
  state: GameState,
  iceId: CardInstanceId,
): LastIcePassageConditionQuote {
  const run = state.run;
  const binding = {
    stateVersion: state.stateVersion,
    iceInstanceId: iceId,
    runId: run?.runId ?? null,
  };
  if (run?.phase === "encounter_ice" && run.encounteredIceId === iceId) {
    const context = run.encounterPassageContext;
    if (!context || context.runId !== run.runId || context.iceId !== iceId)
      throw Error("ice_passage_encounter_context_missing");
    const previous = context.previousPassage;
    return {
      ...binding,
      assumption: "current_encounter",
      status:
        previous && previous.executedSubroutineCount > 0 ? "met" : "not_met",
      passageNumber: previous?.passageNumber ?? null,
    };
  }
  if (run?.approachedIceId === iceId && run.encounteredIceId === undefined) {
    const previous = run.lastIcePassage;
    return {
      ...binding,
      assumption: "next_encounter",
      status:
        previous && previous.executedSubroutineCount > 0 ? "met" : "not_met",
      passageNumber: previous?.passageNumber ?? null,
    };
  }
  // With no run, the current outermost installed ICE has no previous passage.
  // Inner ICE depend on the Runner's future choices, even on a fully known board.
  if (!run && iceEncounterGeometry(state, iceId)?.kind === "installed") {
    const geometry = iceEncounterGeometry(state, iceId)!;
    if (geometry.kind === "installed" && geometry.outerIceCount === 0)
      return {
        ...binding,
        assumption: "first_ice",
        status: "not_met",
        passageNumber: null,
      };
  }
  return {
    ...binding,
    assumption: "unresolved_prior_passage",
    status: "unknown",
  };
}

export function lastIcePassageResolved(state: GameState): boolean {
  const iceId = state.run?.encounteredIceId;
  if (!iceId) throw Error("ice_passage_current_encounter_missing");
  const quote = lastIcePassageConditionQuote(state, iceId);
  if (quote.assumption !== "current_encounter")
    throw Error("ice_passage_resolution_context_invalid");
  return quote.status === "met";
}
