import { bestEndingSlots } from "../../packages/ai/src/plans/corp-position-search";
import { fortOpportunity } from "../../packages/ai/src/simulation/corp-fort-opportunity";
import { positionBoard } from "../../packages/ai/src/plans/corp-position-value";
import { rankCorpPlans } from "../../packages/ai/src/simulation/corp-plan-ranking";
import { compareLinearEndings } from "../../packages/ai/src/simulation/corp-linear-comparison";
import { readCorpIceInstallFacts } from "../../packages/ai/src/corp/defense/ice-install-facts";
import { agendaTerms } from "../../packages/ai/src/simulation/corp-draw-runner-window";
import assert from "node:assert/strict";
import {
  createCorpTurnForecast,
  type CorpTurnStep,
  type CorpTurnForecast,
} from "../../packages/engine/src/index";
import type { AiSimulationAppliedActionCapture as Capture } from "../../packages/ai/src/simulation/ai-simulation-config";
import {
  simulateAiGame,
  maestroPlanCompetition,
  assertAiInputIsSideSafe,
} from "../../packages/ai/src/simulation";
import { assessCorpAgendaWindowRisk } from "../../packages/ai/src/corp/defense/corp-agenda-window-risk";
import { forecastScoreWindows } from "../../packages/ai/src/simulation/corp-score-windows";
import { config, load, folder } from "./source.mts";
import { recordCommand } from "../lib/corp-decision-control.mts";
import { hash } from "../corp-paired-decks.mts";
import { read, save } from "../meister-c3/development.mts";

