import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { resolve, join } from "node:path";
import { gunzipSync } from "node:zlib";
import { CARD_DEFINITIONS_BY_ID } from "../packages/engine/src/index";
import { agendaPointsForScoredCard } from "../packages/engine/src/game/win-conditions";
import {
  simulateAiGame,
  maestroPlanCompetition,
  evaluateDeterministicCorpStrategy,
  compareCorpFirstClick,
  explainCorpDecisions,
  assertAiInputIsSideSafe,
  type CorpStrategyBatch,
  type CorpStrategyExperiment,
  type CorpStrategicInput,
} from "../packages/ai/src/simulation";
import { G2_REFERENCE, type G2Start } from "./corp-g2-native.mts";
import { prepare, maxActions, hash } from "./corp-paired-decks.mts";
import {
  compareDecisionControls,
  decisionControl,
  recordCommand,
} from "./lib/corp-decision-control.mts";
import { renderCorpDecisions } from "./lib/corp-decision-markdown.mjs";
import { reviewHand } from "./lib/corp-hand-review.mts";
import { reviewDevelopment } from "./lib/corp-development-review.mts";
import { inspectLinearEndings } from "../packages/ai/src/simulation/corp-linear-comparison";
import type { AiSimulationAppliedActionCapture as Capture } from "../packages/ai/src/simulation/ai-simulation-config";

// Local, synthetic G2 starts only. Historical scores and winners play no
// part in either run. Standard uses no strategic evaluator in either run.
const args = process.argv.slice(2);
function readIndex(flag: string) {
  const i = args.indexOf(flag);
  if (i < 0) return;
  assert(
    /^\d+$/.test(args[i + 1] ?? "") && args.lastIndexOf(flag) === i,
    "corp_report:invalid_index",
  );
  return Number(args.splice(i, 2)[1]);
}
const handAt = readIndex("--hand-at");
const developmentAt = readIndex("--development-at");
assert(
  developmentAt === undefined ||
    handAt === undefined ||
    handAt === developmentAt,
  "corp_report:different_focus",
);
const measuredAt = readIndex("--measured-at");
const fixedAt = readIndex("--linear-at");
const endingsAt = readIndex("--linear-search-at");
const agendaAt = readIndex("--agenda-after-ice-at");
const discount = readIndex("--development-discount");
const hqHold = args.includes("--hq-hold");
if (hqHold) args.splice(args.indexOf("--hq-hold"), 1);
const contestedInstall = args.includes("--contested-install");
if (contestedInstall) args.splice(args.indexOf("--contested-install"), 1);
const centralDefense = args.includes("--central-defense");
if (centralDefense) args.splice(args.indexOf("--central-defense"), 1);
const earlyFort = args.includes("--early-fort");
if (earlyFort) args.splice(args.indexOf("--early-fort"), 1);
assert(
  !contestedInstall || hqHold,
  "corp_report:contested_install_requires_hq_hold",
);
assert(
  fixedAt === undefined || endingsAt === undefined,
  "corp_report:multiple_linear_modes",
);
const linearAt = fixedAt ?? endingsAt;
const drawFunding = args.at(-1) === "--draw-funding";
const firstClick = drawFunding || args.at(-1) === "--first-click";
const orderTrial =
  args.at(-1) === "--plan-competition"
    ? "plan_competition"
    : args.at(-1) === "--ice-destination"
      ? "ice_destination"
      : undefined;
assert(
  !centralDefense || orderTrial === "plan_competition",
  "corp_report:central_defense_requires_competition",
);
assert(
  !earlyFort || orderTrial === "plan_competition",
  "corp_report:early_fort_requires_competition",
);
assert(
  !hqHold || (orderTrial === "plan_competition" && discount !== undefined),
  "corp_report:hq_hold_requires_discount",
);
assert(
  discount === undefined ||
    (orderTrial === "plan_competition" && discount <= 100),
  "corp_report:invalid_development_discount",
);
const standard = args.at(-1) === "--standard";
const maestro = args.at(-1) === "--maestro";
const plannerReport = standard || maestro;
const fundedInstallations = args.at(-1) === "--funded-installations";
const fundingPurposes =
  fundedInstallations || args.at(-1) === "--funding-purposes";
if (plannerReport || fundingPurposes || firstClick || orderTrial) args.pop();
const [file, limit] = args;
assert(
  file &&
    args.length <= 2 &&
    (!(firstClick || orderTrial) ||
      [agendaAt, linearAt, measuredAt, handAt, developmentAt].every(
        (i) => i === undefined,
      )) &&
    (agendaAt === undefined ||
      (!plannerReport &&
        !fundingPurposes &&
        measuredAt === undefined &&
        linearAt === undefined)) &&
    (measuredAt === undefined || (!plannerReport && !fundingPurposes)) &&
    (linearAt === undefined ||
      (!plannerReport && !fundingPurposes && measuredAt === undefined)),
  "usage: tsx scripts/corp-decision-report.mts <G2 start.json | B.gz | hq-opening --plan-competition | dev01 (--standard or --maestro or --first-click or --draw-funding or --ice-destination or --plan-competition)> [actions] [--standard | --maestro | --first-click | --draw-funding | --ice-destination | --plan-competition [--central-defense] [--early-fort] [--development-discount 0..100 [--hq-hold [--contested-install]]] | --funding-purposes | --funded-installations | --measured-at index | --linear-at index | --linear-search-at index | --agenda-after-ice-at index] [--hand-at index] [--development-at index]",
);
async function readSource(path: string) {
  if (
    ((plannerReport || firstClick || orderTrial) && path === "dev01") ||
    (orderTrial === "plan_competition" && path === "hq-opening")
  ) {
    const { start } = await import("./corp-linear-full-dev01.mts");
    if (path === "hq-opening") {
      const seed = "corp-hq-opening-synthetic-001";
      const match = "hq-opening-control-match";
      return {
        start: {
          ...start,
          matchId: match,
          id: match,
          seed,
          simulationRngSeed: seed + "-rng",
        },
      };
    }
    return { start: { ...start, id: start.matchId } };
  }
  const bytes = readFileSync(path);
  return JSON.parse(
    (path.endsWith(".gz") ? gunzipSync(bytes) : bytes).toString("utf8"),
  );
}
const source = await readSource(file);
const start: G2Start = source.start ?? source;
for (const key of [
  "id",
  "corp",
  "runner",
  "seed",
  "simulationRngSeed",
] as const)
  assert(
    typeof start[key] === "string" && start[key].length,
    "corp_report:invalid_start",
  );
