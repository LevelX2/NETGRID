import { displayNameKey, normalizeDisplayName } from "./account-display-name";
import type { ApiAdminInvitation, ApiInvitationAction } from "@netgrid/shared";
import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import type { DatabaseSync } from "node:sqlite";
import { envValue, LOCAL_DEFAULT_TOKEN_SALT } from "./internet-hardening";
import {
  openSqliteAccountDatabase,
  runSqliteStorageOperation,
  runSqliteTransaction,
} from "./storage-sqlite";

export const ACCOUNT_SESSION_COOKIE_NAME = "ng_account_session";
export const ACCOUNT_SESSION_MAX_AGE_DAYS = 14;
// lastSeenAt is display data. Expiry and revocation never depend on it.
export const ACCOUNT_SESSION_LAST_SEEN_INTERVAL_MS = 60_000;
export const ACCOUNT_ACCESS_MODE_META_KEY = "account_access_mode";

export type AccountStatus = "active" | "disabled" | "deleted";
export type AccountRole = "user" | "admin";
type RegistrationSource =
  | { kind: "self"; verified?: { email: string; at: string } }
  | { kind: "invite"; inviteId: string; usedAt: string; email?: string };

export type AccountAccessMode = "invite_only" | "simple" | "protected";
export type AccountAuthStrength =
  "local_profile" | "password" | "passkey" | "mfa";

export type AccountRecord = {
  accountId: string;
  loginName: string;
  loginNameNormalized: string;
  displayName: string;
  status: AccountStatus;
  role: AccountRole;
  credentialVersion: number;
  createdAt: string;
  updatedAt: string;
  deletedAt?: string;
};

export type AccountPasswordCredentialRecord = {
  accountId: string;
  algorithm: "scrypt";
  parametersVersion: number;
  salt: string;
  passwordHash: string;
  keyLength: number;
  cost: number;
  blockSize: number;
  parallelization: number;
  maxMemory: number;
  changedAt: string;
  mustChange: boolean;
};

export type AccountCredentialRecord = {
  credentialId: string;
  accountId: string;
  publicKey: string;
  signCount: number;
  createdAt: string;
  label?: string;
  lastUsedAt?: string;
  revokedAt?: string;
};

export type AccountInviteRecord = {
  inviteId: string;
  inviteTokenHash: string;
  targetAccountId?: string;
  createdByAccountId?: string;
  note?: string;
  redeemedByAccountId?: string;
  createdAt: string;
  expiresAt: string | null;
  usedAt?: string;
  revokedAt?: string;
};

export type AccountResetTokenRecord = {
  resetId: string;
  resetTokenHash: string;
  targetAccountId: string;
  createdByAccountId?: string;
  createdAt: string;
  expiresAt: string;
  usedAt?: string;
  revokedAt?: string;
};

export type AccountSessionRecord = {
  sessionId: string;
  accountId: string;
  sessionTokenHash: string;
  csrfTokenHash: string;
  credentialVersion: number;
  authStrength: AccountAuthStrength;
  createdAt: string;
  lastSeenAt: string;
  expiresAt: string;
  revokedAt?: string;
  deviceLabel?: string;
};

export type AccountSessionSelfView = Omit<
  AccountSessionRecord,
  "sessionTokenHash" | "csrfTokenHash"
>;

export type AccountSelfView = Pick<
  AccountRecord,
  | "accountId"
  | "loginName"
  | "displayName"
  | "status"
  | "role"
  | "createdAt"
  | "updatedAt"
>;

export type AccountSessionAuthErrorCode =
  | "invalid_session"
  | "session_revoked"
  | "session_expired"
  | "account_unavailable";

export type AccountSessionAuthResult =
  | { ok: true; account: AccountSelfView; session: AccountSessionSelfView }
  | { ok: false; errorCode: AccountSessionAuthErrorCode };

export type ManageInvitation = {
  adminId: string;
  inviteId: string;
  expectedStatus: string;
  action: ApiInvitationAction;
  now: string;
};
type ManagementResult =
  { deletedAccountId?: string; revokedAccountId?: string } | undefined;

type RegistrationRow = {
  invite_id: string;
  created_at: string;
  used_at: string | null;
  revoked_at: string | null;
  expires_at: string | null;
  admin_note: string;
  redeemed_by_account_id: string | null;
  login_name: string | null;
  status: AccountStatus | null;
  role: AccountRole | null;
};

const REGISTRATIONS = `SELECT i.invite_id,i.created_at,i.used_at,i.revoked_at,i.expires_at,i.admin_note,
  i.redeemed_by_account_id,a.login_name,a.status,a.role
  FROM account_registration_invites i LEFT JOIN accounts a ON i.redeemed_by_account_id=a.account_id
  WHERE i.created_by_account_id=?`;

function projectInvite(row: RegistrationRow, now: string): ApiAdminInvitation {
  let status: ApiAdminInvitation["status"];
  if (row.used_at) {
    if (row.role !== "user" || !row.status || row.status === "deleted")
      status = "historical";
    else status = row.status === "disabled" ? "suspended" : "registered";
  } else if (
    row.expires_at !== null &&
    (row.revoked_at || !(Date.parse(row.expires_at) > Date.parse(now)))
  )
    status = "expired";
  else status = row.revoked_at ? "blocked" : "open";
  return {
    inviteId: row.invite_id,
    createdAt: row.created_at,
    note: row.admin_note,
    status,
    usedAt: row.used_at,
    loginName:
      status === "registered" || status === "suspended" ? row.login_name : null,
  };
}

function canManage(row: RegistrationRow, input: ManageInvitation): boolean {
  const { status } = projectInvite(row, input.now);
  if (
    status !== input.expectedStatus ||
    row.redeemed_by_account_id === input.adminId ||
    row.role === "admin"
  )
    return false;
  if (input.action === "delete") return true;
  return input.action === "block"
    ? status === "open" || status === "registered"
    : status === "blocked" || status === "suspended";
}

export function anonymizedAccount(
  account: AccountRecord,
  now: string,
): AccountRecord {
  return {
    ...account,
    loginName: `deleted_${account.accountId}`,
    loginNameNormalized: `deleted_${account.accountId}`,
    displayName: "Gelöschter Account",
    status: "deleted",
    credentialVersion: account.credentialVersion + 1,
    updatedAt: now,
    deletedAt: now,
  };
}

/** Server-internal projection for the authenticated beta administration only. */
export type BetaAdministrationAccount = Pick<
  AccountRecord,
  "accountId" | "loginName" | "displayName" | "status" | "role" | "createdAt"
> & {
  /** The verified address, the only kind that is stored. */
  email: string | null;
  lastLoginAt: string | null;
  sessionStartedAt: string | null;
};

type BetaAccountOperation = "end_sessions" | "block" | "unblock";
type BetaAccountOperationResult = {
  status: AccountStatus;
  revokedSessions: number;
};

export type AccountStorage = {
  listBetaAdministrationAccounts(
    adminId: string,
    now: string,
  ): Promise<BetaAdministrationAccount[] | undefined>;
  mutateBetaAdministrationAccount(
    adminId: string,
    accountId: string,
    action: BetaAccountOperation,
    now: string,
  ): Promise<BetaAccountOperationResult | undefined>;
  listRegistrationInvites(
    adminId: string,
    now: string,
  ): Promise<ApiAdminInvitation[]>;
  manageRegistrationInvite(input: ManageInvitation): Promise<ManagementResult>;
  saveAccount(account: AccountRecord): Promise<void>;
  loadAccount(accountId: string): Promise<AccountRecord | undefined>;
  loadAccountByLoginNameNormalized(
    loginNameNormalized: string,
  ): Promise<AccountRecord | undefined>;
  countAccounts(): Promise<number>;
  listAccounts(): Promise<AccountRecord[]>;
  loadAccessMode(): Promise<AccountAccessMode | undefined>;
  applyAccessModeChange(input: {
    mode: "simple" | "protected";
    expectedActiveAccountIds: string[];
    credentials: AccountPasswordCredentialRecord[];
    changedAt: string;
  }): Promise<void>;
  savePasswordCredential(
    credential: AccountPasswordCredentialRecord,
  ): Promise<void>;
  loadPasswordCredential(
    accountId: string,
  ): Promise<AccountPasswordCredentialRecord | undefined>;
  saveCredential(credential: AccountCredentialRecord): Promise<void>;
  loadCredential(
    credentialId: string,
  ): Promise<AccountCredentialRecord | undefined>;
  saveSession(
    session: AccountSessionRecord,
    replaceOthers?: boolean,
  ): Promise<void>;
  loadSession(sessionId: string): Promise<AccountSessionRecord | undefined>;
  loadSessionByTokenHash(
    sessionTokenHash: string,
  ): Promise<AccountSessionRecord | undefined>;
  listSessionsForAccount(accountId: string): Promise<AccountSessionRecord[]>;
  saveInvite(invite: AccountInviteRecord): Promise<void>;
  loadInviteByTokenHash(
    inviteTokenHash: string,
  ): Promise<AccountInviteRecord | undefined>;
  verifiedEmail(accountId: string): Promise<string | undefined>;
  emailOwner(email: string): Promise<string | undefined>;
  verifyEmail(
    accountId: string,
    version: number,
    email: string,
    now: string,
  ): Promise<boolean>;
  rotatePassword(
    account: AccountRecord,
    credential: AccountPasswordCredentialRecord,
    now: string,
    resetId?: string,
  ): Promise<boolean>;
  registerPlayer(
    source: RegistrationSource,
    account: AccountRecord,
    credential: AccountPasswordCredentialRecord,
  ): Promise<"registered" | "unavailable" | "taken" | "display_name_taken">;
  claimInvite(inviteId: string, usedAt: string): Promise<boolean>;
  saveResetToken(reset: AccountResetTokenRecord): Promise<void>;
  loadResetTokenByHash(
    resetTokenHash: string,
  ): Promise<AccountResetTokenRecord | undefined>;
  deleteAccountPrivateData(account: AccountRecord): Promise<void>;
  close?(): void;
};

