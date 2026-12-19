"use client";
import { useRef, useState } from "react";
import { Bug, ExternalLink, X } from "lucide-react";
import { useTranslations } from "use-intl/react";
import { NETGRID_BUILD_INFO } from "../../lib/app-build-info";
import { copyTextToClipboard } from "../../lib/clipboard";
import { accountRequest, AccountClientError } from "../account/account-client";

type Snapshot = { matchVersion: number; stateVersion: number };
export type ReportOptions = {
  csrf?: string | undefined;
  match?: Snapshot | undefined;
};
const issues = "https://github.com/LevelX2/NETGRID/issues";
export function ReportIssue({
  csrf,
  match,
  compact = false,
}: ReportOptions & { compact?: boolean }) {
  const t = useTranslations("IssueReport");
  const modal = useRef<HTMLDialogElement>(null);
  const [snapshot, setSnapshot] = useState<Snapshot>();
  const [description, setDescription] = useState("");
  const [status, setStatus] = useState<
    | "copied"
    | "failed"
    | "invalid"
    | "limit"
    | "unknown"
    | "published"
    | "duplicate"
  >();
  const [number, setNumber] = useState<number>();
  const [busy, setBusy] = useState(false);
  const [consent, setConsent] = useState(false);
  const [unconfirmed, setUnconfirmed] = useState(false);
  const webBuild = NETGRID_BUILD_INFO.buildNumber;
  const version =
    "NETGRID " +
    NETGRID_BUILD_INFO.productVersion +
    " · Web " +
    webBuild +
    (snapshot
      ? " · MatchVersion " +
        snapshot.matchVersion +
        " · StateVersion " +
        snapshot.stateVersion
      : "");
  const ready = description.trim().length >= 10 && !busy;
  async function publish() {
    if (!csrf || !consent || !ready || number || unconfirmed) return;
    setBusy(true);
    setStatus(undefined);
    try {
      const result = await accountRequest<{
        number: number;
        status: "published" | "duplicate";
      }>(fetch, "/api/account/issues", {
        method: "POST",
        headers: { "x-netgrid-csrf": csrf },
        body: JSON.stringify({
          text: description.trim(),
          webBuild,
          confirmed: true,
          ...snapshot,
        }),
      });
      if (
        !Number.isSafeInteger(result.number) ||
        result.number < 1 ||
        !["duplicate", "published"].includes(result.status)
      )
        throw Error("issue_unconfirmed");
      setNumber(result.number);
      setStatus(result.status);
    } catch (e) {
      const code = e instanceof AccountClientError ? e.status : 0;
      if (code === 400) setStatus("invalid");
      else if (code === 429) setStatus("limit");
      else {
        setStatus("unknown");
        setUnconfirmed(true);
      }
    } finally {
      setBusy(false);
    }
  }
  return (
    <>
      <button
        className={compact ? "button iconOnly" : "button"}
        type="button"
        aria-label={t("title")}
        title={t("title")}
        onClick={() => {
          setSnapshot(
            match
              ? {
                  stateVersion: match.stateVersion,
                  matchVersion: match.matchVersion,
                }
              : undefined,
          );
          setStatus(undefined);
          setDescription("");
          setConsent(false);
          setNumber(undefined);
          setUnconfirmed(false);
          modal.current?.showModal();
        }}
      >
        <Bug size={16} aria-hidden="true" />
        {!compact && t("title")}
      </button>
      <dialog
        className="issueReport"
        ref={modal}
        aria-label={t("title")}
        onCancel={(event) => {
          if (busy) event.preventDefault();
        }}
        onKeyDown={(event) => event.stopPropagation()}
      >
        <div className="issueReportContent">
          <header>
            <h2>{t("title")}</h2>
            <button
              className="button iconOnly"
              type="button"
              disabled={busy}
              onClick={() => modal.current?.close()}
              aria-label={t("close")}
            >
              <X size={17} />
            </button>
          </header>
          <p>{t("privacy")}</p>
          <label>
            {t("description")}
            <textarea
              rows={6}
              maxLength={1600}
              placeholder={t("prompt")}
              value={description}
              readOnly={busy || !!number || unconfirmed}
              onChange={(event) => {
                setDescription(event.target.value);
                setConsent(false);
                setStatus(undefined);
              }}
            />
          </label>
          <small>{version}</small>
          {snapshot && <small>{t("clock")}</small>}
          {csrf && !number && !unconfirmed && (
            <label className="issueConsent">
              <input
                type="checkbox"
                checked={consent}
                disabled={!ready}
                onChange={(event) => setConsent(event.target.checked)}
              />
              {t("confirm")}
            </label>
          )}
          <div className="issueActions">
            {csrf && !number && !unconfirmed && (
              <button
                type="button"
                className="button primary"
                disabled={!consent || !ready}
                onClick={() => void publish()}
              >
                {t(busy ? "sending" : "publish")}
              </button>
            )}
            {!csrf && (
              <button
                type="button"
                className="button"
                disabled={!ready}
                onClick={async () =>
                  setStatus(
                    (await copyTextToClipboard(
                      description.trim() + "\n\n" + version,
                    ))
                      ? "copied"
                      : "failed",
                  )
                }
              >
                {t("copy")}
              </button>
            )}
            <a
              className="button"
              rel="noopener noreferrer"
              target="_blank"
              referrerPolicy="no-referrer"
              href={
                number ? issues + "/" + number : csrf ? issues : issues + "/new"
              }
            >
              <ExternalLink size={15} />
              {number ? "#" + number : t(csrf ? "list" : "open")}
            </a>
          </div>
          {status && <p role="status">{t(status)}</p>}
        </div>
      </dialog>
    </>
  );
}
