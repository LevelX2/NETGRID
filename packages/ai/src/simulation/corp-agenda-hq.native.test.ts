import {
  createCorpTurnForecast,
  createGameAfterSetup,
  validateGameState,
} from "@netgrid/engine";
import { DEMO_DECKS } from "@netgrid/shared";
import { expect, it } from "vitest";
import {
  apply,
  nativeInput,
  offered,
} from "../../../../tests/maintenance-window/final-support/fixture";
import { assertReplay } from "../../../../tests/maintenance-window/repair-reactive-group/fixture";
import { RealEngineFixtureBuilder } from "../evaluation/real-engine-fixture-builder";
import { compareFinalAgendaPlans } from "./corp-plan-competition";
import { rankCorpPlans } from "./corp-plan-ranking";

function lastClick(
  visible: boolean,
  ice?: "hq" | "r1",
  reference = ice === "r1" ? 0 : 1,
  restricted = false,
  contestedInstall = false,
) {
  // Executive Extraction reduces the Gray Ops agenda to two advances.
  // Synthetic Intelligence also needs two but cannot score on installation.
  const hardware = 341,
    agendaId = restricted ? 1110 : 1241;
  const runner = DEMO_DECKS.demo_runner_001;
  const initial = createGameAfterSetup({
    seed: "corp-linear-hq-hold",
    corpDeck: {
      ...DEMO_DECKS.demo_corp_001,
      cards: [
        { id: agendaId, quantity: 1 },
        { id: 413, quantity: 1 },
        { id: 502, quantity: 1 },
        { id: 450, quantity: 1 },
        { id: 449, quantity: 25 },
      ],
    },
    runnerDeck: {
      ...runner,
      cards: [
        ...runner.cards.filter((c) => c.id !== hardware),
        { id: hardware, quantity: 1 },
      ],
    },
  });
  let state = apply(
    initial,
    offered(initial, "corp", (a) => a.type === "mandatory_draw"),
  );
  const fixture = RealEngineFixtureBuilder.forState(state)
    .withCorpHqSize(0)
    .withCorpCardInHq(agendaId)
    .withCorpCardInHq(502)
    .withCorpRemoteRoot("r2", 413, 3)
    .withCorpCredits(6)
    .withRunnerCredits(0)
    .withRunnerCardInGrip(hardware);
  if (ice) fixture.withRezzedCorpIceOnServer(ice, 450);
  state = apply(
    state,
    offered(state, "corp", (a) => a.type === "score_agenda"),
  );
  state.corp.clicks = 1;
  if (visible) {
    const id = state.runner.grip.find(
      (id) => state.cardInstances[id]!.definitionId === hardware,
    )!;
    state.runner.grip = state.runner.grip.filter((c) => c !== id);
    state.runner.rig.hardware.push(id);
    Object.assign(state.cardInstances[id]!, {
      zone: { side: "runner", zone: "rig" },
      faceup: true,
      rezzed: true,
    });
  }
  expect(validateGameState(state).ok).toBe(true);
  const input = nativeInput(state, "corp");
  const engine = createCorpTurnForecast(state, true);
  const agenda = state.corp.hq[0]!;
  const target: "r1" | "new_remote" = ice === "r1" ? "r1" : "new_remote";
  const project = {
    input,
    agenda,
    target,
    maximum: { numerator: 0, denominator: 1 },
  };
  const actions = [
    offered(state, "corp", (a) => a.type === "gain_credit"),
    offered(
      state,
      "corp",
      (a) =>
        a.type === "install_card" &&
        a.source === agenda &&
        a.payload?.serverId === target,
    ),
  ];
  const ends = actions.map((action, index) => ({
    index,
    end: engine.start(action.actionId),
    project: index === 1 ? project : undefined,
  }));
  const control = compareFinalAgendaPlans(project, ends, reference, 0.5);
  const result = compareFinalAgendaPlans(
    project,
    ends,
    reference,
    0.5,
    true,
    contestedInstall,
  );
  expect(result.rows?.map((r) => r.attack)).toEqual(
    control.rows?.map((r) => r.attack),
  );
  const winner = result.reason === "change" ? result.leaders[0]! : reference;
  const after = apply(state, actions[winner]!);
  expect(after.corp.clicks).toBe(0);
  expect(validateGameState(after).ok).toBe(true);
  expect(after.corp.hq.includes(agenda)).toBe(winner === 0);
  assertReplay(state, after);
  return { control, result };
}

it("changes the winning plan when HQ Interface moves from the hidden grip to the public rig", () => {
  const ordinary = lastClick(false);
  expect(ordinary.control.reason).toBe("reference");
  expect(ordinary.result).toMatchObject({ reason: "change", leaders: [0] });
  expect(ordinary.result.rows?.[0]?.hold).toMatchObject({
    cards: 2,
    sampled: 1,
    reach: 1,
    access: 0.5,
    advance: 2,
    install: 1,
    required: 3,
    window: "next",
    scoreBlockedOnInstallTurn: false,
    base: 17,
    installCost: 3,
    credited: 10.5,
  });
  expect(ordinary.result.rows?.[1]?.development).toMatchObject({
    access: 1,
    credited: 8.5,
  });
  const exposed = lastClick(true).result;
  expect(exposed.rows?.[0]?.hold).toMatchObject({
    cards: 2,
    sampled: 2,
    reach: 1,
    access: 1,
    credited: 7,
  });
  expect(exposed).toMatchObject({ reason: "reference", leaders: [1] });
});

