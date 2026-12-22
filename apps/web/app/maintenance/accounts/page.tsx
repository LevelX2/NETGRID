"use client";

import { useEffect, useState, type CSSProperties } from "react";
import { BetaAdministration } from "../../../features/account/BetaAdministration";
import {
  BetaPlayerAccounts,
  type BasicBetaAdminAccount,
} from "../../../features/account/BetaPlayerAccounts";
import { KeyRound, ShieldCheck, Users } from "lucide-react";
import { useTranslations } from "use-intl/react";
import {
  MaintenanceReauthenticationDialog,
  MaintenancePasswordInput,
  useMaintenanceSession,
} from "../../maintenance-auth-ui";

import { useMaintenanceDraftGuard } from "../maintenance-draft-guard";

type AccountMode = "invite_only" | "simple" | "protected";
type ManagedAccount = BasicBetaAdminAccount;
type AccountKey = Parameters<
  ReturnType<typeof useTranslations<"Maintenance.accounts">>
>[0];

class AccountRequestError extends Error {
  constructor(
    readonly key: AccountKey,
    readonly code?: string,
  ) {
    super(key);
  }
}
type AccessPayload = {
  policy: { mode: AccountMode; source: "configured_default" | "persisted" };
  accounts: ManagedAccount[];
};

export default function MaintenanceAccountsPage() {
  const t = useTranslations("Maintenance.accounts");
  const auth = useMaintenanceSession();
  const [data, setData] = useState<AccessPayload | null>(null);
  const [passwords, setPasswords] = useState<Record<string, string>>({});
  const [resetPasswords, setResetPasswords] = useState<Record<string, string>>(
    {},
  );
  const [error, setError] = useState<
    AccountRequestError | { name: string; login: string } | null
  >(null);
  const [notice, setNotice] = useState<"modeChanged" | { name: string } | null>(
    null,
  );
  const [busy, setBusy] = useState(false);
  const [sensitiveAction, setSensitiveAction] = useState<{
    label: "enableSimple" | "enableProtected" | { name: string };
    run: () => Promise<void>;
  } | null>(null);

  useMaintenanceDraftGuard(
    busy ||
      sensitiveAction !== null ||
      Object.values(passwords).some(Boolean) ||
      Object.values(resetPasswords).some(Boolean),
  );

  const load = async (signal?: AbortSignal) => {
    setError(null);
    const response = await auth.request(
      "/api/storage/maintenance/accounts/access-policy",
      { cache: "no-store", ...(signal ? { signal } : {}) },
    );
    const payload = (await response.json()) as AccessPayload & {
      error?: { code?: string };
    };
    if (!response.ok)
      throw new AccountRequestError("loadFailed", payload.error?.code);
    if (!signal?.aborted) setData(payload);
    return payload;
  };

  useEffect(() => {
    if (auth.status !== "authenticated") return;
    const request = new AbortController();
    void load(request.signal).catch((loadError: unknown) => {
      if (!request.signal.aborted)
        setError(
          loadError instanceof AccountRequestError
            ? loadError
            : new AccountRequestError("loadFailed"),
        );
    });
    return () => request.abort();
    // The authenticated transition is the load boundary. Mutations refresh explicitly.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [auth.status]);

  const applyMode = async (mode: "simple" | "protected") => {
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const credentials =
        mode === "protected"
          ? activeAccounts.map((account) => ({
              accountId: account.accountId,
              password: passwords[account.accountId] ?? "",
            }))
          : undefined;
      const response = await auth.request(
        "/api/storage/maintenance/accounts/access-policy",
        {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ mode, credentials }),
        },
      );
      const payload = (await response.json()) as {
        error?: { code?: string; message?: string };
      };
      if (!response.ok) throw describeError(payload.error, "changeFailed");
      setPasswords({});
      const refreshed = await load();
      if (refreshed.policy.mode !== mode)
        throw new AccountRequestError("modeNotSaved");
      setNotice("modeChanged");
    } catch (changeError) {
      setError(
        changeError instanceof AccountRequestError
          ? changeError
          : new AccountRequestError("changeFailed"),
      );
    } finally {
      setBusy(false);
    }
  };

  const resetPassword = async (account: ManagedAccount) => {
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const response = await auth.request(
        `/api/storage/maintenance/accounts/${encodeURIComponent(account.accountId)}/password`,
        {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({
            newPassword: resetPasswords[account.accountId] ?? "",
          }),
        },
      );
      const payload = (await response.json()) as {
        error?: { code?: string; message?: string };
      };
      if (!response.ok) throw describeError(payload.error, "resetFailed");
      setResetPasswords((current) => ({ ...current, [account.accountId]: "" }));
      setNotice({ name: account.displayName });
    } catch (resetError) {
      setError(
        resetError instanceof AccountRequestError
          ? resetError
          : new AccountRequestError("resetFailed"),
      );
    } finally {
      setBusy(false);
    }
  };

  const activeAccounts =
    data?.accounts.filter((account) => account.status === "active") ?? [];
  const describeError = (
    failure: { code?: string } | undefined,
    message: AccountKey,
  ) => {
    const key = (
      [
        "account_password_too_short",
        "account_password_too_long",
        "account_password_blocked",
        "account_access_mode_credentials_incomplete",
        "account_access_mode_accounts_changed",
        "account_access_mode_unchanged",
      ] as const
    ).find((code) => code === failure?.code);
    return key
      ? new AccountRequestError(`errors.${key}`)
      : new AccountRequestError(message, failure?.code);
  };
  const validatePasswords = (
    accounts: ManagedAccount[],
    values: Record<string, string>,
  ) => {
    const invalid = accounts.find((account) => {
      const length = Array.from(
        (values[account.accountId] ?? "").normalize("NFC"),
      ).length;
      return length < 15 || length > 256;
    });
    setNotice(null);
    setError(
      invalid ? { name: invalid.displayName, login: invalid.loginName } : null,
    );
    return !invalid;
  };
  const errorText =
    error instanceof AccountRequestError
      ? t(error.key) + (error.code ? ` (${error.code})` : "")
      : error
        ? t("invalidPasswordFor", error)
        : "";
  if (auth.internet)
    return (
      <main className="maintenanceAccountsPage" style={pageShell}>
        <div style={page}>
          <h1 style={heading}>
            <Users size={24} aria-hidden="true" /> {t("title")}
          </h1>
          {error && (
            <p role="alert" style={errorBox}>
              {errorText}
            </p>
          )}
          {auth.csrfToken && (
            <section style={panel} className="accountPanel">
              <BetaAdministration
                section="accounts"
                accountPresentation="maintenance"
                csrfToken={auth.csrfToken}
                betaEnabled={auth.capabilities?.betaAdmissionEnabled === true}
                baseAccounts={data?.accounts}
                request={auth.request}
              />
            </section>
          )}
        </div>
      </main>
    );
  return (
    <main className="maintenanceAccountsPage" style={pageShell}>
      <div style={page}>
        <header style={header}>
          <div>
            <h1 style={heading}>
              <Users size={24} aria-hidden="true" /> {t("title")}
            </h1>
            <p style={muted}>{t("subtitle")}</p>
          </div>
        </header>

        {sensitiveAction ? (
          <MaintenanceReauthenticationDialog
            label={
              typeof sensitiveAction.label === "string"
                ? t(sensitiveAction.label)
                : t("resetFor", sensitiveAction.label)
            }
            onCancel={() => setSensitiveAction(null)}
            onConfirm={async (password) => {
              await auth.reauthenticate(password);
              const action = sensitiveAction;
              setSensitiveAction(null);
              await action.run();
            }}
          />
        ) : null}
        {error ? (
          <p role="alert" style={errorBox}>
            {errorText}
          </p>
        ) : null}
        {notice ? (
          <p role="status" style={noticeBox}>
            {notice === "modeChanged"
              ? t("modeChanged")
              : t("passwordReset", notice)}
          </p>
        ) : null}
        {busy ? <p role="status">{t("saving")}</p> : null}

        <section style={panel}>
          <h2 style={subheading}>
            <ShieldCheck size={20} /> {t("modeTitle")}
          </h2>
          <p style={muted}>
            {data ? t(`mode.${data.policy.mode}`) : t("loading")}
          </p>
          <p style={muted}>{t("namesHelp")}</p>
          {data && (
            <div className="accountPanel" style={stack}>
              {data.policy.mode === "protected" ? (
                <>
                  <h3 style={subheading}>
                    <KeyRound size={20} /> {t("passwordsTitle")}
                  </h3>
                  <p style={muted}>{t("passwordsHelp")}</p>
                </>
              ) : (
                <p>{t("protectedHelp")}</p>
              )}
              <p style={muted}>{t("passwordRequirements")}</p>
              <BetaPlayerAccounts
                presentation="maintenance"
                baseAccounts={data.accounts}
                busy={busy}
                renderLocalAction={(accountId) => {
                  const account = activeAccounts.find(
                    (row) => row.accountId === accountId,
                  );
                  if (!account) return null;
                  if (data.policy.mode !== "protected")
                    return (
                      <MaintenancePasswordInput
                        aria-label={t("initialPassword", {
                          name: account.displayName,
                        })}
                        autoComplete="new-password"
                        disabled={busy}
                        onChange={(event) =>
                          setPasswords((current) => ({
                            ...current,
                            [accountId]: event.target.value,
                          }))
                        }
                        value={passwords[accountId] ?? ""}
                      />
                    );
                  return (
                    <div style={field}>
                      <MaintenancePasswordInput
                        aria-label={t("newPasswordFor", {
                          name: account.displayName,
                        })}
                        autoComplete="new-password"
                        disabled={busy}
                        onChange={(event) =>
                          setResetPasswords((current) => ({
                            ...current,
                            [accountId]: event.target.value,
                          }))
                        }
                        placeholder={t("newPassword")}
                        value={resetPasswords[accountId] ?? ""}
                      />
                      <button
                        disabled={busy || !(resetPasswords[accountId] ?? "")}
                        onClick={() => {
                          if (!validatePasswords([account], resetPasswords))
                            return;
                          setSensitiveAction({
                            label: { name: account.displayName },
                            run: () => resetPassword(account),
                          });
                        }}
                        style={button}
                        type="button"
                      >
                        {t("reset")}
                      </button>
                    </div>
                  );
                }}
              />
            </div>
          )}
          {data && data.policy.mode !== "protected" ? (
            <div style={stack}>
              <button
                disabled={busy || !data}
                onClick={() => {
                  if (!validatePasswords(activeAccounts, passwords)) return;
                  setSensitiveAction({
                    label: "enableProtected",
                    run: () => applyMode("protected"),
                  });
                }}
                style={primaryButton}
                type="button"
              >
                {t("enableProtected")}
              </button>
            </div>
          ) : null}
          {data && data.policy.mode !== "simple" ? (
            <div style={stack}>
              <p>{t("simpleWarning")}</p>
              <button
                disabled={busy}
                onClick={() =>
                  setSensitiveAction({
                    label: "enableSimple",
                    run: () => applyMode("simple"),
                  })
                }
                style={button}
                type="button"
              >
                {t("enableSimple")}
              </button>
            </div>
          ) : null}
        </section>
      </div>
    </main>
  );
}

