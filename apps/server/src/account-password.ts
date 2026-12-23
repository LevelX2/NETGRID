import { AccountEmail } from "./account-email";
import type { AccountMailer, AccountMailConfig } from "./invitation-mail";
import { randomBytes, scrypt, timingSafeEqual } from "node:crypto";
import type {
  AccountInviteRecord,
  ManageInvitation,
  AccountAccessMode,
  AccountPasswordCredentialRecord,
  AccountResetTokenRecord,
  AccountRole,
  AccountSelfView,
  AccountSessionAuthResult,
  AccountStorage,
  CreateAccountSessionResult,
} from "./account-session";
import {
  AccountSessionService,
  anonymizedAccount,
  normalizeLoginName,
  validateLoginName,
} from "./account-session";

export const ACCOUNT_PASSWORD_MIN_LENGTH = 15;
export const ACCOUNT_PASSWORD_MAX_LENGTH = 256;
export const ACCOUNT_PASSWORD_PARAMETERS_VERSION = 1;

export type AccountPasswordKdfParameters = {
  keyLength: number;
  cost: number;
  blockSize: number;
  parallelization: number;
  maxMemory: number;
};

export const DEFAULT_ACCOUNT_PASSWORD_KDF: AccountPasswordKdfParameters = {
  keyLength: 64,
  cost: 131_072,
  blockSize: 8,
  parallelization: 1,
  maxMemory: 192 * 1024 * 1024,
};

export const TEST_ACCOUNT_PASSWORD_KDF: AccountPasswordKdfParameters = {
  keyLength: 32,
  cost: 1_024,
  blockSize: 8,
  parallelization: 1,
  maxMemory: 4 * 1024 * 1024,
};

export type AccountPasswordLoginResult =
  | { ok: true; account: AccountSelfView; session: CreateAccountSessionResult }
  | { ok: false; errorCode: "invalid_credentials" };

export type AccountInvitePublicView = {
  loginName?: string;
  displayName?: string;
  expiresAt: string | null;
};

export type AccountAccessPolicyView = {
  mode: AccountAccessMode;
  source: "configured_default" | "persisted";
};

export type LocalAccountProfileView = {
  accountId: string;
  displayName: string;
};

export function accountAccessModeFromEnvironment(
  env: NodeJS.ProcessEnv = process.env,
): AccountAccessMode {
  const value = env.NETGRID_ACCOUNT_ACCESS_MODE?.trim();
  if (!value) return "invite_only";
  if (value === "invite_only" || value === "simple" || value === "protected")
    return value;
  throw new Error("account_access_mode_invalid");
}

export class AccountAuthService {
  readonly sessions: AccountSessionService;
  private readonly now: () => string;
  private readonly passwordKdf: AccountPasswordKdfParameters;
  private readonly defaultAccessMode: AccountAccessMode;

  constructor(
    private readonly storage: AccountStorage,
    options: {
      tokenSalt?: string;
      now?: () => string;
      maxSessionAgeDays?: number;
      passwordKdf?: AccountPasswordKdfParameters;
      defaultAccessMode?: AccountAccessMode;
    } = {},
  ) {
    this.now = options.now ?? (() => new Date().toISOString());
    this.passwordKdf = options.passwordKdf ?? DEFAULT_ACCOUNT_PASSWORD_KDF;
    this.defaultAccessMode = options.defaultAccessMode ?? "invite_only";
    this.sessions = new AccountSessionService(storage, {
      ...(options.tokenSalt ? { tokenSalt: options.tokenSalt } : {}),
      now: this.now,
      ...(options.maxSessionAgeDays
        ? { maxSessionAgeDays: options.maxSessionAgeDays }
        : {}),
    });
  }

  email?: AccountEmail;

  enableEmail(
    mailer: AccountMailer,
    mode: AccountMailConfig["mode"] = "required",
  ) {
    this.email = new AccountEmail(
      this.storage,
      mode,
      mailer,
      (token) => this.sessions.hashOneTimeToken("email", token),
      () => Date.parse(this.now()),
    );
  }

