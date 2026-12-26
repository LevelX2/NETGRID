import {
  applyAction,
  createGameAfterSetup,
  getLegalActions,
  hashState,
  validateGameState,
} from "@netgrid/engine";
import {
  ORIGINALSET_DEFAULT_DECKS,
  type Side,
  type DeckDefinition,
  type LegalAction,
} from "@netgrid/shared";
import { expect, it, onTestFinished } from "vitest";
import { beginCorpDevelopmentTurn } from "../../../engine/src/mechanics/corp-development";
import { RealEngineFixtureBuilder } from "../evaluation/real-engine-fixture-builder";
import { buildAiDecisionInput } from "../runtime/ai-decision-input";
import { chooseAiAction } from "../ai-runtime-public-entrypoints";
import { releaseAiMatchRuntime } from "../runtime/match-runtime-memory";
import type { CorpAgendaProbe } from "../plans/corp-agenda-probe";
import { simulationEngineRuntimeOptions } from "./engine-selection";
import { requireCorpDomain } from "./corp-ice-competition";

import { checkScoreDefenseOrder } from "../plans/corp-defense-score-costs";

function deck(base: DeckDefinition, ids: number[], copies = 1) {
  return {
    ...base,
    cards: [
      ...base.cards.filter((c) => !ids.includes(c.id)),
      ...ids.map((id) => ({ id, quantity: id === 457 ? copies : 1 })),
    ],
  };
}

// Same resident 3/5 agenda behind a rezzed code gate. A different target
// (R&D) still needs protection after scoring. Its top is hidden until access.
function position(
  cash: number,
  grubb: boolean,
  runnerCredits = 1,
  variant: "basic" | "two_copies" | "temporary" | "codecracker" = "basic",
) {
  const copies = variant === "two_copies" ? 2 : 1;
  const corpDeck = deck(
    ORIGINALSET_DEFAULT_DECKS.corp,
    [419, 415, 449, 457, 473, ...(variant === "temporary" ? [117] : [])],
    copies,
  );
  const runnerDeck = deck(
    ORIGINALSET_DEFAULT_DECKS.runner,
    variant === "codecracker" ? [242, 226] : [242],
  );
  let s = createGameAfterSetup({
    seed: "corp-defend-and-score",
    corpDeck,
    runnerDeck,
  });
  onTestFinished(() => releaseAiMatchRuntime(s.matchId));
  function legal(side: Side = "corp") {
    return getLegalActions(s, side);
  }
  function play(a: LegalAction) {
    const r = applyAction(s, {
      matchId: s.matchId,
      side: a.side,
      actionId: a.actionId,
      clientKnownStateVersion: s.stateVersion,
    });
    if (!r.ok) throw Error(r.error.message);
    s = r.state;
    return a;
  }
  function force(
    type: LegalAction["type"],
    source?: string,
    fort?: string,
    side: Side = "corp",
  ) {
    const matches = legal(side).filter(
      (a) =>
        a.type === type &&
        (!source || a.source === source) &&
        (!fort || a.payload?.serverId === fort),
    );
    expect(matches).toHaveLength(1);
    return play(matches[0]!);
  }
  force("mandatory_draw");
  s.turnSerial = 8;
  const f = RealEngineFixtureBuilder.forState(s).withCorpHqSize(0);
  if (copies === 1) f.withCorpCardInHq(449);
  f.withCorpCardInHq(457)
    .withCorpCardInHq(415)
    .withCorpRemoteRoot("r1", 419, copies === 1 ? 3 : 4)
    .withRezzedCorpIceOnServer("r1", 473)
    .withCorpCredits(cash)
    .withRunnerCredits(runnerCredits)
    .withRunnerGripSize(0);
  if (grubb) f.withRunnerProgramInstalled(242);
  if (variant === "codecracker") f.withRunnerProgramInstalled(226);
  if (variant === "temporary")
    f.withCorpRemoteRoot("r2", 117, 1, { faceup: true, rezzed: true });
  const top = s.corp.hq.pop()!;
  s.corp.rd.unshift(top);
  s.cardInstances[top]!.zone = { side: "corp", zone: "rd" };
  if (copies === 2) {
    const index = s.corp.rd.findIndex(
      (x) => s.cardInstances[x]!.definitionId === 457,
    );
    expect(index).toBeGreaterThan(0);
    const second = s.corp.rd.splice(index, 1)[0]!;
    s.corp.hq.push(second);
    s.cardInstances[second]!.zone = { side: "corp", zone: "hq" };
  }
  beginCorpDevelopmentTurn(s);
  expect(validateGameState(s).ok).toBe(true);
  const agenda = s.corp.servers.find((x) => x.id === "r1")!.root[0]!;
  function choose(side: Side = "corp", probe?: CorpAgendaProbe) {
    const d = side === "corp" ? corpDeck : runnerDeck;
    const input = buildAiDecisionInput(s, side, {
      difficulty: "hard",
      ownDeckSnapshot: {
        deckSnapshotId: d.id,
        side,
        cards: d.cards.map((c) => ({ cardId: c.id, quantity: c.quantity })),
      },
    });
    const decision = chooseAiAction(input, {
      ...simulationEngineRuntimeOptions(s, "corp"),
      ...(probe ? { corpAgendaProbe: probe } : {}),
    });
    return input.legalActions.find((a) => a.actionId === decision.actionId)!;
  }
  function finishTurn() {
    for (let n = 0; n < 6; n++) if (play(choose()).type === "end_turn") return;
    throw Error("Corp turn did not end");
  }
  function attack(target: "rd" | "free" = "rd") {
    const run =
      target === "rd"
        ? force("start_run", undefined, target, "runner")
        : play(choose("runner"));
    expect(run.type).toBe("start_run");
    const responses: LegalAction[] = [];
    for (let n = 0; n < 20 && s.run; n++)
      responses.push(play(choose(legal().length ? "corp" : "runner")));
    expect(s.run).toBeFalsy();
    expect(validateGameState(s).ok).toBe(true);
    return responses.map((a) => a.type);
  }
  function finishScore() {
    force("end_turn", undefined, undefined, "runner");
    expect(play(choose()).type).toBe("mandatory_draw");
    for (let n = 0; n < 5 && !s.corp.scoreArea.includes(agenda); n++)
      play(choose());
    expect(s.corp.scoreArea).toContain(agenda);
    expect(validateGameState(s).ok).toBe(true);
  }
  return {
    get state() {
      return s;
    },
    agenda,
    top,
    force,
    play,
    legal,
    choose,
    finishTurn,
    attack,
    finishScore,
  };
}

