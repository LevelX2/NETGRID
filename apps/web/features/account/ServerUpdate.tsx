"use client";

import { createContext, useEffect, useRef, useState } from "react";
import { useLocale, useTranslations } from "use-intl/react";
import { formatAppDateTime } from "../../i18n/format";
import type { AppLocale } from "../../i18n/locale";
import { accountRequest } from "./account-client";

type Phase =
  | "idle"
  | "checking"
  | "scheduled"
  | "freezing"
  | "backup"
  | "switching"
  | "verifying"
  | "rollback"
  | "done"
  | "cancelled"
  | "blocked"
  | "failed"
  | "rolledBack"
  | "manual";
type Plan = {
  phase: Phase;
  revision: number;
  current: string;
  target?: string;
  commit?: string;
  at?: number;
  progress?: string;
  minutes: number;
  confirmable: boolean;
  matches: {
    id: string;
    mode: string;
    version: number | null;
    compatible: boolean;
  }[];
  history: { phase: Phase; at: number; build: string; count: number }[];
};
type Notice = {
  at: number | null;
  now: number;
  commit: string;
  affected: boolean;
  generation: number;
};

const adminPath = "/api/account/admin/web-update";
function localTime(at: number, locale: AppLocale) {
  return formatAppDateTime(at, locale, {
    day: "2-digit",
    month: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });
}
export function updateReminder(seconds: number) {
  return seconds <= 0
    ? "waiting"
    : seconds <= 60
      ? "one"
      : seconds <= 300
        ? "five"
        : "planned";
}

export const UpdateDeadline = createContext<number | null>(null);

export function UpdateNotice({
  onDeadline,
}: {
  onDeadline: (at: number | null) => void;
}) {
  const t = useTranslations("Account.panel.update");
  const locale = useLocale() as AppLocale;
  const [notice, setNotice] = useState<Notice>();
  const [now, setNow] = useState(0);
  const [offline, setOffline] = useState(false);
  useEffect(() => {
    let active = true,
      progress = false,
      offset = 0;
    let timer: number;
    let previous: Notice | undefined;
    async function refresh() {
      if (progress) return;
      progress = true;
      window.clearTimeout(timer);
      try {
        const data = await accountRequest<Notice>(
          fetch,
          "/api/account/web-update",
          {
            method: "GET",
            cache: "no-store",
            signal: AbortSignal.timeout(6000),
          },
        );
        if (!active) return;
        if (
          previous &&
          (data.commit !== previous.commit ||
            data.generation !== previous.generation)
        ) {
          active = false;
          window.location.reload();
          return;
        }
        previous = data;
        offset = data.now - Date.now();
        setNow(data.now);
        setNotice(data);
        onDeadline(data.at);
        setOffline(false);
      } catch {
        if (active) setOffline(true);
      } finally {
        progress = false;
        if (active) timer = window.setTimeout(refresh, 5000);
      }
    }
    const clock = window.setInterval(() => setNow(Date.now() + offset), 1000);
    void refresh();
    window.addEventListener("focus", refresh);
    return () => {
      active = false;
      window.clearTimeout(timer);
      window.clearInterval(clock);
      window.removeEventListener("focus", refresh);
    };
  }, [onDeadline]);
  if (!notice?.at) return null;
  const seconds = Math.ceil((notice.at - now) / 1000);
  const reminder = updateReminder(seconds);
  return (
    <aside className="serverUpdateNotice" data-urgent={seconds <= 60}>
      <strong key={reminder} role="alert">
        {t(reminder, { time: localTime(notice.at, locale) })}
      </strong>
      {seconds > 0 ? (
        <>
          <span aria-hidden="true">
            {Math.floor(seconds / 60)}:{String(seconds % 60).padStart(2, "0")}
          </span>
          <span>{t(notice.affected ? "affected" : "resume")}</span>
        </>
      ) : null}
      {offline && <span>{t("retry")}</span>}
    </aside>
  );
}

