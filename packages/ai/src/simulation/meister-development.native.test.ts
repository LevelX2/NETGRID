import { getLegalActions, hashState } from "@netgrid/engine";
import { expect, it } from "vitest";
import { releaseAiMatchRuntime } from "../runtime/match-runtime-memory";
import { rankCorpPlans, type Price } from "./corp-plan-ranking";
import { validateCompetitionPriceReceipt } from "./corp-plan-comparison-explanation";
import { play, verifyReplay } from "./corp-fort.test-support";
import {
  corp,
  diagnose,
  developmentPosition,
} from "./meister-money-clicks.test-support";

it.each([
  { card: 424, remote: true, due: 2 },
  { card: 424, remote: false, due: 2 },
  { card: 405, remote: true, due: 2 },
  { card: 432, remote: true, due: 1 },
])(
  "F executes the priced development on the same agenda and fort %j",
  ({ card, remote, due }) => {
    // Both income operations compete with the same voluntary install.
    // First keep the original three-card HQ. All three free clicks can
    // preserve that hand. With an HQ Interface this no longer reduces
    // the exposure compared to installing the agenda.
    const params = { cards: [card, 493, 502], remote };
    const ordinary = diagnose(developmentPosition(params), "Maestro");
    const free = ordinary.summary.probe.search!.strategicChoice!;
    const priced = validateCompetitionPriceReceipt(free).rows!;
    const kept = priced.find((r) =>
      free.options[r.index]!.outlook!.steps.every(
        (s) => s.type === "gain_credit",
      ),
    )!;
    const project = priced.find(
      (r) => free.bindings[r.index]!.additionalScore,
    )!;
    expect(kept.hold?.cards).toBe(3);
    expect(kept.attack.exposure).toBeLessThan(project.attack.exposure);
    expect(kept.hold).toMatchObject({
      counted: false,
      site: { status: "unproved" },
    });
    if (card === 405) {
      expect(project.total).toBeGreaterThan(kept.total);
      expect(free.selected).toBe(project.index);
    } else {
      expect(kept.total).toBeGreaterThan(project.total);
      expect(free.selected).toBe(kept.index);
    }
    expect(project.contested).toMatchObject({ funded: true, next: true });
    expect(free.options[kept.index]!.outlook!.steps.map((s) => s.type)).toEqual(
      ["gain_credit", "gain_credit", "gain_credit"],
    );
    const opening = developmentPosition({ ...params, hqMulti: true });
    const agenda = opening.corp.hq.find(
      (id) => opening.cardInstances[id]!.definitionId === card,
    )!;
    releaseAiMatchRuntime(opening.matchId);
    try {
      let state = opening;
      const steps: string[] = [];
      const first = diagnose(state, "Maestro", corp, true, true);
      const { summary } = first;
      const receipt = summary.probe.search!.strategicChoice!;
      const binding = receipt.bindings[receipt.selected]!;
      expect(binding).toMatchObject({
        action: summary.choice,
        site: remote ? "r1" : "new_remote",
        additionalScore: true,
        priority: "P4",
      });
      expect(summary.legal.find((a) => a.id === summary.choice)).toMatchObject({
        type: "install_card",
        source: agenda,
        target: binding.site,
      });
      expect(summary.owner).toBe("corp.score_agenda");
      const { rows } = validateCompetitionPriceReceipt(receipt);
      expect(rows!.find((r) => r.index === receipt.selected)).toMatchObject({
        protected: false,
        contested: { funded: true, next: true, theftWins: false },
        schedule: { kind: "next", advance: 3, access: 1 },
        attack: { terminal: false },
      });
      state = first.state;
      steps.push("install_card");
      const site = state.corp.servers.find((s) => s.root.includes(agenda))!.id;
      if (remote) expect(site).toBe(binding.site);
      else expect(state.corp.servers.filter((s) => !opening.corp.servers.some((old) => old.id === s.id)).map((s) => s.id)).toEqual([site]);
      for (let i = 0; i < 2; i++) {
        const result = diagnose(state, "Maestro", corp, true, true);
        const move = result.summary.legal.find(
          (a) => a.id === result.summary.choice,
        )!;
        if (i < due) {
          expect(move).toMatchObject({ type: "advance_card", source: agenda });
          expect(result.summary.owner).toBe("corp.score_agenda");
        }
        steps.push(move.type);
        state = result.state;
      }
      expect(steps).toEqual(
        receipt.options[receipt.selected]!.outlook!.steps.map((s) => s.type),
      );
      expect(state.cardInstances[agenda]!.advancementCounters).toBe(due);
      expect(state.corp.credits).toBe(due === 2 ? 11 : 16);
      expect(state.corp.servers.find((s) => s.id === site)!.root).toContain(
        agenda,
      );
      expect(state.corp.scoreArea).not.toContain(agenda);
      for (const [side, type] of [
        ["corp", "end_turn"],
        ["runner", "end_turn"],
        ["corp", "mandatory_draw"],
      ] as const)
        state = play(
          state,
          getLegalActions(state, side).find((a) => a.type === type)!,
        );
      for (const type of [
        "advance_card",
        "advance_card",
        "advance_card",
        "score_agenda",
      ]) {
        const result = diagnose(state, "Maestro", corp, true, true);
        expect(
          result.summary.legal.find((a) => a.id === result.summary.choice),
        ).toMatchObject({
          type,
          source: agenda,
        });
        state = result.state;
      }
      expect(state.corp.scoreArea).toContain(agenda);
      expect(state.corp.credits).toBe(due === 2 ? 8 : 13);
      verifyReplay(opening, state);
    } finally {
      releaseAiMatchRuntime(opening.matchId);
    }
  },
);

