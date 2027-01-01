import { lastCorpTurnScoring } from "./recent-corp-agenda-score";
import { expect, it } from "vitest";
import {
  applyAction,
  getLegalActions,
  getPlayerView,
  hashState,
  replayEvents,
  validateGameState,
} from "../index";
import { agendaPoints } from "../game/win-conditions";
import { applyChoice, scoreCorpAgendaForTest } from "../test-fixtures/mechanic-smoke-fixtures";

import {
  hollowVictory,
  boltHole,
  hostileTakeover,
  researchTechnology,
  projectBabylon,
  prepareHiddenScore as installHidden,
  scoreWithHidden as score,
} from "../../../../tests/cards/negotiated-exchange/score-interrupt-fixture";

it("keeps the points while canceling Hostile Takeover's printed score effects, with public trash and replay", () => {
  const f = installHidden(hollowVictory, hostileTakeover);
  expect(f.state.cardInstances[f.source]!.faceup).toBe(false);
  expect(f.state.corp.scoreArea).not.toContain(f.agenda);
  const insufficient = structuredClone(f.state);
  insufficient.cardInstances[f.agenda]!.advancementCounters = 0;
  expect(getLegalActions(insufficient, "corp").some((a) => a.type === "score_agenda" && a.payload?.cardId === f.agenda)).toBe(false);
  expect(insufficient.corp.scoreArea).not.toContain(f.agenda);
  expect(agendaPoints(insufficient, "corp")).toBe(agendaPoints(f.state, "corp"));
  const offered = score(f.state, f.agenda);
  expect(offered.corp.scoreArea).toContain(f.agenda);
  expect(offered.cardInstances[f.agenda]?.zone).toEqual({ side: "corp", zone: "scoreArea" });
  expect(agendaPoints(offered, "corp")).toBe(agendaPoints(f.state, "corp") + 1);
  expect(offered.corp.credits).toBe(f.state.corp.credits);
  expect(offered.pendingChoice?.side).toBe("runner");
  const result = applyChoice(offered, "runner", `interrupt:${f.source}`);
  const pass = applyChoice(offered, "runner", "pass");
  expect(pass.corp.credits).toBeGreaterThan(result.corp.credits);
  expect(result.corp.credits).toBe(f.state.corp.credits);
  expect(result.corp.badPublicity).toBe(f.state.corp.badPublicity);
  expect(result.runner.credits).toBe(0);
  expect(result.runner.heap).toContain(f.source);
  expect(result.cardInstances[f.source]!.faceup).toBe(true);
  expect(agendaPoints(result, "corp")).toBe(agendaPoints(pass, "corp"));
  expect(agendaPoints(result, "corp")).toBe(agendaPoints(f.state, "corp") + 1);
  expect(result.corp.scoreArea).toContain(f.agenda);
  expect(result.runner.rig.resources).not.toContain(f.source);
  expect(result.cardInstances[f.source]?.zone).toEqual({ side: "runner", zone: "heap" });
  expect(
    getPlayerView(result, "corp").publicEvents.at(-1)?.publicPayload
      .resolvedEffects,
  ).toContainEqual(
    expect.objectContaining({
      kind: "prevent_scored_agenda_bonus",
      sourceDefinitionId: hollowVictory,
      targetCardDefinitionId: hostileTakeover,
      amount: 6,
    }),
  );
  expect(validateGameState(result).ok).toBe(true);
  expect(
    replayEvents(f.state, result.eventLog.slice(f.state.eventLog.length))
      .actualFinalStateHash,
  ).toBe(hashState(result));
});

it("quotes the full score payout for the Runner response, including previously scored points", () => {
  const f = installHidden(hollowVictory, 688);
  scoreCorpAgendaForTest(f.state, 588);
  const offered = score(f.state, f.agenda);
  const choice = offered.pendingChoice?.options.find(o => o.id === "interrupt:" + f.source);
  expect(choice?.metadata?.creditAmount).toBe(6);
  expect(applyChoice(offered, "runner", "pass").corp.credits).toBe(f.state.corp.credits + 6);
  expect(applyChoice(offered, "runner", "interrupt:" + f.source).corp.credits).toBe(f.state.corp.credits);
});

