import { applyAction, hashState, type CorpTurnStep } from "@netgrid/engine";
import { expect, it, vi } from "vitest";
import * as choices from "../plans/corp-strategy-choice";
import * as search from "../plans/corp-position-search";
import {
  scheduleCorpSearch,
  type CorpSearchObservation,
  type Refinement,
} from "../plans/corp-search-schedule";
import { releaseAiMatchRuntime } from "../runtime/match-runtime-memory";
import { meisterOpening } from "./meister-opening.test-support";
import { diagnose, corp } from "./meister-money-clicks.test-support";
import { validateCompetitionPriceReceipt } from "./corp-plan-comparison-explanation";
import { explainSearchCoverage } from "./corp-search-coverage";
import { verifyReplay } from "./corp-fort.test-support";
import { leadingCommandPrices } from "./corp-plan-ranking";

type State = ReturnType<typeof meisterOpening>;
const methods = ["uniform", "guided"] as const;
type Method = (typeof methods)[number];

// Exercise the original native matchers and projections in the opposite
// delivery order. Keep the planner's reference and all obligations intact.
function reverseStep(step: CorpTurnStep): CorpTurnStep {
  if (!step.known) return step;
  const reversed = [...step.continuations].reverse().map((move) => ({
    ...move,
    project: () => reverseStep(move.project()),
  }));
  return {
    ...step,
    continuations: [...reversed, ...reversed],
  };
}

function decide(state: State, method: Method, reverse = false) {
  const compare = choices.compareCorpStrategies;
  const project = search.positionOutlooks;
  const reversedSteps =
    reverse &&
    vi
      .spyOn(search, "positionOutlooks")
      .mockImplementation((forecast, ...rest) =>
        project(
          {
            ...forecast,
            start: (id) => reverseStep(forecast.start(id)),
          },
          ...rest,
        ),
      );
  const reversedOffers =
    reverse &&
    vi
      .spyOn(choices, "compareCorpStrategies")
      .mockImplementation(
        (request, s, batch, first, locked, free, additional, ...rest) =>
          compare(
            request,
            { ...s, offers: [...s.offers].reverse() },
            {
              ...batch,
              lines: [...batch.lines, ...batch.lines].reverse(),
              ...(batch.strategicStarts
                ? { strategicStarts: [...batch.strategicStarts].reverse() }
                : {}),
            },
            first,
            locked,
            free,
            additional && ((forts) => [...additional(forts)].reverse()),
            ...rest,
          ),
      );
  try {
    const { state: after, summary } = diagnose(
      state,
      "Maestro",
      corp,
      true,
      true,
      reverse,
      false,
      undefined,
      method,
    );
    const c = summary.probe.search!.strategicChoice!;
    const obs = summary.observation!;
    const choice = summary.legal.find((a) => a.id === summary.choice)!;
    expect(c.bindings[c.selected]!.action).toBe(choice.id);
    expect(summary.route).toMatchObject({
      actionId: choice.id,
      stateVersion: state.stateVersion,
      stepId: summary.step,
    });
    expect(summary.after.randomCounter).toBe(summary.before.randomCounter);
    expect(obs.search?.method).toBe(method);
    return { after, summary, choice, c, obs };
  } finally {
    if (reversedSteps) reversedSteps.mockRestore();
    if (reversedOffers) reversedOffers.mockRestore();
  }
}

