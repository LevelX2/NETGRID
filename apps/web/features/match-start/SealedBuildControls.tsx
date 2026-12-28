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
  // The compact status bar already shows the completed solo build phase.
  if (
    compact &&
    !view.pvp &&
    build.phase === "initial" &&
    build.state === "frozen"
  )
    return null;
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
        <p role="status">
          {t(
            !view.pvp && build.state === "waiting"
              ? "soloBuildWaiting"
              : !view.pvp && build.state === "expired"
                ? "soloBuildExpired"
                : `buildStatus.${build.state}`,
          )}
        </p>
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
      {build.phase === "between" &&
      build.settings.deckChange &&
      build.settings.timing === "sync" ? (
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
        <p role="status">{t(view.pvp ? "postponed" : "soloPostponed")}</p>
      ) : build.postponeAgreed ? (
        <p role="status">{t("postponeWaiting")}</p>
      ) : null}
      {!cancelled ? (
        <div className="deckActions">
          {view.pvp || view.invitationPending ? (
            <button
              type="button"
              className="button"
              disabled={busy}
              onClick={onRefresh}
            >
              {t("refresh")}
            </button>
          ) : null}
          {build.state === "waiting" ? (
            <button
              type="button"
              className="button primary"
              disabled={busy || build.ownStarted}
              onClick={() => onAction({ action: "begin" })}
              data-testid="sealed-build-begin"
            >
              {t(
                view.pvp
                  ? build.ownStarted
                    ? "beginWaiting"
                    : "beginBuild"
                  : "soloBeginBuild",
              )}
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
                {t(view.pvp ? "extendBuild" : "soloExtendBuild")}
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
              {t(view.pvp ? "postponeSeries" : "soloPostponeSeries")}
            </button>
          ) : null}
        </div>
      ) : null}
      {!cancelled && (build.state !== "frozen" || build.phase === "between") ? (
        <div className="sealedBuildDestructive">
          {build.ownCancelRequested ? (
            <p role="status">{t("ownCancelRequested")}</p>
          ) : build.opponentCancelRequested ? (
            <p role="status">{t("peerCancelRequested")}</p>
          ) : null}
          <button
            type="button"
            className="button"
            disabled={busy || Boolean(build.ownCancelRequested)}
            onClick={() => {
              if (
                window.confirm(
                  t(
                    view.invitationPending
                      ? "withdrawAsyncConfirm"
                      : view.pvp
                        ? build.opponentCancelRequested
                          ? build.phase === "between"
                            ? "confirmPeerSeriesCancel"
                            : "confirmPeerCancel"
                          : build.phase === "between"
                            ? "requestPvpSeriesCancelConfirm"
                            : "requestPvpCancelConfirm"
                        : build.phase === "between"
                          ? "cancelSoloSeriesConfirm"
                          : "cancelSoloConfirm",
                  ),
                )
              )
                onAction({ action: "cancel" });
            }}
          >
            {t(
              view.invitationPending
                ? "withdrawInvitation"
                : view.pvp
                  ? build.opponentCancelRequested
                    ? "agreeCancel"
                    : "requestCancel"
                  : "cancelBuild",
            )}
          </button>
        </div>
      ) : null}
    </section>
  );
}
