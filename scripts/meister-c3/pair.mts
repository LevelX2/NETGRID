import assert from "node:assert/strict";
import { mkdirSync } from "node:fs";
import {
  simulateAiGame,
  assertAiInputIsSideSafe,
  maestroPlanCompetition,
  type CorpStrategyBatch,
} from "../../packages/ai/src/simulation";
import { createSimulationInputBuilder } from "../../packages/ai/src/runtime/ai-decision-input";
import { assessCorpAgendaWindowRisk } from "../../packages/ai/src/corp/defense/corp-agenda-window-risk";
import {
  corpGeneralCredits,
  currentCorpCreditObligation,
} from "../../packages/ai/src/plans/corp-credit-obligation";
import {
  decisionControl,
  recordCommand,
} from "../lib/corp-decision-control.mts";
import { hash } from "../corp-paired-decks.mts";
import {
  manifest,
  settings,
  root,
  file,
  read,
  save,
  type screen,
} from "./development.mts";

type Evidence = ReturnType<typeof screen>;
type Change = Evidence["changes"][number];

function follow(base: Evidence, change: Change, skip: boolean) {
  const k = change.index;
  assert(k > 0);
  const config = settings(base.start);
  const inputFor = createSimulationInputBuilder(config.deckSnapshots);
  const order: typeof maestroPlanCompetition & { actionIndex?: number } = {
    ...maestroPlanCompetition,
  };
  const commands: ReturnType<typeof recordCommand>[] = [];
  const batches: CorpStrategyBatch[] = [];
  let origin: number | undefined;
  const events: unknown[] = [],
    closures: unknown[] = [];
  let firstRunner: unknown = null;
  let hq: string[] = [];
  const chosen = skip ? change.previous : change.picked;
  const result = simulateAiGame({
    ...config,
    corpOrderTrial: order,
    corpStrategyCapture(b) {
      batches.push(b);
    },
    diagnosticAppliedActionCapture(d) {
      const i = d.actionIndex,
        a = d.stateBefore,
        b = d.stateAfter,
        v = d.input.playerView;
      assert(
        assertAiInputIsSideSafe(d.input) &&
          !d.decision.fallbackUsed &&
          !d.decision.timeoutUsed,
      );
      const r = recordCommand(d);
      assert.equal(i, commands.length);
      assert(d.input.legalActions.some((x) => x.actionId === r.action));
      commands.push(r);
      if (i < k) assert.equal(hash(r), base.audit.steps[i], "prefix " + i);
      // Disable the additional comparison only for this one preselected index.
      // Nothing from the subsequent observations is returned to the actors.
      if (skip && i === k - 1) order.actionIndex = k + 1;
      if (i === k) {
        if (skip) delete order.actionIndex;
        assert.equal(
          r.input,
          base.audit.windows.find((w) => w.index === k)!.executed.input,
        );
        assert.equal(r.action, chosen.binding.action);
        assert.equal(r.type, chosen.first);
        assert.equal(d.side, "corp");
        origin = v.turnSerial;
        assert(typeof origin === "number");
        hq = [...a.corp.hq];
      }
      if (origin === undefined) return;
      const turn = v.turnSerial;
      assert(typeof turn === "number");
      if (turn <= origin + 4) {
        const arrivals = (["corp", "runner"] as const).flatMap((side) =>
          b[side].scoreArea
            .filter((id) => !a[side].scoreArea.includes(id))
            .map((id) => ({
              side,
              id,
              definition: b.cardInstances[id]!.definitionId,
              atOrigin: hq.includes(id),
            })),
        );
        events.push({
          i,
          turn,
          side: d.side,
          type: r.type,
          source: d.legalAction.source,
          site: r.site,
          definition: a.cardInstances[d.legalAction.source]?.definitionId,
          hqBefore: a.corp.hq.length,
          hqAfter: b.corp.hq.length,
          cashBefore: a.corp.credits,
          cashAfter: b.corp.credits,
          cost: r.cost,
          arrivals,
        });
      }
      if (turn === origin && d.side === "corp" && r.type === "end_turn") {
        closures.push({
          i,
          due: currentCorpCreditObligation(d.input),
          general: corpGeneralCredits(d.input.playerView.own),
          risk: assessCorpAgendaWindowRisk(d.input),
        });
      }
      if (
        !firstRunner &&
        turn === origin + 1 &&
        v.activeSide === "runner" &&
        v.timingPoint === "runner_action.main" &&
        !v.pendingChoice &&
        d.side === "runner"
      ) {
        const actions = d.input.legalActions;
        if (
          !(
            actions.some(
              (a) => a.type === "gain_credit" && a.source === "basic_action",
            ) && actions.some((a) => a.type !== "gain_credit")
          )
        )
          return;
        // Rebuild the Corp's view of the actual frame, never pass the Runner input to Defense.
        const input = inputFor(a, "corp", {
          difficulty: "hard",
          actionNumber: i,
          decisionId: "c3-observe-" + i,
          profileId: "corp-ai-v0.9-hard",
        });
        assert(assertAiInputIsSideSafe(input));
        assert.equal(input.playerView.stateVersion, a.stateVersion);
        const risk = assessCorpAgendaWindowRisk(input);
        const general = corpGeneralCredits(input.playerView.own);
        firstRunner = {
          command: hash(r),
          restricted: input.playerView.own.installRezOnlyCredits ?? 0,
          alternatives: [...new Set(actions.map((a) => a.type))],
          i,
          turn,
          general,
          hq: input.playerView.own.gripOrHq.length,
          risk,
          free:
            risk.knowledge === "known" ? general - risk.jointRezCredits : null,
        };
      }
    },
  });
  assert.notEqual(origin, undefined);
  assert.equal(result.replayOk, true);
  assert.deepEqual(result.errors, []);
  assert.equal(result.actions, commands.length);
  assert.equal(batches.length, 1);
  const audit = decisionControl(batches[0]!, commands);
  const before = (proof: Evidence["audit"]) =>
    proof.windows.filter((w) => w.index < k).map(({ next, ...w }) => w);
  assert.equal(hash(before(audit)), hash(before(base.audit)));
  const w = audit.windows.find((x) => x.index === k)!;
  assert.equal(w.resolution.kind, "plan");
  assert.equal(w.resolution.candidateId, chosen.binding.candidate);
  assert.equal(w.resolution.planId, chosen.binding.plan);
  assert.equal(w.root, chosen.binding.root);
  if (skip)
    assert.equal(
      audit.steps.findIndex((v, i) => v !== base.audit.steps[i]),
      k,
    );
  else {
    assert.equal(hash(audit), hash(base.audit));
    assert.equal(base.result.final, result.finalStateHash);
  }
  return {
    skip,
    origin,
    decision: w,
    closures,
    firstRunner,
    events,
    result: {
      kind: result.terminationKind,
      actions: result.actions,
      points: result.finalAgendaPoints,
      winner: result.winner,
      final: result.finalStateHash,
      replay: result.replayOk,
    },
    audit,
  };
}

const starts = manifest();
mkdirSync(root + "/pairs", { recursive: true });
for (const key of process.argv.slice(2)) {
  const [n, i] = key.split("/").map(Number);
  const s = starts[n! - 1]!;
  const base: Evidence = read(file(s));
  assert.deepEqual(base.start, s);
  const change = base.changes.find((c) => c.index === i)!;
  assert(change);
  console.log("pair", key);
  const control = follow(base, change, false);
  const comparison = follow(base, change, true);
  save(root + "/pairs/" + s.id + "-" + i + ".json", {
    source: hash(base),
    change,
    control,
    comparison,
  });
  console.log(key, control.result.winner, comparison.result.winner);
}
