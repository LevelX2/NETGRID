"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { useLocale, useTranslations } from "use-intl/react";
import { formatAppDateTime } from "../../i18n/format";
import type { AppLocale } from "../../i18n/locale";
import { AccountClientError, type AccountFetch } from "./account-client";
import { BetaAnnouncementForm } from "./BetaAnnouncement";
import {
  BetaPlayerAccounts,
  type BasicBetaAdminAccount,
} from "./BetaPlayerAccounts";
import {
  maintenanceAccountFetch,
  type MaintenanceAccountRequest,
} from "./maintenance-account-fetch";
import {
  betaTimerKeys,
  changeBetaAdmin,
  loadBetaAdmin,
  timestampMs,
  validateBetaSettings,
  type BetaAdminAction,
  type BetaAdminSnapshot,
  type BetaCapacitySettings,
  type BetaSettings,
  type BetaTimestamp,
} from "./beta-administration-client";

const switchKeys = [
  "registrationOpen",
  "admissionOpen",
  "newMatchesOpen",
] as const;
const totalsKeys = [
  "registered",
  "active",
  "occupiedSeats",
  "connectedSeats",
  "reservedSeats",
  "offeredSeats",
  "playing",
  "waiting",
  "aiMatches",
  "humanMatches",
] as const;
const settingsModes = ["off", "drain", "closed"] as const;
function useDate() {
  const locale = useLocale() as AppLocale;
  const t = useTranslations("BetaAdministration");
  return (value: BetaTimestamp | undefined) => {
    const date = timestampMs(value);
    return date === undefined
      ? t("missing")
      : formatAppDateTime(date, locale, {
          dateStyle: "short",
          timeStyle: "medium",
        });
  };
}

function SettingsForm({
  settings,
  busy,
  perform,
  onDirtyChange,
  showHeading,
}: {
  settings: BetaSettings;
  showHeading: boolean;
  busy: boolean;
  perform: (change: BetaAdminAction) => Promise<boolean>;
  onDirtyChange?: ((dirty: boolean) => void) | undefined;
}) {
  const t = useTranslations("BetaAdministration");
  const [draft, setDraft] = useState<Partial<BetaCapacitySettings>>({});
  const [invalid, setInvalid] = useState(false);
  const values = { ...settings, ...draft };
  const dirty = Object.keys(draft).length !== 0;
  useEffect(() => onDirtyChange?.(dirty), [dirty, onDirtyChange]);
  function choose<K extends keyof BetaCapacitySettings>(
    key: K,
    value: BetaCapacitySettings[K],
  ) {
    setDraft((old) => ({ ...old, [key]: value }));
    setInvalid(false);
  }
  async function submit(event: FormEvent) {
    event.preventDefault();
    if (!validateBetaSettings(values)) {
      setInvalid(true);
      return;
    }
    if (await perform({ action: "configure", settings: draft })) setDraft({});
  }
  return (
    <form
      className="accountSegmentContent"
      onSubmit={(event) => void submit(event)}
    >
      {showHeading && <h3>{t("serverControls")}</h3>}
      <p className="muted">{t("settingsHelp")}</p>
      <fieldset disabled={busy} className="betaAdminFields">
        <legend>{t("accessControls")}</legend>
        <label>
          {t("settings.limit")}{" "}
          <input
            type="number"
            min={0}
            step={1}
            required
            value={Number.isNaN(values.limit) ? "" : values.limit}
            onChange={(event) =>
              choose("limit", event.currentTarget.valueAsNumber)
            }
          />
        </label>
        {switchKeys.map((key) => (
          <label key={key}>
            <input
              type="checkbox"
              checked={values[key]}
              onChange={(event) => choose(key, event.currentTarget.checked)}
            />{" "}
            {t(`settings.${key}`)}
          </label>
        ))}
        <label>
          {t("maintenance")}{" "}
          <select
            value={values.maintenance}
            onChange={(event) =>
              choose(
                "maintenance",
                event.currentTarget.value as BetaSettings["maintenance"],
              )
            }
          >
            {settingsModes.map((mode) => (
              <option key={mode} value={mode}>
                {t(`modes.${mode}`)}
              </option>
            ))}
          </select>
        </label>
      </fieldset>
      <fieldset disabled={busy} className="betaAdminFields">
        <legend>{t("timers")}</legend>
        {betaTimerKeys.map((key) => (
          <label key={key}>
            {t(`settings.${key}`)}{" "}
            <input
              type="number"
              min={0.001}
              step={0.001}
              required
              value={Number.isNaN(values[key]) ? "" : values[key] / 1000}
              onChange={(event) =>
                choose(
                  key,
                  Math.round(event.currentTarget.valueAsNumber * 1000),
                )
              }
            />
          </label>
        ))}
      </fieldset>
      {invalid && (
        <p role="alert" className="notice">
          {t("invalidSettings")}
        </p>
      )}
      <button
        className="button"
        disabled={busy || Object.keys(draft).length === 0}
        type="submit"
      >
        {t("saveSettings")}
      </button>
    </form>
  );
}

