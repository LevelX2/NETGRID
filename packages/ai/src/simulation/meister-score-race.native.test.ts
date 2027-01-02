import { removeFromAllZones } from "../../../engine/src/game/state/zone-mutation";
import { getLegalActions, validateGameState } from "@netgrid/engine";
import { planningCardFactsByDefinitionId } from "@netgrid/cards/planning";
import type { GameState } from "@netgrid/shared";
import { expect, it } from "vitest";
import { releaseAiMatchRuntime } from "../runtime/match-runtime-memory";
import { provesRdPriorityChange } from "./corp-rd-priority-receipt";
import { validateCompetitionPriceReceipt } from "./corp-plan-comparison-explanation";
import { play, read, verifyReplay } from "./corp-fort.test-support";
import {
  corp,
  diagnose,
  meisterEMidgame,
  offensiveMidgame,
  breakRdWall,
  defendRun,
  passRunnerAndDraw,
} from "./meister-money-clicks.test-support";

function rdRaceStart(runnerCredits: number, stolen = 405) {
  const state = meisterEMidgame({
    runnerCredits,
    cards: [432, 582, 493, 567, 442],
  });
  for (const [side, definition] of [
    ["corp", 432],
    ["runner", stolen],
  ] as const) {
    const scored = state.corp.rd.find(
      (id) => state.cardInstances[id]!.definitionId === definition,
    )!;
    removeFromAllZones(state, scored);
    state[side].scoreArea.push(scored);
    Object.assign(state.cardInstances[scored]!, {
      zone: { side, zone: "scoreArea" },
      faceup: true,
      rezzed: false,
    });
  }
  expect(validateGameState(state).errors).toEqual([]);
  return state;
}

it.each([7, 8])(
  "compares the immediate score race against R&D at %i credits",
  (credits) => {
    const start = rdRaceStart(credits);
    releaseAiMatchRuntime(start.matchId);
    try {
      const a = diagnose(start, "Maestro", corp, true, true);
      expect(a.summary.owner).toBe("corp.defend_servers");
      const c = a.summary.probe.search!.strategicChoice!;
      expect(c.bindings[c.selected]?.site).toBe(
        credits === 7 ? "new_remote" : "rd",
      );
      expect(c.block).toBe("priority");
      expect(c.values).toBeNull();
      expect(c.protectedFortPrices?.currentRdBreach).toMatchObject({
        sufficient: "6",
        combinations: "861",
      });
      if (credits === 8) {
        expect(c.protectedFortPrices?.scoreRace).toBeUndefined();
        expect(c.offense?.[0]?.reason).toBe("runner_can_win");
        verifyReplay(start, a.state);
        return;
      }
      const result = validateCompetitionPriceReceipt(c);
      expect(result.reason).toBe("change");
      expect(c.offense?.find((row) => row.index === c.selected)).toMatchObject({
        reason: "score_race",
        response: "win_next",
      });
      const winner = result.rows!.find((row) => row.index === c.selected)!;
      expect(winner.rdRace?.price).toBeCloseTo((238 * 6) / 861);
      expect(winner.schedule?.opportunity?.remainingPoints).toBe(0);
      const tampered = structuredClone(c);
      tampered.competition!.rows!.find(
        (row) => row.index === c.selected,
      )!.rdRace!.price = 0;
      expect(() => validateCompetitionPriceReceipt(tampered)).toThrow(
        "corp_explanation:rd_priority",
      );
      const install = diagnose(a.state, "Maestro", corp, true, true);
      const next = install.summary.probe.search!.strategicChoice!;
      expect(next.protectedFortPrices?.followUp).toMatchObject({
        index: next.selected,
        timing: 13,
        price: winner.rdRace!.price,
      });
      expect(next.competition).toBeUndefined();
      expect(provesRdPriorityChange(next)).toBe(true);
      const invalid = structuredClone(next);
      invalid.protectedFortPrices!.followUp!.schedule.funding = 1;
      expect(provesRdPriorityChange(invalid)).toBe(false);
      let state = diagnose(install.state, "Maestro", corp, true, true).state;
      const agenda = state.corp.servers.find((s) => s.id === "r2")!.root[0]!;
      expect(state.cardInstances[agenda]?.advancementCounters).toBe(1);
      state = play(state, read(state, "corp", "end_turn"));
      const scanner = state.corp.servers.find((s) => s.id === "r2")!.ice[0]!;
      state = play(state, read(state, "runner", "start_run", undefined, "r2"));
      state = defendRun(state, scanner);
      expect(state.corp.credits).toBe(5);
      state = passRunnerAndDraw(state);
      for (let i = 0; i < 4; ++i)
        state = diagnose(state, "Maestro", corp, true, true).state;
      expect(state.winner).toBe("corp");
      expect(state.corp.scoreArea).toContain(agenda);
      verifyReplay(start, state);
    } finally {
      releaseAiMatchRuntime(start.matchId);
    }
  },
);

