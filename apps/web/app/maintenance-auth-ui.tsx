"use client";

import { createContext, useContext, useEffect, useId, useRef, useState } from "react";
import type {
  CSSProperties,
  FormEvent,
  InputHTMLAttributes,
  ReactNode,
} from "react";
import {
  Eye,
  EyeOff,
  KeyRound,
  LoaderCircle,
  LogOut,
  ShieldCheck,
  X,
} from "lucide-react";
import { LocaleSelect } from "../i18n/LocaleSelect";
import { useTranslations } from "use-intl/react";
import { useModalFocus } from "../features/app-shell/useModalFocus";
import type { MaintenanceCapabilities } from "./maintenance/maintenance-sections";

export type MaintenanceAuthStatus =
  | "checking"
  | "authenticated"
  | "unauthenticated"
  | "uninitialized"
  | "error";

export type MaintenanceAuthController = {
  capabilities?: MaintenanceCapabilities | undefined;
  accountAdmin?: boolean;
  internet?: boolean;
  loginName?: string;
  csrfToken?: string;
  status: MaintenanceAuthStatus;
  message: string;
  request(path: string, init?: RequestInit): Promise<Response>;
  login(password: string): Promise<void>;
  logout(): Promise<void>;
  changePassword(currentPassword: string, newPassword: string): Promise<void>;
  reauthenticate(password: string): Promise<void>;
  retry(): void;
};

type AuthPayload = {
  accountAdmin?: boolean;
  internet?: boolean;
  loginName?: string;
  csrfToken?: string;
  error?: { code?: string; message?: string };
};

export const MaintenanceSessionContext =
  createContext<MaintenanceAuthController | null>(null);

export function useMaintenanceSession(): MaintenanceAuthController {
  const session = useContext(MaintenanceSessionContext);
  if (!session) throw new Error("maintenance_session_provider_missing");
  return session;
}

type AuthErrorKey = Extract<
  Parameters<ReturnType<typeof useTranslations<"Maintenance.auth">>>[0],
  `errors.${string}`
>;

class MaintenanceAuthError extends Error {
  constructor(readonly key: AuthErrorKey) {
    super(key);
  }
}

