import type {
  ApiAccountActiveMatches,
  ApiAdminInvitation,
  ApiInvitationAction,
  ApiJoinMatchResponse,
  InvitationEmail,
  ReleaseChannel,
} from "@netgrid/shared";

import { configuredServerHttp } from "../../lib/server-endpoint";

export type AccountSelf = {
  accountId: string;
  loginName: string;
  displayName: string;
  status: "active" | "disabled" | "deleted";
  role: "user" | "admin";
  createdAt: string;
  updatedAt: string;
};

export type AccountSessionSelf = {
  sessionId: string;
  accountId: string;
  authStrength: "password" | "passkey" | "mfa" | "local_profile";
  createdAt: string;
  lastSeenAt: string;
  expiresAt: string;
  deviceLabel?: string;
};

export type AccountAccessMode = "invite_only" | "simple" | "protected";

export type LegalPages = Record<
  | "imprint"
  | "privacyDe"
  | "privacyEn"
  | "privacyFr"
  | "termsDe"
  | "termsEn"
  | "termsFr",
  string
>;

export type AccountAccessPolicy = {
  serverVersion?: { productVersion: string; buildNumber: string | null };
  betaAdmissionEnabled?: boolean;
  /** null until GitHub or an administrator has confirmed the channel. */
  releaseChannel?: ReleaseChannel | null;
  selfRegistrationOpen?: boolean;
  publicOverviewEnabled?: boolean;
  webUpdatesEnabled?: boolean;
  issueReportingEnabled?: boolean;
  privateDiagnosticReportingEnabled?: boolean;
  invitationMailEnabled?: boolean;
  accountEmailMode?: "off" | "optional" | "required";
  /** Texts of the server operator. Empty means not provided. */
  legalPages?: LegalPages;
  mode: AccountAccessMode;
  source: "configured_default" | "persisted";
  selfServiceEnabled: boolean;
};

export type LocalAccountProfile = {
  accountId: string;
  displayName: string;
};

export type AccountSessionPayload = {
  account: AccountSelf;
  session: AccountSessionSelf;
  csrfToken: string;
};

export class AccountClientError extends Error {
  constructor(
    readonly code: string,
    message: string,
    readonly status: number,
  ) {
    super(message);
    this.name = "AccountClientError";
  }
}

export type AccountFetch = typeof fetch;

export function restoreAccountSession(
  fetcher: AccountFetch = fetch,
): Promise<AccountSessionPayload> {
  return accountRequest(fetcher, "/api/account/session", { method: "GET" });
}

export function loadAccountAccessPolicy(
  fetcher: AccountFetch = fetch,
): Promise<AccountAccessPolicy> {
  return accountRequest(fetcher, "/api/account/access-policy", {
    method: "GET",
  });
}

export function loadLocalAccountProfiles(
  fetcher: AccountFetch = fetch,
): Promise<{ profiles: LocalAccountProfile[] }> {
  return accountRequest(fetcher, "/api/account/profiles", { method: "GET" });
}

export function registerLocalProfile(
  input: { displayName: string; deviceLabel?: string },
  fetcher: AccountFetch = fetch,
): Promise<AccountSessionPayload> {
  return accountRequest(fetcher, "/api/account/profiles", {
    method: "POST",
    body: JSON.stringify(input),
  });
}

export function selectLocalProfile(
  input: { accountId: string; deviceLabel?: string },
  fetcher: AccountFetch = fetch,
): Promise<AccountSessionPayload> {
  return accountRequest(fetcher, "/api/account/profiles/select", {
    method: "POST",
    body: JSON.stringify(input),
  });
}

export function registerProtectedAccount(
  input: {
    loginName: string;
    displayName: string;
    password: string;
    deviceLabel?: string;
  },
  fetcher: AccountFetch = fetch,
): Promise<AccountSessionPayload> {
  return accountRequest(fetcher, "/api/account/register", {
    method: "POST",
    body: JSON.stringify(input),
  });
}