function ServerSummary({
  snapshot,
  showHeading,
}: {
  snapshot: BetaAdminSnapshot;
  showHeading: boolean;
}) {
  const locale = useLocale();
  const t = useTranslations("BetaAdministration");
  const date = useDate();
  const number = new Intl.NumberFormat(locale, { maximumFractionDigits: 1 });
  const metric = (value: number | null | undefined) =>
    typeof value === "number" && Number.isFinite(value)
      ? number.format(value)
      : t("missing");
  return (
    <section className="accountSegmentContent">
      {showHeading && <h3>{t("utilization")}</h3>}
      <dl>
        {totalsKeys.map((key) => (
          <div key={key}>
            <dt>{t(`totals.${key}`)}</dt>
            <dd>{metric(snapshot.totals[key])}</dd>
          </div>
        ))}
      </dl>
      {snapshot.metrics?.stale && (
        <p className="notice">{t("metrics.stale")}</p>
      )}
      {snapshot.metrics ? (
        <dl>
          <div>
            <dt>{t("metrics.measuredAt")}</dt>
            <dd>{date(snapshot.metrics.measuredAt)}</dd>
          </div>
          <div>
            <dt>{t("metrics.cpuPercent")}</dt>
            <dd>{metric(snapshot.metrics.cpuPercent)}</dd>
          </div>
          <div>
            <dt>{t("metrics.ramUsedMiB")}</dt>
            <dd>{metric(snapshot.metrics.ramUsedMiB)}</dd>
          </div>
          <div>
            <dt>{t("metrics.ramTotalMiB")}</dt>
            <dd>{metric(snapshot.metrics.ramTotalMiB)}</dd>
          </div>
        </dl>
      ) : (
        <p className="muted">{t("metrics.unavailable")}</p>
      )}
    </section>
  );
}