export function useMaintenanceAuth(
  serverHttp: string,
): MaintenanceAuthController {
  const t = useTranslations("Maintenance.auth");
  const authErrorKey = (
    code: string | undefined,
    fallback: AuthErrorKey,
  ): AuthErrorKey => {
    switch (code) {
      case "maintenance_auth_uninitialized":
        return "errors.uninitialized";
      case "maintenance_auth_required":
        return "errors.authRequired";
      case "maintenance_auth_invalid":
        return "errors.authInvalid";
      case "maintenance_password_too_short":
        return "errors.passwordTooShort";
      case "maintenance_password_too_long":
        return "errors.passwordTooLong";
      case "maintenance_reauthentication_required":
        return "errors.reauthRequired";
      case "maintenance_request_rejected":
        return "errors.requestRejected";
      case "maintenance_unavailable":
      case "maintenance_local_only":
        return "errors.unavailable";
      default:
        return fallback;
    }
  };
  const [status, setStatus] = useState<MaintenanceAuthStatus>("checking");
  const [message, setMessage] = useState<AuthErrorKey | "">("");
  const [csrfToken, setCsrfToken] = useState("");
  const [identity, setIdentity] = useState<AuthPayload>({});
  const [checkVersion, setCheckVersion] = useState(0);

  useEffect(() => {
    let closed = false;
    setStatus("checking");
    setMessage("");
    fetch(`${serverHttp}/api/storage/maintenance/auth/session`, {
      credentials: "include",
      cache: "no-store",
    })
      .then(async (response) => ({
        response,
        payload: (await response.json()) as AuthPayload,
      }))
      .then(({ response, payload }) => {
        if (closed) return;
        if (response.ok && payload.csrfToken) {
          setIdentity({
            accountAdmin: payload.accountAdmin === true,
            internet: payload.internet === true,
            loginName: payload.loginName ?? "",
          });
          setCsrfToken(payload.csrfToken);
          setStatus("authenticated");
          return;
        }
        setCsrfToken("");
        if (
          response.status === 503 &&
          payload.error?.code === "maintenance_auth_uninitialized"
        ) {
          setStatus("uninitialized");
          setMessage("errors.uninitialized");
          return;
        }
        if (response.status === 401) {
          setStatus("unauthenticated");
          return;
        }
        setStatus("error");
        setMessage(authErrorKey(payload.error?.code, "errors.checkFailed"));
      })
      .catch(() => {
        if (closed) return;
        setStatus("error");
        setMessage("errors.backendUnavailable");
      });
    return () => {
      closed = true;
    };
  }, [serverHttp, checkVersion]);

  const request = async (path: string, init: RequestInit = {}) => {
    const headers = new Headers(init.headers);
    const method = (init.method ?? "GET").toUpperCase();
    if (method !== "GET" && method !== "HEAD") {
      if (!csrfToken) throw new MaintenanceAuthError("errors.csrfMissing");
      headers.set("x-netgrid-csrf", csrfToken);
    }
    const response = await fetch(`${serverHttp}${path}`, {
      ...init,
      headers,
      credentials: "include",
    });
    if (
      response.status === 401 &&
      identity.accountAdmin &&
      !path.startsWith("/api/account/")
    )
      window.location.replace("/");
    if (response.status === 401 && !identity.accountAdmin) {
      setCsrfToken("");
      setStatus("unauthenticated");
    }
    return response;
  };

  const login = async (password: string) => {
    const response = await fetch(
      `${serverHttp}/api/storage/maintenance/auth/login`,
      {
        method: "POST",
        credentials: "include",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ password }),
      },
    );
    const payload = (await response.json()) as AuthPayload;
    if (!response.ok || !payload.csrfToken)
      throw new MaintenanceAuthError(
        authErrorKey(payload.error?.code, "errors.signInFailed"),
      );
    setCsrfToken(payload.csrfToken);
    setMessage("");
    setStatus("authenticated");
  };

  const logout = async () => {
    const response = await request(
      identity.accountAdmin
        ? "/api/account/logout"
        : "/api/storage/maintenance/auth/logout",
      {
        method: "POST",
      },
    );
    if (!response.ok) {
      const payload = (await response.json()) as AuthPayload;
      throw new MaintenanceAuthError(
        authErrorKey(payload.error?.code, "errors.signOutFailed"),
      );
    }
    if (identity.accountAdmin) window.location.replace("/");
    setCsrfToken("");
    setStatus("unauthenticated");
  };

  const changePassword = async (
    currentPassword: string,
    newPassword: string,
  ) => {
    const response = await request(
      identity.accountAdmin
        ? "/api/account/password"
        : "/api/storage/maintenance/auth/password",
      {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ currentPassword, newPassword }),
      },
    );
    const payload = (await response.json()) as AuthPayload;
    if (!response.ok)
      throw new MaintenanceAuthError(
        authErrorKey(payload.error?.code, "errors.changeFailed"),
      );
    if (identity.accountAdmin) window.location.replace("/");
    setCsrfToken("");
    setStatus("unauthenticated");
  };

  const reauthenticate = async (password: string) => {
    const response = await request(
      "/api/storage/maintenance/auth/reauthenticate",
      {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ password }),
      },
    );
    const payload = (await response.json()) as AuthPayload;
    if (!response.ok)
      throw new MaintenanceAuthError(
        authErrorKey(payload.error?.code, "errors.confirmFailed"),
      );
  };

  return {
    ...identity,
    csrfToken,
    status,
    message: message ? t(message) : "",
    request,
    login,
    logout,
    changePassword,
    reauthenticate,
    retry: () => setCheckVersion((current) => current + 1),
  };
}