// Preserve the original four-card counterexample. An open search at a
// different slot must not hide a measured, less exposed way to keep the
// agenda. The real controller still chooses the first action only.
it.each([
  { card: 424, remote: true },
  { card: 424, remote: false },
  { card: 405, remote: true },
  { card: 432, remote: true },
])(
  "G prices all measured ways of holding against the development %j",
  ({ card, remote }) => {
    const opening = developmentPosition({
      cards: [card, 493, 582, 567],
      remote,
    });
    const a = diagnose(opening, "Maestro");
    const b = diagnose(opening, "Maestro", corp, true, false, true);
    const c = a.summary.probe.search!.strategicChoice!;
    const receipt = c.competition!;
    const { rows, partial } = validateCompetitionPriceReceipt(c);
    expect(partial).toBe(true);
    expect(b.summary.probe.search!.strategicChoice!.competition).toEqual(
      receipt,
    );
    expect(hashState(a.state)).toBe(hashState(b.state));
    expect(c.values).toBeNull();
    expect(receipt).toMatchObject({
      comparisonScope: "measured_paths",
      reason: "change",
    });
    if (!("searchCoverage" in receipt) || !receipt.searchCoverage)
      throw Error("Missing measured paths");
    const coverage = receipt.searchCoverage;
    expect(
      coverage.reduce((sum, item) => sum + item.visits, 0),
    ).toBeLessThanOrEqual(Math.max(24, coverage.length * 4));
    expect(coverage.filter((r) => r.visits > 0)).toHaveLength(
      coverage.length - 1,
    );
    expect(coverage.some((r) => !r.complete)).toBe(true);
    const byType = (type: string, definition?: number) => {
      const action = a.summary.legal.find(
        (l) =>
          l.type === type &&
          (!definition || l.definition === definition) &&
          (type !== "install_card" ||
            l.target === (remote ? "r1" : "new_remote")),
      )!;
      const index = c.bindings.findIndex((b) => b.action === action.id);
      expect(index).toBeGreaterThanOrEqual(0);
      return index;
    };
    const operation = byType("play_operation", 493),
      credit = byType("gain_credit"),
      install = byType("install_card", card);
    expect(c.reference).toBe(operation);
    expect(c.selected).toBe(credit);
    // The original holds are all still reached. Score now also admits
    // last-click placements after two payments. Their unvisited nodes
    // must keep each parent open without contributing a price.
    expect(coverage[operation]).toMatchObject({
      visits: 3,
      firstMeasured: true,
      complete: false,
    });
    expect(coverage[credit]).toMatchObject({
      visits: 6,
      firstMeasured: true,
      complete: false,
    });
    const waiting = a.summary.observation!.previews.filter(
      (p) =>
        (p.option === operation || p.option === credit) &&
        p.visit === "pending",
    );
    expect(new Set(waiting.map((p) => p.path.join("/")))).toEqual(
      new Set([
        "play_operation/gain_credit/install_card",
        "gain_credit/play_operation/install_card",
        "gain_credit/gain_credit/install_card",
      ]),
    );
    const copy = opening.corp.hq.find(
      (id) => opening.cardInstances[id]!.definitionId === card,
    )!;
    for (const pending of waiting) {
      expect(pending).toMatchObject({
        stop: "budget",
        preferred: false,
        value: null,
      });
      expect(pending.incomeComparison).toBeUndefined();
      expect(pending.followUps).toHaveLength(2);
      const target = pending.followUps[1]!;
      expect(target.source).toBe(copy);
      let at = opening;
      for (const type of pending.path.slice(0, 2)) {
        const action = getLegalActions(at, "corp").find(
          (a) =>
            a.type === type &&
            (type !== "play_operation" ||
              at.cardInstances[a.source]!.definitionId === 493),
        )!;
        at = play(at, action);
      }
      expect(at.corp.clicks).toBe(1);
      expect(
        getLegalActions(at, "corp").some(
          (a) =>
            a.type === "install_card" &&
            a.source === copy &&
            a.payload?.serverId === target.server,
        ),
      ).toBe(true);
      verifyReplay(opening, at);
    }
    expect(coverage[install]!.visits).toBeGreaterThanOrEqual(3);
    expect(coverage[install]).toMatchObject({
      firstMeasured: true,
      complete: remote,
    });
    const upgrade = c.options.findIndex((o) => o.rootActivation === "unpriced");
    const target = a.summary.legal.find(
      (l) => l.id === c.bindings[upgrade]!.action,
    )!;
    expect(target).toMatchObject({
      definition: 582,
      type: "install_card",
      target: "rd",
    });
    // The effect cannot be priced by deferring this exact placement
    // to the second click. No sibling may claim that unknown receipt.
    for (const index of [operation, credit, install])
      expect(a.summary.observation!.previews).toContainEqual(
        expect.objectContaining({
          option: index,
          visit: "excluded",
          stop: "root_activation_not_in_native_forecast",
          followUps: [{ source: target.source, server: target.target }],
          value: null,
        }),
      );
    expect(
      rows
        ?.filter((r) => !c.bindings[r.index]!.directAction)
        .map((r) => r.index)
        .sort(),
    ).toEqual([credit, operation, install, upgrade].sort());
    expect(c.options[upgrade]!.outlook!.steps[0]).toMatchObject({
      type: "install_card",
      inactiveRoot: true,
    });
    expect(rows!.find((r) => r.index === upgrade)).toMatchObject({
      optionalPlacement: true,
    });
    expect(coverage[byType("draw_card")]).toMatchObject({
      visits: 0,
      firstMeasured: false,
      stop: "information_boundary",
    });
    const agenda = rows!.find((r) => r.index === install)!;
    expect(c.bindings[install]).toMatchObject({
      additionalScore: true,
      site: remote ? "r1" : "new_remote",
    });
    expect(agenda).toMatchObject({
      protected: false,
      contested: { next: true, funded: true, theftWins: false },
      schedule: { advance: 3, access: 1 },
    });
    expect(
      agenda.endings!.some(
        (e) => e.path[0] === "install_card" && e.path[1] === "advance_card",
      ),
    ).toBe(true);
    const paid = rows!.find((r) => r.index === operation)!;
    const full = rows!.find((r) => r.index === credit)!;
    expect(agenda.total > paid.total).toBe(card === 405);
    expect(full.total).toBeGreaterThan(agenda.total);
    expect(full.total).toBeGreaterThan(paid.total);
    expect(paid.attack.exposure).toBeLessThan(agenda.attack.exposure);
    expect(full.attack.exposure).toBeLessThan(paid.attack.exposure);
    const hashes = new Set<string>();
    for (const held of [paid, full]) {
      const endpoint = c.options[held.index]!.outlook!;
      expect(held.total).toBe(Math.max(...held.endings!.map((e) => e.total)));
      expect(held.attack.maximum).toBe(agenda.attack.maximum);
      expect(held.hold).toMatchObject({
        cards: held === paid ? 3 : 4,
        window: "second",
      });
      expect(endpoint.after.cash).toBe(held === paid ? 19 : 16);
      expect(endpoint.steps.map((s) => s.type)).toEqual(
        held === paid
          ? ["play_operation", "gain_credit", "gain_credit"]
          : ["gain_credit", "gain_credit", "gain_credit"],
      );
      // Replay every priced sibling, including all three placements
      // of the operation. Only the no-spend path keeps four HQ cards.
      for (const end of held.endings!) {
        let next = opening;
        for (const type of end.path) {
          expect(["gain_credit", "play_operation"]).toContain(type);
          const action = getLegalActions(next, "corp").find(
            (a) =>
              a.type === type &&
              (a.type !== "play_operation" ||
                next.cardInstances[a.source]!.definitionId === 493),
          )!;
          next = play(next, action);
        }
        const played = end.path.includes("play_operation");
        expect(end.total).toBe(played ? paid.total : full.total);
        expect(next.corp.credits).toBe(played ? 19 : 16);
        expect(next.corp.hq).toHaveLength(played ? 3 : 4);
        expect(next.corp.clicks).toBe(0);
        verifyReplay(opening, next);
        if (played) hashes.add(hashState(next));
      }
    }
    expect(full.endings!.map((e) => e.path)).toEqual(
      expect.arrayContaining([
        ["gain_credit", "play_operation", "gain_credit"],
        ["gain_credit", "gain_credit", "play_operation"],
        ["gain_credit", "gain_credit", "gain_credit"],
      ]),
    );
    expect(hashes.size).toBe(1);
    const wrong = structuredClone(c);
    Object.assign(wrong.competition!, {
      comparisonScope: "first_measured_paths",
    });
    expect(() => validateCompetitionPriceReceipt(wrong)).toThrow(
      "corp_explanation:comparison_coverage",
    );
    const inflated = structuredClone(c);
    const ends = inflated.competition!.rows!.find(
      (row) => row.index === credit,
    )!.endings!;
    const sibling = ends.find((end) => end.path.includes("play_operation"))!;
    Object.assign(sibling, { total: full.total + 1 });
    expect(() => validateCompetitionPriceReceipt(inflated)).toThrow(
      "corp_explanation:ending_price",
    );
  },
);