  verifiedEmail(id: string) {
    return this.storage.verifiedEmail(id);
  }

  async requestBinding(id: string, password: string, email: string) {
    const account = await this.storage.loadAccount(id);
    const credential = await this.storage.loadPasswordCredential(id);
    if (
      !this.email ||
      account?.status !== "active" ||
      !credential ||
      !password ||
      password.length > 512 ||
      !(await verifyPasswordCredential(password, credential)).ok
    )
      return false;
    const mail = this.email;
    setImmediate(() => {
      void mail
        .bind(id, account.credentialVersion, email)
        .catch(() => console.error("account_email_binding_failed"));
    });
    return true;
  }

  async requestRecovery(email: string) {
    await this.email?.recover(email, async (id) => {
      const account = await this.storage.loadAccount(id);
      if (account?.status !== "active") return;
      return (
        await this.createResetToken({
          loginName: account.loginName,
          expectedAccountId: id,
          expiresInHours: 1,
        })
      )?.resetToken;
    });
  }

  async accessPolicy(): Promise<AccountAccessPolicyView> {
    const persisted = await this.storage.loadAccessMode();
    return persisted
      ? { mode: persisted, source: "persisted" }
      : { mode: this.defaultAccessMode, source: "configured_default" };
  }

  async listLocalProfiles(): Promise<LocalAccountProfileView[]> {
    if ((await this.accessPolicy()).mode !== "simple")
      throw new Error("account_profile_selection_disabled");
    return (await this.storage.listAccounts())
      .filter((account) => account.status === "active")
      .map((account) => ({
        accountId: account.accountId,
        displayName: account.displayName,
      }));
  }

  async listAccountsForMaintenance(): Promise<AccountSelfView[]> {
    return (await this.storage.listAccounts())
      .filter((account) => account.status !== "deleted")
      .map(accountSelfView);
  }

  listBetaAdministrationAccounts(adminId: string) {
    return this.storage.listBetaAdministrationAccounts(adminId, this.now());
  }

  endBetaAccountSessions(adminId: string, accountId: string) {
    return this.storage.mutateBetaAdministrationAccount(
      adminId,
      accountId,
      "end_sessions",
      this.now(),
    );
  }

  setBetaAccountBlocked(adminId: string, accountId: string, blocked: boolean) {
    return this.storage.mutateBetaAdministrationAccount(
      adminId,
      accountId,
      blocked ? "block" : "unblock",
      this.now(),
    );
  }

  async registerLocalProfile(input: {
    displayName: string;
    deviceLabel?: string;
  }): Promise<{
    account: AccountSelfView;
    session: CreateAccountSessionResult;
  }> {
    if ((await this.accessPolicy()).mode !== "simple")
      throw new Error("account_simple_registration_disabled");
    const account = await this.sessions.createAccount({
      loginName: `local_${randomBytes(12).toString("hex")}`,
      displayName: input.displayName,
      role: "user",
    });
    const session = await this.sessions.createSession({
      accountId: account.accountId,
      authStrength: "local_profile",
      ...(input.deviceLabel ? { deviceLabel: input.deviceLabel } : {}),
    });
    return { account, session };
  }

  async selectLocalProfile(input: {
    accountId: string;
    deviceLabel?: string;
  }): Promise<
    | {
        account: AccountSelfView;
        session: CreateAccountSessionResult;
      }
    | undefined
  > {
    if ((await this.accessPolicy()).mode !== "simple")
      throw new Error("account_profile_selection_disabled");
    const account = await this.storage.loadAccount(input.accountId);
    if (!account || account.status !== "active") return undefined;
    const session = await this.sessions.createSession({
      accountId: account.accountId,
      authStrength: "local_profile",
      ...(input.deviceLabel ? { deviceLabel: input.deviceLabel } : {}),
    });
    return { account: accountSelfView(account), session };
  }

