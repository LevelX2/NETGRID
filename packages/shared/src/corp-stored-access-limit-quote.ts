import type { CardDefinitionId, RunId } from "./identifiers";

export type CorpStoredAccessLimitQuote = {
  schemaVersion: "corp-stored-access-limit-v1";
  visibility: "corp_private";
  assumption: "same_board_before_access_without_new_responses";
  context: "install" | "rez" | "resolve";
  actionId: string;
  stateVersion: number;
  runId: RunId | null;
  choiceId: string | null;
  optionId: "use" | null;
  sourceId: string;
  sourceDefinitionId: CardDefinitionId;
  capabilityId: number;
  serverId: "hq" | "rd";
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
  "choiceId",
  "optionId",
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
    !["install", "rez", "resolve"].includes(String(q.context)) ||
    !text(q.actionId) ||
    !natural(q.stateVersion) ||
    !(q.runId === null || natural(q.runId)) ||
    !(q.choiceId === null || text(q.choiceId)) ||
    (q.context === "resolve"
      ? q.optionId !== "use" || !text(q.choiceId) || q.runId === null
      : q.optionId !== null || q.choiceId !== null) ||
    !text(q.sourceId) ||
    !natural(q.sourceDefinitionId) ||
    Number(q.sourceDefinitionId) < 1 ||
    !natural(q.capabilityId) ||
    Number(q.capabilityId) < 1 ||
    !["hq", "rd"].includes(String(q.serverId)) ||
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
  if (q.complete === true && valueKeys.some((k) => !natural(q[k]))) return;
  return value as CorpStoredAccessLimitQuote;
}
