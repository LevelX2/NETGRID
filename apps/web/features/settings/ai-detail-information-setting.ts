"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { createPreferenceStorage } from "./preference-storage";
import { useCanViewAiDiagnostics } from "./ProfilePreferences";
import type { PreferenceStorageIssue } from "./usePersistentPreference";

export const AI_DETAIL_INFORMATION_STORAGE_KEY =
  "netgrid.ai-detail-information.enabled";
const changed = "netgrid:ai-detail-information-changed";

export function createAiDetailSetting(
  storage: () => Pick<Storage, "getItem" | "setItem">,
) {
  return createPreferenceStorage<boolean>(
    {
      key: AI_DETAIL_INFORMATION_STORAGE_KEY,
      defaultValue: false,
      parse(raw) {
        if (raw !== "true" && raw !== "false")
          throw new TypeError("invalid_ai_detail_setting");
        return raw === "true";
      },
      serialize: String,
    },
    storage,
  );
}
const localSetting = () => createAiDetailSetting(() => window.localStorage);

export function useAiDetailInformationSetting() {
  const canViewAiDiagnostics = useCanViewAiDiagnostics();
  const [store, setStore] = useState(localSetting);
  const { value, issue } = useSyncExternalStore(
    store.subscribe,
    store.getSnapshot,
    store.getInitialSnapshot,
  );
  useEffect(() => {
    store.load();
    const sync = (event: Event) => {
      if (
        event instanceof StorageEvent &&
        event.key !== null &&
        event.key !== AI_DETAIL_INFORMATION_STORAGE_KEY
      )
        return;
      if (event instanceof CustomEvent && event.detail === store) return;
      const next = localSetting();
      next.load();
      setStore(next);
    };
    window.addEventListener("storage", sync);
    window.addEventListener(changed, sync);
    return () => {
      window.removeEventListener("storage", sync);
      window.removeEventListener(changed, sync);
    };
  }, [store]);
  const publish = (ok: boolean) => {
    if (ok) window.dispatchEvent(new CustomEvent(changed, { detail: store }));
    return ok;
  };
  const issues: PreferenceStorageIssue[] = issue
    ? [
        {
          ...issue,
          retry: () => publish(store.retry()),
          ...(issue.operation === "parse"
            ? { reset: () => publish(store.reset()) }
            : {}),
        },
      ]
    : [];
  return [
    canViewAiDiagnostics && value,
    (enabled: boolean) => canViewAiDiagnostics && publish(store.update(enabled)),
    canViewAiDiagnostics ? issues : [],
  ] as const;
}
