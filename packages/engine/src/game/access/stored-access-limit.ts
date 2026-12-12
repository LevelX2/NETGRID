import type { GameState } from "@netgrid/shared";

type Run = NonNullable<GameState["run"]>;

/** A run-wide ceiling is applied after all bonuses and before any hidden draw.
 * Root entries never consume this budget. Rebuilding a breach cannot reset it. */
export function remainingStoredAccessCount(
  run: Run,
  serverId: string,
  requested: number,
): number {
  if (!Number.isSafeInteger(requested) || requested < 0)
    throw Error("stored_access_count_invalid");
  if (serverId !== "hq" && serverId !== "rd") return requested;
  let remaining = requested;
  const accessed = run.storedCardsAccessed?.[serverId] ?? 0;
  if (!Number.isSafeInteger(accessed) || accessed < 0)
    throw Error("stored_access_count_binding_invalid");
  for (const limit of run.storedAccessLimits ?? []) {
    if (
      limit.runId !== run.runId ||
      !Number.isSafeInteger(limit.maximum) ||
      limit.maximum < 1
    )
      throw Error("stored_access_limit_binding_invalid");
    if (limit.serverId === serverId)
      remaining = Math.min(remaining, Math.max(0, limit.maximum - accessed));
  }
  return remaining;
}

export function recordStoredAccess(run: Run, zone: string): void {
  if (zone !== "hq" && zone !== "rd") return;
  if (!run.storedAccessLimits?.some((limit) => limit.serverId === zone)) return;
  if (remainingStoredAccessCount(run, zone, 1) !== 1)
    throw Error("stored_access_limit_exhausted");
  run.storedCardsAccessed ??= {};
  run.storedCardsAccessed[zone] = (run.storedCardsAccessed[zone] ?? 0) + 1;
}
