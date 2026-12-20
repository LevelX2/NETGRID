import { PackageControls } from "../local-images/PackageControls";
import { AUDIO_GROUPS, type AudioMix } from "../../lib/audio-mix";
import { BoardLayoutSettings } from "../game-board/BoardLayout";
import { useProfileStorage } from "./ProfilePreferences";
import { useCardScaleSettings } from "../cards/card-display-settings";
import {
  Activity,
  CircleHelp,
  Clipboard,
  Image,
  Keyboard,
  Moon,
  Shield,
  SlidersHorizontal,
  Sun,
  Trash2,
  Volume2,
  VolumeX,
  ZoomIn,
} from "lucide-react";
import { useRef, useState } from "react";
import { useLocale, useTranslations } from "use-intl/react";
import type { PlayerView } from "../../lib/presented-player-view";

import type { SessionInfo } from "../../app/session-recovery";
import { APP_LOCALES, normalizeAppLocale } from "../../i18n/locale";
import { LocaleSelect } from "../../i18n/LocaleSelect";
import type {
  CuePositionPreference,
  CuePositionPreset,
} from "../../app/action-board-ui";
import { NETGRID_BUILD_INFO } from "../../lib/app-build-info";
import { reconnectUrlForSession } from "../../lib/session-url";
import { formatAppDateTime } from "../../i18n/format";
import {
  CARD_SCALE_PERCENT_MAX,
  CARD_SCALE_PERCENT_MIN,
  CARD_SCALE_PERCENT_STEP,
  CUE_AUTO_DISMISS_MAX_MS,
  CUE_AUTO_DISMISS_MIN_MS,
  CUE_AUTO_DISMISS_STEP_MS,
  normalizeCardScalePercent,
  normalizeCardLanguage,
  normalizeCardImageSourcePreference,
  normalizeCardTooltipHoverDelayMs,
  normalizeCueAutoDismissMs,
  type ActionPanelMode,
  type ScalableZone,
  type AiPacingMode,
  type CardDisplayMode,
  type CardLanguage,
  type CardImageSourcePreference,
  type CardTooltipHoverDelayMs,
  type CardTooltipMode,
  type ChronicleDetailMode,
  type ColorScheme,
  type CueAutoDismissMs,
  type CueDisplayMode,
  type ResourceStripMode,
  type HandPlacement,
} from "./settings-model";
import { useAiDetailInformationSetting } from "./ai-detail-information-setting";
import { ReportIssue, type ReportOptions } from "../app-shell/ReportIssue";

