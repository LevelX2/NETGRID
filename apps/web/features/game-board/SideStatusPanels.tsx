import { AiPortrait } from "./AiPortrait";
import { RunnerCyberPsychosisBadge } from "./RunnerCyberPsychosisBadge";
import { Brain, Building2, Fingerprint, Goal } from "lucide-react";
import type { ReactNode } from "react";
import { DeckIcon } from "../decks/DeckIcon";
import { CounterHelpTooltipTrigger } from "./CounterHelpTooltip";
import type { DeckIconId, PortraitId, Side, VisibleCard } from "@netgrid/shared";
import { PlayerIdentity } from "../account/PlayerPortrait";
import type { PlayerView } from "../../lib/presented-player-view";
import { matchDeckName } from "../../i18n/standard-deck-names";
import { useLocale, useTranslations } from "use-intl/react";

import { CreditBadge, ScoreAreaStat, Stat } from "./ResourceStrip";
import { IdentityCounterStrip } from "./CounterStrips";
import { RunnerRunQuotaBadge } from "./RunnerRunQuotaBadge";
import { useBoardLayout } from "./BoardLayout";
import {
  currentTurnNumberForView,
  opponentSide,
  turnSideForView,
} from "./board-view-helpers";

function MatchDeckIcon({
  id,
  name,
}: {
  id: DeckIconId;
  name: string | undefined;
}) {
  const icon = <DeckIcon id={id} />;
  if (!name) return icon;
  return (
    <CounterHelpTooltipTrigger
      className="matchDeckIcon"
      tooltipClassName="matchDeckTooltip"
      role="img"
      ariaLabel={name}
      tooltip={name}
    >
      {icon}
    </CounterHelpTooltipTrigger>
  );
}

export function OpponentPanel({
  view,
  displayName,
  disconnected,
  aiControlled = false,
  deckIconId,
  portraitId,
  agendaPointsToWin,
  showResourceStats = true,
  scoreAreaCards,
  scoreAreaOpen,
  scoreAreaHighlighted,
  onToggleScoreArea,
}: {
  view: PlayerView;
  displayName?: string;
  disconnected?: boolean;
  aiControlled?: boolean;
  deckIconId?: DeckIconId | undefined;
  portraitId?: PortraitId | undefined;
  agendaPointsToWin: number;
  showResourceStats?: boolean;
  scoreAreaCards: VisibleCard[];
  scoreAreaOpen: boolean;
  scoreAreaHighlighted: boolean;
  onToggleScoreArea(): void;
}) {
  const t = useTranslations("Board.status");
  const locale = useLocale();
  const side = opponentSide(view.side);
  const { isTurn, headingStatus, statusLine } = useSideStatus(view, side);
  const RoleIcon = side === "runner" ? Fingerprint : Building2;
  return (
    <section
      className={`section sideStatusPanel side-${side} ${isTurn ? "turnActive" : ""}`}
    >
      <h2>
        {deckIconId ? (
          <MatchDeckIcon
            id={deckIconId}
            name={
              aiControlled ? matchDeckName(view, "opponent", locale) : undefined
            }
          />
        ) : (
          <RoleIcon size={16} />
        )}
        {aiControlled ? (
          <span className="playerIdentity">
            <AiPortrait />
            {displayName && <bdi>{displayName}</bdi>}
          </span>
        ) : displayName ? (
          <PlayerIdentity name={displayName} portraitId={portraitId} />
        ) : null}
        {disconnected && (
          <small className="opponentOffline" role="status">
            {t("offline")}
          </small>
        )}
        {displayName && " · "}
        {t(`side.${side}`)}
        {headingStatus}
      </h2>
      {showResourceStats || scoreAreaCards.length > 0 ? (
        <div className="stats">
          {showResourceStats ? (
            <CreditBadge credits={view.opponent.credits} />
          ) : null}
          <ScoreAreaStat
            points={showResourceStats ? view.opponent.agendaPoints : undefined}
            winBlocked={
              side === "runner" && view.runnerAgendaWinBlocked === true
            }
            target={agendaPointsToWin}
            open={scoreAreaOpen}
            highlighted={scoreAreaHighlighted}
            interactive={scoreAreaCards.length > 0}
            onToggle={onToggleScoreArea}
          />
          {showResourceStats && side === "runner" ? (
            <Stat
              resource="tags"
              value={view.opponent.tags}
              icon={<Goal size={14} />}
              helpText={t("tagHelp")}
            />
          ) : null}
          {showResourceStats && side === "runner" ? (
            <RunnerRunQuotaBadge status={view.opponent.runnerRunQuota} />
          ) : null}
          {showResourceStats && side === "runner" ? (
            <RunnerCyberPsychosisBadge markers={view.opponent.runnerCyberPsychosis?.markers} />
          ) : null}
          {showResourceStats && side === "runner" ? (
            <Stat
              value={view.opponent.coreDamage ?? 0}
              icon={<Brain size={14} />}
              helpText={t("coreDamageHelp")}
            />
          ) : null}
        </div>
      ) : null}
      <IdentityCounterStrip
        displays={view.opponent.identity.counterDisplays}
        side={side}
      />
      {statusLine}
    </section>
  );
}