export type CreateAccountInput = {
  accountId?: string;
  loginName?: string;
  displayName: string;
  role?: AccountRole;
  status?: AccountStatus;
};

export type CreateAccountSessionInput = {
  replaceOthers?: boolean;
  accountId: string;
  deviceLabel?: string;
  sessionToken?: string;
  csrfToken?: string;
  expiresAt?: string;
  authStrength?: AccountAuthStrength;
};

export type CreateAccountSessionResult = {
  sessionToken: string;
  csrfToken: string;
  session: AccountSessionSelfView;
};

export class InMemoryAccountStorage implements AccountStorage {
  private readonly accounts = new Map<string, AccountRecord>();
  private readonly passwordCredentials = new Map<
    string,
    AccountPasswordCredentialRecord
  >();
  private readonly credentials = new Map<string, AccountCredentialRecord>();
  private readonly sessions = new Map<string, AccountSessionRecord>();
  private readonly invites = new Map<string, AccountInviteRecord>();
  private readonly resetTokens = new Map<string, AccountResetTokenRecord>();
  private accessMode?: AccountAccessMode;

  async saveAccount(account: AccountRecord): Promise<void> {
    if (this.nameTaken(account)) throw Error("display_name_unavailable");
    this.accounts.set(account.accountId, clone(account));
  }

  private nameTaken(account: AccountRecord): boolean {
    if (
      account.status === "deleted" ||
      this.accounts.get(account.accountId)?.displayName === account.displayName
    )
      return false;
    const key = displayNameKey(account.displayName);
    return [...this.accounts.values()].some(
      (other) =>
        other.accountId !== account.accountId &&
        other.status !== "deleted" &&
        displayNameKey(other.displayName) === key,
    );
  }

  async loadAccount(accountId: string): Promise<AccountRecord | undefined> {
    const account = this.accounts.get(accountId);
    return account ? clone(account) : undefined;
  }

  async loadAccountByLoginNameNormalized(
    loginNameNormalized: string,
  ): Promise<AccountRecord | undefined> {
    const account = [...this.accounts.values()].find(
      (candidate) => candidate.loginNameNormalized === loginNameNormalized,
    );
    return account ? clone(account) : undefined;
  }

  async countAccounts(): Promise<number> {
    return this.accounts.size;
  }

  async listAccounts(): Promise<AccountRecord[]> {
    return [...this.accounts.values()].map(clone);
  }

  async listBetaAdministrationAccounts(adminId: string, now: string) {
    const actor = this.accounts.get(adminId);
    if (actor?.role !== "admin" || actor.status !== "active") return;
    return [...this.accounts.values()]
      .filter((account) => account.status !== "deleted")
      .map((account): BetaAdministrationAccount => {
        const { accountId, loginName, displayName, status, role, createdAt } =
          account;
        const sessions = [...this.sessions.values()].filter(
          (session) => session.accountId === accountId,
        );
        const last = (matches: (session: AccountSessionRecord) => boolean) =>
          sessions
            .filter(matches)
            .map((session) => session.createdAt)
            .sort()
            .at(-1) ?? null;
        return {
          accountId,
          loginName,
          displayName,
          status,
          role,
          createdAt,
          email:
            [...this.emails].find(([, owner]) => owner === accountId)?.[0] ??
            null,
          lastLoginAt: last(() => true),
          sessionStartedAt:
            status === "active"
              ? last(
                  (session) =>
                    !session.revokedAt &&
                    session.expiresAt > now &&
                    session.credentialVersion === account.credentialVersion,
                )
              : null,
        };
      });
  }

  async mutateBetaAdministrationAccount(
    adminId: string,
    accountId: string,
    action: BetaAccountOperation,
    now: string,
  ): Promise<BetaAccountOperationResult | undefined> {
    const actor = this.accounts.get(adminId);
    const target = this.accounts.get(accountId);
    if (
      actor?.role !== "admin" ||
      actor.status !== "active" ||
      target?.role !== "user" ||
      target.status === "deleted"
    )
      return;
    const status =
      action === "block"
        ? "disabled"
        : action === "unblock"
          ? "active"
          : target.status;
    if (action !== "end_sessions" && status === target.status)
      return { status, revokedSessions: 0 };
    if (status !== target.status) {
      this.accounts.set(accountId, {
        ...target,
        status,
        updatedAt: now,
        credentialVersion: target.credentialVersion + 1,
      });
      for (const token of this.resetTokens.values()) {
        if (
          token.targetAccountId === accountId &&
          !token.revokedAt &&
          !token.usedAt
        )
          token.revokedAt = now;
      }
    }
    let revokedSessions = 0;
    for (const session of this.sessions.values()) {
      if (
        session.accountId !== accountId ||
        session.revokedAt ||
        session.expiresAt <= now
      )
        continue;
      session.revokedAt = now;
      revokedSessions++;
    }
    return { status, revokedSessions };
  }

  async loadAccessMode(): Promise<AccountAccessMode | undefined> {
    return this.accessMode;
  }

  async applyAccessModeChange(input: {
    mode: "simple" | "protected";
    expectedActiveAccountIds: string[];
    credentials: AccountPasswordCredentialRecord[];
    changedAt: string;
  }): Promise<void> {
    const active = [...this.accounts.values()]
      .filter((account) => account.status === "active")
      .map((account) => account.accountId)
      .sort();
    if (!sameStrings(active, [...input.expectedActiveAccountIds].sort()))
      throw new Error("account_access_mode_accounts_changed");
    const credentials = new Map(
      input.credentials.map((credential) => [credential.accountId, credential]),
    );
    if (
      input.mode === "protected" &&
      active.some((accountId) => !credentials.has(accountId))
    )
      throw new Error("account_access_mode_credentials_incomplete");
    for (const accountId of active) {
      const account = this.accounts.get(accountId)!;
      this.accounts.set(accountId, {
        ...account,
        credentialVersion: account.credentialVersion + 1,
        updatedAt: input.changedAt,
      });
      if (input.mode === "simple") this.passwordCredentials.delete(accountId);
      else
        this.passwordCredentials.set(
          accountId,
          clone(credentials.get(accountId)!),
        );
    }
    for (const [sessionId, session] of this.sessions) {
      if (active.includes(session.accountId) && !session.revokedAt)
        this.sessions.set(sessionId, {
          ...session,
          revokedAt: input.changedAt,
        });
    }
    this.accessMode = input.mode;
  }

  async savePasswordCredential(
    credential: AccountPasswordCredentialRecord,
  ): Promise<void> {
    this.passwordCredentials.set(credential.accountId, clone(credential));
  }

  async loadPasswordCredential(
    accountId: string,
  ): Promise<AccountPasswordCredentialRecord | undefined> {
    const credential = this.passwordCredentials.get(accountId);
    return credential ? clone(credential) : undefined;
  }

  async saveCredential(credential: AccountCredentialRecord): Promise<void> {
    this.credentials.set(credential.credentialId, clone(credential));
  }

  async loadCredential(
    credentialId: string,
  ): Promise<AccountCredentialRecord | undefined> {
    const credential = this.credentials.get(credentialId);
    return credential ? clone(credential) : undefined;
  }

  async saveSession(
    session: AccountSessionRecord,
    replaceOthers = false,
  ): Promise<void> {
    if (this.sessions.get(session.sessionId)?.revokedAt) return;
    if (replaceOthers) {
      for (const other of this.sessions.values()) {
        if (
          other.accountId === session.accountId &&
          !other.revokedAt &&
          other.sessionId !== session.sessionId
        )
          other.revokedAt = session.createdAt;
      }
    }
    this.sessions.set(session.sessionId, clone(session));
  }