it("prices an independent score against a generic P2 search without a preceding commitment", () => {
  const start = rdRaceStart(7);
  const scanner = start.corp.hq.find(
    (id) => start.cardInstances[id]!.definitionId === 442,
  )!;
  const placed = play(
    start,
    read(start, "corp", "install_card", scanner, "new_remote"),
  );
  const { summary, state } = diagnose(placed, "Maestro");
  const c = summary.probe.search!.strategicChoice!;
  expect(c.options[c.reference]!.defense?.phase).toBe("draw_for_ice");
  expect(c.protectedFortPrices?.followUp).toBeUndefined();
  expect(c.competition).toMatchObject({
    measuredSearch: "rd",
    reason: "change",
  });
  const { rows } = validateCompetitionPriceReceipt(c);
  const win = rows!.find((r) => r.index === c.selected)!;
  expect(summary.legal.find((a) => a.id === summary.choice)).toMatchObject({
    type: "install_card",
    definition: 432,
    target: "r2",
  });
  expect(win.schedule).toMatchObject({ kind: "next", access: 0, jointRez: 7 });
  const others = rows!.filter((r) => r.index !== c.selected);
  const exposed = others.filter((r) => c.options[r.index]!.exposedInstall);
  expect(exposed.length).toBeGreaterThan(0);
  for (const row of exposed) expect(row.attack.exposure).toBeGreaterThan(win.attack.exposure);
  expect(
    others.filter((r) => !c.options[r.index]!.exposedInstall).every(
      (r) =>
        r.attack.exposure === win.attack.exposure &&
        r.attack.maximum === win.attack.maximum,
    ),
  ).toBe(true);
  expect(win.total - Math.max(...others.map((r) => r.total))).toBeCloseTo(7);
  expect(c.options[c.selected]!.outlook!.steps.map((s) => s.type)).toEqual([
    "install_card",
    "advance_card",
  ]);
  verifyReplay(start, state);
});

function raceAgendas(state: GameState) {
  return state.corp.rd.filter(
    (id) =>
      planningCardFactsByDefinitionId(state.cardInstances[id]!.definitionId)
        ?.type === "agenda",
  );
}

it("keeps central priority for lethal HQ or when the R&D double hit costs more than the tempo", () => {
  const single = rdRaceStart(7, 424);
  const dense = rdRaceStart(7);
  const agendas = raceAgendas(dense);
  for (const id of dense.corp.rd
    .filter((id) => !agendas.includes(id))
    .slice(0, 30)) {
    removeFromAllZones(dense, id);
    dense.corp.archives.push(id);
    Object.assign(dense.cardInstances[id]!, {
      zone: { side: "corp", zone: "archives" },
      faceup: true,
    });
  }
  for (const start of [single, dense]) {
    expect(validateGameState(start).errors).toEqual([]);
    const a = diagnose(start, "Maestro");
    const c = a.summary.probe.search!.strategicChoice!;
    expect(c.selected).toBe(c.reference);
    expect(c.bindings[c.selected]?.site).toBe(start === single ? "hq" : "rd");
    expect(c.bindings[c.selected]?.priority).toBe("P2");
    expect(c.protectedFortPrices?.scoreRace).toBeUndefined();
    if (start === dense) {
      expect(c.offense?.[0]?.conditionalThreat).toBeCloseTo((238 * 6) / 66);
      expect(c.offense?.[0]?.reason).toBe("race_veto");
    }
    verifyReplay(start, a.state);
  }
});

