import { buildEngineDeck } from "@netgrid/decks";
import { expect, it } from "vitest";
import {
  createCorpTurnForecast,
  createGameAfterSetup,
  getLegalActions,
  hashState,
  validateGameState,
} from "@netgrid/engine";
import { apply as applyNative } from "../../../../tests/maintenance-window/final-support/fixture";
import { passRestrictedCorpInstallWindow } from "../../../engine/src/test-fixtures/mechanic-smoke-fixtures";
import { hiddenTwin } from "../../../engine/src/test-fixtures/hidden-information-twin";
import { buildActionSemanticCandidates } from "../action-semantic-candidate";
import { createTurnCompletionPlanModule } from "../plans/turn-completion-plan-module";
import { instantiatePlanProposal } from "../plans/plan-instance";
import { RealEngineFixtureBuilder } from "../evaluation/real-engine-fixture-builder";
import { releaseAiMatchRuntime } from "../runtime/match-runtime-memory";
import { decideCorp } from "./corp-bot-decision.test-support";
import { play, read, verifyReplay } from "./corp-fort.test-support";
import {
  campaignOpening,
  corp,
  diagnose,
  passRunnerAndDraw,
  runner,
  standardSnapshot,
} from "./meister-money-clicks.test-support";

function lastClick(agenda = false) {
  const s = campaignOpening();
  s.corp.clicks = 1;
  if (agenda)
    RealEngineFixtureBuilder.forState(s)
      .withCorpHqSize(5)
      .withCorpCardInHq(427);
  expect(validateGameState(s).ok).toBe(true);
  return s;
}

function certificate(result: ReturnType<typeof diagnose>) {
  return result.decision.decisionDebug!.planFirstDecision!.turnPlanning!.evidenceCodes.filter(
    (code) => code.startsWith("corp_turn_completion_certificate:"),
  );
}

it.each(["Oldboy", "Maestro"] as const)(
  "rechecks the free score and the actual exit separately for %s",
  (bot) => {
    const state = lastClick();
    RealEngineFixtureBuilder.forState(state)
      .withCorpHqSize(0)
      .withCorpRemoteRoot("r1", 427, 4);
    releaseAiMatchRuntime(state.matchId);
    try {
      const advance = diagnose(state, bot, corp, true, true);
      expect(advance.summary.owner).toBe("corp.score_agenda");
      expect(advance.state.corp.clicks).toBe(0);
      expect(certificate(advance)).toEqual([]);
      const score = diagnose(advance.state, bot, corp, true, true);
      const agenda = score.input.legalActions.find(
        (a) => a.actionId === score.summary.choice,
      )!;
      expect(agenda.type).toBe("score_agenda");
      expect(score.summary.owner).toBe("corp.score_agenda");
      expect(score.state.corp.scoreArea).toContain(agenda.source);
      expect(certificate(score)).toEqual([]);
      if (bot === "Maestro") {
        const free = score.input.legalActions.filter(
          (a) => a.type === "score_agenda",
        );
        expect(free).toHaveLength(4);
        expect(
          score.summary.probe.independentActions!.legal.find(
            (a) => a.type === "end_turn",
          )?.completion,
        ).toMatchObject({ unusedClicks: 0, free: { scores: free.length } });
      }
      const end = diagnose(score.state, bot, corp, true, true);
      expect(end.summary.owner).toBe("corp.complete_turn");
      expect(certificate(end)).toHaveLength(1);
      expect(end.state.activeSide).toBe("runner");
      verifyReplay(state, end.state);
    } finally {
      releaseAiMatchRuntime(state.matchId);
    }
  },
);