  async loadSession(
    sessionId: string,
  ): Promise<AccountSessionRecord | undefined> {
    const session = this.sessions.get(sessionId);
    return session ? clone(session) : undefined;
  }

  async loadSessionByTokenHash(
    sessionTokenHash: string,
  ): Promise<AccountSessionRecord | undefined> {
    const session = [...this.sessions.values()].find(
      (candidate) => candidate.sessionTokenHash === sessionTokenHash,
    );
    return session ? clone(session) : undefined;
  }

  async listSessionsForAccount(
    accountId: string,
  ): Promise<AccountSessionRecord[]> {
    return [...this.sessions.values()]
      .filter((session) => session.accountId === accountId)
      .map((session) => clone(session));
  }

  private registrationRow(invite: AccountInviteRecord): RegistrationRow {
    const account = invite.redeemedByAccountId
      ? this.accounts.get(invite.redeemedByAccountId)
      : undefined;
    return {
      invite_id: invite.inviteId,
      created_at: invite.createdAt,
      used_at: invite.usedAt ?? null,
      revoked_at: invite.revokedAt ?? null,
      expires_at: invite.expiresAt,
      admin_note: invite.note ?? "",
      redeemed_by_account_id: invite.redeemedByAccountId ?? null,
      login_name: account?.loginName ?? null,
      status: account?.status ?? null,
      role: account?.role ?? null,
    };
  }

  async listRegistrationInvites(
    adminId: string,
    now: string,
  ): Promise<ApiAdminInvitation[]> {
    return [...this.invites.values()]
      .filter((i) => !i.targetAccountId && i.createdByAccountId === adminId)
      .reverse()
      .map((i) => projectInvite(this.registrationRow(i), now));
  }

  async manageRegistrationInvite(
    input: ManageInvitation,
  ): Promise<ManagementResult> {
    const invite = this.invites.get(input.inviteId);
    if (
      !invite ||
      invite.targetAccountId ||
      invite.createdByAccountId !== input.adminId ||
      !canManage(this.registrationRow(invite), input)
    )
      return;
    if (invite.redeemedByAccountId) {
      const account = this.accounts.get(invite.redeemedByAccountId);
      if (!account || account.role !== "user" || account.status === "deleted")
        return;
      if (input.action === "delete") {
        await this.deleteAccountPrivateData(
          anonymizedAccount(account, input.now),
        );
        return { deletedAccountId: account.accountId };
      }
      this.accounts.set(account.accountId, {
        ...account,
        status: input.action === "block" ? "disabled" : "active",
        credentialVersion: account.credentialVersion + 1,
        updatedAt: input.now,
      });
      for (const session of this.sessions.values())
        if (session.accountId === account.accountId && !session.revokedAt)
          session.revokedAt = input.now;
      for (const token of this.resetTokens.values())
        if (token.targetAccountId === account.accountId && !token.revokedAt)
          token.revokedAt = input.now;
      return { revokedAccountId: account.accountId };
    } else if (input.action === "delete") this.invites.delete(input.inviteId);
    else if (input.action === "block") invite.revokedAt = input.now;
    else delete invite.revokedAt;
    return {};
  }

  async saveInvite(invite: AccountInviteRecord): Promise<void> {
    this.invites.set(invite.inviteId, clone(invite));
  }

  async loadInviteByTokenHash(
    inviteTokenHash: string,
  ): Promise<AccountInviteRecord | undefined> {
    const invite = [...this.invites.values()].find(
      (candidate) => candidate.inviteTokenHash === inviteTokenHash,
    );
    return invite ? clone(invite) : undefined;
  }

  async registerPlayer(
    source: RegistrationSource,
    account: AccountRecord,
    credential: AccountPasswordCredentialRecord,
  ) {
    if (
      source.kind === "self" &&
      source.verified &&
      this.emails.has(source.verified.email)
    )
      return "unavailable" as const;
    if (source.kind === "invite") {
      const { inviteId, email, usedAt } = source;
      const invite = this.invites.get(inviteId);
      if (
        (email && this.emails.has(email)) ||
        !invite ||
        invite.targetAccountId ||
        invite.usedAt ||
        invite.revokedAt ||
        (invite.expiresAt !== null &&
          !(Date.parse(invite.expiresAt) > Date.parse(usedAt)))
      )
        return "unavailable" as const;
    }
    if (
      [...this.accounts.values()].some(
        (other) =>
          other.loginNameNormalized === account.loginNameNormalized ||
          other.accountId === account.accountId,
      )
    )
      return "taken" as const;
    if (this.nameTaken(account)) return "display_name_taken" as const;
    this.accounts.set(account.accountId, clone(account));
    this.passwordCredentials.set(account.accountId, clone(credential));
    if (source.kind === "invite") {
      if (source.email) this.emails.set(source.email, account.accountId);
      this.invites.set(source.inviteId, {
        ...this.invites.get(source.inviteId)!,
        usedAt: source.usedAt,
        redeemedByAccountId: account.accountId,
      });
    } else if (source.verified)
      this.emails.set(source.verified.email, account.accountId);
    return "registered" as const;
  }

  async claimInvite(inviteId: string, usedAt: string): Promise<boolean> {
    const invite = this.invites.get(inviteId);
    if (
      !invite ||
      invite.usedAt ||
      invite.revokedAt ||
      (invite.expiresAt !== null &&
        !(Date.parse(invite.expiresAt) > Date.parse(usedAt)))
    )
      return false;
    this.invites.set(inviteId, { ...invite, usedAt });
    return true;
  }

  async saveResetToken(resetToken: AccountResetTokenRecord): Promise<void> {
    this.resetTokens.set(resetToken.resetId, clone(resetToken));
  }

  async loadResetTokenByHash(
    resetTokenHash: string,
  ): Promise<AccountResetTokenRecord | undefined> {
    const resetToken = [...this.resetTokens.values()].find(
      (candidate) => candidate.resetTokenHash === resetTokenHash,
    );
    return resetToken ? clone(resetToken) : undefined;
  }

  private readonly emails = new Map<string, string>();

  async verifiedEmail(id: string) {
    return [...this.emails].find(([, owner]) => owner === id)?.[0];
  }
  async emailOwner(email: string) {
    return this.emails.get(email);
  }
  async verifyEmail(id: string, version: number, email: string, _now: string) {
    const current = this.accounts.get(id);
    if (
      current?.status !== "active" ||
      current.credentialVersion !== version ||
      this.emails.has(email) ||
      [...this.emails.values()].includes(id)
    )
      return false;
    this.emails.set(email, id);
    return true;
  }
  async rotatePassword(
    account: AccountRecord,
    credential: AccountPasswordCredentialRecord,
    now: string,
    resetId?: string,
  ) {
    const id = account.accountId;
    const current = this.accounts.get(id);
    if (
      current?.status !== "active" ||
      current.credentialVersion !== account.credentialVersion
    )
      return false;
    if (resetId) {
      const token = this.resetTokens.get(resetId);
      if (
        !token ||
        token.targetAccountId !== id ||
        token.revokedAt ||
        token.usedAt ||
        token.expiresAt <= now
      )
        return false;
      token.usedAt = now;
    }
    for (const token of this.resetTokens.values())
      if (token.targetAccountId === id && !token.usedAt && !token.revokedAt)
        token.revokedAt = now;
    this.passwordCredentials.set(id, clone(credential));
    this.accounts.set(id, {
      ...current,
      credentialVersion: current.credentialVersion + 1,
      updatedAt: now,
    });
    return true;
  }

  async deleteAccountPrivateData(account: AccountRecord): Promise<void> {
    for (const [email, id] of this.emails)
      if (id === account.accountId) this.emails.delete(email);
    this.passwordCredentials.delete(account.accountId);
    for (const [credentialId, credential] of this.credentials)
      if (credential.accountId === account.accountId)
        this.credentials.delete(credentialId);
    for (const [sessionId, session] of this.sessions)
      if (session.accountId === account.accountId)
        this.sessions.delete(sessionId);
    for (const [inviteId, invite] of this.invites)
      if (
        invite.redeemedByAccountId === account.accountId ||
        invite.targetAccountId === account.accountId ||
        invite.createdByAccountId === account.accountId
      )
        this.invites.delete(inviteId);
    for (const [resetId, resetToken] of this.resetTokens)
      if (
        resetToken.targetAccountId === account.accountId ||
        resetToken.createdByAccountId === account.accountId
      )
        this.resetTokens.delete(resetId);
    this.accounts.set(account.accountId, clone(account));
  }
}

export class SqliteAccountStorage implements AccountStorage {
  private readonly db: DatabaseSync;

