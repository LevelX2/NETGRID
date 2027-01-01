import { createCorpTurnForecast, validateGameState } from "@netgrid/engine";
import type { GameState } from "@netgrid/shared";
import { expect, it } from "vitest";
import { RealEngineFixtureBuilder } from "../evaluation/real-engine-fixture-builder";
import { releaseAiMatchRuntime } from "../runtime/match-runtime-memory";
import { actions, play, read, verifyReplay } from "./corp-fort.test-support";
import { validateCompetitionPriceReceipt } from "./corp-plan-comparison-explanation";
import {
  chooseRunDefense,
  corp,
  developmentPosition,
  diagnose,
  passRunnerAndDraw,
  type MidgameSetup,
} from "./meister-money-clicks.test-support";

function corridor(cash: number, setup: MidgameSetup = {}) {
  const state = developmentPosition({
    cash,
    clicks: 2,
    corrosion: true,
    multiAccess: false,
    cards: [424, 451],
    ...setup,
  });
  const ice = state.corp.hq.find(
    (id) => state.cardInstances[id]!.definitionId === 451,
  )!;
  const agenda = state.corp.hq.find((id) => id !== ice)!;
  return { state, ice, agenda };
}

type Summary = ReturnType<typeof diagnose>["summary"];

function layer(summary: Summary, ice: string, site: string) {
  const action = summary.legal.find(
    (a) => a.type === "install_card" && a.source === ice && a.target === site,
  )!;
  const comparison = summary.probe.search!.strategicChoice!;
  const rows = validateCompetitionPriceReceipt(comparison).rows!;
  const slots = comparison.actionReviews!.find(
    (a) => a.action === action.id,
  )!.slots;
  expect(slots.length).toBeGreaterThan(0);
  const visits = summary.observation!.previews.filter((p) =>
    slots.includes(p.option),
  );
  const prices = rows.filter((p) => slots.includes(p.index));
  return { action, prices, visits };
}

// Follow the exact copy through the native forecast and into the price
// receipt. Visiting the prefix or pricing the credit sibling is insufficient.
function protectedEnd(
  summary: Summary,
  ice: string,
  agenda: string,
  site: string,
  fort: string,
) {
  const { visits, prices } = layer(summary, ice, site);
  const end = visits.find(
    (p) =>
      p.path.length === 2 &&
      p.followUps[0]?.source === agenda &&
      p.followUps[0].server === fort &&
      p.stop === "turn_complete",
  )!;
  expect(
    end,
    JSON.stringify(visits.map((p) => [p.followUps, p.stop])),
  ).toBeDefined();
  expect(typeof end.visit).toBe("number");
  expect(end.position!.after.attack).toMatchObject({ remote: 0, rez: 4 });
  const price = prices
    .find((row) => row.index === end.option)!
    .endings!.find((e) => e.visit === end.visit)!;
  expect(price.path).toEqual(["install_card", "install_card"]);
  expect(price.excluded).toBeUndefined();
  expect(price.schedule).toMatchObject({ points: 3, jointRez: 4, access: 0 });
  return price;
}

it.each([4, 5, 6, 7, 8, 9, 10])(
  "reassesses the same fort across changes of funding and defense owner at %i credits",
  (cash) => {
    const { state, ice, agenda } = corridor(cash);
    const old = diagnose(state, "Oldboy").summary;
    expect(old.choice).toBe(
      (cash < 6
        ? read(state, "corp", "gain_credit")
        : read(state, "corp", "install_card", ice, "hq")
      ).actionId,
    );
    const { summary } = diagnose(state, "Maestro");
    const fort = layer(summary, ice, "r1");
    const hq = layer(summary, ice, "hq");
    expect(hq.prices.length).toBeGreaterThan(0);
    if (cash === 4) {
      expect(
        fort.visits.find(
          (p) =>
            p.followUps[0]?.source === agenda && p.followUps[0].server === "r1",
        ),
      ).toMatchObject({
        visit: "excluded",
        stop: "corp_last_click_score_install_deferred",
      });
      const placed = play(
        state,
        read(state, "corp", "install_card", ice, "r1"),
      );
      expect(diagnose(placed, "Maestro").summary.choice).toBe(
        read(placed, "corp", "gain_credit").actionId,
      );
      return;
    }
    const price = protectedEnd(summary, ice, agenda, "r1", "r1");
    expect(price.free).toBe(cash - 5);
    expect(price.schedule!.kind).toBe(cash >= 9 ? "second" : "none");
    if (cash < 7 || cash === 10) return;

    const reordered = diagnose(
      state,
      "Maestro",
      corp,
      true,
      false,
      true,
    ).summary;
    const same = protectedEnd(reordered, ice, agenda, "r1", "r1");
    expect([same.total, reordered.choice]).toEqual([
      price.total,
      summary.choice,
    ]);
    const fresh = protectedEnd(summary, ice, agenda, "new_remote", "r2");
    expect(fresh.free).toBe(cash - 4);
    expect(fresh.schedule!.kind).toBe(cash >= 8 ? "second" : "none");
  },
);

