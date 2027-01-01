import { RULES_FORMAT_PRESENTATION, type ApiMatchMode, type ApiMatchStatus, type PlayerView, type Side } from "@netgrid/shared";
import type { AppLocale } from "../../i18n/locale";
import { matchDeckName } from "../../i18n/standard-deck-names";

export type MatchInformation = {
  matchId: string;
  status: ApiMatchStatus | "interrupted" | "disconnected";
  mode: ApiMatchMode | undefined;
  format: string;
  players: readonly { side: Side; name: string; deck?: string | undefined }[];
  matchVersion: number;
  stateVersion: number;
  leave?: { disabled: boolean; perform(): void };
};

/** Receives only the current side-safe view and visible metadata. No session credentials,
 * opponent hands, privileged diagnostics or arbitrary deck registry are inputs. */
export function buildMatchInformation(input: {
  matchId: string;
  matchStatus: ApiMatchStatus;
  matchVersion: number;
  mode: ApiMatchMode | undefined;
  ownName: string;
  opponentName: string;
  connected: boolean;
  interrupted: boolean;
  view: Pick<PlayerView, "side" | "stateVersion" | "rulesFormatId" | "deckMetadata" | "ownDeckGuideRef" | "aiOpponentStandardDeckId">;
  locale: AppLocale;
  knownDeckMode?: string | undefined;
  leave?: MatchInformation["leave"];
}): MatchInformation {
  const { view, mode } = input;
  const opponentSide: Side = view.side === "corp" ? "runner" : "corp";
  const knownAiOpponent = mode === "ai_vs_ai" ||
    (view.side === "runner" && mode === "human_runner_vs_corp_ai") ||
    (view.side === "corp" && mode === "human_corp_vs_runner_ai");
  const own = { side: view.side, name: input.ownName, deck: matchDeckName(view, "own", input.locale) };
  const opponent = { side: opponentSide, name: input.opponentName,
    deck: knownAiOpponent ? matchDeckName(view, "opponent", input.locale) : undefined };
  const rules = RULES_FORMAT_PRESENTATION[view.rulesFormatId].name;
  return {
    matchId: input.matchId, matchVersion: input.matchVersion, stateVersion: view.stateVersion,
    mode, format: input.knownDeckMode ? `${rules} · ${input.knownDeckMode}` : rules,
    status: input.interrupted ? "interrupted" : input.matchStatus === "active" && !input.connected ? "disconnected" : input.matchStatus,
    players: view.side === "corp" ? [own,opponent] : [opponent,own],
    ...(input.leave !== undefined ? { leave: input.leave } : {}),
  };
}