export function MaintenancePasswordInput({
  style,
  id,
  inputRef,
  ...props
}: Omit<InputHTMLAttributes<HTMLInputElement>, "type"> & {
  inputRef?: React.Ref<HTMLInputElement>;
}) {
  const t = useTranslations("Account.panel");
  const generatedId = useId();
  const inputId = id ?? generatedId;
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    if (props.value === "") setVisible(false);
  }, [props.value]);
  const toggleText = t(visible ? "hidePassword" : "showPassword");
  return (
    <span style={{ display: "flex", gap: 6, minWidth: 0 }}>
      <input
        {...props}
        ref={inputRef}
        id={inputId}
        type={visible ? "text" : "password"}
        style={{ ...style, flex: 1, minWidth: 0 }}
      />
      <button
        type="button"
        style={authButton}
        disabled={props.disabled}
        aria-label={toggleText}
        title={toggleText}
        aria-pressed={visible}
        aria-controls={inputId}
        onClick={() => setVisible((current) => !current)}
      >
        {visible ? (
          <EyeOff size={18} aria-hidden="true" />
        ) : (
          <Eye size={18} aria-hidden="true" />
        )}
      </button>
    </span>
  );
}

export function MaintenanceAuthBoundary({
  auth,
  title = "Maintenance Control Plane",
}: {
  auth: MaintenanceAuthController;
  title?: string;
}) {
  const t = useTranslations("Maintenance.auth");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<AuthErrorKey | "">("");

  if (auth.status === "checking")
    return (
      <p style={authStatus} role="status">
        <LoaderCircle size={17} aria-hidden="true" /> {t("checking")}
      </p>
    );

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      await auth.login(password);
      setPassword("");
    } catch (loginError) {
      setError(
        loginError instanceof MaintenanceAuthError
          ? loginError.key
          : "errors.signInFailed",
      );
    } finally {
      setBusy(false);
    }
  };

  return (
    <main style={authShell}>
      <section style={authCard}>
        <LocaleSelect className="maintenanceLocaleSelect" />
        <div style={authIcon}>
          <ShieldCheck size={28} aria-hidden="true" />
        </div>
        <div>
          <h1 style={authTitle}>{title}</h1>
          <p style={authText}>{t("separateAccess")}</p>
        </div>
        {auth.status === "uninitialized" ? (
          <div style={authNotice}>
            <strong>{t("setupRequired")}</strong>
            <p style={authText}>{auth.message}</p>
            <code>
              corepack pnpm maintenance:auth bootstrap --password-stdin
            </code>
            <button type="button" style={authButton} onClick={auth.retry}>
              {t("retry")}
            </button>
          </div>
        ) : null}
        {auth.status === "error" ? (
          <div style={authError}>
            <p>{auth.message}</p>
            <button type="button" style={authButton} onClick={auth.retry}>
              {t("retry")}
            </button>
          </div>
        ) : null}
        {auth.status === "unauthenticated" ? (
          <form style={authForm} onSubmit={(event) => void submit(event)}>
            <input
              type="text"
              autoComplete="username"
              value="maintenance-admin"
              readOnly
              hidden
            />
            <div style={authField}>
              <label htmlFor="maintenance-login-password">
                {t("password")}
              </label>
              <MaintenancePasswordInput
                id="maintenance-login-password"
                autoFocus
                disabled={busy}
                autoComplete="current-password"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                style={authInput}
              />
            </div>
            {error ? <p style={authError}>{t(error)}</p> : null}
            <button
              type="submit"
              style={authPrimaryButton}
              disabled={busy || !password}
            >
              {busy ? t("signingIn") : t("signIn")}
            </button>
          </form>
        ) : null}
      </section>
    </main>
  );
}

