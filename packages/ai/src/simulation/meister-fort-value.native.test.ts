import { planningCardFactsByDefinitionId } from "@netgrid/cards/planning";
import {
  createCorpTurnForecast,
  getLegalActions,
  getPlayerView,
} from "@netgrid/engine";
import type { GameState } from "@netgrid/shared";
import { expect, it } from "vitest";
import { RealEngineFixtureBuilder } from "../evaluation/real-engine-fixture-builder";
import { buildAiDecisionInput } from "../runtime/ai-decision-input";
import { positionBoard } from "../plans/corp-position-value";
import { play, read, verifyReplay } from "./corp-fort.test-support";
import { meisterOpening } from "./meister-opening.test-support";
import {
  corp,
  passRunnerAndDraw,
  projectedWindowRisk,
} from "./meister-money-clicks.test-support";
import { fortContribution, fortOpportunity } from "./corp-fort-opportunity";
import type { FortPlacement } from "./corp-fort-window";
import type { HoldWindows } from "./corp-agenda-hq";
import { compareLinearEndings } from "./corp-linear-comparison";
import { assessInstalledIceLayer } from "../corp/defense/optional-root-rez";
import { assertAiInputIsSideSafe } from "./side-safe-input";

const wall = 450,
  corridor = 451,
  rock = 477,
  masons = 529;
const build = (id: number, site = "new_remote") => ({ id, site });
const atHome = build(wall, "hq");
type Step = ReturnType<typeof build> | "credit" | "rez";

function card(state: GameState, definition: number) {
  const sources = state.corp.hq.filter(
    (id) => state.cardInstances[id]!.definitionId === definition,
  );
  expect(sources).toHaveLength(1);
  return sources[0]!;
}

// Prescribed, independently executed lines. No search order or plan rank can
// change these endpoints. Only the Corp's view and the actual installation
// bindings reach the comparison.
function control(start: GameState, ...steps: Step[]) {
  let state = start;
  const installs: FortPlacement[] = [];
  for (const step of steps) {
    if (step === "credit")
      state = play(state, read(state, "corp", "gain_credit"));
    else if (step === "rez") {
      const bound = state.corp.servers.find((s) => s.id === "r1")!.root[0]!;
      state = play(state, read(state, "corp", "rez_card", bound));
    } else {
      const action = read(
        state,
        "corp",
        "install_card",
        card(state, step.id),
        step.site,
      );
      installs.push({ source: action.source, server: step.site });
      state = play(state, action);
    }
  }
  verifyReplay(start, state);
  return { state, installs };
}

function comparison(start: GameState) {
  const input = buildAiDecisionInput(start, "corp", {
    difficulty: "hard",
    profileId: "corp-maestro-v0.1-hard",
    ownDeckSnapshot: corp,
  });
  expect(assertAiInputIsSideSafe(input)).toBe(true);
  const windows: HoldWindows = new WeakMap();
  const measure = (state: GameState) => {
    const window = createCorpTurnForecast(state, true).wait();
    const view =
      state === start
        ? input.playerView
        : getPlayerView(state, "corp", { includeCorpRemotePlanning: true });
    const board = positionBoard(
      input,
      view,
      window,
      true,
      true,
      undefined,
      true,
    );
    windows.set(board, window);
    return board;
  };
  const before = measure(start);
  const inspect = fortOpportunity(input, before, windows, true)!;
  return (...steps: Step[]) => {
    const { state, installs } = control(start, ...steps);
    const after = measure(state);
    const value = inspect(after, false, () => installs);
    return { state, installs, after, before, value, inspect, windows };
  };
}

