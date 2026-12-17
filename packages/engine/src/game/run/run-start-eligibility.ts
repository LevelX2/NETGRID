import type { GameState, ServerId } from "@netgrid/shared";
import {
  assertRunnerCanStartRun,
  runnerRunStartLockReason,
  type RunnerRunStartLockReason,
} from "./run-start-lock";
import {
  serverRunStartRestrictions,
  type ServerRunStartRestrictionSource,
} from "./server-run-start-restrictions";

export type RunStartEligibility = {
  allowed: boolean;
  globalLockReason?: RunnerRunStartLockReason;
  serverRestrictions: ReturnType<typeof serverRunStartRestrictions>;
};

export function evaluateRunStartEligibility(
  state: GameState,
  serverId: Exclude<ServerId, "new_remote">,
): RunStartEligibility {
  const globalLockReason = runnerRunStartLockReason(state);
  const serverRestrictions = serverRunStartRestrictions(state, serverId);
  return {
    allowed: globalLockReason === undefined && serverRestrictions.length === 0,
    ...(globalLockReason ? { globalLockReason } : {}),
    serverRestrictions,
  };
}

export function assertRunStartEligible(
  state: GameState,
  serverId: Exclude<ServerId, "new_remote">,
): void {
  assertRunnerCanStartRun(state);
  const restriction = serverRunStartRestrictions(state, serverId)[0];
  if (!restriction) return;
  if (restriction.reason === "different_fort_has_persistent_run_lock")
    throw Object.assign(
      new Error("The Runner may only run on the fort with the Jar counter."),
      {
        code: "runner_run_destination_locked",
        serverId,
        permittedServerId: restriction.permittedServerId,
      },
    );
  if (restriction.reason === "access_prohibition_until_turn_end")
    throw Object.assign(
      new Error("New runs on this fort are prohibited until turn end."),
      {
        code: "server_run_prohibited_until_turn_end",
        serverId,
      },
    );
  throw new Error(
    `Der Run auf ${serverId} ist durch ${restriction.sourceTitle} gesperrt: Im maßgeblichen Korpzug fehlt die erforderliche Aktivität auf diesem Server.`,
  );
}

export type { ServerRunStartRestrictionSource };
