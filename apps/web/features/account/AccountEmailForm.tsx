"use client";

import { useEffect, useState, type FormEvent } from "react";
import { useTranslations } from "use-intl/react";
import { AccountClientError, bindEmail, emailStatus } from "./account-client";

export function AccountEmailForm({ csrfToken }: { csrfToken: string }) {
  const t = useTranslations("Account.panel");
  const [step, setStep] = useState<
    "loading" | "failed" | "bind" | "confirm" | "done"
  >("loading");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  useEffect(() => {
    if (step !== "loading") return;
    let active = true;
    void emailStatus().then(
      (result) => {
        if (active) setStep(result.verified ? "done" : "bind");
      },
      () => {
        if (active) setStep("failed");
      },
    );
    return () => {
      active = false;
    };
  }, [step]);
  const confirm = step === "confirm";
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const form = event.currentTarget;
    const values = new FormData(form);
    setBusy(true);
    setError("");
    try {
      const reply = await bindEmail(
        confirm
          ? { token: String(values.get("code")).trim() }
          : {
              email: String(values.get("email")).trim(),
              password: String(values.get("password")),
            },
        csrfToken,
      );
      if (confirm ? !reply.verified : !reply.accepted)
        throw Error("invalid_email_response");
      form.reset();
      setStep(confirm ? "done" : "confirm");
    } catch (error) {
      setError(
        error instanceof AccountClientError && error.status === 429
          ? t("emailWait")
          : t("emailFailed"),
      );
    } finally {
      setBusy(false);
    }
  }
  if (step === "loading") return <p role="status">{t("emailLoading")}</p>;
  if (step === "failed")
    return (
      <button
        className="button"
        type="button"
        onClick={() => setStep("loading")}
      >
        {t("emailRetry")}
      </button>
    );
  if (step === "done") return <p role="status">{t("emailVerified")}</p>;
  return (
    <form className="accountForm" key={step} onSubmit={submit}>
      <h3>{t("emailTitle")}</h3>
      {confirm ? (
        <>
          <small>{t("emailSent")}</small>
          <label>
            {t("emailCode")}
            <input
              name="code"
              autoComplete="one-time-code"
              inputMode="numeric"
              pattern="[0-9]{8}"
              required
            />
          </label>
        </>
      ) : (
        <>
          <label>
            {t("emailAddress")}
            <input
              name="email"
              type="email"
              autoComplete="email"
              maxLength={254}
              required
            />
          </label>
          <label>
            {t("currentPassword")}
            <input
              name="password"
              type="password"
              autoComplete="current-password"
              required
            />
          </label>
        </>
      )}
      {error ? <p role="alert">{error}</p> : null}
      <button className="button primary" disabled={busy} type="submit">
        {confirm ? t("emailConfirm") : t("emailSend")}
      </button>
      {confirm ? (
        <button
          type="button"
          className="button"
          disabled={busy}
          onClick={() => {
            setError("");
            setStep("bind");
          }}
        >
          {t("emailAgain")}
        </button>
      ) : null}
    </form>
  );
}
