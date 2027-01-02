"use client";

import {
  normalizeIceOverlap,
  type IceOverlap,
} from "../game-board/ice-overlap";
import { normalizeBoardView, type BoardView } from "../game-board/board-view";
import {
  INSTALL_HIGHLIGHT_MIN_SECONDS,
  INSTALL_HIGHLIGHT_MAX_SECONDS,
  isWindowHoldMode,
  type WindowHoldMode,
} from "@netgrid/shared";
import { DEFAULT_ACTION_PANEL_MODE } from "../../lib/player-defaults";
import {
  useCanViewAiDiagnostics,
  useProfileStorage,
} from "./ProfilePreferences";
import {
  ACTION_PANEL_OVERLAY_POSITION_STORAGE_KEY,
  AI_DECISION_DEBUG_OVERLAY_POSITION_STORAGE_KEY,
  GAMEPLAY_SETTINGS_STORAGE_KEY,
} from "../../lib/storage-keys";
import {
  normalizeOverlayPositionPreference,
  serializeOverlayPositionPreference,
  type OverlayPositionPreference,
} from "../../lib/overlay-position";
import {
  normalizeActionPanelMode,
  normalizeHandPlacement,
  type ActionPanelMode,
  type HandPlacement,
} from "./settings-model";
import { parsePreferenceObject } from "./preference-storage";
import {
  usePersistentPreference,
  usePreferenceFieldSetters,
} from "./usePersistentPreference";

export const DEFAULT_GAMEPLAY_PREFERENCES = {
  autoEndTurnEnabled: true,
  autoCorpMandatoryDrawEnabled: true,
  autoDiscardEnabled: true,
  windowHoldMode: "off" as WindowHoldMode,
  topbarStickyEnabled: true,
  cyberspaceBackgroundEnabled: true,
  handPlacement: "desktop" as HandPlacement,
  boardView: "tall" as BoardView,
  iceOverlap: "auto" as IceOverlap,
  actionPanelMode: DEFAULT_ACTION_PANEL_MODE as ActionPanelMode,
  exposedCardHighlightEnabled: true,
  playableHandHighlightEnabled: true,
  installHighlightEnabled: true,
  installHighlightSeconds: 10,
};

export function parseGameplayPreferences(raw: string) {
  const parsed = parsePreferenceObject(raw);
  const preferences = { ...DEFAULT_GAMEPLAY_PREFERENCES };
  for (const key of [
    "autoEndTurnEnabled",
    "autoCorpMandatoryDrawEnabled",
    "autoDiscardEnabled",
    "topbarStickyEnabled",
    "cyberspaceBackgroundEnabled",
    "exposedCardHighlightEnabled",
    "playableHandHighlightEnabled",
    "installHighlightEnabled",
  ] as const) {
    if (typeof parsed[key] === "boolean") preferences[key] = parsed[key];
  }
  const duration = parsed.installHighlightSeconds;
  if (duration !== undefined) {
    if (typeof duration !== "number" || !Number.isInteger(duration) ||
        duration < INSTALL_HIGHLIGHT_MIN_SECONDS || duration > INSTALL_HIGHLIGHT_MAX_SECONDS)
      throw new TypeError("invalid_install_highlight_seconds");
    preferences.installHighlightSeconds = duration;
  }
  if (isWindowHoldMode(parsed.windowHoldMode))
    preferences.windowHoldMode = parsed.windowHoldMode;
  else if (Object.hasOwn(parsed, "windowHoldMode"))
    throw new TypeError("invalid_window_hold_mode");
  else if (
    !Object.hasOwn(parsed, "windowHoldMode") &&
    typeof parsed.priorityWindowHoldEnabled === "boolean"
  )
    preferences.windowHoldMode = parsed.priorityWindowHoldEnabled
      ? "normal"
      : "off";
  preferences.actionPanelMode = normalizeActionPanelMode(
    parsed.actionPanelMode,
  );
  preferences.boardView = normalizeBoardView(parsed.boardView);
  preferences.iceOverlap = normalizeIceOverlap(parsed.iceOverlap);
  preferences.handPlacement = normalizeHandPlacement(parsed.handPlacement);
  return preferences;
}

