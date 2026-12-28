"use client";
import { useEffect, useId, useRef, useState } from "react";
import { useTranslations } from "use-intl/react";
import type { SealedSessionSummary, SealedSessionView } from "@netgrid/decks";
import { listSealed, loadSealed } from "../match-start/sealed-client";

export function DeckWorkspaceNavigation({
  accountId,
  current,
  onPersonal,
  onOpen,
  onPreparation,
}: {
  accountId?: string | undefined;
  current?: SealedSessionView | undefined;
  onPersonal(): void;
  onOpen(view: SealedSessionView): void;
  onPreparation(): void;
}) {
  const t = useTranslations("Sealed");
  const preparationHint = useId();
  const [list, setList] = useState<{
    accountId: string;
    identity: string;
    sessions: SealedSessionSummary[];
  }>();
  const sessions = list?.accountId === accountId ? (list?.sessions ?? []) : [];
  const [loading, setLoading] = useState(Boolean(accountId));
  const [error, setError] = useState(false);
  const [pending, setPending] = useState(false);
  const scope = useRef(0);
  const request = useRef(false);
  const identity = `${accountId ?? ""}/${current?.sessionId ?? ""}`;
  const previousIdentity = useRef(identity);
  if (previousIdentity.current !== identity) {
    previousIdentity.current = identity;
    scope.current++;
    request.current = false;
  }
  useEffect(() => {
    const generation = ++scope.current;
    const abort = new AbortController();
    setPending(false);
    if (accountId) {
      setLoading(true);
      void listSealed(fetch, abort.signal)
        .then((result) => {
          if (!abort.signal.aborted && scope.current === generation) {
            setList({ accountId, identity, sessions: result.sessions });
            setError(false);
          }
        })
        .catch(() => {
          if (!abort.signal.aborted && scope.current === generation)
            setError(true);
        })
        .finally(() => {
          if (!abort.signal.aborted && scope.current === generation)
            setLoading(false);
        });
    }
    return () => {
      scope.current++;
      request.current = false;
      abort.abort();
    };
  }, [accountId, current?.sessionId]);
  const open = async (id: string) => {
    if (request.current || id === current?.sessionId) return;
    request.current = true;
    const generation = scope.current;
    setPending(true);
    setError(false);
    try {
      const result = await loadSealed(id);
      if (scope.current === generation) onOpen(result.session);
    } catch {
      if (scope.current === generation) setError(true);
    } finally {
      if (scope.current === generation) {
        request.current = false;
        setPending(false);
      }
    }
  };
  // An old/failed/pending request is not proof of absence. Once the list for
  // this exact account+editor has succeeded, absence is authoritative.
  const fresh = list?.identity === identity && !loading && !error;
  const visible = sealedNavigationSessions(sessions, current, fresh);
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
      <DeckWorkspaceSelection
        sessions={visible}
        currentId={current?.sessionId}
        disabled={loading || pending}
        onOpen={(id) => void open(id)}
      />
      <button
        className="button"
        type="button"
        onClick={onPreparation}
        aria-describedby={current ? preparationHint : undefined}
      >
        {t(current ? "returnToPreparation" : "prepareSealed")}
      </button>
      {current ? (
        <span id={preparationHint} className="meta">
          {t("returnPreparationHelp")}
        </span>
      ) : null}
      {current?.build?.state === "building" && current.build.deadlineAt ? (
        <span className="meta">{t("switchClockContinues")}</span>
      ) : null}
      {error ? <span role="alert">{t("requestFailed")}</span> : null}
    </nav>
  );
}

export function DeckWorkspaceSelection({
  sessions,
  currentId,
  disabled,
  onOpen,
}: {
  sessions: readonly SealedSessionSummary[];
  currentId?: string | undefined;
  disabled: boolean;
  onOpen(id: string): void;
}) {
  const t = useTranslations("Sealed");
  const label = (session: SealedSessionSummary) =>
    [
      t(session.pvp ? "pvpPreparation" : "soloPreparation"),
      t(session.build?.nextSide ?? session.initialSide),
      session.sessionId.slice(-8),
      session.build
        ? t(`statusState.${session.build.state}`)
        : t(session.status === "registered" ? "registered" : "building"),
      new Date(session.createdAt).toLocaleString(),
      ...(session.build?.settings.gamesPlanned
        ? [
            t("seriesGameSummary", {
              count: session.build.settings.gamesPlanned,
            }),
          ]
        : []),
      ...(session.build?.deadlineAt
        ? [new Date(session.build.deadlineAt).toLocaleString()]
        : []),
    ].join(" · ");
  // The editor can still contain unsaved local changes after the server closes
  // an encounter. Do not select another option automatically or invent a
  // resumable value. Every explicit destination goes through the same guard.
  if (currentId && !sessions.some((session) => session.sessionId === currentId))
    return (
      <div
        className="sealedWorkspaceUnavailable"
        role="group"
        aria-label={t("workspaceSealed")}
      >
        <p role="status">{t("preparationUnavailableInList")}</p>
        {sessions.map((session) => (
          <button
            type="button"
            className="button"
            key={session.sessionId}
            disabled={disabled}
            onClick={() => onOpen(session.sessionId)}
          >
            {t("openPreparation")} · {label(session)}
          </button>
        ))}
      </div>
    );
  if (!sessions.length) return null;
  return (
    <label aria-current={currentId ? "page" : undefined}>
      {t("workspaceSealed")}
      <select
        aria-label={t("workspaceSealed")}
        value={currentId ?? ""}
        disabled={disabled}
        onChange={(event) => {
          if (event.currentTarget.value) onOpen(event.currentTarget.value);
        }}
      >
        {!currentId ? <option value="">{t("choosePreparation")}</option> : null}
        {sessions.map((session) => (
          <option key={session.sessionId} value={session.sessionId}>
            {label(session)}
          </option>
        ))}
      </select>
    </label>
  );
}

/** Only real open encounters; a stale current view must never resurrect a closed one. */
export function sealedNavigationSessions(
  sessions: readonly SealedSessionSummary[],
  current?: SealedSessionSummary,
  authoritative = false,
): SealedSessionSummary[] {
  const open = (s: SealedSessionSummary) =>
    (!s.matchId || s.build?.phase === "between") &&
    s.build?.state !== "cancelled" &&
    !s.build?.consumed;
  const available = sessions.filter(
    (s) => open(s) && s.sessionId !== current?.sessionId,
  );
  const listed =
    current &&
    sessions.find((session) => session.sessionId === current.sessionId);
  return current && open(current) && (listed ? open(listed) : !authoritative)
    ? [current, ...available]
    : available;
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