  private async preparePlayer(
    input: { loginName?: string; displayName?: string; password: string },
    changedAt: string,
  ) {
    const name = normalizeLoginName(input.loginName ?? "");
    validateLoginName(name);
    validateNewAccountPassword(input.password, name.display);
    const account = await this.sessions.prepareAccount({
      loginName: name.display,
      displayName:
        input.displayName === undefined ? name.display : input.displayName,
      role: "user",
    });
    const credential = await createPasswordCredential({
      accountId: account.accountId,
      password: input.password,
      changedAt,
      parameters: this.passwordKdf,
    });
    return { account, credential };
  }

  /** Returns undefined when the given proof of an address is not usable. */
  async registerBetaPlayer(
    input: {
      loginName?: string;
      displayName?: string;
      password: string;
      verificationToken?: string;
    },
    registrationAllowed: () => boolean,
  ) {
    const { verificationToken: token } = input;
    const verified = () =>
      token === undefined ? undefined : this.email?.registrationProof(token);
    const proof = verified();
    const closed = () =>
      !registrationAllowed() ||
      (token === undefined && this.email?.mode === "required");
    if ((await this.accessPolicy()).mode !== "invite_only" || closed())
      throw Error("beta_registration_closed");
    if (token !== undefined && (!proof || proof.inviteHash)) return undefined;
    const now = this.now();
    const { account, credential } = await this.preparePlayer(input, now);
    // The operator may have closed registration while hashing the password.
    if (closed()) throw Error("beta_registration_closed");
    if (verified() !== proof) return undefined;
    const result = await this.storage.registerPlayer(
      {
        kind: "self",
        ...(proof ? { verified: { email: proof.email, at: now } } : {}),
      },
      account,
      credential,
    );
    if (proof && result === "unavailable") return undefined;
    if (result === "taken") throw Error("login_name_unavailable");
    if (result === "display_name_taken")
      throw Error("display_name_unavailable");
    if (result !== "registered") throw Error("beta_registration_failed");
    if (proof) this.email?.invalidateSelfRegistration(proof.email);
    const session = await this.sessions.createSession({
      accountId: account.accountId,
    });
    return { account: accountSelfView(account), session };
  }

  async registerProtectedAccount(input: {
    loginName: string;
    displayName: string;
    password: string;
    deviceLabel?: string;
  }): Promise<{
    account: AccountSelfView;
    session: CreateAccountSessionResult;
  }> {
    if ((await this.accessPolicy()).mode !== "protected")
      throw new Error("account_protected_registration_disabled");
    return this.createAccountWithPassword({ ...input, role: "user" });
  }

  async changeLocalAccessMode(input: {
    mode: "simple" | "protected";
    credentials?: Array<{ accountId: string; password: string }>;
  }): Promise<{ mode: "simple" | "protected"; sessionsRevoked: true }> {
    const current = await this.accessPolicy();
    if (current.mode === input.mode)
      throw new Error("account_access_mode_unchanged");
    const activeAccounts = (await this.storage.listAccounts()).filter(
      (account) => account.status === "active",
    );
    const expectedActiveAccountIds = activeAccounts
      .map((account) => account.accountId)
      .sort();
    const supplied = new Map(
      (input.credentials ?? []).map((entry) => [
        entry.accountId,
        entry.password,
      ]),
    );
    if (
      input.mode === "protected" &&
      (supplied.size !== activeAccounts.length ||
        activeAccounts.some((account) => !supplied.has(account.accountId)))
    )
      throw new Error("account_access_mode_credentials_incomplete");
    // Validate every profile before deriving or storing any credentials.
    if (input.mode === "protected") {
      for (const account of activeAccounts) {
        validateNewAccountPassword(
          supplied.get(account.accountId)!,
          account.loginName,
        );
      }
    }
    const changedAt = this.now();
    const credentials =
      input.mode === "protected"
        ? await Promise.all(
            activeAccounts.map(async (account) =>
              createPasswordCredential({
                accountId: account.accountId,
                password: supplied.get(account.accountId) ?? "",
                changedAt,
                parameters: this.passwordKdf,
              }),
            ),
          )
        : [];
    await this.storage.applyAccessModeChange({
      mode: input.mode,
      expectedActiveAccountIds,
      credentials,
      changedAt,
    });
    return { mode: input.mode, sessionsRevoked: true };
  }