it.each([
  { cash: 6, grubb: false, rez: 1, access: false },
  { cash: 6, grubb: true, rez: 1, access: true },
  { cash: 7, grubb: true, rez: 5, access: false },
])(
  "observes both budgets before the P3 cutoff and follows the free Corp turn ($cash, Grubb $grubb)",
  ({ cash, grubb, rez, access }) => {
    const g = position(cash, grubb);
    const probe: CorpAgendaProbe = { strategy: {} };
    const before = hashState(g.state);
    const first = g.choose("corp", probe);
    expect(hashState(g.state)).toBe(before);
    expect(first).toMatchObject({ type: "advance_card", source: g.agenda });
    const { resources, search } = requireCorpDomain(probe.strategy!);
    const pairs = resources.scoreDefense.filter((c) => c.fort === "rd");
    expect(pairs).toHaveLength(2);
    for (const price of [1, 5]) {
      const c = pairs.find((c) => c.budget?.rezCredits === price)!;
      expect(c).toMatchObject({
        version: g.state.stateVersion,
        advance: first.actionId,
        reason: null,
        budget: {
          scoreClicks: 2,
          scoreCredits: 2,
          installCredits: 0,
          installClicks: 1,
          clicksRemaining: 0,
          creditsRemaining: cash - 2 - price,
          accessAfter: {
            numerator: Number(grubb && price === 1),
            denominator: 1,
          },
        },
      });
      expect(g.state.cardInstances[c.ice]!.definitionId).toBe(
        price === 1 ? 449 : 457,
      );
    }
    const heads = search.heads.filter(
      (h) => h.module === "corp.defend_servers",
    );
    const stops = pairs.filter((c) => c.budget!.accessAfter.numerator === 0);
    expect(heads).toHaveLength(grubb ? 2 : 4);
    for (const stop of stops) {
      for (const fort of ["hq", "rd"]) {
        const head = heads.find(
          (h) =>
            h.centralInstall?.ice === stop.ice &&
            h.centralInstall.fort === fort,
        )!;
        expect(head).toMatchObject({
          priority: "P3",
          searched: false,
          centralInstall: { rezCredits: stop.budget!.rezCredits },
        });
        if (fort === "rd") expect(head.actionId).toBe(stop.install);
        expect(search.exclusions).toContainEqual({
          candidate: head.candidate,
          reason: "priority_obligation_violated",
          violations: ["urgent-exact-score-owner:P3"],
        });
      }
    }
    const preferred = heads.filter(
      (h) => h.centralInstall?.previousSelection === "preferred",
    );
    expect(preferred.map((h) => h.actionId)).toEqual([
      pairs.find((c) => c.budget?.rezCredits === (grubb ? 5 : 1))!.install,
    ]);
    g.play(first);
    g.finishTurn();
    expect(g.state.corp.scoreArea).toContain(g.agenda);
    expect(g.state.corp.credits).toBe(cash - 2);
    const actions = g.attack();
    expect(actions).toContain("rez_ice");
    expect(actions.includes("access_card")).toBe(access);
    expect(g.state.runner.scoreArea.includes(g.top)).toBe(access);
    expect(g.state.corp.credits).toBe(cash - 2 - rez);
  },
);

