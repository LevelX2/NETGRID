import {
  enterEncounterFromMovementWindow,
  passCorpApproachRezWindowIfOpen,
} from "../../../engine/src/test-fixtures/index-test-helpers";
import { assessCorpAgendaProtectionWindow } from "../corp/defense/agenda-install-risk-projection";
import {
  assessBestFundedCorpScoreProtection,
  projectCorpFundedIceInstallRoute,
} from "../runtime/corp-funded-score-protection";
import {
  assessCorpScoreProtection,
  type CorpAccessPathLedger,
} from "../runtime/corp-score-protection-assessment";
import {
  boundAgendaAccess,
  type AccessAttack,
} from "../corp/defense/agenda-access-budget";
import { appendFileSync } from "node:fs";
import {
  createGameAfterSetup,
  getLegalActions,
  validateGameState,
} from "@netgrid/engine";
import { buildEngineDeck } from "@netgrid/decks";
import { planningCardFactsByDefinitionId } from "@netgrid/cards/planning";
import standardDeckCatalog from "../../../../data/decks/standard-deck-catalog-1.0.0.json";
import type { GameState } from "@netgrid/shared";
import { expect, it } from "vitest";
import { RealEngineFixtureBuilder } from "../evaluation/real-engine-fixture-builder";
import { chooseAiAction } from "../ai-runtime-public-entrypoints";
import { buildAiDecisionInput } from "../runtime/ai-decision-input";
import { releaseAiMatchRuntime } from "../runtime/match-runtime-memory";
import { simulationEngineRuntimeOptions } from "./engine-selection";
import { assertAiInputIsSideSafe } from "./side-safe-input";
import { play, verifyReplay } from "./corp-fort.test-support";
import {
  standardSnapshot,
  corp,
  runner,
  campaignOpening,
  diagnose,
} from "./meister-money-clicks.test-support";

function meisterDStartingPosition(
  kind: "early_fort" | "last_click",
  agenda = 424,
  snapshot = corp,
) {
  let state = createGameAfterSetup({
    matchId: `meister-D-${kind}-${agenda}`,
    seed: `meister-D-${kind}`,
    rulesFormatId: "unlimited",
    corpDeck: buildEngineDeck(snapshot),
    runnerDeck: buildEngineDeck(runner),
  });
  state.traceRulesProfile = "modern_open";
  state = play(
    state,
    getLegalActions(state, "corp").find((a) => a.type === "mandatory_draw")!,
  );
  const board = RealEngineFixtureBuilder.forState(state)
    .withCorpHqSize(0)
    .withCorpCredits(kind === "early_fort" ? 5 : 3)
    .withCorpCardInHq(agenda);
  if (kind === "early_fort") {
    for (const id of [457, 477, 493, 502, 582]) board.withCorpCardInHq(id);
    board.withRunnerCredits(5);
  } else {
    for (const id of [502, 449, 582]) board.withCorpCardInHq(id);
    board
      .withCorpIceOnServer("hq", 457)
      .withRezzedCorpIceOnServer("rd", 477)
      .withRunnerCredits(12)
      .withRunnerGripSize(2);
  }
  state.corp.clicks = 3;
  expect(validateGameState(state).ok).toBe(true);
  return state;
}

