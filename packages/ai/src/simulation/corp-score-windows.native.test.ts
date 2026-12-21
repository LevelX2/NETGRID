import {
  createCorpTurnForecast,
  createGameAfterSetup,
  getLegalActions,
  validateGameState,
} from "@netgrid/engine";
import { DEMO_DECKS, type GameState } from "@netgrid/shared";
import { expect, it } from "vitest";
import { nativeInput } from "../../../../tests/maintenance-window/final-support/fixture";
import { RealEngineFixtureBuilder } from "../evaluation/real-engine-fixture-builder";
import { play, read, verifyReplay } from "./corp-fort.test-support";
import { compareFinalAgendaPlans } from "./corp-plan-competition";
import { priceScheduledScore } from "./corp-linear-comparison";
import { forecastScoreWindows } from "./corp-score-windows";
import { scoreSchedule, scoringTurns } from "./corp-score-schedule";

const wall = 449,
  dwarf = 233,
  insideJob = 306;
function fixture(
  credits: number,
  layers = 1,
  onBoard = true,
  agenda = 415,
  hidden?: number,
) {
  const start = createGameAfterSetup({
    seed: "corp-agenda-two-responses",
    corpDeck: {
      ...DEMO_DECKS.demo_corp_001,
      cards: [
        { id: agenda, quantity: 1 },
        { id: wall, quantity: 29 },
      ],
    },
    runnerDeck: {
      ...DEMO_DECKS.demo_runner_001,
      cards:
        hidden === undefined
          ? [{ id: dwarf, quantity: 27 }]
          : [
              { id: dwarf, quantity: 26 },
              { id: insideJob, quantity: 1 },
            ],
    },
  });
  const s = play(start, read(start, "corp", "mandatory_draw"));
  const f = RealEngineFixtureBuilder.forState(s)
    .withCorpHqSize(0)
    .withCorpCredits(credits)
    .withRunnerCredits(0);
  if (onBoard) f.withCorpRemoteRoot("r1", agenda, 1);
  else f.withCorpCardInHq(agenda);
  if (hidden !== undefined) {
    f.withRunnerGripSize(0)
      .withRunnerCardInGrip(hidden)
      .withRunnerCredits(2)
      .withRezzedCorpIceOnServer("r1", wall);
  } else if (layers === 1) f.withCorpIceOnServer("r1", wall);
  else {
    f.withRunnerProgramInstalled(dwarf).withRezzedCorpIceOnServer("r1", wall);
    const fort = s.corp.servers.find((x) => x.id === "r1")!;
    // Builder addresses a definition, so bind the other copies individually.
    for (let i = 1; i < layers; i++) {
      const index = s.corp.rd.findIndex(
        (id) => s.cardInstances[id]!.definitionId === wall,
      );
      expect(index).toBeGreaterThanOrEqual(0);
      const id = s.corp.rd.splice(index, 1)[0]!;
      fort.ice.push(id);
      Object.assign(s.cardInstances[id]!, {
        zone: { side: "corp", zone: "serverIce", serverId: "r1" },
        faceup: true,
        rezzed: true,
      });
    }
  }
  s.corp.clicks = 1;
  expect(validateGameState(s).errors).toEqual([]);
  return s;
}
function probe(s: GameState, rez: number) {
  const input = nativeInput(s, "corp");
  const window = createCorpTurnForecast(s, true).wait();
  expect(window.complete).toBe(true);
  return forecastScoreWindows(input, window, rez)?.[0];
}
function pass(s: GameState) {
  s = play(s, read(s, "runner", "end_turn"));
  return play(s, read(s, "corp", "mandatory_draw"));
}

