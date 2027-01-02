import { beforeAll, expect, it } from "vitest";
import { hashState } from "@netgrid/engine";
import { classicFormatProfile, createDeckSnapshot } from "@netgrid/decks";
import { RUNTIME_CARDS } from "../ai-hints";
import { releaseAiMatchRuntime } from "../runtime/match-runtime-memory";
import {
  explainCorpDecisions,
  maestroPlanCompetition,
  simulateAiGame,
  type CorpStrategyBatch,
} from "../simulation";
import type { AiSimulationAppliedActionCapture } from "./ai-simulation-config";
import { actions, play, read, verifyReplay } from "./corp-fort.test-support";
import {
  explainPlanCompetition,
  validateCompetitionPriceReceipt,
} from "./corp-plan-comparison-explanation";
import { rankCorpPlans, type Price } from "./corp-plan-ranking";
import { deck } from "./corp-strategy-choice.test-support";
import {
  diagnose,
  passRunnerAndDraw,
} from "./meister-money-clicks.test-support";

// Two copies of KI-Sicherheitsdirektoren. The last click can put either
// one in a new fort or follow the existing recommendation to protect HQ.
const historical = deck("standard_corp_trq10_a3_2");
const profile = classicFormatProfile("unlimited");
// Controlled counterpart: Systematic Layoffs now correctly accelerates the
// agendas held in HQ. The intended earlier-install tie requires no such
// operation. Use a recovery operation inactive on turn one. With Fetch
// 4.0.1 at R&D the free opening leaves both copies in HQ, but the
// installation must justify extra exposure. Filter isolates equal risk.
function openingDeck(rdIce: 455 | 456) {
  return createDeckSnapshot(
    {
      ...historical,
      deckId: historical.sourceDeckId + "-no-score-acceleration-" + rdIce,
      cards: historical.cards.map((entry) =>
        entry.cardId === 516
          ? { ...entry, cardId: 515 }
          : entry.cardId === 456
            ? { ...entry, cardId: rdIce }
            : entry,
      ),
      createdAt: "2026-12-13",
      updatedAt: "2026-12-13",
    },
    { profile, cardsById: RUNTIME_CARDS, requireAiSupported: true },
    { rulesBaselineId: profile.rulesBaselineIds[0]! },
  );
}
const corp = openingDeck(455);
const config = {
  matchId: "meister-count-c45ec4e3-014",
  seed: "be3236504cda103b38e1768f0a4412099318f497c3354f9577eb66467e90d2d4",
  simulationRngSeed:
    "f6b5810847be9cb94eecda1d3f66a79848933c8aa383d647bca5572f00d2ab5f",
  maxActions: 6,
  rulesFormatId: "unlimited",
  corpDifficulty: "hard",
  runnerDifficulty: "hard",
  corpProfileId: "corp-maestro-v0.1-hard",
  deckSnapshots: {
    corp,
    runner: deck("standard_runner_ice_destruction_runner"),
  },
  replayPolicy: "always",
} as const;

function opening() {
  const batches: CorpStrategyBatch[] = [];
  const last: AiSimulationAppliedActionCapture[] = [];
  const game = simulateAiGame({
    ...config,
    corpOrderTrial: { ...maestroPlanCompetition, searchMethod: "reference" },
    corpDecisionDetails: true,
    corpStrategyCapture: (b) => batches.push(b),
    diagnosticAppliedActionCapture: (step) => {
      if (step.side === "corp" && step.stateBefore.corp.clicks === 1)
        last.push(step);
    },
  });
  expect(game.errors).toEqual([]);
  expect(game.replayOk).toBe(true);
  expect(last).toHaveLength(1);
  const step = last[0]!;
  const batch = batches[0]!;
  const w = batch.windows.find((w) => w.index === step.actionIndex)!;
  const c = w.domain!.search.strategicChoice!;
  return { batch, w, c, step };
}

// Isolate the original no-extra-exposure decision. A free second click now
// installs the agenda immediately. Take the income first using native offers.
function fundedComparison() {
  const snapshot = openingDeck(456);
  const steps: AiSimulationAppliedActionCapture[] = [];
  const game = simulateAiGame({
    ...config,
    deckSnapshots: { ...config.deckSnapshots, corp: snapshot },
    maxActions: 3,
    diagnosticAppliedActionCapture: (step) => steps.push(step),
  });
  expect(game.errors).toEqual([]);
  expect(game.replayOk).toBe(true);
  const start = steps.at(-1)!.stateAfter;
  expect(start.corp.clicks).toBe(3);
  const held = (definition: number) =>
    start.corp.hq.find(
      (id) => start.cardInstances[id]!.definitionId === definition,
    )!;
  const protectedRd = play(
    start,
    read(start, "corp", "install_card", held(456), "rd"),
  );
  const funded = play(
    protectedRd,
    read(protectedRd, "corp", "play_operation", held(502)),
  );
  const result = diagnose(funded, "Maestro", snapshot);
  verifyReplay(start, result.state);
  const c = result.summary.probe.search!.strategicChoice!;
  return { c, funded, result };
}
let controlled: ReturnType<typeof fundedComparison>;