type Window = ReturnType<CorpTurnForecast["wait"]>;
function probe(d: Capture) {
  const { input, stateBefore, legalAction } = d;
  const stored = load("7").data;
  const w = stored.windows.find((w) => w.index === d.actionIndex)!;
  const ice = w.priorities.find(
    (p) => p.executed && p.beneficiary === "corp.defend_servers",
  )!;
  const agenda = w.priorities.find(
    (p) => !p.executed && p.beneficiary === "corp.score_agenda",
  )!;
  for (const p of [ice, agenda]) {
    const line = w.observation.lines.find((l) => l.candidate === p.candidate);
    assert(
      line &&
        p.priority === "P3" &&
        line.priority === "P3" &&
        p.cause.category === "urgency",
    );
    assert.deepEqual(line.obligations, {
      requiredObligationIds: ["priority-band:P3"],
      satisfiedObligationIds: ["priority-band:P3"],
      deferredObligationIds: [],
      violatedObligationIds: [],
    });
    assert.equal(
      input.legalActions.filter((a) => a.actionId === p.action).length,
      1,
    );
  }
  assert.equal(ice.action, legalAction.actionId);
  assert(w.decision);
  assert.equal(w.decision.block, "priority");
  assert.equal(w.decision.options.length, 1);
  assert.equal(w.decision.options[0]?.binding.action, ice.action);
  assert(
    w.decision.rejected.some(
      (r) => r.candidate === agenda.candidate && r.reason === "priority",
    ),
  );
  assert.equal(
    agenda.action,
    stored.windows.find((w) => w.index === d.actionIndex + 1)!.execution.action,
  );
  const target = input.legalActions.find((a) => a.actionId === agenda.action)!;
  const site = target.payload!.serverId;
  assert(typeof site === "string" && site === "r1");
  assert.equal(legalAction.payload?.serverId, "hq");
  const forecast = createCorpTurnForecast(stateBefore, true);
  const hq = forecast.start(ice.action),
    install = forecast.start(agenda.action);
  assert(hq.known && install.known);
  const check = w.observation.windowChecks.find(
    (c) => c.action === agenda.action && c.purpose === "score",
  )!;
  assert(check.pair != null);
  assert.equal(check.reserve, 3);
  const pair = w.observation.windowPairs[check.pair]!;
  assert.equal(pair.action, agenda.action);
  assert(pair.wait.knowledge === "known" && pair.install.knowledge === "known");
  assert(pair.wait.terminal && pair.install.terminal);
  function endpoint(window: Window) {
    if (!window.complete) return { open: window.reason };
    const v = window.projectedView;
    const projected = {
      ...input,
      playerView: { ...v, legalActions: [], publicEvents: [] },
      legalActions: [],
      eventTail: [],
    };

    const agendaAt = v.servers
      .find((s) => s.id === site)
      ?.root.find((c) => c.instanceId === target.source);
    const terms = agendaAt ? agendaTerms(projected, agendaAt) : undefined;
    if (terms?.status === "open") return { open: terms.reason };
    const held = terms ? terms.advance + terms.afterScore : 0;
    const risk = assessCorpAgendaWindowRisk(projected, held);
    const cash = v.own.credits;
    if (risk.knowledge !== "known") return { open: risk.reason };
    const schedule = agendaAt
      ? forecastScoreWindows(
          input,
          window,
          risk.jointRezCredits,
          target.source,
        )?.[0]
      : undefined;
    const hq = v.servers.find((s) => s.id === "hq")!;
    return {
      cash,
      held,
      ice: hq.ice.map((c) => ({
        id: c.instanceId,
        rez: c.rezCost,
        rezzed: c.rezzed,
        access: risk.servers.find((s) => s.serverId === "hq")
          ?.accessProbability,
      })),
      advances: agendaAt?.advancementCounters ?? (agendaAt ? 0 : null),
      schedule,
      risk,
    };
  }
  const before = positionBoard(
    input,
    input.playerView,
    forecast.wait(),
    false,
    true,
    undefined,
    true,
  );
  const windows = new WeakMap<object, Window>();
  windows.set(before, forecast.wait());
  const paths: {
    first: "defense" | "score";
    second: string;
    after: ReturnType<typeof positionBoard>;
  }[] = [];
  function row(head: Extract<CorpTurnStep, { known: true }>) {
    const endings = head.continuations
      .filter(
        (c) =>
          c.type === "gain_credit" ||
          c.type === "advance_card" ||
          (c.type === "install_card" &&
            [target.source, legalAction.source].includes(c.source) &&
            (site === c.server || c.server === "hq")),
      )
      .map((c) => {
        const action = {
          type: c.type,
          server: c.server,
          source: c.source,
          cost: c.credits,
        };
        const result = c.project();
        if (!result.known) return { action, open: result.reason };
        if (result.terminal || result.view.own.clicks !== 0)
          return { action, open: "not_end" };
        const inspected = endpoint(result.runnerWindow);
        // Price only full routes ending with the nominated agenda in r1.
        // Keep alternative destinations and open windows in the receipt.
        if (
          "risk" in inspected &&
          inspected.risk &&
          inspected.advances !== null &&
          (c.type !== "install_card" ||
            (c.source === target.source && c.server === site) ||
            (c.source === legalAction.source && c.server === "hq"))
        ) {
          const after = positionBoard(
            input,
            result.view,
            result.runnerWindow,
            false,
            true,
            undefined,
            true,
          );
          assert.equal(after.agendas, 1);
          // C2 reserves advancement first. The price projects a joint rez
          // budget before checking the deadline. Reject mismatched budgets.
          const { risk, held, cash, schedule } = inspected;
          const attack = after.attack!;
          assert.deepEqual(
            [attack.rez, attack.exposure, attack.maximum, attack.terminal],
            [
              risk.jointRezCredits,
              risk.conditionalPointExposure,
              risk.maximumAccessiblePoints,
              risk.terminalAccessPossible,
            ],
          );
          assert.equal(attack.hq, 1);
          assert(
            schedule &&
              schedule.kind === "next" &&
              schedule.jointRez === attack.rez &&
              schedule.access === 0,
          );
          assert(cash >= held + attack.rez);
          windows.set(after, result.runnerWindow);
          paths.push({
            first: head === hq ? "defense" : "score",
            second: c.type,
            after,
          });
        }
        return { action, ...inspected };
      });
    return { pass: endpoint(head.runnerWindow), endings };
  }
  const hqLine = row(hq),
    agendaLine = row(install);
  const prior = paths.findIndex(
    (p) => p.first === "defense" && p.second === "install_card",
  );
  assert(prior >= 0);
  const endings = compareLinearEndings(
    input.playerView.agendaPointsToWin,
    paths.map((p) => ({
      role: p.first,
      provider: p.first,
      outlook: {
        before,
        after: p.after,
        stop: "turn_complete",
        limited: false,
      },
    })),
    0,
    maestroPlanCompetition.developmentDiscount,
    undefined,
    (key, rez) =>
      forecastScoreWindows(input, windows.get(key), rez, target.source),
  );
  // Count each executable command once, even when two finishes tie.
  assert.deepEqual(
    paths.map((p) => p.first),
    ["defense", "score", "score", "score"],
  );
  assert(endings.rows);
  const rows = endings.rows.map((r, index) => {
    const after = paths[index]!.after;
    const fort = fortOpportunity(
      input,
      before,
      after,
      windows,
      !!r.hold?.counted,
    );
    return {
      ...r,
      index,
      attack: after.attack!,
      ...(fort ? { fort } : {}),
      total: r.total + (fort?.total ?? 0),
    };
  });
  const selected = bestEndingSlots(
    2,
    paths.slice(2).map(() => ({ option: 1 })),
    rows.map((r) => r.total),
  );
  const price = rankCorpPlans(
    selected.map((slot, index) => ({ ...rows[slot]!, index })),
    prior,
  );
  const reversed = paths.findIndex(
    (p) => p.first === "score" && p.second === "install_card",
  );
  assert(reversed > 0);
  const orderOnly = rankCorpPlans([rows[prior]!, rows[reversed]!], prior);
  assert.equal(orderOnly.reason, "tie");
  assert.equal(price.reason, "change");
  assert.deepEqual(price.leaders, [1]);
  const source = input.playerView.own.gripOrHq.find(
    (c) => c.instanceId === legalAction.source,
  );
  const iceFacts = readCorpIceInstallFacts(input, legalAction, source, "hq");
  assert(iceFacts.position === "not_excluded_by_position");
  assert(
    !iceFacts.profile.hasImmediateStop &&
      iceFacts.profile.hasEncounterDisruption,
  );
  return {
    iceFacts,
    paths,
    rows,
    selected,
    orderOnly,
    price,
    prior,
    seed: d.seed,
    version: w.version,
    index: w.index,
    input: hash(input),
    ice,
    agenda,
    wait: endpoint(forecast.wait()),
    hq: hqLine,
    install: agendaLine,
  };
}

