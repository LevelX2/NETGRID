import type { AiDecisionInput } from "@netgrid/shared";
import type { CorpScoreProjectSignal } from "./corp-score-contracts";
import {
  currentTarget,
  fundedCloseout,
  heldWithoutPayment,
  heldInWindow,
  type ScoreReview,
} from "./corp-score-continuation";
import {
  searchDeterministicRemainderTurnPlans,
  type TurnRemainderSearchLine,
  type TurnRemainderSearchOffer,
} from "./turn-remainder-search";
import type { TurnPlanningHeadCandidate } from "./turn-planning-contracts";
import type { ProjectedDecisionFrame } from "./turn-projection";
import {
  priceRdPointWindow,
  priceRdInstall,
} from "../corp/defense/rd-point-window";
import { scoringTurns } from "../corp/score/score-funding-windows";

// Conditional experiment. A win at the horizon counts +1, a loss -1 and
// an unfinished position 0. Keep exact counts even at the break-even point.
export function compareRdOutcomes(
  { sufficient, combinations }: { sufficient: bigint; combinations: bigint },
  finish: boolean,
  stop: boolean,
) {
  if (sufficient < 0n || combinations < 1n || sufficient > combinations)
    throw Error("corp_continuation:rd_counts");
  const margin =
    (finish ? combinations - sufficient : 0n) - (stop ? sufficient : 0n);
  const selected = margin > 0n ? "score" : margin < 0n ? "ice" : "reference";
  return { margin, selected } as const;
}