it.each([
  { credits: 1, debt: 0, funding: 2, kind: "second" },
  { credits: 2, debt: 0, funding: 1, kind: "next" },
  { credits: 2, debt: 1, funding: 2, kind: "second" },
  { credits: 3, debt: 2, funding: 0, kind: "next" },
])(
  "charges the wall once with $credits credits and $debt forfeited gains",
  ({ credits, debt, funding, kind }) => {
    const initial = fixture(credits);
    if (debt)
      initial.actionEconomy = {
        ...initial.actionEconomy,
        corpCreditForfeitDebt: { remaining: debt },
      };
    const p = probe(initial, 1);
    expect(p).toMatchObject({
      kind,
      gainDebt: debt,
      advance: 2,
      free: credits - 1,
      funding,
      jointRez: 1,
      access: 0,
    });
    let s = initial;
    const fort = s.corp.servers.find((x) => x.id === "r1")!;
    const card = fort.root[0]!;
    for (const [i, t] of p!.turns.entries()) {
      s = play(s, read(s, "corp", "end_turn"));
      s = play(s, read(s, "runner", "start_run", undefined, "r1"));
      if (i === 0) s = play(s, read(s, "corp", "rez_ice", fort.ice[0]));
      for (let n = 0; n < 6 && s.run; n++)
        s = play(s, read(s, "runner", "continue_run"));
      expect(s.run).toBeUndefined();
      expect(s.corp.servers.find((x) => x.id === "r1")!.root).toContain(card);
      s = pass(s);
      for (let k = 0; k < t.money; k++)
        s = play(s, read(s, "corp", "gain_credit"));
      for (let k = 0; k < t.counters; k++)
        s = play(s, read(s, "corp", "advance_card", card));
      expect(s.corp.credits).toBe(t.cash);
      expect(t.intercepted).toBe(i === 0 && funding > 0 ? debt : 0);
      expect(
        getLegalActions(s, "corp").some((a) => a.type === "score_agenda"),
      ).toBe(t.remaining === 0);
    }
    s = play(s, read(s, "corp", "score_agenda", card));
    expect(s.corp.scoreArea).toContain(card);
    verifyReplay(initial, s);
  },
);

it("distinguishes attack now from cash saved for the second opportunity", () => {
  const initial = fixture(0, 4);
  const plan = probe(initial, 0);
  expect(plan).toMatchObject({
    kind: "second",
    access: 0,
    afterSaving: { access: 1, creditsGained: 4 },
  });
  expect(priceScheduledScore(plan!, 7, false, 0.5).development).toMatchObject({
    base: 7,
    credited: 3.5,
  });
  const faster = probe(fixture(1, 4), 0);
  expect(faster).toMatchObject({ kind: "next", access: 0, afterSaving: null });
  const card = initial.corp.servers.find((x) => x.id === "r1")!.root[0]!;
  let s = play(initial, read(initial, "corp", "end_turn"));
  for (let n = 0; n < 4; n++) s = play(s, read(s, "runner", "gain_credit"));
  s = pass(s);
  for (let n = 0; n < 2; n++) s = play(s, read(s, "corp", "gain_credit"));
  s = play(s, read(s, "corp", "advance_card", card));
  s = play(s, read(s, "corp", "end_turn"));
  s = play(s, read(s, "runner", "start_run", undefined, "r1"));
  for (let n = 0; n < 32 && s.run; n++) {
    const legal = getLegalActions(s, "runner");
    const action = [
      "break_subroutine",
      "access_card",
      "steal_agenda",
      "continue_run",
    ]
      .map((type) => legal.find((a) => a.type === type))
      .find(Boolean);
    expect(action).toBeDefined();
    s = play(s, action!);
  }
  expect(s.runner.scoreArea).toContain(card);
  expect(s.runner.credits).toBe(0);
  verifyReplay(initial, s);
});

function lastClick(s: GameState) {
  const input = nativeInput(s, "corp");
  const engine = createCorpTurnForecast(s, true);
  const id = s.corp.hq[0]!;
  const project = {
    input,
    agenda: id,
    target: "r1" as const,
    maximum: { numerator: 0, denominator: 1 },
  };
  const offers = [
    read(s, "corp", "gain_credit"),
    read(s, "corp", "install_card", id, "r1"),
  ];
  const ends = offers.map((a, index) => ({
    index,
    end: engine.start(a.actionId),
    project: index ? project : undefined,
  }));
  const comparison = compareFinalAgendaPlans(
    project,
    ends,
    0,
    0.5,
    true,
    true,
    true,
  );
  const reserved = compareFinalAgendaPlans(project, ends, 0, 0.5, true, true);
  return { reserved, comparison, offers, id };
}

it("compares the real last-click receipts with the same funding boundary", () => {
  const s = fixture(2, 1, false);
  const { reserved, comparison, offers, id } = lastClick(s);
  expect(reserved.reason).not.toBe("change");
  expect(comparison).toMatchObject({ reason: "change", leaders: [1] });
  const installed = play(s, offers[1]!);
  expect(installed.corp.servers.find((x) => x.id === "r1")!.root).toEqual([id]);
  verifyReplay(s, installed);
  expect(comparison.rows?.[1]).toMatchObject({
    protected: true,
    schedule: {
      advance: 3,
      funding: 2,
      kind: "second",
      access: 0,
      jointRez: 1,
    },
  });
  expect(comparison.rows?.[0]?.hold?.budget).toBe("future_clicks");
  expect(probe(fixture(1), 0)).toBeUndefined();
});

