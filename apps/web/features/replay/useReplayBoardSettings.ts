"use client";

import { useCallback, useEffect, useState } from "react";

import { readLocalStorage } from "../../lib/local-storage";
import { useProfileStorage } from "../settings/ProfilePreferences";
import type { PreferenceStorageFailure } from "../settings/preference-storage";
import { profileGroup } from "../settings/profile-storage";
import {
  DEFAULT_REPLAY_BOARD_SETTINGS,
  loadReplayBoardSettings,
} from "./replay-board-settings";

/** The viewer's own board settings for a read-only table. */
export function useReplayBoardSettings() {
  const profile = useProfileStorage();
  const [settings, setSettings] = useState(DEFAULT_REPLAY_BOARD_SETTINGS);
  const [loaded, setLoaded] = useState(false);
  const [failure, setFailure] = useState<PreferenceStorageFailure | null>(null);
  const reload = useCallback(() => {
    if (profile === null) {
      setLoaded(false);
      return false;
    }
    let failedKey = "";
    try {
      setSettings(
        loadReplayBoardSettings((key) => {
          failedKey = key;
          if (!profile) return readLocalStorage(key);
          const group = profileGroup(key);
          if (!group) throw new Error("unknown_replay_preference");
          return profile.values[group] ?? null;
        }),
      );
      setLoaded(true);
      setFailure(null);
      return true;
    } catch (error) {
      setLoaded(false);
      setFailure({
        key: failedKey,
        operation: "read",
        name: error instanceof Error ? error.name : "StorageError",
      });
      return false;
    }
  }, [profile]);

  useEffect(() => {
    reload();
  }, [reload]);

  useEffect(() => {
    document.documentElement.dataset.theme = settings.colorScheme;
  }, [settings.colorScheme]);

  return {
    settings,
    loaded,
    issue: failure ? { ...failure, retry: reload } : null,
  };
}