it.each([false, true])(
  "separates equivalent discards from the hand owner's measured selection (HQ agenda %s)",
  (agenda) => {
    const state = lastClick(agenda);
    const original = hashState(state);
    const gain = read(state, "corp", "gain_credit", "basic_action");
    const forecast = createCorpTurnForecast(state, true).start(gain.actionId);
    if (!forecast.known) throw Error(forecast.reason);
    const { summary } = diagnose(state, "Maestro");
    const choice = summary.probe.search!.strategicChoice!;
    const row = choice.actionReviews!.find((r) => r.action === gain.actionId)!;
    const path = choice.options[row.slots[0]!]!.outlook!;
    expect(path.steps.at(-1)?.completion).toMatchObject({
      transition: "corp_discard",
      excessCards: 1,
      unusedClicks: 0,
      creditsPaid: 0,
      outstanding: 0,
    });
    expect(summary.choice).not.toBe(
      read(state, "corp", "end_turn", "game_rule").actionId,
    );
    if (agenda) {
      expect(forecast.runnerWindow).toMatchObject({
        complete: false,
        reason: "pending_resolution",
      });
      // The unbound Engine quote stays open. Maestro obtains the actual
      // batch through Hand and can compare the surviving cards.
      expect(path.after.hand).toMatchObject({ size: 5, discards: 0 });
    } else {
      expect(forecast.runnerWindow).toMatchObject({
        complete: true,
        additionalActions: 2,
        equivalentNonAgendaDiscards: state.corp.hq,
      });
    }
    expect(row.reason).toBe("priced");
    expect(path).toMatchObject({
      stop: "turn_complete",
      after: { window: "measured", free: state.corp.credits + 1 },
    });
    expect(hashState(state)).toBe(original);
    const after = play(state, gain);
    for (const bot of ["Oldboy", "Maestro"] as const) {
      releaseAiMatchRuntime(state.matchId);
      try {
        const result = diagnose(after, bot, corp, true, true);
        expect(result.summary.owner).toBe("corp.complete_turn");
        expect(certificate(result)).toHaveLength(1);
        expect(result.state.pendingChoice?.source).toBe("discard_phase");
        const discard = decideCorp(
          { game: { state: result.state }, deck: corp },
          bot === "Maestro" ? "H" : "Oldboy",
        );
        expect(discard.plan.selectedPlan?.moduleId).toBe(
          "corp.hand_and_agenda_management",
        );
        expect(discard.choices?.choiceId).toBe(
          result.state.pendingChoice?.choiceId,
        );
        const runner = applyNative(
          result.state,
          discard.action,
          discard.choices,
        );
        expect(runner.timingPoint).toBe("runner_action.main");
        expect(runner.corp.hq).toHaveLength(5);
        expect(runner.corp.credits).toBe(path.after.free);
        verifyReplay(state, runner);
      } finally {
        releaseAiMatchRuntime(state.matchId);
      }
    }
  },
);

it("distinguishes a foreign HQ relief with one discard from a two-card overflow, and binds payment only once", () => {
  const state = lastClick();
  RealEngineFixtureBuilder.forState(state).withCorpCardInHq(541);
  state.activeObligationDebtCount = 1;
  const credit = read(state, "corp", "gain_credit", "basic_action");
  const ice = state.corp.hq.find(
    (i) => state.cardInstances[i]!.definitionId === 477,
  )!;
  const install = read(state, "corp", "install_card", ice, "rd");
  const review = (s: typeof state) => {
    const { summary } = diagnose(s, "Maestro");
    const c = summary.probe.search!.strategicChoice!;
    const path = (id: string) =>
      c.options[c.bindings.findIndex((b) => b.action === id)]!.outlook!;
    expect(c.competition?.reason).toBe("restricted_credits");
    expect(path(credit.actionId)).toMatchObject({
      stop: "pending_resolution",
      steps: [{ completion: { excessCards: 2 } }],
    });
    const relief = path(install.actionId);
    expect(relief).toMatchObject({
      stop: "turn_complete",
      after: { window: "measured" },
      steps: [
        {
          completion: {
            transition: "corp_discard",
            creditsDue: 1,
            creditsPaid: 1,
            excessCards: 1,
          },
        },
      ],
    });
    return {
      picked: summary.choice,
      completion: relief.steps[0]!.completion,
      settlement: relief.after.settlement,
    };
  };
  const expected = review(state);
  expect(
    review(hiddenTwin(state, state.runner.stack[0]!, state.runner.stack[1]!)),
  ).toEqual(expected);
  const built = play(state, install);
  const end = diagnose(built, "Maestro");
  expect(end.state.corp.credits).toBe(built.corp.credits - 1);
  expect(expected.settlement?.atRunnerWindow).toBe(end.state.corp.credits);
  expect(end.state.pendingChoice?.source).toBe("discard_phase");
  verifyReplay(state, end.state);
});