const actions = limit === undefined ? maxActions : Number(limit);
assert(
  agendaAt === undefined ||
    (Number.isSafeInteger(agendaAt) && agendaAt < actions),
  "corp_report:agenda_index",
);
assert(
  linearAt === undefined ||
    (Number.isSafeInteger(linearAt) && linearAt < actions),
  "corp_report:linear_index",
);
assert(
  developmentAt === undefined ||
    (Number.isSafeInteger(developmentAt) && developmentAt < actions),
  "corp_report:development_index",
);
assert(
  measuredAt === undefined ||
    (Number.isSafeInteger(measuredAt) && measuredAt < actions),
  "corp_report:measured_index",
);
assert(
  handAt === undefined ||
    (Number.isSafeInteger(handAt) && handAt >= 0 && handAt < actions),
  "corp_report:hand_index",
);
assert(
  Number.isSafeInteger(actions) && actions > 0 && actions <= maxActions,
  "corp_report:limit",
);
const deckSnapshots = {
  corp: prepare(start.corp).snapshot,
  runner: prepare(start.runner).snapshot,
};
if (source.deckHashes)
  for (const side of ["corp", "runner"] as const)
    assert.equal(
      deckSnapshots[side].deckHash,
      source.deckHashes[side],
      "corp_report:deck_changed",
    );
// First observed main action of each Corp turn, including turns without a
// free comparison. Match copies privately within a single run only.
function observeHqTurns() {
  const turns: {
    index: number;
    turn: number;
    credits: number;
    rdCards: number;
    cards: number;
    limit: number;
    agendas: number;
    points: number;
    installable: number;
    repeated: number | null;
    installableAgain: number | null;
    moneyClicks: number;
    installed: number;
    ended: boolean;
  }[] = [];
  const installs = new Map<number, Map<string, string>>();
  // Private, post-application observation only. A copy is identified in
  // the report by the index of its actual installation, never a card id.
  const tracked = new Map<string, number | null>();
  const agendaChanges: {
    index: number;
    from: "hq" | "fort" | "other";
    to: "hq" | "fort" | "scored" | "stolen" | "other";
    installedAt: number | null;
  }[] = [];
  function follow(d: Capture) {
    for (const [id, installedAt] of tracked) {
      const before = d.stateBefore.cardInstances[id]?.zone;
      const after = d.stateAfter.cardInstances[id]?.zone;
      assert(before && after, "corp_report:hq_card_missing");
      if (before.zone === after.zone && before.side === after.side) continue;
      const from =
        before.zone === "hq"
          ? "hq"
          : before.zone === "serverRoot"
            ? "fort"
            : "other";
      const to =
        after.zone === "scoreArea"
          ? after.side === "runner"
            ? "stolen"
            : "scored"
          : after.zone === "serverRoot"
            ? "fort"
            : after.zone === "hq"
              ? "hq"
              : "other";
      const install = to === "fort" ? d.actionIndex : installedAt;
      agendaChanges.push({
        index: d.actionIndex,
        from,
        to,
        installedAt: install,
      });
      if (to === "fort") tracked.set(id, install);
      else if (to === "hq") tracked.set(id, null);
      else tracked.delete(id);
    }
  }
  let previous: { hand: Set<string>; legal: Set<string> } | undefined;
  function observe(d: Capture) {
    const { own, turnSerial } = d.input.playerView;
    assert(turnSerial !== undefined, "corp_report:hq_turn");
    const hand = own.gripOrHq.filter((c) => c.type === "agenda");
    const ids = new Set(hand.map((c) => c.instanceId));
    for (const id of ids) if (!tracked.has(id)) tracked.set(id, null);
    const actions = new Map(
      d.input.legalActions
        .filter((a) => a.type === "install_card" && ids.has(a.source))
        .map((a) => [a.actionId, a.source]),
    );
    installs.set(d.actionIndex, actions);
    if (turns.at(-1)?.turn !== turnSerial) {
      const legal = new Set(actions.values());
      const last = previous;
      turns.push({
        index: d.actionIndex,
        turn: turnSerial,
        credits: own.credits,
        rdCards: own.stackOrRdCount,
        cards: own.gripOrHq.length,
        limit: own.maxHandSize,
        agendas: ids.size,
        points: hand.reduce((n, c) => {
          assert(
            c.known && c.agendaPoints !== undefined,
            "corp_report:hq_agenda",
          );
          return n + c.agendaPoints;
        }, 0),
        installable: legal.size,
        repeated: last
          ? [...ids].filter((id) => last.hand.has(id)).length
          : null,
        installableAgain: last
          ? [...legal].filter((id) => last.legal.has(id)).length
          : null,
        moneyClicks: 0,
        installed: 0,
        ended: false,
      });
      previous = { hand: ids, legal };
    }
    const row = turns.at(-1)!;
    if (d.legalAction.type === "gain_credit") row.moneyClicks++;
    if (d.legalAction.type === "install_card" && ids.has(d.legalAction.source))
      row.installed++;
    if (d.legalAction.type === "end_turn") row.ended = true;
  }
  function offered(index: number, bindings: readonly { action: string }[]) {
    const legal = installs.get(index);
    assert(legal, "corp_report:hq_window");
    const immediateAgendaOffers = bindings.flatMap(({ action }, slot) =>
      legal.has(action) ? [slot] : [],
    );
    return {
      installableAgendas: new Set(legal.values()).size,
      immediateAgendaOffers,
    };
  }
  return { observe, turns, offered, follow, agendaChanges };
}

