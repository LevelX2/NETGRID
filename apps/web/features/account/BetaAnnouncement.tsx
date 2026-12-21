"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { useTranslations } from "use-intl/react";
import type {
  BetaAnnouncement,
  BetaAnnouncementChange,
} from "./beta-administration-client";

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
}: {
  value: BetaAnnouncement;
  busy: boolean;
  showHeading?: boolean;
  perform: (change: BetaAnnouncementChange) => Promise<boolean>;
  onDirtyChange?: ((dirty: boolean) => void) | undefined;
}) {
  const t = useTranslations("BetaAdministration");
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
      className="accountSegmentContent"
      onSubmit={(event) => void submit(event)}
    >
      {showHeading && <h3>{t("announcement.title")}</h3>}
      <p className="muted">{t("announcement.help")}</p>
      <fieldset disabled={busy} className="betaAdminFields">
        <legend>{t("announcement.fields")}</legend>
        <label>
          {t("announcement.text")}{" "}
          <textarea
            required
            maxLength={500}
            value={text}
            onChange={(event) => {
              const announcement = event.currentTarget.value;
              setDraft((old) => ({ ...old, announcement }));
              setInvalid(false);
            }}
          />
        </label>
        <label>
          {t("announcement.deadline")}{" "}
          <input
            type="datetime-local"
            value={deadline}
            onChange={(event) => {
              const deadline = event.currentTarget.value;
              setDraft((old) => ({ ...old, deadline }));
              setInvalid(false);
            }}
          />
        </label>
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
      </fieldset>
      {invalid && (
        <p className="notice" role="alert">
          {t("announcement.invalid")}
        </p>
      )}
      <div className="accountHeaderActions">
        <button
          className="button"
          type="submit"
          disabled={busy || Object.keys(draft).length === 0}
        >
          {t("announcement.save")}
        </button>
        <button
          className="button"
          type="button"
          disabled={busy || !value.announcement}
          onClick={() => void remove()}
        >
          {t("announcement.remove")}
        </button>
      </div>
    </form>
  );
}

export function LanBetaAnnouncement({
  request,
  onDirtyChange,
  showHeading = true,
}: {
  request: (path: string, init?: RequestInit) => Promise<Response>;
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
      {(["failed", "saved", "unverified", "rejected"] as const).some(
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
          busy={busy}
          perform={perform}
          onDirtyChange={onDirtyChange}
        />
      )}
    </section>
  );
}
