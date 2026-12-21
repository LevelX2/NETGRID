import type { CorpAgendaWindow } from "./corp-agenda-recorder";
import type { CorpOfferDomain } from "./corp-plan-offer-contract";
import type { corpAllocationRequests } from "./corp-allocation-requests";
import type { inspectIceCompetition } from "./corp-ice-competition";
import { observeAllocationValues } from "./corp-allocation-shadow";

type Request = ReturnType<typeof corpAllocationRequests>[number];
type Competition = ReturnType<typeof inspectIceCompetition>;

// No hindsight in the evaluation. Join later search, retention and
// execution only for the private audit. Never treat a missing second head
// as evidence that the first head was a better strategic decision.
export function auditAllocation(
  request: Request,
  domain: CorpOfferDomain,
  window: CorpAgendaWindow,
  comparison: Competition,
) {
  const { binding: b, input } = request;
  const { allocation, steps } = domain.resources;
  const score = allocation.scores.find(
    (s) =>
      s.project === b.project &&
      s.need === b.need &&
      s.fort === b.fort &&
      s.action === b.scoreAction &&
      s.ice === b.ice,
  );
  const center = allocation.centers.find(
    (z) =>
      z.ice === b.ice &&
      z.action === b.centralAction &&
      z.fort === input.central.fort,
  );
  if (
    !score ||
    !center?.facts ||
    score.facts !== input.score ||
    center.facts !== input.central ||
    b.version !== window.stateVersion ||
    b.index !== window.actionIndex ||
    b.version !== allocation.version ||
    b.index !== allocation.index ||
    b.centralAction === b.scoreAction ||
    window.resolution.kind !== "plan" ||
    window.resolution.stateVersion !== b.version ||
    window.resolution.candidateId !== comparison.winner.candidate ||
    window.resolution.actionId !== comparison.winner.actionId ||
    (window.selection === "direct" &&
      window.actionId !== window.resolution.actionId)
  )
    throw Error("corp_allocation:audit_binding");
  for (const [actionId, fort, q] of [
    [b.centralAction, center.fort, center.facts],
    [b.scoreAction, b.fort, score.facts],
  ] as const) {
    const step = steps.find((s) => s.actionId === actionId);
    if (
      !step ||
      step.source !== b.ice ||
      step.fort !== fort ||
      step.placement !== "ice" ||
      step.version !== b.version ||
      step.cost?.credits !== q.installCredits ||
      step.cost.clicks !== q.installClicks
    )
      throw Error("corp_allocation:step_binding");
  }
  const pair = comparison.pairs.find(
    (p) =>
      p.centralAction === b.centralAction &&
      p.remoteAction === b.scoreAction &&
      p.project === b.project &&
      p.need === b.need &&
      p.ice === b.ice,
  );
  const { winner } = comparison;
  const alternative =
    allocation.scores.some(
      (s) => s.ice !== b.ice && s.project === b.project && s.need === b.need,
    ) ||
    domain.defense.some(
      (r) =>
        r.purpose === "central" &&
        r.fort === center.fort &&
        r.ice !== b.ice &&
        r.funded &&
        r.preserves &&
        r.effect !== "no_progress" &&
        r.disposition !== "funding_only",
    );
  const values = observeAllocationValues(input);
  const decision = domain.band.decision;
  if (
    decision &&
    (decision.version !== b.version ||
      decision.kind !== domain.band.kind ||
      (decision.kind === "score" &&
        (decision.project !== domain.band.project ||
          decision.need !== domain.band.need ||
          !domain.band.actions.includes(decision.scoreAction))))
  )
    throw Error("corp_allocation:decision_binding");
  const conflict =
    decision?.project === b.project &&
    decision.need === b.need &&
    decision.scoreAction === b.scoreAction
      ? decision
      : undefined;
  const rivalPriority = conflict?.actions.includes(b.centralAction)
    ? conflict.defense
    : null;
  const priority = ["P0", "P1", "P2", "P3"].includes(winner.priority);
  const committed = window.resolution.continuation || window.retained;
  const randomized = window.selection !== "direct";
  const reason = () => {
    if (randomized) return "randomized";
    if (committed) return "committed";
    if (priority) return "higher_priority";
    if (
      conflict?.centrals.some(
        (z) =>
          z.action === b.centralAction &&
          z.ice === b.ice &&
          z.fort === center.fort,
      ) &&
      !rivalPriority
    )
      return "central_preselection";
    if (rivalPriority && conflict?.reason === "funded_opening")
      return "funded_opening";
    if (rivalPriority) return "defense_priority";
    if (alternative) return "alternative_ice";
    if (!domain.resources.selected.some((s) => s.project === b.project))
      return "score_request_removed";
    if (!pair) return "missing_route";
    if (pair.reason !== "comparable" && pair.reason !== "protection_first")
      return pair.reason;
    if (!values.proposed) return "missing_cost";
    if (input.tools.ice.inHand > 1) return "scarcity_unproved";
    // The agenda must still be pursued at the same site, and the two
    // budgets must both support the promised step at the current deadline.
    if (
      !domain.final.some(
        (p) =>
          p.project === b.project &&
          p.fort === b.fort &&
          p.protection?.id === b.need,
      )
    )
      return "project_lost";
    if (
      input.score.clicksLeft < input.score.reserveClicks ||
      input.score.creditsLeft < input.score.reserveCredits
    )
      return "reserve_shortfall";
    return "free";
  };
  return {
    binding: b,
    values,
    reason: reason(),
    pair: pair?.reason ?? null,
    priority,
    rivalPriority,
    committed,
    randomized,
    alternative,
    selected: domain.search.selected,
    applied: winner.candidate,
    plan: winner.plan,
    action: window.actionId,
    chosen:
      pair?.chosen ??
      (randomized
        ? "randomized"
        : window.actionId === b.centralAction
          ? "central"
          : window.actionId === b.scoreAction && winner.rootKey === b.project
            ? "score"
            : "other"),
    replan: window.resolution.replan ?? null,
  };
}

