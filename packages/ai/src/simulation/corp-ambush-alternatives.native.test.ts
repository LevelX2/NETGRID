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
import { assertAiInputIsSideSafe } from "./side-safe-input";
import {
  completedSiblings,
  type CorpPositionOutlook,
} from "../plans/corp-position-search";
import { planPriceSlots } from "./corp-plan-competition";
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
  nextAgenda = false,
}: {
  hand?: number[];
  sites?: number;
  credits?: number;
  grip?: number;
  clicks?: number;
  late?: boolean;
  nextAgenda?: boolean;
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
  // Fixture moves replace zone arrays. Read the current zone for each copy.
  function take(id: number) {
    const { rd } = state.corp;
    const index = rd.findIndex(
      (k) => state.cardInstances[k]!.definitionId === id,
    );
    expect(index).toBeGreaterThanOrEqual(0);
    return rd.splice(index, 1)[0]!;
  }
  for (const id of hand) {
    if (
      !state.corp.hq.some((k) => state.cardInstances[k]!.definitionId === id)
    ) {
      board.withCorpCardInHq(id);
    } else {
      const copy = take(id);
      state.cardInstances[copy]!.zone = { side: "corp", zone: "hq" };
      state.corp.hq.push(copy);
    }
  }
  board
    .withRezzedCorpIceOnServer("hq", dead ? 454 : 703)
    .withRezzedCorpIceOnServer("rd", dead ? 446 : 704);
  if (sites >= 1) board.withCorpIceOnServer("r1", 729);
  if (sites >= 2) board.withCorpIceOnServer("r2", 658);
  if (late) {
    state.corp.rd.unshift(take(728));
    state.turnSerial = 6;
  }
  if (nextAgenda) state.corp.rd.unshift(take(agenda));
  expect(
    state.corp.hq.map((k) => state.cardInstances[k]!.definitionId),
  ).toEqual(hand);
  if (late || nextAgenda)
    expect(state.cardInstances[state.corp.rd[0]!]!.definitionId).toBe(
      nextAgenda ? agenda : 728,
    );
  state.corp.clicks = clicks;
  beginCorpDevelopmentTurn(state);
  expect(validateGameState(state).ok).toBe(true);
  return { game: { state }, deck: standardSnapshot(corp) };
}

type Scene = ReturnType<typeof scene>;

