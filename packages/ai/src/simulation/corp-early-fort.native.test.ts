import {
  applyAction,
  createGameAfterSetup,
  createCorpTurnForecast,
  getLegalActions,
  hashState,
  replayEvents,
  validateGameState,
} from "@netgrid/engine";
import { buildEngineDeck } from "@netgrid/decks";
import type { GameState, LegalAction } from "@netgrid/shared";
import { expect, it } from "vitest";
import { chooseAiAction } from "../ai-runtime-public-entrypoints";
import { RealEngineFixtureBuilder } from "../evaluation/real-engine-fixture-builder";
import type { CorpAgendaProbe } from "../plans/corp-agenda-probe";
import { buildAiDecisionInput } from "../runtime/ai-decision-input";
import { releaseAiMatchRuntime } from "../runtime/match-runtime-memory";
import { simulationEngineRuntimeOptions } from "./engine-selection";
import { standardSnapshot } from "./rd-express.test-support";
import { assertAiInputIsSideSafe } from "./side-safe-input";

import { prepareCorpDeck } from "../simulation";
import type { CorpRankingProbe } from "../runtime/corp-ranking-probe";
import { projectCorpPosition } from "./corp-position-features";
import { createCorpStrategyRecorder } from "./corp-strategy-recorder";
import { preparePlanCompetition } from "./corp-plan-competition";
import { projectedPlanCheck } from "./corp-projected-plan-check";
import { requireCorpDomain } from "./corp-ice-competition";

function play(s: GameState, action: LegalAction) {
  expect(action.expiresAtStateVersion).toBe(s.stateVersion);
  expect(
    getLegalActions(s, action.side).some((a) => a.actionId === action.actionId),
  ).toBe(true);
  const r = applyAction(s, {
    matchId: s.matchId,
    side: action.side,
    actionId: action.actionId,
    clientKnownStateVersion: s.stateVersion,
  });
  if (!r.ok) throw Error(r.error.message);
  expect(r.state.stateVersion).toBe(s.stateVersion + 1);
  expect(r.event.stateHashAfter).toBe(hashState(r.state));
  expect(validateGameState(r.state).ok).toBe(true);
  return r.state;
}

function position(credits: number) {
  const snapshot = standardSnapshot("standard_corp_ivory_bastion");
  const runner = standardSnapshot("standard_runner_rd_express");
  const initial = createGameAfterSetup({
    seed: "corp-opening-lock-diagnostic",
    rulesFormatId: "unlimited",
    corpDeck: buildEngineDeck(snapshot),
    runnerDeck: buildEngineDeck(runner),
  });
  const s = play(
    initial,
    getLegalActions(initial, "corp").find((a) => a.type === "mandatory_draw")!,
  );
  RealEngineFixtureBuilder.forState(s)
    .withCorpHqSize(0)
    .withCorpCardInHq(444)
    .withRezzedCorpIceOnServer("hq", 449)
    .withRezzedCorpIceOnServer("rd", 491)
    .withRezzedCorpIceOnServer("archives", 450)
    .withCorpCredits(credits)
    .withRunnerCredits(5);
  s.corp.clicks = 1;
  expect(validateGameState(s).ok).toBe(true);
  return { s, snapshot };
}

