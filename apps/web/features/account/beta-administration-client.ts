import type { ReleaseChannel } from "@netgrid/shared";
import {
  accountRequest,
  type AccountFetch,
  type LegalPages,
} from "./account-client";

export type BetaAnnouncement = {
  announcement: string | null;
  deadlineAt?: number | null;
  important?: boolean;
};

export type BetaCapacitySettings = {
  limit: number;
  registrationOpen: boolean;
  selfRegistrationOpen: boolean;
  registrationWithoutEmailOpen: boolean;
  admissionOpen: boolean;
  newMatchesOpen: boolean;
  aiVsAiOpen: boolean;
  /** null means unlimited. */
  aiMatchLimit: number | null;
  maintenance: "off" | "drain" | "closed";
  disconnectGraceMs: number;
  offerMs: number;
  menuWarningMs: number;
  menuIdleMs: number;
  aiWarningMs: number;
  aiIdleMs: number;
  matchInterruptVisibilityMs: number;
  humanAiPreparationTimeoutMs: number;
  humanAiRegularTimeoutMs: number;
  humanHumanAbortAfterMs: number;
  humanHumanPauseTimeoutMs: number;
  fullStorageReconnectGraceMs: number;
  matchInactivityWarningMs: number;
  matchInactivityTimeoutMs: number;
  maxActiveMatchesPerAccount: number;
  maxStoredHumanMatchesPerHost: number;
  maxStoredAiMatchesPerAccount: number;
  consciousStorageDays: number;
};

export type BetaSettings = BetaAnnouncement & BetaCapacitySettings;

export const betaTimerKeys = [
  "disconnectGraceMs",
  "offerMs",
  "menuWarningMs",
  "menuIdleMs",
  "aiWarningMs",
  "aiIdleMs",
] as const;
export const interruptionTimerKeys = [
  "matchInterruptVisibilityMs",
  "humanAiPreparationTimeoutMs",
  "humanAiRegularTimeoutMs",
  "humanHumanAbortAfterMs",
  "humanHumanPauseTimeoutMs",
  "fullStorageReconnectGraceMs",
  "matchInactivityWarningMs",
  "matchInactivityTimeoutMs",
] as const;
export const interruptionCapacityKeys = [
  "maxActiveMatchesPerAccount",
  "maxStoredHumanMatchesPerHost",
  "maxStoredAiMatchesPerAccount",
] as const;
export type BetaTimerKey = (typeof betaTimerKeys)[number];

export type BetaTimestamp = number | string | null;
export type BetaPlayerState = "outside" | "waiting" | "offered" | "seated";
export type BetaAdminRow = {
  accountId: string;
  loginName: string;
  displayName: string;
  /** Verified address; absent for accounts without one. */
  email?: string | null;
  status: "active" | "disabled" | "deleted";
  state: BetaPlayerState;
  area?: string | null;
  createdAt: BetaTimestamp;
  lastLoginAt?: BetaTimestamp;
  sessionStartedAt?: BetaTimestamp;
  seatedAt?: BetaTimestamp;
  lastActivityAt?: BetaTimestamp;
  matchId?: string | null;
  queuePosition?: number | null;
  queuedAt?: BetaTimestamp;
  note?: string | null;
  priority: boolean;
};

export type BetaAdminSnapshot = {
  now?: number;
  settings: BetaSettings;
  /** Fixed by the server configuration; only "optional" leaves a choice. */
  accountEmailMode: "off" | "optional" | "required";
  releaseChannel?: {
    build: string | null;
    detected: ReleaseChannel | null;
    override: ReleaseChannel | null;
  };
  legalPages: LegalPages;
  accounts: BetaAdminRow[];
  totals: {
    registered: number;
    active: number;
    occupiedSeats?: number;
    connectedSeats?: number;
    reservedSeats: number;
    offeredSeats: number;
    playing: number;
    waiting: number;
    aiMatches: number;
    aiMatchesInUse: number;
    humanMatches: number;
  };
  metrics: null | {
    measuredAt: BetaTimestamp;
    cpuPercent?: number | null;
    ramUsedMiB?: number | null;
    ramTotalMiB?: number | null;
    stale?: boolean;
  };
};

export type BetaAnnouncementChange = {
  action: "setAnnouncement";
  announcement: string | null;
  deadlineAt: number | null;
  important: boolean;
};

export type BetaAdminAction =
  | BetaAnnouncementChange
  | { action: "setReleaseChannel"; channel: ReleaseChannel | null }
  | ({ action: "setLegalPages" } & LegalPages)
  | { action: "configure"; settings: Partial<BetaCapacitySettings> }
  | {
      action: "updateAccount";
      accountId: string;
      note: string;
      priority: boolean;
    }
  | {
      action: "release" | "endSessions" | "block" | "unblock";
      accountId: string;
    };

