import { buildEngineDeck } from "@netgrid/decks";
import {
  applyAction,
  createGameAfterSetup,
  validateGameState,
} from "@netgrid/engine";
import { expect, it } from "vitest";
import { RealEngineFixtureBuilder } from "../evaluation/real-engine-fixture-builder";
import { beginCorpDevelopmentTurn } from "../../../engine/src/mechanics/corp-development";
import { removeFromAllZones } from "../../../engine/src/game/state/zone-mutation";
import { releaseAiMatchRuntime } from "../runtime/match-runtime-memory";
import { scorePreparation } from "../corp/score/score-preparation";
import { buildAiDecisionInput } from "../runtime/ai-decision-input";
import {
  diagnose,
  runner,
  standardSnapshot,
  passRunnerAndDraw,
  breakRdLayer,
} from "./meister-money-clicks.test-support";
import { play, read, verifyReplay } from "./corp-fort.test-support";
import { isMaestroWindow } from "../runtime/maestro";
import { chooseAiAction } from "../ai-runtime-public-entrypoints";
import { simulationEngineRuntimeOptions } from "./engine-selection";
import { validateCompetitionPriceReceipt } from "./corp-plan-comparison-explanation";

const deck = standardSnapshot("standard_corp_neon_escrow");
function position(clicks: number, cash: number) {
  let s = createGameAfterSetup({
    matchId: "meister-neon-" + clicks + "-" + cash,
    rulesFormatId: "unlimited",
    seed: "meister-neon",
    corpDeck: buildEngineDeck(deck),
    runnerDeck: buildEngineDeck(runner),
  });
  releaseAiMatchRuntime(s.matchId);
  s.traceRulesProfile = "modern_open";
  s = play(s, read(s, "corp", "mandatory_draw"));
  s.turnSerial = 20;
  s.turnActionsSpent = 3 - clicks;
  s.corp.clicks = clicks;
  const b = RealEngineFixtureBuilder.forState(s)
    .withCorpHqSize(0)
    .withCorpCredits(cash)
    .withRunnerCredits(13);
  beginCorpDevelopmentTurn(s);
  return { s, b };
}
function input(s: ReturnType<typeof position>["s"]) {
  expect(validateGameState(s)).toMatchObject({ ok: true });
  return buildAiDecisionInput(s, "corp", {
    difficulty: "hard",
    profileId: "corp-maestro-v0.1-hard",
    ownDeckSnapshot: deck,
    actionNumber: s.stateVersion,
    decisionId: s.matchId + ":" + s.stateVersion + ":corp",
  });
}

it.each([524, 559])(
  "prepares %i before the draw and converts the new agenda before a run",
  (tool) => {
    const { s, b } = position(tool === 524 ? 1 : 3, 23);
    b.withCorpCardInHq(tool)
      .withRezzedCorpIceOnServer("r1", 464)
      .withRezzedCorpIceOnServer("rd", 457);
    if (tool === 559) b.withCorpCardInHq(521);
    const agenda = s.corp.rd.find(
      (id) => s.cardInstances[id]!.definitionId === 406,
    )!;
    s.corp.rd = [agenda, ...s.corp.rd.filter((id) => id !== agenda)];
    const source = s.corp.hq.find(
      (id) => s.cardInstances[id]!.definitionId === tool,
    )!;
    const first = diagnose(s, "Maestro", deck, true, true);
    expect(first.summary.choice).toBe(
      read(s, "corp", "install_card", source, "r1").actionId,
    );
    const c = first.summary.probe.search!.strategicChoice!;
    const receipt = validateCompetitionPriceReceipt(c);
    if (tool === 524)
      expect(
        receipt.rows!.find((r) => r.index === c.selected)?.scoreSetup?.value,
      ).toBeGreaterThan(0);
    else expect(first.summary.owner).toBe("corp.score_agenda");
    let t = first.state;
    if (tool === 559)
      for (let j = 1; j <= 2; j++) {
        const step = diagnose(t, "Maestro", deck, true, true);
        expect(step.summary.owner).toBe("corp.score_agenda");
        expect(step.state.cardInstances[source]!.advancementCounters).toBe(j);
        t = step.state;
      }
    expect(t.corp.clicks).toBe(0);
    t = passRunnerAndDraw(play(t, read(t, "corp", "end_turn")));
    expect(t.corp.hq).toContain(agenda);
    for (let n = 0; n < 9 && !t.corp.scoreArea.includes(agenda); n++) {
      const v = input(t);
      if (isMaestroWindow(v)) {
        t = diagnose(t, "Maestro", deck, true, true).state;
        continue;
      }
      const d = chooseAiAction(v, simulationEngineRuntimeOptions(t, "corp"));
      expect(d.fallbackUsed || d.timeoutUsed).toBe(false);
      const action = v.legalActions.find((a) => a.actionId === d.actionId)!;
      expect(action.type).not.toBe("end_turn");
      const result = applyAction(t, {
        matchId: t.matchId,
        side: "corp",
        actionId: action.actionId,
        clientKnownStateVersion: t.stateVersion,
        ...(d.selectedChoices ? { selectedChoices: d.selectedChoices } : {}),
      });
      if (!result.ok) throw Error(JSON.stringify(result.error));
      t = result.state;
    }
    expect(t.corp.scoreArea).toContain(agenda);
    verifyReplay(s, t);
  },
);