  constructor(
    private readonly options: { dbPath: string; backupDir?: string },
  ) {
    this.db = openSqliteAccountDatabase(options);
  }

  async saveAccount(account: AccountRecord): Promise<void> {
    runSqliteTransaction(this.db, () => {
      if (this.nameTaken(account)) throw Error("display_name_unavailable");
      this.writeAccount(account);
    });
  }

  private nameTaken(account: AccountRecord): boolean {
    if (account.status === "deleted") return false;
    const rows = this.db
      .prepare(
        "SELECT account_id, display_name FROM accounts WHERE status <> 'deleted'",
      )
      .all() as { account_id: string; display_name: string }[];
    if (
      rows.some(
        (row) =>
          row.account_id === account.accountId &&
          row.display_name === account.displayName,
      )
    )
      return false;
    const key = displayNameKey(account.displayName);
    return rows.some(
      (row) =>
        row.account_id !== account.accountId &&
        displayNameKey(row.display_name) === key,
    );
  }

  private writeAccount(account: AccountRecord) {
    this.db
      .prepare(
        `INSERT INTO accounts (
          account_id, login_name, login_name_normalized, display_name, status, role,
          credential_version, created_at, updated_at, deleted_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        ON CONFLICT(account_id) DO UPDATE SET
          login_name = excluded.login_name,
          login_name_normalized = excluded.login_name_normalized,
          display_name = excluded.display_name,
          status = excluded.status,
          role = excluded.role,
          credential_version = excluded.credential_version,
          updated_at = excluded.updated_at,
          deleted_at = excluded.deleted_at`,
      )
      .run(
        account.accountId,
        account.loginName,
        account.loginNameNormalized,
        account.displayName,
        account.status,
        account.role,
        account.credentialVersion,
        account.createdAt,
        account.updatedAt,
        account.deletedAt ?? null,
      );
  }

  async loadAccount(accountId: string): Promise<AccountRecord | undefined> {
    const row = this.db
      .prepare("SELECT * FROM accounts WHERE account_id = ?")
      .get(accountId) as AccountRow | undefined;
    return row ? accountFromRow(row) : undefined;
  }

  async loadAccountByLoginNameNormalized(
    loginNameNormalized: string,
  ): Promise<AccountRecord | undefined> {
    const row = this.db
      .prepare("SELECT * FROM accounts WHERE login_name_normalized = ?")
      .get(loginNameNormalized) as AccountRow | undefined;
    return row ? accountFromRow(row) : undefined;
  }

  async countAccounts(): Promise<number> {
    return Number(
      (
        this.db.prepare("SELECT COUNT(*) AS count FROM accounts").get() as {
          count: number;
        }
      ).count,
    );
  }

  async listAccounts(): Promise<AccountRecord[]> {
    return (
      this.db
        .prepare("SELECT * FROM accounts ORDER BY created_at ASC")
        .all() as AccountRow[]
    ).map(accountFromRow);
  }

  async loadAccessMode(): Promise<AccountAccessMode | undefined> {
    const row = this.db
      .prepare("SELECT value FROM storage_meta WHERE key = ?")
      .get(ACCOUNT_ACCESS_MODE_META_KEY) as { value: string } | undefined;
    if (!row) return undefined;
    if (!isAccountAccessMode(row.value))
      throw new Error("account_access_mode_invalid");
    return row.value;
  }

  async applyAccessModeChange(input: {
    mode: "simple" | "protected";
    expectedActiveAccountIds: string[];
    credentials: AccountPasswordCredentialRecord[];
    changedAt: string;
  }): Promise<void> {
    runSqliteTransaction(this.db, () => {
      const active = (
        this.db
          .prepare(
            "SELECT account_id FROM accounts WHERE status = 'active' ORDER BY account_id ASC",
          )
          .all() as Array<{ account_id: string }>
      ).map((row) => row.account_id);
      if (!sameStrings(active, [...input.expectedActiveAccountIds].sort()))
        throw new Error("account_access_mode_accounts_changed");
      const credentials = new Map(
        input.credentials.map((credential) => [
          credential.accountId,
          credential,
        ]),
      );
      if (
        input.mode === "protected" &&
        active.some((accountId) => !credentials.has(accountId))
      )
        throw new Error("account_access_mode_credentials_incomplete");
      for (const accountId of active) {
        if (input.mode === "simple") {
          this.db
            .prepare(
              "DELETE FROM account_password_credentials WHERE account_id = ?",
            )
            .run(accountId);
        } else {
          const credential = credentials.get(accountId)!;
          this.db
            .prepare(
              `INSERT INTO account_password_credentials (
                account_id, algorithm, parameters_version, salt, password_hash,
                key_length, cost, block_size, parallelization, max_memory,
                changed_at, must_change
              ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
              ON CONFLICT(account_id) DO UPDATE SET
                algorithm = excluded.algorithm,
                parameters_version = excluded.parameters_version,
                salt = excluded.salt,
                password_hash = excluded.password_hash,
                key_length = excluded.key_length,
                cost = excluded.cost,
                block_size = excluded.block_size,
                parallelization = excluded.parallelization,
                max_memory = excluded.max_memory,
                changed_at = excluded.changed_at,
                must_change = excluded.must_change`,
            )
            .run(
              credential.accountId,
              credential.algorithm,
              credential.parametersVersion,
              credential.salt,
              credential.passwordHash,
              credential.keyLength,
              credential.cost,
              credential.blockSize,
              credential.parallelization,
              credential.maxMemory,
              credential.changedAt,
              credential.mustChange ? 1 : 0,
            );
        }
      }
      if (active.length > 0) {
        const placeholders = active.map(() => "?").join(", ");
        this.db
          .prepare(
            `UPDATE accounts SET credential_version = credential_version + 1,
              updated_at = ? WHERE account_id IN (${placeholders})`,
          )
          .run(input.changedAt, ...active);
        this.db
          .prepare(
            `UPDATE account_sessions SET revoked_at = ?
              WHERE revoked_at IS NULL AND account_id IN (${placeholders})`,
          )
          .run(input.changedAt, ...active);
      }
      this.db
        .prepare(
          "INSERT OR REPLACE INTO storage_meta (key, value, updated_at) VALUES (?, ?, ?)",
        )
        .run(ACCOUNT_ACCESS_MODE_META_KEY, input.mode, input.changedAt);
    });
  }

  async savePasswordCredential(
    credential: AccountPasswordCredentialRecord,
  ): Promise<void> {
    runSqliteStorageOperation(() => this.writePasswordCredential(credential));
  }

  private writePasswordCredential(credential: AccountPasswordCredentialRecord) {
    this.db
      .prepare(
        `INSERT INTO account_password_credentials (
          account_id, algorithm, parameters_version, salt, password_hash, key_length,
          cost, block_size, parallelization, max_memory, changed_at, must_change
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        ON CONFLICT(account_id) DO UPDATE SET
          algorithm = excluded.algorithm,
          parameters_version = excluded.parameters_version,
          salt = excluded.salt,
          password_hash = excluded.password_hash,
          key_length = excluded.key_length,
          cost = excluded.cost,
          block_size = excluded.block_size,
          parallelization = excluded.parallelization,
          max_memory = excluded.max_memory,
          changed_at = excluded.changed_at,
          must_change = excluded.must_change`,
      )
      .run(
        credential.accountId,
        credential.algorithm,
        credential.parametersVersion,
        credential.salt,
        credential.passwordHash,
        credential.keyLength,
        credential.cost,
        credential.blockSize,
        credential.parallelization,
        credential.maxMemory,
        credential.changedAt,
        credential.mustChange ? 1 : 0,
      );
  }

  async loadPasswordCredential(
    accountId: string,
  ): Promise<AccountPasswordCredentialRecord | undefined> {
    const row = this.db
      .prepare(
        "SELECT * FROM account_password_credentials WHERE account_id = ?",
      )
      .get(accountId) as AccountPasswordCredentialRow | undefined;
    return row ? passwordCredentialFromRow(row) : undefined;
  }

  async saveCredential(credential: AccountCredentialRecord): Promise<void> {
    runSqliteStorageOperation(() =>
      this.db
        .prepare(
          `INSERT INTO account_credentials (
          credential_id, account_id, public_key, sign_count, label, created_at, last_used_at, revoked_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
        ON CONFLICT(credential_id) DO UPDATE SET
          public_key = excluded.public_key,
          sign_count = excluded.sign_count,
          label = excluded.label,
          last_used_at = excluded.last_used_at,
          revoked_at = excluded.revoked_at`,
        )
        .run(
          credential.credentialId,
          credential.accountId,
          credential.publicKey,
          credential.signCount,
          credential.label ?? null,
          credential.createdAt,
          credential.lastUsedAt ?? null,
          credential.revokedAt ?? null,
        ),
    );
  }