export function OptionsPanel({
  reportOptions,
  actionCueAutoDismissMs,
  actionCueDisplayMode,
  actionCuesEnabled,
  automaticEffectCuesEnabled,
  autoCorpMandatoryDrawEnabled,
  autoDiscardEnabled,
  autoEndTurnEnabled,
  topbarStickyEnabled,
  cyberspaceBackgroundEnabled,
  resourceStripMode,
  actionPanelMode,
  handPlacement,
  aiDecisionDebugOverlayEnabled,
  exposedCardHighlightEnabled,
  playableHandHighlightEnabled,
  audioEnabled,
  audioVolume,
  audioMix,
  onAudioMix,
  cardTooltipHoverDelayMs,
  cardTooltipMode,
  cardTooltipLanguage,
  cardTooltipScalePercent,
  cardHandScalePercent,
  cardArchiveScalePercent,
  cardZoneScalePercent,
  cardBoardScalePercent,
  cardRigScalePercent,
  cardSpecialZoneScalePercent,
  cardDisplayMode,
  cardLanguage,
  cardImageSourcePreference,
  showSetBadges,
  chronicleDetailMode,
  colorScheme,
  cuePosition,
  aiPacingMode,
  modal = false,
  session = null,
  matchView,
  onActionCueAutoDismissMs,
  onActionCueDisplayMode,
  onActionCuesEnabled,
  onAutomaticEffectCuesEnabled,
  onAutoCorpMandatoryDrawEnabled,
  onAutoDiscardEnabled,
  onAutoEndTurnEnabled,
  onTopbarStickyEnabled,
  onCyberspaceBackgroundEnabled,
  onResourceStripMode,
  onActionPanelMode,
  onHandPlacement,
  onAiDecisionDebugOverlayEnabled,
  onExposedCardHighlightEnabled,
  onPlayableHandHighlightEnabled,
  onAudioEnabled,
  onAudioVolume,
  onCardTooltipHoverDelayMs,
  onCardTooltipMode,
  onCardTooltipLanguage,
  onCardTooltipScalePercent,
  onCardHandScalePercent,
  onCardArchiveScalePercent,
  onCardZoneScalePercent,
  onCardBoardScalePercent,
  onCardRigScalePercent,
  onCardSpecialZoneScalePercent,
  onCardDisplayMode,
  onCardLanguage,
  onCardImageSourcePreference,
  onShowSetBadges,
  onChronicleDetailMode,
  onColorScheme,
  onCuePosition,
  onAiPacingMode,
  onCopyReconnectLink,
  onDiscardLocalSession,
}: {
  actionCueAutoDismissMs: CueAutoDismissMs;
  reportOptions?: ReportOptions;
  actionCueDisplayMode: CueDisplayMode;
  actionCuesEnabled: boolean;
  automaticEffectCuesEnabled: boolean;
  autoCorpMandatoryDrawEnabled: boolean;
  autoDiscardEnabled: boolean;
  autoEndTurnEnabled: boolean;
  topbarStickyEnabled: boolean;
  cyberspaceBackgroundEnabled: boolean;
  resourceStripMode: ResourceStripMode;
  actionPanelMode: ActionPanelMode;
  handPlacement: HandPlacement;
  aiDecisionDebugOverlayEnabled: boolean;
  exposedCardHighlightEnabled: boolean;
  playableHandHighlightEnabled: boolean;
  audioEnabled: boolean;
  audioVolume: number;
  audioMix: AudioMix;
  onAudioMix(value: AudioMix): void;
  cardTooltipHoverDelayMs: CardTooltipHoverDelayMs;
  cardTooltipMode: CardTooltipMode;
  cardTooltipLanguage: CardLanguage;
  cardTooltipScalePercent: number;
  cardHandScalePercent: number;
  cardArchiveScalePercent: number;
  cardZoneScalePercent: number;
  cardBoardScalePercent: number;
  cardRigScalePercent: number;
  cardSpecialZoneScalePercent: number;
  cardDisplayMode: CardDisplayMode;
  cardLanguage: CardLanguage;
  cardImageSourcePreference: CardImageSourcePreference;
  showSetBadges: boolean;
  chronicleDetailMode: ChronicleDetailMode;
  colorScheme: ColorScheme;
  cuePosition: CuePositionPreference;
  aiPacingMode: AiPacingMode;
  modal?: boolean;
  session?: SessionInfo | null;
  matchView?: Pick<PlayerView, "traceRulesProfile">;
  onActionCueAutoDismissMs(value: CueAutoDismissMs): void;
  onActionCueDisplayMode(value: CueDisplayMode): void;
  onActionCuesEnabled(value: boolean): void;
  onAutomaticEffectCuesEnabled(value: boolean): void;
  onAutoCorpMandatoryDrawEnabled(value: boolean): void;
  onAutoDiscardEnabled(value: boolean): void;
  onAutoEndTurnEnabled(value: boolean): void;
  onTopbarStickyEnabled(value: boolean): void;
  onCyberspaceBackgroundEnabled(value: boolean): void;
  onResourceStripMode(value: ResourceStripMode): void;
  onActionPanelMode(value: ActionPanelMode): void;
  onHandPlacement(value: HandPlacement): void;
  onAiDecisionDebugOverlayEnabled(value: boolean): void;
  onExposedCardHighlightEnabled(value: boolean): void;
  onPlayableHandHighlightEnabled(value: boolean): void;
  onAudioEnabled(value: boolean): void;
  onAudioVolume(value: number): void;
  onCardTooltipHoverDelayMs(value: CardTooltipHoverDelayMs): void;
  onCardTooltipMode(value: CardTooltipMode): void;
  onCardTooltipLanguage(value: CardLanguage): void;
  onCardTooltipScalePercent(value: number): void;
  onCardHandScalePercent(value: number): void;
  onCardArchiveScalePercent(value: number): void;
  onCardZoneScalePercent(value: number): void;
  onCardBoardScalePercent(value: number): void;
  onCardRigScalePercent(value: number): void;
  onCardSpecialZoneScalePercent(value: number): void;
  onCardDisplayMode(value: CardDisplayMode): void;
  onCardLanguage(value: CardLanguage): void;
  onCardImageSourcePreference(value: CardImageSourcePreference): void;
  onShowSetBadges(value: boolean): void;
  onChronicleDetailMode(value: ChronicleDetailMode): void;
  onColorScheme(value: ColorScheme): void;
  onCuePosition(value: CuePositionPreference): void;
  onAiPacingMode(value: AiPacingMode): void;
  onCopyReconnectLink?: (() => void) | undefined;
  onDiscardLocalSession?: (() => void) | undefined;
}) {
  const t = useTranslations("Settings");
  const profile = useProfileStorage();
  const [activeTab, setActiveTab] = useState<"flow" | "display" | "system">(
    "flow",
  );
  const tabRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const tabs = (["flow", "display", "system"] as const).map((id) => ({
    id,
    label: t(`tabs.${id}`),
  }));
  const selectTab = (index: number) => {
    const nextIndex = (index + tabs.length) % tabs.length;
    const nextTab = tabs[nextIndex];
    if (!nextTab) return;
    setActiveTab(nextTab.id);
    tabRefs.current[nextIndex]?.focus();
  };
  return (
    <section className={`optionsPanel panel${modal ? " inModal" : ""}`}>
      {!modal ? (
        <div className="catalogHeader">
          <div className="entryTitle">
            <SlidersHorizontal aria-hidden="true" size={22} />
            <h2>{t("title")}</h2>
            <p className="meta">{t("subtitle")}</p>
          </div>
          <LocaleSelect
            className="optionsHeaderLocaleSelect"
            presentation="header"
          />
        </div>
      ) : null}
      <p className="meta">
        {t(
          profile === undefined
            ? "storage.guestHint"
            : profile === null
              ? "storage.pendingHint"
              : "storage.profileHint",
        )}
      </p>
      {reportOptions && (
        <div>
          <ReportIssue {...reportOptions} />
        </div>
      )}
      <div className="optionsTabs" role="tablist" aria-label={t("tabs.label")}>
        {tabs.map((tab, index) => (
          <button
            id={`options-tab-${tab.id}`}
            key={tab.id}
            ref={(element) => {
              tabRefs.current[index] = element;
            }}
            className={activeTab === tab.id ? "active" : ""}
            role="tab"
            type="button"
            aria-selected={activeTab === tab.id}
            aria-controls={`options-panel-${tab.id}`}
            tabIndex={activeTab === tab.id ? 0 : -1}
            onClick={() => setActiveTab(tab.id)}
            onKeyDown={(event) => {
              if (event.key === "ArrowRight" || event.key === "ArrowDown") {
                event.preventDefault();
                selectTab(index + 1);
              } else if (event.key === "ArrowLeft" || event.key === "ArrowUp") {
                event.preventDefault();
                selectTab(index - 1);
              } else if (event.key === "Home") {
                event.preventDefault();
                selectTab(0);
              } else if (event.key === "End") {
                event.preventDefault();
                selectTab(tabs.length - 1);
              }
            }}
          >
            {tab.label}
          </button>
        ))}
      </div>
      <div
        className="optionsContent"
        id={`options-panel-${activeTab}`}
        role="tabpanel"
        aria-labelledby={`options-tab-${activeTab}`}
        tabIndex={0}
      >
        {activeTab === "flow" ? (
          <>
            <GameplaySettings
              section="flow"
              autoCorpMandatoryDrawEnabled={autoCorpMandatoryDrawEnabled}
              autoDiscardEnabled={autoDiscardEnabled}
              autoEndTurnEnabled={autoEndTurnEnabled}
              topbarStickyEnabled={topbarStickyEnabled}
              cyberspaceBackgroundEnabled={cyberspaceBackgroundEnabled}
              resourceStripMode={resourceStripMode}
              actionPanelMode={actionPanelMode}
              handPlacement={handPlacement}
              aiDecisionDebugOverlayEnabled={aiDecisionDebugOverlayEnabled}
              exposedCardHighlightEnabled={exposedCardHighlightEnabled}
              playableHandHighlightEnabled={playableHandHighlightEnabled}
              onAutoCorpMandatoryDrawEnabled={onAutoCorpMandatoryDrawEnabled}
              onAutoDiscardEnabled={onAutoDiscardEnabled}
              onAutoEndTurnEnabled={onAutoEndTurnEnabled}
              onTopbarStickyEnabled={onTopbarStickyEnabled}
              onCyberspaceBackgroundEnabled={onCyberspaceBackgroundEnabled}
              onResourceStripMode={onResourceStripMode}
              onActionPanelMode={onActionPanelMode}
              onHandPlacement={onHandPlacement}
              onAiDecisionDebugOverlayEnabled={onAiDecisionDebugOverlayEnabled}
              onExposedCardHighlightEnabled={onExposedCardHighlightEnabled}
              onPlayableHandHighlightEnabled={onPlayableHandHighlightEnabled}
            />
            <AiPacingSettings mode={aiPacingMode} onMode={onAiPacingMode} />
            <ActionCueSettings
              enabled={actionCuesEnabled}
              automaticEffectsEnabled={automaticEffectCuesEnabled}
              displayMode={actionCueDisplayMode}
              position={cuePosition}
              autoDismissMs={actionCueAutoDismissMs}
              onEnabled={onActionCuesEnabled}
              onAutomaticEffectsEnabled={onAutomaticEffectCuesEnabled}
              onDisplayMode={onActionCueDisplayMode}
              onPosition={onCuePosition}
              onAutoDismissMs={onActionCueAutoDismissMs}
            />
          </>
        ) : activeTab === "display" ? (
          <>
            <ColorSchemeSettings
              scheme={colorScheme}
              onChange={onColorScheme}
            />
            <CardDisplaySettings
              mode={cardDisplayMode}
              onChange={onCardDisplayMode}
            />
            <CardImageSkinSettings
              cardLanguage={cardLanguage}
              cardImageSourcePreference={cardImageSourcePreference}
              showSetBadges={showSetBadges}
              onCardLanguage={onCardLanguage}
              onCardImageSourcePreference={onCardImageSourcePreference}
              onShowSetBadges={onShowSetBadges}
            />
            <CardTooltipSettings
              mode={cardTooltipMode}
              hoverOpenDelayMs={cardTooltipHoverDelayMs}
              language={cardTooltipLanguage}
              onMode={onCardTooltipMode}
              onHoverOpenDelayMs={onCardTooltipHoverDelayMs}
              onLanguage={onCardTooltipLanguage}
            />
            <ChronicleDetailSettings
              mode={chronicleDetailMode}
              onChange={onChronicleDetailMode}
            />
            <CardSizeSettings
              tooltipPercent={cardTooltipScalePercent}
              handPercent={cardHandScalePercent}
              archivePercent={cardArchiveScalePercent}
              zonePercent={cardZoneScalePercent}
              boardPercent={cardBoardScalePercent}
              rigPercent={cardRigScalePercent}
              specialZonePercent={cardSpecialZoneScalePercent}
              onTooltipPercent={onCardTooltipScalePercent}
              onHandPercent={onCardHandScalePercent}
              onArchivePercent={onCardArchiveScalePercent}
              onZonePercent={onCardZoneScalePercent}
              onBoardPercent={onCardBoardScalePercent}
              onRigPercent={onCardRigScalePercent}
              onSpecialZonePercent={onCardSpecialZoneScalePercent}
            />
            <GameplaySettings
              section="display"
              autoCorpMandatoryDrawEnabled={autoCorpMandatoryDrawEnabled}
              autoDiscardEnabled={autoDiscardEnabled}
              autoEndTurnEnabled={autoEndTurnEnabled}
              topbarStickyEnabled={topbarStickyEnabled}
              cyberspaceBackgroundEnabled={cyberspaceBackgroundEnabled}
              resourceStripMode={resourceStripMode}
              actionPanelMode={actionPanelMode}
              handPlacement={handPlacement}
              aiDecisionDebugOverlayEnabled={aiDecisionDebugOverlayEnabled}
              exposedCardHighlightEnabled={exposedCardHighlightEnabled}
              playableHandHighlightEnabled={playableHandHighlightEnabled}
              onAutoCorpMandatoryDrawEnabled={onAutoCorpMandatoryDrawEnabled}
              onAutoDiscardEnabled={onAutoDiscardEnabled}
              onAutoEndTurnEnabled={onAutoEndTurnEnabled}
              onTopbarStickyEnabled={onTopbarStickyEnabled}
              onCyberspaceBackgroundEnabled={onCyberspaceBackgroundEnabled}
              onResourceStripMode={onResourceStripMode}
              onActionPanelMode={onActionPanelMode}
              onHandPlacement={onHandPlacement}
              onAiDecisionDebugOverlayEnabled={onAiDecisionDebugOverlayEnabled}
              onExposedCardHighlightEnabled={onExposedCardHighlightEnabled}
              onPlayableHandHighlightEnabled={onPlayableHandHighlightEnabled}
            />
            <AudioSettings
              enabled={audioEnabled}
              volume={audioVolume}
              mix={audioMix}
              onMix={onAudioMix}
              onEnabled={onAudioEnabled}
              onVolume={onAudioVolume}
            />
          </>
        ) : (
          <>
            {matchView ? <MatchRulesSettings view={matchView} /> : null}
            {session ? (
              <SessionAccessSettings
                session={session}
                onCopyReconnectLink={onCopyReconnectLink}
                onDiscardLocalSession={onDiscardLocalSession}
              />
            ) : null}
            <BuildInfoSettings />
            <SystemStatus />
          </>
        )}
      </div>
    </section>
  );
}

