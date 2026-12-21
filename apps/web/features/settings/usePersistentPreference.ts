"use client";

import { useProfileStorage } from "./ProfilePreferences";
import {
  profileGroup,
  createProfilePreference,
  type ProfileStorage,
} from "./profile-storage";
import { useEffect, useMemo, useRef, useSyncExternalStore } from "react";
import {
  createPreferenceStorage,
  type PreferenceStorageFailure,
  type PreferenceStorageOptions,
  type PreferenceUpdate,
} from "./preference-storage";

export type PreferenceStorageIssue = PreferenceStorageFailure & {
  retry(): boolean;
  reset?(): boolean;
};

export function usePersistentPreference<Value>(
  options: PreferenceStorageOptions<Value>,
  area: "localStorage" | "sessionStorage" = "localStorage",
) {
  const group = area === "localStorage" ? profileGroup(options.key) : undefined;
  const scope = useProfileStorage();
  const profile = group ? scope : undefined;
  const owner = useRef<{
    area: typeof area;
    profile: ProfileStorage | null | undefined;
    key: string;
    storage: ReturnType<typeof createPreferenceStorage<Value>>;
  } | null>(null);
  if (
    !owner.current ||
    owner.current.area !== area ||
    owner.current.key !== options.key ||
    owner.current.profile !== profile
  ) {
    owner.current = {
      area,
      key: options.key,
      profile,
      storage:
        group && profile !== undefined
          ? createProfilePreference(options, profile, group)
          : createPreferenceStorage(options, () => window[area]),
    };
  }
  const storage = owner.current.storage;
  const state = useSyncExternalStore(
    storage.subscribe,
    storage.getSnapshot,
    storage.getInitialSnapshot,
  );
  useEffect(() => {
    storage.load();
  }, [storage]);
  const actions = useMemo(
    () => ({
      setValue: (next: PreferenceUpdate<Value>) =>
        owner.current?.storage === storage && storage.update(next),
      retry: () => owner.current?.storage === storage && storage.retry(),
      reset: () => owner.current?.storage === storage && storage.reset(),
    }),
    [storage],
  );
  const storageIssues = useMemo<PreferenceStorageIssue[]>(
    () =>
      state.issue
        ? [
            {
              ...state.issue,
              retry: actions.retry,
              ...(state.issue.operation === "parse"
                ? { reset: actions.reset }
                : {}),
            },
          ]
        : [],
    [actions.retry, actions.reset, state.issue],
  );
  return { ...state, setValue: actions.setValue, storageIssues };
}

/** Stable field setters preserve synchronous updates to the same record. */
export function usePreferenceFieldSetters<Value extends object>(
  value: Value,
  update: (next: PreferenceUpdate<Value>) => boolean,
) {
  const fields = useRef(Object.keys(value) as (keyof Value)[]);
  return useMemo(() => {
    type Setters = {
      [Key in keyof Value]: (next: PreferenceUpdate<Value[Key]>) => boolean;
    };
    const setters = {} as Setters;
    for (const key of fields.current) {
      setters[key] = (next) =>
        update((current) => ({
          ...current,
          [key]:
            typeof next === "function"
              ? (next as (previous: Value[typeof key]) => Value[typeof key])(
                  current[key],
                )
              : next,
        }));
    }
    return setters;
  }, [update]);
}