it("does not reuse the previous completion when the same Engine command returns next turn", () => {
  const state = lastClick();
  RealEngineFixtureBuilder.forState(state).withCorpHqSize(0);
  const empty = play(state, read(state, "corp", "gain_credit", "basic_action"));
  const first = diagnose(empty, "Oldboy");
  let next = passRunnerAndDraw(first.state);
  while (next.corp.clicks > 0)
    next = play(next, read(next, "corp", "gain_credit", "basic_action"));
  const second = diagnose(next, "Oldboy");
  expect(second.summary.choice).toBe(first.summary.choice);
  const context = (input: typeof first.input) => ({
    input,
    turnKey: String(input.playerView.turnSerial),
    actionCandidates: buildActionSemanticCandidates({
      legalActions: input.legalActions,
      observerSide: "corp",
      stateVersion: input.playerView.stateVersion,
    }),
  });
  const owner = createTurnCompletionPlanModule("corp");
  const proposal = owner.discover(context(first.input))[0]!;
  const old = instantiatePlanProposal(proposal, empty.stateVersion);
  const current = context(second.input);
  expect(owner.discover(current)).toHaveLength(1);
  expect(
    owner.assess(old, current, {
      schemaVersion: "resident-plan-portfolio-v2",
      side: "corp",
      stateVersion: next.stateVersion,
      instances: [old],
      completionHistory: [],
      transitions: [],
    }).readiness,
  ).toBe("nonviable");
  expect(owner.discover({ ...current, actionCandidates: [] })).toEqual([]);
  expect(
    owner.discover({
      ...current,
      input: { ...current.input, legalActions: first.input.legalActions },
    }),
  ).toEqual([]);
  verifyReplay(state, second.state);
});

function scored(id: number) {
  const snapshot = standardSnapshot("standard_corp_ivory_bastion", 523, {
    from: 405,
    to: id,
  });
  expect(snapshot.validation.errors).toEqual([]);
  const start = createGameAfterSetup({
    seed: "completion",
    matchId: "completion",
    rulesFormatId: "unlimited",
    corpDeck: buildEngineDeck(snapshot),
    runnerDeck: buildEngineDeck(runner),
  });
  const open = play(start, read(start, "corp", "mandatory_draw"));
  RealEngineFixtureBuilder.forState(open)
    .withCorpHqSize(0)
    .withCorpCredits(5)
    .withCorpRemoteRoot("r1", id, 6);
  const score = getLegalActions(open, "corp").find(
    (a) =>
      a.type === "score_agenda" &&
      (id !== 1001 || a.payload?.selectedServerId === "archives"),
  )!;
  return { state: play(open, score), snapshot, source: score.source };
}

it("keeps a free action outside the forecast continuations open until Economy really uses it", () => {
  const { state, snapshot, source } = scored(64);
  state.cardInstances[source]!.counters = { pdca: 1 };
  state.corp.clicks = 1;
  const gain = read(state, "corp", "gain_credit", "basic_action");
  const { summary } = diagnose(state, "Maestro", snapshot);
  const c = summary.probe.search!.strategicChoice!;
  const row = c.actionReviews!.find((r) => r.action === gain.actionId)!;
  const path = c.options[row.slots[0]!]!.outlook!;
  expect(path).toMatchObject({
    stop: "open_free_action",
    steps: [{ completion: { free: { other: 1 }, outstanding: 1 } }],
  });
  expect(row).not.toHaveProperty("value");
  const empty = play(state, gain);
  for (const bot of ["Oldboy", "Maestro"] as const) {
    const next = diagnose(empty, bot, snapshot);
    expect(next.summary.owner).toBe("corp.economy");
    expect(next.state.corp.clicks).toBe(1);
    expect(certificate(next)).toEqual([]);
    const done = diagnose(
      play(next.state, read(next.state, "corp", "gain_credit", "basic_action")),
      bot,
      snapshot,
    );
    expect(certificate(done)).toHaveLength(1);
    verifyReplay(state, done.state);
  }
});

