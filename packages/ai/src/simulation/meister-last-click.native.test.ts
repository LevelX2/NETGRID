import { getLegalActions, hashState } from "@netgrid/engine";
import { planningCardFactsByDefinitionId } from "@netgrid/cards/planning";
import { expect, it } from "vitest";
import { releaseAiMatchRuntime } from "../runtime/match-runtime-memory";
import { validateCompetitionPriceReceipt } from "./corp-plan-comparison-explanation";
import { play, verifyReplay } from "./corp-fort.test-support";
import {
  corp,
  diagnose,
  meisterEMidgame,
  finalChoice,
} from "./meister-money-clicks.test-support";

it.each([
  { cards: [424, 405, 493, 582, 567], chosen: 424, markers: 5, points: [2, 3] },
  { cards: [424, 405], chosen: 424, markers: 5, points: [2, 3] },
  { cards: [424, 432, 493, 582, 567], chosen: 432, markers: 4, points: [3, 4] },
])(
  "H prices each last-click agenda and follows the selected copy through two Runner passes %j",
  ({ cards, chosen, markers, points }) => {
    const opening = finalChoice(cards);
    const inverse = diagnose(opening, "Maestro", corp, true, false, true);
    releaseAiMatchRuntime(opening.matchId);
    try {
      const first = diagnose(opening, "Maestro", corp, true, true);
      const c = first.summary.probe.search!.strategicChoice!;
      expect(
        inverse.summary.probe.search!.strategicChoice!.competition,
      ).toEqual(c.competition);
      expect(hashState(first.state)).toBe(hashState(inverse.state));
      expect(c.competition).toMatchObject({
        reason: "change",
        comparisonScope: "completed_search",
      });
      const { rows } = validateCompetitionPriceReceipt(c);
      const scheduled = rows!.filter((r) => !!r.schedule);
      const projects = scheduled.filter((r) => r.protected);
      expect(projects.map((r) => r.schedule!.points).sort()).toEqual(points);
      const open = scheduled.filter((r) => !r.protected);
      expect(open.map((r) => r.schedule!.points).sort()).toEqual(points);
      for (const exposed of open) {
        const move = first.summary.legal.find(
          (a) => a.id === c.bindings[exposed.index]!.action,
        )!;
        expect(move).toMatchObject({
          type: "install_card",
          target: "new_remote",
        });
        const sibling = projects.find((p) =>
          first.summary.legal.some(
            (a) =>
              a.id === c.bindings[p.index]!.action && a.source === move.source,
          ),
        )!;
        expect(exposed.schedule).toMatchObject({
          access: 1,
          points: sibling.schedule!.points,
          advance: sibling.schedule!.advance,
        });
        expect(exposed.attack.maximum).toBe(sibling.schedule!.points);
        expect(exposed.total).toBeLessThan(sibling.total);
      }
      for (const row of projects) {
        const other = projects.find((r) => r !== row)!;
        expect(row).toMatchObject({
          protected: true,
          hold: { counted: false, points: other.schedule!.points },
          schedule: {
            kind: "second",
            jointRez: 6,
            free: 7,
            access: 0,
            afterSaving: { access: 0 },
          },
          attack: { maximum: 0, terminal: false },
        });
        const move = first.summary.legal.find(
          (a) => a.id === c.bindings[row.index]!.action,
        )!;
        expect(move).toMatchObject({ type: "install_card", target: "r1" });
        expect(
          planningCardFactsByDefinitionId(move.definition!)?.agendaPoints,
        ).toBe(row.schedule!.points);
        expect(
          planningCardFactsByDefinitionId(move.definition!)
            ?.advancementRequirement,
        ).toBe(row.schedule!.advance);
      }
      const selected = projects.find((r) => r.index === c.selected)!;
      expect(selected.total).toBeGreaterThan(
        Math.max(...rows!.filter((r) => r !== selected).map((r) => r.total)),
      );
      const copy = opening.corp.hq.find(
        (id) => opening.cardInstances[id]!.definitionId === chosen,
      )!;
      let state = first.state;
      expect(state.corp.servers.find((s) => s.id === "r1")!.root).toContain(
        copy,
      );
      expect(state.corp.clicks).toBe(0);
      for (const count of [3, markers - 3]) {
        for (const [side, type] of [
          ["corp", "end_turn"],
          ["runner", "end_turn"],
          ["corp", "mandatory_draw"],
        ] as const) {
          state = play(
            state,
            getLegalActions(state, side).find((a) => a.type === type)!,
          );
        }
        for (let i = 0; i < count; i++) {
          const step = diagnose(state, "Maestro", corp, true, true);
          expect(
            step.summary.legal.find((a) => a.id === step.summary.choice),
          ).toMatchObject({ type: "advance_card", source: copy });
          state = step.state;
        }
      }
      expect(state.cardInstances[copy]!.advancementCounters).toBe(markers);
      const score = diagnose(state, "Maestro", corp, true, true);
      expect(
        score.summary.legal.find((a) => a.id === score.summary.choice),
      ).toMatchObject({ type: "score_agenda", source: copy });
      expect(score.state.corp.scoreArea).toContain(copy);
      expect(score.state.corp.credits).toBe(opening.corp.credits - markers);
      verifyReplay(opening, score.state);
    } finally {
      releaseAiMatchRuntime(opening.matchId);
    }
  },
);