it.each(["early_fort", "last_click"] as const)(
  "D compares native free opening and actual continuations for %s",
  (kind) => {
    const initial = meisterDStartingPosition(kind);
    for (const bot of ["Oldboy", "Maestro"] as const) {
      releaseAiMatchRuntime(initial.matchId);
      try {
        let state = initial;
        const applied: {
          definition: number | undefined;
          type: string;
          target: unknown;
        }[] = [];
        for (
          let i = 0;
          i < 5 &&
          state.corp.clicks > 0 &&
          state.timingPoint === "corp_action.main" &&
          !state.pendingChoice;
          i++
        ) {
          const r = diagnose(state, bot, corp, true, true);
          const action = r.summary.legal.find(
            (a) => a.id === r.summary.choice,
          )!;
          applied.push({
            definition: action.definition,
            type: action.type,
            target: action.target,
          });
          state = r.state;
        }
        verifyReplay(initial, state);
        if (bot === "Oldboy") {
          expect(applied).toEqual(
            kind === "early_fort"
              ? [
                  { definition: 457, type: "install_card", target: "hq" },
                  {
                    definition: 493,
                    type: "play_operation",
                    target: undefined,
                  },
                  { definition: 477, type: "install_card", target: "rd" },
                ]
              : [
                  {
                    definition: 502,
                    type: "play_operation",
                    target: undefined,
                  },
                  {
                    definition: 449,
                    type: "install_card",
                    target: "new_remote",
                  },
                  // Common safekeeping owner now recognizes the actual safe
                  // agenda rather than a technical root-upgrade rank.
                  { definition: 424, type: "install_card", target: "r1" },
                ],
          );
        }
        if (bot === "Maestro" && kind === "early_fort") {
          const fort = state.corp.servers.find(
            (s) =>
              s.kind === "remote" &&
              s.ice.some((id) => state.cardInstances[id]?.definitionId === 457),
          );
          expect(
            fort?.root.some(
              (id) => state.cardInstances[id]?.definitionId === 424,
            ),
          ).toBe(true);
          expect(state.corp.credits).toBe(9);
          expect(state.corp.clicks).toBe(0);
        }
        if (bot === "Maestro" && kind === "last_click") {
          expect(
            state.corp.servers.some(
              (s) =>
                s.kind === "remote" &&
                s.root.some(
                  (id) => state.cardInstances[id]?.definitionId === 424,
                ),
            ),
          ).toBe(true);
          expect(state.corp.credits).toBe(6);
        }
      } finally {
        releaseAiMatchRuntime(initial.matchId);
      }
    }
  },
);

it("compares the same funded transfer when a smaller operation precedes a larger one in HQ", () => {
  const opening = meisterDStartingPosition("early_fort");
  const reordered = structuredClone(opening);
  const hq = reordered.corp.hq;
  const smaller = hq.findIndex(
    (id) => reordered.cardInstances[id]?.definitionId === 502,
  );
  const larger = hq.findIndex(
    (id) => reordered.cardInstances[id]?.definitionId === 493,
  );
  expect(larger).toBeGreaterThanOrEqual(0);
  expect(smaller).toBeGreaterThan(larger);
  [hq[larger], hq[smaller]] = [hq[smaller]!, hq[larger]!];
  expect(validateGameState(reordered).ok).toBe(true);
  for (const initial of [opening, reordered]) {
    releaseAiMatchRuntime(initial.matchId);
    try {
      let state = initial;
      for (let click = 0; click < 3; click++)
        state = diagnose(state, "Maestro", corp, true, true).state;
      const fort = state.corp.servers.find((s) => s.kind === "remote");
      expect(
        fort?.ice.map((id) => state.cardInstances[id]?.definitionId),
      ).toEqual([457]);
      expect(
        fort?.root.map((id) => state.cardInstances[id]?.definitionId),
      ).toEqual([424]);
      expect(state.corp.credits).toBe(9);
      expect(state.corp.hq).toContain(opening.corp.hq[smaller]);
      verifyReplay(initial, state);
    } finally {
      releaseAiMatchRuntime(initial.matchId);
    }
  }
});