type Frame = {
  index: number;
  changes: string[];
  domain: CorpOfferDomain | null;
  comparison: Competition | null;
  allocationRequests: Request[];
};

export function traceAllocationOrders(
  frames: Frame[],
  windows: CorpAgendaWindow[],
) {
  if (frames.length !== windows.length) throw Error("corp_allocation:sequence");
  return frames.flatMap((f, i) => {
    const current = windows[i]!;
    if (
      current.actionIndex !== f.index ||
      (i > 0 && frames[i - 1]!.index >= f.index)
    )
      throw Error("corp_allocation:sequence");
    return f.allocationRequests.map((request) => {
      if (!f.domain || !f.comparison)
        throw Error("corp_allocation:missing_plan");
      const audit = auditAllocation(request, f.domain, current, f.comparison);
      const project = f.domain.final.find(
        (p) => p.project === request.binding.project,
      );
      const agenda = project?.agenda;
      const follow = [];
      let nextTurn: number | undefined;
      let end = "incomplete";
      let scoredAt: number | null = null;
      let horizonComplete = false;
      for (let j = i; j < frames.length; j++) {
        const w = windows[j]!,
          frame = frames[j]!;
        if (w.turnSerial !== current.turnSerial) nextTurn ??= w.turnSerial;
        if (nextTurn !== undefined && nextTurn !== w.turnSerial) break;
        const step = frame.domain?.resources.steps.find(
          (s) => s.actionId === w.actionId,
        );
        const plan = w.resolution.kind === "plan" ? w.resolution : null;
        if (
          step &&
          (step.version !== w.stateVersion || step.type !== w.actionType)
        )
          throw Error("corp_allocation:follow_binding");
        follow.push({
          index: w.actionIndex,
          turn: w.turnSerial,
          action: w.actionId,
          type: w.actionType,
          source: step?.source ?? null,
          fort: step?.fort ?? null,
          candidate: plan?.candidateId ?? null,
          continuation: plan?.continuation ?? null,
          replan: plan?.replan ?? null,
          changes: frame.changes,
        });
        if (
          agenda &&
          step?.source === agenda &&
          w.actionType === "score_agenda"
        ) {
          scoredAt = w.actionIndex;
          if (end === "incomplete") end = "scored";
        }
        // Keep the observed outcome separate from the duration of a
        // commitment. A replan can continue to pursue the same agenda.
        if (nextTurn !== undefined && w.actionType === "end_turn")
          horizonComplete = true;
        if (end !== "incomplete") continue;
        if (
          j > i &&
          frame.changes.some((c) =>
            [
              "observed_pressure",
              "visible_rig",
              "runner_credits",
              "score",
            ].includes(c),
          )
        ) {
          end = "new_information";
          continue;
        }
        if (j > i && plan?.replan) {
          end = "replanned";
          continue;
        }
        if (
          j > i &&
          frame.comparison &&
          ["P0", "P1", "P2", "P3"].includes(frame.comparison.winner.priority) &&
          frame.comparison.winner.rootKey !== request.binding.project
        ) {
          end = "urgent";
          continue;
        }
        if (nextTurn !== undefined && w.actionType === "end_turn") {
          end = "expired";
          break;
        }
      }
      return {
        ...audit,
        agenda: agenda ?? null,
        follow,
        end,
        scoredAt,
        horizonComplete,
        confirmed:
          audit.reason === "free" &&
          end !== "incomplete" &&
          (scoredAt !== null || horizonComplete),
      };
    });
  });
}
