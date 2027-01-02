import { expect, it } from "vitest";
import { buildEngineDeck } from "@netgrid/decks";
import { createGameAfterSetup, validateGameState } from "@netgrid/engine";
import { exportAiRuntimeCheckpoint } from "../evaluation/decision-checkpoints/runtime-checkpoint";
import { RealEngineFixtureBuilder } from "../evaluation/real-engine-fixture-builder";
import type { TurnPlanExecutionLease } from "../plans/turn-plan-commitment";
import {
  explainCorpDecisions,
  maestroPlanCompetition,
  simulateAiGame,
  type CorpStrategyBatch,
} from "../simulation";
import { play, read, verifyReplay } from "./corp-fort.test-support";
import {
  explainPlanCompetition,
  validateCompetitionPriceReceipt,
} from "./corp-plan-comparison-explanation";
import { deck, openingDeck } from "./corp-strategy-choice.test-support";
import { diagnose } from "./meister-money-clicks.test-support";

// Two native opening clicks. The vote includes both central installations,
// a possible HQ evacuation and other claims on the very same ICE.
it.each(["reference", "uniform"] as const)(
  "binds the selected central defense even with an HQ transfer available (%s)",
  (searchMethod) => {
    const seed = "claude-reach-5";
    const corp = deck("standard_corp_tycho_ice_stack");
    const batches: CorpStrategyBatch[] = [];
    const installs = new Map<
      number,
      {
        action: string;
        ice: string;
        lease: TurnPlanExecutionLease | undefined;
      }
    >();
    const game = simulateAiGame({
      seed,
      matchId: seed,
      simulationRngSeed: seed + ":rng",
      maxActions: 5,
      rulesFormatId: "unlimited",
      corpDifficulty: "hard",
      runnerDifficulty: "hard",
      corpProfileId: "corp-maestro-v0.1-hard",
      deckSnapshots: { corp, runner: deck("standard_runner_redline_riot") },
      replayPolicy: "always",
      corpDecisionDetails: true,
      corpOrderTrial: { ...maestroPlanCompetition, searchMethod },
      corpStrategyCapture: (b) => batches.push(b),
      diagnosticAppliedActionCapture: ({
        actionIndex,
        input,
        application,
        legalAction,
        stateAfter,
      }) => {
        if (
          legalAction.type !== "install_card" ||
          legalAction.payload?.serverId !== "rd"
        )
          return;
        const ice = legalAction.source!;
        expect(application).toMatchObject({
          kind: "direct",
          command: {
            actionId: legalAction.actionId,
            clientKnownStateVersion: input.playerView.stateVersion,
          },
        });
        expect(
          stateAfter.corp.servers.find((s) => s.id === "rd")!.ice,
        ).toContain(ice);
        const memory = exportAiRuntimeCheckpoint(input, corp.deckSnapshotId);
        installs.set(actionIndex, {
          action: legalAction.actionId,
          ice,
          lease: memory.residentPlanPortfolio?.turnPlanExecutionLease,
        });
      },
    });
    expect(game.errors).toEqual([]);
    expect(game.replayOk).toBe(true);
    expect(batches).toHaveLength(1);
    const batch = batches[0]!;
    expect(explainCorpDecisions(batch)).toHaveLength(batch.windows.length);
    const w = batch.windows.find((window) => installs.has(window.index))!;
    const executed = installs.get(w.index)!;
    const c = w.domain!.search.strategicChoice!;
    const chosen = c.bindings[c.selected]!;
    const prior = c.bindings[c.reference]!;
    expect(c).toMatchObject({
      centralDefense: true,
      hqTransfer: true,
      independentComparison: true,
      competition: { reason: "change", leaders: [c.selected] },
    });
    expect(c.block).toBeNull();
    expect(prior.site).toBe("hq");
    expect(w.domain!.legalIce).toContainEqual({
      actionId: prior.action,
      ice: executed.ice,
      fort: "hq",
    });
    // The HQ incumbent has P3. Uniform search admits the separate P5
    // Defense offer for the same ICE at R&D and must retain its own band.
    expect(prior.priority).toBe("P3");
    if (searchMethod === "uniform")
      expect(chosen).toMatchObject({ additionalDefense: true, fromFront: false });
    expect(chosen).toMatchObject({
      priority: searchMethod === "uniform" ? "P5" : "P3",
      site: "rd",
      action: executed.action,
    });
    expect(executed.lease).toMatchObject({
      sourcePlanId: chosen.line,
      currentBinding: {
        stateVersion: w.before.stateVersion,
        actionId: chosen.action,
        invocationKey: chosen.invocation,
      },
    });
    expect(w.comparison!.winner).toMatchObject({
      candidate: chosen.candidate,
      priority: chosen.priority,
      plan: chosen.plan,
      module: "corp.defend_servers",
      stepFingerprint: chosen.step,
      actionId: executed.action,
    });
    expect(w.domain!.legalIce).toContainEqual({
      actionId: chosen.action,
      ice: executed.ice,
      fort: "rd",
    });
    // centralInstall belongs only to the original P3 central offers.
    if (searchMethod === "reference")
      expect(w.comparison!.winner.centralInstall).toMatchObject({
        ice: executed.ice,
        fort: "rd",
      });
    else expect(w.comparison!.winner).not.toHaveProperty("centralInstall");

    // Keep the command unchanged. A different target or stale execution
    // right must fail even when the action and all prices still match.
    for (const other of [
      { site: prior.site },
      { step: prior.step },
      { invocation: prior.invocation },
      { candidate: prior.candidate },
    ]) {
      const altered = {
        ...c,
        bindings: c.bindings.map((b, i) =>
          i === c.selected ? { ...b, ...other } : b,
        ),
      };
      expect(() => explainPlanCompetition(batch, w, altered)).toThrow(
        "competition_binding",
      );
    }
    const wrongProvider = {
      ...c,
      options: c.options.map((o, i) =>
        i === c.selected ? { ...o, provider: "economy" as const } : o,
      ),
    };
    expect(() => explainPlanCompetition(batch, w, wrongProvider)).toThrow(
      "competition_binding",
    );
  },
);