  async resetProtectedAccountPassword(input: {
    accountId: string;
    newPassword: string;
  }): Promise<boolean> {
    if ((await this.accessPolicy()).mode !== "protected")
      throw new Error("account_password_reset_disabled");
    return this.replacePassword(input);
  }

  async bootstrapAdmin(input: {
    loginName: string;
    displayName: string;
    password: string;
    deviceLabel?: string;
  }): Promise<{
    account: AccountSelfView;
    session: CreateAccountSessionResult;
  }> {
    if ((await this.storage.countAccounts()) !== 0)
      throw new Error("account_bootstrap_closed");
    return this.createAccountWithPassword({ ...input, role: "admin" });
  }

  async createAccountWithPassword(input: {
    accountId?: string;
    loginName: string;
    displayName: string;
    password: string;
    role?: AccountRole;
    mustChange?: boolean;
    deviceLabel?: string;
  }): Promise<{
    account: AccountSelfView;
    session: CreateAccountSessionResult;
  }> {
    validateNewAccountPassword(input.password, input.loginName);
    const account = await this.sessions.createAccount({
      ...(input.accountId ? { accountId: input.accountId } : {}),
      loginName: input.loginName,
      displayName: input.displayName,
      role: input.role ?? "user",
    });
    const credential = await createPasswordCredential({
      accountId: account.accountId,
      password: input.password,
      changedAt: this.now(),
      parameters: this.passwordKdf,
      mustChange: input.mustChange === true,
    });
    await this.storage.savePasswordCredential(credential);
    const session = await this.sessions.createSession({
      accountId: account.accountId,
      ...(input.deviceLabel ? { deviceLabel: input.deviceLabel } : {}),
    });
    return { account, session };
  }

  async listRegistrationInvites(adminId: string) {
    return this.storage.listRegistrationInvites(adminId, this.now());
  }

  async manageRegistrationInvite(input: Omit<ManageInvitation, "now">) {
    return this.storage.manageRegistrationInvite({ ...input, now: this.now() });
  }

  async createInvite(input: {
    createdByAccountId: string;
    note?: string;
  }): Promise<{
    inviteId: string;
    inviteToken: string;
    invite: AccountInvitePublicView;
  }> {
    const note = input.note?.trim() ?? "";
    if (note.length > 160 || /[\u0000-\u001f\u007f]/u.test(note))
      throw Error("invite_note_invalid");
    const inviteToken = randomBytes(32).toString("base64url");
    const invite: AccountInviteRecord = {
      inviteId: randomId("acct_inv"),
      note,
      inviteTokenHash: this.sessions.hashOneTimeToken("invite", inviteToken),
      createdAt: this.now(),
      expiresAt: null,
      createdByAccountId: input.createdByAccountId,
    };
    await this.storage.saveInvite(invite);
    return {
      inviteId: invite.inviteId,
      inviteToken,
      invite: { expiresAt: null },
    };
  }

  async inspectInvite(
    inviteToken: string,
    createdByAccountId?: string,
  ): Promise<AccountInvitePublicView | undefined> {
    const invite = await this.storage.loadInviteByTokenHash(
      this.sessions.hashOneTimeToken("invite", inviteToken),
    );
    if (
      !invite ||
      !isOneTimeTokenUsable(invite, this.now()) ||
      (createdByAccountId !== undefined &&
        invite.createdByAccountId !== createdByAccountId)
    )
      return undefined;
    if (!invite.targetAccountId) return { expiresAt: invite.expiresAt };
    const account = await this.storage.loadAccount(invite.targetAccountId);
    if (!account || account.status !== "disabled") return undefined;
    return {
      loginName: account.loginName,
      displayName: account.displayName,
      expiresAt: invite.expiresAt,
    };
  }

