"use client";

import { useRef, useState, type FormEvent, type ReactNode } from "react";
import { useLocale, useTranslations } from "use-intl/react";
import { Mail, Link2, Check } from "lucide-react";
import { isInvitationAddress } from "@netgrid/shared";
import { isAppLocale } from "../../i18n/locale";
import { useMaintenanceDraftGuard } from "../../app/maintenance/maintenance-draft-guard";
import {
  AccountClientError,
  emailInvitation,
  type AccountFetch,
} from "./account-client";

export function InvitationForm({
  enabled,
  fetcher,
  csrfToken,
  busy,
  create,
  children,
  onSending,
}: {
  enabled: boolean;
  fetcher?: AccountFetch | undefined;
  csrfToken: string;
  busy: boolean;
  create: () => Promise<string | null>;
  children: (locked: boolean) => ReactNode;
  onSending?: (pending: boolean) => void;
}) {
  const t = useTranslations("Account.panel");
  const locale = useLocale();
  const [recipient, setRecipient] = useState("");
  const [retryToken, setRetryToken] = useState("");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");
  const [accepted, setAccepted] = useState(false);
  const working = useRef(false);
  const disabled = busy || sending;
  const retry = !!retryToken;
  useMaintenanceDraftGuard(sending || retry || recipient.trim().length > 0);
  function reset() {
    setRetryToken("");
    setRecipient("");
    setError("");
    setAccepted(false);
  }
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (disabled || working.current) return;
    const byMail =
      (event.nativeEvent as SubmitEvent).submitter?.getAttribute("value") ===
      "email";
    if ((!byMail && retry) || (byMail && !enabled)) return;
    setAccepted(false);
    setError("");
    const email = recipient.trim();
    if (byMail && !isInvitationAddress(email)) {
      setError(t("inviteEmailInvalid"));
      return;
    }
    if (!isAppLocale(locale)) throw Error("unsupported_invitation_locale");
    working.current = true;
    setSending(byMail);
    try {
      const inviteToken = retryToken || (await create());
      if (!inviteToken) return;
      if (!byMail) {
        reset();
        return;
      }
      onSending?.(true);
      try {
        await emailInvitation(
          { inviteToken, email, locale },
          csrfToken,
          fetcher,
        );
        reset();
        setAccepted(true);
      } catch (err) {
        const status = err instanceof AccountClientError ? err.status : 0;
        if (status === 409) {
          setRetryToken("");
          setError(t("inviteEmailClosed"));
          return;
        }
        setRetryToken(inviteToken);
        setError(t(status === 429 ? "inviteEmailLimit" : "inviteEmailFailed"));
      }
    } finally {
      working.current = false;
      setSending(false);
      onSending?.(false);
    }
  }
  return (
    <form className="accountForm invitationComposer" onSubmit={submit}>
      {children(disabled || retry)}
      {enabled && (
        <label>
          {t("inviteEmail")}
          <input
            type="text"
            inputMode="email"
            autoCapitalize="none"
            spellCheck={false}
            autoComplete="off"
            maxLength={254}
            value={recipient}
            disabled={disabled}
            onChange={(event) => {
              setRecipient(event.target.value);
              setAccepted(false);
              setError("");
            }}
          />
        </label>
      )}
      <div className="invitationTools">
        {enabled && (
          <button
            className="button primary"
            disabled={disabled || !recipient.trim()}
            type="submit"
            value="email"
          >
            <Mail size={16} aria-hidden="true" />
            {t(
              sending
                ? "inviteEmailSending"
                : retry
                  ? "inviteEmailRetry"
                  : "inviteEmailSend",
            )}
          </button>
        )}
        {retry ? (
          <button
            className="button"
            type="button"
            disabled={disabled}
            onClick={reset}
          >
            {t("inviteEmailKeep")}
          </button>
        ) : (
          <button
            type="submit"
            value="link"
            className={enabled ? "button" : "button primary"}
            disabled={disabled}
          >
            <Link2 size={16} aria-hidden="true" />
            {t("createInviteLink")}
          </button>
        )}
      </div>
      {error && <small role="alert">{error}</small>}
      {accepted && (
        <small role="status">
          <Check size={16} aria-hidden="true" /> {t("inviteEmailAccepted")}
        </small>
      )}
    </form>
  );
}
