"use client";

import { useEffect, useRef, useState } from "react";
import { useLocale, useTranslations } from "use-intl/react";
import { appLocaleTag, formatAppDateTime } from "../../i18n/format";
import type { AppLocale } from "../../i18n/locale";
import {
  accountRequest,
  AccountClientError,
  type AccountFetch,
} from "./account-client";
import { githubUpdateTime } from "./server-update-time";

const catalogPath = "/api/account/admin/web-update/catalog";
const channels = ["stable", "beta", "development"] as const;
export type UpdateChannel = (typeof channels)[number];
type Release = {
  id: string;
  version: string;
  build: number;
  commit: string;
  publishedAt: number;
  notes: string;
  compatible: boolean;
  reason?: string;
};
type Catalog = {
  channel: UpdateChannel;
  checkedAt: number | null;
  status: "unchecked" | "ready" | "failed";
  reason?: string;
  releases: Release[];
};
export type UpdateDownload = {
  phase: "downloading" | "checking" | "ready" | "failed" | "expired";
  packageId: string;
  receivedBytes?: number;
  totalBytes?: number;
  reason?: string;
};

function isAuthorizationError(reason: unknown) {
  return (
    reason instanceof AccountClientError &&
    (reason.status === 401 || reason.status === 403)
  );
}

export function githubUpdateReasonKey(code: string | undefined) {
  switch (code) {
    case "missing":
    case "linux_game_asset_missing":
    case "package_missing":
    case "incomplete":
      return "missing";
    case "expired":
    case "artifact_expired":
    case "schedule_expired":
    case "update_package_stale":
    case "update_schedule_expired":
      return "expired";
    case "incompatible":
    case "platform":
    case "runtime":
    case "update_runtime_incompatible":
    case "protocol":
    case "update_platform_incompatible":
      return "incompatible";
    case "integrity":
    case "signature":
    case "linux_game_asset_digest":
    case "linux_game_index_digest":
    case "linux_game_asset_file_invalid":
    case "linux_game_binding_invalid":
    case "linux_game_assets_unprotected":
    case "checksum":
    case "update_archive_sha256_mismatch":
    case "update_archive_size_mismatch":
    case "update_manifest_signature_invalid":
    case "release_identity_mismatch":
    case "update_package_integrity":
      return "integrity";
    case "space":
    case "insufficient_space":
    case "update_archive_insufficient_space":
    case "update_no_space":
      return "space";
    case "timeout":
    case "update_archive_aborted":
    case "update_archive_timeout":
    case "update_download_timeout":
    case "update_prepare_timeout":
      return "timeout";
    case "forbidden":
      return "forbidden";
    case "update_source_forbidden":
      return "sourceForbidden";
    case "update_not_newer":
      return "notNewer";
    case "update_interrupted":
      return "interrupted";
    case "update_not_configured":
    case "update_trust_unconfigured":
      return "notConfigured";
    case "update_prepare_rejected":
    case "linux_game_preparation_failed":
    case "preparation_failed":
    case "preparation_interrupted":
      return "prepareRejected";
    case "update_plan_rejected":
    case "preflight_failed":
    case "preflight_interrupted":
      return "planRejected";
    case "update_proxy_mismatch":
      return "proxyMismatch";
    case "update_access_mismatch":
      return "accessMismatch";
    case "update_busy":
      return "busy";
    default:
      return "unavailable";
  }
}

