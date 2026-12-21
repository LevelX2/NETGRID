"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { useLocale, useTranslations } from "use-intl/react";
import { formatAppDateTime } from "../../i18n/format";
import type { AppLocale } from "../../i18n/locale";
import { AccountClientError } from "./account-client";
import { BetaAnnouncementForm } from "./BetaAnnouncement";
import {
  betaPlayerStates,
  betaTimerKeys,
  changeBetaAdmin,
  loadBetaAdmin,
  timestampMs,
  validateBetaSettings,
  visibleBetaAccounts,
  type BetaAdminAction,
  type BetaAdminRow,
  type BetaAdminSnapshot,
  type BetaCapacitySettings,
  type BetaRowFilter,
  type BetaRowSort,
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
const rowFilters = ["all", "blocked", ...betaPlayerStates] as const;
const rowSorts = ["name", "registered", "queue", "activity"] as const;
const actions = ["release", "endSessions", "block", "unblock"] as const;
type RowAction = (typeof actions)[number];
const areas = [
  "menu",
  "collection",
  "deck_editor",
  "lobby",
  "ai",
  "human",
] as const;
type Area = (typeof areas)[number];
function isArea(area: unknown): area is Area {
  return areas.some((value) => value === area);
}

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
}: {
  settings: BetaSettings;
  busy: boolean;
  perform: (change: BetaAdminAction) => Promise<boolean>;
}) {
  const t = useTranslations("BetaAdministration");
  const [draft, setDraft] = useState<Partial<BetaCapacitySettings>>({});
  const [invalid, setInvalid] = useState(false);
  const values = { ...settings, ...draft };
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
      <h3>{t("serverControls")}</h3>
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

function AccountActions({
  row,
  busy,
  perform,
}: {
  row: BetaAdminRow;
  busy: boolean;
  perform: (change: BetaAdminAction) => Promise<boolean>;
}) {
  const t = useTranslations("BetaAdministration");
  const [draft, setDraft] = useState<{ note?: string; priority?: boolean }>({});
  const disabled = row.status === "deleted" || busy;
  async function save(event: FormEvent) {
    event.preventDefault();
    if (
      await perform({
        action: "updateAccount",
        accountId: row.accountId,
        note: draft.note ?? row.note ?? "",
        priority: draft.priority ?? row.priority,
      })
    )
      setDraft({});
  }
  function change(action: RowAction) {
    if (
      action !== "unblock" &&
      !window.confirm(t(`confirm.${action}`, { name: row.displayName }))
    )
      return;
    void perform({ action, accountId: row.accountId });
  }
  return (
    <details>
      <summary>{t("manage")}</summary>
      <form
        className="accountSegmentContent"
        onSubmit={(event) => void save(event)}
      >
        <label>
          {t("accountNote")}{" "}
          <textarea
            maxLength={2000}
            value={draft.note ?? row.note ?? ""}
            onChange={(event) =>
              setDraft((old) => ({ ...old, note: event.target.value }))
            }
            disabled={disabled}
          />
        </label>
        <label>
          <input
            type="checkbox"
            checked={draft.priority ?? row.priority}
            onChange={(event) =>
              setDraft((old) => ({ ...old, priority: event.target.checked }))
            }
            disabled={disabled}
          />{" "}
          {t("priority")}
        </label>
        <button
          className="button"
          type="submit"
          disabled={disabled || Object.keys(draft).length === 0}
        >
          {t("saveAccount")}
        </button>
      </form>
      <div className="accountHeaderActions">
        {actions
          .filter((action) =>
            action === "block"
              ? row.status !== "disabled"
              : action === "unblock"
                ? row.status === "disabled"
                : true,
          )
          .map((action) => (
            <button
              key={action}
              className="button"
              type="button"
              disabled={
                disabled ||
                (action === "release" &&
                  row.state !== "seated" &&
                  row.state !== "offered")
              }
              onClick={() => change(action)}
            >
              {t(`actions.${action}`)}
            </button>
          ))}
      </div>
    </details>
  );
}

function ServerSummary({ snapshot }: { snapshot: BetaAdminSnapshot }) {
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
      <h3>{t("utilization")}</h3>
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

export function BetaAdministration({ csrfToken }: { csrfToken: string }) {
  const locale = useLocale();
  const t = useTranslations("BetaAdministration");
  const date = useDate();
  const [snapshot, setSnapshot] = useState<BetaAdminSnapshot>();
  const [loadError, setLoadError] = useState(false);
  const [accessDenied, setAccessDenied] = useState(false);
  const [notice, setNotice] = useState<{
    key: "saved" | "unverified" | "denied" | "rejected" | "failed";
    error?: boolean;
  }>();
  const [busy, setBusy] = useState(false);
  const [revision, setRevision] = useState(0);
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<BetaRowFilter>("all");
  const [sort, setSort] = useState<BetaRowSort>("name");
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
    if (accessDenied) return;
    let stopped = false;
    async function refresh() {
      if (stopped || readInFlight.current || writeInFlight.current) return;
      const controller = new AbortController();
      readInFlight.current = controller;
      try {
        const data = await loadBetaAdmin(
          AbortSignal.any([controller.signal, AbortSignal.timeout(6000)]),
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
  }, [accessDenied, revision]);

  async function perform(change: BetaAdminAction): Promise<boolean> {
    if (writeInFlight.current) return false;
    writeInFlight.current = true;
    readInFlight.current?.abort();
    readInFlight.current = null;
    setBusy(true);
    setNotice(undefined);
    try {
      const result = await changeBetaAdmin(change, csrfToken);
      if (result.ok !== true) throw new Error("beta_change_unconfirmed");
      if (!active.current) return false;
      try {
        const data = await loadBetaAdmin(AbortSignal.timeout(6000));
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

  return (
    <section className="accountSegmentContent betaAdminPanel">
      <h2>{t("title")}</h2>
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
      {!snapshot && !loadError && !accessDenied && (
        <p className="muted">{t("loading")}</p>
      )}
      {notice && !accessDenied && (
        <p className="notice" role={notice.error ? "alert" : "status"}>
          {t(`messages.${notice.key}`)}
        </p>
      )}
      {snapshot && !accessDenied && (
        <>
          <ServerSummary snapshot={snapshot} />
          <SettingsForm
            settings={snapshot.settings}
            busy={busy || loadError}
            perform={perform}
          />
          <BetaAnnouncementForm
            value={snapshot.settings}
            busy={busy || loadError}
            perform={perform}
          />
          <h3>{t("players")}</h3>
          <div className="accountHeaderActions">
            <label>
              {t("search")}{" "}
              <input
                type="search"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
              />
            </label>
            <label>
              {t("filter")}{" "}
              <select
                value={filter}
                onChange={(event) =>
                  setFilter(event.target.value as BetaRowFilter)
                }
              >
                {rowFilters.map((value) => (
                  <option key={value} value={value}>
                    {t(`filters.${value}`)}
                  </option>
                ))}
              </select>
            </label>
            <label>
              {t("sort")}{" "}
              <select
                value={sort}
                onChange={(event) => setSort(event.target.value as BetaRowSort)}
              >
                {rowSorts.map((value) => (
                  <option key={value} value={value}>
                    {t(`sorts.${value}`)}
                  </option>
                ))}
              </select>
            </label>
          </div>
          <div
            className="betaAdminTableScroll"
            tabIndex={0}
            role="region"
            aria-label={t("players")}
          >
            <table className="betaAdminTable">
              <thead>
                <tr>
                  {(
                    [
                      "account",
                      "status",
                      "area",
                      "created",
                      "lastLogin",
                      "session",
                      "seated",
                      "activity",
                      "match",
                      "queue",
                      "edit",
                    ] as const
                  ).map((key) => (
                    <th key={key} scope="col">
                      {t(`columns.${key}`)}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {visibleBetaAccounts(snapshot.accounts, {
                  query,
                  filter,
                  sort,
                  locale,
                }).map((row) => {
                  const when = timestampMs(row.queuedAt);
                  const minutes =
                    when === undefined
                      ? null
                      : Math.floor(
                          Math.max(0, (snapshot.now ?? receivedAt) - when) /
                            60000,
                        );
                  return (
                    <tr key={row.accountId}>
                      <th scope="row">
                        {row.displayName}
                        <br />
                        <small>{row.loginName}</small>
                      </th>
                      <td>
                        {t(`filters.${row.state}`)}
                        {row.status === "disabled" && (
                          <>
                            <br />
                            {t("filters.blocked")}
                          </>
                        )}
                        {row.status === "deleted" && (
                          <>
                            <br />
                            {t("deleted")}
                          </>
                        )}
                        {row.priority && (
                          <>
                            <br />
                            {t("priority")}
                          </>
                        )}
                      </td>
                      <td>
                        {isArea(row.area)
                          ? t(`areas.${row.area}`)
                          : t("missing")}
                      </td>
                      <td>{date(row.createdAt)}</td>
                      <td>{date(row.lastLoginAt)}</td>
                      <td>{date(row.sessionStartedAt)}</td>
                      <td>{date(row.seatedAt)}</td>
                      <td>{date(row.lastActivityAt)}</td>
                      <td>{row.matchId ?? t("missing")}</td>
                      <td>
                        {row.queuePosition ?? t("missing")}
                        {minutes !== null && (
                          <>
                            <br />
                            {t("waitingMinutes", { minutes })}
                          </>
                        )}
                      </td>
                      <td>
                        <AccountActions
                          row={row}
                          busy={busy || loadError}
                          perform={perform}
                        />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </>
      )}
    </section>
  );
}
