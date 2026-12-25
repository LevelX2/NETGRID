import { printedRez } from "../../test-fixtures/printed-card.test-support";
import { describe, it, expect } from "vitest";
import { agendaRiskFixture } from "../score/agenda-risk.native.test-support";
import { assessOpeningDefense } from "./corp-opening-defense";
import {
  simulateAiGame,
  evaluateDefenseTurn,
  type CorpDefenseInput,
} from "../../simulation";
import { classicFormatProfile, createDeckSnapshot } from "@netgrid/decks";
import { RUNTIME_CARDS } from "../../ai-hints";
import { standardSnapshot } from "../../simulation/rd-express.test-support";

function closingGame(withBreaker: boolean) {
  const game = agendaRiskFixture({
    name: "opening-defense-breaker",
    credits: 18,
    agendaCount: 1,
    iceDefinitionId: 457,
    runnerProgramId: 233,
  });
  game.installIce();
  game.perform("end_turn");
  game.perform("gain_credit", () => true, "runner");
  if (withBreaker) game.perform("install_card", () => true, "runner");
  game.perform("end_turn", () => true, "runner");
  game.perform("mandatory_draw");
  game.perform(
    "install_card",
    (a) => a.payload?.placement === "root" && a.payload.serverId === "r1",
  );
  game.perform("gain_credit");
  game.perform("gain_credit");
  return game;
}
function closing(withBreaker: boolean) {
  return closingGame(withBreaker).input();
}
function deck(id: string) {
  const d = standardSnapshot(id),
    profile = classicFormatProfile("unlimited");
  return createDeckSnapshot(
    {
      ...d,
      deckId: d.sourceDeckId,
      createdAt: "2026-12-13",
      updatedAt: "2026-12-13",
    },
    { profile, cardsById: RUNTIME_CARDS, requireAiSupported: true },
    { rulesBaselineId: profile.rulesBaselineIds[0]! },
  );
}

describe("Corp defense across the Runner window", () => {
  it("a visible breaker can make the same optional rez pointless even when the Runner starts without credits", () => {
    const stopped = assessOpeningDefense(closing(false), 3);
    const open = assessOpeningDefense(closing(true), 3);
    expect(stopped).toMatchObject({
      known: true,
      profile: {
        withoutRez: { agendaAccess: 1, rez: 0 },
        keepingScore: { agendaAccess: 0 },
      },
    });
    expect(open).toMatchObject({
      known: true,
      profile: {
        runnerCredits: 0,
        runnerClicks: 4,
        keepingScore: { agendaAccess: 1, rez: 0 },
      },
    });
  });
  it("holds the scoring money only when protection can still be afforded", () => {
    const game = closingGame(false);
    const end = game.input();
    const ice = game.state.corp.servers.find((fort) => fort.id === "r1")!.ice[0]!;
    expect(game.state.cardInstances[ice]!.definitionId).toBe(457);
    expect(game.state.cardInstances[ice]!.rezzed).toBe(false);
    const cost = printedRez(457);
    // The following controlled native continuation independently charges the
    // currently installed Fire Wall. The assessor cannot provide its own Soll.
    game.perform("end_turn");
    game.perform("start_run", (a) => a.payload?.serverId === "r1", "runner");
    const balance = game.state.corp.credits;
    const rez = game.perform("rez_ice", (a) => a.source === ice);
    expect(rez.costs).toEqual([{ credits: cost }]);
    expect(game.state.cardInstances[ice]!.rezzed).toBe(true);
    expect(game.state.corp.credits).toBe(balance - cost);
    game.perform("continue_run", () => true, "runner");
    expect(game.state.run).toBeUndefined();
    const bill = assessOpeningDefense(end, 0);
    if (!bill.known) throw Error(bill.reason);
    expect(bill.profile.defenseFirst.rez).toBe(cost);
    const cash = end.playerView.own.credits;
    expect(assessOpeningDefense(end, cash - cost)).toMatchObject({
      known: true,
      profile: { keepingScore: { rez: cost, agendaAccess: 0 } },
    });
    expect(assessOpeningDefense(end, cash - cost + 1)).toMatchObject({
      known: true,
      profile: {
        defenseFirst: { rez: cost },
        keepingScore: { rez: 0, agendaAccess: 1 },
      },
    });
    expect(assessOpeningDefense(end, cash + 1)).toMatchObject({
      known: true,
      profile: { keepingScore: null },
    });
  });
  it("requires a native closing window", () => {
    const game = agendaRiskFixture({ name: "defense-early" });
    expect(assessOpeningDefense(game.input(), 3)).toEqual({
      known: false,
      reason: "missing_closing_window",
    });
  });
  it("covers the scoring fort although the full bill exceeds cash, then confirms the complete selected plan", () => {
    const seed = "7434403ddbe04b797506eb3d924be13b";
    const inputs: CorpDefenseInput[] = [];
    const r = simulateAiGame({
      replayPolicy: "always",
      seed,
      simulationRngSeed: seed + ":sim-rng",
      matchId: "defense-native",
      maxActions: 7,
      corpDifficulty: "hard",
      runnerDifficulty: "hard",
      rulesFormatId: "unlimited",
      deckSnapshots: {
        corp: deck("standard_corp_dr_dreffs_letzte_visite"),
        runner: deck("standard_runner_trq25_p2r_1"),
      },
      corpDefenseTrial: {
        evaluateDefense: evaluateDefenseTurn,
        capture: (x) => {
          expect(x.confirmed).toBe("score");
          inputs.push(x.input);
        },
      },
    });
    expect(r.replayOk).toBe(true);
    expect(inputs).toHaveLength(1);
    const x = inputs[0]!;
    expect(x.turn.score).toMatchObject({
      rez: 19,
      cash: 5,
      agenda: { onTime: false, requiredBeforeNextTurn: 3 },
    });
    expect(x.score.keepingScore).toMatchObject({ rez: 2, agendaAccess: 0 });
    expect(JSON.stringify(x)).not.toMatch(
      /actionId|instanceId|stateHash|candidateId|seed|winner|definitionId|matchId/,
    );
    expect(JSON.stringify(r)).not.toContain("corp-opening-defense-v1");
  });
});
