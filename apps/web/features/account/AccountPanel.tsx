"use client";

import { useEffect, useId, useRef, useState, type FormEvent } from "react";
import { Eye, EyeOff, UserRound } from "lucide-react";
import { useLocale, useTranslations } from "use-intl/react";
import { formatAppDateTime } from "../../i18n/format";
import type { AppLocale } from "../../i18n/locale";
import {
  inviteTokenFromLocation,
  maintenanceStatusHref,
  resetTokenFromLocation,
} from "./account-client";
import type { ReturnTypeOfUseAccountSession } from "./account-types";
import type { ConfirmationDialogRequest } from "../app-shell/ConfirmationDialog";
import { AccountEmailForm } from "./AccountEmailForm";
import { AccountStatisticsPanel } from "./AccountStatisticsPanel";
import { PortraitPicker } from "./PortraitPicker";
import { PlayerIdentity } from "./PlayerPortrait";
import { useProfilePortrait } from "../settings/ProfilePreferences";
import { PreferenceStorageNotice } from "../settings/PreferenceStorageNotice";
import { useProfileSections } from "./useProfileSections";

export function AccountPanel({
  accountSession,
  confirmSessionEnd,
}: {
  accountSession: ReturnTypeOfUseAccountSession;
  confirmSessionEnd?: (request: ConfirmationDialogRequest) => void;
}) {
  const locale = useLocale();
  const t = useTranslations("Account.panel");
  const portraitId = useProfilePortrait();
  const [loginName, setLoginName] = useState("");
  const [password, setPassword] = useState("");
  const [isPasswordVisible, setIsPasswordVisible] = useState(false);
  const [inviteToken, setInviteToken] = useState("");
  const [inviteLogin, setInviteLogin] = useState("");
  const [inviteDisplay, setInviteDisplay] = useState<string>();
  const [invitePassword, setInvitePassword] = useState("");
  const [inviteRepeat, setInviteRepeat] = useState("");
  const [resetToken, setResetToken] = useState("");
  const [resetPassword, setResetPassword] = useState("");
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [adminLoginName, setAdminLoginName] = useState("");
  const [issuedReset, setIssuedReset] = useState("");
  const { section, storageIssues } = useProfileSections(
    accountSession.session?.sessionId,
  );
  const [profileName, setProfileName] = useState("");
  const [registrationName, setRegistrationName] = useState("");
  const [registrationLogin, setRegistrationLogin] = useState("");
  const [registrationPassword, setRegistrationPassword] = useState("");

  useEffect(() => {
    if (typeof window !== "undefined") {
      const readInvite = () => {
        setInviteToken(
          inviteTokenFromLocation(window.location.search, window.location.hash),
        );
        setResetToken(
          resetTokenFromLocation(window.location.search, window.location.hash),
        );
      };
      readInvite();
      window.addEventListener("hashchange", readInvite);
      return () => window.removeEventListener("hashchange", readInvite);
    }
  }, []);

  if (accountSession.status === "loading") {
    return (
      <section className="accountPanel">
        <p className="muted">{t("loading")}</p>
      </section>
    );
  }

  if (!accountSession.accessPolicy) {
    return (
      <section className="accountPanel">
        <p className="notice" role="alert">
          {accountSession.error}
        </p>
        <button className="button" type="button" onClick={accountSession.retry}>
          {t("retry")}
        </button>
      </section>
    );
  }

  if (accountSession.account) {
    const administration = section("administration");
    const requestSessionEnd = (
      label: string,
      perform: () => Promise<unknown>,
    ) => {
      if (!confirmSessionEnd) {
        void perform();
        return;
      }
      confirmSessionEnd({
        title: label,
        message: t("matchDisconnect"),
        confirmLabel: label,
        tone: "danger",
        onConfirm: async () => {
          await perform();
        },
      });
    };
    const submitPassword = async () => {
      if (await accountSession.changePassword(currentPassword, newPassword)) {
        setCurrentPassword("");
        setNewPassword("");
      }
    };
    return (
      <section className="accountPanel">
        <div className="accountPanelHeader">
          <div className="entryTitle">
            {!portraitId && <UserRound aria-hidden="true" size={22} />}
            <p className="eyebrow">{t("signedIn")}</p>
            <h2>
              <PlayerIdentity
                portraitId={portraitId}
                name={accountSession.account.displayName}
              />
            </h2>
          </div>
          <div className="accountHeaderActions">
            <span className="accountRoleBadge">
              {accountSession.account.role === "admin"
                ? t("admin")
                : t("player")}
            </span>
            <button
              className="button"
              disabled={accountSession.busy}
              onClick={() =>
                requestSessionEnd(t("logout"), accountSession.logout)
              }
              type="button"
            >
              {t("logout")}
            </button>
          </div>
        </div>
        <PreferenceStorageNotice issues={storageIssues} />
        <PortraitPicker
          key={accountSession.account.accountId}
          name={accountSession.account.displayName}
          {...section("portrait")}
        />
        <details className="accountSegment" {...section("account")}>
          <summary>{t("account")}</summary>
          <div className="accountSegmentContent">
            <dl className="accountFacts">
              <div>
                <dt>{t("loginName")}</dt>
                <dd>{accountSession.account.loginName}</dd>
              </div>
              <div>
                <dt>{t("authentication")}</dt>
                <dd>
                  {accountSession.session?.authStrength === "local_profile"
                    ? t("localProfile")
                    : accountSession.session?.authStrength === "password"
                      ? t("password")
                      : accountSession.session?.authStrength}
                </dd>
              </div>
              <div>
                <dt>{t("sessionValidUntil")}</dt>
                <dd>{formatDate(accountSession.session?.expiresAt, locale)}</dd>
              </div>
            </dl>
          </div>
        </details>
        <details className="accountSegment" {...section("statistics")}>
          <summary>{t("statistics")}</summary>
          <div className="accountSegmentContent">
            <AccountStatisticsPanel
              displayName={accountSession.account.displayName}
              accountId={accountSession.account.accountId}
            />
          </div>
        </details>
        {accountSession.error ? (
          <p className="notice" role="alert">
            {accountSession.error}
          </p>
        ) : null}
        {accountSession.accessPolicy?.mode !== "simple" ? (
          <details className="accountSegment" {...section("security")}>
            <summary>{t("security")}</summary>
            <div className="accountSegmentContent">
              {accountSession.accessPolicy?.accountEmailMode &&
              accountSession.accessPolicy.accountEmailMode !== "off" &&
              accountSession.csrfToken ? (
                <AccountEmailForm
                  key={accountSession.account.accountId}
                  csrfToken={accountSession.csrfToken}
                />
              ) : null}
              <div className="accountActions">
                <button
                  className="button"
                  disabled={accountSession.busy}
                  onClick={() =>
                    requestSessionEnd(t("logoutAll"), accountSession.revokeAll)
                  }
                  type="button"
                >
                  {t("logoutAll")}
                </button>
              </div>
              <form
                className="accountForm"
                onSubmit={(event) => {
                  event.preventDefault();
                  requestSessionEnd(t("changePassword"), submitPassword);
                }}
              >
                <h3>{t("changePassword")}</h3>
                <label>
                  {t("currentPassword")}
                  <input
                    autoComplete="current-password"
                    onChange={(event) => setCurrentPassword(event.target.value)}
                    required
                    type="password"
                    value={currentPassword}
                  />
                </label>
                <label>
                  {t("newPassword")}
                  <input
                    autoComplete="new-password"
                    minLength={15}
                    onChange={(event) => setNewPassword(event.target.value)}
                    required
                    type="password"
                    value={newPassword}
                  />
                </label>
                <small>{t("passwordHelp")}</small>
                <button
                  className="button primary"
                  disabled={accountSession.busy}
                  type="submit"
                >
                  {t("changePassword")}
                </button>
              </form>
            </div>
          </details>
        ) : null}
        {accountSession.account.role === "admin" &&
        (accountSession.accessPolicy.mode === "invite_only" ||
          (accountSession.accessPolicy.mode === "protected" &&
            accountSession.session?.authStrength === "password")) ? (
          <details className="accountSegment" {...administration}>
            <summary>{t("administration")}</summary>
            {accountSession.session?.authStrength === "password" && (
              <div className="accountSegmentContent">
                <a
                  className="accountBackendLink"
                  href={maintenanceStatusHref()}
                  target="_blank"
                  rel="noopener"
                >
                  {t("backend")}
                </a>
              </div>
            )}
            {accountSession.accessPolicy.mode === "invite_only" && (
              <details className="accountSegmentContent">
                <summary>{t("passwordReset")}</summary>
                <form
                  className="accountForm"
                  onSubmit={(event) => {
                    event.preventDefault();
                    void accountSession
                      .createReset(adminLoginName)
                      .then((created) => {
                        setIssuedReset(created?.resetToken ?? "");
                      });
                  }}
                >
                  <label>
                    {t("loginName")}
                    <input
                      onChange={(event) =>
                        setAdminLoginName(event.target.value)
                      }
                      required
                      value={adminLoginName}
                    />
                  </label>
                  <small>{t("resetLinkHelp")}</small>
                  <button
                    className="button"
                    disabled={accountSession.busy}
                    type="submit"
                  >
                    {t("createResetLink")}
                  </button>
                </form>
                {issuedReset && (
                  <div className="accountIssuedLink">
                    <label>
                      {t("oneTimeLink")}
                      <input
                        readOnly
                        value={
                          window.location.origin +
                          "/#reset=" +
                          encodeURIComponent(issuedReset)
                        }
                        onFocus={(event) => event.target.select()}
                      />
                    </label>
                    <label>
                      {t("resetCode")}
                      <input
                        readOnly
                        value={issuedReset}
                        onFocus={(event) => event.target.select()}
                      />
                    </label>
                  </div>
                )}
              </details>
            )}
          </details>
        ) : null}
      </section>
    );
  }

  const submitLogin = async (event: FormEvent) => {
    event.preventDefault();
    if (await accountSession.login(loginName, password)) {
      setPassword("");
      setIsPasswordVisible(false);
    }
  };
  const submitInvite = async (event: FormEvent) => {
    event.preventDefault();
    if (invitePassword !== inviteRepeat) return;
    if (
      await accountSession.acceptInvite(
        inviteToken.trim(),
        inviteLogin.trim(),
        inviteDisplay ?? inviteLogin,
        invitePassword,
      )
    ) {
      setInvitePassword("");
      setInviteRepeat("");
      setInviteLogin("");
      setInviteDisplay(undefined);
      setInviteToken("");
      const url = new URL(window.location.href);
      if (url.hash.startsWith("#invite=")) url.hash = "";
      url.searchParams.delete("invite");
      window.history.replaceState(window.history.state, "", url);
    }
  };
  const submitReset = async (event: FormEvent) => {
    event.preventDefault();
    if (await accountSession.acceptReset(resetToken.trim(), resetPassword)) {
      setResetPassword("");
      setResetToken("");
      const url = new URL(window.location.href);
      if (url.hash.startsWith("#reset=")) url.hash = "";
      url.searchParams.delete("reset");
      window.history.replaceState(window.history.state, "", url);
    }
  };
  const submitProfile = async (event: FormEvent) => {
    event.preventDefault();
    if (await accountSession.registerProfile(profileName)) setProfileName("");
  };
  const submitRegistration = async (event: FormEvent) => {
    event.preventDefault();
    if (
      await accountSession.registerProtected(
        registrationLogin,
        registrationName,
        registrationPassword,
      )
    ) {
      setRegistrationPassword("");
    }
  };

  if (accountSession.accessPolicy?.mode === "simple") {
    return (
      <section className="accountPanel">
        <div className="accountPanelHeader">
          <div className="entryTitle">
            <UserRound aria-hidden="true" size={22} />
            <p className="eyebrow">{t("simpleMode")}</p>
            <h2>{t("chooseProfile")}</h2>
          </div>
        </div>
        <p className="muted">{t("simpleModeHelp")}</p>
        {accountSession.error ? (
          <p className="notice" role="alert">
            {accountSession.error}
          </p>
        ) : null}
        <div className="accountActions">
          {accountSession.profiles.map((profile) => (
            <button
              className="button"
              disabled={accountSession.busy}
              key={profile.accountId}
              onClick={() =>
                void accountSession.selectProfile(profile.accountId)
              }
              type="button"
            >
              {profile.displayName}
            </button>
          ))}
        </div>
        {accountSession.profiles.length === 0 ? (
          <p className="muted">{t("noProfiles")}</p>
        ) : null}
        <form
          className="accountForm"
          onSubmit={(event) => void submitProfile(event)}
        >
          <h3>{t("createProfile")}</h3>
          <DisplayNameField label={t("displayName")} value={profileName} onChange={setProfileName} />
          <button
            className="button primary"
            disabled={accountSession.busy}
            type="submit"
          >
            {t("createAndUseProfile")}
          </button>
        </form>
      </section>
    );
  }
  return (
    <section className="accountPanel">
      <div className="accountPanelHeader">
        <div className="entryTitle">
          <UserRound aria-hidden="true" size={22} />
          <p className="eyebrow">{t("profile")}</p>
          <h2>{t("guestOrAccount")}</h2>
        </div>
      </div>
      {accountSession.error ? (
        <p className="notice" role="alert">
          {accountSession.error}
        </p>
      ) : null}
      <details className="accountSegment" open={!inviteToken && !resetToken}>
        <summary>{t("guestAndLogin")}</summary>
        <div className="accountSegmentContent">
          <p className="muted">{t("guestHelp")}</p>
          <form
            className="accountForm"
            onSubmit={(event) => void submitLogin(event)}
          >
            <h3>{t("login")}</h3>
            <label>
              {t("loginName")}
              <input
                autoComplete="username"
                onChange={(event) => setLoginName(event.target.value)}
                required
                value={loginName}
              />
            </label>
            <div className="accountField">
              <label htmlFor="account-login-password">{t("password")}</label>
              <span className="accountPasswordField">
                <input
                  autoComplete="current-password"
                  id="account-login-password"
                  onChange={(event) => setPassword(event.target.value)}
                  required
                  type={isPasswordVisible ? "text" : "password"}
                  value={password}
                />
                <button
                  aria-label={t(
                    isPasswordVisible ? "hidePassword" : "showPassword",
                  )}
                  aria-pressed={isPasswordVisible}
                  className="accountPasswordToggle"
                  onClick={() => setIsPasswordVisible((visible) => !visible)}
                  title={t(isPasswordVisible ? "hidePassword" : "showPassword")}
                  type="button"
                >
                  {isPasswordVisible ? (
                    <EyeOff aria-hidden="true" size={18} />
                  ) : (
                    <Eye aria-hidden="true" size={18} />
                  )}
                </button>
              </span>
            </div>
            <button
              className="button primary"
              disabled={accountSession.busy}
              type="submit"
            >
              {t("login")}
            </button>
          </form>
        </div>
      </details>
      {accountSession.accessPolicy?.mode === "protected" ? (
        <details className="accountSegment">
          <summary>{t("createProtectedAccount")}</summary>
          <div className="accountSegmentContent">
            <form
              className="accountForm"
              onSubmit={(event) => void submitRegistration(event)}
            >
              <DisplayNameField label={t("displayName")} value={registrationName} onChange={setRegistrationName} />
              <label>
                {t("loginName")}
                <input
                  autoComplete="username"
                  onChange={(event) => setRegistrationLogin(event.target.value)}
                  required
                  value={registrationLogin}
                />
              </label>
              <label>
                {t("password")}
                <input
                  autoComplete="new-password"
                  minLength={15}
                  onChange={(event) =>
                    setRegistrationPassword(event.target.value)
                  }
                  required
                  type="password"
                  value={registrationPassword}
                />
              </label>
              <small>{t("protectedRegistrationHelp")}</small>
              <button
                className="button primary"
                disabled={accountSession.busy}
                type="submit"
              >
                {t("createProtectedAccount")}
              </button>
            </form>
          </div>
        </details>
      ) : null}
      {accountSession.accessPolicy?.mode !== "protected" ? (
        <details className="accountSegment" open={Boolean(inviteToken)}>
          <summary>{t("activateAccount")}</summary>
          <div className="accountSegmentContent">
            <form
              className="accountForm"
              onSubmit={(event) => void submitInvite(event)}
            >
              <h3>{t("acceptInvite")}</h3>
              <label>
                {t("inviteCode")}
                <input
                  autoComplete="off"
                  onChange={(event) => setInviteToken(event.target.value)}
                  required
                  value={inviteToken}
                />
              </label>
              <label>
                {t("loginName")}
                <input
                  autoComplete="username"
                  autoCapitalize="none"
                  spellCheck={false}
                  required
                  minLength={3}
                  maxLength={32}
                  value={inviteLogin}
                  onChange={(event) => setInviteLogin(event.target.value)}
                />
              </label>
              <small>{t("inviteNameHelp")}</small>
              <DisplayNameField label={t("displayName")} value={inviteDisplay ?? inviteLogin} onChange={setInviteDisplay} />
              <label>
                {t("newPassword")}
                <input
                  autoComplete="new-password"
                  minLength={15}
                  onChange={(event) => setInvitePassword(event.target.value)}
                  required
                  type="password"
                  value={invitePassword}
                />
              </label>
              <label>
                {t("repeatPassword")}
                <input
                  autoComplete="new-password"
                  type="password"
                  required
                  minLength={15}
                  value={inviteRepeat}
                  onChange={(event) => setInviteRepeat(event.target.value)}
                />
              </label>
              {inviteRepeat && inviteRepeat !== invitePassword && (
                <small role="alert">{t("passwordMismatch")}</small>
              )}
              <small>{t("inviteHelp")}</small>
              <button
                className="button primary"
                disabled={
                  accountSession.busy || inviteRepeat !== invitePassword
                }
                type="submit"
              >
                {t("activateAccount")}
              </button>
            </form>
          </div>
        </details>
      ) : null}
      {accountSession.accessPolicy.mode === "invite_only" ? (
        <details className="accountSegment" open={Boolean(resetToken)}>
          <summary>{t("resetPassword")}</summary>
          <div className="accountSegmentContent">
            <form
              className="accountForm"
              onSubmit={(event) => void submitReset(event)}
            >
              <h3>{t("resetPassword")}</h3>
              <label>
                {t("resetCode")}
                <input
                  autoComplete="off"
                  onChange={(event) => setResetToken(event.target.value)}
                  required
                  value={resetToken}
                />
              </label>
              <label>
                {t("newPassword")}
                <input
                  autoComplete="new-password"
                  minLength={15}
                  onChange={(event) => setResetPassword(event.target.value)}
                  required
                  type="password"
                  value={resetPassword}
                />
              </label>
              <button
                className="button primary"
                disabled={accountSession.busy}
                type="submit"
              >
                {t("setNewPassword")}
              </button>
            </form>
          </div>
        </details>
      ) : null}
    </section>
  );
}

function formatDate(value: string | undefined, locale: AppLocale): string {
  if (!value) return "–";
  return formatAppDateTime(value, locale, {
    dateStyle: "medium",
    timeStyle: "short",
  });
}


function DisplayNameField({ label, value, onChange }: {
  label: string;
  value: string;
  onChange: (value: string) => void;
}) {
  const hint = useId();
  const input = useRef<HTMLInputElement>(null);
  const t = useTranslations("Account.session");
  const rules = t("displayNameRules");
  const candidate = value.normalize("NFC");
  const length = Array.from(candidate).length;
  const valid = length >= 2 && length <= 12 &&
    /^\p{L}[\p{L}\p{Nd}]*$/u.test(candidate) &&
    !/\p{Default_Ignorable_Code_Point}/u.test(candidate);
  useEffect(() => {
    input.current?.setCustomValidity(value && !valid ? rules : "");
  }, [value, valid, rules]);
  return (
    <label>
      {label}
      <input ref={input} autoComplete="nickname" required value={value}
        aria-describedby={hint}
        onChange={(event) => onChange(event.target.value)} />
      <small id={hint}>{length}/12 · {rules}</small>
    </label>
  );
}