export function PlayerPanel({
  view,
  aiControlled = false,
  deckIconId,
  portraitId,
  displayName,
  title,
  windowControls,
  scoreAreaCards,
  agendaPointsToWin,
  showResourceStats = true,
  scoreAreaOpen,
  scoreAreaHighlighted,
  onToggleScoreArea,
  children,
}: {
  view: PlayerView;
  title: string;
  aiControlled?: boolean;
  deckIconId?: DeckIconId | undefined;
  portraitId?: PortraitId | undefined;
  displayName?: string | undefined;
  windowControls?: ReactNode;
  scoreAreaCards: VisibleCard[];
  agendaPointsToWin: number;
  showResourceStats?: boolean;
  scoreAreaOpen: boolean;
  scoreAreaHighlighted: boolean;
  onToggleScoreArea(): void;
  children?: ReactNode;
}) {
  const t = useTranslations("Board.status");
  const locale = useLocale();
  const { isTurn, headingStatus, statusLine } = useSideStatus(view, view.side);
  const RoleIcon = view.side === "runner" ? Fingerprint : Building2;
  return (
    <section
      className={`section sideStatusPanel side-${view.side} ${isTurn ? "turnActive" : ""}`}
    >
      <h2>
        {deckIconId ? (
          <MatchDeckIcon
            id={deckIconId}
            name={matchDeckName(view, "own", locale)}
          />
        ) : (
          <RoleIcon size={16} />
        )}
        {aiControlled ? (
          <span className="playerIdentity"><AiPortrait /></span>
        ) : portraitId && displayName ? (
          <PlayerIdentity name={displayName} portraitId={portraitId} />
        ) : null}
        {title}
        {headingStatus}
        {windowControls}
      </h2>
      {showResourceStats || scoreAreaCards.length > 0 ? (
        <div className="stats">
          {showResourceStats ? (
            <CreditBadge credits={view.own.credits} />
          ) : null}
          <ScoreAreaStat
            points={showResourceStats ? view.own.agendaPoints : undefined}
            winBlocked={
              view.side === "runner" && view.runnerAgendaWinBlocked === true
            }
            target={agendaPointsToWin}
            open={scoreAreaOpen}
            highlighted={scoreAreaHighlighted}
            interactive={scoreAreaCards.length > 0}
            onToggle={onToggleScoreArea}
          />
          {showResourceStats && view.side === "runner" ? (
            <Stat
              resource="tags"
              value={view.own.tags}
              icon={<Goal size={14} />}
              helpText={t("tagHelp")}
            />
          ) : null}
          {showResourceStats && view.side === "runner" ? (
            <RunnerRunQuotaBadge status={view.own.runnerRunQuota} />
          ) : null}
          {showResourceStats && view.side === "runner" ? (
            <RunnerCyberPsychosisBadge markers={view.own.runnerCyberPsychosis?.markers} />
          ) : null}
          {showResourceStats && view.side === "runner" ? (
            <Stat
              value={view.own.coreDamage ?? 0}
              icon={<Brain size={14} />}
              helpText={t("coreDamageHelp")}
            />
          ) : null}
        </div>
      ) : null}
      <IdentityCounterStrip
        displays={view.own.identity.counterDisplays}
        side={view.side}
      />
      {statusLine}
      {children}
    </section>
  );
}

function useSideStatus(view: PlayerView, side: Side) {
  const t = useTranslations("Board.status");
  const { playerBars } = useBoardLayout();
  const isTurn = turnSideForView(view) === side;
  const deciding = view.pendingChoice?.side;
  const status =
    deciding === side
      ? t("deciding")
      : !isTurn
        ? t("waiting")
        : deciding
          ? t("turnOtherDecides", { side: t(`side.${deciding}`) })
          : t("turn");

  if (!playerBars)
    return { isTurn, statusLine: <p className="meta statusLine">{status}</p> };

  return {
    isTurn,
    headingStatus: (
      <span className="barPlayerStatus">
        {isTurn
          ? t("barTurn", { turn: currentTurnNumberForView(view) })
          : status}
        {isTurn && deciding === side && ` · ${t("deciding")}`}
      </span>
    ),
  };
}