it("takes the same immediate score race even when the concealed top pair actually wins for the Runner", () => {
  const start = rdRaceStart(7);
  const old = diagnose(start, "Oldboy");
  const original = diagnose(start, "Maestro");
  const c = original.summary.probe.search!.strategicChoice!;
  expect(old.summary.choice).toBe(c.bindings[c.reference]?.action);
  expect(old.summary.probe.independentActions).toBeUndefined();
  const agendas = raceAgendas(start);
  start.corp.rd.sort(
    (a, b) => Number(agendas.includes(b)) - Number(agendas.includes(a)),
  );
  expect(validateGameState(start).errors).toEqual([]);
  releaseAiMatchRuntime(start.matchId);
  try {
    const first = diagnose(start, "Maestro", corp, true, true);
    expect(first.summary.choice).toBe(original.summary.choice);
    expect(
      first.summary.probe.search?.strategicChoice?.competition?.rows,
    ).toEqual(
      original.summary.probe.search?.strategicChoice?.competition?.rows,
    );
    let state = first.state;
    for (let i = 0; i < 2; i++)
      state = diagnose(state, "Maestro", corp, true, true).state;
    state = play(state, read(state, "corp", "end_turn"));
    state = breakRdWall(state);
    for (const action of [
      "access_card",
      "steal_agenda",
      "access_card",
      "steal_agenda",
    ] as const)
      state = play(state, read(state, "runner", action));
    expect(state.runner.credits).toBe(2);
    expect(state.winner).toBe("runner");
    verifyReplay(start, state);
  } finally {
    releaseAiMatchRuntime(start.matchId);
  }
});

it.each([true, false])(
  "prices two immediate runs in the original offensive midgame (multi-access %s)",
  (multiAccess) => {
    const initial = offensiveMidgame(multiAccess);
    const { summary } = diagnose(initial, "Maestro");
    const c = summary.probe.search!.strategicChoice!;
    const rows = multiAccess
      ? c.protectedFortPrices!.rows
      : c.competition!.rows;
    const offer = summary.legal.find(
      (a) => a.definition === 442 && a.target === "new_remote",
    )!;
    const slot = c.bindings.findIndex((b) => b.action === offer.id);
    const row = rows!.find((r) => r.index === slot)!;
    const depth = multiAccess ? 2 : 1;
    expect(row.attack).toMatchObject({
      terminal: true,
      maximum: multiAccess ? 14 : 8,
      rd: 1,
    });
    expect(row.attack.exposure).toBeCloseTo((2 * depth * 19) / 42);
    expect(row.schedule?.opportunity?.attacks?.maximum?.steps).toMatchObject([
      { entry: "rd", target: "rd", depth, maximumGain: multiAccess ? 8 : 4 },
      { entry: "rd", target: "rd", depth, maximumGain: multiAccess ? 6 : 4 },
    ]);
    expect(c.offense?.find((x) => x.index === slot)?.reason).toBe(
      "runner_can_win",
    );
  },
);