export function MaintenanceSecurityControls({
  auth,
  children,
}: {
  auth: MaintenanceAuthController;
  children?: ReactNode;
}) {
  const t = useTranslations("Maintenance.auth");
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<AuthErrorKey | "">("");

  const changePassword = async (event: FormEvent) => {
    event.preventDefault();
    setBusy(true);
    setMessage("");
    try {
      await auth.changePassword(currentPassword, newPassword);
      setCurrentPassword("");
      setNewPassword("");
    } catch (error) {
      setMessage(
        error instanceof MaintenanceAuthError
          ? error.key
          : "errors.changeFailed",
      );
    } finally {
      setBusy(false);
    }
  };

  return (
    <div style={securityControls}>
      <LocaleSelect className="maintenanceLocaleSelect" />
      {children}
      {auth.accountAdmin ? (
        <a href="/" style={authButton}>
          {t("backToGame")}
        </a>
      ) : (
        <details style={securityDetails}>
          <summary style={securitySummary}>
            <KeyRound size={15} aria-hidden="true" /> {t("changePassword")}
          </summary>
          <form
            style={securityForm}
            onSubmit={(event) => void changePassword(event)}
          >
            <input
              type="text"
              autoComplete="username"
              value="maintenance-admin"
              readOnly
              hidden
            />
            <MaintenancePasswordInput
              aria-label={t("currentPassword")}
              disabled={busy}
              autoComplete="current-password"
              placeholder={t("currentPassword")}
              value={currentPassword}
              onChange={(event) => setCurrentPassword(event.target.value)}
              style={securityInput}
            />
            <MaintenancePasswordInput
              aria-label={t("newPassword")}
              disabled={busy}
              autoComplete="new-password"
              placeholder={t("newPassword")}
              value={newPassword}
              onChange={(event) => setNewPassword(event.target.value)}
              style={securityInput}
            />
            {message ? (
              <small style={securityMessage}>{t(message)}</small>
            ) : null}
            <button
              type="submit"
              style={authButton}
              disabled={busy || !currentPassword || !newPassword}
            >
              {busy ? t("changing") : t("changePassword")}
            </button>
          </form>
        </details>
      )}
      <button
        type="button"
        style={authButton}
        onClick={() => void auth.logout()}
      >
        <LogOut size={15} aria-hidden="true" /> {t("signOut")}
      </button>
    </div>
  );
}

export function MaintenanceReauthenticationDialog({
  label,
  onCancel,
  onConfirm,
}: {
  label: string;
  onCancel: () => void;
  onConfirm: (password: string) => Promise<void>;
}) {
  const identity = useContext(MaintenanceSessionContext);
  const t = useTranslations("Maintenance.auth");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<AuthErrorKey | "">("");
  const dialogRef = useRef<HTMLElement>(null);
  const passwordRef = useRef<HTMLInputElement>(null);
  useModalFocus({
    dialogRef,
    initialFocusRef: passwordRef,
    ...(!busy ? { onDismiss: onCancel } : {}),
  });
  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      await onConfirm(password);
      setPassword("");
    } catch (confirmError) {
      setError(
        confirmError instanceof MaintenanceAuthError
          ? confirmError.key
          : "errors.confirmFailed",
      );
    } finally {
      setBusy(false);
    }
  };
  return (
    <div style={dialogBackdrop} role="presentation">
      <section
        style={dialog}
        ref={dialogRef}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-labelledby="maintenance-reauth-title"
      >
        <button
          type="button"
          style={dialogClose}
          onClick={onCancel}
          aria-label={t("close")}
          disabled={busy}
        >
          <X size={18} />
        </button>
        <KeyRound size={26} aria-hidden="true" />
        <h2 id="maintenance-reauth-title" style={authTitle}>
          {t(
            identity?.accountAdmin
              ? "confirmAccountPassword"
              : "confirmPassword",
          )}
        </h2>
        <p style={authText}>{label}</p>
        <form style={authForm} onSubmit={(event) => void submit(event)}>
          <input
            type="text"
            autoComplete="username"
            value={identity?.loginName ?? "maintenance-admin"}
            readOnly
            hidden
          />
          <MaintenancePasswordInput
            inputRef={passwordRef}
            disabled={busy}
            autoComplete="current-password"
            aria-label={t(
              identity?.accountAdmin
                ? "confirmAccountPassword"
                : "confirmPassword",
            )}
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            style={authInput}
          />
          {error ? <p style={authError}>{t(error)}</p> : null}
          <div style={dialogActions}>
            <button
              type="button"
              style={authButton}
              onClick={onCancel}
              disabled={busy}
            >
              {t("cancel")}
            </button>
            <button
              type="submit"
              style={authPrimaryButton}
              disabled={busy || !password}
            >
              {busy ? t("checkingPassword") : t("confirm")}
            </button>
          </div>
        </form>
      </section>
    </div>
  );
}

