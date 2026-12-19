import { afterEach, expect, it } from "vitest";
import {
  applyAction,
  createGameAfterSetup,
  getLegalActions,
  getPlayerView,
  buildMatchPlayerOffer,
  hashState,
  replayEvents,
  validateGameState,
  quoteCorpPunishRoute,
} from "@netgrid/engine";
import { DEMO_DECKS, type GameState, type Side } from "@netgrid/shared";
import {
  moveCorpCardToHq,
  scoreCorpAgendaForTest,
  removeEverywhere,
  toRunnerTurnFromCorpMain,
  installRunnerProgramForTest,
  moveRunnerCardToGrip,
} from "../../../engine/src/test-fixtures/mechanic-smoke-fixtures";
import { buildAiDecisionInput } from "./ai-decision-input";
import { chooseAiAction } from "../ai-runtime-public-entrypoints";
import { resetResidentPlanPortfolioMemory } from "../plans/resident-plan-portfolio-memory";
import { evaluateRunnerRunTargets } from "../runner-run-target-evaluation";
import { evaluateKnownRemoteAccessPayoff } from "../known-remote-access-payoff";
import { assessVisibleRunnerServerPath } from "../run-analysis/visible-run-server-path";
import { projectSuccessfulRunTagTolls } from "../run-analysis/successful-run-tag-toll";
import { planningCardByDefinitionId } from "@netgrid/cards/planning";
import { runnerImmediateTagDamageDispositions } from "../runner/defense-recovery/defense-dispositions";
afterEach(resetResidentPlanPortfolioMemory);
function input(state: GameState, side: Side) {
  const counts = new Map<number, number>();
  for (const [id, c] of Object.entries(state.cardInstances))
    if (c.owner === side && id !== state[side].identity)
      counts.set(c.definitionId, (counts.get(c.definitionId) ?? 0) + 1);
  return buildAiDecisionInput(state, side, {
    difficulty: "hard",
    eventTail: state.eventLog,
    ownDeckSnapshot: {
      deckSnapshotId: `tag-planning-${side}`,
      side,
      cards: [...counts].map(([cardId, quantity]) => ({ cardId, quantity })),
    },
  });
}
function play(
  state: GameState,
  side: Side,
  predicate: (a: ReturnType<typeof getLegalActions>[number]) => boolean,
) {
  const a = getLegalActions(state, side).find(predicate);
  if (!a) throw Error("fixture_action_missing");
  const r = applyAction(state, {
    matchId: state.matchId,
    side,
    actionId: a.actionId,
    clientKnownStateVersion: state.stateVersion,
  });
  if (!r.ok) throw Error(r.error.code + ":" + r.error.message);
  return r.state;
}
function replay(before: GameState, after: GameState) {
  expect(validateGameState(after).ok).toBe(true);
  const r = replayEvents(before, after.eventLog.slice(before.eventLog.length));
  expect(r.ok).toBe(true);
  expect(r.actualFinalStateHash).toBe(hashState(after));
}
function rezzedIce(
  state: GameState,
  serverId: "hq" | "rd" | "archives",
  definition: number,
) {
  const found = Object.entries(state.cardInstances).find(
    ([, c]) =>
      c.definitionId === definition && ["hq", "rd"].includes(c.zone.zone),
  );
  if (!found) throw Error("unused_ice_fixture_copy_missing");
  const [id, card] = found;
  removeEverywhere(state, id);
  state.corp.servers.find((s) => s.id === serverId)!.ice.push(id);
  card.zone = { side: "corp", zone: "serverIce", serverId };
  card.rezzed = true;
  card.faceup = true;
}
function corpSetup(credits: number, badPublicity = 0, defended = false) {
  let state = createGameAfterSetup({
    seed: "run-tag-planning",
    corpDeck: {
      ...DEMO_DECKS.demo_corp_001,
      cards: [
        ...DEMO_DECKS.demo_corp_001.cards,
        { id: 725, quantity: 1 },
        { id: 724, quantity: 2 },
        { id: 491, quantity: 3 },
        { id: 449, quantity: 3 },
        { id: 456, quantity: 3 },
        { id: 704, quantity: 4 },
      ],
    },
    runnerDeck: {
      ...DEMO_DECKS.demo_runner_001,
      cards: [
        ...DEMO_DECKS.demo_runner_001.cards,
        { id: 273, quantity: 1 },
        { id: 373, quantity: 1 },
        { id: 625, quantity: 3 },
        { id: 165, quantity: 2 },
        { id: 629, quantity: 1 },
      ],
    },
  });
  state = play(state, "corp", (a) => a.type === "mandatory_draw");
  const source = moveCorpCardToHq(state, 725);
  for (const id of state.corp.hq.slice())
    if (id !== source) {
      state.corp.hq.splice(state.corp.hq.indexOf(id), 1);
      state.corp.rd.push(id);
      state.cardInstances[id]!.zone = { side: "corp", zone: "rd" };
    }
  state.corp.credits = credits;
  state.corp.badPublicity = badPublicity;
  if (defended)
    for (const [server, id] of [
      ["hq", 491],
      ["rd", 449],
      ["archives", 456],
    ] as const) {
      rezzedIce(state, server, id);
    }
  return { state, source };
}
it("prepares the declared toll from HQ through native Defense installation and rez", () => {
  const f = corpSetup(2, 0, true);
  let state = f.state;
  const before = structuredClone(state);
  for (const type of ["install_card", "rez_card"] as const) {
    const i = input(state, "corp"),
      d = chooseAiAction(i, {
        quoteCorpPunishRoute: (r) => quoteCorpPunishRoute(state, r),
      });
    const a = i.legalActions.find((a) => a.actionId === d.actionId)!;
    expect(a).toMatchObject({ type, source: f.source });
    expect(d.decisionDebug?.planFirstDecision?.selectedPlan?.moduleId).toBe(
      "corp.defend_servers",
    );
    expect(d.decisionDebug?.planFirstDecision?.route).toMatchObject({
      actionId: a.actionId,
      stateVersion: state.stateVersion,
    });
    state = play(state, "corp", (offered) => offered.actionId === a.actionId);
  }
  expect(state.cardInstances[f.source]!.rezzed).toBe(true);
  expect(state.corp.credits).toBe(0);
  replay(before, state);
});
it.each([
  [1, 0],
  [2, 2],
])(
  "does not prepare an unfunded or currently free toll (credits=%i, publicity=%i)",
  (credits, badPublicity) => {
    const { state, source } = corpSetup(credits!, badPublicity!, true),
      i = input(state, "corp");
    const d = chooseAiAction(i, {
      quoteCorpPunishRoute: (r) => quoteCorpPunishRoute(state, r),
    });
    expect(
      i.legalActions.find((a) => a.actionId === d.actionId)?.source,
    ).not.toBe(source);
  },
);
it.each([
  { copies: 0, credits: 0, hand: 3, funding: 0 },
  { copies: 2, credits: 0, hand: 3, funding: 2 },
  { copies: 2, credits: 1, hand: 3, funding: 1 },
  { copies: 2, credits: 2, hand: 3, funding: 0 },
])(
  "prices the successful-run phase before access ($copies agendas, $credits credits)",
  ({ copies, credits, hand, funding }) => {
    const f = corpSetup(20);
    let state = f.state;
    state = play(
      state,
      "corp",
      (a) =>
        a.type === "install_card" &&
        a.source === f.source &&
        a.payload?.serverId === "rd",
    );
    state = play(
      state,
      "corp",
      (a) => a.type === "rez_card" && a.source === f.source,
    );
    for (let n = 0; n < copies; n++) scoreCorpAgendaForTest(state, 724);
    state = toRunnerTurnFromCorpMain(state);
    state.runner.credits = credits;
    for (const id of state.runner.grip.slice(hand)) {
      removeEverywhere(state, id);
      state.runner.stack.push(id);
      state.cardInstances[id]!.zone = { side: "runner", zone: "stack" };
    }
    const i = input(state, "runner"),
      target = evaluateRunnerRunTargets({ input: i }).find(
        (t) =>
          t.targetServerId === "rd" &&
          t.runActionProjection.sourceKind === "basic_action",
      )!;
    expect(target).toBeDefined();
    expect(target.routeQuote!.fundingGap).toBe(funding);
    if (funding) {
      expect(target.pathPassability).toBe("blocked_unpayable");
      expect(target.recommendation).toBe("gain_credits_first");
      expect(target.routeQuote).toMatchObject({
        knownCost: 2,
        guaranteedKnownCost: 2,
        availableCredits: credits,
      });
      expect(target.creditsAfterRun).toBe(credits);
    } else if (credits) {
      expect(target.pathCost).toBe(2);
      expect(target.creditsAfterRun).toBe(0);
    }
    expect(
      getPlayerView(state, "corp").runnerTagReceiptDamageQuote,
    ).toBeUndefined();
    expect(
      buildMatchPlayerOffer(getPlayerView(state, "runner"))
        .runnerTagReceiptDamageQuote,
    ).toBeUndefined();
  },
);
it("blocks a lethal self-tag income head after its real costs, while preserving the shield countercase", () => {
  for (const shield of [false, true]) {
    resetResidentPlanPortfolioMemory();
    let state = corpSetup(20).state;
    scoreCorpAgendaForTest(state, 724);
    installRunnerProgramForTest(state, 629);
    if (shield) installRunnerProgramForTest(state, 273);
    for (let n = 0; n < 4; n++) {
      rezzedIce(state, "rd", 704);
    }
    for (const server of ["hq", "archives"] as const)
      for (const definition of [491, 449, 456]) {
        rezzedIce(state, server, definition);
      }
    state = toRunnerTurnFromCorpMain(state);
    const source = moveRunnerCardToGrip(state, 165);
    for (const id of state.runner.grip.slice())
      if (id !== source && state.runner.grip.length > 2) {
        removeEverywhere(state, id);
        state.runner.stack.push(id);
        state.cardInstances[id]!.zone = { side: "runner", zone: "stack" };
      }
    state.runner.credits = 4;
    for (const id of state.runner.stack.splice(0)) {
      state.runner.heap.push(id);
      state.cardInstances[id]!.zone = { side: "runner", zone: "heap" };
    }
    const i = input(state, "runner"),
      a = i.legalActions.find(
        (a) => a.type === "play_event" && a.source === source,
      )!;
    expect(a.runnerTagActionQuote).toMatchObject({
      complete: true,
      allOutcomesFlatline: !shield,
    });
    const missing = structuredClone(i);
    delete missing.legalActions.find((x) => x.actionId === a.actionId)!
      .runnerTagActionQuote;
    expect(
      runnerImmediateTagDamageDispositions(missing, new Set()),
    ).toContainEqual(
      expect.objectContaining({
        actionId: a.actionId,
        disposition: "assessment_unknown",
        evidenceCode: "runner_tag_receipt_projection_missing",
      }),
    );
    const stale = structuredClone(i);
    stale.legalActions.find(
      (x) => x.actionId === a.actionId,
    )!.runnerTagActionQuote!.sourceDefinitionId = 625;
    expect(() =>
      runnerImmediateTagDamageDispositions(stale, new Set()),
    ).toThrow("runner_tag_action_quote_current_source_invalid");
    const d = chooseAiAction(i);
    if (!shield) {
      expect(d.actionId).not.toBe(a.actionId);
      expect(runnerImmediateTagDamageDispositions(i, new Set())).toContainEqual(
        expect.objectContaining({
          actionId: a.actionId,
          evidenceCode: "runner_immediate_tag_receipt_flatline",
        }),
      );
    } else {
      expect(
        runnerImmediateTagDamageDispositions(i, new Set()).some(
          (row) => row.actionId === a.actionId,
        ),
      ).toBe(false);
      // Controlled Engine countercase: the same income head survives when its
      // actual prevention is available. This is not a forced planning claim.
      resetResidentPlanPortfolioMemory();
      const before = structuredClone(state);
      const played = applyAction(state, {
        matchId: state.matchId,
        side: "runner",
        actionId: a.actionId,
        clientKnownStateVersion: state.stateVersion,
      });
      expect(played.ok).toBe(true);
      if (!played.ok) throw Error(played.error.message);
      state = played.state;
      for (let n = 0; n < 8 && state.pendingChoice; n++) {
        const next = chooseAiAction(input(state, "runner"));
        const r = applyAction(state, {
          matchId: state.matchId,
          side: "runner",
          actionId: next.actionId!,
          clientKnownStateVersion: state.stateVersion,
          selectedChoices: next.selectedChoices!,
        });
        expect(r.ok).toBe(true);
        if (!r.ok) throw Error(r.error.message);
        state = r.state;
      }
      expect(state.winner).toBeNull();
      expect(state.pendingTagDamageReactions).toBeUndefined();
      replay(before, state);
    }
    expect(
      buildMatchPlayerOffer(getPlayerView(state, "runner")).legalActions.some(
        (a) => "runnerTagActionQuote" in a,
      ),
    ).toBe(false);
  }
});