  async loadCredential(
    credentialId: string,
  ): Promise<AccountCredentialRecord | undefined> {
    const row = this.db
      .prepare("SELECT * FROM account_credentials WHERE credential_id = ?")
      .get(credentialId) as AccountCredentialRow | undefined;
    return row ? credentialFromRow(row) : undefined;
  }

  async saveSession(
    session: AccountSessionRecord,
    replaceOthers = false,
  ): Promise<void> {
    if (replaceOthers) {
      runSqliteTransaction(this.db, () => {
        this.db
          .prepare(
            "UPDATE account_sessions SET revoked_at=? WHERE account_id=? AND session_id<>? AND revoked_at IS NULL",
          )
          .run(session.createdAt, session.accountId, session.sessionId);
        this.writeSession(session);
      });
    } else {
      runSqliteStorageOperation(() => this.writeSession(session));
    }
  }

  private writeSession(session: AccountSessionRecord): void {
    // A concurrent last-seen or CSRF update must never reactivate a revoked session.
    this.db
      .prepare(
        `INSERT INTO account_sessions (
          session_id, account_id, session_token_hash, csrf_token_hash, credential_version,
          auth_strength, created_at, last_seen_at, expires_at, revoked_at, device_label
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        ON CONFLICT(session_id) DO UPDATE SET
          session_token_hash = excluded.session_token_hash,
          csrf_token_hash = excluded.csrf_token_hash,
          credential_version = excluded.credential_version,
          auth_strength = excluded.auth_strength,
          last_seen_at = excluded.last_seen_at,
          expires_at = excluded.expires_at,
          revoked_at = excluded.revoked_at,
          device_label = excluded.device_label WHERE account_sessions.revoked_at IS NULL`,
      )
      .run(
        session.sessionId,
        session.accountId,
        session.sessionTokenHash,
        session.csrfTokenHash,
        session.credentialVersion,
        session.authStrength,
        session.createdAt,
        session.lastSeenAt,
        session.expiresAt,
        session.revokedAt ?? null,
        session.deviceLabel ?? null,
      );
  }

  async loadSession(
    sessionId: string,
  ): Promise<AccountSessionRecord | undefined> {
    const row = this.db
      .prepare("SELECT * FROM account_sessions WHERE session_id = ?")
      .get(sessionId) as AccountSessionRow | undefined;
    return row ? sessionFromRow(row) : undefined;
  }

  async loadSessionByTokenHash(
    sessionTokenHash: string,
  ): Promise<AccountSessionRecord | undefined> {
    const row = this.db
      .prepare("SELECT * FROM account_sessions WHERE session_token_hash = ?")
      .get(sessionTokenHash) as AccountSessionRow | undefined;
    return row ? sessionFromRow(row) : undefined;
  }

  async listSessionsForAccount(
    accountId: string,
  ): Promise<AccountSessionRecord[]> {
    return (
      this.db
        .prepare(
          "SELECT * FROM account_sessions WHERE account_id = ? ORDER BY created_at ASC",
        )
        .all(accountId) as AccountSessionRow[]
    ).map(sessionFromRow);
  }

  async listBetaAdministrationAccounts(adminId: string, now: string) {
    return runSqliteStorageOperation(() => {
      if (!this.isBetaAdministrator(adminId)) return;
      const rows = this.db
        .prepare(
          `
        SELECT a.account_id, a.login_name, a.display_name, a.status, a.role,
          a.created_at,
          (SELECT e.email FROM account_verified_emails e
            WHERE e.account_id=a.account_id) AS email,
          MAX(s.created_at) AS last_login_at,
          MAX(CASE WHEN a.status='active' AND s.revoked_at IS NULL
            AND s.expires_at > ? AND s.credential_version=a.credential_version
            THEN s.created_at ELSE NULL END) AS session_started_at
        FROM accounts a LEFT JOIN account_sessions s USING (account_id)
        WHERE a.status <> 'deleted'
        GROUP BY a.account_id ORDER BY a.created_at, a.account_id
      `,
        )
        .all(now) as unknown as (Pick<
        AccountRow,
        | "account_id"
        | "login_name"
        | "display_name"
        | "status"
        | "role"
        | "created_at"
      > & {
        email: string | null;
        last_login_at: string | null;
        session_started_at: string | null;
      })[];
      return rows.map((row): BetaAdministrationAccount => ({
        accountId: row.account_id,
        loginName: row.login_name,
        displayName: row.display_name,
        status: row.status,
        role: row.role,
        createdAt: row.created_at,
        email: row.email,
        lastLoginAt: row.last_login_at,
        sessionStartedAt: row.session_started_at,
      }));
    });
  }

  private isBetaAdministrator(accountId: string): boolean {
    return (
      this.db
        .prepare(
          "SELECT 1 FROM accounts WHERE account_id=? AND role='admin' AND status='active'",
        )
        .get(accountId) !== undefined
    );
  }

  async mutateBetaAdministrationAccount(
    adminId: string,
    accountId: string,
    action: BetaAccountOperation,
    now: string,
  ): Promise<BetaAccountOperationResult | undefined> {
    return runSqliteTransaction(this.db, () => {
      if (!this.isBetaAdministrator(adminId)) return;
      const target = this.db
        .prepare(
          "SELECT status FROM accounts WHERE account_id=? AND role='user' AND status<>'deleted'",
        )
        .get(accountId) as { status: AccountStatus } | undefined;
      if (!target) return;
      const status =
        action === "block"
          ? "disabled"
          : action === "unblock"
            ? "active"
            : target.status;
      if (action !== "end_sessions" && status === target.status)
        return { status, revokedSessions: 0 };
      if (status !== target.status) {
        this.db
          .prepare(
            "UPDATE accounts SET status=?,credential_version=credential_version+1,updated_at=? WHERE account_id=?",
          )
          .run(status, now, accountId);
        this.db
          .prepare(
            "UPDATE account_reset_tokens SET revoked_at=? WHERE target_account_id=? AND revoked_at IS NULL AND used_at IS NULL",
          )
          .run(now, accountId);
      }
      const updated = this.db
        .prepare(
          "UPDATE account_sessions SET revoked_at=? WHERE account_id=? AND revoked_at IS NULL AND expires_at>?",
        )
        .run(now, accountId, now);
      return { status, revokedSessions: Number(updated.changes) };
    });
  }

  async listRegistrationInvites(
    adminId: string,
    now: string,
  ): Promise<ApiAdminInvitation[]> {
    const rows = this.db
      .prepare(REGISTRATIONS + " ORDER BY i.created_at DESC,i.rowid DESC")
      .all(adminId) as RegistrationRow[];
    return rows.map((row) => projectInvite(row, now));
  }

  async manageRegistrationInvite(
    input: ManageInvitation,
  ): Promise<ManagementResult> {
    return runSqliteTransaction(this.db, () => {
      const row = this.db
        .prepare(REGISTRATIONS + " AND i.invite_id=?")
        .get(input.adminId, input.inviteId) as RegistrationRow | undefined;
      if (!row || !canManage(row, input)) return;
      const id = row.redeemed_by_account_id;
      if (!id) {
        if (input.action === "delete")
          this.db
            .prepare(
              "DELETE FROM account_registration_invites WHERE invite_id=?",
            )
            .run(input.inviteId);
        else
          this.db
            .prepare(
              "UPDATE account_registration_invites SET revoked_at=? WHERE invite_id=?",
            )
            .run(input.action === "block" ? input.now : null, input.inviteId);
        return {};
      }
      if (row.role !== "user" || row.status === "deleted") return;
      if (input.action === "delete") {
        const record = this.db
          .prepare("SELECT * FROM accounts WHERE account_id=?")
          .get(id) as AccountRow;
        this.eraseAccount(anonymizedAccount(accountFromRow(record), input.now));
        return { deletedAccountId: id };
      }
      this.db
        .prepare(
          "UPDATE accounts SET status=?,credential_version=credential_version+1,updated_at=? WHERE account_id=?",
        )
        .run(input.action === "block" ? "disabled" : "active", input.now, id);
      this.db
        .prepare(
          "UPDATE account_sessions SET revoked_at=? WHERE account_id=? AND revoked_at IS NULL",
        )
        .run(input.now, id);
      this.db
        .prepare(
          "UPDATE account_reset_tokens SET revoked_at=? WHERE target_account_id=? AND revoked_at IS NULL AND used_at IS NULL",
        )
        .run(input.now, id);
      return { revokedAccountId: id };
    });
  }

