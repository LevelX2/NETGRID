import type { GameState } from "@netgrid/shared";

type ActiveRun = NonNullable<GameState["run"]>;

export function corpRunFortPassWindowKey(run: ActiveRun): string {
  return `fort-pass:${corpRunRootRezWindowKey(run)}`;
}

export function corpRunRootRezWindowKey(run: ActiveRun): string {
  const position =
    run.position.kind === "ice"
      ? `ice:${run.position.serverId}:${run.position.iceIndex}`
      : `server:${run.position.serverId}`;
  return passKey(run, position);
}

function passKey(run: ActiveRun, position: string): string {
  return `${run.runId}:${position}`;
}

/** A new physical innermost passage reaches the attacked server again.
 * Expire only that server's prior opportunity, keeping all other run marks.
 * A temporary encounter or replacement of a passed slot never calls this
 * with an installed innermost passage. */
export function renewServerPassOpportunity(
  run: ActiveRun,
  serverId: string,
): void {
  const rootKey = passKey(run, `server:${serverId}`);
  const fortPassKey = `fort-pass:${rootKey}`;
  for (const [field, key] of [
    ["rootRezWindowPassedKeys", rootKey],
    ["rootRezWindowPendingPassKeys", rootKey],
    ["fortPassWindowPassedKeys", fortPassKey],
  ] as const) {
    const keys = run[field];
    if (!keys?.includes(key)) continue;
    const remaining = keys.filter((candidate) => candidate !== key);
    if (remaining.length) run[field] = remaining;
    else delete run[field];
  }
}