function inspectOpening(result: ReturnType<typeof decide>, method: Method) {
  const { c, summary, obs } = result;
  const { rows, leaders } = validateCompetitionPriceReceipt(c);
  const actions = summary.legal;
  const ids = actions.map((a) => a.id).sort();
  const admission = summary.probe.independentActions!;
  expect(new Set(ids).size).toBe(17);
  expect(admission.reviews.map((a) => a.actionId).sort()).toEqual(ids);
  expect(c.actionReviews!.map((a) => a.action).sort()).toEqual(ids);
  expect(rows).toHaveLength(15);
  expect(obs.searchLimit).toBe(64);
  const trial = obs.search!;
  const receipt = c.competition!;
  if (!("searchCoverage" in receipt) || !receipt.searchCoverage)
    throw Error("missing search receipt");
  const coverage = explainSearchCoverage(
    obs,
    receipt.searchCoverage.map((r) => ({
      nodes: r.visits,
      limited: !r.complete,
    })),
  )!;
  expect(coverage.covered).toBe(15);
  expect(coverage.visits).toBe(64);
  expect(trial.commands).toBe(16);
  expect(trial.groups).toHaveLength(16);
  expect(
    trial.groups.filter((g) => g.boundary === "turn_complete"),
  ).toHaveLength(15);
  expect(trial.refinements.length).toBeGreaterThan(0);
  expect(trial.refinements[0]!.visit).toBe(trial.coverageVisits + 1);
  const measured = trial.groups.filter((g) => g.boundary === "turn_complete");
  const counts = measured.map((g) => g.visits);
  if (method === "uniform") {
    expect(Math.max(...counts) - Math.min(...counts)).toBeLessThanOrEqual(1);
  } else {
    const proposals = measured.filter((g) => g.recommended);
    const alternatives = measured.filter((g) => !g.recommended);
    expect(proposals.length).toBeGreaterThan(0);
    expect(alternatives.length).toBeGreaterThan(0);
    expect(Math.max(...proposals.map((g) => g.visits))).toBeGreaterThan(
      Math.max(...alternatives.map((g) => g.visits)),
    );
  }
  expect(
    obs.previews.some(
      (p) => p.stop === "same_rank" || p.stop === "branch_limit",
    ),
  ).toBe(false);
  expect(
    obs.previews
      .filter((p) => p.visit === "pending")
      .every((p) => p.value === null && p.stop === "budget"),
  ).toBe(true);
  for (const action of actions) {
    const review = c.actionReviews!.find((r) => r.action === action.id)!;
    if (action.type === "end_turn") {
      expect(review).toMatchObject({ slots: [], reason: "unused_capacity" });
      continue;
    }
    expect(review.slots).toHaveLength(1);
    const slot = review.slots[0]!;
    expect(c.bindings[slot]!.action).toBe(action.id);
    expect(trial.groups[slot]!.action).toBe(action.id);
    const row = rows!.find((r) => r.index === slot);
    if (action.type === "draw_card") {
      expect(row).toBeUndefined();
      expect(trial.groups[slot]!.boundary).toBe("information_boundary");
      expect(obs.previews.filter((p) => p.option === slot)).toEqual([
        expect.objectContaining({
          path: ["draw_card"],
          stop: "information_boundary",
          value: null,
        }),
      ]);
      continue;
    }
    expect(review).toMatchObject({ reason: "priced", value: row!.total });
    expect(
      row!.endings!.some((end) => end.visit! <= trial.coverageVisits),
    ).toBe(true);
    for (const ending of row!.endings!)
      expect(obs.previews.find((p) => p.visit === ending.visit)).toMatchObject({
        option: slot,
        path: ending.path,
        stop: "turn_complete",
      });
  }
  const wall = actions.find(
    (a) => a.definition === 450 && a.target === "new_remote",
  )!;
  const fort = c.bindings.findIndex((b) => b.action === wall.id);
  const price = rows!.find((row) => row.index === fort)!;
  const cash = price.endings!.find(
    (e) => e.path.join("/") === "install_card/gain_credit/gain_credit",
  )!;
  expect(obs.previews.find((p) => p.visit === cash.visit)).toMatchObject({
    position: { after: { cash: summary.credits + 2 } },
  });
  const alternative = price.endings!.find(
    (e) => e.path.join("/") === "install_card/gain_credit/install_card",
  );
  expect(alternative).toBeDefined();
  expect(alternative!.visit).not.toBe(cash.visit);
  // A freely installed asset elsewhere is not an economic authorization
  // to occupy the concrete fort or to count a subsequent activation.
  const masons = actions.find((a) => a.definition === 529)!;
  const corridor = actions.find(
    (a) => a.definition === 451 && a.target === "new_remote",
  )!;
  const other = c.bindings.findIndex((b) => b.action === corridor.id);
  expect(obs.previews).toContainEqual(
    expect.objectContaining({
      option: other,
      followUps: [{ source: masons.source, server: "r1" }],
      visit: "excluded",
      stop: "no_current_campaign",
      value: null,
    }),
  );
  return { rows: rows!, leaders, fort, cash, price, wall };
}