function observe(s: Scene, player: CorpBot) {
  const probe: ObservedCorpProbe = { ownerDecisions: [] };
  const result = decideCorp(s, player, probe);
  expect(assertAiInputIsSideSafe(result.input)).toBe(true);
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
  return { ...result, heads, choice, searched, owners: probe.ownerDecisions };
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
      if (player === "H") {
        const c = result.choice!;
        const actual = c.bindings.flatMap((b, i) =>
          c.options[i]!.ambush ? [b.action] : [],
        );
        const expected = initial.corp.hq.flatMap((card) =>
          ["r1", "new_remote"].map(
            (site) =>
              read(initial, "corp", "install_card", card, site).actionId,
          ),
        );
        expect(actual.sort()).toEqual(expected.sort());
      }
      advance(s, result);
      const copy = initial.corp.hq.find(
        (card) => card !== result.action.source,
      )!;
      expect(s.game.state.corp.hq).toEqual([copy]);
      const next = observe(s, player);
      expect(next.heads.some((h) => h.root === moduleId)).toBe(false);
      expect(next.owners).toContainEqual(
        expect.objectContaining({
          subject: copy,
          reason: "ambush_copy_already_installed",
          retained: false,
        }),
      );
      if (player === "H") {
        const install = read(
          s.game.state,
          "corp",
          "install_card",
          copy,
          "new_remote",
        );
        const c = next.choice!;
        const direct = c.bindings.findIndex(
          (b) => b.action === install.actionId,
        );
        expect(c.options[direct]).toMatchObject({ role: "action" });
        expect(c.options[direct]!.outlook!.after.ambush).toEqual(
          expect.arrayContaining([
            expect.objectContaining({ change: "held", from: "remote" }),
            expect.objectContaining({ change: "placed", from: "hand" }),
          ]),
        );
      }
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
      const next = observe(s, player);
      expect(next.action.type).toBe("play_operation");
      if (player === "H") {
        const c = next.choice!;
        const route = c.options[c.selected]!;
        expect(route.provider).toBe("economy");
        expect(route.outlook!.before.ambush).toMatchObject([
          {
            revealedBy: "access",
            withoutAccess: { available: 1 },
            onAccess: { affordable: false, gapAfterDefense: 1, damage: null },
          },
        ]);
        expect(route.outlook!.after.ambush).toMatchObject([
          {
            revealedBy: "access",
            change: "held",
            onAccess: {
              affordable: true,
              gapAfterDefense: 0,
              damage: { amount: 3, exceedsGrip: true },
            },
          },
        ]);
      }
      advance(s, next);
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

it("keeps the measured cash end when a sibling of the same command installs the trap", () => {
  const s = scene({ clicks: 2, hand: [shipment, 728] });
  const initial = s.game.state;
  const r = observe(s, "H");
  const c = r.choice!;
  const rows = c.competition!.rows!;
  expect(rows).toHaveLength(2);
  for (const row of rows) {
    const option = c.options[row.index]!;
    expect(option.provider).toBe("economy");
    const outlook = option.outlook!;
    const extra = completedSiblings(
      [outlook as CorpPositionOutlook],
      "competition",
    );
    const setup = extra.find(
      (x) => x.outlook.steps[1]?.type === "install_card",
    )!;
    expect(setup.outlook.steps[1]?.ambushSetup).toBe(true);
    expect(setup.outlook.after.ambush).toMatchObject([
      { change: "placed", occupiesSlot: true },
    ]);
    expect(outlook.after.ambush).toMatchObject([
      { change: "held", to: "hand" },
    ]);
    expect(row.endings?.map((e) => e.path)).toEqual([
      [outlook.steps[0]!.type, "gain_credit"],
    ]);
    const [first, second] = [option, { ...option, outlook: setup.outlook }];
    expect(planPriceSlots([first, second], 0, true).slots).toEqual([0]);
  }
  advance(s, r);
  verifyReplay(initial, s.game.state);
});

it("prices the actual funding click and leaves both unsupported direct installs conditional", () => {
  const s = scene({ credits: 1, late: true });
  const initial = s.game.state;
  const r = observe(s, "H");
  const c = r.choice!;
  const selected = c.options[c.selected]!;
  expect(selected).toMatchObject({
    role: "ambush",
    provider: "economy",
    economyEffect: { source: "basic", net: 1 },
    ambush: {
      preparation: { install: 0, gap: 1 },
      access: { paymentCredits: 2 },
    },
  });
  const result = planPriceSlots(c.options, c.reference, true);
  expect(result.slots).toEqual([c.selected]);
  const installs = actions(initial, "corp", "install_card", initial.corp.hq[0]);
  expect(installs).toHaveLength(2);
  for (const a of installs) {
    expect(r.owners).toContainEqual(
      expect.objectContaining({
        subject: a.source,
        action: a.actionId,
        site: a.payload?.serverId,
        reason: "ambush_funding_required",
        retained: true,
      }),
    );
    const i = c.bindings.findIndex((b) => b.action === a.actionId);
    expect(c.options[i]).toMatchObject({
      role: "action",
      placementAccess: { paymentCredits: 2, installed: { damage: null } },
      outlook: {
        after: {
          ambush: [
            {
              change: "placed",
              occupiesSlot: true,
              withoutAccess: { payment: 0, available: 1 },
              onAccess: { affordable: false, gapAfterDefense: 1, damage: null },
            },
          ],
        },
      },
    });
    expect(c.actionReviews?.find((x) => x.action === a.actionId)?.reason).toBe(
      "conditional_access",
    );
  }
  advance(s, r);
  expect(s.game.state.corp.credits).toBe(2);
  expect(s.game.state.corp.hq).toEqual(initial.corp.hq);
  verifyReplay(initial, s.game.state);
});

it("keeps a reserved scoring site visible and accounts for a setup displaced before the Runner turn", () => {
  const s = scene({ hand: [shipment, agenda], credits: 7, clicks: 2 });
  const initial = s.game.state;
  const [bait, project] = initial.corp.hq;
  const r = observe(s, "H");
  const a = read(initial, "corp", "install_card", bait, "r1");
  expect(r.owners).toContainEqual(
    expect.objectContaining({
      action: a.actionId,
      subject: bait,
      site: "r1",
      reason: "ambush_score_slot_reserved",
      retained: false,
    }),
  );
  const c = r.choice!;
  const i = c.bindings.findIndex((b) => b.action === a.actionId);
  expect(c.options[i]).toMatchObject({
    role: "action",
    outlook: {
      steps: [
        { type: "install_card", ambushSetup: true, clicks: 1 },
        { type: "install_card", clicks: 1 },
      ],
      after: {
        ambush: [{ change: "released", occupiesSlot: false, onAccess: null }],
      },
    },
  });
  expect(c.actionReviews?.find((x) => x.action === a.actionId)?.reason).toBe(
    "unpriced_asset_loss",
  );
  expect(c.competition?.rows?.map((x) => x.index)).not.toContain(i);
  expect(r.action).toMatchObject({
    source: project,
    payload: { serverId: "r1" },
  });
  advance(s, r);
  expect(s.game.state.corp.hq).toContain(bait);
  verifyReplay(initial, s.game.state);
});

it("keeps a different unseen draw out of the installation and its access terms", () => {
  function compare(nextAgenda: boolean) {
    releaseAiMatchRuntime(matchId);
    const s = scene({ credits: 9, late: true, nextAgenda });
    const r = observe(s, "H");
    const c = r.choice!;
    return {
      action: r.action.actionId,
      options: c.options.map((o, i) => [
        c.bindings[i]!.action,
        o.ambush,
        o.outlook?.after.ambush,
      ]),
      selected: c.selected,
    };
  }
  expect(compare(false)).toEqual(compare(true));
});

it.each(["pass", "access", "trash"] as const)(
  "releases payment and the exact slot independently after %s",
  (response) => {
    const s = scene({ credits: 9, late: true, nextAgenda: true });
    const initial = s.game.state;
    const card = initial.corp.hq[0]!;
    const start = observe(s, "H");
    const prep = start.choice!.options[start.choice!.selected]!;
    expect(start.action).toMatchObject({
      source: card,
      payload: { serverId: "r1" },
    });
    expect(prep.outlook).toMatchObject({
      steps: [
        { type: "install_card", clicks: 1, credits: 0, ambushSetup: true },
      ],
      before: {
        ambush: [
          {
            to: "hand",
            occupiesSlot: false,
            onAccess: { status: "not_applicable" },
          },
        ],
      },
      after: {
        ambush: [
          {
            from: "hand",
            to: "remote",
            change: "placed",
            occupiesSlot: true,
            route: { reachable: true },
            revealedBy: null,
            withoutAccess: { payment: 0, available: 9 },
            onAccess: {
              payment: 2,
              affordable: true,
              damage: { amount: 3, exceedsGrip: false },
            },
          },
        ],
      },
    });
    expect(prep.ambush?.access?.installed).not.toHaveProperty("threat");
    expect(JSON.stringify(prep.outlook!.after.ambush)).not.toContain(card);
    advance(s, start);
    function step(type: LegalAction["type"]) {
      const d = decideCorp(s, "H");
      expect(d.action.type).toBe(type);
      advance(s, d);
      return d;
    }
    step("end_turn");
    if (response !== "pass") {
      // Control the two ICE/root windows to compare the same exposed fort.
      const decline = () => {
        s.game.state = play(
          s.game.state,
          read(s.game.state, "corp", "decline_rez"),
        );
      };
      runner(s, "start_run");
      decline();
      runner(s, "continue_run");
      decline();
      runner(s, "access_card");
      expect(step("resolve_choice").choices?.selectedOptionIds).toEqual([
        "pay",
      ]);
      runner(s, response === "trash" ? "trash_accessed_card" : "decline_trash");
    }
    runner(s, "end_turn");
    expect(s.game.state.corp.credits).toBe(response === "pass" ? 9 : 7);
    expect(s.game.state.runner.grip).toHaveLength(response === "pass" ? 5 : 2);
    step("mandatory_draw");
    const next = observe(s, "H");
    const target = next.choice!.options[next.choice!.selected]!;
    expect(next.action).toMatchObject({
      type: "install_card",
      source: initial.corp.rd[0],
      payload: { serverId: "r1" },
    });
    expect(target.role).toBe("score");
    if (response === "trash") {
      expect(next.action.payload?.rootReplacement).toBeUndefined();
      expect(target.outlook!.before.ambush).toBeUndefined();
      expect(s.game.state.corp.archives).toContain(card);
    } else {
      expect(next.action.payload?.rootReplacement).toBe("asset_to_agenda");
      expect(target.outlook!.before.ambush).toMatchObject([
        {
          change: "held",
          occupiesSlot: true,
          revealedBy: response === "pass" ? null : "access",
          onAccess: {
            affordable: true,
            damage: { exceedsGrip: response === "access" },
          },
        },
      ]);
      expect(target.outlook!.after.ambush).toMatchObject([
        { change: "released", occupiesSlot: false, onAccess: null },
      ]);
      expect(s.game.state.corp.archives).not.toContain(card);
    }
    advance(s, next);
    expect(
      s.game.state.corp.servers.find((site) => site.id === "r1")!.root,
    ).toEqual([initial.corp.rd[0]]);
    expect(s.game.state.corp.archives).toContain(card);
    verifyReplay(initial, s.game.state);
  },
);
