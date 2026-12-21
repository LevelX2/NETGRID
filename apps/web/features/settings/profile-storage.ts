import type { ProfileOption, ProfileOptions } from "@netgrid/shared";
import type {
  PreferenceStorageOptions,
  PreferenceUpdate,
  PreferenceStorageFailure,
} from "./preference-storage";
import * as keys from "../../lib/storage-keys";

const groups: Record<string, ProfileOption> = {
  [keys.COLOR_SCHEME_STORAGE_KEY]: "theme",
  [keys.ACTION_CARD_PREVIEW_STORAGE_KEY]: "actionCardPreview",
  [keys.CARD_DISPLAY_MODE_STORAGE_KEY]: "cards",
  [keys.AI_PACING_MODE_STORAGE_KEY]: "pacing",
  [keys.CHRONICLE_DETAIL_MODE_STORAGE_KEY]: "chronicle",
  [keys.CARD_IMAGE_SKIN_SETTINGS_STORAGE_KEY]: "images",
  [keys.CARD_TOOLTIP_SETTINGS_STORAGE_KEY]: "tooltips",
  [keys.ACTION_CUE_SETTINGS_STORAGE_KEY]: "cues",
  [keys.AUDIO_STORAGE_KEY]: "audio",
  [keys.GAMEPLAY_SETTINGS_STORAGE_KEY]: "gameplay",
  [keys.CARD_SIZE_SETTINGS_STORAGE_KEY]: "sizes",
};
export function profileGroup(key: string) {
  return groups[key];
}
export type ProfileStorage = {
  values: ProfileOptions;
  save: (group: ProfileOption, raw: string) => Promise<void>;
};

// Coalesce synchronous field changes (including both ends of a range).
// Keep the confirmed snapshot effective until the server acknowledges the group.
export function createProfilePreference<Value>(
  options: PreferenceStorageOptions<Value>,
  profile: ProfileStorage | null,
  group: ProfileOption,
) {
  const raw = profile?.values[group];
  const initial = {
    value: raw === undefined ? options.defaultValue : options.parse(raw),
    loaded: !!profile,
    issue: null as PreferenceStorageFailure | null,
  };
  let state = initial;
  let draft = state.value;
  let revision = 0;
  let busy = false;
  const listeners = new Set<() => void>();
  function publish(next: typeof state) {
    state = next;
    for (const listener of listeners) listener();
  }
  async function flush() {
    if (!profile || busy) return;
    busy = true;
    await Promise.resolve();
    for (;;) {
      const sent = revision;
      const value = draft;
      try {
        await profile.save(group, options.serialize(value));
        publish({ value, loaded: sent === revision, issue: null });
      } catch (error) {
        publish({
          ...state,
          loaded: false,
          issue: {
            key: options.key,
            operation: "write",
            name: error instanceof Error ? error.name : "ProfileWriteError",
          },
        });
        break;
      }
      if (sent === revision) break;
    }
    busy = false;
  }
  return {
    subscribe(listener: () => void) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    getSnapshot: () => state,
    getInitialSnapshot: () => initial,
    load: () => !!profile,
    update(next: PreferenceUpdate<Value>) {
      if (!profile || state.issue) return false;
      draft =
        typeof next === "function"
          ? (next as (current: Value) => Value)(draft)
          : next;
      revision++;
      if (state.loaded) publish({ ...state, loaded: false });
      void flush();
      return true;
    },
    retry() {
      if (!state.issue) return false;
      void flush();
      return true;
    },
    reset: () => false,
  };
}