it.each([false, true])(
  "also closes immediately after prescribing Data Wall first (Grubb %s)",
  (grubb) => {
    const g = position(6, grubb);
    g.force("install_card", g.state.corp.hq[0], "rd");
    g.finishTurn();
    expect(g.state.corp.scoreArea).toContain(g.agenda);
    expect(g.attack().includes("access_card")).toBe(grubb);
    expect(g.state.corp.credits).toBe(3);
  },
);

it.each([6, 7])(
  "checks a legal Fire Wall against the score reserve at %i credits",
  (cash) => {
    const g = position(cash, false);
    const probe: CorpAgendaProbe = { strategy: {} };
    const action = g.choose("corp", probe);
    const paths = requireCorpDomain(
      probe.strategy!,
    ).resources.scoreDefense.filter((c) => c.fort === "rd");
    const cheap = paths.find((p) => p.budget?.rezCredits === 1)!;
    const strong = paths.find((p) => p.budget?.rezCredits === 5)!;
    const order = {
      ...cheap,
      exactInstall: null,
      maximumAccess: { numerator: 0, denominator: 1 },
    };
    expect(action.actionId).toBe(cheap.advance);
    expect(checkScoreDefenseOrder(order, cheap)).toBe("within_order");
    expect(checkScoreDefenseOrder(order, strong)).toBe(
      cash === 6 ? "score_reserve_shortfall" : "within_order",
    );
    expect(
      checkScoreDefenseOrder({ ...order, exactInstall: cheap.install }, strong),
    ).toBe("different_action");
    expect(() =>
      checkScoreDefenseOrder({ ...order, version: order.version + 1 }, cheap),
    ).toThrow("score_order_binding");
    g.play(action);
    // Controlled branch. Installation is legal even when its Rez will fail.
    g.force("install_card", strong.ice, "rd");
    g.force("advance_card", g.agenda);
    g.force("score_agenda", g.agenda);
    g.force("end_turn");
    g.force("start_run", undefined, "rd", "runner");
    expect(
      g.legal().some((a) => a.type === "rez_ice" && a.source === strong.ice),
    ).toBe(cash === 7);
    if (cash === 7) g.force("rez_ice", strong.ice);
    expect(g.state.corp.credits).toBe(cash === 7 ? 0 : 4);
    expect(g.state.corp.scoreArea).toContain(g.agenda);
    expect(validateGameState(g.state).ok).toBe(true);
  },
);

// Controlled alternative. Leave enough cash both to Rez during the
// Runner turn and to advance once after the next mandatory draw.
function defer(g: ReturnType<typeof position>) {
  g.force("install_card", g.state.corp.hq[1], "rd");
  g.force("advance_card", g.agenda);
  g.force("gain_credit");
  g.force("end_turn");
  expect(g.state.corp.credits).toBe(6);
  expect(g.state.corp.scoreArea).not.toContain(g.agenda);
}

