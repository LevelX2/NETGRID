import {
  applyAction,
  createGameAfterSetup,
  validateGameState,
} from "@netgrid/engine";
import type { LegalAction } from "@netgrid/shared";
import { afterEach, expect, it } from "vitest";
import { beginCorpDevelopmentTurn } from "../../../engine/src/mechanics/corp-development";
import { RealEngineFixtureBuilder } from "../evaluation/real-engine-fixture-builder";
import type { ObservedCorpProbe } from "../plans/corp-decision-observation";
import { residentPlanPortfolioSnapshot } from "../plans/resident-plan-portfolio-memory";
import { releaseAiMatchRuntime } from "../runtime/match-runtime-memory";
import { decideCorp, type CorpBot } from "./corp-bot-decision.test-support";
import { actions, play, read, verifyReplay } from "./corp-fort.test-support";
import { deckDefinition, standardDeck } from "./last-call-at-rd.test-support";
import { standardSnapshot } from "./rd-express.test-support";

const matchId = "bluff-pruefung";
const shipment = 723,
  setup = 552,
  trap = 557,
  agenda = 1246;
const moduleId = "corp.ambush_and_bluff";
afterEach(() => releaseAiMatchRuntime(matchId));

function scene({
  hand = [shipment],
  sites = 1,
  credits = 6,
  grip = 5,
  clicks = 1,
  late = false,
}: {
  hand?: number[];
  sites?: number;
  credits?: number;
  grip?: number;
  clicks?: number;
  late?: boolean;
}) {
  const dead = hand.includes(setup);
  const corp = dead
    ? "standard_corp_dead_channel"
    : "standard_corp_zoll_oder_zunder";
  const opening = createGameAfterSetup({
    matchId,
    seed: "shipment-install",
    rulesFormatId: "revised_constructed",
    corpDeck: deckDefinition(standardDeck(corp)),
    runnerDeck: deckDefinition(
      standardDeck("standard_runner_inside_forgery_loop"),
    ),
  });
  const state = play(opening, read(opening, "corp", "mandatory_draw"));
  const board = RealEngineFixtureBuilder.forState(state)
    .withCorpHqSize(0)
    .withCorpCredits(credits)
    .withRunnerCredits(6)
    .withRunnerGripSize(grip);
  const { hq, rd } = state.corp;
  function take(id: number) {
    const index = rd.findIndex(
      (k) => state.cardInstances[k]!.definitionId === id,
    );
    expect(index).toBeGreaterThanOrEqual(0);
    return rd.splice(index, 1)[0]!;
  }
  for (const id of hand) {
    if (!hq.some((k) => state.cardInstances[k]!.definitionId === id)) {
      board.withCorpCardInHq(id);
    } else {
      const copy = take(id);
      state.cardInstances[copy]!.zone = { side: "corp", zone: "hq" };
      hq.push(copy);
    }
  }
  board
    .withRezzedCorpIceOnServer("hq", dead ? 454 : 703)
    .withRezzedCorpIceOnServer("rd", dead ? 446 : 704);
  if (sites >= 1) board.withCorpIceOnServer("r1", 729);
  if (sites >= 2) board.withCorpIceOnServer("r2", 658);
  if (late) {
    rd.unshift(take(728));
    state.turnSerial = 6;
  }
  state.corp.clicks = clicks;
  beginCorpDevelopmentTurn(state);
  expect(validateGameState(state).ok).toBe(true);
  return { game: { state }, deck: standardSnapshot(corp) };
}

type Scene = ReturnType<typeof scene>;

function observe(s: Scene, player: CorpBot) {
  const probe: ObservedCorpProbe = { ownerDecisions: [] };
  const result = decideCorp(s, player, probe);
  const { heads, strategicChoice: choice } = probe.search!;
  if (player === "H") {
    expect(choice!.bindings[choice!.selected]!.action).toBe(
      result.action.actionId,
    );
  }
  function searched(source: string, site: string) {
    const { actionId } = read(
      s.game.state,
      "corp",
      "install_card",
      source,
      site,
    );
    const matches = heads.filter(
      (h) => h.actionId === actionId && h.root === moduleId && h.searched,
    );
    expect(matches.length).toBeGreaterThan(0);
    if (player === "H") {
      const index = choice!.bindings.findIndex(
        (b) => b.action === actionId && b.site === site,
      );
      expect(index).toBeGreaterThanOrEqual(0);
      expect(matches.map((h) => h.candidate)).toContain(
        choice!.bindings[index]!.candidate,
      );
      return choice!.options[index]!.ambush!;
    }
  }
  return { ...result, heads, choice, searched };
}

