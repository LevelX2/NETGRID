"use client";
import type { ApiIssueArea } from "@netgrid/shared";
import { useRef, useState } from "react";
import { Bug, ExternalLink, X } from "lucide-react";
import { useTranslations } from "use-intl/react";
import { NETGRID_BUILD_INFO } from "../../lib/app-build-info";
import { accountRequest, AccountClientError } from "../account/account-client";

type ReportKind = "bug" | "feedback";
type MatchVersions = { matchVersion: number; stateVersion: number };
export type ReportOptions = {
  csrf?: string | undefined;
  area: ApiIssueArea;
  match?: MatchVersions | undefined;
};
const issues = "https://github.com/LevelX2/NETGRID/issues";
export function ReportIssue({
  csrf,
  match,
  area,
}: ReportOptions & { csrf: string }) {
  const t = useTranslations("IssueReport");
  const modal = useRef<HTMLDialogElement>(null);
  const [snapshot, setSnapshot] = useState<{
    area: ApiIssueArea;
    match: MatchVersions | undefined;
  }>();
  const [kind, setKind] = useState<ReportKind>("bug");
  const [description, setDescription] = useState("");
  const [status, setStatus] = useState<
    "invalid" | "limit" | "unknown" | "published" | "duplicate"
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
    (snapshot?.match
      ? " · MatchVersion " +
        snapshot.match.matchVersion +
        " · StateVersion " +
        snapshot.match.stateVersion
      : "");
  const ready = description.trim().length >= 10 && !busy;
  async function publish() {
    if (!snapshot || !consent || !ready || number || unconfirmed) return;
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
          kind,
          text: description.trim(),
          webBuild,
          confirmed: true,
          area: snapshot.area,
          ...snapshot.match,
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
        className="button iconOnly"
        type="button"
        aria-label={t("title")}
        title={t("title")}
        onClick={() => {
          setSnapshot({
            area,
            match: match && {
              stateVersion: match.stateVersion,
              matchVersion: match.matchVersion,
            },
          });
          setStatus(undefined);
          setKind("bug");
          setDescription("");
          setConsent(false);
          setNumber(undefined);
          setUnconfirmed(false);
          modal.current?.showModal();
        }}
      >
        <Bug size={16} aria-hidden="true" />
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
            {t("kind")}
            <select
              value={kind}
              disabled={busy || !!number || unconfirmed}
              onChange={(event) => {
                setKind(event.target.value === "feedback" ? "feedback" : "bug");
                setConsent(false);
                setStatus(undefined);
              }}
            >
              <option value="bug">{t("bug")}</option>
              <option value="feedback">{t("feedback")}</option>
            </select>
          </label>
          <label>
            {t(kind === "feedback" ? "feedbackDescription" : "description")}
            <textarea
              rows={6}
              maxLength={1600}
              placeholder={t(kind === "feedback" ? "feedbackPrompt" : "prompt")}
              value={description}
              readOnly={busy || !!number || unconfirmed}
              onChange={(event) => {
                setDescription(event.target.value);
                setConsent(false);
                setStatus(undefined);
              }}
            />
          </label>
          {snapshot && (
            <small>{t("area", { name: t(`areas.${snapshot.area}`) })}</small>
          )}
          <small>{version}</small>
          {snapshot?.match && <small>{t("clock")}</small>}
          {!number && !unconfirmed && (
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
            {!number && !unconfirmed && (
              <button
                type="button"
                className="button primary"
                disabled={!consent || !ready}
                onClick={() => void publish()}
              >
                {t(busy ? "sending" : "publish")}
              </button>
            )}
            <a
              className="button"
              rel="noopener noreferrer"
              target="_blank"
              referrerPolicy="no-referrer"
              href={number ? issues + "/" + number : issues}
            >
              <ExternalLink size={15} />
              {number ? "#" + number : t("list")}
            </a>
          </div>
          {status && <p role="status">{t(status)}</p>}
        </div>
      </dialog>
    </>
  );
}