it.each([[424], [424, 493]].map((cards) => ({ cards })))(
  "G keeps a certified project when exposure stays equal %j",
  ({ cards }) => {
    const opening = developmentPosition({ cards });
    const { summary } = diagnose(opening, "Maestro");
    const receipt = summary.probe.search!.strategicChoice!;
    const slot = receipt.bindings.findIndex((b) => b.additionalScore);
    expect(receipt.bindings[slot]).toMatchObject({ site: "r1" });
    const option = receipt.options[slot]!;
    expect(option.outlook!.steps.map((s) => s.type)).toEqual([
      "install_card",
      "advance_card",
      "advance_card",
    ]);
    expect(option.outlook!.before.attack).toMatchObject({
      maximum: 3,
      exposure: 3,
      terminal: false,
    });
    expect(option.outlook!.after.attack).toMatchObject({
      maximum: 3,
      exposure: 3,
      terminal: false,
    });
    const { rows } = validateCompetitionPriceReceipt(receipt);
    if (cards.length === 1) {
      expect(receipt.competition!.reason).toBe("change");
      expect(rows).toHaveLength(3);
      const alternate = rows!.find(r => r.sameAgendaProject === slot)!;
      expect(receipt.options[alternate.index]!.exposedInstall).toBeDefined();
      expect(alternate.total).toBe(rows!.find(r => r.index === slot)!.total);
      expect(rows!.some((r) => r.index === receipt.reference)).toBe(false);
      expect(rows!.find((r) => r.index === slot)).toMatchObject({
        protected: false,
        contested: { next: true, funded: true, theftWins: false },
      });
      expect(rows!.find((r) => r.index === slot)!.total).toBeGreaterThan(
        rows!.find((r) => r.index !== slot && r !== alternate)!.total,
      );
      expect(receipt.selected).toBe(slot);
      expect(summary.legal.find((a) => a.id === summary.choice)).toMatchObject({
        type: "install_card",
        target: "r1",
        definition: 424,
      });
      const draw =
        receipt.competition && "drawReview" in receipt.competition
          ? receipt.competition.drawReview?.draws.find(
              (d) => d.index === receipt.reference,
            )?.best
          : undefined;
      expect(draw!.estimate.value).toBeLessThan(
        rows!.find((r) => r.index === slot)!.total,
      );
    } else {
      expect(receipt.competition).toMatchObject({
        reason: "change",
        risk: { allowed: true, reason: "no_extra_exposure", extra: 0 },
      });
      expect(receipt.selected).toBe(slot);
      expect(rows!.find((r) => r.index === slot)).toMatchObject({
        protected: false,
        contested: { next: true, funded: true, theftWins: false },
      });
    }
  },
);

