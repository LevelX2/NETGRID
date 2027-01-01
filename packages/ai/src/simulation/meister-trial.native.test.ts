import { buildEngineDeck } from "@netgrid/decks";
import { createGameAfterSetup, validateGameState } from "@netgrid/engine";
import { expect, it } from "vitest";
import { installRunnerHardwareForTest } from "../../../engine/src/test-fixtures/mechanic-smoke-fixtures";
import { RealEngineFixtureBuilder } from "../evaluation/real-engine-fixture-builder";
import type { MaestroTrial } from "../runtime/maestro";
import { softThreatEligible, winTiming } from "./corp-linear-comparison";
import { play, read } from "./corp-fort.test-support";
import { validateCompetitionPriceReceipt } from "./corp-plan-comparison-explanation";
import { diagnose, runner } from "./meister-money-clicks.test-support";
import { standardSnapshot } from "./rd-express.test-support";

const deck = standardSnapshot("standard_corp_trq12_a4_1");

// Authored position. The hidden draw order and the plan history are independent
// of the original game. All quotes come from the engine after placement.
function position(control: "base" | "breaker" | "protected" | "asset" | "none" = "base") {
  const opening = createGameAfterSetup({
    matchId: "meister-trial-wall",
    seed: "meister-trial",
    rulesFormatId: "unlimited",
    corpDeck: buildEngineDeck(deck),
    runnerDeck: buildEngineDeck(runner),
  });
  opening.traceRulesProfile = "modern_open";
  const state = play(opening, read(opening, "corp", "mandatory_draw"));
  state.turnSerial = 13;
  state.corpDevelopment.turnSerial = 13;
  state.corp.clicks = 1;
  const board = RealEngineFixtureBuilder.forState(state)
    .withCorpHqSize(0)
    .withCorpCredits(12)
    .withRunnerCredits(11)
    .withRezzedCorpIceOnServer("hq", 478)
    .withCorpIceOnServer("hq", 478)
    .withRezzedCorpIceOnServer("rd", 473)
    .withCorpIceOnServer("rd", 473)
    .withRunnerProgramInstalled(226);
  installRunnerHardwareForTest(state, 341);
  if (control === "protected") board.withRezzedCorpIceOnServer("r1", 450);
  if (control === "breaker") board.withRunnerProgramInstalled(141);
  state.runner.memoryUsed = control === "breaker" ? 2 : 1;
  const hand = control === "none" ? [515, 444] : control === "asset" ? [521, 515, 444] : [512, 68, 68, 515, 444];
  for (const definition of hand) {
    const index = state.corp.rd.findIndex(
      (id) => state.cardInstances[id]!.definitionId === definition,
    );
    expect(index).toBeGreaterThanOrEqual(0);
    const id = state.corp.rd.splice(index, 1)[0]!;
    state.corp.hq.push(id);
    state.cardInstances[id]!.zone = { side: "corp", zone: "hq" };
  }
  expect(validateGameState(state).errors).toEqual([]);
  return state;
}

function compare(trial?: MaestroTrial, control?: Parameters<typeof position>[0]) {
  const state = position(control);
  const wall = state.corp.hq.at(-1)!;
  const { summary } = diagnose(state, "Maestro", deck, true, false, false,
    false, undefined, undefined, trial);
  const decision = summary.probe.search!.strategicChoice!;
  const rows = validateCompetitionPriceReceipt(decision).rows!;
  function row(target: string) {
    const action = read(state, "corp", "install_card", wall, target);
    const result = rows.find(r => decision.bindings[r.index]!.action === action.actionId);
    expect(result).toBeDefined();
    return result!;
  }
  return {
    choice: summary.choice,
    hash: summary.after.hash,
    remote: row("new_remote").components,
    rd: row("rd").components,
  };
}

it("isolates protection and conditional risk before ranking and executing the legal head", () => {
  const a = compare("A");
  const b = compare("B");
  const c = compare("C");
  const d = compare("D");
  expect(compare()).toEqual(a);
  expect(a.rd.threat).toBe(238);
  expect(b.rd.threat).toBe(50);
  expect(c.rd).toEqual(a.rd);
  expect(d.rd).toEqual(b.rd);
  expect(a.remote.readiness).toBeUndefined();
  expect(b.remote.readiness).toBeUndefined();
  expect(c.remote.readiness).toBeGreaterThan(0);
  expect(d.remote.readiness).toBe(c.remote.readiness);
}, 120_000);

it("retains the full loss price at or above the remaining points", () => {
  expect(softThreatEligible(2, 3)).toBe(true);
  expect(softThreatEligible(3, 3)).toBe(false);
  expect(softThreatEligible(4, 3)).toBe(false);
  expect(winTiming(true, 4, true)).toBe(13);
  expect(winTiming(true, 4, true, true)).toBe(39);
  expect(winTiming(true, 4, false, true)).toBe(52);
});

it.each(["breaker", "protected", "none"] as const)("gives no new capacity for %s", (control) => {
  expect(compare("D", control).remote.readiness).toBeUndefined();
}, 60_000);

it("credits an available asset slot independently of scoring", () => {
  const { remote } = compare("C", "asset");
  expect(remote.readiness).toBe(24);
  expect(remote.fort).toBeLessThan(0);
}, 60_000);