const authShell: CSSProperties = {
  minHeight: "100vh",
  display: "grid",
  placeItems: "center",
  padding: "1.5rem",
  background: "var(--bg)",
  color: "var(--text)",
};
const authCard: CSSProperties = {
  width: "min(100%, 460px)",
  display: "grid",
  gap: "1rem",
  padding: "1.35rem",
  border: "1px solid var(--line)",
  borderRadius: 12,
  background: "var(--panel)",
  boxShadow: "var(--panel-shadow)",
};
const authIcon: CSSProperties = {
  width: 48,
  height: 48,
  display: "grid",
  placeItems: "center",
  borderRadius: 12,
  color: "var(--ok)",
  background: "var(--status-ok-bg)",
};
const authTitle: CSSProperties = {
  margin: 0,
  fontSize: "1.35rem",
  color: "var(--text)",
};
const authText: CSSProperties = {
  margin: "0.35rem 0 0",
  color: "var(--muted)",
  lineHeight: 1.5,
};
const authStatus: CSSProperties = {
  margin: 0,
  display: "flex",
  gap: "0.5rem",
  alignItems: "center",
  color: "var(--muted)",
};
const authNotice: CSSProperties = {
  display: "grid",
  gap: "0.75rem",
  padding: "0.9rem",
  border: "1px solid var(--cue)",
  borderRadius: 8,
  background: "var(--cue-soft)",
};
const authError: CSSProperties = {
  margin: 0,
  padding: "0.7rem",
  border: "1px solid var(--danger)",
  borderRadius: 8,
  background: "var(--status-danger-bg)",
  color: "var(--danger)",
};
const authForm: CSSProperties = { display: "grid", gap: "0.8rem" };
const authField: CSSProperties = {
  display: "grid",
  gap: "0.35rem",
  fontSize: "0.88rem",
  color: "var(--muted)",
};
const authInput: CSSProperties = {
  minHeight: 42,
  border: "1px solid var(--line)",
  borderRadius: 7,
  padding: "0.55rem 0.65rem",
  background: "var(--panel)",
  color: "var(--text)",
};
const authButton: CSSProperties = {
  display: "inline-flex",
  alignItems: "center",
  justifyContent: "center",
  gap: "0.35rem",
  border: "1px solid var(--line)",
  background: "var(--panel)",
  color: "var(--text)",
  borderRadius: 7,
  padding: "0.5rem 0.7rem",
  cursor: "pointer",
};
const authPrimaryButton: CSSProperties = {
  ...authButton,
  borderColor: "var(--primary-bg)",
  background: "var(--primary-bg)",
  color: "var(--primary-text)",
};
const securityControls: CSSProperties = {
  display: "flex",
  alignItems: "center",
  justifyContent: "flex-end",
  gap: "0.5rem",
  flexWrap: "wrap",
};
const securityDetails: CSSProperties = { position: "relative" };
const securitySummary: CSSProperties = { ...authButton, listStyle: "none" };
const securityForm: CSSProperties = {
  position: "absolute",
  zIndex: 20,
  right: 0,
  top: "calc(100% + 0.45rem)",
  width: 300,
  display: "grid",
  gap: "0.55rem",
  padding: "0.75rem",
  border: "1px solid var(--line)",
  borderRadius: 8,
  background: "var(--panel)",
  boxShadow: "var(--panel-shadow)",
};
const securityInput: CSSProperties = { ...authInput, minHeight: 36 };
const securityMessage: CSSProperties = { color: "var(--danger)" };
const dialogBackdrop: CSSProperties = {
  position: "fixed",
  zIndex: 1000,
  inset: 0,
  display: "grid",
  placeItems: "center",
  padding: "1rem",
  background: "rgba(7, 18, 29, 0.56)",
};
const dialog: CSSProperties = {
  position: "relative",
  width: "min(100%, 420px)",
  display: "grid",
  gap: "0.8rem",
  padding: "1.2rem",
  borderRadius: 12,
  background: "var(--panel)",
  color: "var(--text)",
  boxShadow: "var(--panel-shadow)",
};
const dialogClose: CSSProperties = {
  position: "absolute",
  top: 10,
  right: 10,
  display: "grid",
  placeItems: "center",
  width: 34,
  height: 34,
  border: 0,
  borderRadius: 7,
  background: "transparent",
  color: "var(--muted)",
  cursor: "pointer",
};
const dialogActions: CSSProperties = {
  display: "flex",
  justifyContent: "flex-end",
  gap: "0.5rem",
};