// Use the short opening without acceleration. Verify that the recorder
// binds the last-click score plan independently of the HQ recommendation.
it("records a free last-click agenda choice with its own risk proof", () => {
  const corp = openingDeck(455);
  const batches: CorpStrategyBatch[] = [];
  const placed = new Map<number, string>();
  const game = simulateAiGame({
    matchId: "meister-count-c45ec4e3-038",
    seed: "be3236504cda103b38e1768f0a4412099318f497c3354f9577eb66467e90d2d4",
    simulationRngSeed:
      "07658d3e6e192b26f057bd3e07a4fc22f0adf3b6f1daa203535adb2dddde7f34",
    maxActions: 6,
    rulesFormatId: "unlimited",
    replayPolicy: "always",
    corpDifficulty: "hard",
    runnerDifficulty: "hard",
    corpProfileId: "corp-maestro-v0.1-hard",
    deckSnapshots: {
      corp,
      runner: deck("standard_runner_ice_destruction_runner"),
    },
    corpOrderTrial: { ...maestroPlanCompetition, searchMethod: "reference" },
    corpDecisionDetails: true,
    corpStrategyCapture: (b) => batches.push(b),
    diagnosticAppliedActionCapture({
      actionIndex,
      stateBefore,
      stateAfter,
      legalAction,
    }) {
      if (
        legalAction.type === "install_card" &&
        stateBefore.corp.clicks === 1 &&
        stateAfter.cardInstances[legalAction.source]?.definitionId === 401 &&
        stateAfter.corp.servers.some((s) => s.root.includes(legalAction.source))
      )
        placed.set(actionIndex, legalAction.actionId);
    },
  });
  expect(game.errors).toEqual([]);
  expect(game.replayOk).toBe(true);
  expect(batches).toHaveLength(1);
  const batch = batches[0]!;
  expect(explainCorpDecisions(batch)).toHaveLength(batch.windows.length);
  const w = batch.windows.find((w) => {
    const c = w.domain?.search.strategicChoice;
    return (
      placed.has(w.index) &&
      w.kind === "plan" &&
      c?.competition?.basis === "delta" &&
      c.competition.reason === "change"
    );
  })!;
  expect(w).toBeDefined();
  const c = w.domain!.search.strategicChoice!;
  expect(c.independentComparison).toBe(true);
  expect(c.block).toBeNull();
  const selected = c.bindings[c.selected]!;
  expect(selected).toMatchObject({
    priority: "P4",
    site: "new_remote",
    action: placed.get(w.index),
  });
  expect(c.bindings[c.reference]?.site).toBe("hq");
  expect(w.comparison!.winner).toMatchObject({
    candidate: selected.candidate,
    module: "corp.score_agenda",
    invocation: selected.invocation,
  });
  const receipt = c.competition!;
  if (!("risk" in receipt) || !receipt.risk) throw Error("missing risk proof");
  expect(receipt.risk.allowed).toBe(true);
  const { risk, ...unproved } = receipt;
  expect(risk.reason).toBe("no_extra_exposure");
  expect(() =>
    validateCompetitionPriceReceipt({ ...c, competition: unproved }),
  ).toThrow("agenda_risk");
  expect(() =>
    explainPlanCompetition(batch, w, {
      ...c,
      bindings: c.bindings.map((b, i) =>
        i === c.selected ? { ...b, invocation: c.bindings[c.reference]!.invocation } : b,
      ),
    }),
  ).toThrow("competition_binding");
});