it("D native forced Fire Wall, agenda and income receipts remain a real route", () => {
  const initial = meisterDStartingPosition("early_fort");
  const select = (state: GameState, definition: number, target?: string) =>
    getLegalActions(state, "corp").find(
      (a) =>
        state.cardInstances[a.source]?.definitionId === definition &&
        (target === undefined
          ? a.type === "play_operation"
          : a.type === "install_card" && a.payload?.serverId === target),
    )!;
  const wall = select(initial, 457, "new_remote");
  expect(wall).toBeDefined();
  const fortified = play(initial, wall);
  const target = fortified.corp.servers.find((s) =>
    s.ice.includes(wall.source),
  )?.id;
  expect(target).toBeDefined();
  const installed = play(fortified, select(fortified, 424, target));
  const funded = play(installed, select(installed, 493));
  expect(funded.corp.credits).toBe(9);
  expect(funded.corp.clicks).toBe(0);
  verifyReplay(initial, funded);
});

it.each([3, 4, 5])(
  "D checks actual last-click %i-advance quote and native hold/install alternatives",
  (requirement) => {
    const list = standardDeckCatalog.decks.find(
      (d) => d.standardDeckId === "standard_corp_ivory_bastion",
    )!.cards;
    const same = list.find(
      (c) =>
        planningCardFactsByDefinitionId(c.cardId)?.type === "agenda" &&
        planningCardFactsByDefinitionId(c.cardId)?.advancementRequirement ===
          requirement,
    );
    const replacement = same
      ? undefined
      : standardDeckCatalog.decks
          .filter((d) => d.side === "corp")
          .flatMap((d) => d.cards)
          .find((c) => {
            const f = planningCardFactsByDefinitionId(c.cardId);
            return (
              f?.type === "agenda" &&
              f.advancementRequirement === requirement &&
              list.some(
                (original) =>
                  planningCardFactsByDefinitionId(original.cardId)
                    ?.agendaPoints === f.agendaPoints,
              )
            );
          });
    const agenda = (same ?? replacement)!.cardId;
    const previous = list.find(
      (c) =>
        planningCardFactsByDefinitionId(c.cardId)?.agendaPoints ===
        planningCardFactsByDefinitionId(agenda)?.agendaPoints,
    )!;
    const snapshot = replacement
      ? standardSnapshot("standard_corp_ivory_bastion", 523, {
          from: previous.cardId,
          to: agenda,
        })
      : corp;
    const initial = meisterDStartingPosition("last_click", agenda, snapshot);
    const choose = (
      state: GameState,
      id: number,
      type: string,
      site?: string,
    ) =>
      getLegalActions(state, "corp").find(
        (a) =>
          state.cardInstances[a.source]?.definitionId === id &&
          a.type === type &&
          (site === undefined || a.payload?.serverId === site),
      )!;
    const money = play(initial, choose(initial, 502, "play_operation"));
    const fort = play(money, choose(money, 449, "install_card", "new_remote"));
    const move = choose(fort, agenda, "install_card", "r1");
    expect(
      move.payload?.agendaInstallScoreHorizonQuoteAdvancementRequirement,
    ).toBe(requirement);
    expect(
      move.payload?.agendaInstallScoreHorizonQuoteMaximumCurrentTurnAdvances,
    ).toBe(0);
    expect(
      move.payload
        ?.agendaInstallScoreHorizonQuoteNextCorpTurnGuaranteedFlexibleClicks,
    ).toBe(3);
    const installed = play(fort, move);
    expect(installed.corp.credits).toBe(6);
    const wait = play(
      fort,
      getLegalActions(fort, "corp").find((a) => a.type === "gain_credit")!,
    );
    expect(wait.corp.credits).toBe(7);
    const free = diagnose(fort, "Maestro", snapshot, true, false);
    expect(
      free.summary.probe.search?.strategicChoice?.options.some(
        (o) => o.score?.phase === "install_agenda",
      ),
    ).toBe(true);
    if (requirement === 3) {
      expect(free.state.corp.credits).toBe(7);
      expect(
        free.state.corp.hq.some(
          (id) => free.state.cardInstances[id]?.definitionId === agenda,
        ),
      ).toBe(true);
    } else {
      expect(
        free.state.corp.servers
          .find((s) => s.id === "r1")
          ?.root.some(
            (id) => free.state.cardInstances[id]?.definitionId === agenda,
          ),
      ).toBe(true);
    }
    // Native next-turn counterpart: both branches see the same mandatory
    // draw after a declared Runner pass. Record legal timing only; neither
    // assumes that the opponent will give this free window in a real match.
    const nextCorp = (s: GameState) => {
      let next = play(
        s,
        getLegalActions(s, "corp").find((a) => a.type === "end_turn")!,
      );
      next = play(
        next,
        getLegalActions(next, "runner").find((a) => a.type === "end_turn")!,
      );
      return play(
        next,
        getLegalActions(next, "corp").find((a) => a.type === "mandatory_draw")!,
      );
    };
    let early = nextCorp(installed),
      late = nextCorp(wait);
    expect(early.corp.clicks).toBe(3);
    late = play(late, choose(late, agenda, "install_card", "r1"));
    expect(late.corp.clicks).toBe(2);
    const advance = (s: GameState, count: number) => {
      let next = s;
      for (let i = 0; i < count; i++)
        next = play(
          next,
          getLegalActions(next, "corp").find(
            (a) => a.type === "advance_card" && a.source === move.source,
          )!,
        );
      return next;
    };
    early = advance(early, 3);
    late = advance(late, 2);
    expect(early.cardInstances[move.source]?.advancementCounters).toBe(3);
    expect(late.cardInstances[move.source]?.advancementCounters).toBe(2);
    expect(
      getLegalActions(early, "corp").some(
        (a) => a.type === "score_agenda" && a.source === move.source,
      ),
    ).toBe(requirement === 3);
    expect(
      getLegalActions(late, "corp").some(
        (a) => a.type === "score_agenda" && a.source === move.source,
      ),
    ).toBe(false);
    verifyReplay(initial, early);
    verifyReplay(initial, late);
    verifyReplay(fort, free.state);
  },
);

