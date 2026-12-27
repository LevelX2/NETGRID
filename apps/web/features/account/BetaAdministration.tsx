"use client";

import {
  useEffect,
  useId,
  useRef,
  useState,
  type FormEvent,
  type ReactNode,
} from "react";
import { isReleaseChannel, RELEASE_CHANNELS } from "@netgrid/shared";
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
  interruptionTimerKeys,
  interruptionCapacityKeys,
  changeBetaAdmin,
  loadBetaAdmin,
  timestampMs,
  validAiMatchLimit,
  validateBetaSettings,
  type BetaAdminAction,
  type BetaAdminSnapshot,
  type BetaCapacitySettings,
  type BetaSettings,
  type BetaTimestamp,
} from "./beta-administration-client";

const switchKeys = [
  "registrationOpen",
  "selfRegistrationOpen",
  "registrationWithoutEmailOpen",
  "admissionOpen",
  "newMatchesOpen",
  "aiVsAiOpen",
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
  "aiMatchesInUse",
  "humanMatches",
] as const;
const settingsModes = ["off", "drain", "closed"] as const;
const controlTimerGroups = [
  ["connection", ["disconnectGraceMs", "offerMs"]],
  ["menu", ["menuWarningMs", "menuIdleMs"]],
  ["ai", ["aiWarningMs", "aiIdleMs"]],
] as const;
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
  emailMode,
  busy,
  perform,
  onDirtyChange,
  showHeading,
  maintenance = false,
  saving = false,
  feedback,
}: {
  settings: BetaSettings;
  emailMode: BetaAdminSnapshot["accountEmailMode"];
  maintenance?: boolean;
  saving?: boolean;
  feedback?: ReactNode;
  showHeading: boolean;
  busy: boolean;
  perform: (change: BetaAdminAction) => Promise<boolean>;
  onDirtyChange?: ((dirty: boolean) => void) | undefined;
}) {
  const t = useTranslations("BetaAdministration");
  const [draft, setDraft] = useState<Partial<BetaCapacitySettings>>({});
  const [invalid, setInvalid] = useState(false);
  const values = { ...settings, ...draft };
  const id = useId();
  const dirty = Object.keys(draft).length !== 0;
  const emailFixed = emailMode !== "optional";
  const switchValue = (
    key: (typeof switchKeys)[number],
    source: BetaCapacitySettings,
  ) =>
    key === "registrationWithoutEmailOpen" && emailFixed
      ? emailMode === "off"
      : source[key];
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
  const timerOrderInvalid = (key: (typeof betaTimerKeys)[number]) =>
    key === "menuIdleMs" || key === "menuWarningMs"
      ? values.menuWarningMs >= values.menuIdleMs
      : key === "aiIdleMs" || key === "aiWarningMs"
        ? values.aiWarningMs >= values.aiIdleMs
        : false;
  function timer(key: (typeof betaTimerKeys)[number]) {
    const badValue = !Number.isSafeInteger(values[key]) || values[key] <= 0;
    const problem =
      invalid &&
      (badValue
        ? "positiveDuration"
        : timerOrderInvalid(key)
          ? "warningBeforeIdle"
          : undefined);
    const describedBy = `${id}-${key}-unit`;
    const field = (
      <label key={key}>
        <span>{t(`settings.${key}`)}</span>{" "}
        <input
          type="number"
          min={0.001}
          step={0.001}
          required
          value={Number.isNaN(values[key]) ? "" : values[key] / 1000}
          aria-invalid={maintenance && problem ? true : undefined}
          aria-describedby={
            maintenance
              ? describedBy + (problem ? ` ${id}-${key}-error` : "")
              : undefined
          }
          onChange={(event) =>
            choose(key, Math.round(event.currentTarget.valueAsNumber * 1000))
          }
        />
      </label>
    );
    return maintenance ? (
      <div className="maintenanceControlTimer" key={key}>
        {field}
        <span id={describedBy} className="muted">
          {t("controlView.seconds")}
        </span>
        {problem && (
          <small id={`${id}-${key}-error`}>{t(`controlView.${problem}`)}</small>
        )}
      </div>
    ) : (
      field
    );
  }
  const saveButton = (
    <button
      className={maintenance ? "button primary" : "button"}
      disabled={busy || !dirty}
      type="submit"
    >
      {maintenance && saving ? t("controlView.saving") : t("saveSettings")}
    </button>
  );
  return (
    <form
      className={
        maintenance
          ? "accountSegmentContent maintenanceControlsForm"
          : "accountSegmentContent"
      }
      noValidate={maintenance}
      aria-label={maintenance ? t("controlView.draftTitle") : undefined}
      onSubmit={(event) => void submit(event)}
    >
      {showHeading && <h3>{t("serverControls")}</h3>}
      {maintenance && (
        <section
          className="maintenanceControlsConfirmed"
          aria-labelledby={`${id}-confirmed`}
        >
          <h2 id={`${id}-confirmed`}>{t("controlView.confirmed")}</h2>
          <dl>
            {switchKeys.map((key) => (
              <div key={key}>
                <dt>{t(`settings.${key}`)}</dt>
                <dd>
                  {t(
                    switchValue(key, settings)
                      ? "controlView.on"
                      : "controlView.off",
                  )}
                </dd>
              </div>
            ))}
            <div>
              <dt>{t("maintenance")}</dt>
              <dd>{t(`modes.${settings.maintenance}`)}</dd>
            </div>
          </dl>
          <p className="muted">{t("controlView.confirmedHelp")}</p>
        </section>
      )}
      {maintenance && <h2>{t("controlView.draftTitle")}</h2>}
      <p className="muted">{t("settingsHelp")}</p>
      <fieldset disabled={busy} className="betaAdminFields">
        <legend>{t("accessControls")}</legend>
        <label className={maintenance ? "maintenanceControlsLimit" : undefined}>
          {t("settings.limit")}{" "}
          <input
            type="number"
            min={0}
            step={1}
            required
            aria-invalid={
              maintenance &&
              invalid &&
              (!Number.isSafeInteger(values.limit) || values.limit < 0)
                ? true
                : undefined
            }
            value={Number.isNaN(values.limit) ? "" : values.limit}
            onChange={(event) =>
              choose("limit", event.currentTarget.valueAsNumber)
            }
          />
        </label>
        <label className={maintenance ? "maintenanceControlsLimit" : undefined}>
          {t("settings.aiMatchLimit")}{" "}
          <input
            type="number"
            min={0}
            step={1}
            placeholder={t("aiMatchLimitUnlimited")}
            aria-describedby={`${id}-aiMatchLimit-help`}
            aria-invalid={
              maintenance && invalid && !validAiMatchLimit(values.aiMatchLimit)
                ? true
                : undefined
            }
            value={
              values.aiMatchLimit === null || Number.isNaN(values.aiMatchLimit)
                ? ""
                : values.aiMatchLimit
            }
            onChange={(event) => {
              const { validity, value, valueAsNumber } = event.currentTarget;
              // Only a really empty field means unlimited, not unreadable input.
              choose(
                "aiMatchLimit",
                value === "" && !validity.badInput ? null : valueAsNumber,
              );
            }}
          />
        </label>
        <p id={`${id}-aiMatchLimit-help`} className="muted">
          {t("aiMatchLimitHelp")}
        </p>
        {switchKeys.map((key) => {
          const fixed = key === "registrationWithoutEmailOpen" && emailFixed;
          const field = (
            <label key={key}>
              <input
                type="checkbox"
                checked={switchValue(key, values)}
                disabled={fixed}
                aria-describedby={maintenance ? `${id}-${key}-help` : undefined}
                onChange={(event) => choose(key, event.currentTarget.checked)}
              />{" "}
              {t(`settings.${key}`)}
            </label>
          );
          return maintenance ? (
            <div key={key} className="maintenanceControlsSwitch">
              {field}
              <p id={`${id}-${key}-help`} className="muted">
                {t(
                  fixed
                    ? `controlView.emailFixed.${emailMode}`
                    : `controlView.effects.${key}`,
                )}
              </p>
            </div>
          ) : (
            field
          );
        })}
        <label>
          {t("maintenance")}{" "}
          <select
            aria-describedby={maintenance ? `${id}-mode-help` : undefined}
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
        {maintenance && (
          <p
            id={`${id}-mode-help`}
            className={
              values.maintenance === "closed"
                ? "notice maintenanceControlsCaution"
                : "muted"
            }
          >
            {t(`controlView.modeEffects.${values.maintenance}`)}
          </p>
        )}
      </fieldset>
      <fieldset disabled={busy} className="betaAdminFields">
        <legend>{t("timers")}</legend>
        {maintenance
          ? controlTimerGroups.map(([group, keys]) => (
              <section
                className="maintenanceControlsTimerGroup"
                key={group}
                aria-labelledby={`${id}-${group}`}
              >
                <h3 id={`${id}-${group}`}>
                  {t(`controlView.timerGroups.${group}`)}
                </h3>
                <div>{keys.map(timer)}</div>
              </section>
            ))
          : betaTimerKeys.map(timer)}
      </fieldset>
      <fieldset disabled={busy} className="betaAdminFields">
        <legend>{t("interruption.title")}</legend>
        <p className="muted">{t("interruption.help")}</p>
        {interruptionTimerKeys.map((key) => (
          <label key={key}>
            <span>
              {t(`interruption.${key}`)} ({t("controlView.seconds")})
            </span>
            <input
              type="number"
              required
              min={0.001}
              max={604800}
              step={0.001}
              value={Number.isFinite(values[key]) ? values[key] / 1000 : ""}
              onChange={(event) =>
                choose(
                  key,
                  Math.round(event.currentTarget.valueAsNumber * 1000),
                )
              }
            />
          </label>
        ))}
        {interruptionCapacityKeys.map((key) => (
          <label key={key}>
            <span>{t(`interruption.${key}`)}</span>
            <input
              type="number"
              required
              min={1}
              max={100}
              step={1}
              value={Number.isFinite(values[key]) ? values[key] : ""}
              onChange={(event) =>
                choose(key, event.currentTarget.valueAsNumber)
              }
            />
          </label>
        ))}
        <label>
          <span>{t("interruption.consciousStorageDays")}</span>
          <input
            type="number"
            required
            min={1}
            max={3650}
            step={1}
            value={
              Number.isFinite(values.consciousStorageDays)
                ? values.consciousStorageDays
                : ""
            }
            onChange={(event) =>
              choose("consciousStorageDays", event.currentTarget.valueAsNumber)
            }
            data-testid="conscious-storage-days"
          />
        </label>
        <p className="muted">{t("interruption.consciousStorageHelp")}</p>
        <p className="muted">{t("interruption.order")}</p>
      </fieldset>
      {invalid && (
        <p role="alert" className="notice">
          {t("invalidSettings")}
        </p>
      )}
      {maintenance ? (
        <div className="maintenanceControlsSave">
          {saveButton}
          <p role="status" className="muted">
            {t(
              saving
                ? "controlView.saving"
                : dirty
                  ? "controlView.unsaved"
                  : "controlView.noDraft",
            )}
          </p>
          {feedback}
        </div>
      ) : (
        saveButton
      )}
    </form>
  );
}