it.each([8, 9, 10])("compares six fixed openings at %i credits", (credits) => {
  const initial = meisterOpening(45, credits);
  const apply = comparison(initial);
  const rows = [
    apply(atHome, build(masons), "rez", build(corridor, "r1")),
    apply(build(wall), "credit", "credit"),
    ...[corridor, rock].flatMap((id) => [
      apply(atHome, build(id), "credit"),
      apply(atHome, build(id), build(masons, "r1"), "rez"),
    ]),
  ];
  const linear = compareLinearEndings(
    getPlayerView(initial, "corp").agendaPointsToWin,
    rows.map(({ before, after }) => ({
      role: "defense",
      provider: "defense",
      outlook: { before, after, stop: "turn_complete", limited: false },
    })),
    0,
  );
  expect(linear.rows?.map((r) => r.total)).toEqual(Array(6).fill(-9));

  const [played, money, free, occupied, short, discount] = rows.map(
    (r) => r.value,
  );
  const gain = credits >= 9 ? 4 / 45 : 0;
  expect(money).toMatchObject({
    reason: "priced",
    site: "r1",
    ice: [card(initial, wall)],
    jointRez: 6,
    funds: credits - 4,
    earlierScores: credits >= 9 ? 4 : 0,
    earlierIncome: 0,
    earlier: gain,
    previous: 0,
    total: 3 * gain,
  });
  expect(played).toEqual(occupied);
  const unfunded = "joint_defense_and_score_budget_unfunded";
  for (const value of [played, occupied, discount]) {
    expect(value).toMatchObject({
      reason: credits === 8 ? unfunded : "occupied",
      binding: { root: [{ source: card(initial, masons), active: true }] },
      jointRez: 8,
      total: 0,
      ...(credits === 8 ? { shortfall: 1 } : { funds: credits - 9 }),
    });
    expect(value).not.toHaveProperty("earlier");
  }
  expect(short).toMatchObject({
    reason: unfunded,
    jointRez: 12,
    shortfall: 11 - credits,
    total: 0,
  });
  // Ten credits cover all three ICE. Reserving them for no earlier
  // deadline would make this path strictly worse than a failed defense.
  expect(free).toMatchObject(
    credits >= 9
      ? {
          reason: "priced",
          jointRez: 10,
          funds: credits - 9,
          earlier: 0,
          option: { use: false, reserveImpact: credits - 11 },
          liquidity: 0,
          total: 0,
        }
      : { reason: unfunded, shortfall: 1 },
  );
  if (money?.status !== "protected") throw Error("missing money deadline");
  expect(
    money.deadlines.map((d) => [
      d.definitionId,
      d.copies,
      d.prepared,
      d.deferred,
    ]),
  ).toEqual([
    [405, 1, credits >= 9 ? 2 : null, null],
    [424, 2, credits >= 9 ? 2 : null, null],
    [427, 1, credits >= 9 ? 2 : null, null],
    [431, 1, null, null],
    [432, 2, 2, 2],
  ]);
  const row = rows[1]!;
  const wrong = row.inspect(row.after, false, () => [
    { source: card(initial, corridor), server: "new_remote" },
  ]);
  expect(wrong).toMatchObject({ status: "open", reason: "unbound_site" });
  expect(fortContribution(wrong)).toBeUndefined();
  const withRoot = rows[3]!;
  expect(
    withRoot.inspect(withRoot.after, false, () =>
      withRoot.installs.slice(0, -1),
    ),
  ).toMatchObject({ status: "open", reason: "unbound_site" });
});

it.each([8, 9, 10])(
  "recalculates the same vacancy after each credit from %i",
  (credits) => {
    const initial = meisterOpening(45, credits);
    const fort = control(initial, build(wall)).state;
    const next = comparison(fort);
    const money = next("credit", "credit");
    const one = control(fort, "credit").state;
    const finish = comparison(one);
    const preserved = finish("credit");
    const occupied = finish(build(masons, "r1"));
    const gain = credits >= 9 ? 4 / 45 : 0;
    const previous = credits === 10 ? gain : 0;
    expect(money.value).toMatchObject({
      earlier: gain,
      jointRez: 6,
      previous: 0,
      total: 3 * gain,
    });
    expect(preserved.value).toMatchObject({
      earlier: gain,
      jointRez: 6,
      previous,
      total: 3 * (gain - previous),
    });
    expect(occupied.value).toMatchObject({
      reason: "occupied",
      previous,
      total: -3 * previous || 0,
    });
    expect(money.value).toHaveProperty("deadlines");
    expect(preserved.state.corp.credits).toBe(credits + 2);
    expect(money.inspect(money.after, true, () => [])).toBeUndefined();
    verifyReplay(initial, preserved.state);
  },
);

it("does not roll the previously priced benefit forward on an unresolved endpoint", () => {
  const opening = meisterOpening(45, 10);
  const one = control(opening, build(wall), "credit").state;
  const { after, inspect, windows, value } = comparison(one)("credit");
  expect(value).toMatchObject({ previous: 4 / 45, earlier: 4 / 45, total: 0 });
  windows.delete(after);
  const uncertain = inspect(after, false, () => []);
  expect(uncertain).toMatchObject({
    status: "open",
    reason: "no_window",
    previous: 4 / 45,
  });
  expect(uncertain).not.toHaveProperty("total");
  expect(uncertain).not.toHaveProperty("earlier");
  expect(fortContribution(uncertain)).toBeCloseTo((-3 * 4) / 45);
});