let position: ReturnType<typeof opening>;
beforeAll(() => {
  position = opening();
  controlled = fundedComparison();
}, 30000);

it("vergleicht nach der Finanzierung beide Einbauten ohne zusätzliches Zugriffsrisiko", () => {
  const { c, funded, result } = controlled;
  const copies = funded.corp.hq.filter(
    (id) => funded.cardInstances[id]!.definitionId === 401,
  );
  expect(copies).toHaveLength(2);
  const installs = copies.map(
    (id) => read(funded, "corp", "install_card", id, "new_remote").actionId,
  );
  const candidates = c.bindings.flatMap((b, i) =>
    installs.includes(b.action) ? [i] : [],
  );
  expect(candidates).toHaveLength(2);
  expect(candidates).toContain(c.selected);
  expect(c.bindings[c.reference]?.site).toBe("hq");
  expect(validateCompetitionPriceReceipt(c).reason).toBe("change");
  expect(c.competition).toMatchObject({
    tieBreak: {
      method: "funded_turn",
      linearLeaders: candidates,
      selected: c.selected,
      installRisk: {
        against: c.reference,
        allowed: true,
        reason: "no_extra_exposure",
        extra: 0,
      },
    },
  });
  const selected = installs.indexOf(result.summary.choice);
  expect(selected).toBeGreaterThanOrEqual(0);
  expect(
    result.state.corp.servers.some((s) => s.root.includes(copies[selected]!)),
  ).toBe(true);
});

it("bindet eine von zwei gleichwertigen Agenden an Einbau, Erklärung und Replay", () => {
  const { batch, w, c, step } = position;
  const { stateBefore, stateAfter, legalAction } = step;
  expect(explainCorpDecisions(batch)).toHaveLength(batch.windows.length);
  const copies = stateBefore.corp.hq.filter(
    (id) => stateBefore.cardInstances[id]!.definitionId === 401,
  );
  expect(copies).toHaveLength(2);
  const installs = copies.map((id) =>
    read(stateBefore, "corp", "install_card", id, "new_remote"),
  );
  const candidates = c.bindings.flatMap((b, i) =>
    installs.some((a) => a.actionId === b.action) ? [i] : [],
  );
  expect(candidates).toHaveLength(2);
  expect(candidates).toContain(c.selected);
  const other = candidates.find((i) => i !== c.selected)!;
  const selected = c.bindings[c.selected]!;
  expect(c.bindings[c.reference]?.site).toBe("hq");
  expect(c).toMatchObject({
    block: null,
    independentComparison: true,
    competition: {
      reason: "change",
      leaders: [c.selected],
      tieBreak: {
        method: "funded_turn",
        linearLeaders: candidates,
        selected: c.selected,
        comparisons: [{ against: other, criterion: "stable_action" }],
        installRisk: { allowed: true, against: c.reference },
      },
      risk: { allowed: true, against: other },
    },
  });
  expect(w.comparison!.winner).toMatchObject({
    candidate: selected.candidate,
    plan: selected.plan,
    module: "corp.score_agenda",
    stepFingerprint: selected.step,
    invocation: selected.invocation,
  });
  expect(legalAction).toMatchObject(
    installs.find((a) => a.actionId === selected.action)!,
  );
  expect(legalAction.actionId).toBe(selected.action);
  expect(step.application).toMatchObject({
    kind: "direct",
    command: {
      actionId: selected.action,
      clientKnownStateVersion: stateBefore.stateVersion,
    },
  });
  expect(stateAfter.randomCounter).toBe(stateBefore.randomCounter);
  const installed = legalAction.source!;
  const fort = stateAfter.corp.servers.find((s) => s.root.includes(installed))!;
  expect(fort.ice).toEqual([]);
  expect(stateAfter.corp.hq).toContain(copies.find((id) => id !== installed));
  verifyReplay(stateBefore, stateAfter);

  const receipt = c.competition!;
  if (!("tieBreak" in receipt) || receipt.tieBreak?.method !== "funded_turn")
    throw Error("missing comparison");
  const { tieBreak, ...unresolved } = receipt;
  expect(() =>
    validateCompetitionPriceReceipt({ ...c, competition: unresolved }),
  ).toThrow("funded_turn");
  const { installRisk, ...unproved } = tieBreak;
  expect(installRisk?.reason).toBe("earlier_score");
  expect(() =>
    validateCompetitionPriceReceipt({
      ...c,
      competition: { ...receipt, tieBreak: unproved },
    }),
  ).toThrow("funded_turn");
  if (!("risk" in receipt) || !receipt.risk) throw Error("missing hold");
  const { risk, ...missingHold } = receipt;
  expect(risk.reason).toBe("no_extra_exposure");
  expect(() =>
    validateCompetitionPriceReceipt({ ...c, competition: missingHold }),
  ).toThrow("agenda_risk");
  expect(() =>
    explainPlanCompetition(batch, w, {
      ...c,
      bindings: c.bindings.map((b, i) =>
        i === c.selected ? { ...b, invocation: c.bindings[other]!.invocation } : b,
      ),
    }),
  ).toThrow("competition_binding");

  // The earlier score is reachable, not guaranteed. Both branches start
  // from the actual installation and consume only current LegalActions.
  const end = play(stateAfter, read(stateAfter, "corp", "end_turn"));
  let score = passRunnerAndDraw(end);
  try {
    for (let i = 0; i < 4; i++)
      score = diagnose(score, "Maestro", corp, true, true).state;
    expect(score.corp.scoreArea).toContain(installed);
    expect(score.corp.credits).toBe(stateAfter.corp.credits - 3);
    verifyReplay(stateBefore, score);
  } finally {
    releaseAiMatchRuntime(end.matchId);
  }
  let run = play(end, read(end, "runner", "start_run", undefined, fort.id));
  for (let i = 0; i < 2 && actions(run, "runner", "continue_run").length; i++)
    run = play(run, read(run, "runner", "continue_run"));
  run = play(run, read(run, "runner", "access_card"));
  run = play(run, read(run, "runner", "steal_agenda"));
  expect(run.runner.scoreArea).toContain(installed);
  verifyReplay(stateBefore, run);
}, 30000);