it.each([true, false])(
  "diagnoses the offensive midgame before the priority gate (multi-access %s)",
  (multiAccess) => {
    const initial = offensiveMidgame(multiAccess, { runnerCredits: 5 });
    const { summary } = diagnose(initial, "Maestro");
    const c = summary.probe.search!.strategicChoice!;
    const rd = c.bindings.findIndex(
      (b) => b.site === "rd" && b.priority === "P2",
    );
    if (multiAccess) {
      expect(c.block).toBe("priority");
      expect(c.selected).toBe(rd);
      expect(c.competition).toBeUndefined();
      expect(c.values).toBeNull();
      expect(c.protectedFortPrices?.comparisonScope).toBe("measured_paths");
      expect(
        c.protectedFortPrices?.endings?.find((e) => e.index === rd),
      ).toMatchObject({
        path: ["install_card", "gain_credit", "gain_credit"],
        cash: 14,
      });
      expect(c.protectedFortPrices?.currentRdBreach).toEqual({
        population: 42,
        accesses: 2,
        needed: 7,
        sufficient: "7",
        combinations: "861",
      });
      expect(
        c.protectedFortPrices?.rows?.find((r) => r.index === rd)?.attack
          .terminal,
      ).toBe(false);
    } else {
      expect(c.block).toBeNull();
      expect(c.protectedFortPrices).toBeUndefined();
      expect(validateCompetitionPriceReceipt(c).reason).toBe("change");
      expect(c.bindings[c.selected]?.site).toBe("new_remote");
    }
    const rows = multiAccess
      ? c.protectedFortPrices!.rows
      : c.competition!.rows;
    for (const site of ["r1", "new_remote"]) {
      const offer = summary.legal.find(
        (a) => a.definition === 442 && a.target === site,
      )!;
      const slot = c.bindings.findIndex((b) => b.action === offer.id);
      const row = rows!.find((r) => r.index === slot)!;
      expect(row.attack).toMatchObject({
        terminal: multiAccess,
        maximum: multiAccess ? 8 : 4,
        hq: 0,
        rd: 1,
      });
      expect(row.attack.exposure).toBeCloseTo(
        ((multiAccess ? 2 : 1) * 19) / 42,
      );
      expect(row.schedule?.opportunity?.attacks?.maximum?.steps).toMatchObject([
        {
          entry: "rd",
          target: "rd",
          depth: multiAccess ? 2 : 1,
          maximumGain: row.attack.maximum,
        },
      ]);
      if (multiAccess)
        expect(
          c.protectedFortPrices?.endings?.find((e) => e.index === slot)?.cash,
        ).toBe(site === "r1" ? 16 : 17);
      expect(row.schedule).toMatchObject({
        kind: "second",
        points: 3,
        access: 0,
        opportunity: {
          runnerTurns: 2,
          spareClicks: 1,
          spareCredits: site === "r1" ? 4 : 5,
          rdAfterSaving: {
            access: 1,
            maximum: multiAccess ? 14 : 8,
            terminal: true,
          },
          hqCards: 2,
          hqAgendas: 0,
          reward: { status: "multiple_sites" },
        },
      });
      const review = c.offense!.find((x) => x.index === slot)!;
      expect(review.response).toBe("unproved");
      if (multiAccess) {
        expect(review.reason).toBe("no_next_turn_win");
        expect(review.conditionalThreat).toBeCloseTo((238 * 7) / 861);
        expect(review.conditionalMargin).toBeGreaterThan(0);
        expect(c.protectedFortPrices?.scoreRace).toBeUndefined();
        expect(review.threat).toBeLessThan(0);
        expect(review.withoutThreat).toBeGreaterThan(0);
        expect(row.total).toBeLessThan(
          rows!.find((r) => r.index === rd)!.total,
        );
      } else {
        expect(review.reason).toBe("no_time_saved");
        expect(row.hqTransfer).toBe("secured");
        expect(review.threat).toBe(0);
      }
    }
  },
);

