"use client";
import { useEffect, useId, useRef, useState } from "react";
import { ChevronDown, Mail, Package, RefreshCw } from "lucide-react";
import { useLocale, useTranslations } from "use-intl/react";
import {
  SEALED_BOOSTER_PROFILES,
  type SealedSessionSummary,
  type SealedSessionView,
} from "@netgrid/decks";
import { SELECTABLE_CARD_SETS } from "@netgrid/shared";
import type { AppLocale } from "../../i18n/locale";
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

function sameScopeError(
  error: unknown,
):
  | "startRegistrationInvalid"
  | "quotaFull"
  | "requestFailed"
  | "invitationUnavailable" {
  if (
    error instanceof AccountClientError &&
    (error.code === "sealed_proposal_expired" ||
      error.code === "sealed_request_conflict" ||
      error.code === "sealed_session_not_found")
  )
    return "invitationUnavailable";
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
              {proposal.buildSettings.deckChange ? (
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
      {proposal.role === "invitee" ? (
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

export function SealedAccountPreparations({
  csrf,
  accountId,
  onOpen,
  refreshKey = 0,
}: {
  csrf: string;
  accountId: string | undefined;
  onOpen(view: SealedSessionView): void;
  refreshKey?: number;
}) {
  const t = useTranslations("Sealed");
  const [sessions, setSessions] = useState<SealedSessionSummary[]>([]);
  const [proposals, setProposals] = useState<SealedProposalView[]>([]);
  const [code, setCode] = useState("");
  const [preview, setPreview] = useState<SealedProposalView>();
  const [refresh, setRefresh] = useState(0);
  const [listState, setListState] = useState<"loading" | "ready" | "failed">(
    "loading",
  );
  const invitationHelpId = useId();
  const panel = useRef<HTMLDetailsElement>(null);
  useEffect(() => {
    if (refreshKey && panel.current) panel.current.open = true;
  }, [refreshKey]);
  const [error, setError] = useState<ReturnType<typeof sameScopeError>>();
  const [busy, setBusy] = useState(false);
  const current = useRef(true),
    locked = useRef(false);
  useEffect(() => {
    current.current = true;
    const abort = new AbortController();
    if (accountId && csrf) {
      setListState("loading");
      void Promise.all([
        listSealed(fetch, abort.signal),
        listSealedProposals(fetch, abort.signal),
      ])
        .then(([existing, invites]) => {
          if (!abort.signal.aborted) {
            setSessions(existing.sessions);
            setProposals(invites.proposals);
            setListState("ready");
          }
        })
        .catch(() => {
          if (!abort.signal.aborted) setListState("failed");
        });
    }
    return () => {
      current.current = false;
      abort.abort();
    };
  }, [accountId, csrf, refresh, refreshKey]);
  async function run(action: () => Promise<void>) {
    if (locked.current) return;
    locked.current = true;
    setBusy(true);
    setError(undefined);
    try {
      await action();
    } catch (e) {
      if (current.current) setError(sameScopeError(e));
    } finally {
      locked.current = false;
      if (current.current) setBusy(false);
    }
  }
  if (!accountId || !csrf) return null;
  const pending = proposals.filter(
    (proposal) => proposal.status === "proposed",
  );
  const showProposal = (proposal: SealedProposalView) => (
    <SealedProposalCard
      key={proposal.proposalId}
      proposal={proposal}
      busy={busy}
      onBuild={() =>
        void run(async () => {
          const result = await loadSealed(proposal.proposalId);
          if (current.current) onOpen(result.session);
        })
      }
      onWithdraw={() =>
        void run(async () => {
          await withdrawSealedProposal(proposal.proposalId, csrf);
          if (current.current) {
            setPreview(undefined);
            setSessions((previous) =>
              previous.filter((item) => item.sessionId !== proposal.proposalId),
            );
            setProposals((previous) =>
              previous.filter(
                (item) => item.proposalId !== proposal.proposalId,
              ),
            );
            setRefresh((value) => value + 1);
          }
        })
      }
      onAccept={() =>
        void run(async () => {
          const result = await acceptSealedProposal(proposal, csrf);
          if (current.current) onOpen(result.session);
        })
      }
    />
  );
  const available = sessions.filter(
    (session) =>
      !pending.some((item) => item.proposalId === session.sessionId) &&
      (!session.matchId || session.build?.phase === "between") &&
      session.build?.state !== "cancelled" &&
      !session.build?.consumed,
  );
  return (
    <details className="sealedPreparations" ref={panel}>
      <summary>
        <strong>
          <Package size={17} aria-hidden="true" />
          {t("statusMode")}
        </strong>
        <span className="sealedListCount" role="status">
          {listState === "loading" ? (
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
          )}
        </span>
        <span className="sealedCodeHint">
          <Mail size={15} aria-hidden="true" />
          {t("invitationCode")}
        </span>
        <ChevronDown size={18} aria-hidden="true" />
      </summary>
      <section className="continueGames" aria-label={t("savedPreparations")}>
        <div className="sealedListHeader">
          <h3>{t("savedPreparations")}</h3>
          <button
            type="button"
            className="button"
            title={t("refreshListHelp")}
            aria-description={t("refreshListHelp")}
            disabled={busy || listState === "loading"}
            onClick={() => {
              setError(undefined);
              setRefresh((value) => value + 1);
            }}
          >
            <RefreshCw size={14} aria-hidden="true" />
            {t("refreshList")}
          </button>
        </div>
        {listState === "ready" &&
        available.length === 0 &&
        pending.length === 0 ? (
          <p className="meta">{t("emptyPreparations")}</p>
        ) : null}
        {error ? <p role="alert">{t(error)}</p> : null}
        {pending.map(showProposal)}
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
              onClick={() =>
                void run(async () => {
                  const result = await loadSealed(session.sessionId);
                  if (current.current) onOpen(result.session);
                })
              }
            >
              {t("openPreparation")}
            </button>
          </div>
        ))}
        <section className="sealedInviteEntry">
          <label>
            {t("enterInvitationCode")}
            <input
              value={code}
              disabled={busy}
              autoComplete="off"
              onChange={(event) => {
                setCode(event.currentTarget.value);
                setPreview(undefined);
              }}
              aria-describedby={invitationHelpId}
              data-testid="sealed-invitation-code"
            />
          </label>
          <button
            type="button"
            className="button"
            disabled={busy || !code.trim()}
            onClick={() =>
              void run(async () => {
                const result = await getSealedProposal(code.trim());
                if (current.current) setPreview(result.proposal);
              })
            }
          >
            {t("viewInvitation")}
          </button>
          <p className="meta" id={invitationHelpId}>
            {t("invitationHelp")}
          </p>
          {preview &&
          !pending.some(
            (proposal) => proposal.proposalId === preview.proposalId,
          ) ? (
            preview.status === "accepted" ? (
              <button
                className="button primary"
                disabled={busy}
                type="button"
                onClick={() =>
                  void run(async () => {
                    const result = await loadSealed(preview.proposalId);
                    if (current.current) onOpen(result.session);
                  })
                }
              >
                {t("openPreparation")}
              </button>
            ) : (
              showProposal(preview)
            )
          ) : null}
        </section>
      </section>
    </details>
  );
}
