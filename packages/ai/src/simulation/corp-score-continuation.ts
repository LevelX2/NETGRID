import type { AiDecisionInput, LegalAction } from "@netgrid/shared";
import {
  currentTarget,
  type ScoreReview,
  type ScoreTarget,
} from "../plans/corp-score-continuation";
import { compareBinaryIceOffer } from "./corp-rez-comparison";

type Reason =
  | NonNullable<ScoreReview["reason"]>
  | "opened"
  | "expired"
  | "lost"
  | "budget"
  | "changed"
  | "advanced"
  | "scored";
export type CorpScoreTrial = {
  mode: "observe" | "compare";
  scope?: "rd";
  capture: (receipt: {
    version: number;
    reason: Reason;
    net?: number;
    cash?: number;
    comparison?: NonNullable<ScoreReview["comparison"]>;
  }) => void;
};

type Intent = {
  match: string;
  turn: number;
  targets: ScoreTarget[];
  follow?: ScoreTarget;
};

// One instance per isolated simulation. No runner input, future draw, commands
// or planner instances cross the turn boundary. The separate R&D comparison
// is stateless and needs no previous decline.
export class CorpScoreContinuation {
  private plan: Intent | undefined;
  constructor(private readonly trial: CorpScoreTrial) {
    if (
      !["observe", "compare"].includes(trial.mode) ||
      (trial.scope !== undefined && trial.scope !== "rd") ||
      typeof trial.capture !== "function"
    )
      throw Error("corp_continuation:trial");
  }

  private cancel(version: number, reason: Reason): undefined {
    this.plan = undefined;
    this.trial.capture({ version, reason });
  }

  prepare(input: AiDecisionInput): ScoreReview | undefined {
    if (input.side !== "corp") return;
    const v = input.playerView,
      version = v.stateVersion;
    if (this.trial.scope === "rd") {
      if (
        v.timingPoint !== "corp_action.main" ||
        v.pendingChoice ||
        !input.legalActions.some((a) => a.type === "advance_card") ||
        !input.legalActions.some(
          (a) =>
            a.type === "install_card" &&
            a.payload?.placement === "ice" &&
            a.payload.serverId === "rd",
        )
      )
        return;
      return {
        rd: true,
        decisionId: input.decisionId,
        version,
        targets: [],
        apply: this.trial.mode === "compare",
      };
    }
    const plan = this.plan;
    if (!plan) return;
    if (
      input.matchId !== plan.match ||
      v.turnSerial === undefined ||
      v.turnSerial > plan.turn
    )
      return this.cancel(version, "expired");
    if (
      v.turnSerial !== plan.turn ||
      v.timingPoint !== "corp_action.main" ||
      v.pendingChoice
    )
      return;
    for (const target of plan.targets) {
      const q = currentTarget(input, target);
      if (!q) return this.cancel(version, "lost");
      if (
        q.remainingAdvancementCounters >
          Math.min(v.own.credits, v.own.clicks) ||
        v.own.corpEndTurnCreditObligation ||
        v.own.installRezOnlyCredits
      )
        return this.cancel(version, "budget");
    }
    return {
      decisionId: input.decisionId,
      version,
      targets: plan.targets,
      apply: this.trial.mode === "compare",
    };
  }

  applied(
    input: AiDecisionInput,
    action: LegalAction,
    direct: boolean,
    review?: ScoreReview,
  ) {
    if (input.side !== "corp") return;
    const v = input.playerView,
      version = v.stateVersion;
    if (
      action.expiresAtStateVersion !== version ||
      action.side !== "corp" ||
      !input.legalActions.some(
        (a) =>
          a.actionId === action.actionId &&
          a.type === action.type &&
          a.source === action.source,
      )
    )
      throw Error("corp_continuation:applied_binding");
    if (this.trial.scope === "rd") {
      if (!review) return;
      if (
        !review.rd ||
        review.version !== version ||
        review.decisionId !== input.decisionId ||
        (review.expectedActionId &&
          (!direct || review.expectedActionId !== action.actionId))
      )
        throw Error("corp_continuation:rd_binding");
      if (review.reason)
        this.trial.capture({
          version,
          reason: review.reason,
          ...(review.comparison ? { comparison: review.comparison } : {}),
        });
      return;
    }
    if (
      !this.plan &&
      direct &&
      action.type === "decline_rez" &&
      v.run?.attackedServerId === "hq" &&
      v.opponent.clicks === 0 &&
      !v.run.pendingSequenceRunCount &&
      !v.run.followupRunOpportunity &&
      v.turnSerial !== undefined &&
      input.matchId
    ) {
      const f = compareBinaryIceOffer(input);
      if (
        f?.status !== "comparable" ||
        f.passId !== action.actionId ||
        f.target !== "hq" ||
        !f.exposure ||
        f.exposure.expectedPoints <= 0 ||
        f.exposure.maximumPoints + v.opponent.agendaPoints >=
          v.agendaPointsToWin ||
        !f.route?.before?.runnerAccessSuccessProbability.numerator ||
        f.route.after?.runnerAccessSuccessProbability.numerator !== 0 ||
        f.reserve?.scoreTiming?.pass !== "next" ||
        f.reserve.scoreTiming.rez === "next"
      )
        return;
      const targets = f.projects.flatMap((p) => {
        const r = p.continuationReserve;
        if (
          !r ||
          !p.feasible ||
          !p.serverId ||
          p.serverId === f.target ||
          !p.agendaInstanceId ||
          r.agendaCardId !== p.agendaInstanceId ||
          r.serverId !== p.serverId ||
          r.requiredCreditsBeforeNextCorpTurn > v.own.credits ||
          r.requiredCreditsBeforeNextCorpTurn <=
            v.own.credits - f.price.totalRezCredits
        )
          return [];
        return [{ id: p.agendaInstanceId, site: p.serverId }];
      });
      if (!targets.length || targets.length > 2) return;
      this.plan = { match: input.matchId, turn: v.turnSerial + 1, targets };
      this.trial.capture({ version, reason: "opened" });
      return;
    }
    const plan = this.plan;
    if (!plan || !review) return;
    if (
      review.version !== version ||
      review.decisionId !== input.decisionId ||
      review.targets !== plan.targets
    )
      throw Error("corp_continuation:review_binding");
    const order = review.order;
    if (review.reason)
      this.trial.capture({
        version,
        reason: review.reason,
        ...(order ? { net: order.net, cash: order.cash } : {}),
      });
    const selected = plan.targets.find((t) => t.id === action.source);
    if (
      !direct ||
      !selected ||
      (action.type !== "advance_card" && action.type !== "score_agenda")
    )
      return this.cancel(version, "changed");
    if (order && order.first === selected.id) {
      const follow = plan.targets.find((t) => t.id === order.second);
      if (!follow) throw Error("corp_continuation:missing_second");
      plan.follow = follow;
    }
    if (action.type === "advance_card") {
      plan.targets = [selected];
      this.trial.capture({ version, reason: "advanced" });
    } else {
      this.plan = plan.follow
        ? { match: plan.match, turn: plan.turn + 2, targets: [plan.follow] }
        : undefined;
      this.trial.capture({ version, reason: "scored" });
    }
  }
}
