import { buildEngineDeck } from "@netgrid/decks";
import {
  applyAction,
  createCorpTurnForecast,
  createGameAfterSetup,
  validateGameState,
} from "@netgrid/engine";
import type { GameState } from "@netgrid/shared";
import { expect, it } from "vitest";
import { applyChoice } from "../../../engine/src/test-fixtures/mechanic-smoke-fixtures";
import { chooseAiAction } from "../ai-runtime-public-entrypoints";
import { RealEngineFixtureBuilder } from "../evaluation/real-engine-fixture-builder";
import { residentPlanPortfolioSnapshot } from "../plans/resident-plan-portfolio-memory";
import { buildAiDecisionInput } from "../runtime/ai-decision-input";
import { releaseAiMatchRuntime } from "../runtime/match-runtime-memory";
import { actions, play, read, verifyReplay } from "./corp-fort.test-support";
import { compareFinalAgendaPlans } from "./corp-plan-competition";
import { validateCompetitionPriceReceipt } from "./corp-plan-comparison-explanation";
import {
  diagnose,
  passRunnerAndDraw,
  runner,
} from "./meister-money-clicks.test-support";
import { standardSnapshot } from "./rd-express.test-support";
import { assertAiInputIsSideSafe } from "./side-safe-input";

const golden = standardSnapshot("standard_corp_trq22_a3_2");

// One last action before the Runner window. Keep HQ size and agenda
// population fixed when exchanging the operation for another ICE.
function position(cash: number, supported: boolean, draw = 477) {
  const opening = createGameAfterSetup({
    matchId: "meister-E-golden-hold",
    seed: "meister-golden-hold",
    rulesFormatId: "unlimited",
    corpDeck: buildEngineDeck(golden),
    runnerDeck: buildEngineDeck(runner),
  });
  opening.traceRulesProfile = "modern_open";
  const state = play(opening, read(opening, "corp", "mandatory_draw"));
  state.corp.clicks = 1;
  RealEngineFixtureBuilder.forState(state)
    .withCorpHqSize(0)
    .withCorpCredits(cash)
    .withRunnerCredits(5)
    .withCorpIceOnServer("hq", 73);
  for (const definition of [413, 413, 493, supported ? 516 : 73, 414]) {
    const index = state.corp.rd.findIndex(
      (id) => state.cardInstances[id]!.definitionId === definition,
    );
    expect(index).toBeGreaterThanOrEqual(0);
    const id = state.corp.rd.splice(index, 1)[0]!;
    state.corp.hq.push(id);
    state.cardInstances[id]!.zone = { side: "corp", zone: "hq" };
  }
  // Choose the hidden top card independently of the visible hand.
  const at = state.corp.rd.findIndex(
    (id) => state.cardInstances[id]!.definitionId === draw,
  );
  expect(at).toBeGreaterThanOrEqual(0);
  state.corp.rd.unshift(...state.corp.rd.splice(at, 1));
  expect(validateGameState(state).errors).toEqual([]);
  return state;
}

function choosePlacement(state: GameState) {
  const input = buildAiDecisionInput(state, "corp", {
    ownDeckSnapshot: golden,
    difficulty: "hard",
    profileId: "corp-maestro-v0.1-hard",
  });
  expect(assertAiInputIsSideSafe(input)).toBe(true);
  const decision = chooseAiAction(input);
  const action = input.legalActions.find(
    (a) => a.actionId === decision.actionId,
  )!;
  expect(action.type).toBe("resolve_choice");
  expect(decision.fallbackUsed || decision.timeoutUsed).toBe(false);
  const portfolio = residentPlanPortfolioSnapshot(input)!;
  expect(
    portfolio.instances.find(
      (p) => p.instanceId === portfolio.rootForegroundInstanceId,
    )?.moduleId,
  ).toBe("corp.score_agenda");
  const result = applyAction(state, {
    matchId: state.matchId,
    side: "corp",
    actionId: action.actionId,
    clientKnownStateVersion: state.stateVersion,
    selectedChoices: decision.selectedChoices!,
  });
  if (!result.ok) throw Error(JSON.stringify(result.error));
  return result.state;
}

function nextTurn(state: GameState) {
  // A controlled Runner pass, not an expectation about the opponent.
  return passRunnerAndDraw(play(state, read(state, "corp", "end_turn")));
}

const acceleration = {
  operations: 1,
  counters: 2,
  operationCredits: 5,
  remaining: 1,
  credits: 6,
};