export function BetaAdministration({
  csrfToken,
  section,
  baseAccounts,
  betaEnabled = true,
  request,
  onDirtyChange,
}: {
  csrfToken: string;
  section?: "capacity" | "controls" | "announcements" | "accounts";
  baseAccounts?: readonly BasicBetaAdminAccount[] | undefined;
  betaEnabled?: boolean;
  request?: MaintenanceAccountRequest | undefined;
  onDirtyChange?: ((dirty: boolean) => void) | undefined;
}) {
  const t = useTranslations("BetaAdministration");
  const requestRef = useRef(request);
  requestRef.current = request;
  const fetcher: AccountFetch = (input, init) =>
    (requestRef.current ? maintenanceAccountFetch(requestRef.current) : fetch)(
      input,
      init,
    );
  const [snapshot, setSnapshot] = useState<BetaAdminSnapshot>();
  const [loadError, setLoadError] = useState(false);
  const [accessDenied, setAccessDenied] = useState(false);
  const [notice, setNotice] = useState<{
    key: "saved" | "unverified" | "denied" | "rejected" | "failed";
    error?: boolean;
  }>();
  const [busy, setBusy] = useState(false);
  const [revision, setRevision] = useState(0);
  const [unavailable, setUnavailable] = useState(false);
  const [receivedAt, setReceivedAt] = useState(0);
  const writeInFlight = useRef(false);
  const readInFlight = useRef<AbortController | null>(null);
  const active = useRef(false);
  function denied(error: unknown) {
    return (
      error instanceof AccountClientError &&
      (error.status === 401 || error.status === 403)
    );
  }
  useEffect(() => {
    active.current = true;
    return () => {
      active.current = false;
    };
  }, []);
  useEffect(() => {
    if (!betaEnabled || accessDenied || unavailable) return;
    let stopped = false;
    async function refresh() {
      if (stopped || readInFlight.current || writeInFlight.current) return;
      const controller = new AbortController();
      readInFlight.current = controller;
      try {
        const data = await loadBetaAdmin(
          AbortSignal.any([controller.signal, AbortSignal.timeout(6000)]),
          fetcher,
        );
        if (stopped || controller.signal.aborted) return;
        setSnapshot(data);
        setReceivedAt(Date.now());
        setLoadError(false);
      } catch (error) {
        if (stopped || controller.signal.aborted) return;
        if (denied(error)) {
          setSnapshot(undefined);
          setAccessDenied(true);
        } else if (
          section === "accounts" &&
          baseAccounts &&
          error instanceof AccountClientError &&
          [404, 503].includes(error.status)
        ) {
          setUnavailable(true);
        } else setLoadError(true);
      } finally {
        if (readInFlight.current === controller) readInFlight.current = null;
      }
    }
    void refresh();
    const timer = window.setInterval(refresh, 5000);
    window.addEventListener("focus", refresh);
    return () => {
      stopped = true;
      window.clearInterval(timer);
      window.removeEventListener("focus", refresh);
      readInFlight.current?.abort();
      readInFlight.current = null;
    };
  }, [accessDenied, betaEnabled, revision, section, unavailable]);

  async function perform(change: BetaAdminAction): Promise<boolean> {
    if (writeInFlight.current) return false;
    writeInFlight.current = true;
    readInFlight.current?.abort();
    readInFlight.current = null;
    setBusy(true);
    setNotice(undefined);
    try {
      const result = await changeBetaAdmin(change, csrfToken, (input, init) =>
        fetcher(input, { ...init, keepalive: true }),
      );
      if (result.ok !== true) throw new Error("beta_change_unconfirmed");
      if (!active.current) return false;
      const controller = new AbortController();
      readInFlight.current = controller;
      try {
        const data = await loadBetaAdmin(
          AbortSignal.any([controller.signal, AbortSignal.timeout(6000)]),
          fetcher,
        );
        if (!active.current) return false;
        setSnapshot(data);
        setReceivedAt(Date.now());
        setLoadError(false);
        setNotice({ key: "saved" });
      } catch (error) {
        if (!active.current) return false;
        if (denied(error)) {
          setSnapshot(undefined);
          setAccessDenied(true);
        } else {
          setLoadError(true);
          setNotice({ key: "unverified" });
        }
        return false;
      } finally {
        if (readInFlight.current === controller) readInFlight.current = null;
      }
      return true;
    } catch (error) {
      if (!active.current) return false;
      if (denied(error)) {
        setSnapshot(undefined);
        setAccessDenied(true);
      } else {
        const rejected =
          error instanceof AccountClientError &&
          [400, 409, 422].includes(error.status);
        setNotice({ key: rejected ? "rejected" : "failed", error: true });
        setRevision((value) => value + 1);
      }
      return false;
    } finally {
      writeInFlight.current = false;
      if (active.current) setBusy(false);
    }
  }

  const show = (name: NonNullable<typeof section>) =>
    section === undefined || section === name;
  return (
    <section className="accountSegmentContent betaAdminPanel">
      {section === undefined && <h2>{t("title")}</h2>}
      {accessDenied && (
        <p role="alert" className="notice">
          {t("messages.denied")}
        </p>
      )}
      {loadError && (
        <p role="alert" className="notice">
          {t(snapshot ? "stale" : "loadFailed")}{" "}
          <button
            type="button"
            className="button"
            onClick={() => setRevision((value) => value + 1)}
          >
            {t("retry")}
          </button>
        </p>
      )}
      {!snapshot &&
        betaEnabled &&
        !unavailable &&
        !loadError &&
        !accessDenied && (
          <p className="muted" role="status">
            {t("loading")}
          </p>
        )}
      {notice && !accessDenied && (
        <p className="notice" role={notice.error ? "alert" : "status"}>
          {t(`messages.${notice.key}`)}
        </p>
      )}
      {snapshot && !accessDenied && show("capacity") && (
        <ServerSummary
          snapshot={snapshot}
          showHeading={section === undefined}
        />
      )}
      {snapshot && !accessDenied && show("controls") && (
        <SettingsForm
          settings={snapshot.settings}
          showHeading={section === undefined}
          busy={busy || loadError}
          perform={perform}
          onDirtyChange={onDirtyChange}
        />
      )}
      {snapshot && !accessDenied && show("announcements") && (
        <BetaAnnouncementForm
          value={snapshot.settings}
          showHeading={section === undefined}
          busy={busy || loadError}
          perform={perform}
          onDirtyChange={onDirtyChange}
        />
      )}
      {show("accounts") && !accessDenied && (snapshot || baseAccounts) && (
        <BetaPlayerAccounts
          accounts={snapshot?.accounts}
          baseAccounts={baseAccounts}
          now={snapshot?.now ?? receivedAt}
          busy={busy || loadError}
          perform={perform}
        />
      )}
    </section>
  );
}