  async acceptInvite(input: {
    inviteToken: string;
    verificationToken?: string;
    loginName?: string;
    displayName?: string;
    password: string;
    deviceLabel?: string;
  }): Promise<
    | {
        account: AccountSelfView;
        session: CreateAccountSessionResult;
      }
    | undefined
  > {
    const proof = this.email?.registrationProof(input.verificationToken ?? "");
    if (
      !proof &&
      (this.email?.mode === "required" || input.verificationToken !== undefined)
    )
      return undefined;
    // Proofs without an invitation belong to registerBetaPlayer.
    if (proof && !proof.inviteHash) return undefined;
    const invite = await this.storage.loadInviteByTokenHash(
      proof?.inviteHash
        ? proof.inviteHash
        : this.sessions.hashOneTimeToken("invite", input.inviteToken),
    );
    if (proof && invite?.targetAccountId) return undefined;
    const now = this.now();
    if (!invite || !isOneTimeTokenUsable(invite, now)) return undefined;
    if (!invite.targetAccountId) {
      const { account, credential } = await this.preparePlayer(input, now);
      // The operator may have changed the policy while hashing the password.
      if (
        proof
          ? this.email?.registrationProof(input.verificationToken ?? "") !==
            proof
          : this.email?.mode === "required"
      )
        return undefined;
      const result = await this.storage.registerPlayer(
        {
          kind: "invite",
          inviteId: invite.inviteId,
          usedAt: this.now(),
          ...(proof ? { email: proof.email } : {}),
        },
        account,
        credential,
      );
      if (result === "unavailable") return undefined;
      if (result === "taken") throw Error("login_name_unavailable");
      if (result === "display_name_taken")
        throw Error("display_name_unavailable");
      this.email?.invalidateRegistration(invite.inviteTokenHash);
      const session = await this.sessions.createSession({
        accountId: account.accountId,
        ...(input.deviceLabel ? { deviceLabel: input.deviceLabel } : {}),
      });
      return { account: accountSelfView(account), session };
    }
    const account = await this.storage.loadAccount(invite.targetAccountId);
    if (!account || account.status !== "disabled") return undefined;
    validateNewAccountPassword(input.password, account.loginName);
    const credential = await createPasswordCredential({
      accountId: account.accountId,
      password: input.password,
      changedAt: now,
      parameters: this.passwordKdf,
    });
    if (!(await this.storage.claimInvite(invite.inviteId, now)))
      return undefined;
    const activeAccount = {
      ...account,
      status: "active" as const,
      updatedAt: now,
    };
    await this.storage.savePasswordCredential(credential);
    await this.storage.saveAccount(activeAccount);
    const session = await this.sessions.createSession({
      accountId: activeAccount.accountId,
      ...(input.deviceLabel ? { deviceLabel: input.deviceLabel } : {}),
    });
    return { account: accountSelfView(activeAccount), session };
  }

  async createResetToken(input: {
    expectedAccountId?: string;
    loginName: string;
    createdByAccountId?: string;
    expiresInHours?: number;
  }): Promise<{ resetToken: string; expiresAt: string } | undefined> {
    const account = await this.storage.loadAccountByLoginNameNormalized(
      normalizeLoginName(input.loginName).normalized,
    );
    if (!account || account.status !== "active") return undefined;
    const now = this.now();
    if (
      input.expectedAccountId &&
      input.expectedAccountId !== account.accountId
    )
      return undefined;
    const resetToken = randomBytes(32).toString("base64url");
    const expiresAt = new Date(
      Date.parse(now) + clampHours(input.expiresInHours, 2) * 60 * 60 * 1000,
    ).toISOString();
    const record: AccountResetTokenRecord = {
      resetId: randomId("acct_reset"),
      resetTokenHash: this.sessions.hashOneTimeToken("reset", resetToken),
      targetAccountId: account.accountId,
      createdAt: now,
      expiresAt,
      ...(input.createdByAccountId
        ? { createdByAccountId: input.createdByAccountId }
        : {}),
    };
    await this.storage.saveResetToken(record);
    return { resetToken, expiresAt };
  }