it.each([1, 8, 9])(
  "defers one advance and reserves the Fire Wall Rez against Grubb with %i credits",
  (credits) => {
    const g = position(6, true, credits);
    defer(g);
    const actions = g.attack();
    expect(actions).toContain("rez_ice");
    expect(g.state.corp.credits).toBe(1);
    expect(actions.includes("access_card")).toBe(credits === 9);
    if (credits === 9) {
      expect(actions.filter((a) => a === "pump_breaker")).toHaveLength(4);
      expect(g.state.runner.credits).toBe(0);
      expect(g.state.runner.scoreArea).toContain(g.top);
    }
    g.finishScore();
    expect(g.state.corp).toMatchObject({ credits: 0, clicks: 2 });
  },
);

it.each(["rd", "free"] as const)(
  "tests the outstanding agenda against a visible Codecracker (Runner target %s)",
  (target) => {
    const g = position(6, true, 4, "codecracker");
    defer(g);
    const actions = g.attack(target);
    if (target === "rd") {
      expect(actions).not.toContain("access_card");
      g.finishScore();
    } else {
      expect(g.state.runner.scoreArea).toContain(g.agenda);
      expect(g.state.runner.credits).toBe(2);
      expect(g.state.corp.credits).toBe(6);
    }
  },
);

it("stages another wall when only the Fire Wall installation is prescribed", () => {
  const g = position(6, true);
  const [data, fire] = g.state.corp.hq;
  g.force("install_card", fire, "rd");
  g.finishTurn();
  expect(g.state.corp.servers.find((x) => x.id === "hq")!.ice).toEqual([data]);
  expect(g.state.corp.credits).toBe(5);
  expect(g.attack()).toContain("rez_ice");
  expect(g.state.corp.credits).toBe(0);
  g.finishScore();
  expect(g.state.corp).toMatchObject({ credits: 0, clicks: 1 });
});

it("does not reserve temporary install funds for a Rez on the Runner turn", () => {
  const g = position(4, true, 1, "temporary");
  g.play(
    g.legal().find((a) => a.payload?.restrictedCreditGainComplete === true)!,
  );
  expect(g.state.corp.credits).toBe(7);
  expect(g.state.corpTemporaryInstallRezCredits?.remaining).toBe(3);
  const probe: CorpAgendaProbe = { strategy: {} };
  g.choose("corp", probe);
  const pairs = requireCorpDomain(
    probe.strategy!,
  ).resources.scoreDefense.filter((c) => c.fort === "rd");
  expect(pairs).toHaveLength(2);
  for (const pair of pairs)
    expect(pair).toMatchObject({ budget: null, reason: "non_additive_budget" });
  g.force("install_card", g.state.corp.hq[1], "rd");
  g.force("advance_card", g.agenda);
  g.force("advance_card", g.agenda);
  g.force("score_agenda", g.agenda);
  expect(g.state.corp.credits).toBe(5);
  g.force("end_turn");
  expect(g.state.corp.credits).toBe(2);
  g.force("start_run", undefined, "rd", "runner");
  expect(g.legal().map((a) => a.type)).toEqual(["decline_rez"]);
});

it.each([10, 11])(
  "charges two distinct copies against a single pool of %i credits",
  (cash) => {
    const g = position(cash, false, 1, "two_copies");
    const [rd, hq] = g.state.corp.hq;
    expect(rd).not.toBe(hq);
    g.force("install_card", rd, "rd");
    expect(
      g.legal().some((a) => a.type === "install_card" && a.source === rd),
    ).toBe(false);
    g.force("install_card", hq, "hq");
    g.force("advance_card", g.agenda);
    g.force("score_agenda", g.agenda);
    g.force("end_turn");
    g.force("start_run", undefined, "rd", "runner");
    g.force("rez_ice", rd);
    g.force("continue_run", undefined, undefined, "runner");
    expect(g.state.corp.credits).toBe(cash - 6);
    g.force("start_run", undefined, "hq", "runner");
    expect(g.legal().some((a) => a.type === "rez_ice" && a.source === hq)).toBe(
      cash === 11,
    );
    if (cash === 11) {
      g.force("rez_ice", hq);
      expect(g.state.corp.credits).toBe(0);
    } else expect(g.legal().map((a) => a.type)).toEqual(["decline_rez"]);
    expect(validateGameState(g.state).ok).toBe(true);
  },
);