  async saveInvite(invite: AccountInviteRecord): Promise<void> {
    if (!invite.targetAccountId) {
      if (!invite.createdByAccountId) throw Error("invite_admin_required");
      const creator = invite.createdByAccountId;
      runSqliteStorageOperation(() =>
        this.db
          .prepare(
            "INSERT INTO account_registration_invites (invite_id,invite_token_hash,created_by_account_id,created_at,expires_at,admin_note) VALUES (?,?,?,?,?,?)",
          )
          .run(
            invite.inviteId,
            invite.inviteTokenHash,
            creator,
            invite.createdAt,
            invite.expiresAt,
            invite.note ?? "",
          ),
      );
      return;
    }
    const target = invite.targetAccountId;
    runSqliteStorageOperation(() =>
      this.db
        .prepare(
          `INSERT INTO account_invites (
        invite_id, invite_token_hash, target_account_id, created_by_account_id,
        created_at, expires_at, used_at, revoked_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT(invite_id) DO UPDATE SET
        invite_token_hash = excluded.invite_token_hash,
        expires_at = excluded.expires_at,
        used_at = excluded.used_at,
        revoked_at = excluded.revoked_at`,
        )
        .run(
          invite.inviteId,
          invite.inviteTokenHash,
          target,
          invite.createdByAccountId ?? null,
          invite.createdAt,
          invite.expiresAt,
          invite.usedAt ?? null,
          invite.revokedAt ?? null,
        ),
    );
  }

  async loadInviteByTokenHash(
    inviteTokenHash: string,
  ): Promise<AccountInviteRecord | undefined> {
    const row = this.db
      .prepare(
        `SELECT invite_id,invite_token_hash,NULL AS target_account_id,created_by_account_id,created_at,expires_at,used_at,revoked_at
        FROM account_registration_invites WHERE invite_token_hash = ?
        UNION ALL SELECT invite_id,invite_token_hash,target_account_id,created_by_account_id,created_at,expires_at,used_at,revoked_at
        FROM account_invites WHERE invite_token_hash = ?`,
      )
      .get(inviteTokenHash, inviteTokenHash) as AccountInviteRow | undefined;
    return row ? inviteFromRow(row) : undefined;
  }

  async registerPlayer(
    source: RegistrationSource,
    account: AccountRecord,
    credential: AccountPasswordCredentialRecord,
  ) {
    return runSqliteTransaction(this.db, () => {
      const verified =
        source.kind === "self"
          ? source.verified
          : source.email && { email: source.email, at: source.usedAt };
      if (
        verified &&
        this.db
          .prepare("SELECT 1 FROM account_verified_emails WHERE email=?")
          .get(verified.email)
      )
        return "unavailable" as const;
      if (
        this.db
          .prepare(
            "SELECT 1 FROM accounts WHERE login_name_normalized=? OR account_id=?",
          )
          .get(account.loginNameNormalized, account.accountId)
      )
        return "taken" as const;
      if (this.nameTaken(account)) return "display_name_taken" as const;
      if (source.kind === "invite") {
        const { usedAt, inviteId } = source;
        const used = this.db
          .prepare(
            "UPDATE account_registration_invites SET used_at=? WHERE invite_id=? AND used_at IS NULL AND revoked_at IS NULL AND (expires_at IS NULL OR expires_at>?)",
          )
          .run(usedAt, inviteId, usedAt);
        if (!used.changes) return "unavailable" as const;
      }
      this.writeAccount(account);
      this.writePasswordCredential(credential);
      if (verified)
        this.db
          .prepare(
            "INSERT INTO account_verified_emails(account_id,email,verified_at) VALUES(?,?,?)",
          )
          .run(account.accountId, verified.email, verified.at);
      if (source.kind === "invite") {
        this.db
          .prepare(
            "UPDATE account_registration_invites SET redeemed_by_account_id=? WHERE invite_id=?",
          )
          .run(account.accountId, source.inviteId);
      }
      return "registered" as const;
    });
  }

  async claimInvite(inviteId: string, usedAt: string): Promise<boolean> {
    const result = runSqliteStorageOperation(() =>
      this.db
        .prepare(
          "UPDATE account_invites SET used_at = ? WHERE invite_id = ? AND used_at IS NULL AND revoked_at IS NULL AND expires_at > ?",
        )
        .run(usedAt, inviteId, usedAt),
    );
    return Number(result.changes) === 1;
  }

  async saveResetToken(resetToken: AccountResetTokenRecord): Promise<void> {
    runSqliteStorageOperation(() =>
      this.db
        .prepare(
          `INSERT INTO account_reset_tokens (
        reset_id, reset_token_hash, target_account_id, created_by_account_id,
        created_at, expires_at, used_at, revoked_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT(reset_id) DO UPDATE SET
        reset_token_hash = excluded.reset_token_hash,
        expires_at = excluded.expires_at,
        used_at = excluded.used_at,
        revoked_at = excluded.revoked_at`,
        )
        .run(
          resetToken.resetId,
          resetToken.resetTokenHash,
          resetToken.targetAccountId,
          resetToken.createdByAccountId ?? null,
          resetToken.createdAt,
          resetToken.expiresAt,
          resetToken.usedAt ?? null,
          resetToken.revokedAt ?? null,
        ),
    );
  }

  async loadResetTokenByHash(
    resetTokenHash: string,
  ): Promise<AccountResetTokenRecord | undefined> {
    const row = this.db
      .prepare("SELECT * FROM account_reset_tokens WHERE reset_token_hash = ?")
      .get(resetTokenHash) as AccountResetTokenRow | undefined;
    return row ? resetTokenFromRow(row) : undefined;
  }

  async verifiedEmail(id: string) {
    return this.db
      .prepare("SELECT email FROM account_verified_emails WHERE account_id=?")
      .get(id)?.email as string | undefined;
  }
  async emailOwner(email: string) {
    return this.db
      .prepare("SELECT account_id FROM account_verified_emails WHERE email=?")
      .get(email)?.account_id as string | undefined;
  }
  async verifyEmail(id: string, version: number, email: string, now: string) {
    return runSqliteStorageOperation(
      () =>
        Number(
          this.db
            .prepare(
              "INSERT INTO account_verified_emails(account_id,email,verified_at) SELECT account_id,?,? FROM accounts WHERE account_id=? AND status='active' AND credential_version=? ON CONFLICT DO NOTHING",
            )
            .run(email, now, id, version).changes,
        ) === 1,
    );
  }
  async rotatePassword(
    account: AccountRecord,
    credential: AccountPasswordCredentialRecord,
    now: string,
    resetId?: string,
  ) {
    const id = account.accountId;
    return runSqliteTransaction(this.db, () => {
      if (
        !this.db
          .prepare(
            "SELECT 1 FROM accounts WHERE account_id=? AND status='active' AND credential_version=?",
          )
          .get(id, account.credentialVersion)
      )
        return false;
      if (
        resetId &&
        !this.db
          .prepare(
            "UPDATE account_reset_tokens SET used_at=? WHERE reset_id=? AND target_account_id=? AND used_at IS NULL AND revoked_at IS NULL AND expires_at>?",
          )
          .run(now, resetId, id, now).changes
      )
        return false;
      this.db
        .prepare(
          "UPDATE account_reset_tokens SET revoked_at=? WHERE target_account_id=? AND revoked_at IS NULL AND used_at IS NULL",
        )
        .run(now, id);
      this.writePasswordCredential(credential);
      this.db
        .prepare(
          "UPDATE accounts SET credential_version=credential_version+1,updated_at=? WHERE account_id=?",
        )
        .run(now, id);
      return true;
    });
  }

  async deleteAccountPrivateData(account: AccountRecord): Promise<void> {
    runSqliteTransaction(this.db, () => this.eraseAccount(account));
  }
  private eraseAccount(account: AccountRecord) {
    this.db
      .prepare("DELETE FROM account_verified_emails WHERE account_id=?")
      .run(account.accountId);
    this.db
      .prepare("DELETE FROM account_series_results WHERE account_id = ?")
      .run(account.accountId);
    this.db
      .prepare("DELETE FROM account_game_results WHERE account_id = ?")
      .run(account.accountId);
    this.db
      .prepare("DELETE FROM account_match_participants WHERE account_id = ?")
      .run(account.accountId);
    this.db
      .prepare("DELETE FROM account_decks WHERE owner_account_id = ?")
      .run(account.accountId);
    this.db
      .prepare(
        "DELETE FROM account_match_start_preferences WHERE account_id = ?",
      )
      .run(account.accountId);
    this.db
      .prepare("DELETE FROM account_ui_preferences WHERE account_id = ?")
      .run(account.accountId);
    this.db
      .prepare(
        "DELETE FROM account_registration_invites WHERE created_by_account_id = ? OR redeemed_by_account_id = ?",
      )
      .run(account.accountId, account.accountId);
    this.db
      .prepare(
        "DELETE FROM account_invites WHERE target_account_id = ? OR created_by_account_id = ?",
      )
      .run(account.accountId, account.accountId);
    this.db
      .prepare(
        "DELETE FROM account_reset_tokens WHERE target_account_id = ? OR created_by_account_id = ?",
      )
      .run(account.accountId, account.accountId);
    this.db
      .prepare("DELETE FROM account_sessions WHERE account_id = ?")
      .run(account.accountId);
    this.db
      .prepare("DELETE FROM account_credentials WHERE account_id = ?")
      .run(account.accountId);
    this.db
      .prepare("DELETE FROM account_password_credentials WHERE account_id = ?")
      .run(account.accountId);
    this.db
      .prepare(
        `UPDATE accounts SET login_name = ?, login_name_normalized = ?, display_name = ?, status = ?,
          credential_version = ?, updated_at = ?, deleted_at = ? WHERE account_id = ?`,
      )
      .run(
        account.loginName,
        account.loginNameNormalized,
        account.displayName,
        account.status,
        account.credentialVersion,
        account.updatedAt,
        account.deletedAt ?? account.updatedAt,
        account.accountId,
      );
  }