it.each([
  { cards: [424, 405, 493, 582, 567], first: 424, points: 3, remaining: 5 },
  { cards: [405, 432, 493], first: 432, points: 4, remaining: 4 },
])(
  "I compares another exposed install without borrowing the occupied fort's protection %j",
  ({ cards, first, points, remaining }) => {
    const opening = finalChoice(cards);
    const existing = opening.corp.hq.find(
      (id) => opening.cardInstances[id]!.definitionId === first,
    )!;
    const offered = opening.corp.hq.find(
      (id) => opening.cardInstances[id]!.definitionId === 405,
    )!;
    function follow(reverse: boolean) {
      releaseAiMatchRuntime(opening.matchId);
      try {
        let state = diagnose(
          opening,
          "Maestro",
          corp,
          true,
          true,
          reverse,
        ).state;
        expect(state.corp.servers.find((s) => s.id === "r1")!.root).toContain(
          existing,
        );
        // Run the real completion decision to release this turn's
        // commitment before asking about another project.
        const end = diagnose(state, "Maestro", corp, true, true, reverse);
        expect(
          end.summary.legal.find((a) => a.id === end.summary.choice),
        ).toMatchObject({ type: "end_turn" });
        state = end.state;
        for (const [side, type] of [
          ["runner", "end_turn"],
          ["corp", "mandatory_draw"],
        ] as const) {
          state = play(
            state,
            getLegalActions(state, side).find((a) => a.type === type)!,
          );
        }
        const result = diagnose(state, "Maestro", corp, true, true, reverse);
        verifyReplay(opening, result.state);
        return result;
      } finally {
        releaseAiMatchRuntime(opening.matchId);
      }
    }
    const a = follow(false),
      b = follow(true);
    const c = a.summary.probe.search!.strategicChoice!;
    expect(b.summary.probe.search!.strategicChoice!.competition).toEqual(
      c.competition,
    );
    expect(hashState(b.state)).toBe(hashState(a.state));
    const { rows } = validateCompetitionPriceReceipt(c);
    const slot = c.bindings.findIndex((b) => b.additionalScore);
    expect(slot).toBeGreaterThanOrEqual(0);
    expect(
      a.summary.legal.find((x) => x.id === c.bindings[slot]!.action),
    ).toMatchObject({
      source: offered,
      type: "install_card",
      target: "new_remote",
    });
    const challenge = rows!.find((r) => r.index === slot)!;
    expect(challenge).toMatchObject({
      protected: false,
      attack: { maximum: 2, terminal: false },
      additionalProject: {
        counted: false,
        schedule: { kind: "next", points: 2, advance: 3, access: 1 },
      },
    });
    expect(c.options[slot]!.outlook!.steps.map((s) => s.type)).toEqual([
      "install_card",
      "advance_card",
      "advance_card",
    ]);
    expect(challenge.schedule).toMatchObject({
      kind: "second",
      points,
      advance: remaining,
      access: 0,
      progress: { counters: 0, remainingInHq: 0 },
    });
    expect(challenge.contested).toBeUndefined();
    expect(challenge.total).toBeLessThan(
      rows!.find((r) => r.index === c.selected)!.total,
    );
    expect(
      a.summary.legal.find((x) => x.id === a.summary.choice),
    ).toMatchObject({ source: existing, type: "advance_card" });
    expect(a.state.cardInstances[existing]!.advancementCounters).toBe(1);
    expect(a.state.corp.hq).toContain(offered);
  },
);

it("H keeps both last-click schedules when only one agenda fits the joint reserve", () => {
  const opening = finalChoice([424, 432, 493, 582, 567], 9);
  const { summary } = diagnose(opening, "Maestro");
  const c = summary.probe.search!.strategicChoice!;
  const { rows } = validateCompetitionPriceReceipt(c);
  const rejected = rows!.find((r) => r.schedule?.points === 3 && c.bindings[r.index]!.site === "r1")!;
  const other = rows!.find((r) => r.schedule?.points === 3 && c.bindings[r.index]!.site === "new_remote")!;
  expect(other.hold).toMatchObject({ counted: true, site: { status: "protected" } });
  expect(other.schedule).toMatchObject({ kind: "second", free: 4, jointRez: 5 });
  // A nominal four-point clock has no vacant defended site. It cannot
  // fund the five-counter project or erase its real shortfall.
  expect(rejected).toMatchObject({
    protected: false,
    schedule: {
      kind: "none",
      reason: "outside_horizon",
      shortfall: 1,
      advance: 5,
      free: 3,
      funding: 2,
      jointRez: 6,
    },
    hold: { points: 4, counted: false, site: { status: "unproved" } },
  });
  expect(rejected.development).toBeUndefined();
  expect(rejected.contested).toMatchObject({ funded: false });
  expect(rows!.find((r) => r.index === c.selected)).toMatchObject({
    protected: true,
    schedule: {
      kind: "second",
      points: 4,
      advance: 4,
      free: 3,
      funding: 1,
      jointRez: 6,
    },
    hold: { points: 3, counted: false },
  });
  expect(summary.legal.find((a) => a.id === summary.choice)).toMatchObject({
    definition: 432,
    target: "r1",
  });
});