function run(
  explain: boolean,
  split: boolean,
  installations = false,
  focus?: number,
  measure?: number,
  linear = false,
  agendaAfterIceAt?: number,
  sampleDraws = drawFunding,
) {
  let initial: Capture["stateBefore"] | undefined;
  let capture: Capture | undefined;
  const batches: CorpStrategyBatch[] = [];
  const inputs: string[] = [];
  const commands: string[] = [];
  const receipts: ReturnType<typeof recordCommand>[] = [];
  const times = new Map<number, number>();
  let stolenPoints = 0;
  const hqTracking = hqHold ? observeHqTurns() : undefined;
  const played: {
    index: number;
    turn: number | undefined;
    action: string;
    placement?: string;
    credits: number;
    clicks: number;
  }[] = [];
  let target: CorpStrategicInput | undefined;
  const ordinary = plannerReport || !!orderTrial;
  const experiment: CorpStrategyExperiment | undefined = ordinary
    ? undefined
    : {
        ...G2_REFERENCE,
        ...(firstClick ? { firstClick: true as const } : {}),
        ...(sampleDraws ? { drawFunding: true as const } : {}),
        ...(agendaAfterIceAt === undefined ? {} : { agendaAfterIceAt }),
        ...(linear && endingsAt !== undefined ? { endingsAt } : {}),
        ...(measure !== undefined ? { measuredAt: measure } : {}),
        ...(split ? { fundingPurposes: true as const } : {}),
        ...(installations ? { fundedInstallations: true as const } : {}),
        ...(explain ? { explainDecisions: true as const } : {}),
        evaluate(input) {
          const identity = hash(input);
          inputs.push(identity);
          if (firstClick) {
            const comparison = compareCorpFirstClick(input);
            // B owns the whole decision whenever this one-click trial abstains.
            return (
              comparison.values ?? evaluateDeterministicCorpStrategy(input)
            );
          }
          // There is one callback per free comparison. commands contains
          // only earlier, already applied actions. No played future enters.
          if (linearAt !== undefined && commands.length === linearAt) {
            assert(!target, "corp_report:repeated_linear_input");
            target = input;
            if (linear) {
              const proposal = inspectLinearEndings(input)?.basic;
              assert(
                proposal?.rows,
                "corp_report:linear_unavailable:" +
                  (proposal?.reason ?? "no_portfolio"),
              );
              return proposal.rows.map((row) => row.total);
            }
          }
          return evaluateDeterministicCorpStrategy(input);
        },
      };
  const began = performance.now();
  const game = simulateAiGame({
    replayPolicy: "always",
    seed: start.seed,
    simulationRngSeed: start.simulationRngSeed,
    matchId: start.id,
    maxActions: actions,
    agendaPointsToWin: 7,
    rulesFormatId: "unlimited",
    runnerDifficulty: "hard",
    corpDifficulty: "hard",
    deckSnapshots,
    corpStrategyCapture: (b) => batches.push(b),
    ...(plannerReport && !explain
      ? {
          diagnosticDecisionTime(index: number, side: "corp" | "runner", ms: number) {
            if (side === "corp") times.set(index, ms);
          },
        }
      : {}),
    ...(plannerReport && explain ? { corpDecisionDetails: true } : {}),
    ...(maestro ? { corpOrderTrial: maestroPlanCompetition } : {}),
    ...(experiment ? { corpStrategyExperiment: experiment } : {}),
    ...(orderTrial && explain
      ? {
          corpOrderTrial:
            orderTrial === "plan_competition"
              ? {
                  mode: orderTrial,
                  ...(hqHold ? { hqHold: true as const } : {}),
                  ...(centralDefense ? { centralDefense: true as const } : {}),
                  ...(earlyFort ? { earlyFort: true as const } : {}),
                  ...(contestedInstall
                    ? { contestedInstall: true as const }
                    : {}),
                  ...(discount !== undefined
                    ? { developmentDiscount: discount / 100 }
                    : {}),
                }
              : { mode: orderTrial },
        }
      : {}),
    diagnosticAppliedActionCapture(d) {
      if (focus !== undefined) {
        if (d.actionIndex === 0) initial = d.stateBefore;
        if (d.actionIndex === focus) capture = d;
      }
      assert(
        assertAiInputIsSideSafe(d.input) &&
          !d.decision.fallbackUsed &&
          !d.decision.timeoutUsed,
        "corp_report:unsafe_decision",
      );
      assert(
        d.actionIndex === commands.length &&
          d.input.legalActions.some(
            (a) => a.actionId === d.legalAction.actionId,
          ),
        "corp_report:binding",
      );
      if (
        orderTrial === "plan_competition" &&
        d.side === "corp" &&
        d.input.playerView.timingPoint === "corp_action.main"
      ) {
        const { type, payload } = d.legalAction;
        hqTracking?.observe(d);
        played.push({
          index: d.actionIndex,
          turn: d.input.playerView.turnSerial,
          action: type,
          ...(type === "install_card" && typeof payload?.placement === "string"
            ? { placement: payload.placement }
            : {}),
          credits: d.stateAfter.corp.credits,
          clicks: d.stateAfter.corp.clicks,
        });
      }
      hqTracking?.follow(d);
      if (plannerReport) {
        receipts.push(recordCommand(d));
        // Count agenda copies at entry. Later bonuses or points spent by
        // the Runner can make the final score differ from gross thefts.
        for (const id of d.stateAfter.runner.scoreArea) {
          if (d.stateBefore.runner.scoreArea.includes(id)) continue;
          const card = d.stateAfter.cardInstances[id]!;
          const def = CARD_DEFINITIONS_BY_ID[card.definitionId];
          assert(def, "corp_report:score_card");
          if (def.type === "agenda")
            stolenPoints += agendaPointsForScoredCard(d.stateAfter, id);
        }
      }
      commands.push(
        hash([
          d.application.kind,
          d.application.command,
          d.legalAction.actionId,
        ]),
      );
    },
  });
  const simulationMs = performance.now() - began;
  assert(
    game.replayOk && game.errors.length === 0 && batches.length === 1,
    "corp_report:unconfirmed",
  );
  const batch = batches[0]!;
  assert.equal(commands.length, game.actions, "corp_report:action_count");
  const audit = plannerReport ? decisionControl(batch, receipts) : undefined;
  const control = hash([
    commands,
    game.actionSequence.map((s) => s.stateHashAfter),
    game.finalStateHash,
    inputs,
    batch.positionReviews,
    batch.study.agendaWindows,
    ...(audit ? [audit] : []),
    ...(standard
      ? []
      : [batch.windows.map((w) => w.domain?.search.strategicChoice)]),
  ]);
  if (linearAt !== undefined)
    assert(target, "corp_report:missing_linear_input");
  const paths =
    linear && endingsAt !== undefined
      ? batch.windows.find((w) => w.index === endingsAt)?.domain?.search
          .strategicChoice?.paths
      : undefined;
  if (linear && endingsAt !== undefined)
    assert(
      paths?.measured && target?.alternatives.length === paths.scores.length,
      "corp_report:missing_endings",
    );
  const targetInput =
    target &&
    hash(
      paths
        ? {
            ...target,
            alternatives: target.alternatives.slice(0, paths.original.length),
          }
        : target,
    );
  return {
    control,
    audit,
    times,
    stolenPoints,
    simulationMs,
    game,
    batch,
    commands,
    played,
    hqTracking,
    initial,
    capture,
    targetInput,
    expandedInput: target && paths && hash(target),
  };
}
const baseline = run(
  false,
  fundingPurposes,
  fundedInstallations,
  undefined,
  measuredAt,
  linearAt !== undefined,
  agendaAt,
);
const {
  game,
  batch,
  control,
  audit,
  stolenPoints,
  simulationMs,
  commands,
  played,
  hqTracking,
  initial,
  capture,
  targetInput,
  expandedInput,
} = run(
  true,
  fundingPurposes,
  fundedInstallations,
  handAt ?? developmentAt,
  measuredAt,
  linearAt !== undefined,
  agendaAt,
);
if (plannerReport) {
  assert(baseline.audit && audit, "corp_report:missing_control");
  compareDecisionControls(baseline.audit, audit);
  assert.equal(stolenPoints, baseline.stolenPoints, "corp_report:theft_drift");
}
if (!orderTrial)
  assert.equal(control, baseline.control, "corp_report:decision_drift");
