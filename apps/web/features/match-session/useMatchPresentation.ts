"use client";
import { damagePresentation, dismissDamageImpact } from "../../app/action-cues";

import { useMatchPresentationDismissals } from "../match-session/useMatchPresentationDismissals";
import { accessPresentationIdentity } from "./match-presentation-dismissals";

import { useCallback, useEffect, useMemo, useState } from "react";

import { isChoiceSourceOf, type PublicGameEvent } from "@netgrid/shared";

import {
  approachIceExposeViewingIceId,
  installedCorpExposeReviewCardId,
  latestRetainableAccessRevealEvent,
  retainedAccessRevealEvent,
  retainedExposeReviewEvent,
} from "../../app/action-board-ui";
import { type DamageImpactCue } from "../../app/action-cues";
import {
  interactionPresentationBlocksAi,
  latestStolenAgendaEvent,
} from "../actions/access-presentation";
import { dismissPendingAccessPresentationEvent } from "../actions/access-presentation-queue";
import {
  type AccessPresentationIdentity,
  type PendingAccessContinuation,
} from "../actions/access-reveal-ui";
import { latestSuccessfulRunOutcomePresentation } from "../actions/successful-run-outcome-presentation";
import { matchOverlayPresentation } from "../match-session/match-overlay-presentation";

import { useCatalogWorkspace } from "../catalog/useCatalogWorkspace";

import {
  accessRevealFromCurrentRun,
  accessRevealFromLatestEvent,
  archivesRevealFromLatestEvent,
  exposeReviewFromLatestEvent,
  exposedBoardIceForReview,
  gypsyScheduleAnalyzerRevealFromPendingChoice,
  hqAgendaRevealFromLatestEvent,
  retainedArchivesRevealEvent,
  retainedHqAgendaRevealEvent,
  retainedSecurityPurgeRevealEvent,
  securityPurgeRevealFromLatestEvent,
} from "../actions/access-review-derivation";

import type { ApiSidePayload } from "@netgrid/shared";
import type { RefObject } from "react";