it("never books the release of a reserve that was voluntarily declined", () => {
  const opening = meisterOpening(45, 6);
  const fort = control(opening, build(wall)).state;
  const apply = comparison(fort);
  for (const [result, impact] of [
    [apply("credit"), -1],
    [apply("credit", "credit"), 0],
  ] as const) {
    expect(result.value).toMatchObject({
      previous: 0,
      earlier: 0,
      option: { use: false, reserveImpact: impact },
      liquidity: 0,
      total: 0,
    });
  }
  const funded = control(meisterOpening(45, 10), build(wall), "credit").state;
  const { value } = comparison(funded)(build(corridor, "hq"));
  expect(value).toMatchObject({
    previous: 4 / 45,
    earlier: 0,
    option: { use: false, reserveImpact: -1 },
    liquidity: 0,
    total: -3 * (4 / 45),
  });
});

it("retains a real scarcity cost even when the optional reserve is declined", () => {
  const start = meisterOpening(45, 5);
  RealEngineFixtureBuilder.forState(start)
    .withCorpHqSize(0)
    .withCorpCardInHq(wall);
  const { value } = comparison(start)(build(wall), "credit", "credit");
  const count = start.corp.rd.length;
  const missing = (7 * 6) / (count * (count - 1));
  expect(value).toMatchObject({
    reason: "priced",
    demand: "second_agenda",
    missing,
    option: { use: false },
    total: -3 * missing,
  });
});

it("values the saved click once across two funded, free forts", () => {
  const start = meisterOpening(46, 13);
  const first = control(start, build(wall)).state;
  const { value } = comparison(first)(build(corridor), "credit");
  expect(value).toMatchObject({
    site: "r1",
    ice: [card(start, wall)],
    previous: 4 / 46,
    earlier: 4 / 46,
    total: 0,
  });
});

function forceDraw(state: GameState, id: number) {
  const cards = state.corp.rd;
  const selected = cards.findIndex(
    (c) => state.cardInstances[c]!.definitionId === id,
  );
  expect(selected).toBeGreaterThanOrEqual(0);
  [cards[0], cards[selected]] = [cards[selected]!, cards[0]!];
}

function nextCorp(state: GameState) {
  return passRunnerAndDraw(play(state, read(state, "corp", "end_turn")));
}

it("keeps the forecast independent of order and realizes the five advances with both reserves after passes", () => {
  const start = meisterOpening(45);
  forceDraw(start, 405);
  const { state: end, value } = comparison(start)(
    build(wall),
    "credit",
    "credit",
  );
  const reverse = structuredClone(start);
  reverse.corp.rd.reverse();
  expect(comparison(reverse)(build(wall), "credit", "credit").value).toEqual(
    value,
  );
  let current = nextCorp(end);
  const agenda = card(current, 405);
  current = play(current, read(current, "corp", "install_card", agenda, "r1"));
  for (const n of [2, 3]) {
    for (let i = 0; i < n; i++)
      current = play(current, read(current, "corp", "advance_card", agenda));
    if (n === 2) {
      expect(
        getLegalActions(current, "corp").some((a) => a.type === "score_agenda"),
      ).toBe(false);
      current = nextCorp(current);
    }
  }
  const reserve =
    planningCardFactsByDefinitionId(wall)!.rezCost! +
    planningCardFactsByDefinitionId(corridor)!.rezCost!;
  expect(current.corp.credits).toBe(reserve);
  current = play(current, read(current, "corp", "score_agenda", agenda));
  expect(current.corp.scoreArea).toContain(agenda);
  verifyReplay(start, current);
});

function installed(state: GameState, site: string) {
  const input = buildAiDecisionInput(state, "corp", {
    difficulty: "hard",
    profileId: "corp-maestro-v0.1-hard",
    ownDeckSnapshot: corp,
  });
  const server = input.playerView.servers.find((s) => s.id === site)!;
  const layer = assessInstalledIceLayer(input, server, server.ice[0]!);
  if (layer?.strength === undefined) throw Error("missing strength at " + site);
  return { ...layer, strength: layer.strength };
}