const windows = orderTrial ? [] : explainCorpDecisions(batch);
function handReview() {
  const window = windows.find((w) => w.index === handAt);
  assert(window && initial && capture, "corp_report:missing_hand_window");
  return reviewHand(initial, capture, window);
}
function developmentReview() {
  const window = windows.find((w) => w.index === developmentAt);
  assert(
    window && initial && capture,
    "corp_report:missing_development_window",
  );
  return reviewDevelopment(initial, capture, window);
}
if (standard)
  assert(
    windows.every((w) => !w.decision?.evaluated && !w.observation.scoring),
    "corp_report:unexpected_evaluation",
  );
for (const w of windows) {
  const d = w.decision;
  if (!d?.evaluated) continue;
  if (maestro) {
    // The explainer verifies original slots, prices, selection and execution.
    assert(
      d.competition?.rows && !w.observation.scoring,
      "corp_report:maestro_binding",
    );
  } else if (firstClick) {
    const result = d.firstClick;
    assert(
      result &&
        result.rows.length === d.options.length &&
        d.options.every(
          (o, i) =>
            o.command === result.rows[i]!.command &&
            (result.values ? o.value === result.values[i] : o.adjustment === 0),
        ),
      "corp_report:first_click_drift",
    );
  } else if (w.index === linearAt) {
    const result = d.linear?.basic;
    assert(
      result?.rows &&
        (endingsAt === undefined ? !d.paths : !!d.paths) &&
        !d.measuredTrial &&
        result.rows.length === d.options.length &&
        result.rows.every((r) => d.options[r.index]!.value === r.total) &&
        hash(d.leaders) === hash(result.leaders),
      "corp_report:linear_score_drift",
    );
    if (d.paths) {
      const search = d.linear?.search;
      assert(
        search &&
          d.paths.length ===
            search.groups.reduce((n, g) => n + g.entries.length, 0) &&
          d.paths.every((p) => {
            const group = search.groups[p.option]!;
            return (
              p.value ===
                group.entries.find((e) => e.index === p.preview)?.value &&
              (p.additional || group.retained === p.preview) &&
              (!p.retained || p.value === group.highest)
            );
          }),
        "corp_report:linear_path_drift",
      );
    }
  } else
    assert(
      d.options.every((o) => o.adjustment === 0) &&
        (!d.paths || d.paths.every((p) => p.adjustment === 0)),
      "corp_report:score_drift",
    );
  assert.equal(
    d.options[d.selected]!.binding.action,
    w.execution.action,
    "corp_report:execution_drift",
  );
}
// Compare the first differing decision too, never later indices. An
// identical Engine state can still have a different retained plan.
function fundingComparison() {
  const reference = run(true, fundedInstallations);
  const old = new Map(
    explainCorpDecisions(reference.batch).map((w) => [w.index, w]),
  );
  const count = Math.min(reference.game.actions, game.actions);
  let common = 0;
  while (
    common < count &&
    commands[common] === reference.commands[common] &&
    game.actionSequence[common]!.stateHashAfter ===
      reference.game.actionSequence[common]!.stateHashAfter
  )
    common++;
  const changedAction = common < count ? common : null;
  const rows = [];
  const expanded = [];
  let changedPlan: number | null = null;
  for (const w of windows) {
    if (w.index >= count || w.index > common) break;
    const b = old.get(w.index);
    assert(b && b.version === w.version, "corp_report:pair_binding");
    const before = b.execution.resolution;
    const after = w.execution.resolution;
    const samePlan =
      before.kind === after.kind &&
      (before.kind !== "plan" ||
        (after.kind === "plan" &&
          before.planId === after.planId &&
          before.candidateId === after.candidateId &&
          before.stepId === after.stepId));
    if (!samePlan && changedPlan === null) changedPlan = w.index;
    const d = w.decision;
    if (!d) continue;
    if (d.paths) {
      const additional = d.paths.filter((p) => p.additional);
      expanded.push({
        index: w.index,
        roots: d.options.length,
        extra: additional.length,
        retained: additional.filter((p) => p.retained).length,
        selected: additional.some((p) => p.selected),
        spread:
          Math.max(...d.paths.map((p) => p.value)) -
          Math.min(...d.paths.map((p) => p.value)),
      });
    }
    const credits = d.options.filter((o) => o.command === "gain_credit");
    const split = credits.filter((o) =>
      credits.some((p) => p !== o && p.binding.action === o.binding.action),
    );
    if (!split.length) continue;
    assert(
      new Set(split.map((o) => o.binding.action)).size === 1,
      "corp_report:multiple_credit_commands",
    );
    const paths = split.map((o) => {
      const best =
        d.paths?.find((p) => p.option === o.index && p.retained) ??
        w.observation.previews
          .filter((p) => p.option === o.index && p.preferred)
          .at(-1);
      if (!o.projected?.length) return null;
      assert.deepEqual(
        best?.path,
        o.projected.map((s) => s.type),
        "corp_report:credit_path",
      );
      return hash([o.projected, best!.followUps, o.stop, o.after]);
    });
    rows.push({
      index: w.index,
      previousOffers: b.decision?.options.length ?? 0,
      offers: d.options.length,
      creditOptions: split.length,
      evaluated: d.evaluated,
      sameProjection: paths.includes(null) ? null : new Set(paths).size === 1,
      creditOnly: split.every(
        (o) =>
          !!o.projected?.length &&
          o.projected.every((step) => step.type === "gain_credit"),
      ),
      limited: d.options.some((o) => o.limited),
      newlyEvaluated: !b.decision?.evaluated && d.evaluated,
      measurable: d.evaluated && !d.open.length,
      differentValues:
        d.evaluated &&
        !d.open.length &&
        new Set(split.map((o) => o.value)).size > 1,
      samePlan,
      sameCommand: commands[w.index] === reference.commands[w.index],
    });
  }
  return {
    referenceControl: reference.control,
    ...(fundedInstallations ? { expanded } : {}),
    referenceActions: reference.game.actions,
    common,
    changedAction,
    changedPlan,
    rows,
  };
}
const comparison = fundingPurposes ? fundingComparison() : undefined;
// This trial starts a new trajectory. Bind the input and the actual
// command at the intervention, never compare later indices as pairs.
function comparisonAt(index: number, kind: "linear" | "measured" | "agenda") {
  const reference = run(true, false);
  const prior = explainCorpDecisions(reference.batch);
  const old = prior.find((w) => w.index === index);
  const active = windows.find((w) => w.index === index);
  assert(old?.decision && active?.decision, "corp_report:" + kind + "_window");
  const prefix = (b: CorpStrategyBatch, cmds: string[], g: typeof game) =>
    hash([
      cmds.slice(0, index),
      g.actionSequence.slice(0, index).map((a) => a.stateHashAfter),
      b.windows.filter((w) => w.index < index),
    ]);
  assert(
    prefix(batch, commands, game) ===
      prefix(reference.batch, reference.commands, reference.game),
    "corp_report:" + kind + "_prefix",
  );
  const identity = (b: CorpStrategyBatch) => {
    const w = b.windows.find((x) => x.index === index);
    const c = w?.domain?.search.strategicChoice;
    assert(
      w && c?.values && w.observation && !c.block,
      "corp_report:" + kind + "_input",
    );
    return hash([
      b.offerDeck,
      w.before,
      w.intent,
      w.features,
      w.hand,
      w.observation.legal,
      ...(kind === "agenda" ? [] : [w.observation.previews]),
      ...(kind === "measured" ? [w.observation.scoring] : []),
      c.index,
      c.version,
      c.reference,
      kind === "agenda"
        ? c.options.map(({ outlook: _outlook, ...o }) => o)
        : c.paths?.measured
          ? c.options.map((o, i) => ({ ...o, outlook: c.paths!.original[i]! }))
          : c.options,
      c.bindings,
      c.rejected,
      ...(kind === "measured" ? [c.values] : []),
    ]);
  };
  const input = identity(batch);
  assert(
    input === identity(reference.batch),
    "corp_report:" + kind + "_binding",
  );
  return { reference, old, active, input };
}
const outcome = (g: typeof game) => ({
  actions: g.actions,
  termination: g.terminationKind,
  reason: g.gameEndReason ?? null,
  points: g.finalAgendaPoints,
  winner: g.winner,
  finalHash: g.finalStateHash,
});
function agendaComparison(index: number) {
  const { reference, old, active, input } = comparisonAt(index, "agenda");
  const b = old.decision!,
    d = active.decision!;
  const rows = d.agendaAfterIce;
  assert(
    rows?.length &&
      !b.agendaAfterIce &&
      !b.paths &&
      !d.paths &&
      windows.filter((w) => w.decision?.agendaAfterIce).length === 1,
    "corp_report:agenda_window",
  );
  const before = old.observation.previews;
  const after = active.observation.previews;
  const preserved = before.filter((p) => p.value !== null);
  const visited = after.filter((p) => p.value !== null);
  assert.deepEqual(
    visited.slice(0, preserved.length),
    preserved,
    "corp_report:agenda_displaced",
  );
  const nodes = (batch: CorpStrategyBatch) =>
    batch.windows
      .find((w) => w.index === index)!
      .domain!.search.strategicChoice!.options.reduce(
        (n, o) => n + o.outlook!.nodes,
        0,
      );
  const originalNodes = nodes(reference.batch),
    totalNodes = nodes(batch);
  assert(
    totalNodes >= originalNodes && totalNodes <= 24,
    "corp_report:agenda_budget",
  );
  const projects = rows.map((row) => {
    const first = before.filter(
      (p) =>
        p.option === row.option &&
        p.path.length === 2 &&
        p.path[1] === "install_card" &&
        p.followUps[0]?.source === row.agenda &&
        p.followUps[0].server === row.fort,
    );
    if (row.reason === "not_projected")
      assert(!first.length, "corp_report:agenda_offer");
    else {
      assert(first.length === 1, "corp_report:agenda_project");
      if (row.reason !== "already_ranked")
        assert(
          first[0]!.stop === "no_continuation_rank" && first[0]!.value === null,
          "corp_report:agenda_rank",
        );
    }
    return { ...row, originalStop: first[0]?.stop ?? null };
  });
  const changed = old.execution.action !== active.execution.action;
  assert(
    changed === (commands[index] !== reference.commands[index]) &&
      changed === (old.execution.hash !== active.execution.hash),
    "corp_report:agenda_execution",
  );
  const first = commands.findIndex((v, i) => v !== reference.commands[i]);
  const firstDifferentCommand =
    first >= 0
      ? first
      : commands.length < reference.commands.length
        ? commands.length
        : null;
  if (firstDifferentCommand === null)
    assert.deepEqual(
      game.actionSequence.map((s) => s.stateHashAfter),
      reference.game.actionSequence.map((s) => s.stateHashAfter),
      "corp_report:agenda_hash",
    );
  const projection = (o: (typeof d.options)[number]) =>
    hash([o.projected, o.stop, o.after]);
  return {
    index,
    input,
    projects,
    originalNodes,
    totalNodes,
    referenceControl: reference.control,
    referenceExecution: old.execution,
    referenceSelected: b.selected,
    selected: d.selected,
    referenceValues: b.options.map((o) => o.value!),
    activeValues: d.options.map((o) => o.value!),
    referencePaths: b.options.map((o) => o.projected),
    changedPlan: b.selected !== d.selected,
    changed,
    changedProjection: b.options.flatMap((o, i) =>
      projection(o) === projection(d.options[i]!) ? [] : [i],
    ),
    firstDifferentCommand,
    reference: outcome(reference.game),
    experiment: outcome(game),
  };
}
function linearComparison(index: number) {
  const { reference, old, active, input } = comparisonAt(index, "linear");
  const b = old.decision!,
    d = active.decision!;
  const fixed = d.linear?.basic;
  assert(
    targetInput &&
      targetInput === reference.targetInput &&
      fixed?.rows &&
      b.linear?.basic.rows &&
      (d.paths
        ? !!expandedInput && hash(d.linear!.search) === hash(b.linear.search)
        : hash(fixed) === hash(b.linear.basic)) &&
      b.options.every(
        (o, i) =>
          o.adjustment === 0 &&
          (d.paths
            ? d.paths[i]!.value === b.linear!.basic.rows![i]!.total
            : o.value === d.options[i]!.deterministic),
      ) &&
      b.options[b.selected]!.binding.action === old.execution.action &&
      d.options[d.selected]!.binding.action === active.execution.action,
    "corp_report:linear_input_or_control",
  );
  const changed = old.execution.action !== active.execution.action;
  const changedPlan = b.selected !== d.selected;
  const changedContinuation = !!d.paths?.some(
    (p) => p.selected && p.additional,
  );
  const firstDifference = commands.findIndex(
    (v, i) => v !== reference.commands[i],
  );
  if (changed) {
    assert(
      changedPlan &&
        commands[index] !== reference.commands[index] &&
        old.execution.hash !== active.execution.hash,
      "corp_report:linear_execution",
    );
  } else {
    assert(
      commands[index] === reference.commands[index] &&
        old.execution.hash === active.execution.hash,
      "corp_report:linear_command",
    );
    if (!changedPlan && !changedContinuation)
      assert(
        hash([commands, game.actionSequence.map((s) => s.stateHashAfter)]) ===
          hash([
            reference.commands,
            reference.game.actionSequence.map((s) => s.stateHashAfter),
          ]),
        "corp_report:linear_keep",
      );
  }
  return {
    index,
    schema: fixed.schema,
    input,
    targetInput,
    ...(d.paths
      ? {
          expandedInput,
          changedContinuation,
          firstDifferentCommand:
            firstDifference >= 0
              ? firstDifference
              : commands.length < reference.commands.length
                ? commands.length
                : null,
        }
      : {}),
    changed,
    changedPlan,
    referenceControl: reference.control,
    referenceExecution: old.execution,
    referenceSelected: b.selected,
    selected: d.selected,
    referenceValues: b.options.map((o) => o.value!),
    reference: outcome(reference.game),
    experiment: outcome(game),
  };
}
function measuredComparison(index: number) {
  const { reference, old, active, input } = comparisonAt(index, "measured");
  const trial = active.decision?.measuredTrial;
  assert(
    old.decision &&
      active.decision &&
      trial &&
      windows.filter((w) => w.decision?.measuredTrial).length === 1,
    "corp_report:measured_window",
  );
  assert(
    trial.from === old.decision.selected &&
      old.decision.options[trial.from]!.binding.action ===
        old.execution.action &&
      old.execution.selection === "direct" &&
      active.execution.selection === "direct",
    "corp_report:measured_binding",
  );
  const changed = trial.target !== null;
  if (changed) {
    assert(
      old.decision.reference === trial.from &&
        active.decision.selected === trial.target &&
        old.execution.action !== active.execution.action &&
        commands[index] !== reference.commands[index] &&
        old.execution.hash !== active.execution.hash,
      "corp_report:measured_execution",
    );
  } else {
    assert(
      hash([
        commands,
        game.actionSequence.map((s) => s.stateHashAfter),
        batch.positionReviews,
        batch.study.agendaWindows,
      ]) ===
        hash([
          reference.commands,
          reference.game.actionSequence.map((s) => s.stateHashAfter),
          reference.batch.positionReviews,
          reference.batch.study.agendaWindows,
        ]),
      "corp_report:measured_keep",
    );
  }
  return {
    index,
    changed,
    reason: trial.reason,
    input,
    referenceControl: reference.control,
    referenceExecution: old.execution,
    reference: outcome(reference.game),
    experiment: outcome(game),
  };
}
const measured =
  measuredAt === undefined ? undefined : measuredComparison(measuredAt);
