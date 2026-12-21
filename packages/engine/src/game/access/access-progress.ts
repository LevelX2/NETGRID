import type { AccessProgress, BreachState } from "@netgrid/shared";

/** Classify by storage zone, never by the identity/type of an unrevealed card. */
export function accessProgressForBreach(
  breach: BreachState,
  accessingCurrentCard = false,
): AccessProgress | undefined {
  if (breach.queue.length === 0) return undefined;
  if (
    !Number.isSafeInteger(breach.currentIndex) ||
    breach.currentIndex < 0 ||
    breach.currentIndex >= breach.queue.length
  )
    throw new Error("access_progress_current_index_invalid");
  const serverCardOrigin = breach.pileServerId ?? (
    breach.serverId === "hq" ||
    breach.serverId === "rd" ||
    breach.serverId === "archives"
      ? breach.serverId
      : "remote_root");
  const progress: AccessProgress = {
    serverCardOrigin,
    currentAccessGroup: "server_cards",
    serverCardsAccessed: 0,
    serverCardsTotal: 0,
    installedUpgradesAccessed: 0,
    installedUpgradesTotal: 0,
  };
  for (const [index, entry] of breach.queue.entries()) {
    if (entry.zone !== serverCardOrigin && entry.zone !== "remote_root")
      throw new Error("access_progress_entry_origin_invalid");
    // A skipped root has left the fort; it does not count as a revealed
    // or remaining access. Stored-pile reductions keep their own semantics.
    if (entry.zone === "remote_root" && entry.status === "skipped") continue;
    const isUpgrade =
      serverCardOrigin !== "remote_root" && entry.zone === "remote_root";
    const accessed =
      index < breach.currentIndex ||
      (index === breach.currentIndex &&
        (accessingCurrentCard || entry.status !== "pending"));
    if (isUpgrade) {
      progress.installedUpgradesTotal += 1;
      if (accessed) progress.installedUpgradesAccessed += 1;
    } else {
      progress.serverCardsTotal += 1;
      if (accessed) progress.serverCardsAccessed += 1;
    }
    if (index === breach.currentIndex)
      progress.currentAccessGroup = isUpgrade
        ? "installed_upgrades"
        : "server_cards";
  }
  return progress;
}
