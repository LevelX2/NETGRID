"use client";
import { useEffect, useState } from "react";
import {
  ACTION_CUE_POSITION_STORAGE_KEY,
  DEFAULT_CUE_POSITION,
  parseCuePositionPreference,
  serializeCuePositionPreference,
  type CuePositionPreference,
} from "../../app/action-board-ui";
import { ACTION_CUE_SETTINGS_STORAGE_KEY } from "../../lib/storage-keys";
import {
  readLocalStorage,
  removeLocalStorageKey,
} from "../../lib/local-storage";
import {
  parseActionCueSettings,
  serializeActionCueSettings,
  normalizeCueDisplayMode,
  type CueAutoDismissMs,
  type CueDisplayMode,
} from "./settings-model";

export function useActionCuePreferences() {
  const [actionCuesEnabled, setActionCuesEnabled] = useState(true);
  const [actionCueAutoDismissMs, setActionCueAutoDismissMs] =
    useState<CueAutoDismissMs>(2500);
  const [actionCueDisplayMode, setActionCueDisplayMode] =
    useState<CueDisplayMode>(() => normalizeCueDisplayMode(undefined));
  const [automaticEffectCuesEnabled, setAutomaticEffectCuesEnabled] =
    useState(true);
  const [actionCueSettingsLoaded, setActionCueSettingsLoaded] = useState(false);
  const [cuePosition, setCuePosition] =
    useState<CuePositionPreference>(DEFAULT_CUE_POSITION);
  const [cuePositionLoaded, setCuePositionLoaded] = useState(false);
  useEffect(() => {
    const stored = readLocalStorage(ACTION_CUE_SETTINGS_STORAGE_KEY);
    if (stored) {
      try {
        const settings = parseActionCueSettings(stored);
        setActionCuesEnabled(settings.enabled);
        setAutomaticEffectCuesEnabled(settings.automaticEffectsEnabled);
        setActionCueAutoDismissMs(settings.autoDismissMs);
        setActionCueDisplayMode(settings.displayMode);
      } catch {
        removeLocalStorageKey(ACTION_CUE_SETTINGS_STORAGE_KEY);
      }
    }
    setActionCueSettingsLoaded(true);
  }, []);
  useEffect(() => {
    if (!actionCueSettingsLoaded) return;
    window.localStorage.setItem(
      ACTION_CUE_SETTINGS_STORAGE_KEY,
      serializeActionCueSettings({
        enabled: actionCuesEnabled,
        autoDismissMs: actionCueAutoDismissMs,
        displayMode: actionCueDisplayMode,
        automaticEffectsEnabled: automaticEffectCuesEnabled,
      }),
    );
  }, [
    actionCueSettingsLoaded,
    actionCuesEnabled,
    actionCueAutoDismissMs,
    actionCueDisplayMode,
    automaticEffectCuesEnabled,
  ]);
  useEffect(() => {
    setCuePosition(
      parseCuePositionPreference(
        readLocalStorage(ACTION_CUE_POSITION_STORAGE_KEY),
      ),
    );
    setCuePositionLoaded(true);
  }, []);
  useEffect(() => {
    if (!cuePositionLoaded) return;
    window.localStorage.setItem(
      ACTION_CUE_POSITION_STORAGE_KEY,
      serializeCuePositionPreference(cuePosition),
    );
  }, [cuePositionLoaded, cuePosition]);
  return {
    actionCueAutoDismissMs,
    actionCueDisplayMode,
    actionCuesEnabled,
    automaticEffectCuesEnabled,
    cuePosition,
    setActionCueAutoDismissMs,
    setActionCueDisplayMode,
    setActionCuesEnabled,
    setAutomaticEffectCuesEnabled,
    setCuePosition,
  };
}
