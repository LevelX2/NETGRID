"use client";
import { useEffect, useMemo, useState, type ReactNode } from "react";
import { AlertCircle, AlertTriangle, Check, ChevronDown, ChevronUp, Info, X } from "lucide-react";
import { useTranslations, useLocale } from "use-intl/react";
import { problem, filterNotices, type NoticeEntry } from "../match-session/notice-history";

type Filter = "all" | "problems" | "current";
type NoticeActions = {
  onDismiss(id: number): void;
  onCollapse(id: number): void;
  remedy(entry: NoticeEntry): ReactNode;
};
function NoticeIcon({ entry }: { entry: NoticeEntry }) {
  const size = 17;
  if (entry.kind === "success" || entry.resolvedAt !== undefined) return <Check size={size} aria-hidden="true" />;
  if (entry.kind === "critical" || entry.kind === "error") return <AlertCircle size={size} aria-hidden="true" />;
  if (entry.kind === "warning") return <AlertTriangle size={size} aria-hidden="true" />;
  return <Info size={size} aria-hidden="true" />;
}

export function NoticeHistory({ entries, matchId, onRead, remedy, storageFailed }: {
  entries: readonly NoticeEntry[];
  matchId?: string | undefined;
  onRead(ids: readonly number[]): void;
  remedy(entry: NoticeEntry): ReactNode;
  storageFailed: boolean;
}) {
  const t = useTranslations("AppShell.information");
  const locale = useLocale();
  const [filter, setFilter] = useState<Filter>("all");
  const effectiveFilter = filter === "current" && !matchId ? "all" : filter;
  const filtered = useMemo(() => filterNotices(entries, effectiveFilter, matchId), [entries, effectiveFilter, matchId]);
  useEffect(() => { onRead(filtered.filter((e) => !e.read && problem(e)).map((e) => e.id)); }, [filtered, onRead]);
  const date = (time: number) => new Date(time).toLocaleDateString(locale);
  const clock = (time: number) => new Date(time).toLocaleTimeString(locale, { hour: "2-digit", minute: "2-digit", second: "2-digit" });
  const duration = (entry: NoticeEntry) => Math.round(((entry.resolvedAt ?? entry.lastAt) - entry.firstAt) / 1000);
  const opened = filtered.filter((entry) => problem(entry) && entry.resolvedAt === undefined);
  const other = filtered.filter((entry) => !problem(entry) || entry.resolvedAt !== undefined);
  function item(entry: NoticeEntry) {
    return <article className={`informationHistoryItem ${entry.kind}`} key={entry.id}>
      <time dateTime={new Date(entry.firstAt).toISOString()}>{date(entry.firstAt)} · {clock(entry.firstAt)}</time>
      <div>
        <small>{t(`source.${entry.source}`)}{entry.matchId ? ` · ${entry.matchId}` : ""}</small>
        <div className="noticeHistoryText"><NoticeIcon entry={entry} /><strong>{entry.text}</strong></div>
        {entry.count > 1 && <small>{t("repeated", { count: entry.count, time: clock(entry.lastAt) })}</small>}
        {problem(entry) && <span className="informationProblemState">{entry.resolvedAt === undefined ? t("openProblem") : t("resolved", { date: date(entry.resolvedAt), time: clock(entry.resolvedAt) })}</span>}
        {entry.source === "connection" && entry.resolvedAt !== undefined && <small>{t("duration", { seconds: duration(entry) })}</small>}
        {entry.kind === "critical" && entry.source === "connection" && entry.resolvedAt === undefined && <small>{t("connectionImpact")}</small>}
        {entry.resolvedAt === undefined && problem(entry) && remedy(entry)}
      </div>
    </article>;
  }
  return <>
    <div className="informationSummary"><strong>{t("sinceLogin")}</strong><span>{date(Date.now())}</span></div>
    <div className="informationFilters" role="group" aria-label={t("filterLabel")}>
      {(["all", "problems", ...(matchId ? ["current"] : [])] as Filter[]).map((value) => <button key={value} type="button" className="button" aria-pressed={effectiveFilter === value} onClick={() => setFilter(value)}>{t(`filter.${value}`)}</button>)}
    </div>
    {storageFailed && <p role="status">{t("storageFailed")}</p>}
    {opened.length > 0 && <section><h3>{t("openProblems")}</h3>{opened.map(item)}</section>}
    {other.length > 0 && <section><h3>{t("history")}</h3>{other.map((entry, index) => <div key={entry.id}>
      {(index === 0 || date(other[index - 1]!.lastAt) !== date(entry.lastAt)) && <h4>{date(entry.lastAt)}</h4>}
      {item(entry)}
    </div>)}</section>}
    {!filtered.length && <p>{t("empty")}</p>}
  </>;
}