  close(): void {
    this.db.close();
  }
}

export class AccountSessionService {
  private readonly tokenSalt: string;
  private readonly now: () => string;
  private readonly maxSessionAgeDays: number;

  constructor(
    private readonly storage: AccountStorage = new InMemoryAccountStorage(),
    options: {
      tokenSalt?: string;
      now?: () => string;
      maxSessionAgeDays?: number;
    } = {},
  ) {
    this.tokenSalt =
      options.tokenSalt ??
      envValue(process.env, "NETGRID_ACCOUNT_TOKEN_SALT") ??
      envValue(process.env, "NETGRID_TOKEN_SALT") ??
      LOCAL_DEFAULT_TOKEN_SALT;
    this.now = options.now ?? (() => new Date().toISOString());
    this.maxSessionAgeDays =
      options.maxSessionAgeDays ?? ACCOUNT_SESSION_MAX_AGE_DAYS;
  }

  hashSessionToken(sessionToken: string): string {
    return this.hashSecret("session", sessionToken);
  }

  hashCsrfToken(csrfToken: string): string {
    return this.hashSecret("csrf", csrfToken);
  }

  async createAccount(input: CreateAccountInput): Promise<AccountSelfView> {
    const account = await this.prepareAccount(input);
    await this.storage.saveAccount(account);
    return accountSelfView(account);
  }

  async prepareAccount(input: CreateAccountInput): Promise<AccountRecord> {
    const now = this.now();
    const accountId = input.accountId ?? randomId("acct");
    const loginName = normalizeLoginName(input.loginName ?? accountId);
    validateLoginName(loginName);
    const displayName = normalizeDisplayName(input.displayName);
    if (await this.storage.loadAccount(accountId))
      throw new Error("account_exists");
    if (
      await this.storage.loadAccountByLoginNameNormalized(loginName.normalized)
    )
      throw new Error("login_name_unavailable");
    const account: AccountRecord = {
      accountId,
      loginName: loginName.display,
      loginNameNormalized: loginName.normalized,
      displayName,
      status: input.status ?? "active",
      role: input.role ?? "user",
      credentialVersion: 1,
      createdAt: now,
      updatedAt: now,
    };
    return account;
  }

  async saveCredential(
    input: Omit<AccountCredentialRecord, "createdAt"> & { createdAt?: string },
  ): Promise<AccountCredentialRecord> {
    const credential: AccountCredentialRecord = {
      credentialId: input.credentialId,
      accountId: input.accountId,
      publicKey: input.publicKey,
      signCount: input.signCount,
      createdAt: input.createdAt ?? this.now(),
      ...(input.label ? { label: input.label } : {}),
      ...(input.lastUsedAt ? { lastUsedAt: input.lastUsedAt } : {}),
      ...(input.revokedAt ? { revokedAt: input.revokedAt } : {}),
    };
    await this.storage.saveCredential(credential);
    return clone(credential);
  }

  async createSession(
    input: CreateAccountSessionInput,
  ): Promise<CreateAccountSessionResult> {
    const account = await this.storage.loadAccount(input.accountId);
    if (!account || account.status !== "active")
      throw new Error("account_unavailable");
    const now = this.now();
    const sessionToken =
      input.sessionToken ?? randomBytes(32).toString("base64url");
    const csrfToken = input.csrfToken ?? this.csrfTokenForSession(sessionToken);
    const session: AccountSessionRecord = {
      sessionId: randomId("acct_sess"),
      accountId: input.accountId,
      sessionTokenHash: this.hashSessionToken(sessionToken),
      csrfTokenHash: this.hashCsrfToken(csrfToken),
      credentialVersion: account.credentialVersion,
      authStrength: input.authStrength ?? "password",
      createdAt: now,
      lastSeenAt: now,
      expiresAt: input.expiresAt ?? this.expiresAt(now),
      ...(input.deviceLabel ? { deviceLabel: input.deviceLabel } : {}),
    };
    await this.storage.saveSession(session, input.replaceOthers);
    return {
      sessionToken,
      csrfToken,
      session: accountSessionSelfView(session),
    };
  }

  async isSessionActive(sessionId: string): Promise<boolean> {
    const session = await this.storage.loadSession(sessionId);
    if (
      !session ||
      session.revokedAt ||
      !(Date.parse(session.expiresAt) > Date.parse(this.now()))
    )
      return false;
    const account = await this.storage.loadAccount(session.accountId);
    return (
      account?.status === "active" &&
      account.credentialVersion === session.credentialVersion
    );
  }

  async authenticateSessionToken(
    sessionToken: string,
  ): Promise<AccountSessionAuthResult> {
    const session = await this.storage.loadSessionByTokenHash(
      this.hashSessionToken(sessionToken),
    );
    if (!session) return { ok: false, errorCode: "invalid_session" };
    if (session.revokedAt) return { ok: false, errorCode: "session_revoked" };
    const now = this.now();
    if (Date.parse(session.expiresAt) <= Date.parse(now))
      return { ok: false, errorCode: "session_expired" };
    const account = await this.storage.loadAccount(session.accountId);
    if (
      !account ||
      account.status !== "active" ||
      session.credentialVersion !== account.credentialVersion
    ) {
      return { ok: false, errorCode: "account_unavailable" };
    }
    // nginx authenticates every proxied request, including images. Persist
    // activity at most once per interval so these checks stay read-only.
    const currentSession = lastSeenIsCurrent(session.lastSeenAt, now)
      ? session
      : { ...session, lastSeenAt: now };
    if (currentSession !== session)
      await this.storage.saveSession(currentSession);
    return {
      ok: true,
      account: accountSelfView(account),
      session: accountSessionSelfView(currentSession),
    };
  }

  async verifyCsrfToken(
    sessionToken: string,
    csrfToken: string,
  ): Promise<boolean> {
    const session = await this.storage.loadSessionByTokenHash(
      this.hashSessionToken(sessionToken),
    );
    if (!session || session.revokedAt) return false;
    const authenticated = await this.authenticateSessionToken(sessionToken);
    if (!authenticated.ok) return false;
    return safeEqual(session.csrfTokenHash, this.hashCsrfToken(csrfToken));
  }

  async restoreCsrfToken(sessionToken: string): Promise<string | undefined> {
    const authenticated = await this.authenticateSessionToken(sessionToken);
    if (!authenticated.ok) return undefined;
    const session = await this.storage.loadSession(
      authenticated.session.sessionId,
    );
    if (!session || session.revokedAt) return undefined;
    const csrfToken = this.csrfTokenForSession(sessionToken);
    const csrfTokenHash = this.hashCsrfToken(csrfToken);
    // The token is derived from the session, so only a differing hash is new.
    if (session.csrfTokenHash !== csrfTokenHash)
      await this.storage.saveSession({ ...session, csrfTokenHash });
    return csrfToken;
  }

  async revokeSessionByToken(sessionToken: string): Promise<boolean> {
    const session = await this.storage.loadSessionByTokenHash(
      this.hashSessionToken(sessionToken),
    );
    if (!session) return false;
    await this.storage.saveSession({
      ...session,
      revokedAt: session.revokedAt ?? this.now(),
    });
    return true;
  }

  async revokeSession(sessionId: string): Promise<boolean> {
    const session = await this.storage.loadSession(sessionId);
    if (!session) return false;
    await this.storage.saveSession({
      ...session,
      revokedAt: session.revokedAt ?? this.now(),
    });
    return true;
  }

  async revokeAllAccountSessions(
    accountId: string,
    exceptSessionId?: string,
  ): Promise<number> {
    const sessions = await this.storage.listSessionsForAccount(accountId);
    let revoked = 0;
    const now = this.now();
    for (const session of sessions) {
      if (session.revokedAt || session.sessionId === exceptSessionId) continue;
      await this.storage.saveSession({ ...session, revokedAt: now });
      revoked += 1;
    }
    return revoked;
  }

