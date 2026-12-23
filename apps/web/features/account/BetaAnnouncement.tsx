"use client";

import { useEffect, useId, useRef, useState, type FormEvent } from "react";
import { useLocale, useTranslations } from "use-intl/react";
import { formatAppDateTime } from "../../i18n/format";
import { normalizeAppLocale } from "../../i18n/locale";
import type {
  BetaAnnouncement,
  BetaAnnouncementChange,
} from "./beta-administration-client";

const announcementTextLimit = 500;

function localControlValue(epoch: number | null | undefined) {
  if (epoch === undefined || epoch === null || !Number.isFinite(epoch))
    return "";
  const date = new Date(epoch);
  if (!Number.isFinite(date.getTime())) return "";
  return new Date(epoch - date.getTimezoneOffset() * 60000)
    .toISOString()
    .slice(0, 16);
}

export function BetaAnnouncementForm({
  value,
  busy,
  perform,
  onDirtyChange,
  showHeading = true,
  maintenance = false,
  saving = false,
}: {
  value: BetaAnnouncement;
  busy: boolean;
  showHeading?: boolean;
  maintenance?: boolean;
  saving?: boolean;
  perform: (change: BetaAnnouncementChange) => Promise<boolean>;
  onDirtyChange?: ((dirty: boolean) => void) | undefined;
}) {
  const t = useTranslations("BetaAdministration");
  const locale = normalizeAppLocale(useLocale());
  const id = useId();
  const [timeZone, setTimeZone] = useState<string>();
  useEffect(() => {
    if (maintenance)
      setTimeZone(Intl.DateTimeFormat().resolvedOptions().timeZone);
  }, [maintenance]);
  const publishedDeadline =
    value.deadlineAt == null ? null : new Date(value.deadlineAt);
  const knownDeadline =
    publishedDeadline !== null && Number.isFinite(publishedDeadline.getTime());

  const [draft, setDraft] = useState<{
    announcement?: string;
    deadline?: string;
    important?: boolean;
  }>({});
  const [invalid, setInvalid] = useState(false);
  const dirty = Object.keys(draft).length !== 0;
  useEffect(() => onDirtyChange?.(dirty), [dirty, onDirtyChange]);
  const text = draft.announcement ?? value.announcement ?? "";
  const deadline = draft.deadline ?? localControlValue(value.deadlineAt);
  const important = draft.important ?? value.important ?? false;
  async function submit(event: FormEvent) {
    event.preventDefault();
    const deadlineAt =
      draft.deadline === undefined
        ? (value.deadlineAt ?? null)
        : deadline
          ? new Date(deadline).getTime()
          : null;
    if (!text.trim() || (deadlineAt !== null && !Number.isFinite(deadlineAt))) {
      setInvalid(true);
      return;
    }
    if (
      await perform({
        action: "setAnnouncement",
        announcement: text.trim(),
        deadlineAt,
        important,
      })
    ) {
      setDraft({});
      setInvalid(false);
    }
  }
  async function remove() {
    if (!window.confirm(t("announcement.confirmRemove"))) return;
    if (
      await perform({
        action: "setAnnouncement",
        announcement: null,
        deadlineAt: null,
        important: false,
      })
    ) {
      setDraft({});
      setInvalid(false);
    }
  }
  return (
    <form
      className={
        maintenance
          ? "accountSegmentContent maintenanceAnnouncementForm"
          : "accountSegmentContent"
      }
      aria-label={maintenance ? t("announcement.editor.draft") : undefined}
      onSubmit={(event) => void submit(event)}
    >
      {showHeading && <h3>{t("announcement.title")}</h3>}
      {maintenance && (
        <section
          className="maintenanceAnnouncementPublished"
          aria-labelledby={`${id}-published`}
        >
          <h2 id={`${id}-published`}>{t("announcement.editor.published")}</h2>
          {value.announcement ? (
            <>
              <p className="maintenanceAnnouncementText">
                {value.announcement}
              </p>
              <dl>
                <div>
                  <dt>{t("announcement.deadline")}</dt>
                  <dd>
                    {publishedDeadline === null ? (
                      t("announcement.editor.unlimited")
                    ) : knownDeadline ? (
                      <time dateTime={publishedDeadline.toISOString()}>
                        {formatAppDateTime(publishedDeadline, locale, {
                          dateStyle: "medium",
                          timeStyle: "short",
                          ...(timeZone ? { timeZone } : {}),
                        })}
                      </time>
                    ) : (
                      t("missing")
                    )}
                  </dd>
                </div>
                {value.important && (
                  <div>
                    <dt>{t("announcement.important")}</dt>
                    <dd>{t("announcement.editor.markedImportant")}</dd>
                  </div>
                )}
              </dl>
            </>
          ) : (
            <p className="muted">{t("announcement.editor.empty")}</p>
          )}
        </section>
      )}
      <p className="muted">{t("announcement.help")}</p>
      <fieldset disabled={busy} className="betaAdminFields">
        <legend>
          {maintenance
            ? t("announcement.editor.draft")
            : t("announcement.fields")}
        </legend>
        {maintenance && (
          <p className="muted">
            {t(
              dirty
                ? "announcement.editor.unsaved"
                : "announcement.editor.noDraft",
            )}
          </p>
        )}
        <label
          className={maintenance ? "maintenanceAnnouncementInput" : undefined}
        >
          {t("announcement.text")}{" "}
          <textarea
            required
            maxLength={announcementTextLimit}
            aria-describedby={maintenance ? `${id}-characters` : undefined}
            rows={maintenance ? 6 : undefined}
            value={text}
            onChange={(event) => {
              const announcement = event.currentTarget.value;
              setDraft((old) => ({ ...old, announcement }));
              setInvalid(false);
            }}
          />
        </label>
        {maintenance && (
          <p className="muted" id={`${id}-characters`}>
            {t("announcement.editor.characters", {
              count: text.length,
              limit: announcementTextLimit,
            })}
          </p>
        )}
        <label
          className={
            maintenance ? "maintenanceAnnouncementDeadline" : undefined
          }
        >
          {t("announcement.deadline")}{" "}
          <input
            type="datetime-local"
            aria-describedby={maintenance ? `${id}-zone` : undefined}
            value={deadline}
            onChange={(event) => {
              const deadline = event.currentTarget.value;
              setDraft((old) => ({ ...old, deadline }));
              setInvalid(false);
            }}
          />
        </label>
        {maintenance && (
          <p className="muted" id={`${id}-zone`}>
            {timeZone
              ? t("announcement.editor.timeZone", { zone: timeZone })
              : t("announcement.editor.localTime")}
          </p>
        )}
        <div className={maintenance ? "maintenanceControlsSwitch" : undefined}>
          <label>
            <input
              type="checkbox"
              checked={important}
              onChange={(event) => {
                const important = event.currentTarget.checked;
                setDraft((old) => ({ ...old, important }));
              }}
            />{" "}
            {t("announcement.important")}
          </label>
        </div>
      </fieldset>
      {invalid && (
        <p className="notice" role="alert">
          {t("announcement.invalid")}
        </p>
      )}
      <div
        className={
          maintenance
            ? "accountHeaderActions maintenanceAnnouncementActions"
            : "accountHeaderActions"
        }
      >
        <button
          className={maintenance ? "button primary" : "button"}
          type="submit"
          disabled={busy || Object.keys(draft).length === 0}
        >
          {t(
            maintenance && value.announcement
              ? "announcement.editor.update"
              : "announcement.save",
          )}
        </button>
        {maintenance && dirty && (
          <button
            className="button"
            type="button"
            disabled={busy}
            onClick={() => {
              setDraft({});
              setInvalid(false);
            }}
          >
            {t("announcement.editor.discard")}
          </button>
        )}
        <button
          className={maintenance ? "button dangerButton" : "button"}
          type="button"
          disabled={busy || !value.announcement}
          onClick={() => void remove()}
        >
          {t("announcement.remove")}
        </button>
      </div>
      {maintenance && saving && (
        <p role="status" className="muted">
          {t("announcement.editor.saving")}
        </p>
      )}
    </form>
  );
}