it("re-quotes the actual root on activation and on replacement by a newly drawn agenda", () => {
  const start = meisterOpening(45);
  forceDraw(start, 405);
  const apply = comparison(start);
  const path = [atHome, build(rock), build(masons, "r1")];
  const inactive = apply(...path);
  const active = apply(...path, "rez");
  expect(inactive.value).toMatchObject({
    binding: { root: [{ active: false }] },
    jointRez: 12,
    shortfall: 3,
  });
  expect(active.value).toMatchObject({
    jointRez: 8,
    funds: 0,
    reason: "occupied",
  });
  expect(active.state.corp.credits).toBe(
    inactive.state.corp.credits -
      planningCardFactsByDefinitionId(masons)!.rezCost!,
  );
  for (const site of ["hq", "r1"]) {
    const base = installed(inactive.state, site);
    const changed = installed(active.state, site);
    expect(changed.rez).toBe(base.rez - 2);
    expect(changed.strength).toBeGreaterThan(base.strength);
  }
  const drawn = nextCorp(active.state);
  const replace = read(drawn, "corp", "install_card", card(drawn, 405), "r1");
  expect(replace.payload?.rootReplacement).toBeTruthy();
  const replaced = play(drawn, replace);
  expect(replaced.corp.archives).toContain(card(start, masons));
  for (const site of ["hq", "r1"])
    expect(installed(replaced, site)).toEqual(installed(inactive.state, site));
  expect(projectedWindowRisk(replaced, false, "hq").risk).toMatchObject({
    knowledge: "unknown",
    reason: "joint_defense_and_score_budget_unfunded",
  });
  verifyReplay(start, replaced);
});

// Script the two possible timing windows for the installed root support.
// Each pass is an actual legal Corp action, including after rezzing ICE.
function accessWhenPassed(current: GameState) {
  for (let i = 0; i < 6; i++) {
    const runner = getLegalActions(current, "runner");
    if (runner.some((a) => a.type === "access_card"))
      return play(current, read(current, "runner", "access_card"));
    const step = runner.some((a) => a.type === "continue_run")
      ? read(current, "runner", "continue_run")
      : read(current, "corp", "decline_rez");
    current = play(current, step);
  }
  throw Error("missing access");
}

it("re-quotes the uncovered slot and its actual ICE when the Runner trashes the discount", () => {
  const start = meisterOpening(45);
  forceDraw(start, 405);
  const { state: active } = control(
    start,
    atHome,
    build(rock),
    build(masons, "r1"),
    "rez",
  );
  let current = play(active, read(active, "corp", "end_turn"));
  current = play(
    current,
    read(current, "runner", "start_run", undefined, "r1"),
  );
  current = play(current, read(current, "corp", "decline_rez"));
  current = accessWhenPassed(current);
  current = play(current, read(current, "runner", "trash_accessed_card"));
  expect(current.corp.archives).toContain(card(start, masons));
  expect(current.corp.servers.find((s) => s.id === "r1")!.root).toHaveLength(0);
  const drawn = passRunnerAndDraw(current);
  for (const site of ["hq", "r1"]) {
    const base = installed(active, site);
    const changed = installed(drawn, site);
    expect(changed.rez).toBe(base.rez + 2);
    expect(changed.strength).toBeLessThan(base.strength);
  }
  expect(projectedWindowRisk(drawn, false, "r1").risk).toMatchObject({
    knowledge: "unknown",
    reason: "joint_defense_and_score_budget_unfunded",
  });
  verifyReplay(start, drawn);
});

it("withdraws a time claim when the Runner's visible breaker reaches the fort", () => {
  const start = meisterOpening(45);
  forceDraw(start, 405);
  RealEngineFixtureBuilder.forState(start).withRunnerProgramInstalled(141);
  start.runner.memoryUsed = 1;
  const { state: end, value } = comparison(start)(
    build(wall),
    "credit",
    "credit",
  );
  expect(value).toMatchObject({
    status: "unavailable",
    reason: "no_stop",
    total: 0,
  });
  const drawn = nextCorp(end);
  const agenda = card(drawn, 405);
  let current = play(drawn, read(drawn, "corp", "install_card", agenda, "r1"));
  current = play(current, read(current, "corp", "end_turn"));
  current = play(
    current,
    read(current, "runner", "start_run", undefined, "r1"),
  );
  current = play(current, read(current, "corp", "rez_ice", card(start, wall)));
  current = play(current, read(current, "corp", "decline_rez"));
  for (
    let i = 0;
    i < 5 &&
    !getLegalActions(current, "runner").some(
      (a) => a.type === "break_subroutine",
    );
    i++
  )
    current = play(current, read(current, "runner", "pump_breaker"));
  current = play(current, read(current, "runner", "break_subroutine"));
  current = accessWhenPassed(current);
  current = play(current, read(current, "runner", "steal_agenda"));
  expect(current.runner.scoreArea).toContain(agenda);
  verifyReplay(start, current);
});