function MatchRulesSettings({
  view,
}: {
  view: Pick<PlayerView, "traceRulesProfile">;
}) {
  const t = useTranslations("Settings.matchRules");
  const startT = useTranslations("MatchStart.advanced");
  const profileLabels = {
    modern_open: startT("trace.modern"),
    classic_blind: startT("trace.classic"),
    classic_blind_corp_ties: startT("trace.classicCorpTies"),
  };
  return (
    <div className="sessionAccessSettings">
      <span className="settingsTitle">{startT("traceRule")}</span>
      <p>
        {view.traceRulesProfile
          ? profileLabels[view.traceRulesProfile]
          : t("unavailable")}
      </p>
      <p className="settingsHelp">{t("fixedForMatch")}</p>
    </div>
  );
}

function BuildInfoSettings() {
  const t = useTranslations("Settings.build");
  const locale = normalizeAppLocale(useLocale());
  const sourceDate = NETGRID_BUILD_INFO.sourceDateIso
    ? formatAppDateTime(NETGRID_BUILD_INFO.sourceDateIso, locale, {
        dateStyle: "medium",
        timeStyle: "short",
      })
    : t("unavailable");
  return (
    <div className="buildInfoSettings">
      <div>
        <span className="settingsTitle">{t("title")}</span>
        <span className="meta">
          {t(NETGRID_BUILD_INFO.dirty ? "sourceDirty" : "sourceClean")}
        </span>
      </div>
      <dl className="buildInfoDetails">
        <div>
          <dt>{t("productVersion")}</dt>
          <dd>V{NETGRID_BUILD_INFO.productVersion}</dd>
        </div>
        <div>
          <dt>{t("build")}</dt>
          <dd>{NETGRID_BUILD_INFO.buildNumber}</dd>
        </div>
        <div>
          <dt>{t("commit")}</dt>
          <dd>{NETGRID_BUILD_INFO.commit}</dd>
        </div>
        <div>
          <dt>{t("sourceDate")}</dt>
          <dd>{sourceDate}</dd>
        </div>
      </dl>
    </div>
  );
}

function SessionAccessSettings({
  session,
  onCopyReconnectLink,
  onDiscardLocalSession,
}: {
  session: SessionInfo;
  onCopyReconnectLink?: (() => void) | undefined;
  onDiscardLocalSession?: (() => void) | undefined;
}) {
  const t = useTranslations("Settings.session");
  const reconnectUrl = reconnectUrlForSession(session);
  return (
    <div className="sessionAccessSettings">
      <div>
        <span className="settingsTitle">{t("title")}</span>
        <span className="meta">{t("subtitle")}</span>
      </div>
      <div className="sessionAccessLink">
        <label>
          {t("reconnectLink")}
          <input
            value={reconnectUrl}
            readOnly
            aria-label={t("reconnectLink")}
          />
        </label>
        <button
          className="button"
          onClick={onCopyReconnectLink}
          type="button"
          disabled={!onCopyReconnectLink || !session.reconnectToken}
        >
          <Clipboard size={15} />
          {t("copy")}
        </button>
      </div>
      <p className="settingsHelp">
        {t("help", { side: session.side === "runner" ? "Runner" : t("corp") })}
      </p>
      <div className="sessionDangerRow">
        <button
          className="button dangerButton"
          onClick={onDiscardLocalSession}
          type="button"
          disabled={!onDiscardLocalSession}
        >
          <Trash2 size={15} />
          {t("discard")}
        </button>
        <span className="settingsHelp">{t("discardHelp")}</span>
      </div>
    </div>
  );
}

