import {
  applyAction,
  getLegalActions,
  hashState,
  type CorpTurnStep,
} from "@netgrid/engine";
import { expect, it, vi } from "vitest";
import * as choices from "../plans/corp-strategy-choice";
import * as search from "../plans/corp-position-search";
import { beginCorpObservation } from "../plans/corp-decision-observation";
import { meisterOpening } from "./meister-opening.test-support";
import { compareTurnLinePriorities } from "../plans/turn-remainder-search";
import { diagnose, finalChoice } from "./meister-money-clicks.test-support";
import { validateCompetitionPriceReceipt } from "./corp-plan-comparison-explanation";

function reverse(step: CorpTurnStep): CorpTurnStep {
  if (!step.known) return step;
  return {
    ...step,
    continuations: [...step.continuations].reverse().map((move) => ({
      ...move,
      project: () => reverse(move.project()),
    })),
  };
}

type Summary = ReturnType<typeof diagnose>["summary"];

function checkOpening(summary: Summary) {
  const { legal, probe, observation, choice } = summary;
  const admission = probe.independentActions!;
  const comparison = probe.search!.strategicChoice!;
  const { rows, leaders, reason } = validateCompetitionPriceReceipt(comparison);
  const views = comparison.actionReviews!;
  const ids = legal.map((a) => a.id).sort();
  expect(new Set(ids).size).toBe(17);
  for (const list of [
    admission.legal.map((a) => a.actionId),
    admission.reviews.map((r) => r.actionId),
    views.map((r) => r.action),
  ])
    expect(list.sort()).toEqual(ids);

  const visits = observation!.previews;
  expect(observation!.searchLimit).toBe(64);
  expect(visits.filter((p) => typeof p.visit === "number")).toHaveLength(60);
  expect(rows).toHaveLength(15);
  expect(reason).toBe("tie");
  expect(leaders).toHaveLength(14);
  expect(comparison.selected).toBe(comparison.reference);
  expect(comparison.bindings[comparison.selected]!.action).toBe(choice);
  expect(legal.find((a) => a.id === choice)).toMatchObject({
    type: "install_card",
    target: "hq",
    definition: 450,
  });
  expect(summary.owner).toBe("corp.defend_servers");

  for (const a of legal) {
    const owner = admission.reviews.find((r) => r.actionId === a.id)!;
    const review = views.find((r) => r.action === a.id)!;
    if (a.type === "end_turn") {
      expect(owner.status).toBe("existing");
      expect(
        admission.legal.find((l) => l.actionId === a.id)!.completion,
      ).toEqual({
        unusedClicks: 3,
        excessCards: 0,
        creditsDue: 0,
        installRezOnly: 0,
        free: { cardExits: 0, other: 0, rez: 1, scores: 0 },
      });
      expect(review).toMatchObject({ slots: [], reason: "unused_capacity" });
      expect(review).not.toHaveProperty("value");
      continue;
    }
    expect(review.slots).toHaveLength(1);
    const index = review.slots[0]!;
    const binding = comparison.bindings[index]!;
    expect(binding.action).toBe(a.id);
    // An unknown Economy route still has an executable direct H binding.
    if (a.definition === 529 || a.type === "rez_card") {
      expect(owner).toMatchObject({ owner: "corp.economy", status: "unknown" });
      expect(binding.directAction).toBe(true);
    } else if (a.id === choice || a.type === "gain_credit") {
      expect(owner.status).toBe("existing");
    } else {
      expect(owner).toMatchObject({
        owner:
          a.type === "draw_card"
            ? "corp.hand_and_agenda_management"
            : "corp.defend_servers",
        status: "bound_alternative",
      });
    }
    const row = rows!.find((r) => r.index === index);
    if (a.type === "draw_card") {
      expect(review).toMatchObject({
        reason: "information_boundary",
        boundary: "information_boundary",
      });
      expect(review).not.toHaveProperty("conditionalValue");
      expect(row).toBeUndefined();
      expect(visits.filter((p) => p.option === index)).toEqual([
        expect.objectContaining({
          path: ["draw_card"],
          stop: "information_boundary",
          value: null,
        }),
      ]);
      continue;
    }
    const total = a.type === "rez_card" ? -10 : -9;
    if (total === -9) expect(leaders).toContain(index);
    else expect(leaders).not.toContain(index);
    expect(review).toMatchObject({ reason: "priced", value: total });
    expect(row!.total).toBe(total);
    expect(row!.endings).toHaveLength(1);
    const end = row!.endings![0]!;
    expect(visits.find((p) => p.visit === end.visit)).toMatchObject({
      option: index,
      path: end.path,
      stop: "turn_complete",
    });
  }
}

it("traces every legal start of the 46-card reconstruction through the native comparison", () => {
  checkOpening(diagnose(meisterOpening(46), "Maestro").summary);
});