function parsePosition(raw: string) {
  return normalizeOverlayPositionPreference(parsePreferenceObject(raw));
}

export function useGameplayPreferences() {
  const canViewAiDiagnostics = useCanViewAiDiagnostics();
  const profile = useProfileStorage();
  const preferences = usePersistentPreference({
    key: GAMEPLAY_SETTINGS_STORAGE_KEY,
    defaultValue: DEFAULT_GAMEPLAY_PREFERENCES,
    parse: parseGameplayPreferences,
    serialize: JSON.stringify,
  });
  const debug = usePersistentPreference({
    key: "netgrid.aiDecisionDebugOverlay.v1",
    defaultValue: false,
    parse(raw) {
      if (raw !== "true" && raw !== "false")
        throw new TypeError("invalid_debug_option");
      return raw === "true";
    },
    serialize: String,
  });
  const setters = usePreferenceFieldSetters(
    preferences.value,
    preferences.setValue,
  );
  const actionPanelPosition =
    usePersistentPreference<OverlayPositionPreference>({
      key: ACTION_PANEL_OVERLAY_POSITION_STORAGE_KEY,
      defaultValue: { kind: "default" },
      parse: parsePosition,
      serialize: serializeOverlayPositionPreference,
    });
  const debugPosition = usePersistentPreference<OverlayPositionPreference>({
    key: AI_DECISION_DEBUG_OVERLAY_POSITION_STORAGE_KEY,
    defaultValue: { kind: "default" },
    parse: parsePosition,
    serialize: serializeOverlayPositionPreference,
  });

  return {
    ...preferences.value,
    setBoardView: setters.boardView,
    setIceOverlap: setters.iceOverlap,
    // A profile write keeps the last confirmed settings available for joining.
    gameplaySettingsInitialized:
      profile === undefined ? preferences.loaded : profile !== null,
    // Unread, pending or failed changes must not trigger actions.
    gameplaySettingsLoaded: preferences.loaded && preferences.issue === null,
    setAutoCorpMandatoryDrawEnabled: setters.autoCorpMandatoryDrawEnabled,
    setAutoDiscardEnabled: setters.autoDiscardEnabled,
    setAutoEndTurnEnabled: setters.autoEndTurnEnabled,
    setTopbarStickyEnabled: setters.topbarStickyEnabled,
    setCyberspaceBackgroundEnabled: setters.cyberspaceBackgroundEnabled,
    setActionPanelMode: setters.actionPanelMode,
    setHandPlacement: setters.handPlacement,
    aiDecisionDebugOverlayEnabled: canViewAiDiagnostics && debug.value,
    setAiDecisionDebugOverlayEnabled: debug.setValue,
    setExposedCardHighlightEnabled: setters.exposedCardHighlightEnabled,
    setPlayableHandHighlightEnabled: setters.playableHandHighlightEnabled,
    setInstallHighlightEnabled: setters.installHighlightEnabled,
    setInstallHighlightSeconds: setters.installHighlightSeconds,
    priorityWindowHoldEnabled: preferences.value.windowHoldMode !== "off",
    setWindowHoldMode: setters.windowHoldMode,
    actionPanelOverlayPosition: actionPanelPosition.value,
    setActionPanelOverlayPosition: actionPanelPosition.setValue,
    aiDecisionDebugOverlayPosition: debugPosition.value,
    setAiDecisionDebugOverlayPosition: debugPosition.setValue,
    storageIssues: [
      ...preferences.storageIssues,
      ...(canViewAiDiagnostics ? debug.storageIssues : []),
      ...actionPanelPosition.storageIssues,
      ...(canViewAiDiagnostics ? debugPosition.storageIssues : []),
    ],
  };
}