function SystemStatus() {
  const t = useTranslations("Settings.systemStatus");
  return (
    <div className="systemStatus">
      <span>
        <Shield size={15} />
        {t("hiddenInfo")}
      </span>
      <span>
        <Activity size={15} />
        {t("replayReady")}
      </span>
    </div>
  );
}

function ColorSchemeSettings({
  scheme,
  onChange,
}: {
  scheme: ColorScheme;
  onChange(value: ColorScheme): void;
}) {
  const t = useTranslations("Settings.colorScheme");
  return (
    <div className="colorSchemeSettings">
      <div>
        <span className="settingsTitle">{t("title")}</span>
        <span className="meta">{t("localHelp")}</span>
      </div>
      <div
        className="segmented themeToggle"
        role="group"
        aria-label={t("title")}
      >
        <button
          className={scheme === "black" ? "active" : ""}
          onClick={() => onChange("black")}
          type="button"
          title={t("blackTitle")}
          aria-label={t("blackTitle")}
        >
          <Moon size={15} />
          {t("black")}
        </button>
        <button
          className={scheme === "white" ? "active" : ""}
          onClick={() => onChange("white")}
          type="button"
          title={t("whiteTitle")}
          aria-label={t("whiteTitle")}
        >
          <Sun size={15} />
          {t("white")}
        </button>
      </div>
    </div>
  );
}

function CardDisplaySettings({
  mode,
  onChange,
  compact = false,
}: {
  mode: CardDisplayMode;
  onChange(value: CardDisplayMode): void;
  compact?: boolean;
}) {
  const t = useTranslations("Settings.cardDisplay");
  return (
    <div className={`cardDisplaySettings ${compact ? "compact" : ""}`}>
      <div>
        <span className="settingsTitle">{t("title")}</span>
        {!compact ? <span className="meta">{t("localHelp")}</span> : null}
      </div>
      <CardDisplayModeSelector
        mode={mode}
        onChange={onChange}
        iconOnly={compact}
      />
    </div>
  );
}

export function CardDisplayModeSelector({
  mode,
  onChange,
  iconOnly = false,
}: {
  mode: CardDisplayMode;
  onChange(value: CardDisplayMode): void;
  iconOnly?: boolean;
}) {
  const t = useTranslations("Settings.cardDisplay");
  return (
    <div
      className={`segmented cardDisplaySelector ${iconOnly ? "iconOnlySelector" : ""}`}
      role="group"
      aria-label={t("title")}
    >
      <button
        className={mode === "placeholder" ? "active" : ""}
        onClick={() => onChange("placeholder")}
        type="button"
        title={t("imageTitle")}
        aria-label={t("imageAria")}
        data-testid="card-display-image"
      >
        <Image size={15} />
        {!iconOnly ? t("image") : <span className="srOnly">{t("image")}</span>}
      </button>
      <button
        className={mode === "text-card" ? "active" : ""}
        onClick={() => onChange("text-card")}
        type="button"
        title={t("textTitle")}
        aria-label={t("text")}
        data-testid="card-display-text"
      >
        <Keyboard size={15} />
        {!iconOnly ? t("text") : <span className="srOnly">{t("text")}</span>}
      </button>
      <button
        className={mode === "compact" ? "active" : ""}
        onClick={() => onChange("compact")}
        type="button"
        title={t("compactTitle")}
        aria-label={t("compact")}
        data-testid="card-display-compact"
      >
        <ZoomIn size={15} />
        {!iconOnly ? (
          t("compact")
        ) : (
          <span className="srOnly">{t("compact")}</span>
        )}
      </button>
    </div>
  );
}

export function CardImageSkinSettings({
  cardLanguage,
  cardImageSourcePreference,
  showSetBadges,
  onCardLanguage,
  onCardImageSourcePreference,
  onShowSetBadges,
}: {
  cardLanguage: CardLanguage;
  cardImageSourcePreference: CardImageSourcePreference;
  showSetBadges: boolean;
  onCardLanguage(value: CardLanguage): void;
  onCardImageSourcePreference(value: CardImageSourcePreference): void;
  onShowSetBadges(value: boolean): void;
}) {
  const t = useTranslations("Settings.cardImages");
  return (
    <div className="cardImageSkinSettings">
      <div>
        <span className="settingsTitle">{t("title")}</span>
        <span className="meta">{t("localHelp")}</span>
      </div>
      <div className="cardImageSkinControls">
        <CardLanguageSelect
          label={t("language")}
          value={cardLanguage}
          onChange={onCardLanguage}
        />
        <label
          className={`deckBuilderToggle ${showSetBadges ? "checked" : ""}`}
        >
          <input
            checked={showSetBadges}
            onChange={(event) => onShowSetBadges(event.target.checked)}
            type="checkbox"
          />
          {t("showSetBadges")}
        </label>
        <label className="cardLanguageControl cardImageSourceControl">
          <span>{t("preferredSource")}</span>
          <select
            aria-label={t("preferredSource")}
            value={cardImageSourcePreference}
            onChange={(event) =>
              onCardImageSourcePreference(
                normalizeCardImageSourcePreference(event.target.value),
              )
            }
          >
            <option value="netgrid">{t("preferNetgrid")}</option>
            <option value="personal">{t("preferPersonal")}</option>
          </select>
          <span className="meta">{t("sourceHelp")}</span>
        </label>
        <PackageControls />
      </div>
    </div>
  );
}

function CardLanguageSelect({
  label,
  value,
  onChange,
}: {
  label: string;
  value: CardLanguage;
  onChange(value: CardLanguage): void;
}) {
  const t = useTranslations("LocaleSettings");
  const languageKeys = { de: "german", en: "english", fr: "french" } as const;
  return (
    <label className="cardLanguageControl">
      <span>{label}</span>
      <select
        aria-label={label}
        value={value}
        onChange={(event) =>
          onChange(normalizeCardLanguage(event.target.value))
        }
      >
        {APP_LOCALES.map((language) => (
          <option key={language} value={language}>
            {t(languageKeys[language])}
          </option>
        ))}
      </select>
    </label>
  );
}

function ChronicleDetailSettings({
  mode,
  onChange,
}: {
  mode: ChronicleDetailMode;
  onChange(value: ChronicleDetailMode): void;
}) {
  const t = useTranslations("Settings.chronicle");
  return (
    <div className="chronicleDetailSettings">
      <div>
        <span className="settingsTitle">{t("title")}</span>
        <span className="meta">{t("localHelp")}</span>
      </div>
      <div
        className="segmented chronicleDetailSelector"
        role="group"
        aria-label={t("ariaLabel")}
      >
        <button
          className={mode === "simple" ? "active" : ""}
          onClick={() => onChange("simple")}
          type="button"
          title={t("simpleTitle")}
        >
          {t("simple")}
        </button>
        <button
          className={mode === "medium" ? "active" : ""}
          onClick={() => onChange("medium")}
          type="button"
          title={t("mediumTitle")}
        >
          {t("medium")}
        </button>
        <button
          className={mode === "full" ? "active" : ""}
          onClick={() => onChange("full")}
          type="button"
          title={t("fullTitle")}
        >
          {t("full")}
        </button>
      </div>
    </div>
  );
}