it("wählt mit und ohne ausführliche Diagnose dieselbe Aktion wie der reguläre H-Spieler", () => {
  const { stateBefore, stateAfter, legalAction } = position.step;
  const last: AiSimulationAppliedActionCapture[] = [];
  const game = simulateAiGame({
    ...config,
    corpOrderTrial: { ...maestroPlanCompetition, searchMethod: "reference" },
    corpStrategyCapture: () => {},
    diagnosticAppliedActionCapture(step) {
      if (step.actionIndex === position.step.actionIndex) last.push(step);
    },
  });
  expect(game.errors).toEqual([]);
  expect(game.replayOk).toBe(true);
  expect(last).toHaveLength(1);
  expect(hashState(last[0]!.stateBefore)).toBe(hashState(stateBefore));
  expect(last[0]!.legalAction.actionId).toBe(legalAction.actionId);
  expect(hashState(last[0]!.stateAfter)).toBe(hashState(stateAfter));
  const live = diagnose(stateBefore, "Maestro", corp);
  expect(live.summary.choice).toBe(legalAction.actionId);
  expect(live.summary.after.hash).toBe(hashState(stateAfter));
}, 30000);

it("bleibt bei umgekehrten Angeboten stabil und erhält den Vergleich vor Etappe 2", () => {
  const { stateBefore, stateAfter, legalAction } = position.step;
  for (const method of [undefined, "uniform", "guided", "pre_stage_2"] as const) {
    const { summary } = diagnose(
      stateBefore, "Maestro", corp, true, false, true, false, undefined, method,
    );
    const c = summary.probe.search!.strategicChoice!;
    validateCompetitionPriceReceipt(c);
    if (method === "pre_stage_2") {
      expect(c.competition?.reason).toBe("tie");
      expect(c.selected).toBe(c.reference);
      expect(c.bindings[c.selected]!.site).toBe("hq");
    } else {
      expect(summary.choice).toBe(legalAction.actionId);
      expect(summary.owner).toBe("corp.score_agenda");
      expect(summary.after.hash).toBe(hashState(stateAfter));
    }
  }
}, 30000);

// Isolate the switch decision on the native offers. Vary only the terms
// under examination. Keep the two separate holding windows of each copy.
function pair() {
  const { c } = controlled;
  const prices = validateCompetitionPriceReceipt(c).rows!;
  const prior = prices.find((r) => r.index === c.reference)!;
  const first = prices.find((r) => r.index === c.selected)!;
  const second = prices.find((r) => r.index !== first.index && r.contested)!;
  expect(first.total).toBeGreaterThan(prior.total);
  expect(first.total).toBe(second.total);
  const rank = (
    leaders: Price[],
    options = c.options,
    commands?: number[],
    reference = prior,
  ) =>
    rankCorpPlans(
      [reference, ...leaders].sort((a, b) => a.index - b.index),
      c.reference, 7, undefined, undefined, true, false, undefined, true,
      { options, bindings: c.bindings }, commands,
    );
  return { c, prior, first, second, rank };
}