export function loginAccount(
  input: { loginName: string; password: string; deviceLabel?: string },
  fetcher: AccountFetch = fetch,
): Promise<AccountSessionPayload> {
  return accountRequest(fetcher, "/api/account/login", {
    method: "POST",
    body: JSON.stringify(input),
  });
}

export function acceptAccountInvite(
  input: {
    inviteToken: string;
    loginName: string;
    displayName: string;
    password: string;
    deviceLabel?: string;
  },
  fetcher: AccountFetch = fetch,
): Promise<AccountSessionPayload> {
  return accountRequest(
    fetcher,
    `/api/account/invites/${encodeURIComponent(input.inviteToken)}/accept`,
    {
      method: "POST",
      body: JSON.stringify({
        loginName: input.loginName,
        displayName: input.displayName,
        password: input.password,
        ...(input.deviceLabel ? { deviceLabel: input.deviceLabel } : {}),
      }),
    },
  );
}

export function acceptAccountReset(
  input: { resetToken: string; newPassword: string },
  fetcher: AccountFetch = fetch,
): Promise<{ ok: true; sessionsRevoked: true }> {
  return accountRequest(
    fetcher,
    `/api/account/resets/${encodeURIComponent(input.resetToken)}/accept`,
    {
      method: "POST",
      body: JSON.stringify({ newPassword: input.newPassword }),
    },
  );
}

export function logoutAccount(
  csrfToken: string,
  fetcher: AccountFetch = fetch,
): Promise<{ ok: true }> {
  return accountRequest(fetcher, "/api/account/logout", mutation(csrfToken));
}

export function revokeAllAccountSessions(
  csrfToken: string,
  fetcher: AccountFetch = fetch,
): Promise<{ ok: true; revoked: number }> {
  return accountRequest(
    fetcher,
    "/api/account/sessions/revoke-all",
    mutation(csrfToken),
  );
}

export function changeAccountPassword(
  input: { currentPassword: string; newPassword: string; csrfToken: string },
  fetcher: AccountFetch = fetch,
): Promise<{ ok: true; sessionsRevoked: true }> {
  return accountRequest(fetcher, "/api/account/password", {
    ...mutation(input.csrfToken),
    body: JSON.stringify({
      currentPassword: input.currentPassword,
      newPassword: input.newPassword,
    }),
  });
}

export function loadAccountActiveMatches(
  fetcher: AccountFetch = fetch,
): Promise<ApiAccountActiveMatches> {
  return accountRequest(fetcher, "/api/account/active-matches", {
    method: "GET",
  });
}

export function loadVersionedAccountActiveMatches(version?: string): Promise<{
  matches?: ApiAccountActiveMatches["matches"];
  capacity?: ApiAccountActiveMatches["capacity"];
  version?: string;
  unchanged?: boolean;
}> {
  const query = new URLSearchParams({ view: "versioned" });
  if (version) query.set("version", version);
  return accountRequest(fetch, `/api/account/active-matches?${query}`, {
    method: "GET",
  });
}

export function resumeAccountMatch(
  input: {
    matchId: string;
    csrfToken: string;
    knownMatchVersion: number;
    readyId: string;
  },
  fetcher: AccountFetch = fetch,
): Promise<ApiJoinMatchResponse | { awaitingPeer: true }> {
  return accountRequest(
    fetcher,
    `/api/account/matches/${encodeURIComponent(input.matchId)}/resume`,
    {
      ...mutation(input.csrfToken),
      body: JSON.stringify({
        knownMatchVersion: input.knownMatchVersion,
        readyId: input.readyId,
      }),
    },
  );
}

export function rejoinAccountMatch(
  input: { matchId: string; csrfToken: string },
  fetcher: AccountFetch = fetch,
): Promise<ApiJoinMatchResponse> {
  return accountRequest(
    fetcher,
    `/api/account/matches/${encodeURIComponent(input.matchId)}/rejoin`,
    mutation(input.csrfToken),
  );
}

export function createAccountInvite(
  input: { csrfToken: string; note: string },
  fetcher: AccountFetch = fetch,
): Promise<{
  inviteId: string;
  inviteToken: string;
  invite: {
    loginName?: string;
    displayName?: string;
    expiresAt: string | null;
  };
}> {
  return accountRequest(fetcher, "/api/account/admin/invites", {
    ...mutation(input.csrfToken),
    body: JSON.stringify({ note: input.note }),
  });
}