it("retains a funded transfer through the last click instead of cashing it out", () => {
  const { s, b } = position(1, 12);
  b.withCorpCardInHq(66)
    .withCorpCardInHq(517)
    .withRezzedCorpIceOnServer("hq", 449)
    .withRezzedCorpIceOnServer("rd", 464)
    .withRezzedCorpIceOnServer("r1", 456)
    .withRezzedCorpIceOnServer("r1", 450)
    .withCorpRemoteRoot("r2", 559, 2)
    .withRezzedCorpIceOnServer("r2", 456)
    .withRunnerProgramInstalled(141)
    .withRunnerProgramInstalled(226)
    .withRunnerProgramInstalled(283);
  s.runner.memoryUsed = 3;
  s.cardInstances[
    s.runner.rig.programs.find(
      (id) => s.cardInstances[id]!.definitionId === 283,
    )!
  ]!.counters = { bit: 2 };
  const bank = input(s).playerView.servers.find((site) => site.id === "r2")!
    .root[0]!.instanceId;
  let t = s;
  for (let n = 0; n < 4 && t.activeSide === "corp"; n++) {
    t = diagnose(t, "Maestro", deck, true, true).state;
    expect(t.cardInstances[bank]!.advancementCounters).toBe(2);
  }
  expect(t.activeSide).toBe("runner");
  expect(t.corp.hq).toContain(
    s.corp.hq.find((id) => s.cardInstances[id]!.definitionId === 66),
  );
  verifyReplay(s, t);
});

it("respects funding, the target and the next turn's action budget", () => {
  const { s, b } = position(1, 6);
  b.withCorpCardInHq(524).withRezzedCorpIceOnServer("r1", 464);
  expect(scorePreparation(input(s))?.size).toBe(1);
  b.withCorpCredits(5);
  expect(scorePreparation(input(s))?.size ?? 0).toBe(0);
  b.withCorpCredits(6);
  const unavailable = input(s);
  unavailable.playerView.own.corpFutureFlexibleClicks = [2, 3];
  expect(scorePreparation(unavailable)?.size ?? 0).toBe(0);
  const other = input(s);
  other.profileId = "corp-ai-v0.9-hard";
  expect(scorePreparation(other)).toBeUndefined();
});

it.each([false, true])(
  "rechecks the same fort when both breakers are visible (%s)",
  (equipped) => {
    const { s, b } = position(3, 13);
    b.withCorpCardInHq(415)
      .withRezzedCorpIceOnServer("r1", 456)
      .withRezzedCorpIceOnServer("r1", 450)
      .withRezzedCorpIceOnServer("rd", 457)
      .withRezzedCorpIceOnServer("hq", 464);
    if (equipped) {
      b.withRunnerProgramInstalled(141)
        .withRunnerProgramInstalled(226)
        .withRunnerProgramInstalled(283);
      s.runner.memoryUsed = 3;
      s.cardInstances[
        s.runner.rig.programs.find(
          (id) => s.cardInstances[id]!.definitionId === 283,
        )!
      ]!.counters = { bit: 2 };
    }
    const action = read(s, "corp", "install_card", s.corp.hq[0], "r1");
    const { summary } = diagnose(s, "Maestro", deck);
    const c = summary.probe.search!.strategicChoice!;
    const row = validateCompetitionPriceReceipt(c).rows!.find(
      (r) => c.bindings[r.index]?.action === action.actionId,
    )!;
    expect(row.schedule?.cover?.kind).toBe(equipped ? "open" : "backup");
    expect(summary.choice === action.actionId).toBe(!equipped);
  },
);

it.each([5, 6, 26])(
  "reserves four credits for the next gate with %i credits",
  (cash) => {
    const { s, b } = position(0, cash);
    b.withCorpIceOnServer("rd", 464)
      .withCorpIceOnServer("rd", 473)
      .withRezzedCorpIceOnServer("rd", 457)
      .withRunnerProgramInstalled(141)
      .withRunnerProgramInstalled(226)
      .withRunnerCredits(17);
    s.runner.memoryUsed = 2;
    for (const id of s.corp.rd.filter(
      (id) => s.cardInstances[id]!.definitionId === 66,
    )) {
      removeFromAllZones(s, id);
      s.runner.scoreArea.push(id);
      Object.assign(s.cardInstances[id]!, {
        zone: { side: "runner", zone: "scoreArea" },
        faceup: true,
        rezzed: false,
      });
    }
    let t = play(s, read(s, "corp", "end_turn"));
    t = play(t, read(t, "runner", "start_run", undefined, "rd"));
    t = breakRdLayer(t, 141, 4);
    const v = input(t);
    const d = chooseAiAction(v, simulationEngineRuntimeOptions(t, "corp"));
    const head = v.legalActions.find((a) => a.actionId === d.actionId)!;
    expect(d.decisionDebug?.planFirstDecision?.selectedPlan?.moduleId).toBe(
      "corp.defend_servers",
    );
    expect(head.type).toBe(cash >= 6 ? "rez_ice" : "decline_rez");
    t = play(t, head);
    t =
      cash >= 6
        ? breakRdLayer(t, 226, 2)
        : play(t, read(t, "runner", "continue_run"));
    const inner = input(t);
    const next = chooseAiAction(
      inner,
      simulationEngineRuntimeOptions(t, "corp"),
    );
    const rez = read(t, "corp", "rez_ice");
    expect(next.actionId).toBe(rez.actionId);
    t = breakRdLayer(play(t, rez), 226, 4);
    expect(t.runner.credits).toBe(cash >= 6 ? 7 : 9);
    expect(t.corp.credits).toBe(cash >= 6 ? cash - 6 : cash - 4);
    verifyReplay(s, t);
  },
);
