import type {
  ApiMatchMode,
  ApiPlayerIdentityKind,
  ApiRecentSeriesResult,
  Side,
} from "@netgrid/shared";
import { computerParticipantName } from "../games/public-games-model";

type Translate = (key: Side | "corpBot" | "runnerBot" | "computerA" | "computerB") => string;

export function recentSideIdentity(
  mode: ApiMatchMode,
  side: Side,
  identity?: ApiPlayerIdentityKind,
): ApiPlayerIdentityKind {
  // A known account or guest is never relabelled according to its display name.
  if (identity) return identity;
  const computer =
    mode === "ai_vs_ai" ||
    (side === "corp" && mode === "human_runner_vs_corp_ai") ||
    (side === "runner" && mode === "human_corp_vs_runner_ai");
  return computer ? "ai" : "guest";
}

// Historic generated labels are data, not evidence of the player's role.
// Match mode / explicit identity authorizes the presentation-only normalization.
const genericComputerNames = new Set([
  "Korp-KI",
  "Corp-KI",
  "Runner KI",
  "Corp-Bot",
  "Runner-KI",
  "Corp AI",
  "Runner AI",
  "IA Corp",
  "IA Runner",
  "Korp-Bot",
  "Runner-Bot",
  "Corp bot",
  "Runner bot",
]);

export function recentSideName(
  name: string | undefined,
  identity: ApiPlayerIdentityKind,
  side: Side,
  t: Translate,
): string {
  if (identity === "ai") {
    const fallback = t(side === "corp" ? "corpBot" : "runnerBot");
    if (!name || genericComputerNames.has(name)) return fallback;
    return computerParticipantName(side, name, name);
  }
  return name || t(side);
}

type Slot = keyof ApiRecentSeriesResult["players"];

export function recentSeriesIdentity(
  result: ApiRecentSeriesResult,
  slot: Slot,
): ApiPlayerIdentityKind {
  const identity = result.players[slot].identityKind;
  if (identity) return identity;
  if (result.matchMode === "ai_vs_ai") return "ai";
  // matchMode describes the representative (latest) game. Its role binding
  // is explicit in the series game record, including a side switch.
  const game = result.games.reduce<
    ApiRecentSeriesResult["games"][number] | undefined
  >(
    (latest, candidate) =>
      !latest || candidate.gameNumber > latest.gameNumber ? candidate : latest,
    undefined,
  );
  if (!game) return "guest";
  return recentSideIdentity(
    result.matchMode,
    game.runnerPlayer === slot ? "runner" : "corp",
  );
}

export function recentSeriesName(
  result: ApiRecentSeriesResult,
  slot: Slot,
  t: Translate,
): string {
  return recentSeriesIdentity(result, slot) === "ai"
    ? t(slot === "player_a" ? "computerA" : "computerB")
    : result.players[slot].displayName;
}
