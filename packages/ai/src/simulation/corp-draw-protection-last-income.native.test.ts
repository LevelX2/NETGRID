import { createCorpTurnForecast, validateGameState } from "@netgrid/engine";
import { expect, it } from "vitest";
import { nativeInput } from "../../../../tests/maintenance-window/final-support/fixture";
import { toRunnerTurnFromCorpMain } from "../../../engine/src/test-fixtures/mechanic-smoke-fixtures";
import { RealEngineFixtureBuilder } from "../evaluation/real-engine-fixture-builder";
import {
  REQUIRED,
  STOP,
  apply,
  assess,
  attack,
  cost,
  protectionPosition,
  verifyReplay,
} from "./corp-draw-protection.test-support";

const ICE = 491;
const EXPERTS = 502;
const REZ = 3;
function position(cash: number, clicks: number) {
  const state = protectionPosition(
    cash,
    clicks,
    "corp-last-income-for-reserve",
    [ICE, EXPERTS],
  );
  RealEngineFixtureBuilder.forState(state)
    .withCorpCardInHq(EXPERTS)
    .withCorpIceOnServer("r1", ICE);
  const [agenda, experts] = state.corp.hq;
  const ice = state.corp.servers.find((s) => s.id === "r1")?.ice[0];
  if (!agenda || !ice || !experts) throw Error("Missing test cards.");
  expect(validateGameState(state).ok).toBe(true);
  return { state, agenda, ice, experts };
}

type Step = "agenda" | "gain" | "experts";
function line(f: ReturnType<typeof position>, steps: Step[]) {
  const initial = structuredClone(f.state);
  let state = structuredClone(initial);
  const fort = "r1";
  const actions = (x: Step) =>
    nativeInput(state, "corp").legalActions.find((a) =>
      x === "agenda"
        ? a.type === "install_card" &&
          a.source === f.agenda &&
          a.payload?.serverId === fort
        : x === "gain"
          ? a.type === "gain_credit" && a.source === "basic_action"
          : a.type === "play_operation" && a.source === f.experts,
    );
  const trace = [];
  let previous:
    | Extract<
        ReturnType<ReturnType<typeof createCorpTurnForecast>["start"]>,
        { known: true }
      >
    | undefined;
  for (const step of steps) {
    const forecast = createCorpTurnForecast(state, true);
    expect(forecast.version).toBe(state.stateVersion);
    const action = actions(step);
    if (!action) {
      expect(state.corp.clicks).toBe(0);
      expect(previous?.continuations).toEqual([]);
      trace.push({ step, allowed: false });
      continue;
    }
    const option = previous?.continuations.find((x) => x.matches(action));
    if (previous && !option) throw Error("Missing forecast continuation");
    const prediction = option
      ? option.project()
      : forecast.start(action.actionId);
    if (!prediction.known) throw Error(prediction.reason);
    expect(cost(action)).toBe(0);
    const cash = state.corp.credits;
    const clicks = state.corp.clicks;
    state = apply(state, action);
    const delta = step === "gain" ? 1 : step === "experts" ? 3 : 0;
    expect(state.corp.credits).toBe(cash + delta);
    expect(state.corp.clicks).toBe(clicks - 1);
    expect(prediction.view.own).toMatchObject({
      credits: state.corp.credits,
      clicks: state.corp.clicks,
    });
    if (step === "experts") {
      expect(action.payload?.gainCreditsAmount).toBe(3);
      expect(state.corp.hq).not.toContain(f.experts);
      expect(state.corp.archives).toContain(f.experts);
      expect(actions("experts")).toBeUndefined();
      expect(
        prediction.continuations.some(
          (x) => x.type === "play_operation" && x.source === f.experts,
        ),
      ).toBe(false);
    }
    for (const next of ["agenda", "gain", "experts"] as const) {
      const current = actions(next);
      if (current)
        expect(
          prediction.continuations.some((x) => x.matches(current)),
          next,
        ).toBe(true);
    }
    previous = prediction;
    trace.push({ step, allowed: true });
  }
  if (!previous?.runnerWindow.complete) throw Error("Missing runner frame.");
  const start = toRunnerTurnFromCorpMain(state);
  verifyReplay(initial, start);
  const { playerView } = nativeInput(start, "corp");
  expect(playerView.opponent.rig ?? []).toEqual([]);
  const card = playerView.servers
    .find((s) => s.id === fort)
    ?.root.find((a) => a.instanceId === f.agenda);
  const remainsInHQ = state.corp.hq.includes(f.agenda);
  if (remainsInHQ) {
    expect(card).toBeUndefined();
    return {
      trace,
      remainsInHQ,
      cash: state.corp.credits,
      clicks: state.corp.clicks,
    };
  }
  expect(card?.advancementRequirement).toBe(REQUIRED);
  expect(card?.advancementCounters ?? 0).toBe(0);
  const paid = assess(f, start, fort, REQUIRED);
  expect(
    assess(f, start, fort, REQUIRED, previous.runnerWindow.projectedView),
  ).toEqual(paid);
  const noReserve = assess(f, start, fort, 0);
  expect(attack(initial, start, fort, f.ice, REZ)).toBe("stopped");
  return {
    trace,
    remainsInHQ,
    cash: state.corp.credits,
    clicks: state.corp.clicks,
    paid,
    noReserve,
  };
}

it.each([1, 2, 4])("books the last income against a gap of %s", (gap) => {
  const base = REQUIRED + REZ - gap;
  const f = position(base, 2);
  const paths = [
    { steps: ["agenda"], delta: 0, clicks: 1 },
    { steps: ["agenda", "gain"], delta: 1, clicks: 0 },
    { steps: ["agenda", "experts"], delta: 3, clicks: 0 },
  ] satisfies { steps: Step[]; delta: number; clicks: number }[];
  for (const { steps, delta, clicks } of paths) {
    const cash = base + delta;
    const remaining = Math.max(0, gap - delta);
    const funded = remaining === 0;
    expect(line(f, steps)).toMatchObject({
      remainsInHQ: false,
      cash,
      clicks,
      paid: {
        cash,
        reserve: 4,
        gap: remaining,
        funded,
        rez: funded ? [[f.ice, REZ]] : [],
        access: funded ? STOP : { numerator: 1, denominator: 1 },
      },
      noReserve: {
        cash,
        reserve: 0,
        gap: 0,
        funded: true,
        rez: [[f.ice, REZ]],
        access: STOP,
        afterDefense: cash - REZ,
      },
    });
  }
  if (gap === 2) {
    const { trace: _a, ...ahead } = line(f, ["experts", "agenda"]);
    const { trace: _b, ...behind } = line(f, ["agenda", "experts"]);
    expect(ahead).toEqual(behind);
  }
});

it("one click cannot combine operation and installation in either order", () => {
  const f = position(5, 1);
  expect(line(f, ["agenda", "experts"])).toMatchObject({
    trace: [
      { step: "agenda", allowed: true },
      { step: "experts", allowed: false },
    ],
    remainsInHQ: false,
    cash: 5,
    clicks: 0,
    paid: { gap: 2, funded: false },
  });
  expect(line(f, ["experts", "agenda"])).toMatchObject({
    trace: [
      { step: "experts", allowed: true },
      { step: "agenda", allowed: false },
    ],
    remainsInHQ: true,
    cash: 8,
    clicks: 0,
  });
});
