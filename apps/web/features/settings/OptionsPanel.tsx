import { SELECTABLE_CARD_SETS } from "@netgrid/shared";
import { CardSetSymbol } from "../cards/CardSetSymbol";
import { PackageControls } from "../local-images/PackageControls";
import { AudioSettings } from "./AudioSettings";
import { DEFAULT_CUE_POSITION } from "../actions/cue-position";
import { type AudioMix } from "../../lib/audio-mix";
import { BoardLayoutSettings } from "../game-board/BoardLayout";
import {
  useCanViewAiDiagnostics,
  useProfileStorage,
} from "./ProfilePreferences";
import { useCardScaleSettings } from "../cards/card-display-settings";
import {
  ExternalLink,
  Gamepad2,
  LayoutDashboard,
  Layers,
  Settings2,
  Image,
  Keyboard,
  Moon,
  SlidersHorizontal,
  Sun,
  Volume2,
  ZoomIn,
} from "lucide-react";
import type { LegalPages } from "../account/account-client";
import { AboutLinks } from "../app-shell/AboutLinks";
import { PreferenceStorageNotice } from "./PreferenceStorageNotice";
import { Switch } from "./Switch";
import { useRef, useState } from "react";
import { useLocale, useTranslations } from "use-intl/react";
import type { PlayerView } from "../../lib/presented-player-view";

