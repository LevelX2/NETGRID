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

const ICE = 450;
const REZ = 2;
function position(cash: number, clicks: number) {
  const state = protectionPosition(cash, clicks, "corp-last-click-ice", [ICE]);
  RealEngineFixtureBuilder.forState(state).withCorpCardInHq(ICE);
  const [agenda, ice] = state.corp.hq;
  if (!agenda || !ice) throw Error("Missing test cards.");
  expect(validateGameState(state).ok).toBe(true);
  return { state, agenda, ice };
}

type Path = "agenda" | "agendaIce" | "iceAgenda" | "wrong";
function line(f: ReturnType<typeof position>, path: Path) {
  const initial = structuredClone(f.state);
  let state = structuredClone(initial);
  const first = path === "iceAgenda" ? f.ice : f.agenda;
  const second = first === f.ice ? f.agenda : f.ice;
  const install = (source: string, fort: string) =>
    nativeInput(state, "corp").legalActions.find(
      (a) =>
        a.type === "install_card" &&
        a.source === source &&
        a.payload?.serverId === fort,
    );
  const head = install(first, "new_remote");
  if (!head) throw Error("No native new-fort offer.");
  const forecast = createCorpTurnForecast(state, true);
  expect(forecast.version).toBe(state.stateVersion);
  let prediction = forecast.start(head.actionId);
  if (!prediction.known) throw Error(prediction.reason);
  expect(cost(head)).toBe(0);
  state = apply(state, head);
  const firstFort = state.corp.servers.find(
    (s) => s.root.includes(first) || s.ice.includes(first),
  )?.id;
  if (!firstFort) throw Error("First card not installed.");
  const fresh = install(second, path === "wrong" ? "new_remote" : firstFort);
  expect(!!fresh).toBe(initial.corp.clicks === 2);
  if (fresh && path !== "agenda") {
    const option = prediction.continuations.find((x) => x.matches(fresh));
    if (!option) throw Error("Forecast did not bind the fresh installation.");
    expect(cost(fresh)).toBe(0);
    prediction = option.project();
    if (!prediction.known) throw Error(prediction.reason);
    state = apply(state, fresh);
  } else if (!fresh) {
    expect(
      prediction.continuations.some(
        (x) => x.type === "install_card" && x.source === second,
      ),
    ).toBe(false);
  }
  expect(prediction.view.own).toMatchObject({
    credits: state.corp.credits,
    clicks: state.corp.clicks,
  });
  if (!prediction.runnerWindow.complete)
    throw Error(prediction.runnerWindow.reason);
  const fort = state.corp.servers.find((s) => s.root.includes(f.agenda));
  if (!fort) throw Error("Agenda must be installed.");
  const start = toRunnerTurnFromCorpMain(state);
  verifyReplay(initial, start);
  const { playerView } = nativeInput(start, "corp");
  expect(playerView.opponent.rig ?? []).toEqual([]);
  const card = playerView.servers
    .find((s) => s.id === fort.id)
    ?.root.find((a) => a.instanceId === f.agenda);
  expect(card?.advancementRequirement).toBe(REQUIRED);
  expect(card?.advancementCounters ?? 0).toBe(0);
  const paid = assess(f, start, fort.id, REQUIRED);
  expect(
    assess(f, start, fort.id, REQUIRED, prediction.runnerWindow.projectedView),
  ).toEqual(paid);
  const noReserve = assess(f, start, fort.id, 0);
  return {
    paid,
    noReserve,
    cash: state.corp.credits,
    clicks: state.corp.clicks,
    targetIce: fort.ice,
    runner: attack(initial, start, fort.id, fort.ice[0], REZ),
  };
}

it.each([5, 6])(
  "checks both legal installation orders at %s credits",
  (cash) => {
    const f = position(cash, 2);
    const unguarded = line(f, "agenda");
    const wrong = line(f, "wrong");
    for (const r of [unguarded, wrong]) {
      expect(r.paid).toMatchObject({
        cash,
        reserve: 4,
        funded: false,
        rez: [],
        access: { numerator: 1, denominator: 1 },
      });
      expect(r.paid.gap).toBeUndefined();
      expect(r.runner).toBe("access");
    }
    const r = line(f, "agendaIce");
    expect(line(f, "iceAgenda")).toEqual(r);
    expect(r).toMatchObject({
      cash,
      clicks: 0,
      targetIce: [f.ice],
      runner: "stopped",
    });
    expect(r.noReserve).toMatchObject({
      cash,
      reserve: 0,
      funded: true,
      rez: [[f.ice, REZ]],
      access: STOP,
      afterDefense: cash - REZ,
    });
    expect(r.paid).toMatchObject({
      cash,
      reserve: 4,
      funded: cash === 6,
      gap: 6 - cash,
      rez: cash === 6 ? [[f.ice, REZ]] : [],
      access: cash === 6 ? STOP : { numerator: 1, denominator: 1 },
    });
  },
);

it("one click legally installs the agenda but not the follow-up ICE", () => {
  const result = line(position(6, 1), "agendaIce");
  expect(result).toMatchObject({
    cash: 6,
    clicks: 0,
    targetIce: [],
    runner: "access",
    paid: { funded: false, rez: [] },
  });
});