const id = "7";
const baseline = load(id);
const early = read(folder + "/early-2-7.json");
assert.equal(early.base, baseline.digest);
assert.equal(early.digest, hash(early.trial));
const at = (data: typeof baseline.data, index: number) =>
  data.windows.find((w) => w.index === index)!;
for (const i of [4, 5])
  assert.deepEqual(at(early.trial, i), at(baseline.data, i));
const urgent = load("2");
const loss = at(urgent.data, 132);
assert(
  loss.priorities.some(
    (p) =>
      p.executed &&
      p.priority === "P2" &&
      p.cause.category === "loss" &&
      p.cause.reason === "terminal_central",
  ),
);
assert.equal(loss.execution.command, "draw_card");
let result: ReturnType<typeof probe> | undefined;
const steps: string[] = [];
const game = simulateAiGame({
  ...config(id),
  maxActions: 7,
  corpOrderTrial: maestroPlanCompetition,
  corpStrategyCapture() {},
  diagnosticAppliedActionCapture(d) {
    assert(
      assertAiInputIsSideSafe(d.input) &&
        !d.decision.fallbackUsed &&
        !d.decision.timeoutUsed,
    );
    steps.push(hash(recordCommand(d)));
    if (d.actionIndex === 4) result = probe(d);
  },
});
assert(game.replayOk && game.actions === 7);
assert.deepEqual(game.errors, []);
assert.deepEqual(steps, baseline.data.audit.steps.slice(0, 7));
assert(result);
console.log(JSON.stringify(result));
const name = process.argv[2];
if (name) {
  assert(/^[a-z0-9-]+$/.test(name));
  save(folder + "/" + name + ".json", {
    baseline: baseline.digest,
    early: early.digest,
    lossControl: urgent.digest,
    steps,
    result,
    final: game.finalStateHash,
    replay: game.replayOk,
  });
}