import { APP_LOCALES, normalizeAppLocale } from "../../i18n/locale";
import { LocaleSelect } from "../../i18n/LocaleSelect";
import type {
  CuePositionPreference,
  CuePositionPreset,
} from "../../app/action-board-ui";
import { NETGRID_BUILD_INFO } from "../../lib/app-build-info";
import { formatAppDateTime } from "../../i18n/format";
import {
  CARD_TOOLTIP_HOVER_DELAY_OPTIONS,
  CARD_SCALE_PERCENT_MAX,
  CARD_SCALE_PERCENT_MIN,
  HAND_SCALE_PERCENT_MIN,
  TOOLTIP_SCALE_PERCENT_MIN,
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

export function OptionsPanel({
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
  followActionCard,
  exposedCardHighlightEnabled,
  playableHandHighlightEnabled,
  audioEnabled,
  audioVolume,
  audioMix,
  muteInBackground,
  onMuteInBackground,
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
  simulationPacing,
  modal = false,
  legalPages,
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
  onFollowActionCard,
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
}: {
  actionCueAutoDismissMs: CueAutoDismissMs;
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
  followActionCard: boolean;
  exposedCardHighlightEnabled: boolean;
  playableHandHighlightEnabled: boolean;
  audioEnabled: boolean;
  audioVolume: number;
  audioMix: AudioMix;
  muteInBackground: boolean;
  onMuteInBackground(value: boolean): void;
  onAudioMix(value: AudioMix | ((mix: AudioMix) => AudioMix)): void;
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
  simulationPacing: boolean;
  modal?: boolean;
  legalPages?: LegalPages | undefined;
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
  onFollowActionCard(value: boolean): void;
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
}) {
  const t = useTranslations("Settings");
  const profile = useProfileStorage();
  const canViewAiDiagnostics = useCanViewAiDiagnostics();

  const g = useTranslations("Settings.gameplay");
  const [details, setDetails, detailIssues] = useAiDetailInformationSetting();
  const storageHint = t(
    profile === undefined
      ? "storage.guestHint"
      : profile === null
        ? "storage.pendingHint"
        : "storage.profileHint",
  );
  const wikiLink = (
    <a
      className="optionsWikiLink"
      href="https://github.com/LevelX2/NETGRID/wiki"
      target="_blank"
      rel="noopener noreferrer"
    >
      {t("wiki")}
      <ExternalLink size={14} aria-hidden="true" />
      <span className="srOnly"> {t("wikiNewTab")}</span>
    </a>
  );
  const icons = {
    flow: Gamepad2,
    display: LayoutDashboard,
    cards: Layers,
    audio: Volume2,
    system: Settings2,
  };
  const [activeTab, setActiveTab] = useState<keyof typeof icons>("flow");
  const tabRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const tabs = (["flow", "display", "cards", "audio", "system"] as const).map(
    (id) => ({ id, Icon: icons[id], label: t(`tabs.${id}`) }),
  );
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
            <p className="meta">{storageHint}</p>
          </div>
          {wikiLink}
          <LocaleSelect
            className="optionsHeaderLocaleSelect"
            presentation="header"
          />
        </div>
      ) : (
        <p className="optionsStorage meta">
          <span>{storageHint}</span>
          {wikiLink}
        </p>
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
            <tab.Icon size={18} aria-hidden="true" />
            {tab.label}
          </button>
        ))}
      </div>
      {tabs
        .filter((tab) => tab.id !== activeTab)
        .map((tab) => (
          <div
            hidden
            key={tab.id}
            role="tabpanel"
            id={"options-panel-" + tab.id}
            aria-labelledby={"options-tab-" + tab.id}
          />
        ))}
      <div
        className={"optionsContent options-" + activeTab}
        key={activeTab}
        inert={profile === null && activeTab !== "system"}
        id={`options-panel-${activeTab}`}
        role="tabpanel"
        aria-labelledby={`options-tab-${activeTab}`}
        tabIndex={0}
      >
        {activeTab === "flow" && (
          <>
            <div className="optionStack">
              <section className="optionGroup">
                <h3>{g("title")}</h3>
                <Switch
                  label={g("corpDraw")}
                  checked={autoCorpMandatoryDrawEnabled}
                  onChange={onAutoCorpMandatoryDrawEnabled}
                  help={g("optionHelp.corpDraw")}
                />
                <Switch
                  label={g("autoEndTurn")}
                  checked={autoEndTurnEnabled}
                  onChange={onAutoEndTurnEnabled}
                  help={g("optionHelp.autoEndTurn")}
                />
                <Switch
                  label={g("autoDiscard")}
                  checked={autoDiscardEnabled}
                  onChange={onAutoDiscardEnabled}
                  help={g("optionHelp.autoDiscard")}
                />
              </section>
              <section className="optionGroup">
                <AiPacingSettings
                  mode={aiPacingMode}
                  simulation={simulationPacing}
                  onMode={onAiPacingMode}
                />
              </section>
              <section className="optionGroup">
                <ChronicleDetailSettings
                  mode={chronicleDetailMode}
                  onChange={onChronicleDetailMode}
                />
              </section>
            </div>
            <section className="optionGroup">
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
            </section>
          </>
        )}
        {activeTab === "display" && (
          <>
            <div className="optionStack">
              <section className="optionGroup">
                <ColorSchemeSettings
                  scheme={colorScheme}
                  onChange={onColorScheme}
                />
                <Switch
                  label={g("cyberspaceBackground")}
                  data-testid="cyberspace-background-toggle"
                  checked={cyberspaceBackgroundEnabled}
                  onChange={onCyberspaceBackgroundEnabled}
                />
              </section>
              <section className="optionGroup">
                <h3>{g("highlights")}</h3>
                <Switch
                  label={g("followActionCard")}
                  data-testid="follow-action-card-toggle"
                  checked={followActionCard}
                  onChange={onFollowActionCard}
                  help={g("optionHelp.followActionCard")}
                />
                <Switch
                  label={g("highlightPlayableHandCards")}
                  data-testid="playable-hand-highlight-toggle"
                  checked={playableHandHighlightEnabled}
                  onChange={onPlayableHandHighlightEnabled}
                  help={g("optionHelp.highlightPlayableHandCards")}
                />
                <Switch
                  label={g("highlightExposed")}
                  data-testid="exposed-card-highlight-toggle"
                  checked={exposedCardHighlightEnabled}
                  onChange={onExposedCardHighlightEnabled}
                  help={g("optionHelp.highlightExposed")}
                />
              </section>
            </div>
            <div className="optionStack">
              <section className="optionGroup">
                <BoardLayoutSettings />
                <div className="handPlacementSettings">
                  <span className="settingsTitle">
                    {g("handPlacement.title")}
                  </span>
                  <div
                    className="segmented"
                    role="group"
                    aria-label={g("handPlacement.title")}
                    aria-describedby="hand-placement-help"
                  >
                    {(["board", "desktop"] as const).map((placement) => (
                      <button
                        type="button"
                        className={handPlacement === placement ? "active" : ""}
                        aria-pressed={handPlacement === placement}
                        key={placement}
                        onClick={() => onHandPlacement(placement)}
                      >
                        {g(`handPlacement.${placement}`)}
                      </button>
                    ))}
                  </div>
                  <p className="settingsHelp" id="hand-placement-help">
                    {g("handPlacement.help")}
                  </p>
                </div>
              </section>
              <section className="optionGroup">
                <h3>{g("controls")}</h3>
                <Switch
                  label={g("stickyTopbar")}
                  data-testid="sticky-topbar-toggle"
                  checked={topbarStickyEnabled}
                  onChange={onTopbarStickyEnabled}
                />
                <div className="resourceStripSettings">
                  <span className="settingsTitle">{g("resourceStrip")}</span>
                  <div
                    className="segmented resourceStripModeSelector"
                    role="group"
                    aria-label={g("resourceStrip")}
                    aria-describedby="strip-help"
                  >
                    {(["auto", "on", "off"] as const).map((mode) => (
                      <button
                        type="button"
                        key={mode}
                        className={resourceStripMode === mode ? "active" : ""}
                        aria-pressed={resourceStripMode === mode}
                        onClick={() => onResourceStripMode(mode)}
                      >
                        {g(mode)}
                      </button>
                    ))}
                  </div>
                  <p className="settingsHelp" id="strip-help">
                    {g("stripHelp")}
                  </p>
                </div>
                <Switch
                  label={g("floatingActions")}
                  data-testid="floating-action-panel-toggle"
                  checked={actionPanelMode === "floating"}
                  onChange={(on) => onActionPanelMode(on ? "floating" : "docked")}
                />
              </section>
            </div>
          </>
        )}
        {activeTab === "cards" && (
          <>
            <div className="optionStack">
              <section className="optionGroup">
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
              </section>
              <section className="optionGroup">
                <CardTooltipSettings
                  mode={cardTooltipMode}
                  hoverOpenDelayMs={cardTooltipHoverDelayMs}
                  language={cardTooltipLanguage}
                  onMode={onCardTooltipMode}
                  onHoverOpenDelayMs={onCardTooltipHoverDelayMs}
                  onLanguage={onCardTooltipLanguage}
                />
              </section>
            </div>
            <section className="optionGroup">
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
            </section>
          </>
        )}
        {activeTab === "audio" && (
          <AudioSettings
            enabled={audioEnabled}
            muteInBackground={muteInBackground}
            onMuteInBackground={onMuteInBackground}
            volume={audioVolume}
            mix={audioMix}
            onMix={onAudioMix}
            onEnabled={onAudioEnabled}
            onVolume={onAudioVolume}
          />
        )}
        {activeTab === "system" && (
          <>
            {matchView && (
              <section className="optionGroup matchRulesGroup">
                <MatchRulesSettings view={matchView} />
              </section>
            )}
            {canViewAiDiagnostics && (
              <section className="optionGroup">
                <h3>{g("diagnostics")}</h3>
                <PreferenceStorageNotice issues={detailIssues} />
                <Switch
                  data-testid="ai-decision-debug-overlay-toggle"
                  checked={aiDecisionDebugOverlayEnabled}
                  onChange={onAiDecisionDebugOverlayEnabled}
                  label={g("aiDebug")}
                  help={g("optionHelp.aiDebug")}
                />
                <Switch
                  data-testid="ai-detail-information-toggle"
                  checked={details}
                  onChange={setDetails}
                  label={g("aiDetails")}
                  help={g("optionHelp.aiDetails")}
                />
              </section>
            )}
            <section className="optionGroup">
              <BuildInfoSettings />
            </section>
          </>
        )}
      </div>
      <AboutLinks legalPages={legalPages} />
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
    <div className="matchRulesSettings">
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
      <h3>{t("title")}</h3>
      <dl className="buildInfoDetails">
        <div>
          <dt>{t("productVersion")}</dt>
          <dd>V{NETGRID_BUILD_INFO.productVersion}</dd>
        </div>
        <div>
          <dt>{t("build")}</dt>
          <dd>{NETGRID_BUILD_INFO.buildNumber}</dd>
        </div>
      </dl>
      <details className="optionDetails">
        <summary>{t("details")}</summary>
        <p className="meta">
          {t(NETGRID_BUILD_INFO.dirty ? "sourceDirty" : "sourceClean")}
        </p>
        <dl className="buildInfoDetails">
          <div>
            <dt>{t("commit")}</dt>
            <dd>{NETGRID_BUILD_INFO.commit}</dd>
          </div>
          <div>
            <dt>{t("sourceDate")}</dt>
            <dd>{sourceDate}</dd>
          </div>
        </dl>
      </details>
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
      <h3>{t("title")}</h3>
      <div
        className="segmented themeToggle"
        role="group"
        aria-label={t("title")}
      >
        <button
          className={scheme === "black" ? "active" : ""}
          aria-pressed={scheme === "black"}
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
          aria-pressed={scheme === "white"}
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
      <h3>{t("title")}</h3>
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
        aria-pressed={mode === "placeholder"}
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
        aria-pressed={mode === "text-card"}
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
        aria-pressed={mode === "compact"}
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
  const catalogT = useTranslations("Catalog");
  const locale = normalizeAppLocale(useLocale());
  const rarities = ["common", "uncommon", "rare", "vital"] as const;
  return (
    <div className="cardImageSkinSettings">
      <div className="cardImageSkinControls">
        <CardLanguageSelect
          label={t("language")}
          value={cardLanguage}
          onChange={onCardLanguage}
        />
        <Switch
          label={t("showSetBadges")}
          help={t("badgeModeHelp")}
          checked={showSetBadges}
          onChange={onShowSetBadges}
        />
        {showSetBadges && (
          <div className="cardSetLegend">
            <table aria-label={t("badgeModeHelp")}>
              <thead>
                <tr>
                  <th scope="col">{t("legendSet")}</th>
                  {rarities.map((rarity) => (
                    <th scope="col" key={rarity}>
                      {catalogT(`rarityFilter.${rarity}`)}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {SELECTABLE_CARD_SETS.map((set) => (
                  <tr key={set.setId}>
                    <th scope="row">{set.displayNames[locale]}</th>
                    {rarities.map((rarity) => (
                      <td key={rarity}>
                        <CardSetSymbol setId={set.setId} rarity={rarity} />
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
            <div className="meta">
              <CardSetSymbol setId="originalset-v1" />
              {t("badgeRarityUnknown")}
            </div>
          </div>
        )}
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
          <span className="meta">
            {cardImageSourcePreference === "personal"
              ? t("sourceHelp")
              : t("netgridHelp")}
          </span>
        </label>
        <div className="cardImageImportHelp">
          <span className="meta">{t("packLanguageHint")}</span>
          <a
            className="optionsWikiLink"
            href="https://github.com/LevelX2/NETGRID/wiki/Personal-card-images"
            target="_blank"
            rel="noopener noreferrer"
          >
            <span>{t("packGuide")}</span>
            <ExternalLink size={14} aria-hidden="true" />
            <span className="srOnly">{t("packGuideNewTab")}</span>
          </a>
        </div>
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
      <h3>{t("title")}</h3>
      <div
        className="segmented chronicleDetailSelector"
        role="group"
        aria-label={t("ariaLabel")}
      >
        <button
          className={mode === "simple" ? "active" : ""}
          aria-pressed={mode === "simple"}
          onClick={() => onChange("simple")}
          type="button"
          title={t("simpleTitle")}
        >
          {t("simple")}
        </button>
        <button
          className={mode === "medium" ? "active" : ""}
          aria-pressed={mode === "medium"}
          onClick={() => onChange("medium")}
          type="button"
          title={t("mediumTitle")}
        >
          {t("medium")}
        </button>
        <button
          className={mode === "full" ? "active" : ""}
          aria-pressed={mode === "full"}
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
      <h3>{t("title")}</h3>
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
              {CARD_TOOLTIP_HOVER_DELAY_OPTIONS.map((ms) => (
                <option key={ms} value={ms}>
                  {t("seconds", { seconds: ms / 1000 })}
                </option>
              ))}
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
        aria-pressed={mode === "image"}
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
        aria-pressed={mode === "enhanced"}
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
        aria-pressed={mode === "simple"}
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
      <h3>{t("title")}</h3>
      <CardSizeSliderRow
        label={t("tooltip")}
        value={tooltipPercent}
        min={TOOLTIP_SCALE_PERCENT_MIN}
        max={CARD_SCALE_PERCENT_MAX}
        onChange={onTooltipPercent}
      />
      <p className="meta">{t("rangeHelp")}</p>
      <CardSizeSliderRow
        zone="handPercent"
        label={t("hand")}
        value={handPercent}
        min={HAND_SCALE_PERCENT_MIN}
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
        aria-label={label}
        aria-valuetext={value + "%"}
        onChange={(event) =>
          onChange(normalizeCardScalePercent(event.target.value, min, max))
        }
      />
      <strong>{value}%</strong>
    </label>
  );
}

function AiPacingSettings({
  mode,
  simulation,
  onMode,
}: {
  mode: AiPacingMode;
  simulation: boolean;
  onMode(value: AiPacingMode): void;
}) {
  const t = useTranslations("Settings.aiPacing");
  const modes: AiPacingMode[] = simulation
    ? ["manual", "paced", "fast"]
    : ["paced", "fast"];
  return (
    <div className="aiPacingSettings">
      <h3>{t("title")}</h3>
      <div
        className="segmented aiPacingSelector"
        role="group"
        aria-label={t("title")}
      >
        {modes.map((value) => (
          <button
            className={mode === value ? "active" : ""}
            aria-pressed={mode === value}
            key={value}
            onClick={() => onMode(value)}
            type="button"
            title={t(`help.${value}`)}
            aria-describedby={`ai-pacing-help-${value}`}
          >
            {t(value)}
          </button>
        ))}
      </div>
      {modes.map((value) => (
        <span
          className="srOnly"
          id={`ai-pacing-help-${value}`}
          key={`help-${value}`}
        >
          {t(`help.${value}`)}
        </span>
      ))}
      <p className="settingsHelp">
        {t(`help.${mode}`)}
        {!simulation && ` ${t("windowHold")}`}
      </p>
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
  const presetLabels = {
    "top-right": "topRight",
    "top-left": "topLeft",
    "bottom-right": "bottomRight",
    "bottom-left": "bottomLeft",
    center: "center",
  } as const;
  const previewRef = useRef<HTMLDivElement | null>(null);
  const grab = useRef({ x: 0, y: 0 });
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
      ((clientX - grab.current.x - rect.left) / Math.max(1, rect.width)) * 100,
      ((clientY - grab.current.y - rect.top) / Math.max(1, rect.height)) * 100,
    );
  };
  return (
    <div className="actionCueSettings">
      <div className="settingsHeaderLine">
        <div>
          <h3>{t("title")}</h3>
        </div>
        <Switch label={t("show")} checked={enabled} onChange={onEnabled} />
        <Switch
          label={t("showAutomaticEffects")}
          checked={automaticEffectsEnabled}
          onChange={onAutomaticEffectsEnabled}
          disabled={!enabled}
        />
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
              aria-pressed={displayMode === value}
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
          aria-valuetext={t("durationValue", { seconds: autoDismissMs / 1000 })}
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
      <details className="optionDetails">
        <summary>
          {t("placement")}
          <span>
            {t(position.kind === "custom" ? "custom" : presetLabels[position.preset])}
          </span>
        </summary>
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
              {Object.entries(presetLabels).map(([value, key]) => (
                <option key={value} value={value}>
                  {t(key)}
                </option>
              ))}
              {position.kind === "custom" ? (
                <option value="custom">{t("custom")}</option>
              ) : null}
            </select>
          </label>
          <button
            className="button"
            onClick={() => onPosition(DEFAULT_CUE_POSITION)}
            type="button"
            disabled={!enabled}
          >
            {t("reset")}
          </button>
        </div>
        <div className="cuePositionPreviewSetting">
          <div>
            <span className="settingsTitle">{t("placementPreview")}</span>
            <span className="meta">{t("placementHelp")}</span>
          </div>
          <div className="cuePositionPreview" aria-label={t("placementPreview")}>
            <div className="cuePositionPreviewBoard" ref={previewRef}>
              <button
                className="cuePositionMarker"
                style={{
                  left: `${anchor.xPercent}%`,
                  top: `${anchor.yPercent}%`,
                }}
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
                  const box = event.currentTarget.getBoundingClientRect();
                  grab.current = {
                    x: event.clientX - box.left,
                    y: event.clientY - box.top,
                  };
                  event.currentTarget.setPointerCapture(event.pointerId);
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
      </details>
    </div>
  );
}

function cuePositionPreviewAnchor(position: CuePositionPreference): {
  xPercent: number;
  yPercent: number;
} {
  if (position.kind === "custom") return position;
  if (position.preset === "top-left") return { xPercent: 0, yPercent: 0 };
  if (position.preset === "top-right") return { xPercent: 100, yPercent: 0 };
  if (position.preset === "bottom-left") return { xPercent: 0, yPercent: 100 };
  if (position.preset === "bottom-right")
    return { xPercent: 100, yPercent: 100 };
  return { xPercent: 50, yPercent: 50 };
}