export function NoticeSurface({ problems, success, onDismiss, onCollapse, remedy, openHistory, storageFailed, compact = false }: NoticeActions & {
  problems: readonly NoticeEntry[];
  success?: NoticeEntry | undefined;
  openHistory(): void;
  storageFailed: boolean;
  compact?: boolean;
}) {
  const t = useTranslations("AppShell.information");
  if (!problems.length && !success && !storageFailed) return null;
  if (compact) {
    const active = problems.find((entry) => entry.kind === "critical") ?? problems[0] ?? success;
    if (!active) return <div className="informationCompactSlot informationNotice warning" role="status">{t("storageFailed")}</div>;
    const critical = active.kind === "critical";
    const collapsed = critical && active.collapsed;
    return (
      <div className={"informationCompactSlot informationNotice " + active.kind} data-collapsed={collapsed}>
        <div className="informationNoticeTitle">
          <NoticeIcon entry={active} />
          <span role={problem(active) ? "alert" : "status"}>{active.text}</span>
          <button type="button" className="button iconOnly"
            aria-label={t(critical ? collapsed ? "expand" : "collapse" : "close")}
            aria-expanded={critical ? !collapsed : undefined}
            onClick={() => critical ? onCollapse(active.id) : onDismiss(active.id)}>
            {critical ? collapsed ? <ChevronDown size={16}/> : <ChevronUp size={16}/> : <X size={16}/>}
          </button>
        </div>
        {problem(active) && !collapsed && (
          <div className="informationNoticeActions">
            {remedy(active)}
            <button type="button" className="button" onClick={openHistory}>
              {t("messages")}{problems.length > 1 ? " (" + problems.length + ")" : ""}
            </button>
          </div>
        )}
      </div>
    );
  }
  return <div className="informationNoticeSurface">
    {storageFailed && <div className="informationNotice warning" role="status">{t("storageFailed")}</div>}
    {problems.map((entry) => (
      <div key={entry.id} className={`informationNotice ${entry.kind}`}>
        <div className="informationNoticeTitle">
          <NoticeIcon entry={entry} />
          <span role={entry.kind === "critical" || entry.kind === "error" ? "alert" : "status"}>{entry.text}</span>
          <button type="button" className="button iconOnly" aria-label={t(entry.collapsed ? "expand" : "collapse")} onClick={() => onCollapse(entry.id)}>{entry.collapsed ? <ChevronDown size={16}/> : <ChevronUp size={16}/>}</button>
          {entry.kind !== "critical" && <button type="button" className="button iconOnly" aria-label={t("close")} onClick={() => onDismiss(entry.id)}><X size={16}/></button>}
        </div>
        {!entry.collapsed && <div className="informationNoticeActions">{entry.source === "connection" && <span>{t("connectionImpact")}</span>}{remedy(entry)}<button className="button" type="button" onClick={openHistory}>{t("messages")}</button></div>}
      </div>
    ))}
    {success && <div className="informationNotice success" role="status"><NoticeIcon entry={success}/><span>{success.text}</span><button type="button" onClick={() => onDismiss(success.id)} className="button iconOnly" aria-label={t("close")}><X size={16}/></button></div>}
  </div>;
}
