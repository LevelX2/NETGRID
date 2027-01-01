"use client";

import { useCallback, useContext, useEffect, useState } from "react";
import { AccountRequired, returnToLogin } from "./PrivateAccess";
import { useTranslations } from "use-intl/react";
import { NOTICE_HISTORY_STORAGE_KEY } from "../../lib/storage-keys";
import {
  AccountClientError,
  acceptAccountInvite,
  acceptAccountReset,
  changeAccountPassword,
  createAccountReset,
  loadAccountAccessPolicy,
  loadLocalAccountProfiles,
  loginAccount,
  logoutAccount,
  registerLocalProfile,
  registerProtectedAccount,
  restoreAccountSession,
  revokeAllAccountSessions,
  selectLocalProfile,
  type AccountAccessPolicy,
  type LocalAccountProfile,
  type AccountSelf,
  type AccountSessionSelf,
} from "./account-client";

export type AccountSessionState = {
  status: "loading" | "guest" | "authenticated";
  account: AccountSelf | null;
  session: AccountSessionSelf | null;
  error: string;
  busy: boolean;
  accessPolicy: AccountAccessPolicy | null;
  profiles: LocalAccountProfile[];
};

export function useAccountSession() {
  const required = useContext(AccountRequired);
  const t = useTranslations("Account.session");
  const [state, setState] = useState<AccountSessionState>({
    status: "loading",
    account: null,
    session: null,
    error: "",
    busy: false,
    accessPolicy: null,
    profiles: [],
  });
  const [csrfToken, setCsrfToken] = useState("");
  const [refreshVersion, setRefreshVersion] = useState(0);

  const becomeGuest = useCallback(
    (error = "") => {
      try { window.sessionStorage.removeItem(NOTICE_HISTORY_STORAGE_KEY); } catch { /* history component handles unavailable storage */ }
      if (required) return returnToLogin();
      setCsrfToken("");
      setState((current) => ({
        ...current,
        status: "guest",
        account: null,
        session: null,
        error,
        busy: false,
      }));
    },
    [required],
  );

  useEffect(() => {
    if (state.busy) return;
    let active = true;
    let revision = 0;
    const refresh = async () => {
      const requestRevision = ++revision;
      const isCurrent = () => active && requestRevision === revision;
      try {
        const [policyResult, sessionResult] = await Promise.allSettled([
          loadAccountAccessPolicy(),
          restoreAccountSession(),
        ]);
        if (!isCurrent()) return;
        if (
          required &&
          [sessionResult, policyResult].some(
            (result) =>
              result.status === "rejected" &&
              result.reason instanceof AccountClientError &&
              result.reason.status === 401,
          )
        ) {
          try { window.sessionStorage.removeItem(NOTICE_HISTORY_STORAGE_KEY); } catch { /* unavailable storage */ }
          window.location.replace("/");
          return;
        }
        if (policyResult.status === "rejected") throw policyResult.reason;
        if (
          sessionResult.status === "rejected" &&
          !(
            sessionResult.reason instanceof AccountClientError &&
            sessionResult.reason.status === 401
          )
        ) {
          throw sessionResult.reason;
        }
        const accessPolicy = policyResult.value;
        const profiles =
          accessPolicy.mode === "simple"
            ? (await loadLocalAccountProfiles()).profiles
            : [];
        if (!isCurrent()) return;
        const payload =
          sessionResult.status === "fulfilled" ? sessionResult.value : null;
        setCsrfToken(payload?.csrfToken ?? "");
        setState((current) => ({
          status: payload ? "authenticated" : "guest",
          account: payload?.account ?? null,
          session: payload?.session ?? null,
          // Preserve action feedback when refreshing after an operation.
          error: current.error,
          busy: false,
          accessPolicy,
          profiles,
        }));
      } catch (error) {
        if (!isCurrent()) return;
        setCsrfToken("");
        setState({
          status: "guest",
          account: null,
          session: null,
          busy: false,
          accessPolicy: null,
          profiles: [],
          error: error instanceof Error ? error.message : t("requestFailed"),
        });
      }
    };
    const onFocus = () => {
      if (document.visibilityState === "visible") void refresh();
    };
    void refresh();
    window.addEventListener("focus", onFocus);
    document.addEventListener("visibilitychange", onFocus);
    return () => {
      active = false;
      window.removeEventListener("focus", onFocus);
      document.removeEventListener("visibilitychange", onFocus);
    };
  }, [state.busy, refreshVersion, t, required]);

  const runSessionStart = useCallback(
    async (operation: () => ReturnType<typeof loginAccount>) => {
      setState((current) => ({ ...current, busy: true, error: "" }));
      try {
        const payload = await operation();
        setCsrfToken(payload.csrfToken);
        setState({
          status: "authenticated",
          account: payload.account,
          session: payload.session,
          error: "",
          busy: false,
          accessPolicy: state.accessPolicy,
          profiles: state.profiles,
        });
        return true;
      } catch (error) {
        setState((current) => ({
          ...current,
          busy: false,
          error: error instanceof AccountClientError
            ? error.code === "login_name_unavailable" ? t("loginTaken")
              : error.code === "display_name_unavailable" ? t("displayNameTaken")
              : error.code === "display_name_invalid" ? t("displayNameRules")
              : error.message
            : error instanceof Error ? error.message : t("requestFailed"),
        }));
        return false;
      }
    },
    [state.accessPolicy, state.profiles, t],
  );

  const registerProfile = useCallback(
    (displayName: string) =>
      runSessionStart(() =>
        registerLocalProfile({
          displayName,
          deviceLabel: browserDeviceLabel(t("unknownDevice")),
        }),
      ),
    [runSessionStart, t],
  );

  const selectProfile = useCallback(
    (accountId: string) =>
      runSessionStart(() =>
        selectLocalProfile({
          accountId,
          deviceLabel: browserDeviceLabel(t("unknownDevice")),
        }),
      ),
    [runSessionStart, t],
  );

  const registerProtected = useCallback(
    (loginName: string, displayName: string, password: string) =>
      runSessionStart(() =>
        registerProtectedAccount({
          loginName,
          displayName,
          password,
          deviceLabel: browserDeviceLabel(t("unknownDevice")),
        }),
      ),
    [runSessionStart, t],
  );

  const login = useCallback(
    (loginName: string, password: string) =>
      runSessionStart(() =>
        loginAccount({
          loginName,
          password,
          deviceLabel: browserDeviceLabel(t("unknownDevice")),
        }),
      ),
    [runSessionStart, t],
  );
  const acceptInvite = useCallback(
    (
      inviteToken: string,
      loginName: string,
      displayName: string,
      password: string,
    ) =>
      runSessionStart(() =>
        acceptAccountInvite({
          inviteToken,
          loginName,
          displayName,
          password,
          deviceLabel: browserDeviceLabel(t("unknownDevice")),
        }),
      ),
    [runSessionStart, t],
  );

  const acceptReset = useCallback(
    async (resetToken: string, newPassword: string) => {
      setState((current) => ({ ...current, busy: true, error: "" }));
      try {
        await acceptAccountReset({ resetToken, newPassword });
        becomeGuest(t("passwordResetSuccess"));
        return true;
      } catch (error) {
        setState((current) => ({
          ...current,
          busy: false,
          error:
            error instanceof Error ? error.message : t("passwordResetFailed"),
        }));
        return false;
      }
    },
    [becomeGuest, t],
  );

  const logout = useCallback(async () => {
    setState((current) => ({ ...current, busy: true, error: "" }));
    try {
      await logoutAccount(csrfToken);
      becomeGuest();
      return true;
    } catch (error) {
      setState((current) => ({
        ...current,
        busy: false,
        error: error instanceof Error ? error.message : t("logoutFailed"),
      }));
      return false;
    }
  }, [becomeGuest, csrfToken, t]);

  const revokeAll = useCallback(async () => {
    setState((current) => ({ ...current, busy: true, error: "" }));
    try {
      await revokeAllAccountSessions(csrfToken);
      becomeGuest();
      return true;
    } catch (error) {
      setState((current) => ({
        ...current,
        busy: false,
        error: error instanceof Error ? error.message : t("logoutAllFailed"),
      }));
      return false;
    }
  }, [becomeGuest, csrfToken, t]);

  const changePassword = useCallback(
    async (currentPassword: string, newPassword: string) => {
      setState((current) => ({ ...current, busy: true, error: "" }));
      try {
        await changeAccountPassword({
          currentPassword,
          newPassword,
          csrfToken,
        });
        becomeGuest(t("passwordChangedSuccess"));
        return true;
      } catch (error) {
        setState((current) => ({
          ...current,
          busy: false,
          error:
            error instanceof Error ? error.message : t("passwordChangeFailed"),
        }));
        return false;
      }
    },
    [becomeGuest, csrfToken, t],
  );

  const createReset = useCallback(
    async (loginName: string) => {
      setState((current) => ({ ...current, busy: true, error: "" }));
      try {
        const created = await createAccountReset({ loginName, csrfToken });
        setState((current) => ({ ...current, busy: false }));
        return created;
      } catch (error) {
        setState((current) => ({
          ...current,
          busy: false,
          error: error instanceof Error ? error.message : t("resetLinkFailed"),
        }));
        return null;
      }
    },
    [csrfToken, t],
  );

  return {
    ...state,
    required,
    csrfToken,
    retry: () => {
      setState((current) => ({ ...current, error: "" }));
      setRefreshVersion((current) => current + 1);
    },
    login,
    registerProfile,
    selectProfile,
    registerProtected,
    acceptInvite,
    acceptReset,
    logout,
    revokeAll,
    changePassword,
    createReset,
  };
}

function browserDeviceLabel(unknownDevice: string): string {
  return typeof navigator === "undefined"
    ? "Browser"
    : `Browser · ${navigator.platform || unknownDevice}`;
}
