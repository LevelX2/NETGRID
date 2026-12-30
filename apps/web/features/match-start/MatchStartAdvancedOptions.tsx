"use client";
import { ReplaySharingChoice, type ReplayChoice } from "./ReplaySharingChoice";
import type { PlayerClockGraceReset, RulesFormatId } from "@netgrid/shared";

import { ChevronDown, SlidersHorizontal } from "lucide-react";
import { useId, type ReactNode, type Ref } from "react";
import type { TraceRulesProfile } from "@netgrid/shared";
import { useTranslations } from "use-intl/react";

import {
  isAiDeckPolicyAvailable,
  type MatchCardPoolSelection,
} from "../../app/match-start";
import type {
  MatchStartPlayerClockGraceSeconds,
  MatchStartPlayerClockMinutes,
  MatchStartPlayerClockMode,
} from "../../app/match-start-storage";
import {
  DeckSlotSelect,
  type DeckSlotSnapshot,
} from "../decks/DeckSelectionControls";

type AiDeckPolicy =
  | "fixed"
  | "selected"
  | "seeded_random"
  | "same_as_participant_a";
type AiTraceStartMode = "off" | "detailed";
type DeckSlotSource = "snapshot" | "local" | "random_standard";

type MatchStartLocalDeck = {
  deckId: string;
  name: string;
  formatReports?: import("@netgrid/decks").DeckFormatReport[];
  side: "runner" | "corp";
};