it.each([
  { cash: 6, supported: true },
  { cash: 5, supported: true },
  { cash: 4, supported: true },
  { cash: 5, supported: false },
  { cash: 4, supported: false },
])(
  "compares the same copies before and after the last credit (cash $cash, operation $supported)",
  ({ cash, supported }) => {
    const start = position(cash, supported);
    const credit = read(start, "corp", "gain_credit");
    const free = cash + 1;
    const faster = supported && free >= 6;
    const first = diagnose(start, "Maestro", golden);
    const comparison = first.summary.probe.search!.strategicChoice!;
    const rows = validateCompetitionPriceReceipt(comparison).rows!;
    const row = (action: string) =>
      rows.find((r) => comparison.bindings[r.index]!.action === action)!;
    const held = row(credit.actionId);
    const kind = faster ? "next" : "second";
    expect(held.hold).toMatchObject({
      window: kind,
      oneMoreCreditWindow: supported ? "next" : "second",
      advance: 3,
      required: faster ? 3 : 4,
      balance: free - (faster ? 6 : 3),
      counted: faster,
      cards: 5,
      sampled: 1,
      reach: 1,
      access: 1 / 5,
    });
    expect(held.hold!.acceleration).toEqual(faster ? acceleration : undefined);
    const facts =
      comparison.options[held.index]!.outlook!.after.horizon!.scoring!;
    expect(facts.status).toBe("known");
    if (facts.status !== "known") throw Error(facts.reason);
    expect(facts.free).toBe(free);
    expect(facts.held).toHaveLength(3);
    for (const plan of facts.held)
      expect(plan).toMatchObject({
        placement: "from_hq",
        kind,
        advance: 3,
        effort: held.hold!.required,
        ...(faster ? { acceleration } : {}),
      });

    // A second copy can remain in HQ after installation. Read the bound
    // fort schedule, not the best remaining HQ opportunity in that row.
    const copies = start.corp.hq.filter(
      (id) => start.cardInstances[id]!.definitionId === 413,
    );
    expect(copies).toHaveLength(2);
    for (const id of copies) {
      const install = read(start, "corp", "install_card", id, "new_remote");
      const fort = row(install.actionId);
      expect(fort.schedule).toMatchObject({
        kind: "next",
        advance: 3,
        effort: 3,
        free: cash,
        access: 1,
      });
      expect(held.total > fort.total).toBe(faster);

      // The separate last-click comparison has only one agenda at a time.
      // Its reference ends at the same Runner window as the free comparison.
      const forecast = createCorpTurnForecast(start, true);
      const project = {
        input: first.input,
        agenda: id,
        target: "new_remote" as const,
        maximum: { numerator: 0, denominator: 1 },
      };
      const direct = compareFinalAgendaPlans(
        project,
        [
          {
            index: 0,
            end: forecast.start(credit.actionId),
            project: undefined,
          },
          { index: 1, end: forecast.start(install.actionId), project },
        ],
        0,
        0.5,
        true,
        true,
        true,
      );
      expect(direct.rows?.[0]?.hold).toMatchObject({
        window: kind,
        required: held.hold!.required,
        balance: held.hold!.balance,
        access: 1 / 5,
      });
      expect(direct.rows?.[1]?.schedule).toMatchObject({
        kind: "next",
        free: cash,
        access: 1,
      });
    }
    if (faster) {
      expect(first.summary.choice).toBe(credit.actionId);
      expect(first.state.corp.hq).toEqual(start.corp.hq);
    } else {
      const chosen = first.summary.legal.find(
        (a) => a.id === first.summary.choice,
      )!;
      expect(chosen.type).toBe("install_card");
      expect(copies).toContain(chosen.source);
    }
  },
);

