"use client";
import { useState } from "react";
import { useTranslations } from "use-intl/react";
import type { SealedSessionView } from "@netgrid/decks";
import { ServerCountdown } from "../match-session/MatchInterruptionNotice";
import type { SealedBuildAction } from "./sealed-client";

/** Server-only phase authority; never show hidden pool data before mutual begin. */
export function SealedBuildControls({
  view,
  busy,
  onAction,
  onRefresh,
  compact = false,
}: {
  view: SealedSessionView;
  busy: boolean;
  onAction(input: SealedBuildAction): void;
  onRefresh(): void;
  compact?: boolean;
}) {
  const t = useTranslations("Sealed");
  const [minutes, setMinutes] = useState(
    view.build?.phase === "between" ? 10 : 30,
  );
  const build = view.build;
  if (!build) return null;
  const cancelled = build.state === "cancelled" || build.consumed;
  return (
    <section
      className="matchStartSection sealedMatchSection"
      aria-label={t("buildPhase")}
    >
      <h3>{t(build.phase === "between" ? "betweenPhase" : "buildPhase")}</h3>
      {!compact ? (
        <p>
          {t("seriesGames")}: {build.settings.gamesPlanned ?? 1} ·{" "}
          {t(build.settings.deckChange ? "switchDecks" : "fixedDecks")}
        </p>
      ) : null}
      {!compact && build.nextSide ? (
        <p>{t("nextSide", { side: t(build.nextSide) })}</p>
      ) : null}
      {!compact || (build.state !== "building" && build.state !== "frozen") ? (
        <p role="status">{t(`buildStatus.${build.state}`)}</p>
      ) : null}
      {!compact &&
      build.settings.timing === "sync" &&
      build.deadlineAt &&
      view.serverTime &&
      build.state === "building" ? (
        <p>
          {t("buildRemaining")}:{" "}
          <ServerCountdown
            deadline={build.deadlineAt}
            serverTime={view.serverTime}
          />
        </p>
      ) : null}
      {build.state === "building" &&
      build.settings.timing === "sync" &&
      (build.phase === "initial" || build.settings.deckChange) ? (
        <p className={compact ? "sealedInlineHelp" : undefined}>
          {t("expirySelectionHelp")}
        </p>
      ) : null}
      {build.phase === "between" && build.settings.deckChange ? (
        <p>
          {t(build.settings.allowFallback ? "fallbackAgreement" : "noFallback")}
        </p>
      ) : null}
      {view.pvp && !cancelled ? (
        <p>
          {t(
            view.invitationPending
              ? "awaitAcceptance"
              : build.opponentReady
                ? "peerReady"
                : "peerBuilding",
          )}
        </p>
      ) : null}
      {build.postponed ? (
        <p role="status">{t("postponed")}</p>
      ) : build.postponeAgreed ? (
        <p role="status">{t("postponeWaiting")}</p>
      ) : null}
      {!cancelled ? (
        <div className="deckActions">
          <button
            type="button"
            className="button"
            disabled={busy}
            onClick={onRefresh}
          >
            {t("refresh")}
          </button>
          {build.state === "waiting" ? (
            <button
              type="button"
              className="button primary"
              disabled={busy || build.ownStarted}
              onClick={() => onAction({ action: "begin" })}
              data-testid="sealed-build-begin"
            >
              {t(build.ownStarted ? "beginWaiting" : "beginBuild")}
            </button>
          ) : null}
          {build.state === "expired" ? (
            <>
              <label>
                {t("extensionMinutes")}
                <select
                  value={minutes}
                  disabled={busy}
                  onChange={(event) =>
                    setMinutes(Number(event.currentTarget.value))
                  }
                >
                  {(build.phase === "between"
                    ? [5, 10, 15]
                    : [15, 30, 45, 60, 90]
                  ).map((n) => (
                    <option key={n}>{n}</option>
                  ))}
                </select>
              </label>
              <button
                type="button"
                className="button"
                disabled={busy}
                onClick={() => onAction({ action: "extend", minutes })}
              >
                {t("extendBuild")}
              </button>
              {build.ownExtensionMinutes || build.opponentExtensionMinutes ? (
                <p role="status">
                  {t("extensionWaiting", {
                    own: build.ownExtensionMinutes ?? 0,
                    peer: build.opponentExtensionMinutes ?? 0,
                  })}
                </p>
              ) : null}
            </>
          ) : null}
          {build.phase === "between" &&
          !build.postponed &&
          build.state !== "expired" ? (
            <button
              type="button"
              className="button"
              disabled={busy}
              onClick={() => onAction({ action: "postpone" })}
            >
              {t("postponeSeries")}
            </button>
          ) : null}
          {build.state !== "frozen" || build.phase === "between" ? (
            <button
              type="button"
              className="button"
              disabled={busy}
              onClick={() => {
                if (
                  window.confirm(
                    t(
                      view.invitationPending
                        ? "withdrawAsyncConfirm"
                        : "cancelBuildConfirm",
                    ),
                  )
                )
                  onAction({ action: "cancel" });
              }}
            >
              {t(view.invitationPending ? "withdrawInvitation" : "cancelBuild")}
            </button>
          ) : null}
        </div>
      ) : null}
    </section>
  );
}