function observe(
  { s, snapshot }: ReturnType<typeof position>,
  earlyFort: boolean,
) {
  releaseAiMatchRuntime(s.matchId);
  try {
    const ranking: CorpRankingProbe = {};
    const input = buildAiDecisionInput(s, "corp", {
      difficulty: "hard",
      ownDeckSnapshot: snapshot,
      corpRankingProbe: ranking,
      actionNumber: 1,
      decisionId: "opening-prebuild:1",
    });
    expect(assertAiInputIsSideSafe(input)).toBe(true);
    expect(input.playerView.own.gripOrHq.map((c) => c.definitionId)).toEqual([
      444,
    ]);
    const probe: CorpAgendaProbe = {};
    const recorder = createCorpStrategyRecorder(
      prepareCorpDeck(snapshot, "unlimited"),
    );
    const request = recorder.beforeChoice(
      input,
      ranking,
      { probe, features: projectCorpPosition(input) },
      preparePlanCompetition(
        createCorpTurnForecast(s, true),
        projectedPlanCheck(s, input, snapshot, false),
        {
          mode: "plan_competition",
          ...(earlyFort ? { earlyFort: true as const } : {}),
        },
      ),
    )!;
    const decision = chooseAiAction(input, {
      ...simulationEngineRuntimeOptions(s),
      corpAgendaProbe: probe,
      corpStrategyRequest: request,
    });
    const domain = requireCorpDomain(probe.strategy!);
    const choice = domain.search.strategicChoice!;
    const action = input.legalActions.find(
      (a) => a.actionId === decision.actionId,
    )!;
    expect(choice.bindings[choice.selected]!.action).toBe(action.actionId);
    const end = play(s, action);
    expect(
      replayEvents(s, end.eventLog.slice(s.eventLog.length)),
    ).toMatchObject({
      ok: true,
      actualFinalStateHash: hashState(end),
    });
    return { action, choice, domain };
  } finally {
    releaseAiMatchRuntime(s.matchId);
  }
}

it.each([10, 3])(
  "checks an early remote against the money click with %i credits",
  (credits) => {
    const fixture = position(credits);
    const closed = observe(fixture, false);
    const open = observe(fixture, true);
    expect(closed.domain.sites.gate).toBe("opening");
    expect(closed.action.type).toBe("gain_credit");
    expect(closed.choice.options.some((o) => o.role === "remote")).toBe(false);
    const c = open.choice;
    expect(c.iceSupply?.remote).toMatchObject({
      timing: "prebuild",
      actions: 1,
    });
    const fort = c.options.findIndex((o) => o.role === "remote");
    if (credits === 3) {
      expect(c.rejected.map((r) => r.reason)).toContain("early_fort_unfunded");
      expect(fort).toBe(-1);
      expect(open.action.type).toBe("gain_credit");
    } else {
      expect(fort).toBeGreaterThanOrEqual(0);
      expect(c.bindings[fort]).toMatchObject({
        priority: "P6",
        additionalDefense: true,
        alternativeSite: true,
      });
      expect(c.options[fort]).toMatchObject({
        provider: "defense",
        site: "new",
        installation: { rez: 4, shortfall: 0 },
      });
      expect(c.competition?.reason).toBe("tie");
      expect(c.competition?.leaders).toContain(fort);
      expect(c.competition?.leaders).toContain(c.reference);
    }
    expect(c.options[c.reference]!.role).toBe("economy");
    expect(c.selected).toBe(c.reference);

    // Control the approach separately, without treating it as the free decision.
    const { s } = fixture;
    const legal = getLegalActions(s, "corp").find(
      (a) =>
        a.type === "install_card" &&
        a.payload?.serverId === "new_remote" &&
        a.payload.placement === "ice",
    )!;
    const early = play(s, legal);
    const runner = play(
      early,
      getLegalActions(early, "corp").find((a) => a.type === "end_turn")!,
    );
    const run = play(
      runner,
      getLegalActions(runner, "runner").find(
        (a) => a.type === "start_run" && a.payload?.serverId === "r1",
      )!,
    );
    const rez = getLegalActions(run, "corp").find(
      (a) => a.type === "rez_ice" && a.source === legal.source,
    );
    expect(Boolean(rez)).toBe(credits >= 4);
    const end = rez ? play(run, rez) : run;
    expect(end.corp.credits).toBe(credits - (rez ? 4 : 0));
    expect(
      replayEvents(s, end.eventLog.slice(s.eventLog.length)),
    ).toMatchObject({
      ok: true,
      actualFinalStateHash: hashState(end),
    });
  },
  60000,
);