it("retains both orders of the intervening credit and requires a spare click", () => {
  const { state, ice, agenda } = corridor(7, { clicks: 3 });
  const { summary } = diagnose(state, "Maestro");
  const { visits } = layer(summary, ice, "r1");
  const paths = visits
    .filter(
      (p) =>
        p.stop === "turn_complete" &&
        p.followUps.some(
          (step) => step.source === agenda && step.server === "r1",
        ),
    )
    .map((p) => p.path.slice(1));
  expect(paths).toEqual(
    expect.arrayContaining([
      ["install_card", "gain_credit"],
      ["install_card", "advance_card"],
      ["gain_credit", "install_card"],
    ]),
  );
  const one = corridor(7, { clicks: 1 });
  const only = layer(diagnose(one.state, "Maestro").summary, one.ice, "r1");
  expect(
    only.visits.some((p) => p.followUps.some((s) => s.source === one.agenda)),
  ).toBe(false);
});

it.each([8, 9])(
  "carries the protected %i-credit line through the Runner window and the second scoring turn",
  (cash) => {
    const { state: initial, ice, agenda } = corridor(cash);
    const live = (state: GameState) =>
      diagnose(state, "Maestro", corp, true, true);
    releaseAiMatchRuntime(initial.matchId);
    try {
      const first = live(initial);
      // At eight the free choice opens a new fort. At nine prescribe
      // only the first placement on r1 and start fresh at that position.
      const free = cash === 8;
      const site = free ? "new_remote" : "r1";
      const fort = free ? "r2" : "r1";
      const price = protectedEnd(first.summary, ice, agenda, site, fort);
      const install = read(initial, "corp", "install_card", ice, site);
      let state: GameState;
      if (free) {
        expect(first.summary.choice).toBe(install.actionId);
        expect(first.summary.owner).toBe("corp.defend_servers");
        state = first.state;
      } else {
        releaseAiMatchRuntime(initial.matchId);
        state = play(initial, install);
      }
      expect(state.corp.servers.find((s) => s.id === fort)!.ice).toContain(ice);
      const next = live(state);
      expect(next.summary.choice).toBe(
        read(state, "corp", "install_card", agenda, fort).actionId,
      );
      expect(next.summary.owner).toBe("corp.score_agenda");
      const closed = live(next.state);
      expect(closed.summary.owner).toBe("corp.complete_turn");
      state = closed.state;
      state = play(state, read(state, "runner", "start_run", undefined, fort));
      const rez = chooseRunDefense(state);
      expect(rez.actionId).toBe(read(state, "corp", "rez_ice", ice).actionId);
      state = play(state, rez);
      expect(state.corp.credits).toBe(price.free);
      state = play(state, read(state, "runner", "continue_run"));
      expect(state.run).toBeUndefined();
      expect(actions(state, "runner", "access_card")).toHaveLength(0);

      // No further Runner attack. Check the actual payments and counters
      // against the two projected turns, leaving their order to Maestro.
      for (const turn of price.schedule!.turns) {
        state = passRunnerAndDraw(state);
        let money = 0,
          counters = 0;
        for (let click = 0; click < turn.budget; click++) {
          const chosen = live(state);
          if (
            chosen.summary.choice ===
            read(state, "corp", "gain_credit").actionId
          )
            money++;
          else {
            expect(chosen.summary.choice).toBe(
              read(state, "corp", "advance_card", agenda).actionId,
            );
            counters++;
          }
          state = chosen.state;
        }
        expect([money, counters, state.corp.credits]).toEqual([
          turn.money,
          turn.counters,
          turn.cash,
        ]);
        if (turn.remaining > 0) state = live(state).state;
      }
      expect(state.corp.clicks).toBe(0);
      const score = live(state);
      expect(score.summary.owner).toBe("corp.score_agenda");
      expect(score.state.corp.scoreArea).toContain(agenda);
      verifyReplay(initial, score.state);
    } finally {
      releaseAiMatchRuntime(initial.matchId);
    }
  },
);

it.each([5, 7, 10])("binds the newly opened site at %i credits", (cash) => {
  const { state, ice, agenda } = corridor(cash, { remote: false });
  state.turnSerial = state.corpDevelopment.turnSerial = 12;
  const { summary } = diagnose(state, "Maestro");
  const price = protectedEnd(summary, ice, agenda, "new_remote", "r1");
  expect(price.free).toBe(cash - 4);
  const placed = play(
    state,
    read(state, "corp", "install_card", ice, "new_remote"),
  );
  const next = diagnose(placed, "Maestro");
  expect(next.summary.choice).toBe(
    read(placed, "corp", "install_card", agenda, "r1").actionId,
  );
  verifyReplay(state, next.state);
});