// Play both installations up to the last free click under control.
// Only the second agenda is in hand. A calculation for just this copy
// would erase the earlier install from the holding and advance paths.
it.each([
  { first: 424, second: 405, corrosion: true },
  { first: 424, second: 405, corrosion: false },
  { first: 405, second: 424, corrosion: true },
  { first: 405, second: 424, corrosion: false },
])(
  "L keeps both clocks when a second fort competes with the last advance %j",
  ({ first, second, corrosion }) => {
    const opening = meisterEMidgame({
      cards: [first, second, 493, 567, 442],
      cash: 18,
      corrosion,
    });
    const held = (card: number) =>
      opening.corp.hq.find(
        (source) => opening.cardInstances[source]!.definitionId === card,
      )!;
    let state = opening;
    for (const [card, site] of [
      [442, "rd"],
      [first, "r1"],
    ] as const) {
      state = play(
        state,
        getLegalActions(state, "corp").find(
          (a) =>
            a.type === "install_card" &&
            a.source === held(card) &&
            a.payload?.serverId === site,
        )!,
      );
    }
    expect(state.corp.clicks).toBe(1);
    const a = diagnose(state, "Maestro");
    const b = diagnose(state, "Maestro", corp, true, false, true);
    const c = a.summary.probe.search!.strategicChoice!;
    expect(b.summary.probe.search!.strategicChoice!.competition).toEqual(
      c.competition,
    );
    expect(hashState(b.state)).toBe(hashState(a.state));
    const { rows } = validateCompetitionPriceReceipt(c);
    const extra = rows!.find((r) => r.additionalProject)!;
    const order = c.bindings[extra.index]!;
    expect(order).toMatchObject({ additionalScore: true, site: "new_remote" });
    const before = first === 424 ? 3 : 2;
    const after = second === 424 ? 3 : 2;
    // A protected prior project supplies no protection to the second site.
    const counted = corrosion && after > before;
    expect(extra).toMatchObject({
      protected: false,
      schedule: {
        points: counted ? after : before,
        kind: "second",
        advance: 5,
      },
      additionalProject: {
        counted,
        schedule: {
          kind: "second",
          advance: 5,
          points: after,
          access: 1,
          afterSaving: { access: 1 },
        },
      },
    });
    if (counted)
      expect(extra.contested).toMatchObject({ funded: true, next: false });
    else expect(extra.contested).toBeUndefined();
    const elected = rows!.find((r) => r.index === c.selected)!;
    expect(elected).toMatchObject({
      schedule: { points: before, advance: corrosion ? 5 : 4, kind: "second" },
      hold: {
        points: after,
        counted: false,
        credited: 0,
        site: { status: "unproved" },
      },
    });
    expect(elected.development!.credited).toBeGreaterThan(0);
    if (corrosion && after > before) {
      const cover = rows!.find(
        (r) => c.options[r.index]!.site === "hq" && r.schedule?.free === 0,
      )!;
      expect(cover.schedule).toMatchObject({ kind: "none", shortfall: 4 });
      expect(cover.demand).toMatchObject({ target: 4, price: 3 });
      expect(cover.total).toBeLessThan(elected.total);
    }
    expect(elected.total).toBeGreaterThan(extra.total);
    const chosen = a.summary.legal.find((l) => l.id === a.summary.choice)!;
    if (corrosion) expect(chosen.type).toBe("gain_credit");
    else
      expect(chosen).toMatchObject({
        type: "advance_card",
        source: held(first),
      });
    expect(a.state.corp.hq).toContain(held(second));
    verifyReplay(opening, a.state);
    const projected = play(
      state,
      getLegalActions(state, "corp").find(
        (act) => act.actionId === order.action,
      )!,
    );
    expect(projected.corp.servers.find((s) => s.id === "r1")!.root).toContain(
      held(first),
    );
    const hasSecondAtNewFort = (servers: typeof projected.corp.servers) =>
      servers.some((s) => s.root.includes(held(second)) &&
        !state.corp.servers.some((existing) => existing.id === s.id));
    expect(hasSecondAtNewFort(projected.corp.servers)).toBe(true);
    verifyReplay(opening, projected);
  },
);
