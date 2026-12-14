import { canonicalTurnPlanningSerialize as canonical } from "../plans/turn-planning-contracts";
import type { CorpStrategyBatch } from "./corp-strategy-recorder";

type Trace = { batch: CorpStrategyBatch; hashes: readonly string[] };

// Retrospective only. Include zero-click actions and repeated receipts.
// Full state hashes bind the prefix even across decisions outside Corp main.
function turn({ batch, hashes }: Trace, index: number) {
  const { windows, study } = batch;
  const start = windows.findIndex((w) => w.index === index);
  const first = windows[start];
  if (
    !first ||
    study.termination === "runtime_failure" ||
    windows.length !== study.agendaWindows.length ||
    hashes.at(-1) !== study.finalStateHash
  )
    throw Error("corp_sequence:trace");
  const serial = first.features.turnSerial;
  const actions = [];
  for (let i = start; i < windows.length; i++) {
    const w = windows[i]!;
    if (w.features.turnSerial !== serial) break;
    const a = study.agendaWindows[i];
    const h = w.comparison?.winner;
    if (
      !a ||
      a.actionIndex !== w.index ||
      a.turnSerial !== serial ||
      a.stateVersion !== w.before.stateVersion ||
      hashes[w.index] !== a.stateHashAfter ||
      (i > start && windows[i - 1]!.index >= w.index) ||
      (h &&
        (a.resolution.kind !== "plan" ||
          a.resolution.actionId !== h.actionId ||
          (a.selection === "direct" && a.actionId !== h.actionId) ||
          a.resolution.candidateId !== h.candidate))
    )
      throw Error("corp_sequence:binding");
    const step = w.domain?.resources.steps.find(
      (s) => s.actionId === a.actionId,
    );
    if (
      (a.actionType === "install_card" && !step) ||
      (step && (step.version !== a.stateVersion || step.type !== a.actionType))
    )
      throw Error("corp_sequence:step");
    const f = w.features;
    actions.push({
      index: w.index,
      turn: serial,
      action: a.actionId,
      type: a.actionType,
      source: step?.source ?? null,
      fort: step?.fort ?? null,
      module: h?.module ?? null,
      project: h?.rootKey ?? null,
      need: h?.need ?? null,
      funding: h?.fundingOrder?.kind ?? null,
      before: {
        credits: f.corpCredits,
        clicks: f.clicks,
        hq: f.hqCards,
        rd: f.rdCards,
      },
    });
  }
  if (actions.at(-1)?.type !== "end_turn")
    throw Error("corp_sequence:incomplete_turn");
  return actions;
}

export function compareCorpProjectTurns(
  left: Trace,
  right: Trace,
  index: number,
) {
  if (
    !Number.isSafeInteger(index) ||
    index < 0 ||
    left.batch.study.matchId !== right.batch.study.matchId ||
    canonical(left.batch.study.source) !==
      canonical(right.batch.study.source) ||
    left.hashes.length <= index ||
    right.hashes.length <= index ||
    left.hashes
      .slice(0, index)
      .some((hash, i) => !hash || hash !== right.hashes[i])
  )
    throw Error("corp_sequence:prefix");
  const a = turn(left, index),
    b = turn(right, index);
  if (
    canonical(a[0]!.before) !== canonical(b[0]!.before) ||
    a[0]!.turn !== b[0]!.turn
  )
    throw Error("corp_sequence:position");
  const remaining = new Set(b);
  const unmatched = [];
  const displaced = [];
  const changes = [];
  for (const x of a) {
    // Pair identical jobs first, then the same action for another parent.
    const same = [...remaining].filter((y) => y.action === x.action);
    const exact = same.find(
      (y) =>
        y.project === x.project &&
        y.need === x.need &&
        y.module === x.module &&
        y.funding === x.funding,
    );
    if (exact) remaining.delete(exact);
    else unmatched.push(x);
  }
  for (const x of unmatched) {
    const match = [...remaining].find((y) => y.action === x.action);
    if (!match) {
      displaced.push(x);
      continue;
    }
    remaining.delete(match);
    changes.push({ from: x.index, to: match.index });
  }
  const retargeted = [];
  const removed = [];
  for (const x of displaced) {
    const y =
      x.type === "install_card" && x.source
        ? [...remaining].find(
            (y) =>
              y.type === x.type &&
              x.source === y.source &&
              x.fort &&
              y.fort &&
              x.fort !== y.fort,
          )
        : undefined;
    if (!y) {
      removed.push(x);
      continue;
    }
    remaining.delete(y);
    retargeted.push({ from: x.index, to: y.index });
  }
  return {
    index,
    left: a,
    right: b,
    removed,
    added: [...remaining],
    changedPurpose: changes,
    retargeted,
    sameActionBag: displaced.length === 0 && remaining.size === 0,
    sameActionOrder:
      a.length === b.length && a.every((x, i) => x.action === b[i]?.action),
    end: { left: a.at(-1)!.before, right: b.at(-1)!.before },
  };
}
