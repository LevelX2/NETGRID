"use client";

import { useEffect } from "react";
import {
  AUDIO_STORAGE_KEY,
  BACKGROUND_MUTE_STORAGE_KEY,
} from "../../lib/storage-keys";
import {
  DEFAULT_AUDIO_MIX,
  readAudioMix,
  setAudioMix as applyAudioMix,
} from "../../lib/audio-mix";
import { useProfileStorage } from "./ProfilePreferences";
import { parsePreferenceObject } from "./preference-storage";
import {
  usePersistentPreference,
  usePreferenceFieldSetters,
} from "./usePersistentPreference";

export const DEFAULT_VOLUME = 0.45;

export function parseAudioPreferences(raw: string) {
  const parsed = parsePreferenceObject(raw);
  return {
    enabled: Boolean(parsed.enabled),
    volume:
      typeof parsed.volume === "number"
        ? Math.min(1, Math.max(0, parsed.volume))
        : DEFAULT_VOLUME,
    mix: readAudioMix(parsed.mix),
  };
}

export function useAudioPreferences() {
  const preferences = usePersistentPreference({
    key: AUDIO_STORAGE_KEY,
    defaultValue: {
      enabled: true,
      volume: DEFAULT_VOLUME,
      mix: DEFAULT_AUDIO_MIX,
    },
    parse: parseAudioPreferences,
    serialize: JSON.stringify,
  });
  const profile = useProfileStorage();
  const background = usePersistentPreference({
    key: BACKGROUND_MUTE_STORAGE_KEY,
    defaultValue: false,
    parse(raw) {
      if (raw !== "true" && raw !== "false")
        throw new TypeError("invalid_background_mute");
      return raw === "true";
    },
    serialize: String,
  });
  const { enabled, volume, mix } = preferences.value;
  const setters = usePreferenceFieldSetters(
    preferences.value,
    preferences.setValue,
  );
  // Pending profile writes keep the last confirmed settings in effect.
  const available =
    background.loaded &&
    (profile ? true : profile === undefined && preferences.loaded);
  useEffect(() => {
    const sync = () => {
      const inactive = document.hidden || !document.hasFocus();
      applyAudioMix(
        mix,
        enabled && available && !(background.value && inactive),
        volume,
      );
    };
    sync();
    window.addEventListener("blur", sync);
    window.addEventListener("focus", sync);
    document.addEventListener("visibilitychange", sync);
    return () => {
      window.removeEventListener("blur", sync);
      window.removeEventListener("focus", sync);
      document.removeEventListener("visibilitychange", sync);
    };
  }, [enabled, volume, mix, available, background.value]);
  return {
    audioLoaded: available,
    audioEnabled: enabled,
    audioVolume: volume,
    audioMix: mix,
    setAudioMix: setters.mix,
    muteInBackground: background.value,
    setMuteInBackground: background.setValue,
    updateAudioEnabled: setters.enabled,
    setAudioVolume: setters.volume,
    storageIssues: [...preferences.storageIssues, ...background.storageIssues],
  };
}