export function GithubServerUpdate({
  channel,
  onChannelChange,
  visible,
  csrfToken,
  blocked,
  download,
  pending,
  prepared = false,
  send,
  fetcher = fetch,
  onDirtyChange,
}: {
  channel: UpdateChannel;
  onChannelChange: (next: UpdateChannel) => void;
  visible: boolean;
  csrfToken: string;
  blocked: boolean;
  download: UpdateDownload | undefined;
  pending: string | undefined;
  prepared?: boolean;
  fetcher?: AccountFetch;
  onDirtyChange?: (dirty: boolean) => void;
  send: (
    action: "prepare" | "prepareAndSchedule",
    payload: Record<string, unknown>,
  ) => Promise<boolean>;
}) {
  const t = useTranslations("Account.panel.update.github");
  const shared = useTranslations("Account.panel.update");
  const locale = useLocale() as AppLocale;
  const [snapshot, setSnapshot] = useState<Catalog>();
  const [selection, setSelection] = useState("");
  const [timing, setTiming] = useState("15");
  const [date, setDate] = useState("");
  const [networkFailure, setNetworkFailure] = useState(false);
  const [loading, setLoading] = useState(false);
  const [locked, setLocked] = useState(false);
  const request = useRef<AbortController | null>(null);
  const requestFetch = useRef(fetcher);
  requestFetch.current = fetcher;
  const [edited, setEdited] = useState(false);
  const dirty = visible && !!selection && edited;
  useEffect(() => onDirtyChange?.(dirty), [dirty, onDirtyChange]);
  const timeZone = new Intl.DateTimeFormat().resolvedOptions().timeZone;
  const catalog = snapshot?.channel === channel ? snapshot : undefined;
  const release = catalog?.releases.find((item) => item.id === selection);
  const newest = catalog?.releases
    .filter((item) => item.compatible)
    .reduce<
      Release | undefined
    >((best, item) => (!best || item.build > best.build ? item : best), undefined);
  const time = githubUpdateTime(timing, date);
  const canAct =
    visible &&
    !loading &&
    !blocked &&
    !networkFailure &&
    !locked &&
    download?.phase !== "downloading" &&
    download?.phase !== "checking" &&
    catalog?.status === "ready" &&
    release?.compatible === true;

  async function load(next: UpdateChannel, refresh: boolean) {
    request.current?.abort();
    const controller = new AbortController();
    request.current = controller;
    setLoading(true);
    setLocked(false);
    setNetworkFailure(false);
    try {
      const result = await accountRequest<Catalog>(
        requestFetch.current,
        refresh ? catalogPath : `${catalogPath}?channel=${next}`,
        {
          method: refresh ? "POST" : "GET",
          cache: "no-store",
          signal: AbortSignal.any([
            controller.signal,
            AbortSignal.timeout(10000),
          ]),
          ...(refresh
            ? {
                headers: { "x-netgrid-csrf": csrfToken },
                body: JSON.stringify({ channel: next }),
                keepalive: true,
              }
            : {}),
        },
      );
      if (request.current !== controller || controller.signal.aborted) return;
      if (result.channel !== next) throw Error("wrong_update_channel");
      setSnapshot(result);
      setSelection((selected) =>
        result.releases.some((item) => item.id === selected) ? selected : "",
      );
    } catch (reason) {
      if (request.current !== controller || controller.signal.aborted) return;
      setNetworkFailure(true);
      if (isAuthorizationError(reason)) {
        setLocked(true);
        setSnapshot(undefined);
        setSelection("");
      }
    } finally {
      if (request.current === controller && !controller.signal.aborted)
        setLoading(false);
    }
  }

  useEffect(() => {
    if (!visible) return;
    void load(channel, false);
    return () => request.current?.abort();
  }, [channel, visible]);

  async function submit(schedule: boolean) {
    if (!release || !canAct) return;
    if (!schedule) {
      if (await send("prepare", { packageId: release.id, channel }))
        setEdited(false);
      return;
    }
    const selectedTime = githubUpdateTime(timing, date);
    if (!selectedTime) return;
    if (
      !window.confirm(
        t("confirm", {
          build: release.build,
          when:
            "at" in selectedTime
              ? `${formatAppDateTime(Date.parse(selectedTime.at), locale, { dateStyle: "medium", timeStyle: "short" })} (${timeZone}, ${selectedTime.at.slice(-6)})`
              : selectedTime.minutes === 0
                ? shared("now")
                : shared("after", { minutes: selectedTime.minutes }),
        }),
      )
    )
      return;
    if (
      await send("prepareAndSchedule", {
        packageId: release.id,
        channel,
        ...selectedTime,
      })
    )
      setEdited(false);
  }

  function displayDate(at: number) {
    return formatAppDateTime(at, locale, {
      dateStyle: "medium",
      timeStyle: "short",
    });
  }
  const bytes = download?.receivedBytes;
  const total = download?.totalBytes;
  const hasProgress =
    typeof bytes === "number" &&
    typeof total === "number" &&
    Number.isFinite(bytes) &&
    Number.isFinite(total) &&
    bytes >= 0 &&
    total > 0 &&
    bytes <= total;

  function releaseLabel(item: Release) {
    return item.version.endsWith("." + item.build)
      ? item.version
      : t("versionBuild", { version: item.version, build: item.build });
  }
  const submitting = pending === "prepare" || pending === "prepareAndSchedule";
  const transferring =
    download?.phase === "downloading" || download?.phase === "checking";
  const showCatalog = !transferring && !submitting;
  const showResult = showCatalog && !loading && !networkFailure;
  const noVerifiedPackages =
    catalog?.status === "failed" &&
    catalog.reason === "update_no_verified_packages";
  const megabytes = new Intl.NumberFormat(appLocaleTag(locale), {
    maximumFractionDigits: 0,
  });
  const status = submitting
    ? t("sending")
    : download && download.phase !== "ready"
      ? t(download.phase)
      : null;

  return (
    <fieldset className="accountForm maintenanceUpdateArea maintenanceUpdateCatalog">
      <legend>{shared("workflow.choosePackage")}</legend>
      <div className="updateFields">
        <label>
          {t("channel")}
          <select
            value={channel}
            disabled={blocked}
            onChange={(event) => {
              const next = channels.find((item) => item === event.target.value);
              if (!next) return;
              setSelection("");
              onChannelChange(next);
            }}
          >
            {channels.map((item) => (
              <option key={item} value={item}>
                {t(item)}
              </option>
            ))}
          </select>
        </label>
        {!!catalog?.releases.length && (
          <label className="updateFieldWide">
            {t("release")}
            <select
              value={selection}
              disabled={
                blocked ||
                loading ||
                catalog.status !== "ready" ||
                networkFailure
              }
              onChange={(event) => {
                setSelection(event.target.value);
                setEdited(true);
              }}
            >
              <option value="">{t("choose")}</option>
              {catalog.releases.map((item) => (
                <option key={item.id} value={item.id}>
                  {t("releaseName", {
                    version: releaseLabel(item),
                    compatibility: t(
                      item.compatible
                        ? "compatible"
                        : githubUpdateReasonKey(item.reason ?? "incompatible"),
                    ),
                  })}
                </option>
              ))}
            </select>
          </label>
        )}
        <button
          type="button"
          className="button"
          disabled={loading || blocked}
          onClick={() => void load(channel, true)}
        >
          {t("refresh")}
        </button>
      </div>
      {showCatalog && loading && <p role="status">{t("loading")}</p>}
      {showCatalog && networkFailure && (
        <p role="alert">{t(locked ? "forbidden" : "checkFailed")}</p>
      )}
      {showResult && noVerifiedPackages && (
        <p role="status">{t("noVerifiedPackages", { channel: t(channel) })}</p>
      )}
      {showResult && catalog?.status === "failed" && !noVerifiedPackages && (
        <p role="alert">
          {t("checkFailed")} {t(githubUpdateReasonKey(catalog.reason))}
        </p>
      )}
      {showResult && catalog?.status === "unchecked" && (
        <p role="status">{t("unchecked")}</p>
      )}
      {showResult &&
        catalog?.status === "ready" &&
        !catalog.releases.some((item) => item.compatible) && (
          <p role="status">{t("noCompatible")}</p>
        )}
      {showResult && catalog?.checkedAt != null && (
        <p className="updateMeta">
          {t("checkedAt", { date: displayDate(catalog.checkedAt) })}
        </p>
      )}
      {newest &&
        newest.id !== selection &&
        !networkFailure &&
        catalog?.status === "ready" && (
          <button
            type="button"
            className="button"
            disabled={loading || blocked}
            onClick={() => {
              setSelection(newest.id);
              setEdited(true);
            }}
          >
            {t("latest", { version: releaseLabel(newest) })}
          </button>
        )}
      {release && (
        <div className="updateRelease">
          <p>{t("releaseDate", { date: displayDate(release.publishedAt) })}</p>
          {release.notes && (
            <p className="updateNotes">
              {channel === "development" && <strong>{t("commitNote")} </strong>}
              {release.notes}
            </p>
          )}
          {!release.compatible && (
            <p role="status">
              {t(githubUpdateReasonKey(release.reason ?? "incompatible"))}
            </p>
          )}
          <details>
            <summary>{shared("workflow.packageDetails")}</summary>
            <code>{release.commit}</code>
          </details>
        </div>
      )}
      <div className="updateFeedback" data-active={Boolean(status)}>
        <div
          role="status"
          aria-atomic="true"
          data-busy={submitting || download?.phase === "checking"}
        >
          {status && <strong>{status}</strong>}
          {!submitting && download?.phase !== "ready" && download?.reason && (
            <span>{t(githubUpdateReasonKey(download.reason))}</span>
          )}
        </div>
        {!submitting && download?.phase === "downloading" && (
          <>
            {hasProgress ? (
              <progress
                aria-label={t("downloadProgress")}
                value={bytes}
                max={total}
              />
            ) : (
              <progress aria-label={t("downloadProgress")} />
            )}
            {hasProgress && (
              <span className="updateMeta">
                {t("downloadAmount", {
                  percent: Math.floor((bytes / total) * 100),
                  received: megabytes.format(bytes / 1_000_000),
                  total: megabytes.format(total / 1_000_000),
                })}
              </span>
            )}
          </>
        )}
      </div>
      {!canAct && showCatalog && !(showResult && noVerifiedPackages) && (
        <p className="muted">
          {shared(
            loading
              ? "workflow.waitForCatalog"
              : blocked
                ? "workflow.prepareBlocked"
                : networkFailure || catalog?.status !== "ready"
                  ? "workflow.requireCatalog"
                  : !release
                    ? "workflow.chooseFirst"
                    : "workflow.unsupported",
          )}
        </p>
      )}
      <div className="updateActions">
        <section>
          <h3>{shared("workflow.downloadCheck")}</h3>
          <p className="muted">{shared("workflow.prepareHelp")}</p>
          <button
            type="button"
            className={prepared ? "button" : "button primary"}
            disabled={!canAct}
            onClick={() => submit(false)}
          >
            {t("prepare")}
          </button>
        </section>
        <section>
          <h3>{shared("workflow.downloadSchedule")}</h3>
          <p className="muted">{t("combinedHelp")}</p>
          <label>
            {t("when")}
            <select
              value={timing}
              onChange={(event) => {
                setTiming(event.target.value);
                setEdited(true);
              }}
            >
              <option value="0">{shared("now")}</option>
              {[15, 30, 60].map((minutes) => (
                <option key={minutes} value={minutes}>
                  {shared("after", { minutes })}
                </option>
              ))}
              <option value="date">{shared("date")}</option>
            </select>
          </label>
          {timing === "date" && (
            <label>
              {t("dateWithZone", { zone: timeZone })}
              <input
                type="datetime-local"
                value={date}
                onChange={(event) => {
                  setDate(event.target.value);
                  setEdited(true);
                }}
              />
            </label>
          )}
          {timing === "date" && date && !time && (
            <p role="status">{t("invalidDate")}</p>
          )}
          <button
            type="button"
            className="button"
            disabled={!canAct || !time}
            onClick={() => submit(true)}
          >
            {t("prepareAndSchedule")}
          </button>
        </section>
      </div>
    </fieldset>
  );
}