it.each([0, 2])(
  "keeps native run funding ahead of lethal success damage (scored copies=%i)",
  (copies) => {
    resetResidentPlanPortfolioMemory();
    const f = corpSetup(20);
    let state = f.state;
    state = play(
      state,
      "corp",
      (a) =>
        a.type === "install_card" &&
        a.source === f.source &&
        a.payload?.serverId === "rd",
    );
    state = play(
      state,
      "corp",
      (a) => a.type === "rez_card" && a.source === f.source,
    );
    for (let n = 0; n < copies; n++) scoreCorpAgendaForTest(state, 724);
    rezzedIce(state, "hq", 491);
    rezzedIce(state, "archives", 449);
    state = toRunnerTurnFromCorpMain(state);
    for (const id of state.runner.grip.slice()) {
      removeEverywhere(state, id);
      state.runner.stack.push(id);
      state.cardInstances[id]!.zone = { side: "runner", zone: "stack" };
    }
    if (copies) {
      const income = moveRunnerCardToGrip(state, 625);
      state = play(
        state,
        "runner",
        (a) => a.type === "install_card" && a.source === income,
      );
    }
    for (const [id, c] of Object.entries(state.cardInstances))
      if (c.definitionId === 625 && c.zone.zone !== "rig") {
        removeEverywhere(state, id);
        state.runner.grip.push(id);
        c.zone = { side: "runner", zone: "grip" };
      }
    if (copies) moveRunnerCardToGrip(state, 165);
    for (const id of state.runner.stack.splice(0)) {
      state.runner.heap.push(id);
      state.cardInstances[id]!.zone = { side: "runner", zone: "heap" };
    }
    state.runner.credits = 0;
    state.runner.clicks = 4;
    const before = structuredClone(state);
    let first = true,
      sawToll = false;
    const trace: unknown[] = [];
    for (let n = 0; n < 40 && !state.run?.breach && !state.winner; n++) {
      if (state.activeSide === "corp" && !state.run) {
        state = play(state, "corp", (a) =>
          state.timingPoint === "corp_draw.mandatory_draw"
            ? a.type === "mandatory_draw"
            : a.type === "end_turn",
        );
        continue;
      }
      const decline = getLegalActions(state, "corp").find(
        (a) => a.type === "decline_rez",
      );
      if (decline) {
        state = play(state, "corp", (a) => a.actionId === decline.actionId);
        continue;
      }
      const i = input(state, "runner"),
        d = chooseAiAction(i),
        a = i.legalActions.find((a) => a.actionId === d.actionId)!;
      trace.push({
        credits: state.runner.credits,
        clicks: state.runner.clicks,
        type: a.type,
        module: d.decisionDebug?.planFirstDecision?.selectedPlan?.moduleId,
        dispositions: d.decisionDebug?.planFirstDecision?.dispositions.filter(
          (x) =>
            i.legalActions.some(
              (a) =>
                a.actionId === x.actionId &&
                a.type === "start_run" &&
                a.payload?.serverId === "rd",
            ),
        ),
        rd: evaluateRunnerRunTargets({ input: i })
          .filter((t) => t.targetServerId === "rd")
          .map((t) => ({
            path: t.pathPassability,
            rec: t.recommendation,
            gap: t.routeQuote?.fundingGap,
            cost: t.pathCost,
            evidence: t.evidence
              .filter((e) => e.includes("tag") || e.includes("funding"))
              .slice(-8),
          })),
      });
      if (first) {
        expect(a.type).toBe(copies ? "gain_credit" : "start_run");
        first = false;
      }
      if (state.pendingChoice?.source === "successful_run.tag_toll") {
        sawToll = true;
        expect(d.selectedChoices?.selectedOptionIds).toEqual([
          copies ? "pay" : "take_tag",
        ]);
      }
      const r = applyAction(state, {
        matchId: state.matchId,
        side: "runner",
        actionId: a.actionId,
        clientKnownStateVersion: state.stateVersion,
        ...(d.selectedChoices ? { selectedChoices: d.selectedChoices } : {}),
      });
      expect(r.ok).toBe(true);
      if (!r.ok) throw Error(r.error.message);
      state = r.state;
    }
    expect(sawToll, JSON.stringify(trace.slice(0, 8))).toBe(true);
    expect(state.run?.breach).toBeDefined();
    expect(state.winner).toBeNull();
    replay(before, state);
  },
);