const linear = linearAt === undefined ? undefined : linearComparison(linearAt);
const agenda = agendaAt === undefined ? undefined : agendaComparison(agendaAt);
// Compare the historical state hashes only after the current runs have
// finished. The first deviation ends the shared historical prefix.
function archiveComparison() {
  if (!Array.isArray(source.actions)) return;
  const compared = Math.min(game.actions, source.actions.length);
  for (let i = 0; i < compared; i++) {
    const old = source.actions[i];
    const current = game.actionSequence[i]!;
    assert(
      old.index === i && typeof old.after === "string",
      "corp_report:archive_binding",
    );
    if (old.after !== current.stateHashAfter)
      return {
        equalActions: i,
        firstDifference: {
          index: i,
          side: current.side,
          type: current.actionType,
        },
      };
  }
  return { equalActions: compared, firstDifference: null };
}
const version = execFileSync("git", ["rev-parse", "HEAD"], {
  encoding: "utf8",
  windowsHide: true,
}).trim();
const report = {
  schema: "corp-private-comparison-v1",
  standard,
  ...(maestro ? { maestro: maestroPlanCompetition } : {}),
  ...(audit
    ? {
        audit,
        limit: actions,
        matchId: game.matchId,
        startBinding: hash([
          start.seed,
          start.simulationRngSeed,
          deckSnapshots.corp.deckHash,
          deckSnapshots.runner.deckHash,
        ]),
        result: {
          winner: game.winner,
          reason: game.gameEndReason,
          points: game.finalAgendaPoints,
          stolenPoints,
          turns: game.turns,
        },
        decks: {
          corp: deckSnapshots.corp.deckHash,
          runner: deckSnapshots.runner.deckHash,
        },
        mainDecisionMs: audit.windows.map(({ index }) => {
          const ms = baseline.times.get(index);
          assert(ms !== undefined && Number.isFinite(ms) && ms >= 0, "corp_report:time_binding");
          return { index, ms };
        }),
        simulationMs: {
          baseline: baseline.simulationMs,
          details: simulationMs,
        },
        replay: { baseline: baseline.game.replayOk, details: game.replayOk },
      }
    : {}),
  ...(handAt === undefined ? {} : { hand: handReview() }),
  ...(developmentAt === undefined ? {} : { development: developmentReview() }),
  start: start.id,
  version,
  actions: game.actions,
  control,
  finalHash: game.finalStateHash,
  termination: game.terminationKind,
  archive: archiveComparison(),
  ...(comparison ? { comparison } : {}),
  ...(measured ? { measured } : {}),
  ...(linear ? { linear } : {}),
  ...(agenda ? { agenda } : {}),
  windows,
};
export type PrivateCorpReport = typeof report;
if (orderTrial) {
  const rows = batch.iceDestinations;
  assert(rows && !baseline.batch.iceDestinations, "corp_ice:trial_capture");
  const plans = batch.windows.flatMap((w) => {
    const choice = w.domain?.search.strategicChoice;
    if (!choice) return [];
    const { reference, selected, competition, block, options } = choice;
    const domain = w.domain!;
    const ice = choice.iceSupply && {
      ...choice.iceSupply,
      remoteGate: domain.sites.gate,
      central: domain.central,
      routes: [...new Set(domain.legalIce.map((a) => a.fort))].map((fort) => {
        const routes = domain.defense.filter((a) => a.fort === fort);
        return {
          fort,
          legalCopies: new Set(
            domain.legalIce.filter((a) => a.fort === fort).map((a) => a.ice),
          ).size,
          fundedDefenseCopies: new Set(
            routes
              .filter(
                (a) => a.funded && a.preserves && a.effect === "satisfied",
              )
              .map((a) => a.ice),
          ).size,
        };
      }),
    };
    return [
      {
        index: w.index,
        kind: w.kind,
        reference,
        selected,
        reason: block ?? competition?.reason,
        basis: competition?.basis,
        ...(choice.hqTransfer ? { hqTransfer: true } : {}),
        ...(ice ? { ice } : {}),
        ...(competition && "beyondVictory" in competition
          ? { beyondVictory: competition.beyondVictory }
          : {}),
        ...(hqTracking
          ? {
              planningContext: {
                ...hqTracking.offered(w.index, choice.bindings),
                hqCards: w.features.hqCards,
                hqAgendas: w.features.hqAgendas,
                rdCards: w.features.rdCards,
                runnerRunStarts: w.features.runnerRunStarts,
                hqPressure: w.features.hqPressure,
                rdPressure: w.features.rdPressure,
                remotePressure: w.features.remotePressure,
                visibleBreakers: w.features.visibleBreakers,
                runnerCredits: w.features.runnerCredits,
                deckGoals: batch.offerDeck.automatic.primary,
                goalsWithCardsInHand: w.hand
                  .filter(
                    (way) =>
                      way.groups.length > 0 &&
                      way.groups.every((g) => g.inHand > 0),
                  )
                  .map((way) => way.goal),
              },
            }
          : {}),
        originHold:
          competition && "originHold" in competition
            ? competition.originHold
            : undefined,
        originDevelopment:
          competition && "originDevelopment" in competition
            ? competition.originDevelopment
            : undefined,
        unpricedDraws:
          competition && "hidden" in competition
            ? competition.hidden
            : undefined,
        reserve:
          competition && "reserve" in competition
            ? competition.reserve
            : undefined,
        execution: batch.planExecutions?.find((r) => r.index === w.index),
        nextBinding: batch.links.find((r) => r.from === w.index)?.event,
        leaders: competition?.leaders,
        ...(competition && "tieBreak" in competition && competition.tieBreak
          ? { tieBreak: competition.tieBreak }
          : {}),
        ...(competition && "risk" in competition
          ? { risk: competition.risk }
          : {}),
        rejected: choice.rejected.map(({ candidate, reason }) => {
          const h = w.domain?.search.heads.find(
            (head) => head.candidate === candidate,
          );
          return {
            reason,
            root: h?.root,
            provider: h?.module,
            priority: h?.priority,
          };
        }),
        offers: options.map((o, i) => ({
          role: o.role,
          ...(choice.bindings[i]?.additionalDefense
            ? { additionalDefense: true }
            : {}),
          ...(choice.bindings[i]?.additionalScore
            ? { additionalScore: true }
            : {}),
          ...(choice.bindings[i]?.reopenedForReuse
            ? { reopenedForReuse: true }
            : {}),
          provider: o.provider,
          action: o.forecast.steps[0]!.use,
          priority: choice.bindings[i]!.priority,
          site: o.site,
          stop: o.outlook?.stop,
          ...(contestedInstall && o.outlook?.review
            ? {
                previewRefusals: o.outlook.review.refused.filter((r) =>
                  r.reason.startsWith("contested_"),
                ),
              }
            : {}),
          path: o.outlook?.steps.map((s) => s.type),
          endCredits:
            o.outlook?.stop === "turn_complete"
              ? o.outlook.after.cash
              : undefined,
          price: competition?.rows?.find((r) => r.index === i),
        })),
      },
    ];
  });
  const shared = Math.min(commands.length, baseline.commands.length);
  let equalActions = 0;
  while (
    equalActions < shared &&
    commands[equalActions] === baseline.commands[equalActions]
  ) {
    assert.equal(
      game.actionSequence[equalActions]!.stateHashAfter,
      baseline.game.actionSequence[equalActions]!.stateHashAfter,
      "corp_ice:state_drift",
    );
    equalActions++;
  }
  if (equalActions === shared) {
    assert.equal(game.actions, baseline.game.actions, "corp_ice:length_drift");
    assert.equal(
      game.finalStateHash,
      baseline.game.finalStateHash,
      "corp_ice:final_drift",
    );
  } else {
    assert(
      rows.some(
        (r) =>
          (orderTrial === "plan_competition"
            ? r.index === equalActions
            : r.index <= equalActions) &&
          r.result.status === "decided" &&
          r.result.choice === "fort",
      ) ||
        plans.some(
          (p) =>
            p.index === equalActions &&
            p.reason === "change" &&
            p.reference !== p.selected,
        ),
      "corp_ice:unexplained_change",
    );
  }
  // Both runs start the divergent turn from a verified common prefix.
  // Never interpret subsequent indices as paired decision windows.
  function restOfTurn(actions: typeof played) {
    const first = actions.find((a) => a.index === equalActions);
    assert(first && first.turn !== undefined, "corp_competition:missing_turn");
    return actions.filter(
      (a) => a.index >= equalActions && a.turn === first.turn,
    );
  }
  console.log(
    JSON.stringify({
      schema:
        orderTrial === "plan_competition"
          ? "corp-plan-competition-v1"
          : "corp-ice-destination-v1",
      ...(orderTrial === "plan_competition"
        ? {
            plans,
            ...(centralDefense ? { centralDefense: true } : {}),
            ...(earlyFort ? { earlyFort: true } : {}),
            ...(hqHold
              ? {
                  hqHold: true,
                  ...(contestedInstall
                    ? { contestedInstall: true as const }
                    : {}),
                  agendaChanges: {
                    reference: baseline.hqTracking!.agendaChanges,
                    trial: hqTracking!.agendaChanges,
                  },
                  hqTurns: {
                    reference: baseline.hqTracking!.turns,
                    trial: hqTracking!.turns,
                  },
                }
              : {}),
            ...(discount !== undefined
              ? { developmentDiscount: discount / 100 }
              : {}),
            ...(equalActions < shared
              ? {
                  played: {
                    reference: restOfTurn(baseline.played),
                    trial: restOfTurn(played),
                  },
                }
              : {}),
          }
        : {}),
      start: start.id,
      version,
      reference: outcome(baseline.game),
      trial: outcome(game),
      equalActions,
      firstDifference: equalActions < shared ? equalActions : null,
      comparisons: rows,
    }),
  );
} else if (firstClick) {
  // Only compare commands on the common prefix. After a difference, the
  // corresponding indices in the two runs no longer describe the same state.
  const reference = drawFunding
    ? run(false, false, false, undefined, undefined, false, undefined, false)
    : undefined;
  function drawComparison() {
    if (!reference) return;
    const count = Math.min(reference.commands.length, commands.length);
    for (let i = 0; i < count; i++) {
      if (reference.commands[i] !== commands[i]) {
        const row = windows.find((w) => w.index === i)?.decision?.firstClick;
        const old = reference.batch.windows.find((w) => w.index === i)?.domain
          ?.search.strategicChoice;
        const now = batch.windows.find((w) => w.index === i)?.domain?.search
          .strategicChoice;
        assert(
          row?.protection?.length &&
            old &&
            now &&
            hash(old.bindings) === hash(now.bindings),
          "corp_draw:comparison_binding",
        );
        return {
          equalActions: i,
          firstDifference: {
            index: i,
            before: reference.game.actionSequence[i]!.actionType,
            after: game.actionSequence[i]!.actionType,
          },
        };
      }
      assert.equal(
        reference.game.actionSequence[i]!.stateHashAfter,
        game.actionSequence[i]!.stateHashAfter,
        "corp_draw:state_drift",
      );
    }
    assert.equal(
      reference.commands.length,
      commands.length,
      "corp_draw:length",
    );
    return { equalActions: count, firstDifference: null };
  }
  // A short, repeatable check needs no new private archive.
  console.log(
    JSON.stringify({
      schema: drawFunding ? "corp-draw-funding-v1" : "corp-first-click-v1",
      ...(drawFunding
        ? {
            reference: drawComparison(),
            drawComparisons: batch.drawComparisons,
          }
        : {}),
      version,
      actions: game.actions,
      control,
      comparisons: windows.flatMap((w) =>
        w.decision?.firstClick
          ? [
              {
                index: w.index,
                selected: w.decision.selected,
                command: w.execution.command,
                ...w.decision.firstClick,
              },
            ]
          : [],
      ),
    }),
  );
} else {
  const markdown = renderCorpDecisions(report);
  const parent = resolve("docs/Berichte");
  mkdirSync(parent, { recursive: true });
  const output = mkdtempSync(
    join(
      parent,
      linear
        ? "Corp-Linear-"
        : measured
          ? "Corp-Teilwahl-"
          : maestro
            ? "Corp-Maestro-"
            : standard
              ? "Corp-Standardwahl-"
              : fundedInstallations
                ? "Corp-Einbaufolgen-"
                : fundingPurposes
                  ? "Corp-Geldauftraege-"
                  : "Corp-Planvergleich-",
    ),
  );
  const evidence = plannerReport ? { ...report, digest: hash(report) } : report;
  writeFileSync(join(output, "Entscheidungen.json"), JSON.stringify(evidence), {
    flag: "wx",
  });
  writeFileSync(join(output, "Bericht.md"), markdown, { flag: "wx" });
  console.log(output);
}
