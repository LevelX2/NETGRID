import type { GameState } from "@netgrid/shared";

/** Canonical current access identity, without zone or hidden definition lookups. */
export function currentAccessIdentity(state: GameState): string | undefined {
  const run = state.run;
  const breach = run?.breach;
  const entry = breach?.queue[breach.currentIndex];
  if (
    !run ||
    run.phase !== "access" ||
    !run.accessedCardId ||
    !breach ||
    !entry ||
    entry.status !== "accessed" ||
    entry.cardInstanceId !== run.accessedCardId
  )
    return undefined;
  return `${run.runId}:${breach.breachId}:${breach.currentIndex}:${entry.entryId}`;
}