function CardTooltipSettings({
  mode,
  hoverOpenDelayMs,
  language,
  onMode,
  onHoverOpenDelayMs,
  onLanguage,
}: {
  mode: CardTooltipMode;
  hoverOpenDelayMs: CardTooltipHoverDelayMs;
  language: CardLanguage;
  onMode(value: CardTooltipMode): void;
  onHoverOpenDelayMs(value: CardTooltipHoverDelayMs): void;
  onLanguage(value: CardLanguage): void;
}) {
  const t = useTranslations("Settings.tooltip");
  return (
    <div className="cardTooltipSettings">
      <div>
        <span className="settingsTitle">{t("title")}</span>
        <span className="meta">{t("localHelp")}</span>
      </div>
      <div className="cardTooltipSettingsControls">
        <CardTooltipModeSelector mode={mode} onChange={onMode} />
        <div className="cardTooltipSecondaryControls">
          <label className="cardTooltipDelayControl">
            {t("hoverDelay")}
            <select
              value={hoverOpenDelayMs}
              onChange={(event) =>
                onHoverOpenDelayMs(
                  normalizeCardTooltipHoverDelayMs(Number(event.target.value)),
                )
              }
            >
              <option value={300}>{t("seconds", { seconds: "0.3" })}</option>
              <option value={500}>{t("seconds", { seconds: "0.5" })}</option>
              <option value={750}>{t("seconds", { seconds: "0.75" })}</option>
              <option value={1000}>{t("seconds", { seconds: "1.0" })}</option>
              <option value={1250}>{t("seconds", { seconds: "1.25" })}</option>
              <option value={1500}>{t("seconds", { seconds: "1.5" })}</option>
            </select>
          </label>
          <CardLanguageSelect
            label={t("language")}
            value={language}
            onChange={onLanguage}
          />
        </div>
        <span className="meta">{t("languageHelp")}</span>
      </div>
    </div>
  );
}

function CardTooltipModeSelector({
  mode,
  onChange,
}: {
  mode: CardTooltipMode;
  onChange(value: CardTooltipMode): void;
}) {
  const t = useTranslations("Settings.tooltip");
  return (
    <div
      className="segmented cardDisplaySelector cardTooltipModeSelector"
      role="group"
      aria-label={t("title")}
    >
      <button
        className={mode === "image" ? "active" : ""}
        onClick={() => onChange("image")}
        type="button"
        title={t("image")}
        aria-label={t("image")}
        data-testid="card-tooltip-image"
      >
        <Image size={15} />
        {t("image")}
      </button>
      <button
        className={mode === "enhanced" ? "active" : ""}
        onClick={() => onChange("enhanced")}
        type="button"
        title={t("enhanced")}
        aria-label={t("enhanced")}
        data-testid="card-tooltip-text"
      >
        <Keyboard size={15} />
        {t("enhanced")}
      </button>
      <button
        className={mode === "simple" ? "active" : ""}
        onClick={() => onChange("simple")}
        type="button"
        title={t("simple")}
        aria-label={t("simple")}
        data-testid="card-tooltip-compact"
      >
        <ZoomIn size={15} />
        {t("simple")}
      </button>
    </div>
  );
}

function CardSizeSettings({
  tooltipPercent,
  handPercent,
  archivePercent,
  zonePercent,
  boardPercent,
  rigPercent,
  specialZonePercent,
  onTooltipPercent,
  onHandPercent,
  onArchivePercent,
  onZonePercent,
  onBoardPercent,
  onRigPercent,
  onSpecialZonePercent,
}: {
  tooltipPercent: number;
  handPercent: number;
  archivePercent: number;
  zonePercent: number;
  boardPercent: number;
  rigPercent: number;
  specialZonePercent: number;
  onTooltipPercent(value: number): void;
  onHandPercent(value: number): void;
  onArchivePercent(value: number): void;
  onZonePercent(value: number): void;
  onBoardPercent(value: number): void;
  onRigPercent(value: number): void;
  onSpecialZonePercent(value: number): void;
}) {
  const t = useTranslations("Settings.cardSizes");
  return (
    <div className="cardSizeSettings">
      <div>
        <span className="settingsTitle">{t("title")}</span>
        <span className="meta">{t("localHelp")}</span>
      </div>
      <CardSizeSliderRow
        label={t("tooltip")}
        value={tooltipPercent}
        min={CARD_SCALE_PERCENT_MIN}
        max={CARD_SCALE_PERCENT_MAX}
        onChange={onTooltipPercent}
      />
      <p className="meta">{t("rangeHelp")}</p>
      <CardSizeSliderRow
        zone="handPercent"
        label={t("hand")}
        value={handPercent}
        min={CARD_SCALE_PERCENT_MIN}
        max={CARD_SCALE_PERCENT_MAX}
        onChange={onHandPercent}
      />
      <CardSizeSliderRow
        label={t("archives")}
        zone="archivePercent"
        value={archivePercent}
        min={CARD_SCALE_PERCENT_MIN}
        max={CARD_SCALE_PERCENT_MAX}
        onChange={onArchivePercent}
      />
      <CardSizeSliderRow
        label={t("stackHeap")}
        zone="zonePercent"
        value={zonePercent}
        min={CARD_SCALE_PERCENT_MIN}
        max={CARD_SCALE_PERCENT_MAX}
        onChange={onZonePercent}
      />
      <CardSizeSliderRow
        label={t("boardRemotes")}
        zone="boardPercent"
        value={boardPercent}
        min={CARD_SCALE_PERCENT_MIN}
        max={CARD_SCALE_PERCENT_MAX}
        onChange={onBoardPercent}
      />
      <CardSizeSliderRow
        label={t("rig")}
        zone="rigPercent"
        value={rigPercent}
        min={CARD_SCALE_PERCENT_MIN}
        max={CARD_SCALE_PERCENT_MAX}
        onChange={onRigPercent}
      />
      <CardSizeSliderRow
        label={t("specialZones")}
        zone="specialZonePercent"
        value={specialZonePercent}
        min={CARD_SCALE_PERCENT_MIN}
        max={CARD_SCALE_PERCENT_MAX}
        onChange={onSpecialZonePercent}
      />
    </div>
  );
}

