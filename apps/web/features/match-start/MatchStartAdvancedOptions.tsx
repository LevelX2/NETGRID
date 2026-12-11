"use client";
import type { RulesFormatId } from "@netgrid/shared";

import { ChevronDown, SlidersHorizontal } from "lucide-react";
import type { TraceRulesProfile } from "@netgrid/shared";
import { useTranslations } from "use-intl/react";

import {
  aiDeckReadinessLabel,
  matchCardPoolIncludes,
  type HumanAiSideSelection,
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

type AiDifficulty = "easy" | "normal" | "hard";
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
  rulesFormatId,
  useSecondaryDeckSlots,
  isHumanVsHuman,
  isHumanVsAi,
  isAiVsAi,
  isAiVsAiSeries,
  hasAiOpponent,
  matchCardPool,
  traceRulesProfile,
  humanAiSideSelection,
  countdownSeconds,
  isPublic,
  playerClockMode,
  playerClockMinutes,
  playerClockGraceSeconds,
  seed,
  aiTraceStartMode,
  testSetupMode,
  runnerDifficulty,
  corpDifficulty,
  aiDeckPolicy,
  runnerSnapshots,
  corpSnapshots,
  localDecks,
  participantBRunnerDeckSource,
  participantBCorpDeckSource,
  selectedParticipantBRunnerSnapshotId,
  selectedParticipantBCorpSnapshotId,
  selectedParticipantBRunnerLocalDeckId,
  selectedParticipantBCorpLocalDeckId,
  aiSlotDisabled,
  onCountdownSeconds,
  onIsPublic,
  onTraceRulesProfile,
  onPlayerClockMode,
  onPlayerClockMinutes,
  onPlayerClockGraceSeconds,
  onSeed,
  onAiTraceStartMode,
  onTestSetupMode,
  onRunnerDifficulty,
  onCorpDifficulty,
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
  rulesFormatId: RulesFormatId | undefined;
  isHumanVsHuman: boolean;
  useSecondaryDeckSlots: boolean;
  isHumanVsAi: boolean;
  isAiVsAi: boolean;
  isAiVsAiSeries: boolean;
  hasAiOpponent: boolean;
  matchCardPool: MatchCardPoolSelection;
  traceRulesProfile: TraceRulesProfile;
  humanAiSideSelection: HumanAiSideSelection;
  countdownSeconds: 3 | 5 | 10;
  isPublic: boolean;
  playerClockMode: MatchStartPlayerClockMode;
  playerClockMinutes: MatchStartPlayerClockMinutes;
  playerClockGraceSeconds: MatchStartPlayerClockGraceSeconds;
  seed: string;
  aiTraceStartMode: AiTraceStartMode;
  testSetupMode: boolean;
  runnerDifficulty: AiDifficulty;
  corpDifficulty: AiDifficulty;
  aiDeckPolicy: AiDeckPolicy;
  runnerSnapshots: DeckSlotSnapshot[];
  corpSnapshots: DeckSlotSnapshot[];
  localDecks: MatchStartLocalDeck[];
  participantBRunnerDeckSource: DeckSlotSource;
  participantBCorpDeckSource: DeckSlotSource;
  selectedParticipantBRunnerSnapshotId: string;
  selectedParticipantBCorpSnapshotId: string;
  selectedParticipantBRunnerLocalDeckId: string;
  selectedParticipantBCorpLocalDeckId: string;
  aiSlotDisabled: boolean;
  onCountdownSeconds(seconds: 3 | 5 | 10): void;
  onIsPublic(isPublic: boolean): void;
  onTraceRulesProfile(profile: TraceRulesProfile): void;
  onPlayerClockMode(mode: MatchStartPlayerClockMode): void;
  onPlayerClockMinutes(minutes: MatchStartPlayerClockMinutes): void;
  onPlayerClockGraceSeconds(seconds: MatchStartPlayerClockGraceSeconds): void;
  onSeed(seed: string): void;
  onAiTraceStartMode(mode: AiTraceStartMode): void;
  onTestSetupMode(enabled: boolean): void;
  onRunnerDifficulty(difficulty: AiDifficulty): void;
  onCorpDifficulty(difficulty: AiDifficulty): void;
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
  const includesProteus = matchCardPoolIncludes(matchCardPool, "proteus");
  const usesDefaultPool =
    aiDeckPolicy === "fixed" || aiDeckPolicy === "seeded_random";
  const aiReadinessReady = aiDeckReadinessLabel(
    aiDeckPolicy,
    matchCardPool,
  ).ready;
  return (
    <details
      className="advancedMatchOptions"
      data-testid="advanced-match-options"
    >
      <summary>
        <SlidersHorizontal size={15} />
        {t("title")}
        <ChevronDown aria-hidden="true" size={18} />
      </summary>
      <div className="matchStartSwitches">
        <label className="matchStartSwitch">
          <input
            checked={isPublic}
            onChange={(event) => onIsPublic(event.target.checked)}
            type="checkbox"
          />
          {t("publicGame")}
        </label>
        {isHumanVsAi ? (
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
          <label className="matchStartSwitch">
            <input
              checked={testSetupMode}
              onChange={(event) => onTestSetupMode(event.target.checked)}
              type="checkbox"
            />
            {t("testSetup")}
          </label>
        ) : null}
      </div>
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

        <label>
          Seed
          <input
            value={seed}
            onChange={(event) => onSeed(event.target.value)}
          />
        </label>

        {isHumanVsHuman ? (
          <label>
            Countdown
            <select
              value={countdownSeconds}
              onChange={(event) =>
                onCountdownSeconds(Number(event.target.value) as 3 | 5 | 10)
              }
            >
              <option value={3}>{t("seconds", { count: 3 })}</option>
              <option value={5}>{t("seconds", { count: 5 })}</option>
              <option value={10}>{t("seconds", { count: 10 })}</option>
            </select>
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
            <label>
              {t("gracePerDecision")}
              <select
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
            </label>
          </>
        ) : null}
      </div>
      {hasAiOpponent ? (
        <div className="formGrid advancedMatchGrid">
          {isHumanVsAi && humanAiSideSelection !== "runner" ? (
            <label>
              {t("runnerAi")}
              <select
                value={runnerDifficulty}
                onChange={(event) =>
                  onRunnerDifficulty(event.target.value as AiDifficulty)
                }
              >
                <option value="easy">Easy</option>
                <option value="normal">Normal</option>
                <option value="hard">Hard</option>
              </select>
            </label>
          ) : null}
          {isHumanVsAi && humanAiSideSelection !== "corp" ? (
            <label>
              {t("corpAi")}
              <select
                value={corpDifficulty}
                onChange={(event) =>
                  onCorpDifficulty(event.target.value as AiDifficulty)
                }
              >
                <option value="easy">Easy</option>
                <option value="normal">Normal</option>
                <option value="hard">Hard</option>
              </select>
            </label>
          ) : null}
          <label>
            {t("aiDecks")}
            <select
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
            <small
              className={`aiDeckReadiness ${aiReadinessReady ? "ready" : "blocked"}`}
              data-testid="ai-deck-readiness"
            >
              <strong>
                {includesProteus
                  ? t(
                      usesDefaultPool
                        ? "readiness.proteusDefaultTitle"
                        : "readiness.proteusSelectedTitle",
                      {
                        status: aiReadinessReady
                          ? t("readiness.ready")
                          : t("readiness.blocked"),
                      },
                    )
                  : t(
                      usesDefaultPool
                        ? "readiness.defaultTitle"
                        : "readiness.selectedTitle",
                    )}
              </strong>
              <span>
                {t(
                  usesDefaultPool
                    ? includesProteus
                      ? "readiness.proteusDefaultDetail"
                      : "readiness.defaultDetail"
                    : includesProteus
                      ? "readiness.proteusSelectedDetail"
                      : "readiness.selectedDetail",
                )}
              </span>
            </small>
          </label>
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
                  : hasAiOpponent
                    ? t("aiRunnerDeck")
                    : t("participantBRunnerDeck")
              }
              side="runner"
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
                isAiVsAiSeries
                  ? t("aiBCorpDeck")
                  : hasAiOpponent
                    ? t("aiCorpDeck")
                    : t("participantBCorpDeck")
              }
              side="corp"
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