  async acceptReset(input: {
    resetToken: string;
    newPassword: string;
  }): Promise<boolean> {
    const resetToken = await this.storage.loadResetTokenByHash(
      this.sessions.hashOneTimeToken("reset", input.resetToken),
    );
    const now = this.now();
    if (!resetToken || !isOneTimeTokenUsable(resetToken, now)) return false;
    const account = await this.storage.loadAccount(resetToken.targetAccountId);
    if (!account || account.status !== "active") return false;
    validateNewAccountPassword(input.newPassword, account.loginName);
    const credential = await createPasswordCredential({
      accountId: account.accountId,
      password: input.newPassword,
      changedAt: now,
      parameters: this.passwordKdf,
    });
    if (
      !(await this.storage.rotatePassword(
        account,
        credential,
        this.now(),
        resetToken.resetId,
      ))
    )
      return false;
    await this.endPasswordSessions(account.accountId);
    return true;
  }

  async login(input: {
    replaceOthers?: boolean;
    loginName: string;
    password: string;
    deviceLabel?: string;
  }): Promise<AccountPasswordLoginResult> {
    const normalized = normalizeLoginName(input.loginName);
    const account = await this.storage.loadAccountByLoginNameNormalized(
      normalized.normalized,
    );
    const credential = account
      ? await this.storage.loadPasswordCredential(account.accountId)
      : undefined;
    const verification = await verifyPasswordCredential(
      input.password,
      credential ?? dummyCredential(this.passwordKdf),
    );
    if (
      !account ||
      account.status !== "active" ||
      !credential ||
      !verification.ok
    )
      return { ok: false, errorCode: "invalid_credentials" };

    const current = await this.storage.loadAccount(account.accountId);
    if (
      current?.status !== "active" ||
      current.credentialVersion !== account.credentialVersion
    )
      return { ok: false, errorCode: "invalid_credentials" };
    if (verification.needsRehash) {
      await this.storage.savePasswordCredential(
        await createPasswordCredential({
          accountId: account.accountId,
          password: input.password,
          changedAt: this.now(),
          parameters: this.passwordKdf,
          mustChange: credential.mustChange,
        }),
      );
    }
    const session = await this.sessions.createSession({
      accountId: account.accountId,
      replaceOthers: input.replaceOthers === true,
      ...(input.deviceLabel ? { deviceLabel: input.deviceLabel } : {}),
    });
    return { ok: true, account: accountSelfView(account), session };
  }

  async changePassword(input: {
    accountId: string;
    currentPassword: string;
    newPassword: string;
  }): Promise<boolean> {
    const account = await this.storage.loadAccount(input.accountId);
    const credential = account
      ? await this.storage.loadPasswordCredential(account.accountId)
      : undefined;
    if (
      !account ||
      account.status !== "active" ||
      !credential ||
      !(await verifyPasswordCredential(input.currentPassword, credential)).ok
    )
      return false;
    validateNewAccountPassword(input.newPassword, account.loginName);
    const changed = await createPasswordCredential({
      accountId: account.accountId,
      password: input.newPassword,
      changedAt: this.now(),
      parameters: this.passwordKdf,
      mustChange: false,
    });
    if (!(await this.storage.rotatePassword(account, changed, this.now())))
      return false;
    await this.endPasswordSessions(account.accountId);
    return true;
  }