export function ServerUpdate({
  csrfToken,
  visible,
}: {
  csrfToken: string;
  visible: boolean;
}) {
  const t = useTranslations("Account.panel.update");
  const locale = useLocale() as AppLocale;
  const [plan, setPlan] = useState<Plan>();
  const [minutes, setMinutes] = useState<string>();
  const [choice, setChoice] = useState("default");
  const [date, setDate] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState(false);
  const [offline, setOffline] = useState(false);
  const sending = useRef(false);
  const progress = useRef<string | undefined>(undefined);
  function accept(next: Plan) {
    progress.current = next.progress;
    setPlan((old) => (!old || old.revision <= next.revision ? next : old));
    setOffline(false);
  }
  useEffect(() => {
    if (!visible) return;
    let active = true;
    let running = false;
    const poll = async () => {
      if (running) return;
      running = true;
      try {
        const next = await accountRequest<Plan>(fetch, adminPath, {
          method: "GET",
          cache: "no-store",
          signal: AbortSignal.timeout(6000),
        });
        if (active && !sending.current) accept(next);
      } catch {
        if (!active) return;
        setOffline(true);
        const id = progress.current;
        if (id && /^[a-f0-9-]{36}$/.test(id)) {
          try {
            const status = await fetch("/_netgrid_update/" + id, {
              cache: "no-store",
              signal: AbortSignal.timeout(3000),
            });
            if (!status.ok) throw Error("progress_unavailable");
            const { phase } = await status.json();
            if (
              active &&
              [
                "freezing",
                "backup",
                "switching",
                "verifying",
                "rollback",
                "manual",
              ].includes(phase)
            )
              setPlan((old) =>
                old?.progress === id ? { ...old, phase } : old,
              );
          } catch {
            if (active) setOffline(true);
          }
        }
      } finally {
        running = false;
      }
    };
    void poll();
    const timer = window.setInterval(poll, 3000);
    return () => {
      active = false;
      window.clearInterval(timer);
    };
  }, [visible]);
  async function send(action: string, params: Record<string, unknown> = {}) {
    if (!plan || sending.current) return;
    setError(false);
    sending.current = true;
    setPending(true);
    try {
      const data = await accountRequest<Plan>(fetch, adminPath, {
        method: "POST",
        headers: { "x-netgrid-csrf": csrfToken },
        body: JSON.stringify({
          action,
          revision: plan.revision,
          commit: plan.commit,
          ...params,
        }),
        signal: AbortSignal.timeout(10000),
      });
      accept(data);
      if (action === "default") setMinutes(undefined);
    } catch {
      setError(true);
    } finally {
      sending.current = false;
      setPending(false);
    }
  }
  const conflicts = plan?.matches.filter((match) => !match.compatible) ?? [];
  function schedule(cancelConflicts = false) {
    if (!plan) return;
    if (
      cancelConflicts &&
      !window.confirm(
        t("confirm", { ids: conflicts.map((m) => m.id).join(", ") }),
      )
    )
      return;
    if (
      choice === "0" &&
      !cancelConflicts &&
      !window.confirm(t("immediateConfirm"))
    )
      return;
    const time =
      choice === "date"
        ? { at: new Date(date).getTime() }
        : choice === "default"
          ? {}
          : { minutes: Number(choice) };
    void send("schedule", { ...time, cancelConflicts });
  }
  const blocked =
    pending ||
    offline ||
    !plan ||
    ![
      "idle",
      "scheduled",
      "blocked",
      "done",
      "cancelled",
      "failed",
      "rolledBack",
    ].includes(plan.phase);
  return (
    <details className="accountSegmentContent">
      <summary>{t("title")}</summary>
      {offline && <p role="status">{t("retry")}</p>}
      {error && <p role="alert">{t("error")}</p>}
      {plan && (
        <div className="accountForm serverUpdate">
          <strong>
            {t("build", {
              current: plan.current,
              target:
                plan.target && plan.target !== plan.current ? plan.target : "–",
            })}
          </strong>
          <span role="status">
            {t(plan.phase)} {plan.at ? localTime(plan.at, locale) : ""}
          </span>
          <label>
            {t("lead")}
            <input
              type="number"
              min={1}
              max={10080}
              value={minutes ?? String(plan.minutes)}
              onChange={(event) => setMinutes(event.target.value)}
            />
          </label>
          <button
            type="button"
            className="button"
            disabled={
              blocked ||
              !minutes ||
              !Number.isInteger(Number(minutes)) ||
              Number(minutes) < 1 ||
              Number(minutes) > 10080
            }
            onClick={() => void send("default", { minutes: Number(minutes) })}
          >
            {t("save")}
          </button>
          {plan.target && plan.target !== plan.current ? (
            <>
              <label>
                {t("when")}
                <select
                  value={choice}
                  onChange={(event) => setChoice(event.target.value)}
                >
                  <option value="default">
                    {t("default", { minutes: plan.minutes })}
                  </option>
                  <option value="0">{t("now")}</option>
                  {[15, 30, 60].map((n) => (
                    <option key={n} value={n}>
                      {t("after", { minutes: n })}
                    </option>
                  ))}
                  <option value="date">{t("date")}</option>
                </select>
              </label>
              {choice === "date" && (
                <label>
                  {t("date")}
                  <input
                    type="datetime-local"
                    value={date}
                    onChange={(event) => setDate(event.target.value)}
                  />
                </label>
              )}
              <button
                type="button"
                className="button primary"
                disabled={blocked || (choice === "date" && !date)}
                onClick={() => schedule()}
              >
                {t(plan.phase === "scheduled" ? "move" : "schedule")}
              </button>
            </>
          ) : (
            <span>{t("noTarget")}</span>
          )}
          {plan.phase === "scheduled" && (
            <button
              type="button"
              className="button"
              disabled={blocked}
              onClick={() => void send("cancel")}
            >
              {t("cancel")}
            </button>
          )}
          {plan.matches.length > 0 && (
            <div>
              <strong>{t("games", { count: plan.matches.length })}</strong>
              <ul>
                {plan.matches.map((m) => (
                  <li key={m.id}>
                    {m.id} · {m.version ?? "–"} ·{" "}
                    {t(m.compatible ? "compatible" : "conflict")}
                  </li>
                ))}
              </ul>
            </div>
          )}
          {plan.confirmable && (
            <button
              type="button"
              className="button"
              disabled={blocked || (choice === "date" && !date)}
              onClick={() => schedule(true)}
            >
              {t("terminate", { count: conflicts.length })}
            </button>
          )}
          <details>
            <summary>{t("history")}</summary>
            <ol>
              {plan.history.map((item, index) => (
                <li key={index}>
                  {localTime(item.at, locale)} · {item.build} · {t(item.phase)}
                </li>
              ))}
            </ol>
          </details>
        </div>
      )}
    </details>
  );
}