it.each([582, 502])(
  "J keeps the full HQ, one payout and both agenda projects distinct with %i",
  (support) => {
    const opening = developmentPosition({
      cards: [424, 405, 493, support, 567],
    });
    let double!: Price;
    const first = diagnose(
      opening,
      "Maestro",
      corp,
      true,
      false,
      false,
      false,
      support === 502
        ? (row) => {
            double = row;
          }
        : undefined,
    );
    const second = diagnose(opening, "Maestro", corp, true, false, true);
    const c = first.summary.probe.search!.strategicChoice!;
    expect(second.summary.probe.search!.strategicChoice!.competition).toEqual(
      c.competition,
    );
    const { rows } = validateCompetitionPriceReceipt(c);
    const installs = c.bindings.flatMap((b, i) =>
      b.additionalScore ? [i] : [],
    );
    expect(installs).toHaveLength(2);
    const candidates = installs.map(
      (index) => rows!.find((r) => r.index === index)!,
    );
    expect(candidates.map((r) => r.schedule!.points).sort()).toEqual([2, 3]);
    for (const candidate of candidates) {
      const sources = rows!.filter((r) => r.sameAgendaProject === candidate.index);
      expect(sources).toHaveLength(1);
      const action = (index: number) =>
        first.summary.legal.find((a) => a.id === c.bindings[index]!.action)!;
      expect(action(sources[0]!.index)).toMatchObject({
        source: action(candidate.index).source,
        target: "new_remote",
      });
      const kept = candidate.contested!.holdingWindows!;
      expect(kept.map((h) => h.index)).toEqual(
        rows!.filter((r) => r !== candidate && r.sameAgendaProject !== candidate.index).map((r) => r.index),
      );
      expect(kept.every((h) => h.window === "second")).toBe(true);
      expect(candidate.attack).toMatchObject({ maximum: 5, terminal: false });
      expect(candidate.hold).toMatchObject({ counted: false, cards: 4 });
      expect(candidate.contested).toMatchObject({
        next: true,
        theftWins: false,
      });
    }
    const full = rows!.find((r) => r.hold?.cards === 5 && !r.hold.counted)!;
    const winner = rows!.find((r) => r.index === c.selected)!;
    expect(winner.total).toBeGreaterThanOrEqual(full.total);
    if (winner !== full) {
      expect(c.bindings[winner.index]).toMatchObject({
        directAction: true,
        site: "hq",
      });
      expect(first.summary.choice).toBe(c.bindings[winner.index]!.action);
    }
    const single = rows!.find((r) => r.index === c.reference)!;
    expect(full.hold).toMatchObject({
      cards: 5,
      counted: false,
      site: { status: "unproved" },
    });
    expect(full.attack.exposure).toBe(2);
    expect(single.hold).toMatchObject({
      cards: 4,
      counted: false,
      site: { status: "unproved" },
    });
    expect(single.attack.exposure).toBe(2.5);
    expect(c.options[full.index]!.outlook!.after.cash).toBe(16);
    expect(c.options[single.index]!.outlook!.after.cash).toBe(19);
    expect(candidates.every((r) => r.total < single.total)).toBe(true);
    if (support === 582) {
      const owned = rows!.filter((r) => !c.bindings[r.index]!.directAction);
      expect(owned).toHaveLength(5);
      const placement = owned.find(
        (r) => c.options[r.index]!.rootActivation === "unpriced",
      )!;
      expect(placement.optionalPlacement).toBe(true);
      expect(c.options[placement.index]!.outlook!.steps[0]?.inactiveRoot).toBe(
        true,
      );
      return;
    }
    // With two approved receipts the other head must still reach both
    // operations. Restrict only this ranking probe to the former subset.
    // Its three prices and windows are all from this real search.
    expect(double.hold?.cards).toBe(3);
    expect(double.attack.exposure).toBeCloseTo(10 / 3, 8);
    const best = rows!.find((r) => r.index === double.index)!;
    expect(best.endings).toContainEqual(
      expect.objectContaining({ total: double.total, hold: double.hold }),
    );
    expect(best.total).toBeGreaterThan(double.total);
    const former = [double, ...candidates].sort((a, b) => a.index - b.index);
    const combined = rankCorpPlans(former, double.index);
    const smaller = candidates.find((row) => row.schedule!.points === 2)!;
    const larger = candidates.find((row) => row.schedule!.points === 3)!;
    expect(combined.leaders).toEqual([smaller.index]);
    expect(combined.risk).toMatchObject({
      allowed: true,
      against: larger.index,
      reason: "no_extra_exposure",
      extra: -0.5,
    });
    // The sibling now outranks double income. Check the original
    // risk trade-off separately, once more with only the paid hold.
    const result = rankCorpPlans(
      former.filter((r) => r !== larger),
      double.index,
    );
    expect(result).toMatchObject({
      reason: "change",
      risk: { allowed: true, reason: "earlier_score" },
    });
    const elected = candidates.find((r) => r.index === result.leaders[0])!;
    expect(elected.schedule!.points).toBe(2);
    const risk = result.risk!;
    expect(installs).not.toContain(risk.against);
    const held = former.find((r) => r.index === risk.against)!;
    expect(held.hold).toMatchObject({ counted: false, credited: 0 });
    expect(risk.extra).toBeCloseTo(
      elected.attack.exposure - held.attack.exposure,
      8,
    );
    expect(risk.extra).toBeGreaterThan(0);
    expect(risk.cost).toBeCloseTo(
      held.components.exposure - elected.components.exposure,
      8,
    );
    expect(risk.gain).toBeGreaterThan(risk.cost);
    // A sibling may still have the highest scalar for some *other*
    // agenda. Only the clock of the proposed install can prove a gain.
    const testClock = (shorter: boolean) =>
      rankCorpPlans(
        former.map((row) =>
          row === elected
            ? {
                ...row,
                contested: {
                  ...row.contested!,
                  holdingWindows: shorter
                    ? [{ index: double.index, window: "next" as const }]
                    : [],
                },
              }
            : row,
        ),
        double.index,
      );
    expect(testClock(true).risk).toMatchObject({
      reason: "no_time_saved",
      allowed: false,
    });
    expect(testClock(false).risk).toMatchObject({
      reason: "no_hold",
      allowed: false,
    });
  },
);

it("J compares a contested agenda with the other install, never with itself", () => {
  const opening = developmentPosition({
    cards: [424, 405, 493, 582],
    hqMulti: true,
  });
  const { summary } = diagnose(opening, "Maestro");
  const c = summary.probe.search!.strategicChoice!;
  const { rows } = validateCompetitionPriceReceipt(c);
  const elected = rows!.find((r) => r.index === c.selected)!;
  const sibling = rows!.find((r) => r !== elected && r.contested)!;
  expect(elected.schedule?.points).toBe(3);
  expect(sibling.schedule?.points).toBe(2);
  const holdingIndexes = elected.contested!.holdingWindows!.map((h) => h.index);
  const otherIndexes = rows!.filter((r) => r !== elected && r.sameAgendaProject !== elected.index).map((r) => r.index);
  const orderIndependent = (indexes: number[]) => [...indexes].sort((a, b) => a - b);
  expect(orderIndependent(holdingIndexes)).toEqual(orderIndependent(otherIndexes));
  expect(c.competition).toMatchObject({
    reason: "change",
    risk: {
      against: sibling.index,
      allowed: true,
      reason: "no_extra_exposure",
    },
  });
});