/** Owns review/damage/result ordering and the blockers consumed by automation. */
export function useMatchPresentation({
  payload,
  locale,
  activeMatchIsGame,
  catalogDetailsById,
  pendingAccessContinuationRef,
}: {
  payload: ApiSidePayload | null;
  locale: string;
  activeMatchIsGame: boolean;
  catalogDetailsById: ReturnType<
    typeof useCatalogWorkspace
  >["catalogDetailsById"];
  pendingAccessContinuationRef: RefObject<PendingAccessContinuation | null>;
}) {
  const activeView = payload?.playerView;
  const [pendingAccessPresentationEvents, setPendingAccessPresentationEvents] =
    useState<PublicGameEvent[]>([]);
  const {
    dismissedAccessEventIds,
    dismissedExposeReviewEventId,
    dismissedSuccessfulRunOutcomeEventId,
    dismissAccessEvent,
    dismissExposeReview,
    dismissSuccessfulRunOutcome,
  } = useMatchPresentationDismissals(payload);
  const [damageImpactQueue, setDamageImpactQueue] = useState<DamageImpactCue[]>(
    [],
  );
  const currentDamageImpact = damageImpactQueue[0] ?? null;
  const [dismissedResultKey, setDismissedResultKey] = useState<string | null>(
    null,
  );
  useEffect(() => {
    setDamageImpactQueue([]);
  }, [locale]);
  const matchPublicEvents = payload?.playerView.publicEvents;
  const successfulRunOutcome = useMemo(
    () =>
      matchPublicEvents
        ? latestSuccessfulRunOutcomePresentation(
            matchPublicEvents,
            dismissedSuccessfulRunOutcomeEventId,
          )
        : null,
    [matchPublicEvents, dismissedSuccessfulRunOutcomeEventId],
  );
  const resultSummary = payload?.resultSummary ?? null;
  const resultKey = resultSummary
    ? `${payload?.matchId ?? "match"}:${resultSummary.finalStateHash}:${resultSummary.series?.status ?? ""}`
    : null;
  const matchEnded = Boolean(
    payload?.winner ||
    resultSummary ||
    payload?.matchStatus === "finished" ||
    payload?.matchStatus === "forfeited" ||
    payload?.matchStatus === "cancelled",
  );
  const showSuccessfulRunOutcome = Boolean(successfulRunOutcome && !matchEnded);
  const successfulRunOutcomeCard = successfulRunOutcome
    ? (catalogDetailsById[successfulRunOutcome.sourceDefinitionId] ?? null)
    : null;
  const latestAccessRevealEvent = payload
    ? latestRetainableAccessRevealEvent(payload.playerView.publicEvents)
    : null;
  const lastDismissedAccessEventId = dismissedAccessEventIds.at(-1) ?? null;
  const retainedAccessReveal = payload
    ? retainedAccessRevealEvent(
        payload.playerView.publicEvents,
        lastDismissedAccessEventId,
      )
    : null;
  const runnerWonByAgendaPoints = Boolean(
    resultSummary?.winner === "runner" &&
    resultSummary.reason === "agenda_points",
  );
  const concludingAgendaStealEvent =
    matchEnded && runnerWonByAgendaPoints && payload
      ? latestStolenAgendaEvent(
          payload.playerView.publicEvents,
          dismissedAccessEventIds,
        )
      : null;
  const concludingAgendaReveal = payload
    ? accessRevealFromLatestEvent(
        concludingAgendaStealEvent ?? undefined,
        catalogDetailsById,
        [],
        payload.side,
        payload.playerView.publicEvents,
      )
    : null;
  const queuedAccessRevealEvent =
    (pendingAccessContinuationRef.current &&
    latestAccessRevealEvent?.eventId !==
      pendingAccessContinuationRef.current.access.eventId
      ? latestAccessRevealEvent
      : null) ??
    pendingAccessPresentationEvents.find(
      (event) => !dismissedAccessEventIds.includes(event.eventId),
    ) ??
    null;
  const accessRevealEvent = queuedAccessRevealEvent ?? retainedAccessReveal;
  const accessRevealUsesCurrentState = Boolean(
    accessRevealEvent &&
    latestAccessRevealEvent?.eventId === accessRevealEvent.eventId,
  );
  const hqAgendaRevealEvent = payload
    ? retainedHqAgendaRevealEvent(
        payload.playerView.publicEvents,
        dismissedAccessEventIds,
      )
    : null;
  const hqAgendaReveal = payload
    ? hqAgendaRevealFromLatestEvent(
        hqAgendaRevealEvent ?? undefined,
        catalogDetailsById,
        payload.side,
      )
    : null;
  const archivesRevealEvent = payload
    ? retainedArchivesRevealEvent(
        payload.playerView.publicEvents,
        dismissedAccessEventIds,
      )
    : null;
  const archivesReveal = payload
    ? archivesRevealFromLatestEvent(
        archivesRevealEvent ?? undefined,
        catalogDetailsById,
        payload.side,
      )
    : null;
  const gypsyReveal = payload
    ? gypsyScheduleAnalyzerRevealFromPendingChoice(
        payload.playerView,
        catalogDetailsById,
        payload.playerView.legalActions,
        payload.side,
        payload.playerView.publicEvents,
      )
    : null;
  const securityPurgeInstallChoiceActive =
    isChoiceSourceOf(
      payload?.playerView.pendingChoice?.source,
      "card_implementation.agenda_purge_install_targets",
    ) === true;
  const securityPurgeRevealEvent = payload
    ? retainedSecurityPurgeRevealEvent(
        payload.playerView.publicEvents,
        dismissedAccessEventIds,
        {
          suppressTargetChoiceOpened: securityPurgeInstallChoiceActive,
        },
      )
    : null;
  const securityPurgeReveal = payload
    ? securityPurgeRevealFromLatestEvent(
        securityPurgeRevealEvent ?? undefined,
        catalogDetailsById,
        payload.side,
      )
    : null;
  const currentAccessReveal =
    payload && accessRevealUsesCurrentState
      ? accessRevealFromCurrentRun(
          payload.playerView,
          catalogDetailsById,
          payload.playerView.legalActions,
          payload.side,
          payload.playerView.publicEvents,
          accessRevealEvent,
        )
      : null;
  const retainedEventAccessReveal = payload
    ? accessRevealFromLatestEvent(
        accessRevealEvent ?? undefined,
        catalogDetailsById,
        accessRevealUsesCurrentState && !matchEnded
          ? payload.playerView.legalActions
          : [],
        payload.side,
        payload.playerView.publicEvents,
      )
    : null;
  const accessReveal =
    matchEnded && runnerWonByAgendaPoints
      ? concludingAgendaReveal
      : (gypsyReveal ??
        hqAgendaReveal ??
        archivesReveal ??
        securityPurgeReveal ??
        currentAccessReveal ??
        retainedEventAccessReveal);
  const overlayPresentation = matchOverlayPresentation({
    accessRevealAvailable: Boolean(accessReveal),
    accessRevealDismissed: Boolean(
      accessReveal && dismissedAccessEventIds.includes(accessReveal.eventId),
    ),
    accessRevealKind: accessReveal?.kind ?? null,
    accessOutcomeKind: accessReveal?.outcome?.kind ?? null,
    matchEnded,
    damagePresentationPending: damageImpactQueue.length > 0,
    resultAvailable: Boolean(resultSummary && resultKey),
    resultDismissed: Boolean(resultKey && dismissedResultKey === resultKey),
    runnerWonByAgendaPoints,
    terminalAccessFlatline: accessRevealEvent?.publicPayload.flatline === true,
  });
  const showAccessReveal = overlayPresentation.showAccessReveal;
  const accessId = accessReveal?.eventId;
  const accessIdentity = useMemo(
    () =>
      accessId === undefined
        ? null
        : accessPresentationIdentity(accessId, [
            ...(matchPublicEvents ?? []),
            ...pendingAccessPresentationEvents,
          ]),
    [accessId, matchPublicEvents, pendingAccessPresentationEvents],
  );
  const dismissAccessPresentation = useCallback(
    (identity: AccessPresentationIdentity) => {
      dismissAccessEvent(identity);
      const { eventId } = identity;
      setPendingAccessPresentationEvents((events) =>
        dismissPendingAccessPresentationEvent(events, eventId),
      );
      setDamageImpactQueue((queue) => dismissDamageImpact(queue, eventId));
    },
    [dismissAccessEvent],
  );
  const { accessDamageImpact, standaloneDamageImpact } = damagePresentation(
    currentDamageImpact,
    accessReveal?.kind === "access" && showAccessReveal
      ? accessReveal.eventId
      : undefined,
  );
  const accessOutcomeAwaitingConfirmation = Boolean(
    showAccessReveal && accessReveal?.kind === "access" && accessReveal.outcome,
  );
  const exposeReviewEvent = payload
    ? retainedExposeReviewEvent(
        payload.playerView.publicEvents,
        dismissedExposeReviewEventId,
      )
    : null;
  const exposeReview = payload
    ? exposeReviewFromLatestEvent(
        exposeReviewEvent ?? undefined,
        catalogDetailsById,
        payload.side,
      )
    : null;
  const viewedApproachIceId = approachIceExposeViewingIceId(
    payload?.playerView.legalActions ?? [],
  );
  const viewedInstalledExposeCardId = installedCorpExposeReviewCardId(
    activeView?.pendingChoice,
  );
  const showExposeReview = Boolean(
    exposeReview &&
    !matchEnded &&
    dismissedExposeReviewEventId !== exposeReview.eventId &&
    !showAccessReveal &&
    !showSuccessfulRunOutcome &&
    !viewedApproachIceId &&
    !viewedInstalledExposeCardId,
  );
  const outermostIceReviewOpen = Boolean(
    activeMatchIsGame && showExposeReview && exposeReview?.outermostIce,
  );
  const exposedBoardIce =
    outermostIceReviewOpen && exposeReview && activeView
      ? exposedBoardIceForReview(exposeReview, activeView)
      : null;
  const interactionPresentationBlocked =
    outermostIceReviewOpen ||
    interactionPresentationBlocksAi({
      damageOpen: Boolean(currentDamageImpact),
      accessOutcomeOpen: accessOutcomeAwaitingConfirmation,
      successfulRunOutcomeOpen: showSuccessfulRunOutcome,
    });
  const actionCuePresentationBlocked =
    interactionPresentationBlocked || showAccessReveal;
  const showResultModal = overlayPresentation.showResultModal;
  return {
    pendingAccessPresentationEvents,
    setPendingAccessPresentationEvents,
    dismissedAccessEventIds,
    dismissExposeReview,
    dismissSuccessfulRunOutcome,
    damageImpactQueue,
    setDamageImpactQueue,
    currentDamageImpact,
    setDismissedResultKey,
    resultSummary,
    resultKey,
    matchEnded,
    successfulRunOutcome,
    showSuccessfulRunOutcome,
    successfulRunOutcomeCard,
    latestAccessRevealEvent,
    accessRevealEvent,
    accessReveal: accessReveal &&
      accessIdentity && {
        ...accessReveal,
        identity: accessIdentity,
      },
    overlayPresentation,
    showAccessReveal,
    dismissAccessPresentation,
    accessDamageImpact,
    standaloneDamageImpact,
    accessOutcomeAwaitingConfirmation,
    exposeReview,
    viewedApproachIceId,
    viewedInstalledExposeCardId,
    showExposeReview,
    outermostIceReviewOpen,
    exposedBoardIce,
    interactionPresentationBlocked,
    actionCuePresentationBlocked,
    showResultModal,
  };
}