// A controlled HQ search. The protected draw has no price. The other
// visible commands alone cannot justify switching away from it.
it("requires the actual comparison proof when leaving an unpriced HQ search", () => {
  const corp = deck("standard_corp_neon_escrow");
  const initial = createGameAfterSetup({
    matchId: "meister-recorder-hq",
    seed: "meister-recorder-hq",
    rulesFormatId: "unlimited",
    corpDeck: buildEngineDeck(corp),
    runnerDeck: buildEngineDeck(deck("standard_runner_deep_market_engine")),
  });
  const start = play(initial, read(initial, "corp", "mandatory_draw"));
  start.turnSerial = start.corpDevelopment.turnSerial = 8;
  RealEngineFixtureBuilder.forState(start)
    .withCorpHqSize(0)
    .withCorpCredits(3)
    .withRunnerCredits(11)
    .withCorpIceOnServer("hq", 456)
    .withRezzedCorpIceOnServer("rd", 449)
    .withCorpIceOnServer("rd", 470)
    .withCorpCardInHq(559)
    .withCorpCardInHq(415)
    .withRunnerProgramInstalled(251)
    .withRunnerResourceInstalled(390)
    .withRunnerResourceInstalled(396);
  expect(validateGameState(start).errors).toEqual([]);
  const { summary, state } = diagnose(start, "Maestro", corp);
  const c = summary.probe.search!.strategicChoice!;
  const receipt = c.competition!;
  expect(receipt).toMatchObject({ reason: "change", measuredSearch: "hq" });
  expect(receipt.rows!.some((row) => row.index === c.reference)).toBe(false);
  expect(validateCompetitionPriceReceipt(c).leaders).toEqual([c.selected]);
  expect(summary.choice).toBe(read(start, "corp", "gain_credit").actionId);
  expect(state.corp.credits).toBe(start.corp.credits + 1);
  verifyReplay(start, state);
  if (!("measuredSearch" in receipt)) throw Error("missing search proof");
  const { measuredSearch, ...incomplete } = receipt;
  expect(measuredSearch).toBe("hq");
  expect(() =>
    validateCompetitionPriceReceipt({
      ...c,
      competition: incomplete,
    }),
  ).toThrow("competition_prices");
  expect(() =>
    validateCompetitionPriceReceipt({
      ...c,
      competition: { ...receipt, measuredSearch: "rd" },
    }),
  ).toThrow("unpriced_search");
});
