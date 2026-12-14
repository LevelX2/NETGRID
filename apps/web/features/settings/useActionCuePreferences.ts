"use client";

import {
  DEFAULT_CUE_POSITION,
  normalizeCuePositionPreference,
  serializeCuePositionPreference,
  type CuePositionPreference,
} from "../actions/cue-position";
import {
  ACTION_CUE_POSITION_STORAGE_KEY,
  ACTION_CUE_SETTINGS_STORAGE_KEY,
} from "../../lib/storage-keys";
import {
  parseActionCueSettings,
  serializeActionCueSettings,
  normalizeCueDisplayMode,
} from "./settings-model";
import { parsePreferenceObject } from "./preference-storage";
import {
  usePersistentPreference,
  usePreferenceFieldSetters,
} from "./usePersistentPreference";

function parseCues(raw: string) {
  parsePreferenceObject(raw);
  return parseActionCueSettings(raw);
}

function parsePosition(raw: string) {
  return normalizeCuePositionPreference(parsePreferenceObject(raw));
}

export function useActionCuePreferences() {
  const preferences = usePersistentPreference({
    key: ACTION_CUE_SETTINGS_STORAGE_KEY,
    defaultValue: {
      enabled: true,
      automaticEffectsEnabled: true,
      autoDismissMs: 2500,
      displayMode: normalizeCueDisplayMode(undefined),
    },
    parse: parseCues,
    serialize: serializeActionCueSettings,
  });
  const setters = usePreferenceFieldSetters(
    preferences.value,
    preferences.setValue,
  );
  const position = usePersistentPreference<CuePositionPreference>({
    key: ACTION_CUE_POSITION_STORAGE_KEY,
    defaultValue: DEFAULT_CUE_POSITION,
    parse: parsePosition,
    serialize: serializeCuePositionPreference,
  });
  return {
    actionCueAutoDismissMs: preferences.value.autoDismissMs,
    actionCueDisplayMode: preferences.value.displayMode,
    actionCuesEnabled: preferences.value.enabled,
    automaticEffectCuesEnabled: preferences.value.automaticEffectsEnabled,
    cuePosition: position.value,
    setActionCueAutoDismissMs: setters.autoDismissMs,
    setActionCueDisplayMode: setters.displayMode,
    setActionCuesEnabled: setters.enabled,
    setAutomaticEffectCuesEnabled: setters.automaticEffectsEnabled,
    setCuePosition: position.setValue,
    storageIssues: [...preferences.storageIssues, ...position.storageIssues],
  };
}