it("accounts for forfeited income in both last-click alternatives", () => {
  const s = fixture(2, 1, false);
  s.actionEconomy = {
    ...s.actionEconomy,
    corpCreditForfeitDebt: { remaining: 2 },
  };
  const { comparison } = lastClick(s);
  expect(comparison.rows?.[1]?.schedule).toMatchObject({
    gainDebt: 2,
    funding: 4,
    effort: 7,
    shortfall: 1,
    kind: "none",
  });
  // Holding uses the last click for income. It already retires one debt
  // before the handover, while the install leaves both units outstanding.
  const held = play(s, read(s, "corp", "gain_credit"));
  expect(held.corp.credits).toBe(2);
  expect(held.actionEconomy?.corpCreditForfeitDebt?.remaining).toBe(1);
  expect(comparison.rows?.[0]?.hold).toMatchObject({
    budget: "future_clicks",
    gainDebt: 1,
    balance: -1,
    funding: 2,
    required: 6,
  });
  verifyReplay(s, held);
});

it("does not certify two turns of protection from one stopped attack", () => {
  const s = fixture(5, 4, false, 405);
  const { reserved, comparison, offers, id } = lastClick(s);
  expect(reserved.reason).toBe("change");
  expect(reserved.rows?.[1]).toMatchObject({ protected: true });
  expect(comparison.rows?.[1]).toMatchObject({
    protected: false,
    schedule: {
      kind: "second",
      funding: 0,
      access: 0,
      afterSaving: { access: 1 },
    },
    development: { base: 8, credited: 4 },
  });
  expect(comparison.reason).not.toBe("change");
  expect(comparison.rows?.[1]?.attack).toEqual(reserved.rows?.[1]?.attack);
  const held = play(s, offers[0]!);
  expect(held.corp.hq).toContain(id);
  verifyReplay(s, held);
});

it("keeps the same offer price when only a hidden bypass changes the actual run", () => {
  const ordinary = fixture(1, 1, false, 415, dwarf);
  const event = fixture(1, 1, false, 415, insideJob);
  expect(nativeInput(event, "corp")).toEqual(nativeInput(ordinary, "corp"));
  const plan = lastClick(ordinary);
  expect(lastClick(event).comparison).toEqual(plan.comparison);
  expect(plan.comparison).toMatchObject({ reason: "change", leaders: [1] });
  expect(plan.comparison.rows?.[1]).toMatchObject({
    protected: true,
    schedule: { kind: "second", access: 0, afterSaving: { access: 0 } },
  });
  for (const initial of [ordinary, event]) {
    const { offers, id } = lastClick(initial);
    let s = play(initial, offers[1]!);
    s = play(s, read(s, "corp", "end_turn"));
    const bypass = initial === event;
    const run = bypass
      ? read(s, "runner", "play_event", s.runner.grip[0], "r1")
      : read(s, "runner", "start_run", undefined, "r1");
    s = play(s, run);
    s = play(s, read(s, "runner", "continue_run"));
    if (bypass) {
      s = play(s, read(s, "runner", "access_card"));
      s = play(s, read(s, "runner", "steal_agenda"));
      expect(s.runner.scoreArea).toContain(id);
      expect(s.runner.credits).toBe(0);
    } else {
      expect(s.run).toBeUndefined();
      expect(s.corp.servers.find((x) => x.id === "r1")!.root).toContain(id);
    }
    verifyReplay(initial, s);
  }
});

it("withholds the bonus beyond two turns and does not invent money for a current rez", () => {
  const plan = probe(fixture(0), 0);
  expect(plan).toMatchObject({
    access: 1,
    free: 0,
    kind: "second",
    funding: 2,
  });
  const value = priceScheduledScore(
    { ...plan!, ...scoreSchedule(5, 0, 0, [3, 3], 2), afterSaving: null },
    7,
    false,
    0.5,
  );
  expect(value).toMatchObject({
    kind: "none",
    timing: 0,
    potential: 0,
    schedule: { shortfall: 4 },
  });
});

it("respects debt, the post-score floor and the gross draw before each turn", () => {
  expect(scoreSchedule(2, 1, 1, [3, 1], 2)).toMatchObject({
    kind: "second",
    funding: 2,
    turns: [
      { cash: 2, remaining: 1 },
      { cash: 1, remaining: 0 },
    ],
  });
  expect(scoreSchedule(2, 1, 1, [3, 1], 1)).toMatchObject({
    kind: "none",
    reason: "mandatory_draw",
  });
  expect(scoreSchedule(2, 1, 1, [0, 3], 2)).toMatchObject({
    kind: "none",
    shortfall: 1,
  });
  const v = nativeInput(fixture(1), "corp").playerView;
  expect(
    scoringTurns({
      ...v,
      own: { ...v.own, stackOrRdCount: 3 },
      corpMandatoryGrossDrawCount: 2,
    }),
  ).toBe(1);
  expect(scoringTurns({ own: v.own })).toBeUndefined();
});