it.each([
  [true, 7],
  [false, 5],
  [false, 7],
] as const)(
  "tracks free offensive midgame follow-ups after the opening choice (%s, %i)",
  (multiAccess, runnerCredits) => {
    const opening = offensiveMidgame(multiAccess, { runnerCredits });
    releaseAiMatchRuntime(opening.matchId);
    try {
      let state = opening;
      const steps = [];
      for (let click = 0; click < 3; click++) {
        const result = diagnose(state, "Maestro", corp, true, true);
        const pick = result.summary.legal.find(
          (a) => a.id === result.summary.choice,
        )!;
        steps.push([pick.type, pick.definition, pick.target]);
        if (!multiAccess && runnerCredits === 5) {
          const c = result.summary.probe.search!.strategicChoice!;
          validateCompetitionPriceReceipt(c);
          expect(
            c.options[c.selected]!.outlook!.steps.map((step) => step.type),
          ).toEqual(
            ["install_card", "install_card", "play_operation"].slice(click),
          );
          if (click === 2)
            expect(c.competition).toMatchObject({
              tieBreak: {
                method: "funded_turn",
                comparisons: expect.arrayContaining([
                  { against: c.reference, criterion: "score_margin", delta: 3 },
                ]),
              },
            });
        }
        if (multiAccess && click > 0) {
          const c = result.summary.probe.search!.strategicChoice!;
          expect(c.block).toBeNull();
          const { rows } = validateCompetitionPriceReceipt(c);
          const operation = rows!.find((row) => row.index === c.reference)!;
          const cash = rows!.find((row) => row.index === c.selected)!;
          expect(
            result.summary.legal.find(
              (a) => a.id === c.bindings[c.reference]!.action,
            )?.definition,
          ).toBe(493);
          expect(operation.hold?.cards).toBe(3);
          expect(cash.hold?.cards).toBe(4);
          expect(cash.attack.exposure).toBeLessThan(operation.attack.exposure);
          expect(cash.total).toBeGreaterThan(operation.total);
        }
        state = result.state;
      }
      expect(steps).toEqual(
        multiAccess
          ? [
              ["install_card", 442, "rd"],
              ["gain_credit", undefined, undefined],
              ["gain_credit", undefined, undefined],
            ]
          : [
              ["install_card", 442, "new_remote"],
              ...(runnerCredits === 5
                ? [
                    ["install_card", 424, "r2"],
                    ["play_operation", 493, undefined],
                  ]
                : [
                    ["install_card", 567, "rd"],
                    ["install_card", 424, "r2"],
                  ]),
            ],
      );
      expect(state.corp.credits).toBe(
        multiAccess ? 14 : runnerCredits === 5 ? 17 : 8,
      );
      const protectedAgenda = state.corp.servers.find((s) => s.id === "r2")
        ?.root[0];
      const location = multiAccess ? state.corp.hq : [protectedAgenda!];
      expect(
        location.some((id) => state.cardInstances[id]?.definitionId === 424),
      ).toBe(true);
      if (!multiAccess && runnerCredits === 5) {
        expect(state.cardInstances[protectedAgenda!]!.advancementCounters).toBe(
          0,
        );
        const scanner = state.corp.servers.find((s) => s.id === "r2")!.ice[0]!;
        state = play(state, read(state, "corp", "end_turn"));
        state = play(
          state,
          read(state, "runner", "start_run", undefined, "r2"),
        );
        state = defendRun(state, scanner);
        expect(state.corp.credits).toBe(10);
        for (const actions of [4, 4]) {
          state = passRunnerAndDraw(state);
          for (let i = 0; i < actions; i++)
            state = diagnose(state, "Maestro", corp, true, true).state;
        }
        expect(state.corp.scoreArea).toContain(protectedAgenda);
        expect(state.corp.credits).toBe(6);
      }
      verifyReplay(opening, state);
    } finally {
      releaseAiMatchRuntime(opening.matchId);
    }
  },
);

it("checks actual costs of attacking the emptied HQ, the scoring fort or neither", () => {
  const start = offensiveMidgame(false);
  const own = (definition: number) =>
    start.corp.hq.find(
      (i) => start.cardInstances[i]!.definitionId === definition,
    )!;
  let board = play(
    start,
    read(start, "corp", "install_card", own(442), "new_remote"),
  );
  board = play(board, read(board, "corp", "install_card", own(424), "r2"));
  board = play(board, read(board, "corp", "play_operation", own(493)));
  board = play(board, read(board, "corp", "end_turn"));
  expect(board.corp.credits).toBe(17);
  expect(board.corp.hq).toHaveLength(2);
  expect(
    board.corp.hq.some((id) => board.cardInstances[id]!.definitionId === 424),
  ).toBe(false);
  const raid = (site: string) =>
    play(board, read(board, "runner", "start_run", undefined, site));
  let hq = raid("hq");
  hq = play(hq, read(hq, "corp", "decline_rez"));
  for (
    let i = 0;
    i < 3 &&
    getLegalActions(hq, "runner").some((a) => a.type === "continue_run");
    i++
  )
    hq = play(hq, read(hq, "runner", "continue_run"));
  hq = play(hq, read(hq, "runner", "access_card"));
  expect(
    getLegalActions(hq, "runner").some((a) => a.type === "steal_agenda"),
  ).toBe(false);
  expect(hq.corp.credits).toBe(17);
  expect(hq.runner.clicks).toBe(board.runner.clicks - 1);
  let fort = raid("r2");
  fort = play(fort, read(fort, "corp", "rez_ice", own(442)));
  fort = play(fort, read(fort, "runner", "continue_run"));
  expect(fort.run).toBeUndefined();
  expect(fort.corp.credits).toBe(10);
  expect(fort.runner.clicks).toBe(board.runner.clicks - 1);
  const saved = play(board, read(board, "runner", "gain_credit"));
  expect(saved.runner.credits).toBe(board.runner.credits + 1);
  expect(saved.corp.credits).toBe(17);
  for (const state of [hq, fort, saved]) {
    expect(state.corp.servers.find((s) => s.id === "r2")!.root).toContain(
      own(424),
    );
    verifyReplay(start, state);
  }
});