function CardSizeSliderRow({
  zone,
  label,
  value,
  min,
  max,
  onChange,
}: {
  zone?: ScalableZone;
  label: string;
  value: number;
  min: number;
  max: number;
  onChange(value: number): void;
}) {
  const { minimums, setMinimum } = useCardScaleSettings();
  const t = useTranslations("Settings.cardSizes");
  if (zone && setMinimum) {
    const low = minimums?.[zone] ?? value;
    return (
      <div className="cardSizeRange" role="group" aria-label={label + " (%)"}>
        <span>{label}</span>
        {(["min", "max"] as const).map((bound) => {
          const current = bound === "min" ? low : value;
          return (
            <label key={bound}>
              {t(bound)}
              <input
                type="range"
                min={min}
                max={max}
                step={CARD_SCALE_PERCENT_STEP}
                aria-label={label + " · " + t(bound)}
                aria-valuetext={current + "%"}
                value={current}
                onChange={(event) => {
                  const next = normalizeCardScalePercent(
                    event.target.value,
                    min,
                    max,
                  );
                  setMinimum(
                    zone,
                    bound === "min" ? next : Math.min(low, next),
                  );
                  onChange(bound === "max" ? next : Math.max(value, next));
                }}
              />
              <strong>{current}%</strong>
            </label>
          );
        })}
      </div>
    );
  }
  return (
    <label className="cardSizeSliderRow">
      <span>{label}</span>
      <input
        type="range"
        min={min}
        max={max}
        step={CARD_SCALE_PERCENT_STEP}
        value={value}
        onChange={(event) =>
          onChange(normalizeCardScalePercent(event.target.value, min, max))
        }
      />
      <strong>{value}%</strong>
    </label>
  );
}

function GameplaySettings({
  section,
  autoCorpMandatoryDrawEnabled,
  autoDiscardEnabled,
  autoEndTurnEnabled,
  topbarStickyEnabled,
  cyberspaceBackgroundEnabled,
  resourceStripMode,
  actionPanelMode,
  handPlacement,
  aiDecisionDebugOverlayEnabled,
  exposedCardHighlightEnabled,
  playableHandHighlightEnabled,
  onAutoCorpMandatoryDrawEnabled,
  onAutoDiscardEnabled,
  onAutoEndTurnEnabled,
  onTopbarStickyEnabled,
  onCyberspaceBackgroundEnabled,
  onResourceStripMode,
  onActionPanelMode,
  onHandPlacement,
  onAiDecisionDebugOverlayEnabled,
  onExposedCardHighlightEnabled,
  onPlayableHandHighlightEnabled,
}: {
  section: "flow" | "display";
  autoCorpMandatoryDrawEnabled: boolean;
  autoDiscardEnabled: boolean;
  autoEndTurnEnabled: boolean;
  topbarStickyEnabled: boolean;
  cyberspaceBackgroundEnabled: boolean;
  resourceStripMode: ResourceStripMode;
  actionPanelMode: ActionPanelMode;
  handPlacement: HandPlacement;
  aiDecisionDebugOverlayEnabled: boolean;
  exposedCardHighlightEnabled: boolean;
  playableHandHighlightEnabled: boolean;
  onAutoCorpMandatoryDrawEnabled(value: boolean): void;
  onAutoDiscardEnabled(value: boolean): void;
  onAutoEndTurnEnabled(value: boolean): void;
  onTopbarStickyEnabled(value: boolean): void;
  onCyberspaceBackgroundEnabled(value: boolean): void;
  onResourceStripMode(value: ResourceStripMode): void;
  onActionPanelMode(value: ActionPanelMode): void;
  onHandPlacement(value: HandPlacement): void;
  onAiDecisionDebugOverlayEnabled(value: boolean): void;
  onExposedCardHighlightEnabled(value: boolean): void;
  onPlayableHandHighlightEnabled(value: boolean): void;
}) {
  const t = useTranslations("Settings.gameplay");
  const [aiDetailInformationEnabled, setAiDetailInformationEnabled] =
    useAiDetailInformationSetting();
  return (
    <div className="gameplaySettings">
      <div className="settingsHeaderLine">
        <div>
          <span className="settingsTitle">
            {t(section === "flow" ? "title" : "displayTitle")}
          </span>
          <span className="meta">
            {t(section === "flow" ? "localHelp" : "displayLocalHelp")}
          </span>
        </div>
        <div className="settingsToggleGroup">
          {section === "flow" ? (
            <>
              <label
                className={`settingsToggle ${autoCorpMandatoryDrawEnabled ? "checked" : ""}`}
              >
                <input
                  type="checkbox"
                  checked={autoCorpMandatoryDrawEnabled}
                  aria-describedby="help-corp-draw"
                  onChange={(event) =>
                    onAutoCorpMandatoryDrawEnabled(event.target.checked)
                  }
                />
                {t("corpDraw")}
              </label>
              <label
                className={`settingsToggle ${autoEndTurnEnabled ? "checked" : ""}`}
              >
                <input
                  type="checkbox"
                  checked={autoEndTurnEnabled}
                  aria-describedby="help-auto-end-turn"
                  onChange={(event) =>
                    onAutoEndTurnEnabled(event.target.checked)
                  }
                />
                {t("autoEndTurn")}
              </label>
              <label
                className={`settingsToggle ${autoDiscardEnabled ? "checked" : ""}`}
              >
                <input
                  type="checkbox"
                  checked={autoDiscardEnabled}
                  aria-describedby="help-auto-discard"
                  onChange={(event) =>
                    onAutoDiscardEnabled(event.target.checked)
                  }
                />
                {t("autoDiscard")}
              </label>
            </>
          ) : (
            <>
              <label
                className={`settingsToggle ${playableHandHighlightEnabled ? "checked" : ""}`}
              >
                <input
                  data-testid="playable-hand-highlight-toggle"
                  type="checkbox"
                  checked={playableHandHighlightEnabled}
                  aria-describedby="help-playable-hand-highlight"
                  onChange={(event) =>
                    onPlayableHandHighlightEnabled(event.target.checked)
                  }
                />
                {t("highlightPlayableHandCards")}
              </label>
              <label
                className={`settingsToggle ${topbarStickyEnabled ? "checked" : ""}`}
              >
                <input
                  data-testid="sticky-topbar-toggle"
                  type="checkbox"
                  checked={topbarStickyEnabled}
                  onChange={(event) =>
                    onTopbarStickyEnabled(event.target.checked)
                  }
                />
                {t("stickyTopbar")}
              </label>
              <label
                className={`settingsToggle ${cyberspaceBackgroundEnabled ? "checked" : ""}`}
              >
                <input
                  data-testid="cyberspace-background-toggle"
                  type="checkbox"
                  checked={cyberspaceBackgroundEnabled}
                  onChange={(event) =>
                    onCyberspaceBackgroundEnabled(event.target.checked)
                  }
                />
                {t("cyberspaceBackground")}
              </label>
              <label
                className={`settingsToggle ${actionPanelMode === "floating" ? "checked" : ""}`}
              >
                <input
                  data-testid="floating-action-panel-toggle"
                  type="checkbox"
                  checked={actionPanelMode === "floating"}
                  onChange={(event) =>
                    onActionPanelMode(
                      event.target.checked ? "floating" : "docked",
                    )
                  }
                />
                {t("floatingActions")}
              </label>
              <label
                className={`settingsToggle ${aiDecisionDebugOverlayEnabled ? "checked" : ""}`}
              >
                <input
                  data-testid="ai-decision-debug-overlay-toggle"
                  type="checkbox"
                  checked={aiDecisionDebugOverlayEnabled}
                  onChange={(event) =>
                    onAiDecisionDebugOverlayEnabled(event.target.checked)
                  }
                />
                {t("aiDebug")}
              </label>
              <label
                className={`settingsToggle ${aiDetailInformationEnabled ? "checked" : ""}`}
              >
                <input
                  data-testid="ai-detail-information-toggle"
                  type="checkbox"
                  checked={aiDetailInformationEnabled}
                  aria-describedby="help-ai-detail-information"
                  onChange={(event) =>
                    setAiDetailInformationEnabled(event.target.checked)
                  }
                />
                {t("aiDetails")}
              </label>
              <label
                className={`settingsToggle ${exposedCardHighlightEnabled ? "checked" : ""}`}
              >
                <input
                  data-testid="exposed-card-highlight-toggle"
                  type="checkbox"
                  checked={exposedCardHighlightEnabled}
                  onChange={(event) =>
                    onExposedCardHighlightEnabled(event.target.checked)
                  }
                />
                {t("highlightExposed")}
              </label>
            </>
          )}
        </div>
      </div>
      {section === "flow" ? (
        <div className="flowHelpRow">
          <SettingHelp
            id="help-corp-draw"
            label={t("corpDraw")}
            text={t("optionHelp.corpDraw")}
          />
          <SettingHelp
            id="help-auto-end-turn"
            label={t("autoEndTurn")}
            text={t("optionHelp.autoEndTurn")}
          />
          <SettingHelp
            id="help-auto-discard"
            label={t("autoDiscard")}
            text={t("optionHelp.autoDiscard")}
          />
        </div>
      ) : null}
      {section === "display" ? (
        <div className="flowHelpRow">
          <SettingHelp
            id="help-playable-hand-highlight"
            label={t("highlightPlayableHandCards")}
            text={t("optionHelp.highlightPlayableHandCards")}
          />
          <SettingHelp
            id="help-ai-detail-information"
            label={t("aiDetails")}
            text={t("optionHelp.aiDetails")}
          />
        </div>
      ) : null}
      {section === "display" ? (
        <div className="resourceStripSettings">
          <span className="settingsTitle">{t("resourceStrip")}</span>
          <div
            className="segmented resourceStripModeSelector"
            role="group"
            aria-label={t("resourceStrip")}
          >
            {(["auto", "on", "off"] as const).map((mode) => (
              <button
                className={resourceStripMode === mode ? "active" : ""}
                key={mode}
                onClick={() => onResourceStripMode(mode)}
                type="button"
              >
                {mode === "auto"
                  ? t("auto")
                  : mode === "on"
                    ? t("on")
                    : t("off")}
              </button>
            ))}
          </div>
        </div>
      ) : null}
      {section === "display" ? (
        <>
          <BoardLayoutSettings />
          <div className="handPlacementSettings">
            <span className="settingsTitle">{t("handPlacement.title")}</span>
            <div
              className="segmented"
              role="group"
              aria-label={t("handPlacement.title")}
              aria-describedby="hand-placement-help"
            >
              {(["board", "desktop"] as const).map((placement) => (
                <button
                  key={placement}
                  className={handPlacement === placement ? "active" : ""}
                  aria-pressed={handPlacement === placement}
                  onClick={() => onHandPlacement(placement)}
                  type="button"
                >
                  {t(`handPlacement.${placement}`)}
                </button>
              ))}
            </div>
            <p className="settingsHelp" id="hand-placement-help">
              {t("handPlacement.help")}
            </p>
          </div>
        </>
      ) : null}
      {section === "display" ? (
        <p className="settingsHelp">{t("displayHelp")}</p>
      ) : null}
    </div>
  );
}