it.each([0, 1, 2])(
  "keeps a lethal toll and a completed remote credit ledger distinct with a shortfall of %i",
  (gap) => {
    const f = corpSetup(20);
    let state = play(
      f.state,
      "corp",
      (action) =>
        action.type === "install_card" &&
        action.source === f.source &&
        action.payload?.serverId === "new_remote",
    );
    state = play(
      state,
      "corp",
      (action) => action.type === "rez_card" && action.source === f.source,
    );
    for (let n = 0; n < 2; n++) scoreCorpAgendaForTest(state, 724);
    state = toRunnerTurnFromCorpMain(state);
    const rule = planningCardByDefinitionId(
      state.cardInstances[f.source]!.definitionId,
    )?.engine.successfulRunFollowups?.find(
      (effect) => effect.kind === "runner_pay_or_take_tags",
    );
    if (!rule) throw Error("missing successful run toll");
    const price = rule.creditCost;
    const credits = price - gap;
    state.runner.credits = credits;
    for (const id of state.runner.grip.slice(3)) {
      removeEverywhere(state, id);
      state.runner.stack.push(id);
      state.cardInstances[id]!.zone = { side: "runner", zone: "stack" };
    }
    const server = state.corp.servers.find((s) => s.root.includes(f.source))!;
    const i = input(state, "runner");
    const visible = i.playerView.servers.find((s) => s.id === server.id)!;
    const projected = projectSuccessfulRunTagTolls(
      i,
      server.id,
      assessVisibleRunnerServerPath(i, visible),
      state.runner.grip.length,
      0,
    );
    expect(projected.path).toMatchObject({
      canReachAccess: gap === 0,
      successfulRunTollCredits: gap ? 0 : price,
      creditBudgetAfterPath: {
        credits: gap ? credits : 0,
        traceEligibleCredits: gap ? credits : 0,
      },
    });
    const payoff = evaluateKnownRemoteAccessPayoff(i, server.id);
    if (gap) {
      expect(payoff).toMatchObject({
        accessDecision: "defer_until_funded",
        contestable: false,
        evidence: expect.arrayContaining([
          `remote_memory_successful_run_toll_funding_gap:${gap}`,
        ]),
      });
    } else {
      expect(payoff.evidence).toContain("remote_memory_credits_after_path:0");
      expect(payoff.reasons).not.toContain(
        "known_remote_blocked_before_tag_toll",
      );
    }
    const target = evaluateRunnerRunTargets({ input: i }).find(
      (t) =>
        t.targetServerId === server.id &&
        t.runActionProjection.sourceKind === "basic_action",
    )!;
    expect(target.routeQuote).toMatchObject({
      guaranteedKnownCost: price,
      fundingGap: gap,
      reachability: "guaranteed_access",
    });
    expect(target.creditsAfterRun).toBe(gap ? credits : 0);
    expect(target.pathPassability).toBe(
      gap ? "blocked_unpayable" : "reachable",
    );
  },
);