it("respects a score restriction even if installation and markers fit in three clicks", () => {
  const { result } = lastClick(false, undefined, 1, true);
  expect(result.rows?.[0]?.hold).toMatchObject({
    advance: 2,
    required: 3,
    nextClicks: 3,
    scoreBlockedOnInstallTurn: true,
    window: "second",
    oneMoreCreditWindow: "second",
    credited: 3.75,
  });
  expect(result.rows?.[1]?.development).toMatchObject({
    kind: "next",
    credited: 10,
  });
  expect(result.reason).toBe("reference");
});

it("makes the protection veto visible when the incumbent keeps an agenda in an equally exposed HQ", () => {
  const { result } = lastClick(true, undefined, 0);
  expect(result.rows?.[0]?.attack).toEqual(result.rows?.[1]?.attack);
  expect(result.rows?.[1]?.protected).toBe(false);
  expect(result.rows![1]!.total - result.rows![0]!.total).toBeCloseTo(1.5);
  expect(result).toMatchObject({ reason: "unfunded", leaders: [1] });
});

it("compares the same open fort to an equally exposed hand, keeping the protection result", () => {
  const { result } = lastClick(true, undefined, 0, false, true);
  expect(result).toMatchObject({
    reason: "change",
    leaders: [1],
    risk: {
      allowed: true,
      against: 0,
      reason: "no_extra_exposure",
      extra: 0,
      gain: 1.5,
      cost: 0,
    },
  });
  const [hq, fort] = result.rows!;
  expect(fort).toMatchObject({
    protected: false,
    contested: { next: true, funded: true, theftWins: false },
  });
  expect(fort!.total - hq!.total).toBeCloseTo(1.5);
  expect(lastClick(true, "hq", 0, false, true).result.reason).toBe("reference");
  expect(lastClick(false, undefined, 0, false, true).result.reason).toBe(
    "reference",
  );
});

it("never trades a new winning attack, a higher cap or missing reserves for extra tempo", () => {
  const { result } = lastClick(true, undefined, 0, false, true);
  const [hq, fort] = result.rows!;
  const flags = fort!.contested!;
  for (const [patch, reason] of [
    [{ contested: { ...flags, theftWins: true } }, "theft_wins"],
    [{ contested: { ...flags, funded: false } }, "shortfall"],
    [{ contested: { ...flags, next: false } }, "no_score_next"],
    [
      {
        attack: {
          ...fort!.attack,
          terminal: false,
          maximum: fort!.attack.maximum + 1,
        },
      },
      "higher_maximum",
    ],
    [{ attack: { ...fort!.attack, terminal: true } }, "new_terminal"],
    [
      {
        attack: {
          ...fort!.attack,
          terminal: false,
          exposure: fort!.attack.exposure + 0.01,
        },
      },
      "no_time_saved",
    ],
  ] as const) {
    const attempt = rankCorpPlans(
      [
        { ...hq!, attack: { ...hq!.attack, terminal: false } },
        { ...fort!, attack: { ...fort!.attack, terminal: false }, ...patch },
      ],
      0,
    );
    expect(attempt.reason).not.toBe("change");
    expect(attempt.risk).toMatchObject({ allowed: false, reason });
  }
  expect(rankCorpPlans([hq!, { ...fort!, total: hq!.total }], 0)).toMatchObject(
    { reason: "tie" },
  );
});

it("checks the exposed winner against every tied way of holding the same agenda", () => {
  const { result } = lastClick(true, undefined, 0, false, true);
  const [hq, fort] = result.rows!;
  // Isolate ranking from forecasting. Swap 2.6 points of liquidity for
  // lower exposure on one holding route, leaving the two totals tied.
  const safer = {
    ...hq!,
    index: 2,
    hold: { ...hq!.hold!, window: "second" as const },
    attack: { ...hq!.attack, exposure: hq!.attack.exposure - 0.2 },
    components: {
      ...hq!.components,
      liquidity: hq!.components.liquidity - 2.6,
      exposure: hq!.components.exposure + 2.6,
    },
  };
  const ranked = rankCorpPlans([hq!, fort!, safer], 0);
  expect(ranked).toMatchObject({
    leaders: [1],
    reason: "increased_risk",
    risk: {
      allowed: false,
      against: 2,
      reason: "insufficient_progress",
      gain: 1.5,
      cost: expect.closeTo(2.6, 6),
    },
  });
});

it("uses the defense of the actual server even when one access would cover all of HQ", () => {
  const hq = lastClick(true, "hq").result;
  expect(hq.rows?.[0]?.hold).toMatchObject({
    sampled: 2,
    reach: 0,
    access: 0,
    credited: 14,
  });
  expect(hq).toMatchObject({ reason: "change", leaders: [0] });
  const fort = lastClick(false, "r1").result;
  expect(fort.rows?.[1]).toMatchObject({
    protected: true,
    development: { access: 0, credited: 17 },
  });
  expect(fort).toMatchObject({ reason: "change", leaders: [1] });
});