it.each([false, true])(
  "executes the six-credit route through the actual allocation (reverse %s)",
  (reverse) => {
    const start = position(5, true);
    releaseAiMatchRuntime(start.matchId);
    try {
      const decide = (s: GameState) =>
        diagnose(s, "Maestro", golden, true, true, reverse);
      const first = decide(start);
      expect(first.summary.choice).toBe(
        read(start, "corp", "gain_credit").actionId,
      );
      const turn = nextTurn(first.state);
      expect(turn.corp).toMatchObject({ credits: 6, clicks: 3 });
      const installed = decide(turn);
      const agenda = installed.state.corp.servers.find((s) => s.id === "r1")!
        .root[0]!;
      expect(start.corp.hq).toContain(agenda);
      expect(start.cardInstances[agenda]!.definitionId).toBe(413);
      expect(installed.summary.owner).toBe("corp.score_agenda");
      expect(installed.state.corp).toMatchObject({ credits: 6, clicks: 2 });

      const paid = decide(installed.state);
      const source = start.corp.hq.find(
        (id) => start.cardInstances[id]!.definitionId === 516,
      )!;
      expect(paid.summary.choice).toBe(
        read(installed.state, "corp", "play_operation", source).actionId,
      );
      expect(paid.state.corp).toMatchObject({ credits: 1, clicks: 1 });
      expect(actions(paid.state, "corp", "advance_card")).toHaveLength(0);
      const placed = choosePlacement(paid.state);
      expect(placed.cardInstances[agenda]!.advancementCounters).toBe(2);
      expect(placed.corp).toMatchObject({ credits: 1, clicks: 1 });
      const advanced = decide(placed);
      expect(advanced.summary.choice).toBe(
        read(placed, "corp", "advance_card", agenda).actionId,
      );
      expect(advanced.state.corp).toMatchObject({ credits: 0, clicks: 0 });
      const scored = decide(advanced.state);
      expect(scored.summary.choice).toBe(
        read(advanced.state, "corp", "score_agenda", agenda).actionId,
      );
      expect(scored.state.corp.scoreArea).toEqual([agenda]);
      expect(scored.state.turnSerial).toBe(turn.turnSerial);
      verifyReplay(start, scored.state);
    } finally {
      releaseAiMatchRuntime(start.matchId);
    }
  },
);

it("does not borrow a hidden operation from R&D or alter Oldboy's recommendation", () => {
  const opening = position(6, true);
  const old = diagnose(opening, "Oldboy", golden);
  expect(old.summary.choice).toBe(
    read(opening, "corp", "play_operation", opening.corp.hq[2]!).actionId,
  );
  const compare = (draw: number) => {
    const start = position(5, false, draw);
    const { summary } = diagnose(start, "Maestro", golden);
    const choice = summary.probe.search!.strategicChoice!;
    const rows = validateCompetitionPriceReceipt(choice).rows!;
    return {
      choice: summary.choice,
      random: summary.after.randomCounter,
      rows: rows.map((r) => [r.total, r.hold]),
    };
  };
  expect(compare(516)).toEqual(compare(477));
});

it.each([5, 6])(
  "checks the same agenda in both locations with %i credits after handover",
  (cash) => {
    const start = position(cash, true);
    const agenda = start.corp.hq[0]!;
    const operation = start.corp.hq[3]!;
    const install = (s: GameState) =>
      play(s, read(s, "corp", "install_card", agenda, "new_remote"));
    const advance = (s: GameState) =>
      play(s, read(s, "corp", "advance_card", agenda));
    const score = (s: GameState) =>
      play(s, read(s, "corp", "score_agenda", agenda));

    // Control both lines. Forgo the last action on the HQ branch so that
    // both branches have exactly the same cash on the next Corp turn.
    let fort = nextTurn(install(start));
    expect(fort.corp.credits).toBe(cash);
    for (let i = 0; i < 3; i++) fort = advance(fort);
    const scored = score(fort);
    expect(scored.corp.scoreArea).toEqual([agenda]);
    expect(scored.corp.credits).toBe(cash - 3);
    verifyReplay(start, scored);

    const held = install(nextTurn(start));
    expect(held.corp.credits).toBe(cash);
    const paid = play(held, read(held, "corp", "play_operation", operation));
    const option = paid.pendingChoice!.options.find(
      (o) => o.value === agenda + ":2",
    )!;
    const placed = applyChoice(paid, "corp", option.id);
    expect(placed.cardInstances[agenda]!.advancementCounters).toBe(2);
    expect(placed.corp).toMatchObject({ credits: cash - 5, clicks: 1 });
    if (cash === 5) {
      expect(actions(placed, "corp", "advance_card", agenda)).toHaveLength(0);
      const funded = play(placed, read(placed, "corp", "gain_credit"));
      expect(actions(funded, "corp", "advance_card", agenda)).toHaveLength(0);
      expect(actions(funded, "corp", "score_agenda", agenda)).toHaveLength(0);
      verifyReplay(start, funded);
    } else {
      const completed = score(advance(placed));
      expect(completed.corp.scoreArea).toEqual([agenda]);
      expect(completed.corp.credits).toBe(0);
      verifyReplay(start, completed);
    }
  },
);