it("isolates module points from price and tie-breaking, then varies only continuation order", () => {
  const compare = vi.spyOn(choices, "compareCorpStrategies");
  const project = vi.spyOn(search, "positionOutlooks");
  try {
    const start = meisterOpening(45);
    const { summary } = diagnose(start, "Maestro");
    checkOpening(summary);
    const original = summary.probe.search!.strategicChoice!;
    const [request, source, batch, first, locked, free, ...rest] =
      compare.mock.calls.find((args) => args[5])!;
    expect(locked).toBe(false);
    const [forecast, ...projection] = project.mock.lastCall!;
    const ends = project.mock.results.at(-1)!.value;
    const candidate = first.steps[0]!.candidateId;
    expect(first.steps).toHaveLength(1);
    expect(first.valueClaims).toMatchObject([
      { contributionKind: "risk_reduction" },
    ]);
    expect(first.valueClaims[0]!.amount).toBeGreaterThan(0);
    expect(first.evaluationValues.defense).toBeGreaterThan(0);
    expect(first.moduleCandidatePreferenceRank).toBeGreaterThan(0);
    expect(first.rootPreferenceRank).toBeGreaterThan(0);

    // Re-enter the actual free comparison after generic admission and ranking.
    // Change the real head and its one-step line, never the chosen reference.
    for (const patch of [
      { rootPreferenceRank: 0 },
      { moduleCandidatePreferenceRank: 0 },
      { evaluationValues: { ...first.evaluationValues, defense: -10000 } },
      { valueClaims: first.valueClaims.map((c) => ({ ...c, amount: 0 })) },
    ]) {
      const updated = { ...first, ...patch };
      if ("rootPreferenceRank" in patch)
        expect(compareTurnLinePriorities(first, updated)).toBeLessThan(0);
      const offers = source.offers.map((o) =>
        o.head.candidateId === candidate
          ? {
              ...o,
              rootPreferenceRank: updated.rootPreferenceRank!,
              moduleCandidatePreferenceRank:
                updated.moduleCandidatePreferenceRank!,
              head: {
                ...o.head,
                evaluationValues: updated.evaluationValues,
                valueClaims: updated.valueClaims,
              },
            }
          : o,
      );
      const change = (line: typeof first) =>
        line.lineId === first.lineId ? updated : line;
      const { receipt: result } = choices.compareCorpStrategies(
        { ...request, observation: beginCorpObservation(source.input) },
        { ...source, offers },
        {
          ...batch,
          lines: batch.lines.map(change),
          ...(batch.strategicStarts
            ? { strategicStarts: batch.strategicStarts.map(change) }
            : {}),
        },
        updated,
        locked,
        free,
        ...rest,
      );
      // The native forecast cache must have reused the same paths and facts.
      expect(project.mock.results.at(-1)!.value).toBe(ends);
      expect(result.bindings).toEqual(original.bindings);
      expect(result.reference).toBe(original.reference);
      const facts = result.options[result.reference]!.forecast;
      expect(facts.values).toEqual(updated.evaluationValues);
      expect(facts.benefits.map((b) => b.amount)).toEqual(
        updated.valueClaims.map((c) => c.amount),
      );
      expect(result.actionReviews).toEqual(original.actionReviews);
      expect(result.competition).toEqual(original.competition);
      expect(result.selected).toBe(original.selected);
    }

    // Same roots, native matchers, plan checks, rank classes and budget. Only
    // reverse the presented continuations before the existing search prunes.
    const observed = beginCorpObservation(source.input);
    projection[9] = observed;
    search.positionOutlooks(
      {
        ...forecast,
        start: (id) => reverse(forecast.start(id)),
      },
      ...projection,
    );
    const regular = summary.observation!;
    expect(observed.searchLimit).toBe(regular.searchLimit);
    const completed = (o: typeof observed) =>
      o.previews.filter(
        (p) => typeof p.visit === "number" && p.stop === "turn_complete",
      );
    expect(
      observed.previews.filter((p) => typeof p.visit === "number"),
    ).toHaveLength(60);
    const before = completed(regular);
    const after = completed(observed);
    expect(after.map((p) => p.option).sort()).toEqual(
      before.map((p) => p.option).sort(),
    );
    for (const end of before)
      expect(after.find((p) => p.option === end.option)!.followUps).not.toEqual(
        end.followUps,
      );
    const wall = summary.legal.find(
      (a) => a.definition === 450 && a.target === "new_remote",
    )!;
    const slot = original.bindings.findIndex((b) => b.action === wall.id);
    for (const [o, site, cash] of [
      [regular, "hq", 8],
      [observed, "rd", 6],
    ] as const) {
      const path = completed(o).find((p) => p.option === slot)!;
      expect(path.followUps.map((p) => p.server)).toEqual([site, site]);
      expect(path.position!.after.cash).toBe(cash);
      expect(
        o.previews.filter((p) => p.option === slot && p.visit === "pending"),
      ).toContainEqual(
        expect.objectContaining({
          option: slot,
          visit: "pending",
          stop: "budget",
          path: ["install_card", "gain_credit", "gain_credit"],
        }),
      );
    }
    const command = {
      matchId: start.matchId,
      side: "corp" as const,
      actionId: summary.choice,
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
    expect(hashState(start)).toBe(summary.before.hash);
  } finally {
    compare.mockRestore();
    project.mockRestore();
  }
});

it("admits and executes Forderungseinzug on the last click only when its five credits are available", () => {
  const low = finalChoice([493], 4);
  const exact = structuredClone(low);
  exact.corp.credits++;
  const operation = getLegalActions(exact, "corp").find(
    (a) => a.type === "play_operation",
  )!;
  expect(
    getLegalActions(low, "corp").some((a) => a.type === "play_operation"),
  ).toBe(false);
  const short = diagnose(low, "Maestro").summary;
  expect(short.legal.find((a) => a.id === short.choice)!.type).toBe(
    "gain_credit",
  );
  expect(short.after.credits).toBe(5);
  const funded = diagnose(exact, "Maestro").summary;
  expect(funded.choice).toBe(operation.actionId);
  expect(funded.after.credits).toBe(9);
  const comparison = funded.probe.search!.strategicChoice!;
  const { rows } = validateCompetitionPriceReceipt(comparison);
  for (const action of [
    operation,
    getLegalActions(exact, "corp").find((a) => a.type === "gain_credit")!,
  ]) {
    const index = comparison.bindings.findIndex(
      (b) => b.action === action.actionId,
    );
    expect(rows!.find((r) => r.index === index)!.total).toBe(-3);
  }
});