const legalFields = [
  ["imprint", 6, 4_000],
  ["privacyDe", 20, 30_000],
  ["privacyEn", 20, 30_000],
  ["privacyFr", 20, 30_000],
  ["termsDe", 14, 15_000],
  ["termsEn", 14, 15_000],
  ["termsFr", 14, 15_000],
] as const;

function LegalPagesForm({
  value,
  busy,
  saving,
  perform,
  onDirtyChange,
}: {
  value: BetaAdminSnapshot["legalPages"];
  busy: boolean;
  saving: boolean;
  perform: (change: BetaAdminAction) => Promise<boolean>;
  onDirtyChange?: ((dirty: boolean) => void) | undefined;
}) {
  const t = useTranslations("BetaAdministration.legalPages");
  const id = useId();
  const [draft, setDraft] = useState<Partial<typeof value>>({});
  const values = { ...value, ...draft };
  const dirty = legalFields.some(([key]) => values[key] !== value[key]);
  useEffect(() => onDirtyChange?.(dirty), [dirty, onDirtyChange]);
  async function submit(event: FormEvent) {
    event.preventDefault();
    if (await perform({ action: "setLegalPages", ...values })) setDraft({});
  }
  return (
    <form
      className="accountSegmentContent maintenanceControlsForm"
      onSubmit={(event) => void submit(event)}
    >
      <p id={`${id}-help`} className="muted maintenanceLegalHelp">
        {t("help")}
      </p>
      <fieldset
        disabled={busy}
        className="maintenanceLegalFields"
        aria-label={t("title")}
      >
        {legalFields.map(([key, rows, maxLength]) => (
          <div key={key} className="maintenanceLegalText">
            <label htmlFor={`${id}-${key}`}>{t(key)}</label>
            <textarea
              id={`${id}-${key}`}
              rows={rows}
              maxLength={maxLength}
              value={values[key]}
              aria-describedby={`${id}-help`}
              onChange={(event) => {
                const text = event.currentTarget.value;
                setDraft((old) => ({ ...old, [key]: text }));
              }}
            />
          </div>
        ))}
      </fieldset>
      <div className="maintenanceControlsSave">
        <button
          className="button primary"
          type="submit"
          disabled={busy || !dirty}
        >
          {t(saving ? "saving" : "save")}
        </button>
        {dirty && (
          <p role="status" className="muted">
            {t("draft")}
          </p>
        )}
      </div>
    </form>
  );
}