function SettingHelp({
  id,
  label,
  text,
}: {
  id: string;
  label: string;
  text: string;
}) {
  const t = useTranslations("Settings.tabs");
  return (
    <span className="settingHelp">
      <button
        type="button"
        aria-label={t("showHelp", { label })}
        aria-describedby={id}
      >
        <CircleHelp size={15} />
        <span>{label}</span>
      </button>
      <span className="settingHelpTooltip" id={id} role="tooltip">
        {text}
      </span>
    </span>
  );
}

function AiPacingSettings({
  mode,
  onMode,
}: {
  mode: AiPacingMode;
  onMode(value: AiPacingMode): void;
}) {
  const t = useTranslations("Settings.aiPacing");
  return (
    <div className="aiPacingSettings">
      <div>
        <span className="settingsTitle">{t("title")}</span>
        <span className="meta">{t("localHelp")}</span>
      </div>
      <div
        className="segmented aiPacingSelector"
        role="group"
        aria-label={t("title")}
      >
        {(["manual", "paced", "fast"] as const).map((value) => (
          <button
            className={mode === value ? "active" : ""}
            key={value}
            onClick={() => onMode(value)}
            type="button"
            title={t(`help.${value}`)}
            aria-describedby={`ai-pacing-help-${value}`}
          >
            {value === "manual"
              ? t("manual")
              : value === "paced"
                ? t("paced")
                : t("fast")}
          </button>
        ))}
      </div>
      {(["manual", "paced", "fast"] as const).map((value) => (
        <span
          className="srOnly"
          id={`ai-pacing-help-${value}`}
          key={`help-${value}`}
        >
          {t(`help.${value}`)}
        </span>
      ))}
      <p className="settingsHelp">{t(`help.${mode}`)}</p>
    </div>
  );
}