export function compareRdScore({
  review,
  input,
  base,
  offers,
  entryFrame,
  projects,
  eligible,
  exact,
  retained,
}: {
  review: ScoreReview;
  input: AiDecisionInput;
  base: TurnRemainderSearchLine;
  offers: readonly TurnRemainderSearchOffer[];
  entryFrame: ProjectedDecisionFrame;
  projects: readonly CorpScoreProjectSignal[];
  eligible: readonly TurnPlanningHeadCandidate[];
  exact: (head: TurnPlanningHeadCandidate) => boolean;
  retained: boolean;
}): TurnRemainderSearchLine | undefined {
  const v = input.playerView;
  if (
    !review.rd ||
    input.side !== "corp" ||
    review.decisionId !== input.decisionId ||
    review.version !== v.stateVersion ||
    v.timingPoint !== "corp_action.main" ||
    v.pendingChoice
  )
    throw Error("corp_continuation:rd_decision");
  delete review.comparison;
  delete review.expectedActionId;
  const skip = (reason: NonNullable<ScoreReview["reason"]>) => {
    review.reason = reason;
    return undefined;
  };
  if (retained) return skip("retained");
  const incumbent = eligible.find(
    (h) => h.candidateId === base.steps[0]?.candidateId,
  );
  const action = (h: TurnPlanningHeadCandidate) =>
    input.legalActions.find((a) => a.actionId === h.currentBinding.actionId);
  const urgent = eligible.filter((h) => h.priorityClass === "P2");
  const guards = urgent.filter((h) => {
    const a = action(h);
    return (
      h.moduleId === "corp.defend_servers" &&
      h.rootPlanModuleId === h.moduleId &&
      h.rootPlanInstanceId === h.executorPlanInstanceId &&
      a?.type === "install_card" &&
      a.payload?.placement === "ice" &&
      a.payload.serverId === "rd"
    );
  });
  const starts = eligible.filter(
    (h) =>
      exact(h) &&
      (h.priorityClass === "P2" || h.priorityClass === "P3") &&
      action(h)?.type === "advance_card",
  );
  if (
    eligible.some((h) => h.priorityClass === "P1") ||
    projects.some((p) => p.feasible && p.terminalScore && p.sameTurnCloseout)
  )
    return skip("immediate");
  const guard = guards[0];
  if (
    !incumbent ||
    !guard ||
    guards.length !== 1 ||
    starts.length < 1 ||
    starts.length > 2 ||
    (incumbent !== guard && !starts.includes(incumbent)) ||
    urgent.some((h) => h !== guard && !starts.includes(h))
  )
    return skip("priority");
  const future = v.own.corpFutureFlexibleClicks?.[0],
    draws = scoringTurns(v);
  if (
    !future ||
    !draws ||
    v.own.corpEndTurnCreditObligation ||
    v.own.installRezOnlyCredits
  )
    return skip("not_comparable");
  const window = priceRdPointWindow(input);
  if (!window) return skip("not_comparable");
  if (window.sufficient === 0n) return skip("ordinary");

  // Compete only for the two generic priority tie-breaks. Other dependencies,
  // credit obligations, witnesses and Engine projections remain binding.
  function check(h: TurnPlanningHeadCandidate) {
    const matches = offers.filter((o) => o.head === h);
    const offer = matches[0];
    const priority = offer?.priorityCoverage;
    if (
      !offer ||
      matches.length !== 1 ||
      !priority ||
      !priority.requiredObligationIds.includes("priority-band:P2") ||
      [
        ...priority.requiredObligationIds,
        ...priority.violatedObligationIds,
        ...priority.deferredObligationIds,
      ].some(
        (id) =>
          id !== "priority-band:P2" && id !== "urgent-exact-score-owner:P2",
      ) ||
      ((offer.rootEligible === false || offer.dependencyCandidateIds?.length) &&
        !(
          h.priorityClass === "P3" &&
          offer.rootEligible === false &&
          offer.dependencyCandidateIds?.length === 1 &&
          offer.dependencyCandidateIds[0] === guard?.candidateId
        ))
    )
      return;
    const comparison = "rd-score-window";
    const search = searchDeterministicRemainderTurnPlans({
      entryFrame,
      offers: [
        {
          ...offer,
          rootEligible: true,
          dependencyCandidateIds: [],
          obligationSignature: comparison,
          priorityCoverage: {
            requiredObligationIds: [comparison],
            satisfiedObligationIds: [comparison],
            violatedObligationIds: [],
            deferredObligationIds: [],
          },
        },
      ],
      budget: { maximumDepth: 1 },
    });
    return search.lines.find(
      (l) =>
        l.lineId === search.selectedLineId &&
        l.steps[0]?.candidateId === h.candidateId,
    );
  }
  const ice = check(guard);
  const closeouts = starts.flatMap((h) => {
    const line = check(h);
    const score = line && fundedCloseout(input, line, h, projects);
    return score ? [score] : [];
  });
  const first = closeouts[0];
  if (!ice || !first || closeouts.length !== starts.length)
    return skip("not_comparable");
  const installation = action(guard);
  const defense = installation && priceRdInstall(input, installation);
  if (!defense) return skip("not_comparable");
  // A second agenda can cease to be a current-turn offer after the first
  // counter. Reprice the actual installed target for next turn instead of
  // mistaking the missing offer for a lost finish.
  const installed = v.servers.flatMap((s) =>
    s.root.flatMap((c) =>
      c.known && c.type === "agenda"
        ? [{ target: { id: c.instanceId, site: s.id }, points: c.agendaPoints }]
        : [],
    ),
  );
  if (installed.length < closeouts.length || installed.length > 2)
    return skip("not_comparable");
  const other = closeouts[1];
  let now = first;
  if (other) {
    const firstFundsBoth = first.cash >= other.cost;
    const otherFundsBoth = other.cash >= first.cost;
    if (other.target.id === first.target.id || firstFundsBoth === otherFundsBoth)
      return skip("unfunded");
    if (otherFundsBoth) now = other;
  }
  const later = installed.find((o) => o.target.id !== now.target.id);
  if (later) {
    const quote = currentTarget(input, later.target);
    if (
      !quote ||
      !later.points ||
      now.points + later.points + v.own.agendaPoints < v.agendaPointsToWin ||
      quote.remainingAdvancementCounters !== future ||
      now.cash < quote.remainingAdvancementCounters
    )
      return skip("unfunded");
    if (!heldWithoutPayment(input, later.target)) return skip("protection");
  }
  const remote = installed.every((o) =>
    heldInWindow(input, o.target, defense.board),
  );
  // After paying the full rez one counter remains. Basic income may fund it
  // next turn; one click must still be free to place that counter.
  const due = Math.max(0, 1 - defense.cash);
  const onTime =
    due === 0 ||
    (future > due + (v.own.corpCreditGainDebt ?? 0) &&
      input.legalActions.some(
        (a) =>
          a.type === "gain_credit" &&
          a.source === "basic_action" &&
          a.payload?.gainCreditsAmount === 1,
      ));
  const stop = defense.stop && remote && onTime;
  const finish = !!later;
  const { margin, selected } = compareRdOutcomes(window, finish, stop);
  review.reason = "rd_window";
  review.comparison = {
    selected,
    stop: defense.stop,
    remote,
    finish,
    onTime,
    install: defense.install,
    rez: defense.rez,
    sufficient: String(window.sufficient),
    combinations: String(window.combinations),
    margin: String(margin),
  };
  if (!review.apply || selected === "reference") return;
  const chosen = selected === "ice" ? ice : now.line;
  if (chosen.steps[0]?.candidateId === incumbent.candidateId) return;
  const binding = chosen.steps[0]?.currentBinding;
  if (!binding) throw Error("corp_continuation:rd_step");
  review.expectedActionId = binding.actionId;
  return chosen;
}
