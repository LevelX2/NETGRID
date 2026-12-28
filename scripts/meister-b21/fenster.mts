import assert from "node:assert/strict";
import {
  rankCorpPlans,
  type Price,
} from "../../packages/ai/src/simulation/corp-plan-ranking";
import { instrument, type Compete } from "../meister-gegenwege/instrument.mts";
import { settings, type Start } from "../meister-c3/development.mts";
import {
  assertAiInputIsSideSafe,
  maestroPlanCompetition,
  type CorpStrategyBatch,
} from "../../packages/ai/src/simulation";
import {
  decisionControl,
  recordCommand,
} from "../lib/corp-decision-control.mts";
import { hash } from "../corp-paired-decks.mts";

// H already prices the same agenda in HQ and installed. Is the future
// install click decisive when it does not buy an earlier scoring window?
export function equalWindow(
  rows: Price[],
  reference: number,
  selected: number,
) {
  const prior = rows.find((p) => p.index === reference),
    win = rows.find((p) => p.index === selected);
  const hold = prior?.hold,
    schedule = win?.schedule;
  if (
    !prior ||
    !win ||
    !hold?.counted ||
    !schedule ||
    rows.length !== 2 ||
    hold.window !== "second" ||
    schedule.kind !== "second" ||
    hold.points !== schedule.points ||
    hold.advance !== schedule.advance ||
    hold.funding !== 0 ||
    schedule.shortfall !== 0 ||
    schedule.funding !== 0 ||
    hold.access !== 0 ||
    schedule.access !== 0 ||
    win.protected !== true ||
    rows.some(
      (p) =>
        p.attack.terminal || p.attack.exposure !== 0 || p.attack.maximum !== 0,
    ) ||
    !(hold.installCost > 0) ||
    win.total - prior.total !== hold.installCost ||
    win.components.timing - prior.components.timing !== hold.installCost ||
    Object.entries(prior.components).some(
      ([k, v]) =>
        k !== "timing" && v !== win.components[k as keyof Price["components"]],
    )
  )
    return;
  const adjusted = rows.map((p) =>
    p === prior
      ? {
          ...p,
          total: p.total + hold.installCost,
          components: {
            ...p.components,
            timing: p.components.timing + hold.installCost,
          },
        }
      : p,
  );
  const order = rankCorpPlans(adjusted, reference);
  if (order.reason === "tie" && order.leaders.includes(reference)) return order;
}

function comparison(args: Parameters<Compete>, result: ReturnType<Compete>) {
  const [{ input }, entries, , reference, , , { central, transfer }] = args;
  const r = result.receipt;
  if (
    central ||
    transfer ||
    input.playerView.own.clicks !== 1 ||
    r.basis !== "agenda" ||
    r.reason !== "change" ||
    !r.rows ||
    r.leaders.length !== 1 ||
    r.hidden?.length ||
    entries.length !== 2
  )
    return;
  const selected = r.leaders[0]!,
    old = entries[reference]!,
    best = entries[selected]!;
  const action = (i: number) =>
    input.legalActions.find((a) => a.actionId === entries[i]!.binding.action);
  if (
    action(reference)?.type !== "gain_credit" ||
    action(selected)?.type !== "install_card" ||
    best.option.provider !== "score" ||
    old.option.provider !== "economy" ||
    !old.binding.need ||
    old.binding.site !== best.binding.site ||
    !best.binding.site ||
    old.binding.root === best.binding.root
  )
    return;
  const order = equalWindow(r.rows, reference, selected);
  if (!order) return;
  return {
    index: input.actionNumber,
    version: input.playerView.stateVersion,
    reference,
    selected,
    bindings: entries.map((e) => e.binding),
    before: r.rows,
    order,
    view: hash(input.playerView),
    legal: hash(input.legalActions),
  };
}

export type Mode = "standard" | "maestro" | "trial";
export function play(start: Start, mode: Mode) {
  const commands: ReturnType<typeof recordCommand>[] = [],
    batches: CorpStrategyBatch[] = [];
  const hits: NonNullable<ReturnType<typeof comparison>>[] = [];
  const { simulateAiGame } = instrument((native) => (...args) => {
    const result = native(...args);
    const hit = comparison(args, result);
    if (hit) {
      hits.push(hit);
      if (mode === "trial") Object.assign(result.receipt, hit.order);
    }
    return result;
  });
  const began = performance.now();
  const game = simulateAiGame({
    ...settings(start),
    ...(mode === "standard" ? {} : { corpOrderTrial: maestroPlanCompetition }),
    corpStrategyCapture(b) {
      batches.push(b);
    },
    diagnosticAppliedActionCapture(c) {
      assert(
        assertAiInputIsSideSafe(c.input) &&
          !c.decision.fallbackUsed &&
          !c.decision.timeoutUsed,
      );
      assert.equal(c.actionIndex, commands.length);
      assert(
        c.input.legalActions.some((a) => a.actionId === c.legalAction.actionId),
      );
      commands.push(recordCommand(c));
    },
  });
  const elapsed = performance.now() - began;
  assert.equal(game.replayOk, true);
  assert.deepEqual(game.errors, []);
  assert.equal(game.actions, commands.length);
  assert.equal(commands.at(-1)?.stateHashAfter, game.finalStateHash);
  assert.equal(batches.length, 1);
  const batch = batches[0]!,
    audit = decisionControl(batch, commands);
  for (const hit of hits) {
    const window = batch.windows.find((w) => w.index === hit.index);
    const choice = window?.domain?.search.strategicChoice;
    assert(
      window?.kind === "plan" &&
        choice &&
        !choice.block &&
        !choice.centralDefense &&
        !choice.hqTransfer,
    );
    const slot = mode === "trial" ? hit.reference : hit.selected;
    assert.equal(choice.selected, slot);
    assert.equal(choice.reference, hit.reference);
    assert.equal(choice.version, hit.version);
    assert.equal(
      choice.competition?.reason,
      mode === "trial" ? "tie" : "change",
    );
    const bound = hit.bindings[slot]!,
      step = audit.windows.find((w) => w.index === hit.index)!;
    assert.equal(step.executed.action, bound.action);
    assert.equal(step.resolution.kind, "plan");
    assert.equal(step.resolution.continuation, false);
    assert.equal(step.resolution.candidateId, bound.candidate);
    assert.equal(step.resolution.planId, bound.plan);
    assert.equal(step.root, bound.root);
    assert.equal(step.need, bound.need);
  }
  if (mode === "standard") assert.equal(hits.length, 0);
  return {
    start,
    mode,
    hits,
    audit,
    result: {
      actions: game.actions,
      winner: game.winner,
      points: game.finalAgendaPoints,
      kind: game.terminationKind,
      replay: game.replayOk,
      final: game.finalStateHash,
      elapsed,
    },
  };
}

export function paired(h: ReturnType<typeof play>, t: ReturnType<typeof play>) {
  assert.equal(h.mode, "maestro");
  assert.equal(t.mode, "trial");
  assert.deepEqual(h.start, t.start);
  assert.deepEqual(h.hits[0], t.hits[0]);
  const index = h.hits[0]?.index;
  if (index === undefined) {
    assert.deepEqual(h.audit, t.audit);
    assert.equal(h.result.final, t.result.final);
  } else {
    assert.deepEqual(
      h.audit.steps.slice(0, index),
      t.audit.steps.slice(0, index),
    );
    assert.notEqual(h.audit.steps[index], t.audit.steps[index]);
    const input = (x: typeof h) =>
      x.audit.windows.find((w) => w.index === index)!.executed.input;
    assert.equal(input(h), input(t));
  }
  return index ?? null;
}
