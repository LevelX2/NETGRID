import { isRemoteServerId, type ServerId } from "./server-ids";
import type { CardDefinitionId, RunId } from "./identifiers";

export type CorpStoredAccessLimitQuote = {
  schemaVersion: "corp-stored-access-limit-v1";
  visibility: "corp_private";
  assumption: "same_board_before_access_without_new_responses";
  context: "install" | "rez";
  actionId: string;
  stateVersion: number;
  runId: RunId | null;
  sourceId: string;
  sourceDefinitionId: CardDefinitionId;
  capabilityId: number;
  serverId: Exclude<ServerId, "archives">;
  maximum: number;
} & (
  | { complete: false; reason: string }
  | {
      complete: true;
      currentCredits: number;
      currentClicks: number;
      remainingRezCredits: number;
      creditsAfterPreparation: number;
      beforeStoredAccesses: number;
      afterStoredAccesses: number;
      protectedUpgrades: number;
      upgradesWithAccessEffects: number;
    }
);

const baseKeys = [
  "schemaVersion",
  "visibility",
  "assumption",
  "context",
  "actionId",
  "stateVersion",
  "runId",
  "sourceId",
  "sourceDefinitionId",
  "capabilityId",
  "serverId",
  "maximum",
  "complete",
] as const;
const valueKeys = [
  "currentCredits",
  "currentClicks",
  "remainingRezCredits",
  "creditsAfterPreparation",
  "beforeStoredAccesses",
  "afterStoredAccesses",
  "protectedUpgrades",
  "upgradesWithAccessEffects",
] as const;
const natural = (x: unknown) => Number.isSafeInteger(x) && Number(x) >= 0;
const text = (x: unknown) => typeof x === "string" && x.length > 0;

/** Positive, closed boundary shared by all readers of the private fact frame. */
export function readCorpStoredAccessLimitQuote(
  value: unknown,
): CorpStoredAccessLimitQuote | undefined {
  if (!value || typeof value !== "object" || Array.isArray(value)) return;
  const q = value as Record<string, unknown>;
  if (
    q.schemaVersion !== "corp-stored-access-limit-v1" ||
    q.visibility !== "corp_private" ||
    q.assumption !== "same_board_before_access_without_new_responses" ||
    (q.context !== "install" && q.context !== "rez") ||
    !text(q.actionId) ||
    !natural(q.stateVersion) ||
    !(q.runId === null || natural(q.runId)) ||
    !text(q.sourceId) ||
    !natural(q.sourceDefinitionId) ||
    Number(q.sourceDefinitionId) < 1 ||
    !natural(q.capabilityId) ||
    Number(q.capabilityId) < 1 ||
    !(
      q.serverId === "hq" ||
      q.serverId === "rd" ||
      isRemoteServerId(q.serverId) ||
      (q.context === "install" && q.serverId === "new_remote")
    ) ||
    !natural(q.maximum) ||
    Number(q.maximum) < 1
  )
    return;
  const keys: readonly string[] =
    q.complete === true
      ? [...baseKeys, ...valueKeys]
      : q.complete === false && text(q.reason)
        ? [...baseKeys, "reason"]
        : [];
  if (
    Object.keys(q).length !== keys.length ||
    Object.keys(q).some((k) => !keys.includes(k))
  )
    return;
  if (
    q.complete === true &&
    (valueKeys.some((k) => !natural(q[k])) ||
      Number(q.upgradesWithAccessEffects) > Number(q.protectedUpgrades) ||
      q.afterStoredAccesses !==
        Math.min(Number(q.beforeStoredAccesses), Number(q.maximum)))
  )
    return;
  return value as CorpStoredAccessLimitQuote;
}
