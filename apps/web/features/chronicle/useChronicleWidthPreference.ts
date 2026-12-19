"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import {
  loadAccountUiPreferences,
  saveAccountUiPreferences,
} from "../account/account-ui-preferences-client";
import type { AccountSessionState } from "../account/useAccountSession";
import { CHRONICLE_WIDTH_STORAGE_KEY } from "../../lib/storage-keys";
import {
  ChronicleWidthPreference,
  chronicleWidthOwnerKey,
  type ChronicleWidthOwner,
} from "./chronicle-width-preference";

export function useChronicleWidthPreference(
  session: Pick<AccountSessionState, "status" | "account"> & {
    csrfToken: string;
  },
) {
  const [preference] = useState(
    () =>
      new ChronicleWidthPreference({
        readGuest: () =>
          window.localStorage.getItem(CHRONICLE_WIDTH_STORAGE_KEY),
        writeGuest: (width) =>
          window.localStorage.setItem(CHRONICLE_WIDTH_STORAGE_KEY, width),
        loadAccount: loadAccountUiPreferences,
        saveAccount: saveAccountUiPreferences,
      }),
  );
  const state = useSyncExternalStore(
    preference.subscribe,
    preference.getSnapshot,
    preference.getSnapshot,
  );
  const accountId = session.account?.accountId;
  const { status, csrfToken } = session;

  useEffect(() => {
    const owner: ChronicleWidthOwner =
      status === "authenticated" && accountId
        ? { kind: "account", accountId, csrfToken }
        : status === "guest"
          ? { kind: "guest" }
          : { kind: "loading" };
    void preference.open(owner);
    return () => preference.closeScope();
  }, [preference, status, accountId, csrfToken]);

  const ownerKey = chronicleWidthOwnerKey(
    status === "authenticated" && accountId
      ? { kind: "account", accountId, csrfToken }
      : status === "guest"
        ? { kind: "guest" }
        : { kind: "loading" },
  );
  const isCurrent = state.ownerKey === ownerKey && ownerKey !== null;
  return {
    width: isCurrent ? state.width : "wide",
    disabled: !isCurrent || state.phase !== "ready",
    error: isCurrent ? state.error : null,
    reset: () => {
      if (isCurrent && state.width !== "wide") void preference.cycle("wide");
    },
    cycle: () => {
      if (isCurrent) void preference.cycle();
    },
  } as const;
}