function ReleaseChannelControl({
  value,
  busy,
  perform,
}: {
  value: NonNullable<BetaAdminSnapshot["releaseChannel"]>;
  busy: boolean;
  perform: (change: BetaAdminAction) => Promise<boolean>;
}) {
  const t = useTranslations("BetaAdministration.releaseChannel");
  const id = useId();
  return (
    <section className="accountSegmentContent maintenanceControlsForm">
      <fieldset
        disabled={busy || value.build === null}
        className="betaAdminFields"
      >
        <legend>{t("title")}</legend>
        <label>
          {t("label")}{" "}
          <select
            aria-describedby={`${id}-help`}
            value={value.override ?? "auto"}
            onChange={(event) => {
              const channel = event.currentTarget.value;
              void perform({
                action: "setReleaseChannel",
                channel: isReleaseChannel(channel) ? channel : null,
              });
            }}
          >
            <option value="auto">
              {t("automatic", {
                channel: t(value.detected ?? "unknown"),
              })}
            </option>
            {RELEASE_CHANNELS.map((channel) => (
              <option key={channel} value={channel}>
                {t(channel)}
              </option>
            ))}
          </select>
        </label>
        <p id={`${id}-help`} className="muted">
          {t("help")}
        </p>
      </fieldset>
    </section>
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

function MaintenanceCapacitySummary({
  snapshot,
}: {
  snapshot: BetaAdminSnapshot;
}) {
  const locale = useLocale();
  const t = useTranslations("BetaAdministration");
  const date = useDate();
  const number = new Intl.NumberFormat(locale, { maximumFractionDigits: 1 });
  const percent = new Intl.NumberFormat(locale, {
    style: "percent",
    maximumFractionDigits: 1,
  });
  const finite = (value: unknown): value is number =>
    typeof value === "number" && Number.isFinite(value) && value >= 0;
  const count = (value: number | undefined) =>
    finite(value) ? number.format(value) : t("missing");
  // The backend reports binary mebibytes. Do not relabel them as SI megabytes.
  const memory = (value: number | null | undefined) =>
    finite(value)
      ? t("capacityView.mebibytes", { value: number.format(value) })
      : t("missing");
  const { totals, settings, metrics } = snapshot;
  const occupied =
    finite(totals.occupiedSeats) && finite(settings.limit) && settings.limit > 0
      ? t("capacityView.usedOfLimit", {
          used: number.format(totals.occupiedSeats),
          limit: number.format(settings.limit),
        })
      : count(totals.occupiedSeats);
  const aiMatchesInUse =
    finite(totals.aiMatchesInUse) && finite(settings.aiMatchLimit)
      ? t("capacityView.usedOfLimit", {
          used: number.format(totals.aiMatchesInUse),
          limit: number.format(settings.aiMatchLimit),
        })
      : count(totals.aiMatchesInUse);
  const primary = [
    ["occupiedSeats", occupied],
    ["waiting", count(totals.waiting)],
  ] as const;
  const supplementary = [
    "connectedSeats",
    "reservedSeats",
    "offeredSeats",
    "registered",
    "active",
  ] as const;
  const games = [
    ["humanMatches", count(totals.humanMatches)],
    ["aiMatches", count(totals.aiMatches)],
    ["aiMatchesInUse", aiMatchesInUse],
    ["playing", count(totals.playing)],
  ] as const;
  const recordedAt = timestampMs(metrics?.measuredAt);
  const measuredDate =
    recordedAt === undefined ? undefined : new Date(recordedAt);

  return (
    <div className="maintenanceCapacity">
      <section aria-labelledby="maintenance-capacity-access">
        <h2 id="maintenance-capacity-access">{t("capacityView.access")}</h2>
        <dl className="maintenanceCapacityPrimary">
          {primary.map(([key, value]) => (
            <div key={key}>
              <dt>{t(`totals.${key}`)}</dt>
              <dd>{value}</dd>
            </div>
          ))}
        </dl>
        <dl className="maintenanceCapacitySecondary">
          {supplementary.map((key) => (
            <div key={key}>
              <dt>{t(`totals.${key}`)}</dt>
              <dd>{count(totals[key])}</dd>
            </div>
          ))}
        </dl>
      </section>
      <section aria-labelledby="maintenance-capacity-games">
        <h2 id="maintenance-capacity-games">{t("capacityView.games")}</h2>
        <dl className="maintenanceCapacitySecondary">
          {games.map(([key, value]) => (
            <div key={key}>
              <dt>{t(`totals.${key}`)}</dt>
              <dd>{value}</dd>
            </div>
          ))}
        </dl>
      </section>
      <section aria-labelledby="maintenance-capacity-technical">
        <h2 id="maintenance-capacity-technical">
          {t("capacityView.technical")}
        </h2>
        {metrics ? (
          <>
            {metrics.stale && (
              <p className="notice" role="status">
                {t("metrics.stale")}
              </p>
            )}
            <dl className="maintenanceCapacityPrimary">
              <div>
                <dt>{t("capacityView.cpu")}</dt>
                <dd>
                  {finite(metrics.cpuPercent)
                    ? percent.format(metrics.cpuPercent / 100)
                    : t("missing")}
                </dd>
              </div>
              <div>
                <dt>{t("capacityView.ramUsed")}</dt>
                <dd>{memory(metrics.ramUsedMiB)}</dd>
              </div>
              <div>
                <dt>{t("capacityView.ramTotal")}</dt>
                <dd>{memory(metrics.ramTotalMiB)}</dd>
              </div>
            </dl>
            <p className="muted">
              {t("metrics.measuredAt")}
              {": "}
              {!measuredDate || Number.isNaN(measuredDate.getTime()) ? (
                t("missing")
              ) : (
                <time dateTime={measuredDate.toISOString()}>
                  {date(recordedAt)}
                </time>
              )}
            </p>
          </>
        ) : (
          <p className="muted">{t("metrics.unavailable")}</p>
        )}
      </section>
    </div>
  );
}

export function BetaAdministration({
  csrfToken,
  section,
  accountPresentation,
  baseAccounts,
  betaEnabled = true,
  request,
  onDirtyChange,
}: {
  csrfToken: string;
  section?: "capacity" | "controls" | "legal" | "announcements" | "accounts";
  accountPresentation?: "maintenance";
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

  const feedback =
    notice && !accessDenied ? (
      <p className="notice" role={notice.error ? "alert" : "status"}>
        {t(`messages.${notice.key}`)}
      </p>
    ) : null;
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
      {section !== "controls" && feedback}
      {snapshot &&
        !accessDenied &&
        show("capacity") &&
        (section === "capacity" ? (
          <MaintenanceCapacitySummary snapshot={snapshot} />
        ) : (
          <ServerSummary snapshot={snapshot} showHeading />
        ))}
      {snapshot && !accessDenied && show("controls") && (
        <SettingsForm
          settings={snapshot.settings}
          emailMode={snapshot.accountEmailMode}
          maintenance={section === "controls"}
          saving={busy}
          feedback={section === "controls" ? feedback : undefined}
          showHeading={section === undefined}
          busy={busy || loadError}
          perform={perform}
          onDirtyChange={onDirtyChange}
        />
      )}
      {snapshot?.releaseChannel && !accessDenied && show("controls") && (
        <ReleaseChannelControl
          value={snapshot.releaseChannel}
          busy={busy || loadError}
          perform={perform}
        />
      )}
      {snapshot && !accessDenied && section === "legal" && (
        <LegalPagesForm
          value={snapshot.legalPages}
          busy={busy || loadError}
          saving={busy}
          perform={perform}
          onDirtyChange={onDirtyChange}
        />
      )}
      {snapshot && !accessDenied && show("announcements") && (
        <BetaAnnouncementForm
          value={snapshot.settings}
          showHeading={section === undefined}
          maintenance={section === "announcements"}
          saving={busy}
          busy={busy || loadError}
          perform={perform}
          onDirtyChange={onDirtyChange}
        />
      )}
      {show("accounts") && !accessDenied && (snapshot || baseAccounts) && (
        <BetaPlayerAccounts
          presentation={accountPresentation}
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