it("cancels the extra points from Project Babylon before comparing the victory threshold", () => {
  const f = installHidden(hollowVictory, projectBabylon);
  f.state.corpBonusAgendaPoints = f.state.agendaPointsToWin - 3;
  const offered = score(f.state, f.agenda);
  expect(offered.winner ?? null).toBeNull();
  const pay = applyChoice(offered, "runner", `interrupt:${f.source}`);
  const pass = applyChoice(offered, "runner", "pass");
  expect(agendaPoints(pass, "corp")).toBeGreaterThan(agendaPoints(pay, "corp"));
  for (const result of [pay, pass]) {
    const nextTurn = { ...result, turnSerial: (result.turnSerial ?? 0) + 1 };
    expect(lastCorpTurnScoring(nextTurn).points).toBe(
      agendaPoints(result, "corp") - agendaPoints(f.state, "corp"),
    );
  }
  expect(pass.winner).toBe("corp");
  expect(pay.winner ?? null).toBeNull();
  expect(pass.phase).toBe("game_over");
  expect(pass.gameEndReason).toBe("agenda_points");
  expect(pay.phase).not.toBe("game_over");
});

it("creates no Corp draw choice after prevention but restores it on pass", () => {
  const f = installHidden(hollowVictory, researchTechnology);
  const offered = score(f.state, f.agenda);
  expect(
    applyChoice(offered, "runner", `interrupt:${f.source}`).pendingChoice,
  ).toBeUndefined();
  const restored = applyChoice(offered, "runner", "pass");
  expect(restored.pendingChoice?.side).toBe("corp");
  expect(restored.pendingChoice?.source).toContain("scored_agenda.score_draw:");
  const drawn = applyChoice(restored, "corp", "draw_1");
  expect(drawn.corp.hq).toHaveLength(restored.corp.hq.length + 1);
});

it("offers the same public timing for another Hidden resource and no paid action below six", () => {
  const real = installHidden(hollowVictory, hostileTakeover);
  const control = installHidden(boltHole, hostileTakeover);
  for (const f of [real, control]) {
    const offered = score(f.state, f.agenda);
    expect(offered.pendingChoice?.side).toBe("runner");
    const publicView = JSON.stringify(getPlayerView(offered, "corp"));
    expect(publicView).not.toContain("Hollow Victory");
    expect(publicView).not.toContain("interrupt:");
  }
  expect(
    score(control.state, control.agenda).pendingChoice?.options.map(
      (o) => o.id,
    ),
  ).toEqual(["pass"]);
  const broke = installHidden(hollowVictory, hostileTakeover, 5);
  expect(score(broke.state, broke.agenda).pendingChoice).toBeUndefined();
});

it("does not prevent an otherwise winning printed agenda point", () => {
  const f = installHidden(hollowVictory, hostileTakeover);
  f.state.corpBonusAgendaPoints = f.state.agendaPointsToWin - 1;
  const offered = score(f.state, f.agenda);
  const prevented = applyChoice(offered, "runner", `interrupt:${f.source}`);
  expect(prevented.winner).toBe("corp");
  expect(agendaPoints(prevented, "corp")).toBe(f.state.agendaPointsToWin);
  expect(prevented.corp.credits).toBe(f.state.corp.credits);
  expect(prevented.pendingChoice).toBeUndefined();
});

it("revalidates the bound source and no longer payable credit cost", () => {
  const f = installHidden(hollowVictory, hostileTakeover);
  for (const stale of ["source", "credits"] as const) {
    const offered = score(f.state, f.agenda);
    const action = getLegalActions(offered, "runner").find(
      (a) => a.type === "resolve_choice",
    )!;
    if (stale === "source") offered.cardInstances[f.source]!.faceup = true;
    else offered.runner.credits = 5;
    const before = hashState(offered);
    const attempted = applyAction(offered, {
      matchId: offered.matchId,
      clientKnownStateVersion: offered.stateVersion,
      actionId: action.actionId,
      side: "runner",
      selectedChoices: {
        choiceId: offered.pendingChoice!.choiceId,
        selectedOptionIds: [`interrupt:${f.source}`],
      },
    });
    expect(attempted.ok).toBe(false);
    expect(hashState(offered)).toBe(before);
  }
});