  async replacePassword(input: {
    accountId: string;
    newPassword: string;
    mustChange?: boolean;
  }): Promise<boolean> {
    const account = await this.storage.loadAccount(input.accountId);
    if (!account || account.status !== "active") return false;
    validateNewAccountPassword(input.newPassword, account.loginName);
    const now = this.now();
    const credential = await createPasswordCredential({
      accountId: account.accountId,
      password: input.newPassword,
      changedAt: now,
      parameters: this.passwordKdf,
      mustChange: input.mustChange === true,
    });
    if (!(await this.storage.rotatePassword(account, credential, this.now())))
      return false;
    await this.endPasswordSessions(account.accountId);
    return true;
  }

  private async endPasswordSessions(id: string) {
    await this.sessions.revokeAllAccountSessions(id);
    void this.email
      ?.passwordChanged(id)
      .catch(() => console.error("account_password_notification_failed"));
  }

  async authenticateSession(
    sessionToken: string,
  ): Promise<AccountSessionAuthResult> {
    return this.sessions.authenticateSessionToken(sessionToken);
  }

  async verifyCsrf(sessionToken: string, csrfToken: string): Promise<boolean> {
    return this.sessions.verifyCsrfToken(sessionToken, csrfToken);
  }

  private readonly maintenanceConfirmations = new Map<string, number>();

  async confirmMaintenance(token: string, password: string): Promise<boolean> {
    const auth = await this.authenticateSession(token);
    if (
      !auth.ok ||
      auth.account.role !== "admin" ||
      auth.session.authStrength !== "password"
    )
      return false;
    const id = auth.session.sessionId;
    this.maintenanceConfirmations.delete(id);
    const credential = await this.storage.loadPasswordCredential(
      auth.account.accountId,
    );
    if (
      !credential ||
      !password ||
      password.length > 512 ||
      !(await verifyPasswordCredential(password, credential)).ok
    )
      return false;
    if (!(await this.sessions.isSessionActive(id))) return false;
    const now = Date.parse(this.now());
    for (const [key, until] of this.maintenanceConfirmations)
      if (until <= now) this.maintenanceConfirmations.delete(key);
    this.maintenanceConfirmations.set(id, now + 60_000);
    return true;
  }

  consumeMaintenanceConfirmation(sessionId: string): boolean {
    const until = this.maintenanceConfirmations.get(sessionId);
    this.maintenanceConfirmations.delete(sessionId);
    return until !== undefined && until > Date.parse(this.now());
  }

  async exportAccount(accountId: string) {
    const data = await this.sessions.exportAccount(accountId);
    const email = await this.storage.verifiedEmail(accountId);
    return data && email ? { ...data, verifiedEmail: email } : data;
  }

  async deleteAccount(input: {
    accountId: string;
    currentPassword: string;
  }): Promise<boolean> {
    const account = await this.storage.loadAccount(input.accountId);
    const credential = account
      ? await this.storage.loadPasswordCredential(account.accountId)
      : undefined;
    if (
      !account ||
      account.status !== "active" ||
      !credential ||
      !(await verifyPasswordCredential(input.currentPassword, credential)).ok
    )
      return false;
    const now = this.now();
    await this.storage.deleteAccountPrivateData(
      anonymizedAccount(account, now),
    );
    return true;
  }

  close(): void {
    this.email?.close();
    this.storage.close?.();
  }
}

export function validateNewAccountPassword(
  password: string,
  loginName?: string,
): string {
  const normalizedPassword = password.normalize("NFC");
  const length = Array.from(normalizedPassword).length;
  if (length < ACCOUNT_PASSWORD_MIN_LENGTH)
    throw new Error("account_password_too_short");
  if (length > ACCOUNT_PASSWORD_MAX_LENGTH)
    throw new Error("account_password_too_long");
  const comparison = normalizedPassword.toLocaleLowerCase("en-US");
  const loginComparison = loginName
    ? normalizeLoginName(loginName).normalized
    : undefined;
  if (
    COMMON_PASSWORD_BLOCKLIST.has(comparison) ||
    comparison.includes("netgrid") ||
    (loginComparison && comparison === loginComparison)
  ) {
    throw new Error("account_password_blocked");
  }
  return normalizedPassword;
}