it("D does not displace HQ protection by transferring only one of two held agendas", () => {
  const initial = meisterDStartingPosition("early_fort");
  RealEngineFixtureBuilder.forState(initial).withCorpCardInHq(405);
  const choice = diagnose(initial, "Maestro", corp, true, false);
  expect(choice.summary.probe.search?.strategicChoice?.hqTransfer).not.toBe(
    true,
  );
  expect(
    choice.state.corp.servers.find((s) => s.id === "hq" || s.id === "rd")?.ice
      .length === 1 ||
      choice.state.corp.servers.find((s) => s.id === "rd")?.ice.length === 1,
  ).toBe(true);
  verifyReplay(initial, choice.state);
});

it.each([
  { breaker: 233, cash: 1, effect: "satisfied", rez: 1 },
  { breaker: 233, cash: 2, effect: "progress", rez: 1 },
  { breaker: 141, cash: 1, effect: "no_progress", rez: 0 },
])(
  "binds the Tesseract fee to the funded ICE install and rez choice %j",
  ({ breaker, cash, effect, rez }) => {
    const opening = campaignOpening(
      breaker === 233
        ? standardSnapshot("standard_runner_rd_express", 233)
        : runner,
    );
    RealEngineFixtureBuilder.forState(opening)
      .withCorpHqSize(0)
      .withCorpCardInHq(424)
      .withCorpCardInHq(449)
      .withCorpCardInHq(582)
      .withRunnerProgramInstalled(breaker)
      .withRunnerCredits(cash);
    const install = getLegalActions(opening, "corp").find(
      (a) =>
        a.type === "install_card" &&
        a.payload?.placement === "root" &&
        a.payload?.serverId === "hq" &&
        opening.cardInstances[a.source]?.definitionId === 582,
    )!;
    const built = play(opening, install);
    const active = play(
      built,
      getLegalActions(built, "corp").find(
        (a) => a.type === "rez_card" && a.source === install.source,
      )!,
    );
    const input = buildAiDecisionInput(active, "corp", {
      difficulty: "hard",
      ownDeckSnapshot: corp,
    });
    const { own, opponent, servers, stateVersion } = input.playerView;
    const hq = servers.find((site) => site.id === "hq")!;
    const action = input.legalActions.find(
      (a) =>
        a.type === "install_card" &&
        a.payload?.placement === "ice" &&
        a.payload?.serverId === "hq",
    )!;
    const scoreReserve = { creditBreakdown: [], hardClickReserve: 0 };
    const threshold = { numerator: 0, denominator: 1 };
    const baseline = assessBestFundedCorpScoreProtection({
      serverIce: hq.ice,
      serverRoot: hq.root,
      runnerRig: opponent.rig!,
      runnerCredits: cash,
      targetServerId: "hq",
      observedAtStateVersion: stateVersion,
      availableCorpCredits: own.credits,
      availableCorpClicks: own.clicks,
      availableCorpAgendaPoints: own.agendaPoints,
      scoreReserve,
      maximumRunnerAccessSuccessProbability: threshold,
    });
    const route = projectCorpFundedIceInstallRoute({
      action,
      currentStateVersion: stateVersion,
      currentCorpCredits: own.credits,
      currentCorpClicks: own.clicks,
      currentCorpAgendaPoints: own.agendaPoints,
      visibleCorpHand: own.gripOrHq,
      currentServer: hq,
      runnerRig: opponent.rig!,
      runnerCredits: cash,
      projectedInstallCredits: 0,
      projectedInstallClicks: 1,
      need: {
        needId: "test-hq",
        parentProjectId: "test",
        targetServerId: "hq",
        observedAtStateVersion: stateVersion,
        baseline,
        scoreReserve,
        objective: {
          kind: "funded_remote_access_risk",
          maximumRunnerAccessSuccessProbability: threshold,
          policySource: "test",
        },
      },
    });
    expect(route).toMatchObject({
      knowledge: "known",
      effect,
      after: {
        totalSelectedRezCost: rez,
        protection: { protectsScore: effect === "satisfied" },
      },
    });
    const placed = play(
      active,
      getLegalActions(active, "corp").find(
        (candidate) => candidate.actionId === action.actionId,
      )!,
    );
    expect(placed.corp.credits).toBe(own.credits);
    expect(placed.corp.servers.find((site) => site.id === "hq")!.ice).toContain(
      action.source,
    );
    verifyReplay(opening, placed);
    const window = play(
      placed,
      getLegalActions(placed, "corp").find((a) => a.type === "end_turn")!,
    );
    const run = play(
      window,
      getLegalActions(window, "runner").find(
        (a) => a.type === "start_run" && a.payload?.serverId === "hq",
      )!,
    );
    for (const bot of ["Oldboy", "Maestro"] as const) {
      releaseAiMatchRuntime(run.matchId);
      const view = buildAiDecisionInput(run, "corp", {
        difficulty: "hard",
        ownDeckSnapshot: corp,
        profileId:
          bot === "Oldboy" ? "corp-ai-v0.9-hard" : "corp-maestro-v0.1-hard",
      });
      expect(assertAiInputIsSideSafe(view)).toBe(true);
      const decision = chooseAiAction(
        view,
        simulationEngineRuntimeOptions(run, "corp"),
      );
      releaseAiMatchRuntime(run.matchId);
      expect(decision.fallbackUsed || decision.timeoutUsed).toBe(false);
      const chosen = getLegalActions(run, "corp").find(
        (a) => a.actionId === decision.actionId,
      )!;
      const next = play(run, chosen);
      expect(chosen.type).toBe(rez ? "rez_ice" : "decline_rez");
      expect(next.corp.credits).toBe(run.corp.credits - rez);
      verifyReplay(opening, next);
    }
  },
);

