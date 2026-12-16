"use client";
import { LobbyBadges, LobbyPinField } from "./LobbyControls";
import type { LobbyOptions } from "@netgrid/shared";

import type { RulesFormatId } from "@netgrid/shared";

import { Keyboard, Link2, UserRound } from "lucide-react";
import { useTranslations } from "use-intl/react";

import {
  DeckSlotSelect,
  type DeckSlotSnapshot,
} from "../decks/DeckSelectionControls";

type DeckSlotSource = "snapshot" | "local" | "random_standard";

import { MatchStartAccountIdentity } from "./MatchStartAccountIdentity";
import type { MatchEntryKind } from "../match-session/match-entry-request";

type JoinLocalDeck = {
  deckId: string;
  name: string;
  formatReports?: import("@netgrid/decks").DeckFormatReport[];
  side: "runner" | "corp";
};

export function MatchJoinConsole({
  entryPending,
  rulesFormatId,
  joinMatchIdTrimmed,
  joinTokenTrimmed,
  lobbyOptions,
  pin,
  setPin,
  joinLinkInput,
  displayName,
  identityKind,
  runnerSnapshots,
  corpSnapshots,
  localDecks,
  participantBRunnerDeckSource,
  participantBCorpDeckSource,
  selectedParticipantBRunnerSnapshotId,
  selectedParticipantBCorpSnapshotId,
  selectedParticipantBRunnerLocalDeckId,
  selectedParticipantBCorpLocalDeckId,
  joinMatchId,
  joinToken,
  canSubmitJoin,
  onJoinLinkInput,
  onDisplayName,
  onParticipantBRunnerDeckSource,
  onParticipantBCorpDeckSource,
  onSelectedParticipantBRunnerSnapshotId,
  onSelectedParticipantBCorpSnapshotId,
  onSelectedParticipantBRunnerLocalDeckId,
  onSelectedParticipantBCorpLocalDeckId,
  onOpenStandardDeck,
  onOpenLocalDeck,
  onJoinMatchId,
  onJoinToken,
  onJoinMatch,
}: {
  entryPending: MatchEntryKind | null;
  rulesFormatId: RulesFormatId | undefined;
  joinMatchIdTrimmed: string;
  joinTokenTrimmed: string;
  lobbyOptions: LobbyOptions | undefined;
  pin: string;
  setPin: (value: string) => void;
  joinLinkInput: string;
  displayName: string;
  identityKind: "account" | "guest";
  runnerSnapshots: DeckSlotSnapshot[];
  corpSnapshots: DeckSlotSnapshot[];
  localDecks: JoinLocalDeck[];
  participantBRunnerDeckSource: DeckSlotSource;
  participantBCorpDeckSource: DeckSlotSource;
  selectedParticipantBRunnerSnapshotId: string;
  selectedParticipantBCorpSnapshotId: string;
  selectedParticipantBRunnerLocalDeckId: string;
  selectedParticipantBCorpLocalDeckId: string;
  joinMatchId: string;
  joinToken: string;
  canSubmitJoin: boolean;
  onJoinLinkInput(value: string): void;
  onDisplayName(value: string): void;
  onParticipantBRunnerDeckSource(source: DeckSlotSource): void;
  onParticipantBCorpDeckSource(source: DeckSlotSource): void;
  onSelectedParticipantBRunnerSnapshotId(snapshotId: string): void;
  onSelectedParticipantBCorpSnapshotId(snapshotId: string): void;
  onSelectedParticipantBRunnerLocalDeckId(deckId: string): void;
  onSelectedParticipantBCorpLocalDeckId(deckId: string): void;
  onOpenStandardDeck(standardDeckId: string): void;
  onOpenLocalDeck(deckId: string): void;
  onJoinMatchId(matchId: string): void;
  onJoinToken(token: string): void;
  onJoinMatch(): void;
}) {
  const t = useTranslations("MatchStart.join");
  return (
    <div className="matchStartConsole joinConsole">
      {(!joinMatchIdTrimmed || joinTokenTrimmed || joinLinkInput) && (
        <label className="joinLinkField">
          {t("joinLink")}
          <input
            value={joinLinkInput}
            onChange={(event) => onJoinLinkInput(event.target.value)}
            data-testid="join-link-input"
          />
        </label>
      )}
      {lobbyOptions && <LobbyBadges options={lobbyOptions} />}
      {lobbyOptions?.access === "pin" && (
        <LobbyPinField value={pin} onChange={setPin} />
      )}
      {identityKind === "account" ? (
        <MatchStartAccountIdentity
          displayName={displayName}
          profileLabel={t("playerProfile")}
          accountLabel={t("account")}
        />
      ) : (
        <section
          className="matchStartIdentity guest"
          aria-label={t("playerProfile")}
        >
          <div className="matchStartIdentityIcon" aria-hidden="true">
            <UserRound size={22} />
          </div>
          <label>
            <span className="matchStartIdentityLabel">
              <span>{t("guestName")}</span>
              <span className="playerIdentityBadge guest">{t("guest")}</span>
            </span>
            <input
              aria-label={t("name")}
              value={displayName}
              onChange={(event) => onDisplayName(event.target.value)}
            />
            <small>{t("guestNameHelp")}</small>
          </label>
        </section>
      )}
      <div className="deckSlotGrid matchStartDecks">
        <DeckSlotSelect
          rulesFormatId={rulesFormatId}
          label={t("runnerDeck")}
          side="runner"
          snapshots={runnerSnapshots}
          localDecks={localDecks.filter((deck) => deck.side === "runner")}
          source={participantBRunnerDeckSource}
          selectedSnapshotId={selectedParticipantBRunnerSnapshotId}
          selectedLocalDeckId={selectedParticipantBRunnerLocalDeckId}
          onSource={onParticipantBRunnerDeckSource}
          onSnapshot={onSelectedParticipantBRunnerSnapshotId}
          onLocalDeck={onSelectedParticipantBRunnerLocalDeckId}
          onOpenStandardDeck={onOpenStandardDeck}
          onOpenLocalDeck={onOpenLocalDeck}
        />
        <DeckSlotSelect
          rulesFormatId={rulesFormatId}
          label={t("corpDeck")}
          side="corp"
          snapshots={corpSnapshots}
          localDecks={localDecks.filter((deck) => deck.side === "corp")}
          source={participantBCorpDeckSource}
          selectedSnapshotId={selectedParticipantBCorpSnapshotId}
          selectedLocalDeckId={selectedParticipantBCorpLocalDeckId}
          onSource={onParticipantBCorpDeckSource}
          onSnapshot={onSelectedParticipantBCorpSnapshotId}
          onLocalDeck={onSelectedParticipantBCorpLocalDeckId}
          onOpenStandardDeck={onOpenStandardDeck}
          onOpenLocalDeck={onOpenLocalDeck}
        />
      </div>
      <details
        className="advancedMatchOptions"
        data-testid="manual-join-options"
      >
        <summary>
          <Keyboard size={15} />
          {t("manual")}
        </summary>
        <div className="formGrid advancedMatchGrid">
          <label>
            Match
            <input
              value={joinMatchId}
              onChange={(event) => onJoinMatchId(event.target.value)}
            />
          </label>
          <label>
            Token
            <input
              value={joinToken}
              onChange={(event) => onJoinToken(event.target.value)}
            />
          </label>
        </div>
      </details>
      <button
        className="button primary wide"
        onClick={onJoinMatch}
        disabled={entryPending !== null || !canSubmitJoin}
        aria-busy={entryPending === "join"}
        data-testid="join-match"
      >
        <Link2 size={16} />
        {entryPending === "join" ? t("joining") : t("joinWithDecks")}
      </button>
    </div>
  );
}
