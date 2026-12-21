"use client";

import type { ApiIssueArea } from "@netgrid/shared";
import { useEffect, useState } from "react";
import { useLocale, useTranslations } from "use-intl/react";
import { accountRequest, AccountClientError } from "../account/account-client";

export type IssueDiagnosticMatch = {
  matchId: string;
  side: "corp" | "runner";
  matchVersion: number;
  stateVersion: number;
};

type Scope = "technical" | "full";
type ScopeStatus =
  | "not_requested"
  | "awaiting_consent"
  | "sending"
  | "stored"
  | "queued"
  | "transport_failed";
type Policy = {
  recipientId: string;
  recipientLabel: string;
  retentionDays: number;
  policyVersion: string;
};
type Offer = {
  reference: string;
  policy: Policy;
  available: Record<Scope, boolean>;
  fullRequiresBoth: boolean;
  ownFullPending: boolean;
  scopeStatuses: Record<Scope, ScopeStatus>;
};
const diagnosticPath = "/api/account/issues/diagnostics";
const scopeOptions = ["technical", "full"] as const;
const scopeStatusValues: ReadonlySet<unknown> = new Set([
  "not_requested",
  "awaiting_consent",
  "sending",
  "stored",
  "queued",
  "transport_failed",
]);

function readOffer(value: unknown): Offer | undefined {
  if (typeof value !== "object" || !value) return;
  const {
    reference,
    policy,
    available,
    fullRequiresBoth,
    ownFullPending,
    scopeStatuses,
  } = value as Offer;
  if (
    typeof reference !== "string" ||
    !reference ||
    typeof policy?.recipientId !== "string" ||
    !policy.recipientId ||
    typeof policy.recipientLabel !== "string" ||
    !policy.recipientLabel ||
    typeof policy.policyVersion !== "string" ||
    !policy.policyVersion ||
    !Number.isSafeInteger(policy.retentionDays) ||
    policy.retentionDays < 1 ||
    typeof available?.technical !== "boolean" ||
    typeof available.full !== "boolean" ||
    typeof fullRequiresBoth !== "boolean" ||
    typeof ownFullPending !== "boolean" ||
    !scopeStatusValues.has(scopeStatuses?.technical) ||
    !scopeStatusValues.has(scopeStatuses?.full)
  )
    return;
  return {
    reference,
    policy: {
      recipientId: policy.recipientId,
      recipientLabel: policy.recipientLabel,
      policyVersion: policy.policyVersion,
      retentionDays: policy.retentionDays,
    },
    available: { technical: available.technical, full: available.full },
    fullRequiresBoth,
    ownFullPending,
    scopeStatuses: {
      technical: scopeStatuses.technical,
      full: scopeStatuses.full,
    },
  };
}

function withdrawnScopes(value: unknown): Scope[] {
  if (
    typeof value !== "object" ||
    !value ||
    !("withdrawnScopes" in value) ||
    !Array.isArray(value.withdrawnScopes)
  )
    return [];
  return scopeOptions.filter((scope) =>
    (value.withdrawnScopes as unknown[]).includes(scope),
  );
}

function noLongerRevocable(status: ScopeStatus): boolean {
  return status === "sending" || status === "stored" || status === "queued";
}

function diagnosticRequest(
  csrf: string,
  seatToken: string | undefined,
  body: object,
  signal?: AbortSignal,
): Promise<unknown> {
  return accountRequest(fetch, diagnosticPath, {
    method: "POST",
    headers: {
      "x-netgrid-csrf": csrf,
      ...(seatToken ? { "x-netgrid-diagnostic-seat": seatToken } : {}),
    },
    body: JSON.stringify(body),
    ...(signal ? { signal } : {}),
  });
}

