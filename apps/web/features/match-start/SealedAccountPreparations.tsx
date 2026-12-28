"use client";
import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { ChevronDown, Mail, Package, RefreshCw, Plus } from "lucide-react";
import { useLocale, useTranslations } from "use-intl/react";
import {
  SEALED_BOOSTER_PROFILES,
  DEFAULT_SEALED_PLAY_SETTINGS,
  type SealedSessionSummary,
  type SealedSessionView,
} from "@netgrid/decks";
import { SELECTABLE_CARD_SETS } from "@netgrid/shared";
import type { AppLocale } from "../../i18n/locale";
import { SealedPlaySettingsSummary } from "./SealedPlayControls";
import { SavedEncounterDeadline } from "../match-session/MatchInterruptionNotice";
import { AccountClientError } from "../account/account-client";
import {
  acceptSealedProposal,
  withdrawSealedProposal,
  getSealedProposal,
  listSealed,
  listSealedProposals,
  loadSealed,
  type SealedProposalView,
} from "./sealed-client";

export function sealedPreparationErrorKey(
  error: unknown,
):
  | "startRegistrationInvalid"
  | "quotaFull"
  | "requestFailed"
  | "invitationUnavailable"
  | "invitationInvalidOrUsed"
  | "invitationExpiredOrWithdrawn" {
  // The backend deliberately does not distinguish an invalid code from a
  // code occupied by another account, or an expired code from a withdrawn one.
  if (error instanceof AccountClientError) {
    if (error.code === "sealed_proposal_expired")
      return "invitationExpiredOrWithdrawn";
    if (error.code === "sealed_session_not_found")
      return "invitationInvalidOrUsed";
    if (
      error.code === "sealed_request_conflict" ||
      error.code === "sealed_request_invalid"
    )
      return "invitationUnavailable";
  }
  if (
    error instanceof AccountClientError &&
    error.code === "sealed_registration_invalid"
  )
    return "startRegistrationInvalid";
  return error instanceof AccountClientError &&
    (error.code === "encounter_storage_full" ||
      error.code === "encounter_solo_storage_full")
    ? "quotaFull"
    : "requestFailed";
}
export function SealedProposalCard({
  proposal,
  busy,
  onAccept,
  onBuild,
  onWithdraw,
}: {
  proposal: SealedProposalView;
  busy: boolean;
  onAccept(): void;
  onBuild?(): void;
  onWithdraw?(): void;
}) {
  const t = useTranslations("Sealed"),
    locale = useLocale() as AppLocale;
  const owner = proposal.role === "owner";
  const early = proposal.buildSettings?.timing === "async";
  const until = new Intl.DateTimeFormat(locale, {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(proposal.expiresAt));
  const setName = (id: string) =>
    SELECTABLE_CARD_SETS.find((set) => set.setId === id)?.displayNames[
      locale
    ] ?? id;
  const products = proposal.recipe.boosters.map((entry) => ({
    entry,
    size:
      SEALED_BOOSTER_PROFILES.find((profile) => profile.setId === entry.setId)
        ?.cardsPerPack ?? 0,
  }));
  const total = products.reduce(
    (sum, { entry, size }) => sum + entry.count * size,
    0,
  );
  return (
    <div className="continueGame sealedProposal">
      <div>
        <strong>
          {proposal.role === "owner"
            ? t("yourInvitation")
            : t("receivedInvitation")}
        </strong>
        <p>{t("inviteUntil", { date: until })}</p>
        <p>
          {t(
            early ? (owner ? "asyncHost" : "asyncGuest") : "invitationWaiting",
          )}
        </p>
        {proposal.role === "owner" && proposal.invitationCode ? (
          <label>
            {t("shareInvitation")}
            <input
              readOnly
              value={proposal.invitationCode}
              onFocus={(event) => event.currentTarget.select()}
            />
          </label>
        ) : null}
        {owner ? (
          <div className="sealedProposalActions">
            {early && onBuild ? (
              <button
                type="button"
                className="button primary"
                disabled={busy}
                onClick={onBuild}
              >
                {t("openPreparation")}
              </button>
            ) : null}
            {onWithdraw ? (
              <button
                type="button"
                className="button"
                disabled={busy}
                onClick={() => {
                  if (
                    window.confirm(
                      t(early ? "withdrawAsyncConfirm" : "withdrawConfirm"),
                    )
                  )
                    onWithdraw();
                }}
              >
                {t("withdrawInvitation")}
              </button>
            ) : null}
          </div>
        ) : null}
        <details open={!owner}>
          <summary>{t("invitationSettings")}</summary>
          {products.map(({ entry, size }) => (
            <p key={entry.setId}>
              {setName(entry.setId)} · {entry.count} × {size} ({entry.revision})
            </p>
          ))}
          <p>
            {t("boosterTotal", {
              count: total,
              extra: proposal.recipe.vital ? 14 : 0,
            })}
          </p>
          <p>
            {t("vitalPack")}:{" "}
            {t(
              proposal.recipe.vital?.id === "original-vital"
                ? "originalVital"
                : proposal.recipe.vital?.id === "extended-vital"
                  ? "extendedVital"
                  : "noVital",
            )}{" "}
            {proposal.recipe.vital?.revision ?? ""}
          </p>
          <p>Unlimited · {proposal.recipe.rulesFormatRevision}</p>
          <p>{t("pvpCommonSettings")}</p>
          <SealedPlaySettingsSummary
            play={proposal.buildSettings?.play ?? DEFAULT_SEALED_PLAY_SETTINGS}
          />
          {proposal.buildSettings ? (
            <>
              <p>
                {t("seriesGames")}: {proposal.buildSettings.gamesPlanned ?? 1}
              </p>
              <p>
                {t(proposal.buildSettings.timing)}
                {proposal.buildSettings.timing === "sync"
                  ? ` · ${proposal.buildSettings.initialMinutes} min`
                  : ""}
              </p>
              {(proposal.buildSettings.gamesPlanned ?? 1) > 1 ? (
                <p>
                  {t(
                    proposal.buildSettings.deckChange
                      ? "switchDecks"
                      : "fixedDecks",
                  )}
                </p>
              ) : null}
              {proposal.buildSettings.deckChange &&
              proposal.buildSettings.timing === "sync" ? (
                <p>
                  {t("betweenMinutes")}: {proposal.buildSettings.betweenMinutes}
                </p>
              ) : null}
              {proposal.buildSettings.deckChange &&
              proposal.buildSettings.timing === "sync" ? (
                <p>
                  {t(
                    proposal.buildSettings.allowFallback
                      ? "fallbackAgreement"
                      : "noFallback",
                  )}
                </p>
              ) : null}
            </>
          ) : null}
          <p>
            {t("inviterSide", {
              side: t(
                proposal.initialSide === "random"
                  ? "randomSide"
                  : proposal.initialSide,
              ),
            })}
          </p>
          <p>
            {t(
              proposal.recipe.sides === "fixed"
                ? "fixedPreparation"
                : "swapPreparation",
            )}
          </p>
        </details>
      </div>
      {proposal.role === "invitee" && proposal.status === "proposed" ? (
        <button
          type="button"
          className="button primary"
          disabled={busy}
          onClick={onAccept}
        >
          {t("acceptRecipe")}
        </button>
      ) : null}
    </div>
  );
}

/** One row per resumable encounter or pending invitation. A host's early
 * async pool must not appear as a second row for the same invitation. */
export function sealedPreparationEntries(
  sessions: readonly SealedSessionSummary[],
  proposals: readonly SealedProposalView[],
) {
  const pending = proposals.filter(
    (proposal) => proposal.status === "proposed",
  );
  const available = sessions.filter(
    (session) =>
      !pending.some((item) => item.proposalId === session.sessionId) &&
      (!session.matchId || session.build?.phase === "between") &&
      session.build?.state !== "cancelled" &&
      !session.build?.consumed,
  );
  return { pending, available, count: available.length + pending.length };
}

/** Invalidate synchronously at an authoritative write, not just in the
 * passive list effect cleanup. A delayed or non-cooperative GET must never
 * overwrite a freshly accepted/created/withdrawn entry. */
export function createSealedListRequestGate() {
  let active: AbortController | undefined;
  function invalidate() {
    active?.abort();
    active = undefined;
  }
  return {
    invalidate,
    begin() {
      invalidate();
      const controller = new AbortController();
      active = controller;
      return {
        signal: controller.signal,
        isCurrent: () => active === controller && !controller.signal.aborted,
        abort: () => {
          controller.abort();
          if (active === controller) active = undefined;
        },
      };
    },
  };
}

type SealedEntryPath = "new" | "invite" | "resume";
type PreparationsProps = {
  csrf: string;
  accountId: string | undefined;
  onOpen(view: SealedSessionView): void;
  /** Present only within the Sealed start area. The My Games access uses the
   * same account-scoped list and invite actions without a new-game form. */
  renderSetup?(onCreated: (proposal: SealedProposalView) => void): ReactNode;
  setupBusy?: boolean;
};

export function SealedAccountPreparations(props: PreparationsProps) {
  // An account change destroys both the code and preview even for callers
  // outside the main page's session-scoped workspace.
  return (
    <SealedAccountPreparationsScope
      key={props.accountId ?? "guest"}
      {...props}
    />
  );
}

function SealedAccountPreparationsScope({
  csrf,
  accountId,
  onOpen,
  renderSetup,
  setupBusy = false,
}: PreparationsProps) {
  const t = useTranslations("Sealed");
  const [path, setPath] = useState<SealedEntryPath>("new");
  const [sessions, setSessions] = useState<SealedSessionSummary[]>([]);
  const [proposals, setProposals] = useState<SealedProposalView[]>([]);
  const [code, setCode] = useState("");
  const [preview, setPreview] = useState<SealedProposalView>();
  const [refresh, setRefresh] = useState(0);
  const [listState, setListState] = useState<"loading" | "ready" | "failed">(
    "loading",
  );
  const [announcement, setAnnouncement] = useState<"invitationCreated">();
  const invitationHelpId = useId();
  const panelId = useId();
  const resumeHeading = useRef<HTMLHeadingElement>(null);
  const previewHeading = useRef<HTMLHeadingElement>(null);
  const focusResume = useRef(false);
  const previewGeneration = useRef(0);
  const listRequests = useRef(createSealedListRequestGate());
  const [error, setError] =
    useState<ReturnType<typeof sealedPreparationErrorKey>>();
  const [busy, setBusy] = useState(false);
  const current = useRef(true),
    locked = useRef(false);
  const signedIn = Boolean(accountId && csrf);
  useEffect(() => {
    current.current = true;
    return () => {
      current.current = false;
    };
  }, []);
  useEffect(() => {
    const request = listRequests.current.begin();
    if (signedIn) {
      setListState("loading");
      void Promise.all([
        listSealed(fetch, request.signal),
        listSealedProposals(fetch, request.signal),
      ])
        .then(([existing, invites]) => {
          if (request.isCurrent()) {
            setSessions(existing.sessions);
            setProposals(invites.proposals);
            setListState("ready");
          }
        })
        .catch(() => {
          if (request.isCurrent()) setListState("failed");
        });
    }
    return request.abort;
  }, [accountId, csrf, refresh, signedIn]);
  useEffect(() => {
    if (path === "resume" && focusResume.current) {
      focusResume.current = false;
      resumeHeading.current?.focus();
    }
  }, [path, announcement]);
  useEffect(() => {
    if (preview) previewHeading.current?.focus();
  }, [preview]);

  async function run(action: () => Promise<void>, onFailure?: () => void) {
    if (locked.current) return;
    locked.current = true;
    setBusy(true);
    setError(undefined);
    try {
      await action();
    } catch (e) {
      if (current.current) {
        onFailure?.();
        setError(sealedPreparationErrorKey(e));
      }
    } finally {
      locked.current = false;
      if (current.current) setBusy(false);
    }
  }
  function clearInvite() {
    previewGeneration.current += 1;
    setCode("");
    setPreview(undefined);
    setError(undefined);
  }
  function selectPath(next: SealedEntryPath) {
    if (next === path || busy || setupBusy) return;
    clearInvite();
    setAnnouncement(undefined);
    setPath(next);
  }
  function refreshList() {
    listRequests.current.invalidate();
    setListState("loading");
    setRefresh((value) => value + 1);
  }
  function created(proposal: SealedProposalView) {
    if (!current.current) return;
    refreshList();
    clearInvite();
    setProposals((previous) => [
      proposal,
      ...previous.filter((item) => item.proposalId !== proposal.proposalId),
    ]);
    setAnnouncement("invitationCreated");
    focusResume.current = true;
    setPath("resume");
  }
  if (!signedIn && !renderSetup) return null;
  const { pending, available, count } = sealedPreparationEntries(
    sessions,
    proposals,
  );
  const listCount =
    listState === "loading" ? (
      t("listLoading")
    ) : listState === "failed" ? (
      t("listFailed")
    ) : (
      <>
        {available.length || !pending.length
          ? t("preparationCount", { count: available.length })
          : null}
        {available.length > 0 && pending.length > 0 ? " · " : null}
        {pending.length > 0
          ? t("invitationCount", { count: pending.length })
          : null}
      </>
    );
  const open = (id: string) =>
    void run(async () => {
      const result = await loadSealed(id);
      if (current.current) onOpen(result.session);
    });
  const showProposal = (proposal: SealedProposalView) => (
    <SealedProposalCard
      key={proposal.proposalId}
      proposal={proposal}
      busy={busy}
      onBuild={() => open(proposal.proposalId)}
      onWithdraw={() =>
        void run(async () => {
          await withdrawSealedProposal(proposal.proposalId, csrf);
          if (current.current) {
            refreshList();
            clearInvite();
            setAnnouncement(undefined);
            setSessions((previous) =>
              previous.filter((item) => item.sessionId !== proposal.proposalId),
            );
            setProposals((previous) =>
              previous.filter(
                (item) => item.proposalId !== proposal.proposalId,
              ),
            );
          }
        })
      }
      onAccept={() =>
        void run(
          async () => {
            const result = await acceptSealedProposal(proposal, csrf);
            if (current.current) {
              refreshList();
              clearInvite();
              setProposals((previous) =>
                previous.filter(
                  (item) => item.proposalId !== proposal.proposalId,
                ),
              );
              onOpen(result.session);
            }
          },
          () => setPreview(undefined),
        )
      }
    />
  );
  const errorMessage = error ? <p role="alert">{t(error)}</p> : null;
  const notSignedIn = <p role="status">{t("accountRequired")}</p>;
  const resume = signedIn ? (
    <section
      className="continueGames sealedResumeList"
      aria-labelledby={`${panelId}-resume-title`}
    >
      <div className="sealedListHeader">
        <h3 id={`${panelId}-resume-title`} tabIndex={-1} ref={resumeHeading}>
          {t("savedPreparations")}
        </h3>
        <button
          type="button"
          className="button"
          title={t("refreshListHelp")}
          aria-description={t("refreshListHelp")}
          disabled={busy || listState === "loading"}
          onClick={() => {
            setError(undefined);
            refreshList();
          }}
        >
          <RefreshCw size={14} aria-hidden="true" />
          {t("refreshList")}
        </button>
      </div>
      {announcement ? (
        <p className="sealedEntryNotice" role="status">
          {t(announcement)}
        </p>
      ) : null}
      <p className="meta" role="status">
        {listState === "ready" && refresh > 0 ? t("listUpdated") : listCount}
      </p>
      {listState === "ready" && count === 0 ? (
        <p className="meta">{t("emptyPreparations")}</p>
      ) : null}
      {renderSetup ? errorMessage : null}
      {pending
        .filter(
          (proposal) =>
            renderSetup || preview?.proposalId !== proposal.proposalId,
        )
        .map(showProposal)}
      {available.map((session) => (
        <div key={session.sessionId} className="continueGame">
          <div>
            <strong>
              {t(session.pvp ? "pvpPreparation" : "soloPreparation")} ·{" "}
              {t(session.build?.nextSide ?? session.initialSide)}
            </strong>
            {session.build ? (
              <span className="meta">
                {" "}
                · {t(session.build.settings.timing)}
                {session.build.settings.gamesPlanned
                  ? ` · ${t("seriesGameSummary", { count: session.build.settings.gamesPlanned })}`
                  : ""}
              </span>
            ) : null}
            <p>
              {t(session.status === "registered" ? "registered" : "building")}
              {session.pvp
                ? ` · ${t(session.opponentReady ? "peerReady" : "peerBuilding")}`
                : ""}
            </p>
            {session.build && session.build.state !== "building" ? (
              <p>{t(`buildStatus.${session.build.state}`)}</p>
            ) : null}
            {session.build?.phase === "between" ? (
              <p>{t("betweenPhase")}</p>
            ) : null}
            {session.expiresAt ? (
              <SavedEncounterDeadline
                expiresAt={session.expiresAt}
                serverTime={session.serverTime}
              />
            ) : null}
          </div>
          <button
            type="button"
            className="button primary"
            disabled={busy}
            onClick={() => open(session.sessionId)}
          >
            {t("openPreparation")}
          </button>
        </div>
      ))}
    </section>
  ) : (
    notSignedIn
  );
  const requestPreview = () => {
    if (busy || !code.trim()) return;
    const generation = ++previewGeneration.current;
    void run(async () => {
      setPreview(undefined);
      try {
        const result = await getSealedProposal(code.trim());
        if (current.current && generation === previewGeneration.current)
          setPreview(result.proposal);
      } catch (e) {
        if (generation === previewGeneration.current) throw e;
      }
    });
  };
  const invite = signedIn ? (
    <section
      className="sealedInviteEntry"
      aria-labelledby={`${panelId}-invite-title`}
    >
      <h3 id={`${panelId}-invite-title`}>{t("entryInvite")}</h3>
      <label>
        {t("enterInvitationCode")}
        <input
          value={code}
          disabled={busy}
          autoComplete="off"
          spellCheck={false}
          onChange={(event) => {
            previewGeneration.current += 1;
            setCode(event.currentTarget.value);
            setPreview(undefined);
            setError(undefined);
          }}
          onKeyDown={(event) => {
            if (event.key === "Enter") {
              event.preventDefault();
              requestPreview();
            }
          }}
          aria-describedby={invitationHelpId}
          data-testid="sealed-invitation-code"
        />
      </label>
      <button
        type="button"
        className="button"
        disabled={busy || !code.trim()}
        onClick={requestPreview}
      >
        {t("viewInvitation")}
      </button>
      <p className="meta" id={invitationHelpId}>
        {t("invitationHelp")}
      </p>
      {renderSetup ? errorMessage : null}
      {preview ? (
        <div
          className="sealedInvitePreview"
          data-testid="sealed-invitation-preview"
        >
          <h3 ref={previewHeading} tabIndex={-1}>
            {t("invitationSettings")}
          </h3>
          {preview.status === "accepted" ? (
            <>
              <p role="status">{t("invitationAlreadyAccepted")}</p>
              <button
                type="button"
                className="button primary"
                disabled={busy}
                onClick={() => open(preview.proposalId)}
              >
                {t("openPreparation")}
              </button>
            </>
          ) : (
            showProposal(preview)
          )}
        </div>
      ) : null}
    </section>
  ) : (
    notSignedIn
  );
  if (!renderSetup)
    return (
      <details
        className="sealedPreparations"
        onToggle={(event) => {
          if (!event.currentTarget.open) clearInvite();
        }}
      >
        <summary>
          <strong>
            <Package size={17} aria-hidden="true" />
            {t("statusMode")}
          </strong>
          <span className="sealedListCount" role="status">
            {listCount}
          </span>
          <ChevronDown size={18} aria-hidden="true" />
        </summary>
        <div className="sealedAccountContent">
          {errorMessage}
          {resume}
          {invite}
        </div>
      </details>
    );
  return (
    <SealedEntryPaths
      panelId={panelId}
      path={path}
      disabled={busy || setupBusy}
      onSelect={selectPath}
      count={signedIn && listState === "ready" ? count : undefined}
      countStatus={signedIn && listState !== "ready" ? listState : undefined}
      setup={() => renderSetup(created)}
      invite={invite}
      resume={resume}
    />
  );
}

/** Controlled entry surface shared by the rendered navigation and its
 * structural tests. Inactive content is not mounted, not merely obscured. */
export function SealedEntryPaths({
  panelId,
  path,
  disabled,
  onSelect,
  count,
  countStatus,
  setup,
  invite,
  resume,
}: {
  panelId: string;
  path: SealedEntryPath;
  disabled: boolean;
  onSelect(path: SealedEntryPath): void;
  count?: number | undefined;
  countStatus?: "loading" | "failed" | undefined;
  setup(): ReactNode;
  invite: ReactNode;
  resume: ReactNode;
}) {
  const t = useTranslations("Sealed");
  const paths = [
    { id: "new", Icon: Plus, title: "entryNew" },
    { id: "invite", Icon: Mail, title: "entryInvite" },
    { id: "resume", Icon: Package, title: "entryResume" },
  ] as const;
  return (
    <div className="sealedEntryPaths">
      <div
        className="sealedEntryChoices"
        role="group"
        aria-label={t("entryPaths")}
      >
        {paths.map(({ id, Icon, title }) => (
          <button
            key={id}
            type="button"
            className="sealedEntryChoice"
            data-testid={`sealed-entry-${id}`}
            aria-pressed={path === id}
            aria-controls={`${panelId}-${id}`}
            disabled={disabled}
            onClick={() => onSelect(id)}
          >
            <Icon size={18} aria-hidden="true" />
            <span>{t(title)}</span>
            {id === "resume" && (count !== undefined || countStatus) ? (
              <span
                className="sealedEntryCount"
                role="status"
                aria-label={
                  count !== undefined
                    ? t("entryResumeCount", { count })
                    : t(
                        countStatus === "loading"
                          ? "listLoading"
                          : "listFailed",
                      )
                }
              >
                {count ?? (countStatus === "loading" ? "…" : "!")}
              </span>
            ) : null}
          </button>
        ))}
      </div>
      <div
        id={`${panelId}-new`}
        hidden={path !== "new"}
        className="sealedEntryContent"
      >
        {path === "new" ? setup() : null}
      </div>
      <div
        id={`${panelId}-invite`}
        hidden={path !== "invite"}
        className="sealedEntryContent"
      >
        {path === "invite" ? invite : null}
      </div>
      <div
        id={`${panelId}-resume`}
        hidden={path !== "resume"}
        className="sealedEntryContent"
      >
        {path === "resume" ? resume : null}
      </div>
    </div>
  );
}
