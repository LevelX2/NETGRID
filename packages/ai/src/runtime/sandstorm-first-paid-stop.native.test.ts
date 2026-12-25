import { publicInstallationOf } from "../../../engine/src/game/state/public-installation";
import {
  createGameAfterSetup,
  getPlayerView,
  hashState,
  replayEvents,
  validateGameState,
} from "@netgrid/engine";
import { DEMO_DECKS } from "@netgrid/shared";
import { expect, it } from "vitest";
import {
  apply,
  nativeInput,
  offered,
} from "../../../../tests/maintenance-window/final-support/fixture";
import { RealEngineFixtureBuilder } from "../evaluation/real-engine-fixture-builder";
import { assessBestFundedCorpScoreProtection } from "./corp-funded-score-protection";

const sandstorm = 94;
const tuningFork = 711;
const diagnosis = 713;

it.each([0, 1])(
  "quotes Sandstorm's paid stop with public strain=%i",
  (strain) => {
    const started = createGameAfterSetup({
      seed: "native-sandstorm-paid-stop-diagnosis",
      corpDeck: {
        ...DEMO_DECKS.demo_corp_001,
        cards: [
          ...DEMO_DECKS.demo_corp_001.cards,
          { id: sandstorm, quantity: 1 },
        ],
      },
      runnerDeck: {
        ...DEMO_DECKS.demo_runner_001,
        cards: [
          ...DEMO_DECKS.demo_runner_001.cards,
          { id: diagnosis, quantity: 1 },
          { id: tuningFork, quantity: 1 },
        ],
      },
    });
    const s = apply(
      started,
      offered(started, "corp", (a) => a.type === "mandatory_draw"),
    );
    RealEngineFixtureBuilder.forState(s)
      .withCorpCredits(8)
      .withRunnerCredits(5)
      .withCorpIceOnServer("r1", sandstorm)
      .withRunnerProgramInstalled(tuningFork)
      .withRunnerProgramInstalled(diagnosis);
    s.runner.memoryUsed = 2;
    const ice = s.corp.servers.find((f) => f.id === "r1")!.ice[0]!;
    s.cardInstances[ice]!.counters = { strain };
    expect(validateGameState(s)).toEqual({ ok: true, errors: [] });
    const input = nativeInput(s, "corp");
    const projected = input.playerView.servers.find((f) => f.id === "r1")!
      .ice[0]!;
    const cost = projected.effectiveRezCostQuote;
    if (
      !cost?.complete ||
      cost.costKind !== "variable" ||
      cost.variableParameter.kind !== "paid_end_the_run_subroutines"
    )
      throw Error("missing paid stop cost");
    const quote = cost.variableParameter.firstEndTheRunRunQuote;
    const diagnosisId = s.runner.rig.programs.find(
      (id) => s.cardInstances[id]?.definitionId === diagnosis,
    );
    const breakerId = s.runner.rig.programs.find(
      (id) => s.cardInstances[id]?.definitionId === tuningFork,
    );
    expect(diagnosisId).toBeDefined();
    expect(breakerId).toBeDefined();
    const diagnosisRef = publicInstallationOf(s, diagnosisId!);
    const breakerRef = publicInstallationOf(s, breakerId!);
    expect(diagnosisRef).not.toBe(breakerRef);
    expect(quote?.conditionalIcebreakerStrength).toMatchObject({
      stateVersion: s.stateVersion,
      iceInstanceId: ice,
      iceDefinitionId: sandstorm,
      sourceCardInstanceIds: [diagnosisRef],
      contributions: strain
        ? [
            {
              sourceCardInstanceId: diagnosisRef,
              targetCardInstanceId: breakerRef,
              amount: 2,
            },
          ]
        : [],
    });
    expect(
      quote?.subroutines.filter((r) => r.type === "end_the_run"),
    ).toHaveLength(1);
    expect(
      getPlayerView(s, "runner").servers.find((f) => f.id === "r1")?.ice[0]
        ?.effectiveRezCostQuote,
    ).toBeUndefined();

    const assumptions = {
      serverIce: [projected],
      runnerRig: input.playerView.opponent.rig ?? [],
      runnerCredits: input.playerView.opponent.credits,
      targetServerId: "r1" as const,
      observedAtStateVersion: s.stateVersion,
      availableCorpCredits: s.corp.credits,
      availableCorpClicks: s.corp.clicks,
      availableCorpAgendaPoints: 0,
      scoreReserve: { creditBreakdown: [], hardClickReserve: 0 },
      maximumRunnerAccessSuccessProbability: { numerator: 0, denominator: 1 },
    };
    const assessment = assessBestFundedCorpScoreProtection(assumptions);
    expect(assessment, JSON.stringify(assessment)).toMatchObject({
      knowledge: "known",
    });
    const stale = structuredClone(projected);
    const staleCost = stale.effectiveRezCostQuote;
    if (
      staleCost?.complete &&
      staleCost.costKind === "variable" &&
      staleCost.variableParameter.kind === "paid_end_the_run_subroutines" &&
      staleCost.variableParameter.firstEndTheRunRunQuote
        ?.conditionalIcebreakerStrength
    )
      staleCost.variableParameter.firstEndTheRunRunQuote
        .conditionalIcebreakerStrength.stateVersion++;
    expect(
      assessBestFundedCorpScoreProtection({
        ...assumptions,
        serverIce: [stale],
      }),
    ).toMatchObject({
      knowledge: "unknown",
      unknownReason: "post_rez_run_quote_drift",
    });

    let next = apply(
      s,
      offered(s, "corp", (a) => a.type === "end_turn"),
    );
    next = apply(
      next,
      offered(
        next,
        "runner",
        (a) => a.type === "start_run" && a.payload?.serverId === "r1",
      ),
    );
    const before = next.corp.credits;
    const rez = offered(
      next,
      "corp",
      (a) =>
        a.type === "rez_ice" &&
        a.source === ice &&
        a.payload?.variableRezAdditionalCost === 2,
    );
    next = apply(next, rez);
    expect(before - next.corp.credits).toBe(
      cost.variableParameter.firstEndTheRunFinalCredits,
    );
    const live = getPlayerView(next, "corp").servers.find((f) => f.id === "r1")!
      .ice[0]?.effectiveRunQuote;
    expect(live?.conditionalIcebreakerStrength?.contributions).toEqual(
      quote?.conditionalIcebreakerStrength?.contributions,
    );
    expect(live?.subroutines.map((r) => r.type)).toEqual(
      quote?.subroutines.map((r) => r.type),
    );
    expect(validateGameState(next)).toEqual({ ok: true, errors: [] });
    const replay = replayEvents(s, next.eventLog.slice(s.eventLog.length));
    expect(replay).toMatchObject({
      ok: true,
      actualFinalStateHash: hashState(next),
    });
  },
);