it.each(methods)(
  "Entscheidung 8 behält bei %s alle Einstiege und führt den Geldweg frei aus",
  (method) => {
    const start = meisterOpening(45);
    releaseAiMatchRuntime(start.matchId);
    try {
      const first = decide(start, method);
      const { price, fort, leaders, cash, wall } = inspectOpening(
        first,
        method,
      );
      expect(leaders).toEqual([fort]);
      expect(first.choice.id).toBe(wall.id);
      expect(first.summary.owner).toBe("corp.defend_servers");
      expect(
        first.summary.currentCommitment!.corpForecastTie!.goal,
      ).toMatchObject({
        source: wall.source,
        site: "new_remote",
      });
      expect(price.total).toBeCloseTo(-9 + (3 * 4) / 45);
      expect(cash.total).toBe(price.total);
      expect(price.fort).toMatchObject({
        status: "protected",
        site: "r1",
        ice: [wall.source],
        earlier: 4 / 45,
        jointRez: 6,
        funds: 5,
      });
      const second = decide(first.after, method);
      const last = decide(second.after, method);
      for (const step of [second, last]) {
        expect(step.choice.type).toBe("gain_credit");
        expect(step.summary.owner).toBe("corp.economy");
        expect(step.summary.previousCommitment!.corpForecastTie).toBeDefined();
      }
      expect(last.after.corp.credits).toBe(11);
      expect(last.after.corp.servers.find((s) => s.id === "r1")).toMatchObject({
        root: [],
        ice: [wall.source],
      });
      verifyReplay(start, last.after);

      // Reversing both admission and projected offerings must leave real
      // prices, ownership, follow-up memory and replay unchanged.
      releaseAiMatchRuntime(start.matchId);
      const other = decide(start, method, true);
      expect(other.c.bindings).toEqual(first.c.bindings);
      expect(other.c.competition).toEqual(first.c.competition);
      expect(other.obs.search).toEqual(first.obs.search);
      expect(other.obs.previews).toEqual(first.obs.previews);
      expect(other.summary.after).toEqual(first.summary.after);
      expect(other.summary.currentCommitment).toEqual(
        first.summary.currentCommitment,
      );
      expect(other.summary.route).toEqual(first.summary.route);
      const command = {
        matchId: start.matchId,
        side: "corp" as const,
        actionId: first.choice.id,
        clientKnownStateVersion: start.stateVersion,
      };
      expect(
        applyAction(start, {
          ...command,
          clientKnownStateVersion: start.stateVersion - 1,
        }),
      ).toMatchObject({ ok: false, error: { code: "ERR_STALE_STATE" } });
      expect(
        applyAction(start, { ...command, actionId: "unknown" }),
      ).toMatchObject({ ok: false, error: { code: "ERR_UNKNOWN_ACTION" } });
      expect(hashState(start)).toBe(first.summary.before.hash);
    } finally {
      releaseAiMatchRuntime(start.matchId);
    }
  },
);