function ActionCueSettings({
  enabled,
  automaticEffectsEnabled,
  displayMode,
  position,
  autoDismissMs,
  onEnabled,
  onAutomaticEffectsEnabled,
  onDisplayMode,
  onPosition,
  onAutoDismissMs,
}: {
  enabled: boolean;
  automaticEffectsEnabled: boolean;
  displayMode: CueDisplayMode;
  position: CuePositionPreference;
  autoDismissMs: CueAutoDismissMs;
  onEnabled(value: boolean): void;
  onAutomaticEffectsEnabled(value: boolean): void;
  onDisplayMode(value: CueDisplayMode): void;
  onPosition(value: CuePositionPreference): void;
  onAutoDismissMs(value: CueAutoDismissMs): void;
}) {
  const t = useTranslations("Settings.cues");
  const previewRef = useRef<HTMLDivElement | null>(null);
  const setPreset = (preset: CuePositionPreset) =>
    onPosition({ kind: "preset", preset });
  const anchor = cuePositionPreviewAnchor(position);
  const setCustomPosition = (xPercent: number, yPercent: number) =>
    onPosition({
      kind: "custom",
      xPercent: Math.max(0, Math.min(100, Math.round(xPercent * 100) / 100)),
      yPercent: Math.max(0, Math.min(100, Math.round(yPercent * 100) / 100)),
    });
  const moveMarkerFromPointer = (clientX: number, clientY: number) => {
    const rect = previewRef.current?.getBoundingClientRect();
    if (!rect) return;
    setCustomPosition(
      ((clientX - rect.left) / Math.max(1, rect.width)) * 100,
      ((clientY - rect.top) / Math.max(1, rect.height)) * 100,
    );
  };
  return (
    <div className="actionCueSettings">
      <div className="settingsHeaderLine">
        <div>
          <span className="settingsTitle">{t("title")}</span>
          <span className="meta">{t("subtitle")}</span>
        </div>
        <label className={`settingsToggle ${enabled ? "checked" : ""}`}>
          <input
            type="checkbox"
            checked={enabled}
            onChange={(event) => onEnabled(event.target.checked)}
          />
          {t("show")}
        </label>
        <label
          className={`settingsToggle ${automaticEffectsEnabled ? "checked" : ""}`}
        >
          <input
            type="checkbox"
            checked={automaticEffectsEnabled}
            onChange={(event) =>
              onAutomaticEffectsEnabled(event.target.checked)
            }
            disabled={!enabled}
          />
          {t("showAutomaticEffects")}
        </label>
      </div>
      <div className="cueDisplayModeSetting">
        <span className="settingsTitle">{t("displayMode")}</span>
        <div
          className="segmented cueDisplayModeSelector"
          role="group"
          aria-label={t("displayMode")}
        >
          {(["window", "floating"] as const).map((value) => (
            <button
              className={displayMode === value ? "active" : ""}
              key={value}
              onClick={() => onDisplayMode(value)}
              type="button"
              disabled={!enabled}
            >
              {value === "window" ? t("windowMode") : t("floatingMode")}
            </button>
          ))}
        </div>
        <p className="settingsHelp">{t(`displayHelp.${displayMode}`)}</p>
      </div>
      <div className="settingsControlGrid">
        <label>
          {t("position")}
          <select
            value={position.kind === "preset" ? position.preset : "custom"}
            onChange={(event) => {
              if (event.target.value === "custom") return;
              setPreset(event.target.value as CuePositionPreset);
            }}
            disabled={!enabled}
          >
            <option value="top-right">{t("topRight")}</option>
            <option value="top-left">{t("topLeft")}</option>
            <option value="bottom-right">{t("bottomRight")}</option>
            <option value="bottom-left">{t("bottomLeft")}</option>
            <option value="center">{t("center")}</option>
            {position.kind === "custom" ? (
              <option value="custom">{t("custom")}</option>
            ) : null}
          </select>
        </label>
        <button
          className="button"
          onClick={() => setPreset("top-right")}
          type="button"
          disabled={!enabled}
        >
          {t("reset")}
        </button>
      </div>
      <div className="cueDurationSetting">
        <label htmlFor="cue-duration-range">
          <span>{t("duration")}</span>
          <output htmlFor="cue-duration-range">
            {t("durationValue", { seconds: autoDismissMs / 1000 })}
          </output>
        </label>
        <input
          id="cue-duration-range"
          type="range"
          min={CUE_AUTO_DISMISS_MIN_MS}
          max={CUE_AUTO_DISMISS_MAX_MS}
          step={CUE_AUTO_DISMISS_STEP_MS}
          value={autoDismissMs}
          aria-describedby="cue-duration-help"
          onChange={(event) =>
            onAutoDismissMs(
              normalizeCueAutoDismissMs(Number(event.target.value)),
            )
          }
          disabled={!enabled}
        />
        <p className="settingsHelp" id="cue-duration-help">
          {t("durationHelp")}
        </p>
      </div>
      <div className="cuePositionPreviewSetting">
        <div>
          <span className="settingsTitle">{t("placementPreview")}</span>
          <span className="meta">{t("placementHelp")}</span>
        </div>
        <div
          className="cuePositionPreview"
          ref={previewRef}
          aria-label={t("placementPreview")}
        >
          <span className="cuePositionPreviewBoard" aria-hidden="true" />
          <button
            className="cuePositionMarker"
            style={{ left: `${anchor.xPercent}%`, top: `${anchor.yPercent}%` }}
            type="button"
            role="slider"
            aria-label={t("placementMarker")}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={Math.round(anchor.xPercent)}
            aria-valuetext={t("placementValue", {
              x: Math.round(anchor.xPercent),
              y: Math.round(anchor.yPercent),
            })}
            disabled={!enabled}
            onPointerDown={(event) => {
              event.currentTarget.setPointerCapture(event.pointerId);
              moveMarkerFromPointer(event.clientX, event.clientY);
            }}
            onPointerMove={(event) => {
              if (event.currentTarget.hasPointerCapture(event.pointerId))
                moveMarkerFromPointer(event.clientX, event.clientY);
            }}
            onPointerUp={(event) => {
              if (event.currentTarget.hasPointerCapture(event.pointerId))
                event.currentTarget.releasePointerCapture(event.pointerId);
            }}
            onPointerCancel={(event) => {
              if (event.currentTarget.hasPointerCapture(event.pointerId))
                event.currentTarget.releasePointerCapture(event.pointerId);
            }}
            onKeyDown={(event) => {
              const step = event.shiftKey ? 10 : 2;
              const delta =
                event.key === "ArrowLeft"
                  ? { x: -step, y: 0 }
                  : event.key === "ArrowRight"
                    ? { x: step, y: 0 }
                    : event.key === "ArrowUp"
                      ? { x: 0, y: -step }
                      : event.key === "ArrowDown"
                        ? { x: 0, y: step }
                        : null;
              if (!delta) return;
              event.preventDefault();
              setCustomPosition(
                anchor.xPercent + delta.x,
                anchor.yPercent + delta.y,
              );
            }}
          >
            <span aria-hidden="true" />
          </button>
        </div>
      </div>
    </div>
  );
}

function cuePositionPreviewAnchor(position: CuePositionPreference): {
  xPercent: number;
  yPercent: number;
} {
  if (position.kind === "custom") return position;
  if (position.preset === "top-left") return { xPercent: 8, yPercent: 14 };
  if (position.preset === "top-right") return { xPercent: 72, yPercent: 14 };
  if (position.preset === "bottom-left") return { xPercent: 8, yPercent: 76 };
  if (position.preset === "bottom-right") return { xPercent: 72, yPercent: 76 };
  return { xPercent: 40, yPercent: 45 };
}

function AudioSettings({
  enabled,
  volume,
  mix,
  onMix,
  onEnabled,
  onVolume,
}: {
  enabled: boolean;
  volume: number;
  mix: AudioMix;
  onMix(value: AudioMix): void;
  onEnabled(value: boolean): void;
  onVolume(value: number): void;
}) {
  const t = useTranslations("Settings.audio");
  return (
    <div className="audioSettings">
      <button
        className={`button ${enabled ? "primary" : ""}`}
        type="button"
        onClick={() => onEnabled(!enabled)}
        title={enabled ? t("disable") : t("enable")}
      >
        {enabled ? <Volume2 size={15} /> : <VolumeX size={15} />}
        {t("title")}
      </button>
      <label>
        <span>
          {t("volume")} · {Math.round(volume * 100)} %
        </span>
        <input
          type="range"
          min={0}
          max={1}
          step={0.05}
          value={volume}
          onChange={(event) => onVolume(Number(event.target.value))}
        />
      </label>
      {AUDIO_GROUPS.map((group) => (
        <label key={group}>
          <span>
            {t(group)} · {Math.round(mix[group] * 100)} %
          </span>
          <input
            type="range"
            min={0}
            max={1}
            step={0.05}
            value={mix[group]}
            onChange={(event) =>
              onMix({ ...mix, [group]: Number(event.target.value) })
            }
          />
        </label>
      ))}
    </div>
  );
}
