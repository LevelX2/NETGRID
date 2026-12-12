"use client";
import { useEffect, useState } from "react";
import { AUDIO_STORAGE_KEY } from "../../lib/storage-keys";
import {
  readLocalStorage,
  removeLocalStorageKey,
} from "../../lib/local-storage";
import { primeAudio } from "../../lib/audio";

export function useAudioPreferences() {
  const [audioEnabled, setAudioEnabled] = useState(true);
  const [audioVolume, setAudioVolume] = useState(0.45);
  const [audioSettingsLoaded, setAudioSettingsLoaded] = useState(false);
  useEffect(() => {
    const storedAudio = readLocalStorage(AUDIO_STORAGE_KEY);
    if (storedAudio) {
      try {
        const parsed = JSON.parse(storedAudio) as {
          enabled?: boolean;
          volume?: number;
        };
        setAudioEnabled(Boolean(parsed.enabled));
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
    window.localStorage.setItem(
      AUDIO_STORAGE_KEY,
      JSON.stringify({ enabled: audioEnabled, volume: audioVolume }),
    );
  }, [audioSettingsLoaded, audioEnabled, audioVolume]);
  const updateAudioEnabled = (enabled: boolean) => {
    if (enabled) primeAudio(audioVolume);
    setAudioEnabled(enabled);
  };
  return { audioEnabled, audioVolume, updateAudioEnabled, setAudioVolume };
}