export function PrivateIssueDiagnostics({
  csrf,
  area,
  match,
  seatToken,
  webBuild,
  disabled,
  matchChanged,
  onReference,
  onBusy,
}: {
  csrf: string;
  area: ApiIssueArea;
  match: IssueDiagnosticMatch | undefined;
  seatToken: string | undefined;
  webBuild: string;
  disabled: boolean;
  matchChanged: boolean;
  onReference: (reference: string | undefined) => void;
  onBusy: (busy: boolean) => void;
}) {
  const t = useTranslations("IssueReport.diagnostics");
  const locale = useLocale();
  const [offer, setOffer] = useState<Offer>();
  const [scopes, setScopes] = useState<Scope[]>([]);
  const [revokeConfirmed, setRevokeConfirmed] = useState(false);
  const [loading, setLoading] = useState(true);
  const [attempt, setAttempt] = useState(0);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<
    "unavailable" | "stale" | "retry" | "nothingWithdrawn"
  >();
  const [withdrawn, setWithdrawn] = useState<Scope[]>([]);
  const [retryAction, setRetryAction] = useState<"submit" | "withdraw">(
    "submit",
  );

  useEffect(() => {
    const abort = new AbortController();
    const environment =
      typeof matchMedia !== "function"
        ? "unknown"
        : matchMedia("(pointer: coarse)").matches
          ? "mobile"
          : "desktop";
    void diagnosticRequest(
      csrf,
      seatToken,
      {
        action: "open",
        area,
        webBuild,
        ...match,
        client: { language: locale, environment, online: navigator.onLine },
      },
      abort.signal,
    ).then(
      (result) => {
        if (abort.signal.aborted) return;
        const next = readOffer(result);
        setOffer(next);
        if (next) onReference(next.reference);
        else setNotice("unavailable");
        setLoading(false);
      },
      () => {
        if (abort.signal.aborted) return;
        setNotice("unavailable");
        setLoading(false);
      },
    );
    return () => abort.abort();
  }, [area, csrf, locale, match, onReference, seatToken, webBuild, attempt]);

  useEffect(() => {
    if (matchChanged) {
      setScopes([]);
      setRevokeConfirmed(false);
    }
  }, [matchChanged]);

  const replacingFull =
    !!offer?.ownFullPending &&
    scopes.includes("technical") &&
    !scopes.includes("full");
  const maySubmit =
    !matchChanged && scopes.length > 0 && (!replacingFull || revokeConfirmed);
  async function send(action: "submit" | "withdraw") {
    if (!offer || disabled || busy || (action === "submit" && !maySubmit))
      return;
    setBusy(true);
    onBusy(true);
    setRetryAction(action);
    setNotice(undefined);
    setWithdrawn([]);
    try {
      const result = await diagnosticRequest(csrf, seatToken, {
        action,
        reference: offer.reference,
        recipientId: offer.policy.recipientId,
        policyVersion: offer.policy.policyVersion,
        ...(action === "submit"
          ? {
              scopes: scopeOptions.filter((scope) => scopes.includes(scope)),
              ...(replacingFull ? { revokePendingFull: true } : {}),
            }
          : {}),
      });
      const next = readOffer(result);
      if (
        !next ||
        next.reference !== offer.reference ||
        next.policy.recipientId !== offer.policy.recipientId ||
        next.policy.policyVersion !== offer.policy.policyVersion
      ) {
        setScopes([]);
        setRevokeConfirmed(false);
        setOffer(undefined);
        onReference(undefined);
        setNotice("stale");
        return;
      }
      const removed = withdrawnScopes(result);
      setOffer(next);
      setWithdrawn(removed);
      if (
        action === "submit" &&
        scopes.some((scope) => next.scopeStatuses[scope] === "transport_failed")
      ) {
        // Retry only the same active selection; never reauthorize a withdrawn full scope.
        setNotice("retry");
      } else {
        setScopes([]);
        setRevokeConfirmed(false);
        if (action === "withdraw" && removed.length === 0)
          setNotice("nothingWithdrawn");
      }
    } catch (error) {
      if (
        error instanceof AccountClientError &&
        [400, 403, 404, 409, 410, 412].includes(error.status)
      ) {
        setScopes([]);
        setRevokeConfirmed(false);
        setOffer(undefined);
        onReference(undefined);
        setNotice("stale");
      } else setNotice("retry");
    } finally {
      setBusy(false);
      onBusy(false);
    }
  }

  function refresh() {
    setScopes([]);
    setRevokeConfirmed(false);
    setWithdrawn([]);
    setOffer(undefined);
    setNotice(undefined);
    onReference(undefined);
    setLoading(true);
    setAttempt((previous) => previous + 1);
  }

  if (loading) return <small>{t("loading")}</small>;
  if (!offer) {
    return (
      <div>
        <small>
          {t(notice === "stale" || matchChanged ? "stale" : "unavailable")}
        </small>
        {notice === "stale" && !matchChanged && (
          <button
            type="button"
            className="button"
            disabled={disabled}
            onClick={refresh}
          >
            {t("refresh")}
          </button>
        )}
      </div>
    );
  }
  const retrying = notice === "retry";
  const mayWithdraw =
    offer.ownFullPending || (retrying && retryAction === "submit");
  const scopeName = (scope: Scope) =>
    t(scope === "technical" ? "technicalScope" : "fullScope");
  const labels = {
    sending: "scopeSending",
    stored: "scopeStored",
    queued: "scopeQueued",
    transport_failed: "scopeFailed",
  } as const;

  return (
    <fieldset className="privateIssueDiagnostics" disabled={disabled || busy}>
      <legend>{t("title")}</legend>
      <p>{t("purpose")}</p>
      <dl>
        <dt>{t("recipient")}</dt>
        <dd>{offer.policy.recipientLabel}</dd>
        <dt>{t("retention")}</dt>
        <dd>{t("retentionDays", { days: offer.policy.retentionDays })}</dd>
      </dl>
      {scopeOptions.map((scope) => (
        <label className="issueConsent" key={scope}>
          <input
            type="checkbox"
            checked={scopes.includes(scope)}
            disabled={
              !offer.available[scope] ||
              matchChanged ||
              retrying ||
              noLongerRevocable(offer.scopeStatuses[scope])
            }
            onChange={(event) => {
              setNotice(undefined);
              setWithdrawn([]);
              setRevokeConfirmed(false);
              setScopes(
                event.target.checked
                  ? [...scopes, scope]
                  : scopes.filter((item) => item !== scope),
              );
            }}
          />
          <span>
            {t(scope)}
            <small>
              {t(scope === "technical" ? "technicalDetails" : "fullDetails")}
            </small>
            {scope === "full" && offer.fullRequiresBoth && (
              <small>{t("both")}</small>
            )}
            {!offer.available[scope] && <small>{t("scopeUnavailable")}</small>}
          </span>
        </label>
      ))}
      {replacingFull && (
        <label className="issueConsent">
          <input
            type="checkbox"
            checked={revokeConfirmed}
            disabled={retrying || matchChanged}
            onChange={(event) => setRevokeConfirmed(event.target.checked)}
          />
          {t("revokeOnTechnical")}
        </label>
      )}
      <p>{t("hidden")}</p>
      {matchChanged && <p>{t("stale")}</p>}
      <div className="issueActions">
        <button
          className="button"
          type="button"
          disabled={!(retrying && retryAction === "withdraw") && !maySubmit}
          onClick={() => void send(retrying ? retryAction : "submit")}
        >
          {t(retrying ? "retryButton" : "send")}
        </button>
        {mayWithdraw && (
          <button
            className="button"
            type="button"
            onClick={() => void send("withdraw")}
          >
            {t("withdraw")}
          </button>
        )}
      </div>
      <div aria-live="polite">
        {offer.ownFullPending && (
          <p>
            {t(
              offer.scopeStatuses.full === "awaiting_consent"
                ? "ownPending"
                : "pendingUnconfirmed",
            )}
          </p>
        )}
        {scopeOptions.map((scope) => {
          const status = offer.scopeStatuses[scope];
          if (status === "awaiting_consent" || status === "not_requested")
            return null;
          return (
            <p key={scope}>{t(labels[status], { scope: scopeName(scope) })}</p>
          );
        })}
        {withdrawn.map((scope) => (
          <p key={`withdrawn-${scope}`}>
            {t("scopeWithdrawn", { scope: scopeName(scope) })}
          </p>
        ))}
        {(busy || notice) && <p>{t(busy ? "sending" : notice!)}</p>}
      </div>
    </fieldset>
  );
}