function advance(s: Scene, decision: ReturnType<typeof decideCorp>) {
  const { state } = s.game;
  const r = applyAction(state, {
    matchId,
    side: "corp",
    actionId: decision.action.actionId,
    clientKnownStateVersion: state.stateVersion,
    ...(decision.choices && { selectedChoices: decision.choices }),
  });
  if (!r.ok) throw Error(r.error.code);
  expect(validateGameState(r.state).ok).toBe(true);
  s.game.state = r.state;
}

function runner(s: Scene, type: LegalAction["type"]) {
  const { state } = s.game;
  s.game.state = play(
    state,
    read(
      state,
      "runner",
      type,
      undefined,
      type === "start_run" ? "r1" : undefined,
    ),
  );
}

for (const player of ["Oldboy", "H"] as const) {
  it(player + " searches the two real forts and a new one separately", () => {
    const s = scene({ sites: 2 });
    const result = observe(s, player);
    for (const site of ["r1", "r2", "new_remote"])
      result.searched(s.game.state.corp.hq[0]!, site);
    expect(result.plan.selectedPlan?.moduleId).toBe(moduleId);
    advance(s, result);
  });

  it(
    player + " searches the two site-specific funding needs before installing",
    () => {
      const s = scene({ credits: 1, late: true });
      const { state } = s.game;
      const source = state.corp.hq[0]!;
      const result = observe(s, player);
      const money = read(state, "corp", "gain_credit");
      const heads = result.heads.filter(
        (h) => h.root === moduleId && h.searched,
      );
      expect(heads.map((h) => h.need).sort()).toEqual([
        `ambush-funding:${source}`,
        `ambush-funding:${source}:r1`,
      ]);
      for (const head of heads) expect(head.actionId).toBe(money.actionId);
      expect(result.action.actionId).toBe(money.actionId);
      advance(s, result);
    },
  );

  it(player + " protects just the funded scoring site", () => {
    const s = scene({
      sites: 2,
      hand: [shipment, agenda],
      credits: 7,
      clicks: 2,
    });
    const [card, score] = s.game.state.corp.hq;
    const result = observe(s, player);
    const held = read(s.game.state, "corp", "install_card", card, "r1");
    expect(result.heads.some((h) => h.actionId === held.actionId)).toBe(false);
    for (const site of ["r2", "new_remote"]) result.searched(card!, site);
    expect(result.action).toMatchObject({
      source: score,
      payload: { serverId: "r1" },
    });
    advance(s, result);
  });

  it.each([4, 3])(
    player + " distinguishes Setup! and TRAP! with %i credits",
    (credits) => {
      const s = scene({ hand: [setup, trap], sites: 0, credits, grip: 2 });
      const [free, paid] = s.game.state.corp.hq;
      const result = observe(s, player);
      const safe = result.searched(free!, "new_remote");
      if (credits === 4) {
        const risky = result.searched(paid!, "new_remote");
        if (player === "H") {
          expect(safe!.access).toMatchObject({
            paymentCredits: 0,
            installed: { damage: { amount: 2, exceedsGrip: false } },
          });
          expect(risky!.access).toMatchObject({
            paymentCredits: 4,
            installed: { damage: { amount: 3, exceedsGrip: true }, tags: 1 },
            forgoneInHq: { payment: 4 },
          });
        }
      }
      expect(result.action.source).toBe(credits === 4 ? paid : free);
      advance(s, result);
    },
  );

  it(
    player + " revisits a second copy after the first one was installed",
    () => {
      const s = scene({ hand: [shipment, shipment], clicks: 2 });
      const initial = s.game.state;
      const result = observe(s, player);
      for (const card of initial.corp.hq)
        for (const a of actions(initial, "corp", "install_card", card)) {
          expect(
            result.heads.some((h) => h.actionId === a.actionId && h.searched),
          ).toBe(true);
        }
      if (player === "H")
        expect(result.choice!.options.filter((o) => o.ambush)).toHaveLength(2);
      advance(s, result);
      const next = observe(s, player);
      expect(next.heads.some((h) => h.root === moduleId)).toBe(false);
      expect(next.action.type).toBe("gain_credit");
      advance(s, next);
      verifyReplay(initial, s.game.state);
    },
  );

  function corp(s: Scene, expected: LegalAction["type"]) {
    const d = decideCorp(s, player);
    expect(d.action.type).toBe(expected);
    advance(s, d);
    return d;
  }
  function access(s: Scene) {
    runner(s, "start_run");
    corp(s, "decline_rez");
    runner(s, "continue_run");
    corp(s, "decline_rez");
    runner(s, "access_card");
    const payment = corp(s, "resolve_choice");
    expect(payment.choices?.selectedOptionIds).toEqual(["pay"]);
    return payment.choices!.choiceId;
  }
  it.each([4, 6])(
    player +
      " keeps a decisive access on offer behind affordable ICE at %i credits",
    (credits) => {
      const s = scene({ grip: 2, credits });
      const initial = s.game.state;
      corp(s, "install_card");
      corp(s, "end_turn");
      // The effect belongs to the board even without a retained installation.
      if (credits === 6) releaseAiMatchRuntime(matchId);
      expect(actions(s.game.state, "runner", "end_turn")).toHaveLength(1);
      access(s);
      expect(s.game.state.corp.credits).toBe(credits - 2);
      expect(s.game.state.winner).toBe("corp");
      verifyReplay(initial, s.game.state);
    },
  );
  it(player + " still activates the ICE against five cards", () => {
    const s = scene({});
    const initial = s.game.state;
    corp(s, "install_card");
    corp(s, "end_turn");
    runner(s, "start_run");
    expect(actions(s.game.state, "corp", "decline_rez")).toHaveLength(1);
    corp(s, "rez_ice");
    verifyReplay(initial, s.game.state);
  });
  it(
    player + " re-evaluates an accessed source and binds a fresh payment",
    () => {
      const s = scene({ credits: 3, late: true });
      const initial = s.game.state;
      const card = corp(s, "install_card").action.source;
      corp(s, "end_turn");
      const first = access(s);
      expect(s.game.state.runner.grip).toHaveLength(2);
      runner(s, "decline_trash");
      runner(s, "end_turn");
      corp(s, "mandatory_draw");
      const next = corp(s, "play_operation");
      const plans = residentPlanPortfolioSnapshot(next.input)!
        .instances.filter((x) => x.moduleId === moduleId)
        .map((x) => x.moduleState);
      expect(plans).toHaveLength(1);
      const active = plans[0]!;
      expect(active).toMatchObject({
        kind: "ambush",
        signal: { sourceInstanceId: card, serverId: "r1", phase: "trigger" },
      });
      expect(active).not.toHaveProperty("signal.accessPaymentChoiceBinding");
      expect(active).not.toHaveProperty("signal.installRoute");
      corp(s, "gain_credit");
      corp(s, "gain_credit");
      corp(s, "end_turn");
      expect(access(s)).not.toBe(first);
      expect(s.game.state.winner).toBe("corp");
      verifyReplay(initial, s.game.state);
    },
  );
}

it("H compares all three cash options while the access remains conditional", () => {
  const s = scene({ hand: [shipment, 727, 728], sites: 0 });
  const result = observe(s, "H");
  result.searched(s.game.state.corp.hq[0]!, "new_remote");
  const { options, competition, bindings } = result.choice!;
  const measured = competition!
    .rows!.map((row) => bindings[row.index]!.action)
    .sort();
  const expected = ["play_operation", "gain_credit"]
    .flatMap((t) =>
      result.input.legalActions
        .filter((a) => a.type === t)
        .map((a) => a.actionId),
    )
    .sort();
  expect(expected).toHaveLength(3);
  expect(measured).toEqual(expected);
  expect(options.filter((o) => o.ambush)).toHaveLength(1);
  advance(s, result);
});