it("checks each free copy, while a delegated order keeps its own recipient", () => {
  for (const credits of [9, 12]) {
    const { state, ice, agenda } = corridor(credits);
    const other = state.corp.rd.find(
      (id) => state.cardInstances[id]!.definitionId === 424,
    )!;
    expect(other).toBeDefined();
    state.corp.rd.splice(state.corp.rd.indexOf(other), 1);
    state.corp.hq.push(other);
    state.cardInstances[other]!.zone = { side: "corp", zone: "hq" };
    expect(validateGameState(state).errors).toEqual([]);
    const { summary } = diagnose(state, "Maestro");
    if (credits === 9) {
      for (const id of [agenda, other]) {
        const path = layer(summary, ice, "new_remote").visits.find(
          (p) =>
            p.followUps[0]?.source === id && p.followUps[0].server === "r2",
        )!;
        expect(path.stop).toBe("turn_complete");
        expect(typeof path.visit).toBe("number");
      }
    } else {
      const { visits } = layer(summary, ice, "r1");
      const paths = visits.filter(
        (p) =>
          p.followUps[0]?.server === "r1" &&
          [agenda, other].includes(p.followUps[0].source),
      );
      expect(paths.map((p) => p.stop).sort()).toEqual([
        "score_recipient_changed",
        "turn_complete",
      ]);
    }
  }
});

it("rechecks occupancy after the layer and can develop the resident copy", () => {
  const { state, ice, agenda } = corridor(8);
  RealEngineFixtureBuilder.forState(state).withCorpRemoteRoot("r1", 405, 2);
  const site = state.corp.servers.find((s) => s.id === "r1")!;
  const installed = site.root[0]!;
  const { summary, state: placed } = diagnose(state, "Maestro");
  const { action, visits } = layer(summary, ice, "r1");
  expect(summary.choice).toBe(action.id);
  expect(actions(placed, "corp", "install_card", agenda, "r1")).toHaveLength(0);
  expect(
    visits.some(
      (p) =>
        p.followUps[0]?.source === agenda && p.followUps[0].server === "r1",
    ),
  ).toBe(false);
  expect(
    visits.some(
      (p) =>
        p.stop === "turn_complete" &&
        p.path[1] === "advance_card" &&
        p.followUps[0]?.source === installed,
    ),
  ).toBe(true);
  const next = diagnose(placed, "Maestro");
  expect(next.summary.choice).toBe(
    read(placed, "corp", "advance_card", installed).actionId,
  );
  verifyReplay(state, next.state);
});

it("separates the visible breaker from unknown Runner cards", () => {
  const { state, ice, agenda } = corridor(8);
  const hidden = structuredClone(state);
  hidden.runner.stack.reverse();
  hidden.runner.grip.reverse();
  const review = (root: GameState) => {
    const { summary } = diagnose(root, "Maestro");
    const { total, free, schedule } = protectedEnd(
      summary,
      ice,
      agenda,
      "r1",
      "r1",
    );
    return {
      total,
      free,
      schedule,
      choice: summary.choice,
      random: summary.after.randomCounter,
    };
  };
  expect(review(hidden)).toEqual(review(state));
  const open = corridor(8, { corrosion: false });
  const result = diagnose(open.state, "Maestro");
  expect(result.summary.choice).toBe(
    read(open.state, "corp", "install_card", open.agenda, "r1").actionId,
  );
});

it.each([2, 3])(
  "requotes the price of a second layer in both orders at %i credits",
  (cash) => {
    const { state } = corridor(cash, { cards: [451, 491] });
    const [a, b] = state.corp.hq;
    for (const [first, second] of [
      [a!, b!],
      [b!, a!],
    ] as const) {
      const action = read(state, "corp", "install_card", first, "hq");
      const projection = createCorpTurnForecast(state, true).start(
        action.actionId,
      );
      if (!projection.known) throw Error(projection.reason);
      const placed = play(state, action);
      expect(placed.corp.credits).toBe(cash - 1);
      const options = projection.continuations.filter(
        (m) =>
          m.source === second && m.server === "hq" && m.type === "install_card",
      );
      const legal = actions(placed, "corp", "install_card", second, "hq");
      expect(legal).toHaveLength(Number(cash === 3));
      expect(options).toHaveLength(legal.length);
      if (cash === 3) {
        expect(options[0]!.matches(legal[0]!)).toBe(true);
        const end = options[0]!.project();
        if (!end.known) throw Error(end.reason);
        const actual = play(placed, legal[0]!);
        expect(end.view.own.credits).toBe(0);
        expect(actual.corp.credits).toBe(0);
        verifyReplay(state, actual);
      } else verifyReplay(state, placed);
    }
  },
);
