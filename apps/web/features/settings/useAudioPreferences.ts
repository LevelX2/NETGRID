"use client";
import { useEffect, useState } from "react";
import { AUDIO_STORAGE_KEY } from "../../lib/storage-keys";
import {
  readLocalStorage,
  removeLocalStorageKey,
} from "../../lib/local-storage";
import {
  DEFAULT_AUDIO_MIX,
  readAudioMix,
  setAudioMix as applyAudioMix,
} from "../../lib/audio-mix";
import { primeAudio } from "../../lib/audio";

export function useAudioPreferences() {
  const [audioEnabled, setAudioEnabled] = useState(true);
  const [audioVolume, setAudioVolume] = useState(0.45);
  const [audioMix, setAudioMix] = useState(DEFAULT_AUDIO_MIX);
  const [audioSettingsLoaded, setAudioSettingsLoaded] = useState(false);
  useEffect(() => {
    const storedAudio = readLocalStorage(AUDIO_STORAGE_KEY);
    if (storedAudio) {
      try {
        const parsed = JSON.parse(storedAudio) as {
          enabled?: boolean;
          volume?: number;
          mix?: unknown;
        };
        setAudioEnabled(Boolean(parsed.enabled));
        setAudioMix(readAudioMix(parsed.mix));
        if (typeof parsed.volume === "number")
          setAudioVolume(Math.min(1, Math.max(0, parsed.volume)));
      } catch {
        removeLocalStorageKey(AUDIO_STORAGE_KEY);
      }
    }
    setAudioSettingsLoaded(true);
  }, []);
  useEffect(() => {
    if (!audioSettingsLoaded) return;
    applyAudioMix(audioMix, audioEnabled && audioVolume > 0);
    window.localStorage.setItem(
      AUDIO_STORAGE_KEY,
      JSON.stringify({
        enabled: audioEnabled,
        volume: audioVolume,
        mix: audioMix,
      }),
    );
  }, [audioSettingsLoaded, audioEnabled, audioVolume, audioMix]);
  const updateAudioEnabled = (enabled: boolean) => {
    applyAudioMix(audioMix, enabled && audioVolume > 0);
    if (enabled) primeAudio(audioVolume);
    setAudioEnabled(enabled);
  };
  return {
    audioEnabled,
    audioVolume,
    audioMix,
    setAudioMix,
    updateAudioEnabled,
    setAudioVolume,
  };
}