export async function emailInvitation(
  input: InvitationEmail,
  csrfToken: string,
  fetcher: AccountFetch = fetch,
): Promise<void> {
  const reply = await accountRequest<{ accepted: boolean }>(
    fetcher,
    "/api/account/admin/invites/email",
    { ...mutation(csrfToken), body: JSON.stringify(input) },
  );
  if (reply.accepted !== true) throw new Error("invitation_mail_unconfirmed");
}

export function listInvitations(
  signal?: AbortSignal,
  fetcher: AccountFetch = fetch,
): Promise<{
  invitations: ApiAdminInvitation[];
}> {
  return accountRequest(fetcher, "/api/account/admin/invites", {
    method: "GET",
    cache: "no-store",
    ...(signal ? { signal } : {}),
  });
}
export function manageInvitation(
  item: ApiAdminInvitation,
  action: ApiInvitationAction,
  csrfToken: string,
  fetcher: AccountFetch = fetch,
): Promise<{ ok: true }> {
  return accountRequest(
    fetcher,
    "/api/account/admin/invites/" +
      encodeURIComponent(item.inviteId) +
      "/" +
      action,
    {
      ...mutation(csrfToken),
      body: JSON.stringify({
        expectedStatus: item.status,
        confirmDelete: action === "delete",
      }),
    },
  );
}

export function createAccountReset(
  input: { loginName: string; csrfToken: string },
  fetcher: AccountFetch = fetch,
): Promise<{ resetToken: string; expiresAt: string }> {
  return accountRequest(fetcher, "/api/account/admin/resets", {
    ...mutation(input.csrfToken),
    body: JSON.stringify({ loginName: input.loginName }),
  });
}

/** Plain HTTP maintenance is loopback-only. HTTPS shares the game's origin. */
export function maintenanceStatusHref(): string {
  const path = "/maintenance/status";
  if (typeof window === "undefined" || window.location.protocol !== "http:")
    return path;
  const url = new URL(path, window.location.origin);
  url.hostname = "127.0.0.1";
  return url.href;
}

export function inviteTokenFromLocation(search: string, hash = ""): string {
  const params = hash.startsWith("#invite=") ? hash.slice(1) : search;
  return new URLSearchParams(params).get("invite")?.trim() ?? "";
}

export function resetTokenFromLocation(search: string, hash = ""): string {
  const params = hash.startsWith("#reset=") ? hash.slice(1) : search;
  return new URLSearchParams(params).get("reset")?.trim() ?? "";
}

export function emailStatus() {
  return accountRequest<{ verified: boolean }>(
    fetch,
    "/api/account/email/status",
    { method: "GET", cache: "no-store" },
  );
}
export function bindEmail(
  input: { email: string; password: string } | { token: string },
  csrfToken: string,
) {
  return accountRequest<{ accepted?: boolean; verified?: boolean }>(
    fetch,
    "/api/account/email/" + ("token" in input ? "confirm" : "bind"),
    {
      ...mutation(csrfToken),
      body: JSON.stringify(input),
    },
  );
}

function mutation(csrfToken: string): RequestInit {
  return { method: "POST", headers: { "x-netgrid-csrf": csrfToken } };
}

export async function accountRequest<T>(
  fetcher: AccountFetch,
  path: string,
  init: RequestInit,
): Promise<T> {
  const headers = new Headers(init.headers);
  if (init.body !== undefined) headers.set("content-type", "application/json");
  const response = await fetcher(`${configuredServerHttp()}${path}`, {
    ...init,
    headers,
    credentials: "include",
  });
  const payload = (await response.json().catch(() => ({}))) as {
    error?: { code?: string; message?: string };
  };
  if (!response.ok) {
    throw new AccountClientError(
      payload.error?.code ?? "account_request_failed",
      payload.error?.message ?? "Die Account-Anfrage ist fehlgeschlagen.",
      response.status,
    );
  }
  return payload as T;
}
