"use client";

import {
  Fragment,
  createContext,
  useEffect,
  useId,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { useLocale, useTranslations } from "use-intl/react";
import { FloatingUpdateNotice } from "./FloatingUpdateNotice";
import { formatAppDateTime } from "../../i18n/format";
import type { AppLocale } from "../../i18n/locale";
import {
  AccountClientError,
  accountRequest,
  type AccountFetch,
} from "./account-client";
import {
  maintenanceAccountFetch,
  type MaintenanceAccountRequest,
} from "./maintenance-account-fetch";
import {
  GithubServerUpdate,
  githubUpdateReasonKey,
  type UpdateChannel,
  type UpdateDownload,
} from "./GithubServerUpdate";

type Phase =
  | "idle"
  | "preparing"
  | "prepared"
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
  download?: UpdateDownload;
  minutes: number;
  confirmable: boolean;
  matches: {
    id: string;
    mode: string;
    version: number | null;
    compatible: boolean;
  }[];
  history: {
    phase: Phase;
    at: number;
    build: string;
    count: number;
    version?: string;
    failure?: string;
  }[];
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
  waiting = false,
}: {
  onDeadline: (at: number | null) => void;
  waiting?: boolean;
}) {
  const t = useTranslations("Account.panel.update");
  const locale = useLocale() as AppLocale;
  const [notice, setNotice] = useState<Notice>();
  const inWaitingRoom = useRef(waiting);
  inWaitingRoom.current = waiting;
  const [now, setNow] = useState(0);
  const [offline, setOffline] = useState(false);
  useEffect(() => {
    let active = true,
      progress = false,
      offset = 0;
    let timer: number;
    let previous: Notice | undefined;
    let lastCheck = -Infinity;
    async function refresh() {
      if (!active || progress) return;
      const delay = 15000 - (performance.now() - lastCheck);
      if (inWaitingRoom.current && delay > 0) {
        window.clearTimeout(timer);
        timer = window.setTimeout(refresh, delay);
        return;
      }
      lastCheck = performance.now();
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
        if (active) {
          const until = (previous?.at ?? Infinity) - (Date.now() + offset);
          const regularInterval =
            until <= 15_000 ? 1_000 : until <= 120_000 ? 5_000 : 30_000;
          const interval = inWaitingRoom.current
            ? Math.max(15_000, regularInterval)
            : regularInterval;
          timer = window.setTimeout(refresh, interval);
        }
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
    <FloatingUpdateNotice
      key={notice.at}
      seconds={seconds}
      reminder={reminder}
      title={t(reminder, { time: localTime(notice.at, locale) })}
      detail={t(notice.affected ? "affected" : "resume")}
      offline={offline}
    />
  );
}

function UpdateArea({
  title,
  children,
}: {
  title: string;
  children: ReactNode;
}) {
  const id = useId();
  return (
    <section className="maintenanceUpdateArea" aria-labelledby={id}>
      <h2 id={id}>{title}</h2>
      {children}
    </section>
  );
}

function historyBuild({ build, version }: Plan["history"][number]) {
  if (!version) return build;
  return version.endsWith("." + build) ? version : `${version} · ${build}`;
}

function phaseTone(phase: Phase) {
  switch (phase) {
    case "prepared":
    case "scheduled":
    case "done":
      return "ok";
    case "blocked":
    case "failed":
    case "rolledBack":
    case "manual":
      return "danger";
    case "idle":
    case "cancelled":
      return "idle";
    default:
      return "busy";
  }
}

export function ServerUpdate({
  csrfToken,
  visible,
  request,
  onDirtyChange,
}: {
  csrfToken: string;
  visible: boolean;
  request?: MaintenanceAccountRequest | undefined;
  onDirtyChange?: ((dirty: boolean) => void) | undefined;
}) {
  const t = useTranslations("Account.panel.update");
  const locale = useLocale() as AppLocale;
  const [plan, setPlan] = useState<Plan>();
  const [minutes, setMinutes] = useState<string>();
  const [choice, setChoice] = useState("default");
  const [date, setDate] = useState("");
  const [pending, setPending] = useState<string>();
  const [error, setError] = useState<true | string | null>(null);
  const [offline, setOffline] = useState(false);
  const sending = useRef(false);
  const progress = useRef<string | undefined>(undefined);
  const acceptedRevision = useRef(-1);
  const operationGeneration = useRef(0);
  const [restricted, setRestricted] = useState(false);
  const [channel, setChannel] = useState<UpdateChannel>("stable");
  const [githubDirty, setGithubDirty] = useState(false);
  const requestAction = pending ?? "";
  const [scheduleEditor, setScheduleEditor] = useState(false);
  const [zone, setZone] = useState<string>();
  useEffect(() => {
    setZone(Intl.DateTimeFormat().resolvedOptions().timeZone);
  }, []);
  const transferring =
    plan?.download?.phase === "downloading" ||
    plan?.download?.phase === "checking";
  const dirty =
    visible &&
    (minutes !== undefined ||
      choice !== "default" ||
      date !== "" ||
      githubDirty);
  useEffect(() => onDirtyChange?.(dirty), [dirty, onDirtyChange]);
  const requestRef = useRef(request);
  requestRef.current = request;
  const fetcher: AccountFetch = (input, init) =>
    (requestRef.current ? maintenanceAccountFetch(requestRef.current) : fetch)(
      input,
      init,
    );
  function rejectAccess(reason: unknown) {
    if (
      !(reason instanceof AccountClientError) ||
      ![401, 403].includes(reason.status)
    )
      return false;
    operationGeneration.current++;
    progress.current = undefined;
    acceptedRevision.current = -1;
    setPlan(undefined);
    setChannel("stable");
    setOffline(false);
    setRestricted(true);
    return true;
  }
  function accept(next: Plan) {
    if (next.revision < acceptedRevision.current) return;
    acceptedRevision.current = next.revision;
    progress.current = next.progress;
    setPlan(next);
    setOffline(false);
    setRestricted(false);
  }
  useEffect(() => {
    if (!visible) return;
    let active = true;
    const controller = new AbortController();
    let running = false;
    const poll = async () => {
      if (running || sending.current) return;
      running = true;
      const generation = operationGeneration.current;
      try {
        const next = await accountRequest<Plan>(fetcher, adminPath, {
          method: "GET",
          cache: "no-store",
          signal: AbortSignal.any([
            controller.signal,
            AbortSignal.timeout(6000),
          ]),
        });
        if (active && generation === operationGeneration.current) accept(next);
      } catch (reason) {
        if (
          !active ||
          generation !== operationGeneration.current ||
          rejectAccess(reason)
        )
          return;
        setOffline(true);
        const id = progress.current;
        if (id && /^[a-f0-9-]{36}$/.test(id)) {
          try {
            const status = await fetch("/_netgrid_update/" + id, {
              cache: "no-store",
              signal: AbortSignal.any([
                controller.signal,
                AbortSignal.timeout(3000),
              ]),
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
    const timer = window.setInterval(poll, transferring ? 1000 : 3000);
    return () => {
      active = false;
      controller.abort();
      window.clearInterval(timer);
    };
  }, [visible, transferring]);
  async function send(action: string, params: Record<string, unknown> = {}) {
    if (!plan || sending.current) return false;
    setError(null);
    operationGeneration.current++;
    sending.current = true;
    setPending(action);
    try {
      const data = await accountRequest<Plan>(fetcher, adminPath, {
        method: "POST",
        headers: { "x-netgrid-csrf": csrfToken },
        body: JSON.stringify({
          action,
          revision: plan.revision,
          commit: plan.commit,
          ...params,
        }),
        keepalive: true,
        signal: AbortSignal.timeout(10000),
      });
      accept(data);
      if (action === "default") setMinutes(undefined);
      if (action === "cancel") setScheduleEditor(false);
      if (action === "schedule") {
        setScheduleEditor(false);
        setChoice("default");
        setDate("");
      }
      return true;
    } catch (reason) {
      if (rejectAccess(reason)) return false;
      setError(
        (action === "prepare" || action === "prepareAndSchedule") &&
          reason instanceof AccountClientError
          ? reason.code
          : true,
      );
      return false;
    } finally {
      sending.current = false;
      setPending(undefined);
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
  const canPlan =
    plan &&
    [
      "idle",
      "prepared",
      "scheduled",
      "blocked",
      "done",
      "cancelled",
      "failed",
      "rolledBack",
    ].includes(plan.phase);
  const blocked = Boolean(pending) || offline || transferring || !canPlan;
  const targetReady = Boolean(plan?.target && plan.target !== plan.current);
  const scheduled = plan?.phase === "scheduled";
  const github = plan && (
    <GithubServerUpdate
      channel={channel}
      onChannelChange={setChannel}
      csrfToken={csrfToken}
      visible={visible}
      blocked={blocked || scheduled}
      download={plan.download}
      pending={pending}
      prepared={targetReady}
      fetcher={fetcher}
      onDirtyChange={setGithubDirty}
      send={send}
    />
  );
  const scheduleForm = plan && (
    <div className="updateFields">
      <label className="updateFieldWide">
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
          {zone ? t("github.dateWithZone", { zone }) : t("date")}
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
        {pending === "schedule"
          ? t("github.sending")
          : t(plan.phase === "scheduled" ? "applyTime" : "schedule")}
      </button>
    </div>
  );
  const requestLabel =
    requestAction === "prepare"
      ? "prepareRequest"
      : requestAction === "prepareAndSchedule"
        ? "combinedRequest"
        : requestAction === "schedule"
          ? "scheduleRequest"
          : "requestPending";
  const showsTarget = targetReady || scheduled;
  const planArea = plan &&
    (showsTarget || plan.matches.length > 0 || plan.confirmable) && (
      <UpdateArea
        key="plan"
        title={t(
          scheduled ? "workflow.confirmedSchedule" : "workflow.preparedPackage",
        )}
      >
        {targetReady && (
          <p className="updateLead">
            {plan.phase === "prepared" && plan.download?.phase === "ready"
              ? t("github.noDate", { build: plan.target! })
              : t("workflow.targetBuild", { build: plan.target! })}
          </p>
        )}
        {showsTarget && (
          <p
            role="status"
            className="updateStatus"
            data-tone={phaseTone(plan.phase)}
          >
            {t(plan.phase)}{" "}
            {plan.at ? (
              <time dateTime={new Date(plan.at).toISOString()}>
                {localTime(plan.at, locale)}
                {zone ? ` (${zone})` : ""}
              </time>
            ) : null}
          </p>
        )}
        {canPlan &&
          targetReady &&
          !transferring &&
          (!scheduled || scheduleEditor) && (
            <>
              {scheduleForm}
              <p className="muted">{t("workflow.restartHelp")}</p>
            </>
          )}
        {plan.matches.length > 0 && (
          <div className="updateMatches">
            <h3>{t("games", { count: plan.matches.length })}</h3>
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
        {(scheduled || plan.confirmable) && (
          <div className="updateButtons">
            {scheduled && !scheduleEditor && targetReady && (
              <button
                type="button"
                className="button primary"
                disabled={blocked}
                onClick={() => setScheduleEditor(true)}
              >
                {t("move")}
              </button>
            )}
            {scheduled && (
              <button
                type="button"
                className="button"
                disabled={blocked}
                onClick={() => void send("cancel")}
              >
                {t("cancel")}
              </button>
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
          </div>
        )}
      </UpdateArea>
    );
  const packageArea =
    plan &&
    !scheduled &&
    (canPlan || plan.phase === "preparing") &&
    (targetReady &&
    !transferring &&
    plan.phase === "prepared" &&
    plan.download?.phase === "ready" ? (
      <details key="package" className="updateOtherVersion">
        <summary>{t("otherVersion")}</summary>
        {github}
      </details>
    ) : (
      <Fragment key="package">{github}</Fragment>
    ));
  return (
    <section className="maintenanceUpdateFlow">
      {offline && <p role="status">{t("retry")}</p>}
      {!plan && !offline && !restricted && (
        <p role="status">{t("github.loading")}</p>
      )}
      {restricted && <p role="alert">{t("github.forbidden")}</p>}
      {error && !restricted && (
        <p role="alert">
          {error === true
            ? t("error")
            : t(`github.${githubUpdateReasonKey(error)}`)}
        </p>
      )}
      {plan && (
        <div className="serverUpdate">
          <UpdateArea title={t("workflow.installed")}>
            <p className="updateLead">
              {t("workflow.installedBuild", { build: plan.current })}
            </p>
            {!showsTarget && (
              <p
                role="status"
                className="updateStatus"
                data-tone={phaseTone(plan.phase)}
              >
                {t(plan.phase)} {plan.at ? localTime(plan.at, locale) : ""}
              </p>
            )}
          </UpdateArea>
          {pending && (
            <p className="maintenanceUpdatePending" role="status">
              {t(`workflow.${requestLabel}`)}
            </p>
          )}
          <div className="updateColumns">
            <div>
              {transferring ? [packageArea, planArea] : [planArea, packageArea]}
            </div>
            <div>
              <details className="maintenanceUpdateArea">
                <summary>{t("workflow.defaults")}</summary>
                <div className="updateFields">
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
                    onClick={() =>
                      void send("default", { minutes: Number(minutes) })
                    }
                  >
                    {t("save")}
                  </button>
                </div>
                <p className="muted">{t("workflow.defaultsHelp")}</p>
              </details>
              <details className="maintenanceUpdateArea">
                <summary>{t("history")}</summary>
                {plan.history.length ? (
                  <ol className="updateHistory">
                    {plan.history.map((item, index) => (
                      <li key={index}>
                        <strong>{historyBuild(item)}</strong>
                        <span className="updateMeta">
                          {localTime(item.at, locale)}
                        </span>
                        <span>
                          {t(item.phase)}
                          {item.failure
                            ? ` · ${t(`github.${githubUpdateReasonKey(item.failure)}`)}`
                            : ""}
                        </span>
                      </li>
                    ))}
                  </ol>
                ) : (
                  <p className="muted">{t("workflow.historyEmpty")}</p>
                )}
              </details>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