it.each([233, 141])(
  "D checks native Tesseract activation and real paid/free breaker tax (%i)",
  (breaker) => {
    const opposing =
      breaker === 233
        ? standardSnapshot("standard_runner_rd_express", 233)
        : runner;
    let state = createGameAfterSetup({
      matchId: `meister-D-upgrade-${breaker}`,
      seed: `meister-D-upgrade-${breaker}`,
      rulesFormatId: "unlimited",
      corpDeck: buildEngineDeck(corp),
      runnerDeck: buildEngineDeck(opposing),
    });
    state = play(
      state,
      getLegalActions(state, "corp").find((a) => a.type === "mandatory_draw")!,
    );
    RealEngineFixtureBuilder.forState(state)
      .withCorpHqSize(0)
      .withCorpCardInHq(424)
      .withCorpCardInHq(582)
      .withCorpCredits(6)
      .withCorpIceOnServer("hq", 449)
      .withRunnerProgramInstalled(breaker)
      .withRunnerCredits(5);
    state.corp.clicks = 1;
    const assess = (s: GameState) => {
      const runnerWindow = play(
        s,
        getLegalActions(s, "corp").find((a) => a.type === "end_turn")!,
      );
      verifyReplay(s, runnerWindow);
      const input = buildAiDecisionInput(runnerWindow, "corp", {
        difficulty: "hard",
        ownDeckSnapshot: corp,
      });
      return assessCorpAgendaProtectionWindow(
        input,
        input.playerView,
        "hq",
        { creditBreakdown: [], hardClickReserve: 0 },
        { numerator: 0, denominator: 1 },
        0,
      );
    };
    const initial = assess(state);
    const install = getLegalActions(state, "corp").find(
      (a) =>
        a.type === "install_card" &&
        a.payload?.placement === "root" &&
        a.payload?.serverId === "hq" &&
        state.cardInstances[a.source]?.definitionId === 582,
    )!;
    const installed = play(state, install);
    expect(installed.corp.credits).toBe(6);
    const rez = getLegalActions(installed, "corp").find(
      (a) => a.type === "rez_card" && a.source === install.source,
    )!;
    expect(rez.costs.reduce((sum, c) => sum + (c.credits ?? 0), 0)).toBe(2);
    const active = play(installed, rez);
    expect(active.corp.credits).toBe(4);
    expect(active.cardInstances[install.source]?.rezzed).toBe(true);
    const after = assess(active);
    expect(initial.knowledge).toBe("known");
    expect(after.knowledge).toBe("known");
    if (initial.knowledge !== "known" || after.knowledge !== "known")
      throw Error("Native protection comparison unknown");
    const input = buildAiDecisionInput(active, "corp", {
      difficulty: "hard",
      ownDeckSnapshot: corp,
    });
    const postRez = input.playerView.servers.find((s) => s.id === "hq")!.ice[0]!
      .effectivePostRezRunQuote;
    if (!postRez?.complete) throw Error("Missing exact native post-rez quote");
    const nativeQuote = postRez.effectiveRunQuote;
    expect(
      nativeQuote.subroutines.some((s) => s.sourceDefinitionId === 582),
    ).toBe(true);
    const beforeCost =
      initial.protection.runnerCreditsRemainingOnBestAccessPath;
    const afterCost = after.protection.runnerCreditsRemainingOnBestAccessPath;
    // Mirror the same three basic preparation actions as the forecast.
    const actualRun = (s: GameState) => {
      let next = play(
        s,
        getLegalActions(s, "corp").find((a) => a.type === "end_turn")!,
      );
      for (let click = 0; click < 3; click++)
        next = play(
          next,
          getLegalActions(next, "runner").find(
            (a) => a.type === "gain_credit",
          )!,
        );
      expect(next.runner.clicks).toBe(1);
      expect(next.runner.credits).toBe(8);
      const startCredits = next.runner.credits;
      const corpStart = next.corp.credits;
      next = play(
        next,
        getLegalActions(next, "runner").find(
          (a) => a.type === "start_run" && a.payload?.serverId === "hq",
        )!,
      );
      const iceRez = getLegalActions(next, "corp").find(
        (a) => a.type === "rez_ice",
      )!;
      expect(iceRez.costs.reduce((sum, c) => sum + (c.credits ?? 0), 0)).toBe(
        1,
      );
      next = play(next, iceRez);
      next = enterEncounterFromMovementWindow(
        passCorpApproachRezWindowIfOpen(next),
      );
      for (let i = 0; i < 3 && next.run?.phase !== "encounter_ice"; i++) {
        const move = getLegalActions(next, "runner").find(
          (a) => a.type === "continue_run",
        );
        if (!move) break;
        next = enterEncounterFromMovementWindow(
          passCorpApproachRezWindowIfOpen(play(next, move)),
        );
      }
      expect(next.run?.phase).toBe("encounter_ice");
      for (let i = 0; i < 2; i++) {
        const offered = getLegalActions(next, "runner").find(
          (a) =>
            a.type === "break_subroutine" &&
            next.cardInstances[a.source]?.definitionId === breaker &&
            a.payload?.subroutineIndex === i,
        );
        if (!offered) break;
        next = play(next, offered);
      }
      const finish = getLegalActions(next, "runner").find(
        (a) =>
          a.type === "continue_run" && a.payload?.encounterWillEndRun === false,
      )!;
      expect(finish).toBeDefined();
      next = enterEncounterFromMovementWindow(play(next, finish));
      verifyReplay(s, next);
      return {
        runnerCost: startCredits - next.runner.credits,
        corpCost: corpStart - next.corp.credits,
      };
    };
    const without = actualRun(state),
      withUpgrade = actualRun(active);
    expect(withUpgrade.runnerCost - without.runnerCost).toBe(
      breaker === 233 ? 1 : 0,
    );
    expect(without.corpCost).toBe(1);
    expect(withUpgrade.corpCost + 2).toBe(3);
    expect(beforeCost).toBe(8 - without.runnerCost);
    expect(afterCost).toBe(8 - withUpgrade.runnerCost);

    // Independent two-run window. No saving clicks, same native wall quote.
    const wall = input.playerView.servers.find((site) => site.id === "hq")!
      .ice[0]!;
    const assessRun = (cash: number, ledger?: CorpAccessPathLedger) =>
      assessCorpScoreProtection(
        {
          serverIce: [
            { ...wall, rezzed: true, effectiveRunQuote: nativeQuote },
          ],
          runnerRig: input.playerView.opponent.rig!,
          runnerCredits: cash,
          runnerActionsAfterRunStart: 1,
          maximumRunnerAccessSuccessProbability: {
            numerator: 0,
            denominator: 1,
          },
        },
        ledger,
      );
    expect(assessRun(1)).toMatchObject({
      knowledge: "known",
      runnerAccessSuccessProbability: {
        numerator: breaker === 233 ? 0 : 1,
        denominator: 1,
      },
    });
    const ledger: CorpAccessPathLedger = new WeakMap();
    const route = assessRun(2, ledger);
    if (route.knowledge !== "known") throw Error(route.unknownReason);
    expect(route.runnerAccessSuccessProbability.numerator).toBe(1);
    expect(route.runnerCreditsRemainingOnBestAccessPath).toBe(
      2 - withUpgrade.runnerCost,
    );
    const paths = ledger.get(route);
    if (!paths || typeof paths === "string")
      throw Error("Missing priced access paths");
    const attack = (access: string, cost: number): AccessAttack => ({
      route: {
        entry: access,
        access,
        clicks: 1,
        count: 1,
        exposure: { expectedPoints: 1, maximumPoints: 1 },
      },
      cost,
      pointExposure: 1,
      consumed: [],
    });
    const attacks = paths.map((path) => {
      if (!path.pay) throw Error("Expected a repricable payment");
      return { ...attack("hq", 0), pay: path.pay, consumed: path.consumed };
    });
    // The second known route needs one credit, in either visit order.
    const points = (cash: number, clicks: number) =>
      boundAgendaAccess(
        [...attacks, attack("rd", 1)],
        clicks,
        cash,
        input.playerView.opponent.rig!,
      );
    expect(points(2, 2)).toMatchObject({ maximum: breaker === 233 ? 1 : 2 });
    expect(points(3, 2)).toMatchObject({ maximum: 2 });
    expect(points(3, 1)).toMatchObject({ maximum: 1 });
    if (process.env.MEISTER_AUDIT)
      appendFileSync(
        process.env.MEISTER_AUDIT,
        JSON.stringify({
          kind: "D_tesseract_native",
          breaker,
          without,
          withUpgrade,
          activationCost: 2,
          jointRezCost: 3,
          staticRemainingBefore: beforeCost,
          staticRemainingAfter: afterCost,
        }) + "\n",
      );
    const control = diagnose(state, "Maestro", corp, true, false);
    const options =
      control.summary.probe.search?.strategicChoice?.options ?? [];
    const placement = options.find(
      (o) =>
        o.defense?.phase === "install_defense_support" &&
        o.installation === null,
    );
    if (placement) expect(placement.forecast.values.defense).toBeUndefined();
    verifyReplay(state, active);
  },
);