export const betaPlayerStates = [
  "outside",
  "waiting",
  "offered",
  "seated",
] as const;
export type BetaRowFilter = "all" | "blocked" | BetaPlayerState;
export type BetaRowSort = "name" | "registered" | "queue" | "activity";

export function timestampMs(
  value: BetaTimestamp | undefined,
): number | undefined {
  if (value === undefined || value === null || value === "") return undefined;
  const number = typeof value === "number" ? value : Date.parse(value);
  return Number.isFinite(number) ? number : undefined;
}

export function visibleBetaAccounts(
  accounts: readonly BetaAdminRow[],
  criteria: {
    query: string;
    filter: BetaRowFilter;
    sort: BetaRowSort;
    locale: string;
  },
) {
  const { query, filter, sort, locale } = criteria;
  const needle = query.trim().toLocaleLowerCase(locale);
  const collator = new Intl.Collator(locale, { sensitivity: "base" });
  return accounts
    .filter(
      (row) =>
        (filter === "all" ||
          (filter === "blocked"
            ? row.status === "disabled"
            : row.state === filter)) &&
        (!needle ||
          [
            row.loginName,
            row.displayName,
            row.email ?? "",
            row.accountId,
            row.note ?? "",
          ].some((value) => value.toLocaleLowerCase(locale).includes(needle))),
    )
    .sort((a, b) => {
      const newest = (
        x: BetaTimestamp | undefined,
        y: BetaTimestamp | undefined,
      ) => (timestampMs(y) ?? -1) - (timestampMs(x) ?? -1);
      const order =
        sort === "registered"
          ? newest(a.createdAt, b.createdAt)
          : sort === "activity"
            ? newest(a.lastActivityAt, b.lastActivityAt)
            : sort === "queue"
              ? (a.queuePosition ?? Number.MAX_SAFE_INTEGER) -
                (b.queuePosition ?? Number.MAX_SAFE_INTEGER)
              : 0;
      return (
        order ||
        collator.compare(a.displayName, b.displayName) ||
        a.accountId.localeCompare(b.accountId)
      );
    });
}

export function validAiMatchLimit(limit: number | null): boolean {
  return limit === null || (Number.isSafeInteger(limit) && limit >= 0);
}

export function validateBetaSettings(settings: BetaCapacitySettings): boolean {
  return (
    Number.isSafeInteger(settings.limit) &&
    settings.limit >= 0 &&
    validAiMatchLimit(settings.aiMatchLimit) &&
    betaTimerKeys.every(
      (key) => Number.isSafeInteger(settings[key]) && settings[key] > 0,
    ) &&
    settings.menuWarningMs < settings.menuIdleMs &&
    settings.aiWarningMs < settings.aiIdleMs &&
    interruptionTimerKeys.every(
      (key) =>
        Number.isSafeInteger(settings[key]) &&
        settings[key] > 0 &&
        settings[key] <= 7 * 24 * 60 * 60 * 1000,
    ) &&
    interruptionCapacityKeys.every(
      (key) =>
        Number.isSafeInteger(settings[key]) &&
        settings[key] > 0 &&
        settings[key] <= 100,
    ) &&
    Number.isSafeInteger(settings.consciousStorageDays) &&
    settings.consciousStorageDays >= 1 &&
    settings.consciousStorageDays <= 3650 &&
    settings.matchInterruptVisibilityMs <
      settings.humanAiPreparationTimeoutMs &&
    settings.humanAiPreparationTimeoutMs <= settings.humanAiRegularTimeoutMs &&
    settings.matchInterruptVisibilityMs < settings.humanHumanAbortAfterMs &&
    settings.humanHumanAbortAfterMs < settings.humanHumanPauseTimeoutMs &&
    settings.matchInterruptVisibilityMs <
      settings.fullStorageReconnectGraceMs &&
    settings.fullStorageReconnectGraceMs < settings.humanHumanPauseTimeoutMs &&
    settings.matchInactivityWarningMs < settings.matchInactivityTimeoutMs
  );
}

const adminPath = "/api/account/beta/admin";

export function loadBetaAdmin(
  signal: AbortSignal,
  fetcher: AccountFetch = fetch,
) {
  return accountRequest<BetaAdminSnapshot>(fetcher, adminPath, {
    method: "GET",
    cache: "no-store",
    signal,
  });
}

export function changeBetaAdmin(
  change: BetaAdminAction,
  csrfToken: string,
  fetcher: AccountFetch = fetch,
) {
  return accountRequest<{ ok: boolean; affectedSessions?: number }>(
    fetcher,
    adminPath,
    {
      method: "POST",
      signal: AbortSignal.timeout(6000),
      headers: { "x-netgrid-csrf": csrfToken },
      body: JSON.stringify(change),
    },
  );
}