export function MatchStartAdvancedOptions({
  detailsRef,
  rulesFormatId,
  useSecondaryDeckSlots,
  showAiDeckPair,
  isHumanVsHuman,
  isAiVsAi,
  isAiVsAiSeries,
  hasAiOpponent,
  hideAiDeck,
  onHideAiDeck,
  corpAiChoice,
  matchCardPool,
  traceRulesProfile,
  countdownSeconds,
  isPublic,
  replayChoice,
  spectatorsAllowed,
  playerClockMode,
  playerClockMinutes,
  playerClockGraceSeconds,
  playerClockGraceReset,
  seed,
  canStartAiTrace,
  aiTraceStartMode,
  testSetupMode,
  aiDeckPolicy,
  runnerSnapshots,
  corpSnapshots,
  localDecks,
  decksLoaded,
  participantBRunnerDeckSource,
  participantBCorpDeckSource,
  selectedParticipantBRunnerSnapshotId,
  selectedParticipantBCorpSnapshotId,
  selectedParticipantBRunnerLocalDeckId,
  selectedParticipantBCorpLocalDeckId,
  aiSlotDisabled,
  onCountdownSeconds,
  onIsPublic,
  onSpectatorsAllowed,
  practice = false,
  onTraceRulesProfile,
  onPlayerClockMode,
  onPlayerClockMinutes,
  onPlayerClockGraceSeconds,
  onPlayerClockGraceReset,
  onSeed,
  onAiTraceStartMode,
  onTestSetupMode,
  onAiDeckPolicy,
  onParticipantBRunnerDeckSource,
  onParticipantBCorpDeckSource,
  onSelectedParticipantBRunnerSnapshotId,
  onSelectedParticipantBCorpSnapshotId,
  onSelectedParticipantBRunnerLocalDeckId,
  onSelectedParticipantBCorpLocalDeckId,
  onOpenStandardDeck,
  onOpenLocalDeck,
}: {
  detailsRef: Ref<HTMLDetailsElement>;
  rulesFormatId: RulesFormatId | undefined;
  isHumanVsHuman: boolean;
  useSecondaryDeckSlots: boolean;
  showAiDeckPair: boolean;
  isAiVsAi: boolean;
  isAiVsAiSeries: boolean;
  hasAiOpponent: boolean;
  hideAiDeck: boolean;
  onHideAiDeck(enabled: boolean): void;
  corpAiChoice: ReactNode;
  matchCardPool: MatchCardPoolSelection;
  traceRulesProfile: TraceRulesProfile;
  countdownSeconds: 3 | 5 | 10;
  /** The match is on the public list, whichever control decides that. */
  isPublic: boolean;
  replayChoice: ReplayChoice;
  spectatorsAllowed: boolean;
  playerClockMode: MatchStartPlayerClockMode;
  playerClockMinutes: MatchStartPlayerClockMinutes;
  playerClockGraceSeconds: MatchStartPlayerClockGraceSeconds;
  playerClockGraceReset: PlayerClockGraceReset;
  seed: string;
  canStartAiTrace: boolean;
  aiTraceStartMode: AiTraceStartMode;
  testSetupMode: boolean;
  aiDeckPolicy: AiDeckPolicy;
  runnerSnapshots: DeckSlotSnapshot[];
  corpSnapshots: DeckSlotSnapshot[];
  localDecks: MatchStartLocalDeck[];
  decksLoaded: boolean;
  participantBRunnerDeckSource: DeckSlotSource;
  participantBCorpDeckSource: DeckSlotSource;
  selectedParticipantBRunnerSnapshotId: string;
  selectedParticipantBCorpSnapshotId: string;
  selectedParticipantBRunnerLocalDeckId: string;
  selectedParticipantBCorpLocalDeckId: string;
  aiSlotDisabled: boolean;
  onCountdownSeconds(seconds: 3 | 5 | 10): void;
  onIsPublic(isPublic: boolean): void;
  onSpectatorsAllowed(allowed: boolean): void;
  practice?: boolean;
  onTraceRulesProfile(profile: TraceRulesProfile): void;
  onPlayerClockMode(mode: MatchStartPlayerClockMode): void;
  onPlayerClockMinutes(minutes: MatchStartPlayerClockMinutes): void;
  onPlayerClockGraceSeconds(seconds: MatchStartPlayerClockGraceSeconds): void;
  onPlayerClockGraceReset(reset: PlayerClockGraceReset): void;
  onSeed(seed: string): void;
  onAiTraceStartMode(mode: AiTraceStartMode): void;
  onTestSetupMode(enabled: boolean): void;
  onAiDeckPolicy(policy: AiDeckPolicy): void;
  onParticipantBRunnerDeckSource(source: DeckSlotSource): void;
  onParticipantBCorpDeckSource(source: DeckSlotSource): void;
  onSelectedParticipantBRunnerSnapshotId(snapshotId: string): void;
  onSelectedParticipantBCorpSnapshotId(snapshotId: string): void;
  onSelectedParticipantBRunnerLocalDeckId(deckId: string): void;
  onSelectedParticipantBCorpLocalDeckId(deckId: string): void;
  onOpenStandardDeck(standardDeckId: string): void;
  onOpenLocalDeck(deckId: string): void;
}) {
  const t = useTranslations("MatchStart.advanced");
  const testSetupHelp = useId();
  const spectatorsHelp = useId();
  const countdownHelp = useId();
  const graceHelp = useId();
  const resetHelp = useId();
  return (
    <details
      ref={detailsRef}
      className="advancedMatchOptions"
      data-testid="advanced-match-options"
    >
      <summary>
        <SlidersHorizontal size={15} />
        {t("title")}
        <ChevronDown aria-hidden="true" size={18} />
      </summary>
      <div className="matchStartSwitches">
        {!practice && !isHumanVsHuman && (
          <label className="matchStartSwitch">
            <input
              checked={isPublic}
              onChange={(event) => onIsPublic(event.target.checked)}
              type="checkbox"
            />
            {t("publicGame")}
          </label>
        )}
        {!practice && (
          <label className="matchStartSwitch advancedOptionHelp">
            <input
              aria-describedby={spectatorsHelp}
              checked={isPublic && spectatorsAllowed}
              data-testid="match-start-spectators-toggle"
              disabled={!isPublic}
              onChange={(event) => onSpectatorsAllowed(event.target.checked)}
              type="checkbox"
            />
            {t("spectators")}
            <span
              className="matchStartChoiceTooltip"
              role="tooltip"
              id={spectatorsHelp}
              aria-hidden="true"
            >
              {t(isPublic ? "spectatorsHelp" : "spectatorsPrivateHelp")}
            </span>
          </label>
        )}
        {hasAiOpponent && !isAiVsAi && (
          <label className="matchStartSwitch">
            <input
              type="checkbox"
              checked={hideAiDeck}
              onChange={(event) => onHideAiDeck(event.target.checked)}
            />
            {t("hideAiDeck")}
          </label>
        )}
        {hasAiOpponent && canStartAiTrace ? (
          <label className="matchStartSwitch">
            <input
              data-testid="match-start-ai-trace-toggle"
              checked={aiTraceStartMode !== "off"}
              onChange={(event) =>
                onAiTraceStartMode(event.target.checked ? "detailed" : "off")
              }
              type="checkbox"
            />
            {t("saveAiTrace")}
          </label>
        ) : null}
        {isHumanVsHuman ? (
          <label className="matchStartSwitch advancedOptionHelp">
            <input
              aria-describedby={testSetupHelp}
              checked={testSetupMode}
              onChange={(event) => onTestSetupMode(event.target.checked)}
              type="checkbox"
            />
            {t("testSetup")}
            <span
              className="matchStartChoiceTooltip"
              role="tooltip"
              id={testSetupHelp}
              aria-hidden="true"
            >
              {t("testSetupHelp")}
            </span>
          </label>
        ) : null}
      </div>
      {!practice && isPublic && (
        <ReplaySharingChoice choice={replayChoice} twoPlayers={isHumanVsHuman} />
      )}
      <div className="formGrid advancedMatchGrid">
        <label className="traceRulesProfileField">
          {t("traceRule")}
          <select
            value={traceRulesProfile}
            onChange={(event) =>
              onTraceRulesProfile(event.target.value as TraceRulesProfile)
            }
            data-testid="trace-rules-profile"
          >
            <option value="modern_open">{t("trace.modern")}</option>
            <option value="classic_blind">{t("trace.classic")}</option>
            <option value="classic_blind_corp_ties">
              {t("trace.classicCorpTies")}
            </option>
          </select>
          <small>
            {traceRulesProfile === "modern_open"
              ? t("trace.modernHelp")
              : traceRulesProfile === "classic_blind"
                ? t("trace.classicHelp")
                : t("trace.classicCorpTiesHelp")}
          </small>
        </label>

        {!isHumanVsHuman && (
          <label>
            Seed
            <input
              data-testid="match-seed"
              value={seed}
              onChange={(event) => onSeed(event.target.value)}
            />
          </label>
        )}

        {isHumanVsHuman ? (
          <label className="advancedOptionHelp">
            {t("countdown")}
            <select
              aria-describedby={countdownHelp}
              value={countdownSeconds}
              onChange={(event) =>
                onCountdownSeconds(Number(event.target.value) as 3 | 5 | 10)
              }
            >
              <option value={3}>{t("seconds", { count: 3 })}</option>
              <option value={5}>{t("seconds", { count: 5 })}</option>
              <option value={10}>{t("seconds", { count: 10 })}</option>
            </select>
            <span
              className="matchStartChoiceTooltip"
              role="tooltip"
              id={countdownHelp}
              aria-hidden="true"
            >
              {t("countdownHelp")}
            </span>
          </label>
        ) : null}

        <label>
          {t("playerTime")}
          <select
            value={isAiVsAi ? "none" : playerClockMode}
            onChange={(event) =>
              onPlayerClockMode(event.target.value as MatchStartPlayerClockMode)
            }
            disabled={isAiVsAi}
          >
            <option value="none">{t("noTimeLimit")}</option>
            <option value="player_clock">{t("timeLimitActive")}</option>
          </select>
        </label>
        {isAiVsAi ? <p className="meta">{t("aiNoPlayerTime")}</p> : null}

        {!isAiVsAi && playerClockMode === "player_clock" ? (
          <>
            <label>
              {t("timePerSide")}
              <select
                value={playerClockMinutes}
                onChange={(event) =>
                  onPlayerClockMinutes(
                    Number(event.target.value) as MatchStartPlayerClockMinutes,
                  )
                }
              >
                {[5, 10, 15, 20, 30, 45].map((minutes) => (
                  <option key={minutes} value={minutes}>
                    {t("minutes", { count: minutes })}
                  </option>
                ))}
              </select>
            </label>
            <label className="advancedOptionHelp">
              {t("gracePeriod")}
              <select
                aria-describedby={graceHelp}
                value={playerClockGraceSeconds}
                onChange={(event) =>
                  onPlayerClockGraceSeconds(
                    Number(
                      event.target.value,
                    ) as MatchStartPlayerClockGraceSeconds,
                  )
                }
              >
                {[0, 5, 10, 15, 30].map((seconds) => (
                  <option key={seconds} value={seconds}>
                    {t("seconds", { count: seconds })}
                  </option>
                ))}
              </select>
              <span
                className="matchStartChoiceTooltip"
                role="tooltip"
                id={graceHelp}
                aria-hidden="true"
              >
                {t("gracePeriodHelp")}
              </span>
            </label>
            {playerClockGraceSeconds > 0 && (
              <label className="advancedOptionHelp">
                {t("graceReset")}
                <select
                  aria-describedby={resetHelp}
                  value={playerClockGraceReset}
                  onChange={(event) =>
                    onPlayerClockGraceReset(
                      event.target.value as PlayerClockGraceReset,
                    )
                  }
                >
                  <option value="player_change">{t("onPlayerChange")}</option>
                  <option value="action">{t("afterAction")}</option>
                </select>
                <span
                  className="matchStartChoiceTooltip"
                  role="tooltip"
                  id={resetHelp}
                  aria-hidden="true"
                >
                  {t(
                    playerClockGraceReset === "action"
                      ? "afterActionHelp"
                      : "onPlayerChangeHelp",
                  )}
                </span>
              </label>
            )}
          </>
        ) : null}
      </div>
      {hasAiOpponent ? (
        <div className="formGrid advancedMatchGrid">
          <label>
            {t("aiDecks")}
            <select
              aria-label={t("aiDecks")}
              value={aiDeckPolicy}
              onChange={(event) =>
                onAiDeckPolicy(event.target.value as AiDeckPolicy)
              }
            >
              <option value="selected">{t("aiPolicy.selected")}</option>
              <option value="same_as_participant_a">
                {t("aiPolicy.same")}
              </option>
              <option value="fixed">{t("aiPolicy.fixed")}</option>
              <option value="seeded_random">{t("aiPolicy.random")}</option>
            </select>
            {!isAiDeckPolicyAvailable(aiDeckPolicy, matchCardPool) ? (
              <small role="alert" className="aiDeckUnavailable">
                {t("aiDeckUnavailable")}
              </small>
            ) : showAiDeckPair ? (
              <small>{t("aiDeckPairHelp")}</small>
            ) : null}
          </label>
          {corpAiChoice}
        </div>
      ) : null}
      {useSecondaryDeckSlots ? (
        <div className="deckSlotGrid advancedDeckSlots">
          <>
            <DeckSlotSelect
              rulesFormatId={rulesFormatId}
              requireAiSupported={hasAiOpponent}
              label={
                isAiVsAiSeries
                  ? t("aiBRunnerDeck")
                  : t("participantBRunnerDeck")
              }
              side="runner"
              loaded={decksLoaded}
              snapshots={runnerSnapshots}
              localDecks={localDecks.filter((deck) => deck.side === "runner")}
              source={participantBRunnerDeckSource}
              selectedSnapshotId={selectedParticipantBRunnerSnapshotId}
              selectedLocalDeckId={selectedParticipantBRunnerLocalDeckId}
              disabled={aiSlotDisabled}
              onSource={onParticipantBRunnerDeckSource}
              onSnapshot={onSelectedParticipantBRunnerSnapshotId}
              onLocalDeck={onSelectedParticipantBRunnerLocalDeckId}
              onOpenStandardDeck={onOpenStandardDeck}
              onOpenLocalDeck={onOpenLocalDeck}
            />
            <DeckSlotSelect
              rulesFormatId={rulesFormatId}
              requireAiSupported={hasAiOpponent}
              label={
                isAiVsAiSeries ? t("aiBCorpDeck") : t("participantBCorpDeck")
              }
              side="corp"
              loaded={decksLoaded}
              snapshots={corpSnapshots}
              localDecks={localDecks.filter((deck) => deck.side === "corp")}
              source={participantBCorpDeckSource}
              selectedSnapshotId={selectedParticipantBCorpSnapshotId}
              selectedLocalDeckId={selectedParticipantBCorpLocalDeckId}
              disabled={aiSlotDisabled}
              onSource={onParticipantBCorpDeckSource}
              onSnapshot={onSelectedParticipantBCorpSnapshotId}
              onLocalDeck={onSelectedParticipantBCorpLocalDeckId}
              onOpenStandardDeck={onOpenStandardDeck}
              onOpenLocalDeck={onOpenLocalDeck}
            />
          </>
        </div>
      ) : null}
    </details>
  );
}
