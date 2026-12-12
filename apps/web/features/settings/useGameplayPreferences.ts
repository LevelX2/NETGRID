"use client";
import { useEffect, useState } from "react";
import {
  ACTION_PANEL_OVERLAY_POSITION_STORAGE_KEY,
  AI_DECISION_DEBUG_OVERLAY_POSITION_STORAGE_KEY,
  GAMEPLAY_SETTINGS_STORAGE_KEY,
} from "../../lib/storage-keys";
import {
  readLocalStorage,
  removeLocalStorageKey,
} from "../../lib/local-storage";
import {
  parseOverlayPositionPreference,
  serializeOverlayPositionPreference,
  type OverlayPositionPreference,
} from "../../lib/overlay-position";
import {
  normalizeActionPanelMode,
  normalizeResourceStripMode,
  normalizeHandPlacement,
  type ActionPanelMode,
  type ResourceStripMode,
  type HandPlacement,
} from "./settings-model";

export function useGameplayPreferences() {
  const [autoEndTurnEnabled, setAutoEndTurnEnabled] = useState(true);
  const [autoCorpMandatoryDrawEnabled, setAutoCorpMandatoryDrawEnabled] =
    useState(true);
  const [autoDiscardEnabled, setAutoDiscardEnabled] = useState(true);
  const [priorityWindowHoldEnabled, setPriorityWindowHoldEnabled] =
    useState(false);
  const [topbarStickyEnabled, setTopbarStickyEnabled] = useState(true);
  const [cyberspaceBackgroundEnabled, setCyberspaceBackgroundEnabled] =
    useState(true);
  const [resourceStripMode, setResourceStripMode] =
    useState<ResourceStripMode>("auto");
  const [handPlacement, setHandPlacement] = useState<HandPlacement>("board");
  const [preferColumns, setColumns] = useState(false);
  const [handInfo, setHandInfo] = useState(false);
  const [actionPanelMode, setActionPanelMode] =
    useState<ActionPanelMode>("docked");
  const [aiDecisionDebugOverlayEnabled, setAiDecisionDebugOverlayEnabled] =
    useState(false);
  const [exposedCardHighlightEnabled, setExposedCardHighlightEnabled] =
    useState(true);
  const [playableHandHighlightEnabled, setPlayableHandHighlightEnabled] =
    useState(true);
  const [actionPanelOverlayPosition, setActionPanelOverlayPosition] =
    useState<OverlayPositionPreference>(() =>
      typeof window === "undefined"
        ? { kind: "default" }
        : parseOverlayPositionPreference(
            readLocalStorage(ACTION_PANEL_OVERLAY_POSITION_STORAGE_KEY),
          ),
    );
  const [aiDecisionDebugOverlayPosition, setAiDecisionDebugOverlayPosition] =
    useState<OverlayPositionPreference>(() =>
      typeof window === "undefined"
        ? { kind: "default" }
        : parseOverlayPositionPreference(
            readLocalStorage(AI_DECISION_DEBUG_OVERLAY_POSITION_STORAGE_KEY),
          ),
    );
  const [statusPanelsVisible, setStatusPanelsVisible] = useState(true);
  const [gameplaySettingsLoaded, setGameplaySettingsLoaded] = useState(false);
  useEffect(() => {
    const stored = readLocalStorage(GAMEPLAY_SETTINGS_STORAGE_KEY);
    if (stored) {
      try {
        const parsed = JSON.parse(stored) as {
          autoCorpMandatoryDrawEnabled?: unknown;
          autoDiscardEnabled?: unknown;
          autoEndTurnEnabled?: unknown;
          priorityWindowHoldEnabled?: unknown;
          topbarStickyEnabled?: unknown;
          cyberspaceBackgroundEnabled?: unknown;
          resourceStripMode?: unknown;
          actionPanelMode?: unknown;
          handPlacement?: unknown;
          fortColumns?: unknown;
          handInfo?: unknown;
          aiDecisionDebugOverlayEnabled?: unknown;
          exposedCardHighlightEnabled?: unknown;
          playableHandHighlightEnabled?: unknown;
        };
        if (typeof parsed.autoCorpMandatoryDrawEnabled === "boolean")
          setAutoCorpMandatoryDrawEnabled(parsed.autoCorpMandatoryDrawEnabled);
        if (typeof parsed.autoEndTurnEnabled === "boolean")
          setAutoEndTurnEnabled(parsed.autoEndTurnEnabled);
        if (typeof parsed.autoDiscardEnabled === "boolean")
          setAutoDiscardEnabled(parsed.autoDiscardEnabled);
        if (typeof parsed.priorityWindowHoldEnabled === "boolean")
          setPriorityWindowHoldEnabled(parsed.priorityWindowHoldEnabled);
        if (typeof parsed.topbarStickyEnabled === "boolean")
          setTopbarStickyEnabled(parsed.topbarStickyEnabled);
        if (typeof parsed.cyberspaceBackgroundEnabled === "boolean")
          setCyberspaceBackgroundEnabled(parsed.cyberspaceBackgroundEnabled);
        if (typeof parsed.aiDecisionDebugOverlayEnabled === "boolean")
          setAiDecisionDebugOverlayEnabled(
            parsed.aiDecisionDebugOverlayEnabled,
          );
        if (typeof parsed.exposedCardHighlightEnabled === "boolean")
          setExposedCardHighlightEnabled(parsed.exposedCardHighlightEnabled);
        if (typeof parsed.playableHandHighlightEnabled === "boolean")
          setPlayableHandHighlightEnabled(parsed.playableHandHighlightEnabled);
        setResourceStripMode(
          normalizeResourceStripMode(parsed.resourceStripMode),
        );
        setActionPanelMode(normalizeActionPanelMode(parsed.actionPanelMode));
        setHandPlacement(normalizeHandPlacement(parsed.handPlacement));
        setColumns(parsed.fortColumns === true);
        setHandInfo(parsed.handInfo === true);
      } catch {
        removeLocalStorageKey(GAMEPLAY_SETTINGS_STORAGE_KEY);
      }
    }
    setGameplaySettingsLoaded(true);
  }, []);
  useEffect(() => {
    if (!gameplaySettingsLoaded) return;
    window.localStorage.setItem(
      GAMEPLAY_SETTINGS_STORAGE_KEY,
      JSON.stringify({
        autoCorpMandatoryDrawEnabled,
        autoDiscardEnabled,
        autoEndTurnEnabled,
        priorityWindowHoldEnabled,
        topbarStickyEnabled,
        cyberspaceBackgroundEnabled,
        resourceStripMode,
        actionPanelMode,
        handPlacement,
        fortColumns: preferColumns,
        handInfo,
        aiDecisionDebugOverlayEnabled,
        exposedCardHighlightEnabled,
        playableHandHighlightEnabled,
      }),
    );
  }, [
    gameplaySettingsLoaded,
    autoCorpMandatoryDrawEnabled,
    autoDiscardEnabled,
    autoEndTurnEnabled,
    priorityWindowHoldEnabled,
    topbarStickyEnabled,
    cyberspaceBackgroundEnabled,
    resourceStripMode,
    actionPanelMode,
    handPlacement,
    preferColumns,
    handInfo,
    aiDecisionDebugOverlayEnabled,
    exposedCardHighlightEnabled,
    playableHandHighlightEnabled,
  ]);
  useEffect(() => {
    window.localStorage.setItem(
      ACTION_PANEL_OVERLAY_POSITION_STORAGE_KEY,
      serializeOverlayPositionPreference(actionPanelOverlayPosition),
    );
  }, [actionPanelOverlayPosition]);
  useEffect(() => {
    window.localStorage.setItem(
      AI_DECISION_DEBUG_OVERLAY_POSITION_STORAGE_KEY,
      serializeOverlayPositionPreference(aiDecisionDebugOverlayPosition),
    );
  }, [aiDecisionDebugOverlayPosition]);
  return {
    preferColumns,
    handInfo,
    setColumns,
    setHandInfo,
    handPlacement,
    resourceStripMode,
    actionPanelMode,
    setStatusPanelsVisible,
    topbarStickyEnabled,
    aiDecisionDebugOverlayEnabled,
    statusPanelsVisible,
    cyberspaceBackgroundEnabled,
    exposedCardHighlightEnabled,
    priorityWindowHoldEnabled,
    autoCorpMandatoryDrawEnabled,
    gameplaySettingsLoaded,
    autoEndTurnEnabled,
    autoDiscardEnabled,
    playableHandHighlightEnabled,
    setAutoCorpMandatoryDrawEnabled,
    setAutoDiscardEnabled,
    setAutoEndTurnEnabled,
    setTopbarStickyEnabled,
    setCyberspaceBackgroundEnabled,
    setResourceStripMode,
    setActionPanelMode,
    setHandPlacement,
    setAiDecisionDebugOverlayEnabled,
    setExposedCardHighlightEnabled,
    setPlayableHandHighlightEnabled,
    setPriorityWindowHoldEnabled,
    actionPanelOverlayPosition,
    setActionPanelOverlayPosition,
    aiDecisionDebugOverlayPosition,
    setAiDecisionDebugOverlayPosition,
  };
}