it("keeps a declined card exit distinct from the current rule even with reversed offers", () => {
  const { state, snapshot } = scored(1001);
  state.corp.clicks = 0;
  for (const reverse of [false, true]) {
    const result = diagnose(state, "Maestro", snapshot, true, false, reverse);
    const { summary } = result;
    const legal = summary.probe.independentActions!.legal.filter(
      (a) => a.type === "end_turn",
    );
    expect(legal).toHaveLength(2);
    const card = legal.find((a) => a.source !== "game_rule")!;
    expect(card).not.toHaveProperty("completion");
    expect(
      summary.probe.search!.strategicChoice!.actionReviews!.find(
        (a) => a.action === card.actionId,
      ),
    ).toMatchObject({ reason: "card_exit" });
    expect(legal.find((a) => a.actionId === summary.choice)).toMatchObject({
      source: "game_rule",
      completion: { free: { cardExits: 1 } },
    });
    expect(certificate(result)).toHaveLength(1);
    verifyReplay(state, result.state);
  }
});

it.each([457, 477])(
  "preserves paid priority, then checks the exact restricted ICE alternative %i before surrender",
  (ice) => {
    const snapshot = standardSnapshot("standard_corp_ivory_bastion", 501);
    expect(snapshot.validation.errors).toEqual([]);
    const start = createGameAfterSetup({
      seed: "completion",
      matchId: "completion",
      rulesFormatId: "unlimited",
      corpDeck: buildEngineDeck(snapshot),
      runnerDeck: buildEngineDeck(runner),
    });
    const open = play(start, read(start, "corp", "mandatory_draw"));
    RealEngineFixtureBuilder.forState(open)
      .withCorpHqSize(0)
      .withCorpCredits(6)
      .withCorpCardInHq(501)
      .withCorpCardInHq(529)
      .withCorpCardInHq(ice);
    const src = (id: number) =>
      open.corp.hq.find((i) => open.cardInstances[i]!.definitionId === id)!;
    const step = play(open, read(open, "corp", "play_operation", src(501)));
    const built = play(
      step,
      read(step, "corp", "install_card", src(529), "new_remote"),
    );
    expect(built.corp.credits).toBe(5);
    for (const bot of ["Oldboy", "Maestro"] as const) {
      releaseAiMatchRuntime(open.matchId);
      try {
        const pass = diagnose(built, bot, snapshot, true, true);
        expect(pass.summary.route?.semanticActionType).toBe(
          "turn_flow.pass_restricted_install_window",
        );
        expect(certificate(pass)).toEqual([]);
        expect(pass.state.corp.clicks).toBe(4);
        const closed = passRestrictedCorpInstallWindow(pass.state, "runner");
        const next = diagnose(closed, bot, snapshot, true, true);
        const stop = next.input.legalActions.find(
          (a) =>
            a.payload?.actionEconomyAbility ===
            "decline_edgerunner_temps_install_actions",
        )!;
        const chosen = next.input.legalActions.find(
          (a) => a.actionId === next.summary.choice,
        )!;
        expect(certificate(next)).toEqual([]);
        if (bot === "Maestro") {
          expect(
            pass.summary.probe.search!.strategicChoice!.actionReviews!.find(
              (r) => r.action === pass.summary.choice,
            ),
          ).toMatchObject({
            reason: "restricted_priority",
            forfeitedClicks: 0,
          });
          const ch = next.summary.probe.search!.strategicChoice!;
          const row = ch.actionReviews!.find(
            (r) => r.action === stop.actionId,
          )!;
          expect(row).toMatchObject({
            reason: "restricted_grant",
            forfeitedClicks: 2,
          });
          if (ice === 457) expect(row.slots).toEqual([]);
        }
        if (ice === 457) {
          expect(next.summary.owner).toBe("corp.defend_servers");
          expect(chosen).toMatchObject({
            type: "install_card",
            source: src(ice),
          });
          expect(next.state.corp.clicks).toBe(3);
        } else {
          expect(next.summary.owner).toBe("corp.complete_turn");
          expect(chosen.actionId).toBe(stop.actionId);
          for (const action of next.input.legalActions.filter(
            (a) => a.type === "install_card",
          )) {
            expect(next.summary.dispositions).toContainEqual(
              expect.objectContaining({
                actionId: action.actionId,
                disposition: "explicitly_nonproductive",
                ownerModuleId: "corp.defend_servers",
              }),
            );
          }
          expect(next.state.corp.clicks).toBe(2);
          expect(next.state.corp.hq).toContain(src(ice));
          expect(
            getLegalActions(next.state, "corp").some(
              (a) => a.type === "gain_credit",
            ),
          ).toBe(true);
        }
        verifyReplay(open, next.state);
      } finally {
        releaseAiMatchRuntime(open.matchId);
      }
    }
  },
);
