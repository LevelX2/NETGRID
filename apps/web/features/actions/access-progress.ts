import type { AccessProgress } from "@netgrid/shared";

const progressFields = [
  "serverCardOrigin",
  "currentAccessGroup",
  "serverCardsAccessed",
  "serverCardsTotal",
  "installedUpgradesAccessed",
  "installedUpgradesTotal",
] as const;

export function accessProgressFromPayload(
  payload: Record<string, unknown>,
): AccessProgress | undefined {
  if (progressFields.every((key) => payload[key] === undefined)) {
    if (payload.accessIndex !== undefined)
      throw new Error("access_progress_payload_missing");
    return undefined;
  }
  const {
    serverCardOrigin,
    currentAccessGroup,
    serverCardsAccessed,
    serverCardsTotal,
    installedUpgradesAccessed,
    installedUpgradesTotal,
  } = payload;
  if (
    (serverCardOrigin !== "rd" &&
      serverCardOrigin !== "hq" &&
      serverCardOrigin !== "archives" &&
      serverCardOrigin !== "remote_root") ||
    (currentAccessGroup !== "server_cards" &&
      currentAccessGroup !== "installed_upgrades") ||
    !isCount(serverCardsAccessed) ||
    !isCount(serverCardsTotal) ||
    !isCount(installedUpgradesAccessed) ||
    !isCount(installedUpgradesTotal) ||
    serverCardsAccessed > serverCardsTotal ||
    installedUpgradesAccessed > installedUpgradesTotal ||
    (payload.effectiveAccessCount !== undefined &&
      payload.effectiveAccessCount !==
        serverCardsTotal + installedUpgradesTotal) ||
    (payload.accessIndex !== undefined &&
      payload.accessIndex !==
        serverCardsAccessed + installedUpgradesAccessed - 1) ||
    (currentAccessGroup === "server_cards" && serverCardsAccessed === 0) ||
    (currentAccessGroup === "installed_upgrades" &&
      installedUpgradesAccessed === 0) ||
    (serverCardOrigin === "remote_root" && installedUpgradesTotal !== 0)
  )
    throw new Error("access_progress_payload_invalid");
  return {
    serverCardOrigin,
    currentAccessGroup,
    serverCardsAccessed,
    serverCardsTotal,
    installedUpgradesAccessed,
    installedUpgradesTotal,
  };
}

function isCount(value: unknown): value is number {
  return typeof value === "number" && Number.isSafeInteger(value) && value >= 0;
}
