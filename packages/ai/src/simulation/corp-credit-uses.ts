import type { CorpOfferDomain } from "./corp-plan-offer-contract";
import type { CorpAgendaWindow } from "./corp-agenda-recorder";
import type { CorpPositionFeatures } from "./corp-position-features";

type Frame = {
  index: number;
  features: CorpPositionFeatures;
  domain: CorpOfferDomain | null;
};
type Head = CorpOfferDomain["search"]["heads"][number];

// Join by the executor AND its actual parent Need. The Defense portfolio
// can have several requests for one action, even for one physical ICE.
function purpose(d: CorpOfferDomain, h: Head) {
  const plans = d.admission.plans.filter((p) => p.plan === h.plan);
  const plan = plans[0];
  if (
    plans.length !== 1 ||
    !plan ||
    plan.module !== h.module ||
    plan.parent !== h.parent ||
    plan.need !== h.need
  )
    throw Error("corp_credit:executor_binding");
  const signals = d.resources.admittedIncome.filter(
    (n) =>
      n.id === plan.key &&
      n.actions.includes(h.actionId) &&
      (n.parent?.plan ?? null) === h.parent &&
      (n.parent?.need ?? null) === h.need,
  );
  const n = signals[0];
  if (
    signals.length !== 1 ||
    !n ||
    (n.kind === "parent_funding") !== !!n.parent ||
    (n.parent
      ? n.parent.module !== h.root || n.parent.plan !== h.rootPlan
      : h.root !== h.module || h.rootPlan !== h.plan)
  )
    throw Error("corp_credit:purpose_binding");
  return {
    candidate: h.candidate,
    plan: h.plan,
    funding: n.id,
    parent: n.parent,
    owner: h.root,
    priority: h.priority,
    kind: n.kind,
    residual: n.residual,
    fort: n.fort,
    ice: n.reserveIce,
    agenda: n.agenda,
    target: n.target,
    gap: n.gap,
    deadline: n.deadline,
    restricted: n.restricted,
    line: h.economyLine ?? null,
  };
}

function pool(frame: Frame) {
  const f = frame.features;
  return {
    credits: f.corpCredits,
    restricted: f.installRezOnlyCredits,
    clicks: f.clicks,
  };
}

// Only adjacent confirmed main actions measure a change in the pool.
// Do not bridge a choice, an opponent turn or the simulation limit.
function adjacent(
  frames: readonly Frame[],
  actions: readonly CorpAgendaWindow[],
  i: number,
) {
  const a = actions[i]!,
    b = actions[i + 1];
  if (
    !b ||
    b.actionIndex !== a.actionIndex + 1 ||
    b.turnSerial !== a.turnSerial
  )
    return null;
  const next = frames[i + 1];
  if (
    !next ||
    b.actionIndex !== next.index ||
    b.stateVersion !== a.stateVersion + 1 ||
    b.turnSerial !== next.features.turnSerial
  )
    throw Error("corp_credit:adjacency");
  return next;
}

// Private post-execution record. A purpose describes why the click won,
// not an earmark on fungible credits or proof that the goal was achieved.
export function traceCorpCreditUses(
  frames: readonly Frame[],
  actions: readonly CorpAgendaWindow[],
) {
  if (frames.length !== actions.length) throw Error("corp_credit:sequence");
  return actions.flatMap((a, i) => {
    if (
      a.actionType !== "gain_credit" ||
      a.selection !== "direct" ||
      a.resolution.kind !== "plan"
    )
      return [];
    const frame = frames[i]!,
      d = frame.domain;
    const applied = a.resolution;
    if (
      !d ||
      frame.index !== a.actionIndex ||
      a.turnSerial !== frame.features.turnSerial ||
      a.stateVersion !== d.resources.allocation.version ||
      a.actionIndex !== d.resources.allocation.index ||
      applied.actionId !== a.actionId ||
      applied.stateVersion !== a.stateVersion
    )
      throw Error("corp_credit:window_binding");
    const winner = d.search.heads.find(
      (h) => h.candidate === applied.candidateId,
    );
    if (
      !winner ||
      winner.actionId !== a.actionId ||
      winner.plan !== applied.planId ||
      winner.step !== applied.stepId
    )
      throw Error("corp_credit:winner_binding");
    if (winner.module !== "corp.economy") return [];
    const step = d.resources.steps.find((s) => s.actionId === a.actionId);
    if (!step || step.type !== a.actionType || step.version !== a.stateVersion)
      throw Error("corp_credit:action_binding");
    if (step.source !== "basic_action") return [];
    const uses = d.search.heads
      .filter((h) => h.module === winner.module && h.actionId === a.actionId)
      .map((h) => purpose(d, h));
    const next = adjacent(frames, actions, i);
    const after = next && adjacent(frames, actions, i + 1);
    const b = next && actions[i + 1]!;
    const following =
      b && next?.domain?.resources.steps.find((s) => s.actionId === b.actionId);
    if (
      b &&
      next?.domain &&
      (!following ||
        following.version !== b.stateVersion ||
        following.type !== b.actionType)
    )
      throw Error("corp_credit:next_binding");
    const r = b?.resolution;
    return [
      {
        index: a.actionIndex,
        version: a.stateVersion,
        actionId: a.actionId,
        uses,
        searched: d.search.selected,
        applied: applied.candidateId,
        before: pool(frame),
        after: next && pool(next),
        next: b && {
          index: b.actionIndex,
          type: b.actionType,
          actionId: b.actionId,
          source: following?.source ?? null,
          fort: following?.fort ?? null,
          resolution:
            r?.kind === "plan" && b.selection === "direct"
              ? {
                  plan: r.planId,
                  candidate: r.candidateId,
                  continuation: r.continuation,
                  replan: r.replan ?? null,
                }
              : null,
          after: after && pool(after),
        },
      },
    ];
  });
}
