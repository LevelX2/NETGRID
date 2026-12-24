import type {
  GameJournalEvent,
  Side,
  ApiHumanAiInterruption,
} from "@netgrid/shared";

export const HUMAN_AI_INTERRUPTION_MS = 30_000;
export const HUMAN_AI_PREPARATION_EXPIRY_MS = 300_000;
export const HUMAN_AI_PLAY_EXPIRY_MS = 86_400_000;

type HumanAiMatch = {
  status: string;
  mode: string;
  humanAiRegularActionStarted?: boolean;
  humanAiConnectionEstablished?: true;
  humanAiOfflineSince?: string;
  humanAiHideAt?: string;
  humanAiExpireAt?: string;
  humanAiInterrupted?: true;
};

export function humanAiPlayerSide(mode: string): Side | undefined {
  if (mode === "human_runner_vs_corp_ai") return "runner";
  if (mode === "human_corp_vs_runner_ai") return "corp";
  return undefined;
}

/** Classify the actual accepted native actions, not public labels or versions.
 * Unknown actions are not preparation. The first regular action is latched
 * outside Engine state so an Undo cannot restore the abort privilege.
 */
export function hasHumanAiRegularAction(
  events: readonly GameJournalEvent[],
): boolean {
  let firstMandatoryDraw = false;
  for (const event of events) {
    if (event.type === "game_created") continue;
    const actor = event.publicPayload.actor;
    const legal =
      actor === "corp" || actor === "runner"
        ? event.privatePayload?.[actor]?.legalAction
        : undefined;
    if (!legal || typeof legal !== "object") return true;
    const action = legal as {
      type?: unknown;
      timingPoint?: unknown;
      payload?: { setupStep?: unknown };
    };
    if (
      action.type === "resolve_choice" &&
      (action.timingPoint === "setup.mulligan.runner" ||
        action.timingPoint === "setup.mulligan.corp") &&
      action.payload?.setupStep === "mulligan"
    )
      continue;
    if (
      !firstMandatoryDraw &&
      actor === "corp" &&
      action.type === "mandatory_draw" &&
      action.timingPoint === "corp_draw.mandatory_draw"
    ) {
      firstMandatoryDraw = true;
      continue;
    }
    return true;
  }
  return false;
}

export function humanAiResumeDeadline(match: HumanAiMatch): string | undefined {
  if (
    match.status !== "active" ||
    !humanAiPlayerSide(match.mode) ||
    !match.humanAiOfflineSince
  )
    return;
  if (match.humanAiExpireAt) return match.humanAiExpireAt;
  return new Date(
    Date.parse(match.humanAiOfflineSince) +
      (match.humanAiRegularActionStarted === false
        ? HUMAN_AI_PREPARATION_EXPIRY_MS
        : HUMAN_AI_PLAY_EXPIRY_MS),
  ).toISOString();
}

export function humanAiInterruptionFor(
  match: HumanAiMatch,
  now: string,
): ApiHumanAiInterruption | undefined {
  const resumeDeadline = humanAiResumeDeadline(match);
  if (
    !resumeDeadline ||
    !match.humanAiOfflineSince ||
    Date.parse(now) <
      (match.humanAiHideAt ? Date.parse(match.humanAiHideAt) : Date.parse(match.humanAiOfflineSince) + HUMAN_AI_INTERRUPTION_MS)
  )
    return;
  return {
    status: "interrupted",
    offlineSince: match.humanAiOfflineSince,
    resumeDeadline,
  };
}

export function humanAiOfflineExpired(
  match: HumanAiMatch,
  now: string,
): boolean {
  const end = humanAiResumeDeadline(match);
  return end !== undefined && Date.parse(now) >= Date.parse(end);
}

export function humanAiNextDeadline(match: HumanAiMatch): string | undefined {
  const resumeDeadline = humanAiResumeDeadline(match);
  if (!resumeDeadline || !match.humanAiOfflineSince) return;
  return match.humanAiInterrupted
    ? resumeDeadline
    : match.humanAiHideAt ?? new Date(
        Date.parse(match.humanAiOfflineSince) + HUMAN_AI_INTERRUPTION_MS,
      ).toISOString();
}
