"use client";

import { useState, useEffect, useRef } from "react";
import { InvitationForm } from "./InvitationForm";
import { Check, Copy, RefreshCw, Trash2 } from "lucide-react";
import type { ApiAdminInvitation, ApiInvitationAction } from "@netgrid/shared";
import { useLocale, useTranslations } from "use-intl/react";
import { formatAppDateTime } from "../../i18n/format";
import type { AppLocale } from "../../i18n/locale";
import {
  createAccountInvite,
  listInvitations,
  manageInvitation,
} from "./account-client";

type Link = { id: string; url: string; code: string; note: string };
export function RegistrationManager({
  visible,
  csrfToken,
  mailEnabled,
}: {
  visible: boolean;
  csrfToken: string;
  mailEnabled: boolean;
}) {
  const t = useTranslations("Account.panel");
  const locale = useLocale() as AppLocale;
  const [note, setNote] = useState("");
  const [rows, setRows] = useState<ApiAdminInvitation[]>();
  const [links, setLinks] = useState<Link[]>([]);
  const [copied, setCopied] = useState("");
  const [copyError, setCopyError] = useState("");
  const [error, setError] = useState("");
  const [loadError, setLoadError] = useState(false);
  const [busy, setBusy] = useState(false);
  const [revision, setRevision] = useState(0);
  const submitting = useRef(false);
  const refresh = () => setRevision((x) => x + 1);
  useEffect(() => {
    if (!visible) return;
    let current = true;
    let pending = false;
    const update = async () => {
      if (pending) return;
      pending = true;
      try {
        const { invitations } = await listInvitations();
        if (!current) return;
        setRows(invitations);
        setLoadError(false);
        setLinks((old) =>
          old.filter((link) =>
            invitations.some(
              (row) =>
                row.inviteId === link.id &&
                (row.status === "open" || row.status === "blocked"),
            ),
          ),
        );
      } catch {
        if (current) setLoadError(true);
      } finally {
        pending = false;
      }
    };
    void update();
    const timer = window.setInterval(update, 20000);
    window.addEventListener("focus", update);
    return () => {
      current = false;
      window.clearInterval(timer);
      window.removeEventListener("focus", update);
    };
  }, [visible, revision]);

  const create = async () => {
    if (submitting.current) return null;
    submitting.current = true;
    setBusy(true);
    setError("");
    try {
      const created = await createAccountInvite({
        note,
        csrfToken,
      });
      const url =
        window.location.origin +
        "/#invite=" +
        encodeURIComponent(created.inviteToken);
      setLinks((old) => [
        {
          id: created.inviteId,
          url,
          code: created.inviteToken,
          note: note.trim(),
        },
        ...old,
      ]);
      setNote("");
      refresh();
      return created.inviteToken;
    } catch {
      setError(t("inviteCreateFailed"));
      return null;
    } finally {
      submitting.current = false;
      setBusy(false);
    }
  };
  const change = async (
    item: ApiAdminInvitation,
    action: ApiInvitationAction,
  ) => {
    if (submitting.current) return;
    if (action === "delete") {
      const subject = item.note || date(item.createdAt);
      const question = item.loginName
        ? t("confirmAccountDelete", { name: item.loginName })
        : t("confirmInviteDelete", { name: subject });
      if (!window.confirm(question)) return;
    }
    submitting.current = true;
    setBusy(true);
    setError("");
    try {
      await manageInvitation(item, action, csrfToken);
      if (action === "delete")
        setLinks((old) => old.filter((link) => link.id !== item.inviteId));
    } catch {
      setError(t("inviteChangeFailed"));
    } finally {
      refresh();
      submitting.current = false;
      setBusy(false);
    }
  };
  async function copy(id: string, button: HTMLButtonElement) {
    setCopied("");
    setCopyError("");
    try {
      const input = button.closest(".invitationLine")!.querySelector("input")!;
      if (window.isSecureContext) {
        await navigator.clipboard.writeText(input.value);
      } else {
        // HTTP on the LAN has no Clipboard API. Copy the selected field on the user gesture.
        input.focus();
        input.select();
        if (!document.execCommand("copy")) throw Error("copy_not_permitted");
      }
      setCopied(id);
    } catch {
      setCopyError(id);
    }
  }
  const date = (v: string) =>
    formatAppDateTime(v, locale, { dateStyle: "medium", timeStyle: "medium" });
  return (
    <section className="accountSegmentContent invitationManager">
      <InvitationForm
        enabled={mailEnabled}
        csrfToken={csrfToken}
        create={create}
        busy={busy}
        onSending={setBusy}
      >
        {(locked) => (
          <>
            <h3>{t("inviteTitle")}</h3>
            <small>
              {t(mailEnabled ? "inviteEmailHelp" : "inviteSelfHelp")}
            </small>
            <div className="invitationLine">
              <label>
                {t("inviteNote")}
                <input
                  type="text"
                  maxLength={160}
                  value={note}
                  autoComplete="off"
                  disabled={locked}
                  onChange={(event) => setNote(event.target.value)}
                />
              </label>
            </div>
          </>
        )}
      </InvitationForm>
      {links.map((link) => {
        if (
          rows?.some(
            (item) => item.inviteId === link.id && item.status === "blocked",
          )
        )
          return null;
        return (
          <div key={link.id} className="accountIssuedLink">
            {link.note && <strong>{link.note}</strong>}
            {(["url", "code"] as const).map((field) => {
              const id = link.id + field;
              return (
                <div key={id} className="invitationLine">
                  <label>
                    {t(field === "url" ? "oneTimeLink" : "inviteCode")}
                    <input
                      readOnly
                      value={link[field]}
                      onFocus={(event) => event.currentTarget.select()}
                    />
                  </label>
                  <button
                    type="button"
                    className="button"
                    onClick={(event) => void copy(id, event.currentTarget)}
                  >
                    {copied === id ? <Check size={16} /> : <Copy size={16} />}
                    {copied === id
                      ? t("inviteCopied")
                      : t(
                          field === "url" ? "copyInvitation" : "copyInviteCode",
                        )}
                  </button>
                  {copyError === id && (
                    <small role="alert">{t("inviteCopyError")}</small>
                  )}
                </div>
              );
            })}
          </div>
        );
      })}
      <div className="accountActions">
        <strong>{t("inviteHistory")}</strong>
        <button
          className="button"
          type="button"
          disabled={busy}
          onClick={refresh}
        >
          <RefreshCw size={15} />
          {t("inviteRefresh")}
        </button>
      </div>
      {error && <p role="alert">{error}</p>}
      {loadError ? (
        <p role="alert">{t("inviteLoadFailed")}</p>
      ) : !rows ? (
        <p role="status">{t("loading")}</p>
      ) : !rows.length ? (
        <p className="muted">{t("inviteEmpty")}</p>
      ) : (
        <ul className="invitationHistory">
          {rows.map((item) => {
            const player =
              item.status === "registered" || item.status === "suspended";
            const blocked =
              item.status === "blocked" || item.status === "suspended";
            const label = player ? t("deletePlayer") : t("deleteInvitation");
            return (
              <li key={item.inviteId}>
                <div className="invitationInfo">
                  <strong>{item.note || t("inviteNoNote")}</strong>
                  <span className="invitationState" data-state={item.status}>
                    {t(`inviteStatus.${item.status}`)}
                  </span>
                  <small>
                    {t("inviteCreated")}{" "}
                    <time dateTime={item.createdAt}>
                      {date(item.createdAt)}
                    </time>
                  </small>
                  {item.usedAt && (
                    <small>
                      {t("inviteUsed")}{" "}
                      <time dateTime={item.usedAt}>{date(item.usedAt)}</time> ·{" "}
                      <strong>{item.loginName ?? t("inviteUnknown")}</strong>
                    </small>
                  )}
                </div>
                <div className="invitationTools">
                  {item.status !== "expired" &&
                    item.status !== "historical" && (
                      <button
                        type="button"
                        className="button"
                        disabled={busy}
                        onClick={() =>
                          void change(item, blocked ? "unblock" : "block")
                        }
                      >
                        {blocked
                          ? t("inviteUnblock")
                          : player
                            ? t("blockPlayer")
                            : t("blockInvitation")}
                      </button>
                    )}
                  <button
                    type="button"
                    className="button invitationDelete"
                    disabled={busy}
                    onClick={() => void change(item, "delete")}
                  >
                    <Trash2 size={15} />
                    {label}
                  </button>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
