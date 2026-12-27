"use client";
import type { ApiIssueArea } from "@netgrid/shared";
import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useIssueWindow } from "./useIssueWindow";
import { Bug, ExternalLink, Move, X } from "lucide-react";
import { useTranslations } from "use-intl/react";
import { NETGRID_BUILD_INFO } from "../../lib/app-build-info";
import { accountRequest, AccountClientError } from "../account/account-client";

import {
  PrivateIssueDiagnostics,
  type IssueDiagnosticMatch,
} from "./PrivateIssueDiagnostics";

type ReportKind = "bug" | "feedback";
type ReportMatch = Pick<
  IssueDiagnosticMatch,
  "matchId" | "matchVersion" | "stateVersion"
>;
export type ReportOptions = {
  csrf?: string | undefined;
  area: ApiIssueArea;
  publicReporting?: boolean | undefined;
  privateDiagnostics?: boolean | undefined;
  match?: ReportMatch | undefined;
  diagnosticSeat?: Pick<IssueDiagnosticMatch, "matchId" | "side"> & {
    seatToken: string;
  };
};
const issues = "https://github.com/LevelX2/NETGRID/issues";
export function ReportIssue({
  csrf,
  match,
  diagnosticSeat,
  publicReporting = true,
  privateDiagnostics = false,
  area,
}: ReportOptions & { csrf: string }) {
  const t = useTranslations("IssueReport");
  const title = t(publicReporting ? "title" : "diagnostics.title");
  const trigger = useRef<HTMLButtonElement>(null);
  const [snapshot, setSnapshot] = useState<{
    area: ApiIssueArea;
    match: ReportMatch | undefined;
    diagnosticMatch: IssueDiagnosticMatch | undefined;
    seatToken: string | undefined;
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
  const [diagnosticReference, setDiagnosticReference] = useState<string>();
  const [diagnosticBusy, setDiagnosticBusy] = useState(false);
  const [dialogOpen, setDialogOpen] = useState(false);
  const { dialog, handle } = useIssueWindow(dialogOpen, busy || diagnosticBusy);
  const [previewLines, setPreviewLines] = useState<string[]>();
  const bindDiagnosticReference = useCallback(
    (reference: string | undefined) => {
      setDiagnosticReference(reference);
      // The public payload changed, regardless of private consent.
      setConsent(false);
    },
    [],
  );
  const matchChanged =
    snapshot?.diagnosticMatch !== undefined &&
    (snapshot.diagnosticMatch.matchId !== diagnosticSeat?.matchId ||
      snapshot.diagnosticMatch.side !== diagnosticSeat.side ||
      snapshot.seatToken !== diagnosticSeat.seatToken);
  const webBuild = NETGRID_BUILD_INFO.buildNumber;
  const reportedWebBuild = /^\d{1,12}$/.test(webBuild) ? webBuild : undefined;
  const version =
    "NETGRID " +
    NETGRID_BUILD_INFO.productVersion +
    (reportedWebBuild ? " · Web " + reportedWebBuild : "") +
    (snapshot?.match
      ? " · MatchVersion " +
        snapshot.match.matchVersion +
        " · StateVersion " +
        snapshot.match.stateVersion
      : "");
  const publicDiagnosticReference =
    privateDiagnostics && !matchChanged ? diagnosticReference : undefined;
  useEffect(() => {
    setPreviewLines(undefined);
    if (!publicReporting || !dialogOpen || !snapshot || diagnosticBusy) return;
    const controller = new AbortController();
    void accountRequest<{ lines: string[] }>(
      fetch,
      "/api/account/issues/preview",
      {
        method: "POST",
        headers: { "x-netgrid-csrf": csrf },
        signal: controller.signal,
        body: JSON.stringify({
          webBuild: reportedWebBuild,
          area: snapshot.area,
          ...snapshot.match,
          diagnosticReference: publicDiagnosticReference,
        }),
      },
    )
      .then(({ lines }) => {
        if (
          !controller.signal.aborted &&
          Array.isArray(lines) &&
          lines.every((line) => typeof line === "string")
        )
          setPreviewLines(lines);
      })
      .catch(() => {
        // The client-reported values stay visible if server preview is unavailable.
      });
    return () => controller.abort();
  }, [
    publicReporting,
    dialogOpen,
    csrf,
    snapshot,
    publicDiagnosticReference,
    reportedWebBuild,
    diagnosticBusy,
  ]);
  const ready = description.trim().length >= 10 && !busy && !diagnosticBusy;
  async function publish() {
    if (
      !publicReporting ||
      !snapshot ||
      !consent ||
      !ready ||
      number ||
      unconfirmed
    )
      return;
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
          webBuild: reportedWebBuild,
          confirmed: true,
          area: snapshot.area,
          ...snapshot.match,
          ...(publicDiagnosticReference
            ? { diagnosticReference: publicDiagnosticReference }
            : {}),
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
        ref={trigger}
        className="button iconOnly"
        type="button"
        aria-label={title}
        title={title}
        onClick={() => {
          setSnapshot({
            area,
            diagnosticMatch: match &&
              diagnosticSeat && {
                matchId: diagnosticSeat.matchId,
                side: diagnosticSeat.side,
                matchVersion: match.matchVersion,
                stateVersion: match.stateVersion,
              },
            seatToken:
              match && diagnosticSeat ? diagnosticSeat.seatToken : undefined,
            match: match && {
              matchId: match.matchId,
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
          setDiagnosticReference(undefined);
          setDiagnosticBusy(false);
          setDialogOpen(true);
        }}
      >
        <Bug size={16} aria-hidden="true" />
      </button>
      {dialogOpen &&
        createPortal(
          <dialog
            className="issueReport"
            ref={dialog}
            aria-label={title}
            onCancel={(event) => {
              if (busy || diagnosticBusy) event.preventDefault();
            }}
            onClose={() => {
              setDialogOpen(false);
              trigger.current?.focus({ preventScroll: true });
            }}
            onKeyDown={(event) => event.stopPropagation()}
          >
            <div className="issueReportContent">
              <header>
                <h2 {...handle}>
                  <Move size={16} aria-hidden="true" />
                  {title}
                </h2>
                <button
                  className="button iconOnly"
                  type="button"
                  disabled={busy || diagnosticBusy}
                  onClick={() => dialog.current?.close()}
                  aria-label={t("close")}
                >
                  <X size={17} />
                </button>
              </header>
              {publicReporting && (
                <>
                  <p>{t("privacy")}</p>
                  {publicDiagnosticReference && (
                    <small>{t("diagnostics.publicReference")}</small>
                  )}
                  <label>
                    {t("kind")}
                    <select
                      value={kind}
                      disabled={busy || !!number || unconfirmed}
                      onChange={(event) => {
                        setKind(
                          event.target.value === "feedback"
                            ? "feedback"
                            : "bug",
                        );
                        setConsent(false);
                        setStatus(undefined);
                      }}
                    >
                      <option value="bug">{t("bug")}</option>
                      <option value="feedback">{t("feedback")}</option>
                    </select>
                  </label>
                  <label>
                    {t(
                      kind === "feedback"
                        ? "feedbackDescription"
                        : "description",
                    )}
                    <textarea
                      rows={6}
                      maxLength={1600}
                      placeholder={t(
                        kind === "feedback" ? "feedbackPrompt" : "prompt",
                      )}
                      value={description}
                      readOnly={busy || !!number || unconfirmed}
                      onChange={(event) => {
                        setDescription(event.target.value);
                        setConsent(false);
                        setStatus(undefined);
                      }}
                    />
                  </label>
                </>
              )}
              {snapshot && (
                <small>
                  {t("area", { name: t(`areas.${snapshot.area}`) })}
                </small>
              )}
              {previewLines ? (
                <div data-testid="issue-public-metadata">
                  {previewLines.map((line) => (
                    <div key={line}>
                      <small>{line}</small>
                    </div>
                  ))}
                </div>
              ) : (
                <small>{version}</small>
              )}
              {snapshot?.match && <small>{t("clock")}</small>}
              {privateDiagnostics && dialogOpen && snapshot && (
                <PrivateIssueDiagnostics
                  csrf={csrf}
                  seatToken={snapshot.seatToken}
                  area={snapshot.area}
                  match={snapshot.diagnosticMatch}
                  matchChanged={matchChanged}
                  webBuild={webBuild}
                  disabled={busy}
                  onReference={bindDiagnosticReference}
                  onBusy={setDiagnosticBusy}
                />
              )}
              {publicReporting && !number && !unconfirmed && (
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
              {publicReporting && (
                <div className="issueActions">
                  {publicReporting && !number && !unconfirmed && (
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
              )}
              {publicReporting && status && <p role="status">{t(status)}</p>}
            </div>
          </dialog>,
          document.body,
        )}
    </>
  );
}