export function LanBetaAnnouncement({
  request,
  onDirtyChange,
  showHeading = true,
  maintenance = false,
}: {
  request: (path: string, init?: RequestInit) => Promise<Response>;
  maintenance?: boolean;
  showHeading?: boolean;
  onDirtyChange?: ((dirty: boolean) => void) | undefined;
}) {
  const t = useTranslations("BetaAdministration");
  const requestRef = useRef(request);
  requestRef.current = request;
  const [value, setValue] = useState<BetaAnnouncement>();
  const [status, setStatus] = useState<
    "loading" | "ready" | "failed" | "saved" | "unverified" | "rejected"
  >("loading");
  const [busy, setBusy] = useState(false);
  const pending = useRef(false);
  const mounted = useRef(false);
  const readBack = useRef<AbortController | null>(null);
  const path = "/api/storage/maintenance/beta-announcement";
  async function read(signal: AbortSignal) {
    const response = await requestRef.current(path, {
      method: "GET",
      cache: "no-store",
      signal,
    });
    if (!response.ok) throw new Error("beta_announcement_load_failed");
    const payload = (await response.json()) as { settings: BetaAnnouncement };
    return payload.settings;
  }
  useEffect(() => {
    mounted.current = true;
    const controller = new AbortController();
    void read(
      AbortSignal.any([controller.signal, AbortSignal.timeout(6000)]),
    ).then(
      (settings) => {
        if (controller.signal.aborted) return;
        setValue(settings);
        setStatus("ready");
      },
      () => {
        if (!controller.signal.aborted) setStatus("failed");
      },
    );
    return () => {
      mounted.current = false;
      controller.abort();
      readBack.current?.abort();
    };
  }, []);
  async function perform(change: BetaAnnouncementChange) {
    if (pending.current) return false;
    pending.current = true;
    setBusy(true);
    try {
      const response = await requestRef.current(path, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(change),
        keepalive: true,
        signal: AbortSignal.timeout(6000),
      });
      if (!mounted.current) return false;
      if (!response.ok) {
        setStatus(
          response.status === 400 || response.status === 409
            ? "rejected"
            : "failed",
        );
        if (response.status === 401 || response.status === 403)
          setValue(undefined);
        return false;
      }
      const controller = new AbortController();
      readBack.current = controller;
      try {
        const updated = await read(
          AbortSignal.any([controller.signal, AbortSignal.timeout(6000)]),
        );
        if (!mounted.current) return false;
        setValue(updated);
        setStatus("saved");
        return true;
      } catch {
        if (mounted.current) setStatus("unverified");
        return false;
      } finally {
        if (readBack.current === controller) readBack.current = null;
      }
    } catch {
      if (mounted.current) setStatus("failed");
      return false;
    } finally {
      pending.current = false;
      if (mounted.current) setBusy(false);
    }
  }
  return (
    <section>
      {status === "loading" && <p className="muted">{t("loading")}</p>}
      {(!maintenance || !busy) &&
        (["failed", "saved", "unverified", "rejected"] as const).some(
          (item) => item === status,
        ) && (
          <p className="notice" role={status === "saved" ? "status" : "alert"}>
            {t(
              `messages.${status as "failed" | "saved" | "unverified" | "rejected"}`,
            )}
          </p>
        )}
      {value && (
        <BetaAnnouncementForm
          value={value}
          showHeading={showHeading}
          maintenance={maintenance}
          saving={busy}
          busy={busy}
          perform={perform}
          onDirtyChange={onDirtyChange}
        />
      )}
    </section>
  );
}
