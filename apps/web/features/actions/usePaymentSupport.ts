import type { SessionInfo } from "../../app/session-recovery";
import { isCurrentPlay } from "./current-play";
import type { MatchFeedback } from "../match-session/match-transitions";
import { useEffect, useRef, useState } from "react";
import type {
  ApiSidePayload,
  VisibleCard,
  VisibleRunnerPaymentSupportAbility,
} from "@netgrid/shared";
import type { LegalAction } from "../../lib/presented-player-view";
import {
  actionBelongsToRunnerPaymentSupportWindow,
  createHiddenResourcePaymentPreselection,
  hiddenResourcePaymentPreselectionEquals,
  resolvePaymentForView,
  paymentSupportSubmitKey,
  pendingPaymentSupportContinuation,
  resolvePaymentSupportContinuation,
  shouldSubmitPaymentSupportAction,
  type HiddenResourcePaymentPreselection,
  type PendingPaymentSupportContinuation,
} from "../../app/hidden-resource-payment-preselection";
import { type ConnectionState } from "../app-shell/AppShell";

export function usePaymentSupport({
  session,
  payload,
  connection,
  submitAction,
  noticeT,
  setNotice,
}: Pick<MatchFeedback, "noticeT" | "setNotice"> & {
  session: SessionInfo | null;
  payload: ApiSidePayload | null;
  connection: ConnectionState;
  submitAction: (
    action: LegalAction,
    options: { confirmationAudio: false },
  ) => boolean;
}) {
  const [paymentSupportPreselection, setPaymentSupportPreselection] =
    useState<HiddenResourcePaymentPreselection | null>(null);
  const [paymentSupportContinuation, setPaymentSupportContinuation] =
    useState<PendingPaymentSupportContinuation | null>(null);
  const paymentSupportSubmittedKeyRef = useRef<string | null>(null);
  const paymentSupportContinuationSubmittedKeyRef = useRef<string | null>(null);
  const activeView = payload?.playerView;
  function clearContinuation() {
    setPaymentSupportContinuation(null);
    paymentSupportContinuationSubmittedKeyRef.current = null;
  }
  function clearPayments() {
    setPaymentSupportPreselection(null);
    paymentSupportSubmittedKeyRef.current = null;
    clearContinuation();
  }
  function recordPaymentAction(
    matchId: string,
    action: LegalAction,
    stateVersion: number,
  ) {
    if (!actionBelongsToRunnerPaymentSupportWindow(action)) return;
    setPaymentSupportPreselection(null);
    paymentSupportSubmittedKeyRef.current = null;
    paymentSupportContinuationSubmittedKeyRef.current = null;
    setPaymentSupportContinuation(
      pendingPaymentSupportContinuation(matchId, action, stateVersion),
    );
  }
  const togglePaymentSupportAbility = (
    card: VisibleCard,
    ability: VisibleRunnerPaymentSupportAbility,
  ) => {
    if (!payload || !activeView || activeView.side !== "runner" || session?.mode === "ai_vs_ai") return;
    if (
      hiddenResourcePaymentPreselectionEquals(
        paymentSupportPreselection,
        card.instanceId,
        ability,
      )
    ) {
      setPaymentSupportPreselection(null);
      paymentSupportSubmittedKeyRef.current = null;
      setNotice(noticeT("paymentUnmarked", { ability: ability.label }), "success");
      return;
    }
    const next = createHiddenResourcePaymentPreselection({
      matchId: payload.matchId,
      view: activeView,
      card,
      ability,
    });
    if (!next) return;
    setPaymentSupportPreselection(next);
    paymentSupportSubmittedKeyRef.current = null;
    setNotice(noticeT("paymentMarked", { ability: ability.label }), "success");
  };
  useEffect(() => {
    if (!paymentSupportPreselection) return;
    if (
      !session ||
      session.mode === "ai_vs_ai" ||
      !payload ||
      !isCurrentPlay(session, payload) ||
      session.side !== "runner"
    ) {
      setPaymentSupportPreselection(null);
      paymentSupportSubmittedKeyRef.current = null;
      return;
    }
    const resolution = resolvePaymentForView(
      paymentSupportPreselection,
      session.matchId,
      payload.playerView,
    );
    if (resolution.kind === "unavailable") {
      setPaymentSupportPreselection(null);
      paymentSupportSubmittedKeyRef.current = null;
      setNotice(noticeT("paymentUnavailable"));
      return;
    }
    if (
      paymentSupportPreselection.selectedRunId === undefined &&
      payload.playerView.run?.runId
    ) {
      setPaymentSupportPreselection({
        ...paymentSupportPreselection,
        selectedRunId: payload.playerView.run.runId,
      });
    }
    if (connection !== "online" || payload.pendingUndo) return;
    if (resolution.kind === "waiting") return;
    if (resolution.kind === "invalid") {
      setPaymentSupportPreselection(null);
      paymentSupportSubmittedKeyRef.current = null;
      setNotice(noticeT("paymentUnavailableHere"));
      return;
    }
    const submitKey = paymentSupportSubmitKey(
      session.matchId,
      resolution.windowId,
      resolution.action,
    );
    if (
      !shouldSubmitPaymentSupportAction(
        paymentSupportSubmittedKeyRef.current,
        submitKey,
      )
    )
      return;
    if (submitAction(resolution.action, { confirmationAudio: false })) {
      paymentSupportSubmittedKeyRef.current = submitKey;

      setNotice(noticeT("paymentUsing", { action: resolution.action.label }), "success");
    }
  }, [paymentSupportPreselection, session, payload, connection, submitAction]);

  useEffect(() => {
    if (!paymentSupportContinuation) return;
    if (
      !session ||
      session.mode === "ai_vs_ai" ||
      !payload ||
      session.side !== "runner" ||
      !isCurrentPlay(session, payload) ||
      session.matchId !== paymentSupportContinuation.matchId
    ) {
      clearContinuation();
      return;
    }
    if (connection !== "online") return;
    const resolution = resolvePaymentSupportContinuation(
      paymentSupportContinuation,
      payload.playerView.stateVersion,
      payload.playerView.legalActions,
    );
    if (resolution.kind === "waiting") return;
    if (resolution.kind === "invalid") {
      clearContinuation();
      setNotice(noticeT("paymentNeedsDecision"), "warning");
      return;
    }
    const submitKey = paymentSupportSubmitKey(
      session.matchId,
      paymentSupportContinuation.windowId,
      resolution.action,
    );
    if (
      !shouldSubmitPaymentSupportAction(
        paymentSupportContinuationSubmittedKeyRef.current,
        submitKey,
      )
    )
      return;
    if (submitAction(resolution.action, { confirmationAudio: false })) {
      paymentSupportContinuationSubmittedKeyRef.current = submitKey;
      setPaymentSupportContinuation(null);
      setNotice(noticeT("paymentContinued"), "success");
    }
  }, [paymentSupportContinuation, session, payload, connection, submitAction]);
  return {
    paymentSupportPreselection,
    togglePaymentSupportAbility,
    clearContinuation,
    clearPayments,
    recordPaymentAction,
  };
}
