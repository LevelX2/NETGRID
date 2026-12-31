import { AiPortrait } from "./AiPortrait";
import { RunnerCyberPsychosisBadge } from "./RunnerCyberPsychosisBadge";
import { Brain, Building2, Fingerprint, Goal } from "lucide-react";
import { DeckIcon } from "../decks/DeckIcon";
import { CounterHelpTooltipTrigger } from "./CounterHelpTooltip";
import type {
  DeckIconId,
  PortraitId,
  Side,
  VisibleCard,
} from "@netgrid/shared";
import { PlayerIdentity } from "../account/PlayerPortrait";
import type { PlayerView } from "../../lib/presented-player-view";
import { matchDeckName } from "../../i18n/standard-deck-names";
import { useLocale, useTranslations } from "use-intl/react";

import { CreditBadge, ScoreAreaStat, Stat } from "./ResourceStrip";
import { IdentityCounterStrip } from "./CounterStrips";
import { RunnerRunQuotaBadge } from "./RunnerRunQuotaBadge";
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
  scoreAreaCards: VisibleCard[];
  scoreAreaOpen: boolean;
  scoreAreaHighlighted: boolean;
  onToggleScoreArea(): void;
}) {
  const t = useTranslations("Board.status");
  const locale = useLocale();
  const side = opponentSide(view.side);
  const { isTurn, headingStatus } = useSideStatus(view, side);
  const RoleIcon = side === "runner" ? Fingerprint : Building2;
  return (
    <section
      className={`section sideStatusPanel side-${side} ${isTurn ? "turnActive" : ""}`}
    >
      <h2>
        {aiControlled && deckIconId ? (
          <MatchDeckIcon
            id={deckIconId}
            name={matchDeckName(view, "opponent", locale)}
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
      <div className="stats">
        <CreditBadge credits={view.opponent.credits} />
        <ScoreAreaStat
          points={view.opponent.agendaPoints}
          winBlocked={side === "runner" && view.runnerAgendaWinBlocked === true}
          target={agendaPointsToWin}
          open={scoreAreaOpen}
          highlighted={scoreAreaHighlighted}
          interactive={scoreAreaCards.length > 0}
          onToggle={onToggleScoreArea}
        />
        {side === "runner" ? (
          <Stat
            resource="tags"
            value={view.opponent.tags}
            icon={<Goal size={14} />}
            helpText={t("tagHelp")}
          />
        ) : null}
        {side === "runner" ? (
          <RunnerRunQuotaBadge status={view.opponent.runnerRunQuota} />
        ) : null}
        {side === "runner" ? (
          <RunnerCyberPsychosisBadge
            markers={view.opponent.runnerCyberPsychosis?.markers}
          />
        ) : null}
        {side === "runner" ? (
          <Stat
            value={view.opponent.coreDamage ?? 0}
            icon={<Brain size={14} />}
            helpText={t("coreDamageHelp")}
          />
        ) : null}
      </div>

      <IdentityCounterStrip
        displays={view.opponent.identity.counterDisplays}
        side={side}
      />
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
  scoreAreaCards,
  agendaPointsToWin,
  scoreAreaOpen,
  scoreAreaHighlighted,
  onToggleScoreArea,
}: {
  view: PlayerView;
  title: string;
  aiControlled?: boolean;
  deckIconId?: DeckIconId | undefined;
  portraitId?: PortraitId | undefined;
  displayName?: string | undefined;
  scoreAreaCards: VisibleCard[];
  agendaPointsToWin: number;
  scoreAreaOpen: boolean;
  scoreAreaHighlighted: boolean;
  onToggleScoreArea(): void;
}) {
  const t = useTranslations("Board.status");
  const locale = useLocale();
  const { isTurn, headingStatus } = useSideStatus(view, view.side);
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
          <span className="playerIdentity">
            <AiPortrait />
          </span>
        ) : portraitId && displayName ? (
          <PlayerIdentity name={displayName} portraitId={portraitId} />
        ) : null}
        {title}
        {headingStatus}
      </h2>
      <div className="stats">
        <CreditBadge credits={view.own.credits} />
        <ScoreAreaStat
          points={view.own.agendaPoints}
          winBlocked={
            view.side === "runner" && view.runnerAgendaWinBlocked === true
          }
          target={agendaPointsToWin}
          open={scoreAreaOpen}
          highlighted={scoreAreaHighlighted}
          interactive={scoreAreaCards.length > 0}
          onToggle={onToggleScoreArea}
        />
        {view.side === "runner" ? (
          <Stat
            resource="tags"
            value={view.own.tags}
            icon={<Goal size={14} />}
            helpText={t("tagHelp")}
          />
        ) : null}
        {view.side === "runner" ? (
          <RunnerRunQuotaBadge status={view.own.runnerRunQuota} />
        ) : null}
        {view.side === "runner" ? (
          <RunnerCyberPsychosisBadge
            markers={view.own.runnerCyberPsychosis?.markers}
          />
        ) : null}
        {view.side === "runner" ? (
          <Stat
            value={view.own.coreDamage ?? 0}
            icon={<Brain size={14} />}
            helpText={t("coreDamageHelp")}
          />
        ) : null}
      </div>

      <IdentityCounterStrip
        displays={view.own.identity.counterDisplays}
        side={view.side}
      />
    </section>
  );
}

function useSideStatus(view: PlayerView, side: Side) {
  const t = useTranslations("Board.status");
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