  async listAccountSessions(
    accountId: string,
  ): Promise<AccountSessionSelfView[]> {
    return (await this.storage.listSessionsForAccount(accountId)).map(
      accountSessionSelfView,
    );
  }

  async exportAccount(
    accountId: string,
  ): Promise<
    { account: AccountSelfView; sessions: AccountSessionSelfView[] } | undefined
  > {
    const account = await this.storage.loadAccount(accountId);
    if (!account || account.status === "deleted") return undefined;
    return {
      account: accountSelfView(account),
      sessions: await this.listAccountSessions(accountId),
    };
  }

  private hashSecret(purpose: "session" | "csrf", value: string): string {
    return `sha256:${createHmac("sha256", this.tokenSalt).update(`account-${purpose}:${value}`).digest("hex")}`;
  }

  private csrfTokenForSession(sessionToken: string): string {
    return createHmac("sha256", this.tokenSalt)
      .update(`account-csrf-token:${sessionToken}`)
      .digest("base64url");
  }

  hashOneTimeToken(
    purpose: "invite" | "reset" | "email",
    value: string,
  ): string {
    return `sha256:${createHmac("sha256", this.tokenSalt).update(`account-${purpose}:${value}`).digest("hex")}`;
  }

  private expiresAt(now: string): string {
    return new Date(
      Date.parse(now) + this.maxSessionAgeDays * 24 * 60 * 60 * 1000,
    ).toISOString();
  }
}

type AccountRow = {
  account_id: string;
  login_name: string;
  login_name_normalized: string;
  display_name: string;
  status: AccountStatus;
  role: AccountRole;
  credential_version: number;
  created_at: string;
  updated_at: string;
  deleted_at: string | null;
};

type AccountPasswordCredentialRow = {
  account_id: string;
  algorithm: "scrypt";
  parameters_version: number;
  salt: string;
  password_hash: string;
  key_length: number;
  cost: number;
  block_size: number;
  parallelization: number;
  max_memory: number;
  changed_at: string;
  must_change: number;
};

type AccountCredentialRow = {
  credential_id: string;
  account_id: string;
  public_key: string;
  sign_count: number;
  label: string | null;
  created_at: string;
  last_used_at: string | null;
  revoked_at: string | null;
};

type AccountSessionRow = {
  session_id: string;
  account_id: string;
  session_token_hash: string;
  csrf_token_hash: string;
  credential_version: number;
  auth_strength: AccountAuthStrength;
  created_at: string;
  last_seen_at: string;
  expires_at: string;
  revoked_at: string | null;
  device_label: string | null;
};

type AccountInviteRow = {
  invite_id: string;
  invite_token_hash: string;
  target_account_id: string | null;
  created_by_account_id: string | null;
  created_at: string;
  expires_at: string | null;
  used_at: string | null;
  revoked_at: string | null;
};

type AccountResetTokenRow = {
  reset_id: string;
  reset_token_hash: string;
  target_account_id: string;
  created_by_account_id: string | null;
  created_at: string;
  expires_at: string;
  used_at: string | null;
  revoked_at: string | null;
};

function accountFromRow(row: AccountRow): AccountRecord {
  return {
    accountId: row.account_id,
    loginName: row.login_name,
    loginNameNormalized: row.login_name_normalized,
    displayName: row.display_name,
    status: row.status,
    role: row.role,
    credentialVersion: Number(row.credential_version),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    ...(row.deleted_at ? { deletedAt: row.deleted_at } : {}),
  };
}

function passwordCredentialFromRow(
  row: AccountPasswordCredentialRow,
): AccountPasswordCredentialRecord {
  return {
    accountId: row.account_id,
    algorithm: row.algorithm,
    parametersVersion: Number(row.parameters_version),
    salt: row.salt,
    passwordHash: row.password_hash,
    keyLength: Number(row.key_length),
    cost: Number(row.cost),
    blockSize: Number(row.block_size),
    parallelization: Number(row.parallelization),
    maxMemory: Number(row.max_memory),
    changedAt: row.changed_at,
    mustChange: row.must_change === 1,
  };
}

function credentialFromRow(row: AccountCredentialRow): AccountCredentialRecord {
  return {
    credentialId: row.credential_id,
    accountId: row.account_id,
    publicKey: row.public_key,
    signCount: Number(row.sign_count),
    createdAt: row.created_at,
    ...(row.label ? { label: row.label } : {}),
    ...(row.last_used_at ? { lastUsedAt: row.last_used_at } : {}),
    ...(row.revoked_at ? { revokedAt: row.revoked_at } : {}),
  };
}

function sessionFromRow(row: AccountSessionRow): AccountSessionRecord {
  return {
    sessionId: row.session_id,
    accountId: row.account_id,
    sessionTokenHash: row.session_token_hash,
    csrfTokenHash: row.csrf_token_hash,
    credentialVersion: Number(row.credential_version),
    authStrength: row.auth_strength,
    createdAt: row.created_at,
    lastSeenAt: row.last_seen_at,
    expiresAt: row.expires_at,
    ...(row.revoked_at ? { revokedAt: row.revoked_at } : {}),
    ...(row.device_label ? { deviceLabel: row.device_label } : {}),
  };
}

function inviteFromRow(row: AccountInviteRow): AccountInviteRecord {
  return {
    inviteId: row.invite_id,
    inviteTokenHash: row.invite_token_hash,
    ...(row.target_account_id
      ? { targetAccountId: row.target_account_id }
      : {}),
    createdAt: row.created_at,
    expiresAt: row.expires_at,
    ...(row.created_by_account_id
      ? { createdByAccountId: row.created_by_account_id }
      : {}),
    ...(row.used_at ? { usedAt: row.used_at } : {}),
    ...(row.revoked_at ? { revokedAt: row.revoked_at } : {}),
  };
}

function resetTokenFromRow(row: AccountResetTokenRow): AccountResetTokenRecord {
  return {
    resetId: row.reset_id,
    resetTokenHash: row.reset_token_hash,
    targetAccountId: row.target_account_id,
    createdAt: row.created_at,
    expiresAt: row.expires_at,
    ...(row.created_by_account_id
      ? { createdByAccountId: row.created_by_account_id }
      : {}),
    ...(row.used_at ? { usedAt: row.used_at } : {}),
    ...(row.revoked_at ? { revokedAt: row.revoked_at } : {}),
  };
}

function accountSelfView(account: AccountRecord): AccountSelfView {
  return {
    accountId: account.accountId,
    loginName: account.loginName,
    displayName: account.displayName,
    status: account.status,
    role: account.role,
    createdAt: account.createdAt,
    updatedAt: account.updatedAt,
  };
}

function lastSeenIsCurrent(lastSeenAt: string, now: string): boolean {
  const elapsedMs = Date.parse(now) - Date.parse(lastSeenAt);
  return elapsedMs >= 0 && elapsedMs < ACCOUNT_SESSION_LAST_SEEN_INTERVAL_MS;
}

function accountSessionSelfView(
  session: AccountSessionRecord,
): AccountSessionSelfView {
  return {
    sessionId: session.sessionId,
    accountId: session.accountId,
    credentialVersion: session.credentialVersion,
    authStrength: session.authStrength,
    createdAt: session.createdAt,
    lastSeenAt: session.lastSeenAt,
    expiresAt: session.expiresAt,
    ...(session.revokedAt ? { revokedAt: session.revokedAt } : {}),
    ...(session.deviceLabel ? { deviceLabel: session.deviceLabel } : {}),
  };
}

export function normalizeLoginName(value: string): {
  display: string;
  normalized: string;
} {
  const display = value.trim().normalize("NFKC");
  return { display, normalized: display.toLocaleLowerCase("en-US") };
}

export function validateLoginName(value: {
  display: string;
  normalized: string;
}): void {
  const length = Array.from(value.display).length;
  if (length < 3 || length > 32 || !/^[\p{L}\p{N}._-]+$/u.test(value.display))
    throw new Error("login_name_invalid");
}

export function validateDisplayName(value: string): void {
  normalizeDisplayName(value);
}

function randomId(prefix: string): string {
  return `${prefix}_${randomBytes(12).toString("hex")}`;
}

function safeEqual(left: string, right: string): boolean {
  const leftBuffer = Buffer.from(left);
  const rightBuffer = Buffer.from(right);
  return (
    leftBuffer.length === rightBuffer.length &&
    timingSafeEqual(leftBuffer, rightBuffer)
  );
}

function isAccountAccessMode(value: unknown): value is AccountAccessMode {
  return value === "invite_only" || value === "simple" || value === "protected";
}

function sameStrings(
  left: readonly string[],
  right: readonly string[],
): boolean {
  return (
    left.length === right.length &&
    left.every((value, index) => value === right[index])
  );
}

function clone<T>(value: T): T {
  return structuredClone(value) as T;
}