it("erhält den Vorsprung bei zweiter Kopie und gibt demselben Befehl keine zweite Stimme", () => {
  const { c, prior, first, second, rank } = pair();
  for (const row of [first, second])
    expect(rank([row])).toMatchObject({ reason: "change", leaders: [row.index] });
  expect(rank([first, second])).toMatchObject({
    reason: "change",
    leaders: [first.index],
    tieBreak: { method: "funded_turn" },
  });
  const commands = c.bindings.map((_, i) => (i === second.index ? first.index : i));
  const single = rank([first, second], c.options, commands);
  expect(single.reason).toBe("change");
  expect(single.leaders).toHaveLength(1);
  expect(single.tieBreak).toBeUndefined();
  const equal = rank([first, second], c.options, undefined, {
    ...prior,
    total: first.total,
  });
  expect(equal.reason).toBe("tie");
  expect(equal.leaders).toContain(prior.index);
});

it("zieht bei gleichem Preis mehr freie Credits und einen kleineren Angriff vor", () => {
  const { c, first, second, rank } = pair();
  for (const criterion of ["free_credits", "exposure"] as const) {
    const outlook = c.options[second.index]!.outlook!;
    const attack = { ...outlook.after.attack! };
    const after = { ...outlook.after, attack };
    if (criterion === "free_credits") after.free++;
    else attack.exposure--;
    const options = c.options.map((o, i) =>
      i === second.index ? { ...o, outlook: { ...outlook, after } } : o,
    );
    const result = rank([first, { ...second, attack }], options);
    expect(result).toMatchObject({ reason: "change", leaders: [second.index] });
    if (criterion === "free_credits") {
      expect(result.tieBreak).toMatchObject({
        comparisons: [{ against: first.index, criterion }],
      });
    } else {
      // Leaving the first copy in HQ under a smaller attack already
      // vetoes its installation before the tie comparison.
      expect(result.switchExcluded).toEqual([
        { index: first.index, reason: "increased_risk" },
      ]);
      expect(result.tieBreak).toBeUndefined();
    }
  }
});

it("behält alle Risikosperren bei zwei gleich teuren Einbauten bei", () => {
  const { first, second, rank } = pair();
  const cases: [
    Partial<NonNullable<Price["contested"]>>,
    Partial<Price["attack"]>,
    string,
  ][] = [
    [{ next: false }, {}, "no_score_next"],
    [{ funded: false }, {}, "shortfall"],
    [{ theftWins: true }, {}, "theft_wins"],
    [{ holdingWindows: [] }, {}, "no_hold"],
    [{}, { terminal: true }, "new_terminal"],
    [{}, { maximum: first.attack.maximum + 1 }, "higher_maximum"],
  ];
  for (const [terms, attack, reason] of cases) {
    const blocked = [first, second].map((r) => ({
      ...r,
      contested: { ...r.contested!, ...terms },
      attack: { ...r.attack, ...attack },
    }));
    expect(rank(blocked)).toMatchObject({ reason: "tie" });
    expect(rank([blocked[0]!])).toMatchObject({
      risk: { allowed: false, reason },
    });
    expect(rank([blocked[0]!, second])).toMatchObject({
      reason: "change",
      leaders: [second.index],
      switchExcluded: [{ index: first.index }],
    });
  }
});

it("bezahlt mehr Zugriff nur mit Zeitgewinn und Fortschritt, auch bei gleicher Spitze", () => {
  const { c, prior, first, second, rank } = pair();
  const before = {
    ...prior,
    attack: { ...prior.attack, exposure: prior.attack.exposure - 0.6 },
  };
  for (const cost of [7.8, 10, 12]) {
    // At 12 a liquidity benefit still makes the scalar score higher.
    // It cannot pay the extra risk of installing the agenda.
    const leaders = [first, second].map((r) => ({
      ...r,
      total: before.total + 10 + 3 - cost,
      components: {
        ...r.components, timing: 7, potential: 3, liquidity: 3, exposure: -cost,
      },
    }));
    const both = rank(leaders, c.options, undefined, before);
    if (cost < 10) {
      expect(both).toMatchObject({
        reason: "change",
        tieBreak: {
          installRisk: { allowed: true, reason: "earlier_score", gain: 10, cost },
        },
        risk: { allowed: true, reason: "no_extra_exposure" },
      });
    } else {
      expect(both.reason).toBe("tie");
      expect(both.tieBreak).toBeUndefined();
      expect(rank([leaders[0]!], c.options, undefined, before)).toMatchObject({
        reason: "increased_risk",
        risk: { reason: "insufficient_progress", gain: 10, cost, allowed: false },
      });
    }
  }
});