const pageShell: CSSProperties = { color: "var(--text)" };
const page: CSSProperties = { display: "grid", gap: "1rem", minWidth: 0 };
const header: CSSProperties = {
  display: "flex",
  alignItems: "start",
  justifyContent: "space-between",
  gap: 16,
  flexWrap: "wrap",
};
const heading: CSSProperties = {
  fontSize: "1.55rem",
  display: "flex",
  alignItems: "center",
  gap: 10,
  margin: 0,
};
const subheading: CSSProperties = { ...heading, fontSize: 20 };
const muted: CSSProperties = { color: "var(--muted)" };
const panel: CSSProperties = {
  border: "1px solid var(--line)",
  borderRadius: 14,
  background: "var(--panel)",
  padding: 20,
};
const stack: CSSProperties = { display: "grid", gap: 12 };
const field: CSSProperties = { display: "grid", gap: 6 };
const button: CSSProperties = {
  display: "inline-flex",
  alignItems: "center",
  gap: 7,
  padding: "9px 13px",
  borderRadius: 8,
  border: "1px solid var(--line)",
  background: "var(--button-bg)",
  color: "inherit",
  textDecoration: "none",
  cursor: "pointer",
};
const primaryButton: CSSProperties = {
  ...button,
  background: "var(--primary-bg)",
  borderColor: "var(--primary-border)",
  width: "fit-content",
};
const errorBox: CSSProperties = {
  ...panel,
  borderColor: "var(--danger)",
  color: "var(--danger)",
};
const noticeBox: CSSProperties = {
  ...panel,
  borderColor: "var(--ok)",
  color: "var(--ok)",
};