it("D native delegated funding values two actual payouts once each, not the same readiness rank twice", () => {
  const opening = meisterDStartingPosition("early_fort");
  const wall = getLegalActions(opening, "corp").find(
    (a) =>
      a.type === "install_card" &&
      a.payload?.serverId === "hq" &&
      opening.cardInstances[a.source]?.definitionId === 457,
  )!;
  const initial = play(opening, wall);
  const choice = diagnose(initial, "Maestro", corp, true, false);
  const heads = choice.summary.probe.search?.heads ?? [];
  const gain4 = getLegalActions(initial, "corp").find(
    (a) =>
      a.type === "play_operation" &&
      initial.cardInstances[a.source]?.definitionId === 493,
  )!;
  const one = play(initial, gain4);
  const gain3 = getLegalActions(one, "corp").find(
    (a) =>
      a.type === "play_operation" &&
      one.cardInstances[a.source]?.definitionId === 502,
  )!;
  const both = play(one, gain3);
  const funding = heads.find(
    (h) => h.fundingOrder?.kind === "defense" && h.fundingOrder.gain === 4 &&
      h.economyLine?.steps[0]?.source === gain4.source,
  );
  expect(funding?.economyLine?.steps.map(step=>step.source).sort()).toEqual(
    [gain4.source,gain3.source].sort(),
  );
  expect(funding?.economyLine?.value).toBe(70);
  expect(one.corp.credits - initial.corp.credits).toBe(4);
  expect(both.corp.credits - one.corp.credits).toBe(3);
  verifyReplay(initial, both);
});

it("D early transfer remains the same with a different hidden R&D order", () => {
  const initial = meisterDStartingPosition("early_fort"),
    twin = structuredClone(initial);
  twin.corp.rd.reverse();
  const view = (state: GameState) =>
    buildAiDecisionInput(state, "corp", {
      difficulty: "hard",
      ownDeckSnapshot: corp,
    });
  expect(view(initial).playerView).toEqual(view(twin).playerView);
  expect(view(initial).legalActions).toEqual(view(twin).legalActions);
  const a = diagnose(initial, "Maestro", corp, true, false),
    b = diagnose(twin, "Maestro", corp, true, false);
  expect(a.summary.choice).toBe(b.summary.choice);
  expect(a.summary.probe.search?.strategicChoice?.competition?.rows).toEqual(
    b.summary.probe.search?.strategicChoice?.competition?.rows,
  );
  verifyReplay(initial, a.state);
  verifyReplay(twin, b.state);
});
