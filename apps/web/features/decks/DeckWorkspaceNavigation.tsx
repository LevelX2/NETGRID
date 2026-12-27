"use client";
import { useEffect, useRef, useState } from "react";
import { useTranslations } from "use-intl/react";
import type { SealedSessionSummary, SealedSessionView } from "@netgrid/decks";
import { listSealed, loadSealed } from "../match-start/sealed-client";

export function DeckWorkspaceNavigation({
  accountId,
  current,
  onPersonal,
  onOpen,
  onPreparation,
  onGames,
}: {
  accountId?: string | undefined;
  current?: SealedSessionView | undefined;
  onPersonal(): void;
  onOpen(view: SealedSessionView): void;
  onPreparation(): void;
  onGames(): void;
}) {
  const t = useTranslations("Sealed");
  const n = useTranslations("AppShell.navigation");
  const [sessions, setSessions] = useState<SealedSessionSummary[]>([]);
  const [loading, setLoading] = useState(Boolean(accountId));
  const [error, setError] = useState(false);
  const [pending, setPending] = useState(false);
  const active = useRef(true);
  const request = useRef(false);
  const preparationSelect = useRef<HTMLSelectElement>(null);
  useEffect(() => {
    active.current = true;
    const abort = new AbortController();
    if (accountId) {
      setLoading(true);
      void listSealed(fetch, abort.signal)
        .then((result) => {
          if (!abort.signal.aborted) {
            setSessions(result.sessions);
            setError(false);
          }
        })
        .catch(() => {
          if (!abort.signal.aborted) setError(true);
        })
        .finally(() => {
          if (!abort.signal.aborted) setLoading(false);
        });
    }
    return () => {
      active.current = false;
      abort.abort();
    };
  }, [accountId, current?.sessionId]);
  const open = async (id: string) => {
    if (request.current || id === current?.sessionId) return;
    request.current = true;
    setPending(true);
    setError(false);
    try {
      const result = await loadSealed(id);
      if (active.current) onOpen(result.session);
    } catch {
      if (active.current) setError(true);
    } finally {
      request.current = false;
      if (active.current) setPending(false);
    }
  };
  const available = sessions.filter(
    (session) =>
      (!session.matchId || session.build?.phase === "between") &&
      session.build?.state !== "cancelled" &&
      !session.build?.consumed,
  );
  const visible =
    current &&
    !available.some((session) => session.sessionId === current.sessionId)
      ? [current, ...available]
      : available.map((session) =>
          session.sessionId === current?.sessionId ? current : session,
        );
  return (
    <nav
      className="deckWorkspaceNavigation"
      aria-label={t("workspaceNavigation")}
    >
      <button
        className={`button ${!current ? "primary" : ""}`}
        type="button"
        aria-pressed={!current}
        onClick={onPersonal}
      >
        {t("myDecks")}
      </button>
      <label>
        {t("workspaceSealed")}
        <select
          ref={preparationSelect}
          aria-label={t("workspaceSealed")}
          value={current?.sessionId ?? ""}
          disabled={loading || pending}
          onChange={(event) => {
            if (event.currentTarget.value) void open(event.currentTarget.value);
          }}
        >
          <option value="">{t("choosePreparation")}</option>
          {visible.map((session) => (
            <option key={session.sessionId} value={session.sessionId}>
              {t(session.pvp ? "pvpPreparation" : "soloPreparation")} ·{" "}
              {t(session.build?.nextSide ?? session.initialSide)} ·{" "}
              {session.sessionId.slice(-8)} ·{" "}
              {session.build
                ? t(`buildStatus.${session.build.state}`)
                : t(
                    session.status === "registered" ? "registered" : "building",
                  )}{" "}
              · {new Date(session.createdAt).toLocaleString()}
              {session.build?.settings.gamesPlanned
                ? ` · ${t("seriesGameSummary", { count: session.build.settings.gamesPlanned })}`
                : ""}
              {session.build?.deadlineAt
                ? ` · ${new Date(session.build.deadlineAt).toLocaleString()}`
                : ""}
            </option>
          ))}
        </select>
      </label>
      <button
        className="button"
        type="button"
        aria-current={current ? "page" : undefined}
        onClick={() =>
          current
            ? preparationSelect.current?.focus()
            : visible.length === 1
              ? void open(visible[0]!.sessionId)
              : visible.length > 1
                ? preparationSelect.current?.focus()
                : onPreparation()
        }
        disabled={pending}
      >
        {t("workspaceSealed")}
      </button>
      <button className="button" type="button" onClick={onPreparation}>
        {t("returnToPreparation")}
      </button>
      <button className="button" type="button" onClick={onGames}>
        {n("recent")}
      </button>
      {current?.build?.state === "building" && current.build.deadlineAt ? (
        <span className="meta">{t("switchClockContinues")}</span>
      ) : null}
      {error ? <span role="alert">{t("requestFailed")}</span> : null}
    </nav>
  );
}

export function DeckSwitchDialog({
  name,
  timed,
  busy,
  onResolve,
}: {
  name: string;
  timed: boolean;
  busy: boolean;
  onResolve(choice: "save" | "discard" | "stay"): void;
}) {
  const t = useTranslations("Sealed");
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = ref.current;
    if (dialog && !dialog.open) dialog.showModal();
    return () => {
      dialog?.close();
    };
  }, []);
  return (
    <dialog
      ref={ref}
      aria-labelledby="deck-switch-title"
      onCancel={(event) => {
        event.preventDefault();
        if (!busy) onResolve("stay");
      }}
      className="deckSwitchDialog"
    >
      <h2 id="deck-switch-title">{t("switchDraftTitle")}</h2>
      <p>{t("switchDraftBody", { name })}</p>
      {timed ? <p role="status">{t("switchClockContinues")}</p> : null}
      <div className="deckActions">
        <button
          type="button"
          className="button primary"
          disabled={busy}
          onClick={() => onResolve("save")}
        >
          {t("saveAndSwitch")}
        </button>
        <button
          type="button"
          className="button"
          disabled={busy}
          onClick={() => onResolve("discard")}
        >
          {t("discardChanges")}
        </button>
        <button
          type="button"
          className="button"
          autoFocus
          disabled={busy}
          onClick={() => onResolve("stay")}
        >
          {t("stayHere")}
        </button>
      </div>
    </dialog>
  );
}