it.each(methods)(
  "trennt bei %s die 46er Nachstellung und die Finanzierungsgrenze",
  (method) => {
    const start = meisterOpening(46);
    releaseAiMatchRuntime(start.matchId);
    try {
      const first = decide(start, method);
      const { cash, fort, rows } = inspectOpening(first, method);
      expect(first.c.selected).toBe(fort);
      expect(cash.total).toBeCloseTo(-9 + (3 * 4) / 46);
      const groups = first.c.commandGroups!;
      const merged = structuredClone(first.c);
      merged.commandGroups![fort] = first.c.reference;
      expect(() => validateCompetitionPriceReceipt(merged)).toThrow(
        "command_binding",
      );
      const diverted = structuredClone(first.c);
      diverted.bindings[fort]!.allocationSource = "foreign-source";
      expect(() => validateCompetitionPriceReceipt(diverted)).toThrow(
        "command_binding",
      );

      // Different goals can name one executable command. Keep every quote,
      // use its best measured price once and retain the reference on a tie.
      const source = rows.find((r) => r.index === first.c.reference)!;
      const duplicate = { ...source, index: first.c.bindings.length };
      const repeated = [duplicate, source];
      const commands = [...groups, groups[source.index]!];
      expect(leadingCommandPrices(repeated, source.index, commands)).toEqual([
        source,
      ]);
      duplicate.total += 1;
      expect(leadingCommandPrices(repeated, source.index, commands)).toEqual([
        duplicate,
      ]);

      releaseAiMatchRuntime(start.matchId);
      const scarce = decide(meisterOpening(45, 8), method);
      const short = inspectOpening(scarce, method);
      expect(short.cash.total).toBe(-9);
      expect(short.cash.fort).toMatchObject({
        status: "protected",
        earlier: 0,
      });
      expect(scarce.c.selected).not.toBe(short.fort);
    } finally {
      releaseAiMatchRuntime(start.matchId);
    }
  },
);

it("bindet das Grundgeld für die Abwehr an das vorgesehene ICE und sein Fort", () => {
  const start = meisterOpening(45, 1);
  releaseAiMatchRuntime(start.matchId);
  try {
    const { c, summary, obs } = decide(start, "guided");
    const payment = summary.legal.find((a) => a.type === "gain_credit")!;
    const slots = c.actionReviews!.find((a) => a.action === payment.id)!.slots;
    const recipients = slots.map((slot) => c.options[slot]!.funding?.kind);
    expect(recipients).toContain("defense");
    const recipient = slots[recipients.indexOf("defense")]!;
    expect(obs.previews).toContainEqual(
      expect.objectContaining({
        visit: "excluded",
        option: recipient,
        stop: "defense_recipient_changed",
        value: null,
      }),
    );
  } finally {
    releaseAiMatchRuntime(start.matchId);
  }
});

it("schützt verschiedene Empfänger und verteilt die Vertiefung pro Befehl", () => {
  // Two contracts compete for one payment. Two other commands each have
  // one module offer, only the last still has an open funding question.
  const groups = [0, 0, 2, 3, 4].map((command, option) => ({
    option,
    command,
    action: "action-" + command,
    partition: "need-" + option,
    recommended: option === 2 || option === 3,
  }));
  function run(method: Method, limit = 7) {
    const queues = groups.map(({ option }) =>
      option === 4
        ? []
        : Array.from(
            { length: 4 },
            (_, depth): { option: number; effect?: Refinement } =>
              option === 3 && depth === 2
                ? { option, effect: "funding" }
                : { option },
          ),
    );
    const order: number[] = [];
    let report: CorpSearchObservation | undefined;
    scheduleCorpSearch(
      { method, groups },
      queues,
      limit,
      (node) => {
        order.push(node.option);
        return "turn_complete";
      },
      groups.map(() => ({ stop: "information_boundary" })),
      (result) => {
        report = result;
      },
    );
    expect(report!.commands).toBe(4);
    expect(report!.groups[4]).toMatchObject({
      boundary: "information_boundary",
      visits: 0,
    });
    expect(report!.coverageVisits).toBe(Math.min(limit, 4));
    return { report: report!, order };
  }
  const uniform = run("uniform");
  const guided = run("guided");
  expect(uniform.order).toEqual([0, 1, 2, 3, 2, 3, 0]);
  expect(guided.order).toEqual([0, 1, 2, 3, 3, 2, 2]);
  expect(guided.report.refinements[0]).toMatchObject({
    option: 3,
    visit: 5,
    reason: "module_offer",
    effect: "funding",
  });
  const cut = run("guided", 3);
  expect(cut.order).toEqual([0, 1, 2]);
  expect(cut.report.refinements).toEqual([]);
  expect(cut.report.groups[3]).toMatchObject({
    visits: 0,
    pending: 4,
    boundary: "budget",
  });
});
