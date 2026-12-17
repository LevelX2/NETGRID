"use client";

import { useEffect } from "react";
import { AUDIO_STORAGE_KEY } from "../../lib/storage-keys";
import {
  DEFAULT_AUDIO_MIX,
  readAudioMix,
  setAudioMix as applyAudioMix,
} from "../../lib/audio-mix";
import { primeAudio } from "../../lib/audio";
import { parsePreferenceObject } from "./preference-storage";
import {
  usePersistentPreference,
  usePreferenceFieldSetters,
} from "./usePersistentPreference";

function parseAudioPreferences(raw: string) {
  const parsed = parsePreferenceObject(raw);
  return {
    enabled: Boolean(parsed.enabled),
    volume:
      typeof parsed.volume === "number"
        ? Math.min(1, Math.max(0, parsed.volume))
        : 0.45,
    mix: readAudioMix(parsed.mix),
  };
}

export function useAudioPreferences() {
  const preferences = usePersistentPreference({
    key: AUDIO_STORAGE_KEY,
    defaultValue: { enabled: true, volume: 0.45, mix: DEFAULT_AUDIO_MIX },
    parse: parseAudioPreferences,
    serialize: JSON.stringify,
  });
  const { enabled, volume, mix } = preferences.value;
  const setters = usePreferenceFieldSetters(
    preferences.value,
    preferences.setValue,
  );
  useEffect(() => {
    if (!preferences.loaded) return;
    applyAudioMix(mix, enabled && volume > 0);
  }, [preferences.loaded, enabled, volume, mix]);
  const updateAudioEnabled = (next: boolean) => {
    if (!setters.enabled(next)) return;
    applyAudioMix(mix, next && volume > 0);
    if (next) primeAudio(volume);
  };
  return {
    audioLoaded: preferences.loaded,
    audioEnabled: enabled,
    audioVolume: volume,
    audioMix: mix,
    setAudioMix: setters.mix,
    updateAudioEnabled,
    setAudioVolume: setters.volume,
    storageIssues: preferences.storageIssues,
  };
}
