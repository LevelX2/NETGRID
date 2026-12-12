import type { CardInstanceId, GameState, ServerId } from "@netgrid/shared";

type FortId = Exclude<ServerId, "new_remote">;

/** Explicit null means no current/completed Runner turn; missing data is invalid. */
export function requireRunnerTurnRunHistory(state: GameState) {
  const history = state.runnerTurnRunHistory;
  if (
    !history ||
    !["current", "previous"].every((key) => {
      const value = history[key as keyof typeof history];
      return (
        value === null ||
        (Array.isArray(value) &&
          value.every(
            (id) =>
              typeof id === "string" && /^(hq|rd|archives|r[1-9]\d*)$/.test(id),
          ) &&
          new Set(value).size === value.length)
      );
    })
  )
    throw Object.assign(
      new Error("Die Runnerzug-Runhistorie fehlt oder ist ungültig."),
      {
        code: "runner_turn_run_history_invalid",
        owner: "runner-turn-run-history",
        path: "runnerTurnRunHistory",
      },
    );
  return history;
}

/** Record the event before inspecting sources; every copy sees the same receipt. */
export function recordUnsuccessfulRunnerTurnRun(
  state: GameState,
  serverId: FortId,
): boolean {
  if (requireRunnerTurnRunHistory(state).current === null) return false;
  const turnSerial = state.turnSerial;
  if (!Number.isSafeInteger(turnSerial) || turnSerial! < 0)
    throw Error("unsuccessful_run_turn_serial_invalid");
  if (state.unsuccessfulRunnerTurnRuns?.turnSerial !== turnSerial)
    state.unsuccessfulRunnerTurnRuns = {
      turnSerial: turnSerial!,
      serverIds: [],
    };
  const servers = state.unsuccessfulRunnerTurnRuns!.serverIds;
  if (servers.includes(serverId)) return false;
  servers.push(serverId);
  servers.sort();
  return true;
}

export function recordSuccessfulRunnerTurnRun(
  state: GameState,
  serverId: FortId,
): void {
  const history = requireRunnerTurnRunHistory(state);
  if (!state.run) throw new Error("successful_run_missing_active_run");
  state.lastSuccessfulRunId = state.run.runId;
  // Runs outside a Runner turn do not contribute to this rule.
  if (history.current === null) return;
  if (!history.current.includes(serverId)) {
    history.current.push(serverId);
    history.current.sort();
  }
}

export function sourceFortHadNoSuccessfulRunLastRunnerTurn(
  state: GameState,
  sourceCardId: CardInstanceId | undefined,
): boolean {
  const history = requireRunnerTurnRunHistory(state);
  const instance = sourceCardId ? state.cardInstances[sourceCardId] : undefined;
  const zone = instance?.zone;
  if (
    !sourceCardId ||
    zone?.side !== "corp" ||
    zone.zone !== "serverRoot" ||
    !state.corp.servers.some(
      (s) => s.id === zone.serverId && s.root.includes(sourceCardId),
    )
  )
    throw Object.assign(
      new Error("Die örtliche Runbedingung benötigt eine installierte Quelle."),
      {
        code: "runner_turn_run_history_source_invalid",
        owner: "sourceFortHadNoSuccessfulRunLastRunnerTurn",
      },
    );
  return history.previous !== null && !history.previous.includes(zone.serverId);
}