export async function createPasswordCredential(input: {
  accountId: string;
  password: string;
  changedAt: string;
  parameters?: AccountPasswordKdfParameters;
  mustChange?: boolean;
}): Promise<AccountPasswordCredentialRecord> {
  const parameters = input.parameters ?? DEFAULT_ACCOUNT_PASSWORD_KDF;
  const password = input.password.normalize("NFC");
  const salt = randomBytes(32).toString("base64url");
  const passwordHash = (
    await derivePassword(password, salt, parameters)
  ).toString("base64url");
  return {
    accountId: input.accountId,
    algorithm: "scrypt",
    parametersVersion: ACCOUNT_PASSWORD_PARAMETERS_VERSION,
    salt,
    passwordHash,
    ...parameters,
    changedAt: input.changedAt,
    mustChange: input.mustChange === true,
  };
}

export async function verifyPasswordCredential(
  password: string,
  credential: AccountPasswordCredentialRecord,
): Promise<{ ok: boolean; needsRehash: boolean }> {
  const actual = await derivePassword(
    password.normalize("NFC"),
    credential.salt,
    credential,
  );
  const expected = Buffer.from(credential.passwordHash, "base64url");
  const ok =
    actual.length === expected.length && timingSafeEqual(actual, expected);
  return {
    ok,
    needsRehash:
      credential.parametersVersion < ACCOUNT_PASSWORD_PARAMETERS_VERSION,
  };
}

function derivePassword(
  password: string,
  salt: string,
  parameters: AccountPasswordKdfParameters,
): Promise<Buffer> {
  return new Promise((resolvePromise, reject) => {
    scrypt(
      password,
      Buffer.from(salt, "base64url"),
      parameters.keyLength,
      {
        N: parameters.cost,
        r: parameters.blockSize,
        p: parameters.parallelization,
        maxmem: parameters.maxMemory,
      },
      (error, derivedKey) => {
        if (error) reject(error);
        else resolvePromise(derivedKey);
      },
    );
  });
}

function dummyCredential(
  parameters: AccountPasswordKdfParameters,
): AccountPasswordCredentialRecord {
  return {
    accountId: "dummy",
    algorithm: "scrypt",
    parametersVersion: ACCOUNT_PASSWORD_PARAMETERS_VERSION,
    salt: Buffer.alloc(32, 7).toString("base64url"),
    passwordHash: Buffer.alloc(parameters.keyLength, 11).toString("base64url"),
    ...parameters,
    changedAt: "1970-01-01T00:00:00.000Z",
    mustChange: false,
  };
}

function accountSelfView(account: {
  accountId: string;
  loginName: string;
  displayName: string;
  status: "active" | "disabled" | "deleted";
  role: "user" | "admin";
  createdAt: string;
  updatedAt: string;
}): AccountSelfView {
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

const COMMON_PASSWORD_BLOCKLIST = new Set([
  "123456789012345",
  "correcthorsebatterystaple",
  "letmeinletmeinletmein",
  "passwordpassword",
  "password123456789",
  "qwertyuiopasdfgh",
  "welcome123456789",
]);

export function validateAccountLoginName(loginName: string): void {
  validateLoginName(normalizeLoginName(loginName));
}

function isOneTimeTokenUsable(
  record: { usedAt?: string; revokedAt?: string; expiresAt: string | null },
  now: string,
): boolean {
  return (
    !record.usedAt &&
    !record.revokedAt &&
    (record.expiresAt === null ||
      Date.parse(record.expiresAt) > Date.parse(now))
  );
}

function clampHours(value: number | undefined, fallback: number): number {
  if (!Number.isFinite(value)) return fallback;
  return Math.min(168, Math.max(1, Math.floor(value ?? fallback)));
}

function randomId(prefix: string): string {
  return `${prefix}_${randomBytes(12).toString("hex")}`;
}
