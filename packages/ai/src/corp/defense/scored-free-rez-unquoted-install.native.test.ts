import {
  applyAction,
  createGameAfterSetup,
  getPlayerView,
  hashState,
  replayEvents,
  validateGameState,
} from "@netgrid/engine";
import { DEMO_DECKS, type DeckDefinition } from "@netgrid/shared";
import { afterEach, expect, it } from "vitest";
import { beginCorpDevelopmentTurn } from "../../../../engine/src/mechanics/corp-development";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import { RealEngineFixtureBuilder } from "../../evaluation/real-engine-fixture-builder";
import {
  resetResidentPlanPortfolioMemory,
  residentPlanPortfolioSnapshot,
} from "../../plans/resident-plan-portfolio-memory";
import { buildAiDecisionInput } from "../../runtime/ai-decision-input";
import {
  assessCorpScoreProtection,
  UNQUOTED_IN_RUN_INSTALL,
} from "../../runtime/corp-score-protection-assessment";
import { assertAiInputIsSideSafe } from "../../simulation/side-safe-input";
import {
  hasBoundScoredFreeRezUnquotedStackInstallLoss,
  readCorpCentralAgendaExposure,
  readCorpCentralDefenseAgendaLoss,
} from "./corp-central-defense-facts-adapter";
import {
  corpScoredAgendaFreeRezDefenseTarget,
  currentScoredAgendaServerDefenseNeeds,
} from "./scored-agenda-free-rez-defense-target";

afterEach(resetResidentPlanPortfolioMemory);
function include(deck: DeckDefinition, cardIds: number[]): DeckDefinition {
  const counts = new Map(deck.cards.map(({ id, quantity }) => [id, quantity]));
  for (const id of cardIds) counts.set(id, (counts.get(id) ?? 0) + 1);
  return {
    ...deck,
    cards: [...counts].map(([id, quantity]) => ({ id, quantity })),
  };
}
function position(
  rival: "zero" | "equal" | "higher" | "positive" | "unknown",
  extraRival = false,
) {
  const corpDeck = include(
    DEMO_DECKS.demo_corp_001,
    [424, 5, 7, 450, 18, 12, 464, 468, 457, 471, 490, 491],
  );
  const runnerDeck = include(DEMO_DECKS.demo_runner_001, [271]);
  const state = createGameAfterSetup({
    seed: `native-free-rez-unquoted-install-${rival}`,
    corpDeck,
    runnerDeck,
  });
  state.activeSide = "corp";
  state.phase = "corp_action_phase";
  state.timingPoint = "corp_action.main";
  state.runnerTurnRunHistory = { current: null, previous: null };
  state.corp.clicks = 1;
  const builder = RealEngineFixtureBuilder.forState(state)
    .withCorpCredits(18)
    .withRunnerCredits(17)
    .withRunnerProgramInstalled(271)
    .withCorpCardInHq(5)
    .withCorpRemoteRoot("r1", 424, 5)
    .withRezzedCorpIceOnServer("hq", 450)
    .withRezzedCorpIceOnServer("hq", 18)
    .withCorpIceOnServer("hq", 12);
  if (rival === "positive")
    builder.withCorpRemoteRoot("r2", 7).withCorpIceOnServer("r2", 464);
  else if (rival === "unknown")
    builder.withRezzedCorpIceOnServer("rd", 471).withCorpIceOnServer("rd", 457);
  else
    builder.withCorpIceOnServer(
      "r1",
      rival === "equal" ? 468 : rival === "higher" ? 490 : 464,
    );
  if (extraRival) builder.withCorpIceOnServer("r1", 491);
  beginCorpDevelopmentTurn(state);
  const agenda = getPlayerView(state, "corp")
    .servers.find((s) => s.id === "r1")!
    .root.find((c) => c.definitionId === 424)!;
  state.cardInstances[agenda.instanceId]!.advancementCounters =
    agenda.advancementRequirement!;
  expect(validateGameState(state).ok).toBe(true);
  const options = {
    ownDeckSnapshot: {
      deckSnapshotId: `native-free-rez-unquoted-install-${rival}`,
      side: "corp" as const,
      cards: corpDeck.cards.map(({ id, quantity }) => ({
        cardId: id,
        quantity,
      })),
    },
  };
  const input = buildAiDecisionInput(state, "corp", options);
  expect(assertAiInputIsSideSafe(input)).toBe(true);
  return { state, agenda, options, input };
}
it("binds and resolves the original free rez when an unquoted public Stack-install path cannot change the comparison winner", () => {
  const { state, agenda, options, input } = position("zero");
  const hq = input.playerView.servers.find((s) => s.id === "hq")!;
  const target = hq.ice.find((c) => c.definitionId === 12)!;
  const r1 = input.playerView.servers.find((s) => s.id === "r1")!;
  expect(
    readCorpCentralAgendaExposure(input, "hq")?.maximumPoints,
  ).toBeGreaterThan(0);
  expect(readCorpCentralDefenseAgendaLoss(input, "hq")).toBeUndefined();
  expect(hasBoundScoredFreeRezUnquotedStackInstallLoss(input, "hq")).toBe(true);
  expect(
    assessCorpScoreProtection({
      serverIce: hq.ice,
      runnerRig: input.playerView.opponent.rig!,
      runnerCredits: input.playerView.opponent.credits,
      runnerDeckCount: input.playerView.opponent.deckCount,
      maximumRunnerAccessSuccessProbability: { numerator: 1, denominator: 1 },
    }),
  ).toMatchObject({
    knowledge: "unknown",
    unknownReason: "unsupported_runner_access_effect",
    evidence: expect.arrayContaining([UNQUOTED_IN_RUN_INSTALL]),
  });
  expect(
    currentScoredAgendaServerDefenseNeeds(input, agenda.instanceId, ["r1"]).get(
      "r1",
    ),
  ).toEqual({ numerator: 0, denominator: 1 });
  expect(() =>
    currentScoredAgendaServerDefenseNeeds(input, agenda.instanceId, [
      "hq",
      "r1",
    ]),
  ).toThrow(/missing_plan_module_coverage/);
  expect(target.effectiveRezCostQuote).toMatchObject({
    complete: true,
    costKind: "fixed",
    finalCredits: 5,
  });
  expect(r1.ice[0]!.effectiveRezCostQuote).toMatchObject({
    complete: true,
    costKind: "fixed",
    finalCredits: 4,
  });
  expect(
    corpScoredAgendaFreeRezDefenseTarget(input, agenda.instanceId)?.card
      .instanceId,
  ).toBe(target.instanceId);
  expectFreeRez({ state, agenda, options, input }, target.instanceId);
});

function expectFreeRez(
  { state, agenda, options, input }: ReturnType<typeof position>,
  targetId: string,
) {
  const score = chooseAiAction(input);
  const offer = input.legalActions.find((a) => a.actionId === score.actionId)!;
  expect(offer).toMatchObject({
    type: "score_agenda",
    source: agenda.instanceId,
  });
  const scoreResult = applyAction(state, {
    matchId: state.matchId,
    side: "corp",
    actionId: offer.actionId,
    clientKnownStateVersion: state.stateVersion,
  });
  if (!scoreResult.ok) throw Error(scoreResult.error.message);
  const next = buildAiDecisionInput(scoreResult.state, "corp", options);
  const choice = chooseAiAction(next);
  const rezOffer = next.legalActions.find(
    (a) => a.actionId === choice.actionId,
  )!;
  expect(rezOffer.type).toBe("resolve_choice");
  expect(choice.selectedChoices?.selectedOptionIds).toEqual([
    `rez_${targetId}_fixed`,
  ]);
  expect(residentPlanPortfolioSnapshot(next)?.executorInstanceId).toBe(
    score.decisionDebug?.planFirstDecision?.leafExecutorInstanceId,
  );
  const rez = applyAction(scoreResult.state, {
    matchId: state.matchId,
    side: "corp",
    actionId: rezOffer.actionId,
    clientKnownStateVersion: scoreResult.state.stateVersion,
    selectedChoices: choice.selectedChoices!,
  });
  if (!rez.ok) throw Error(rez.error.message);
  expect(rez.state.cardInstances[targetId]!.rezzed).toBe(true);
  expect(rez.state.corp.credits).toBe(state.corp.credits);
  expect(rez.state.corp.scoreArea).toContain(agenda.instanceId);
  expect(
    replayEvents(state, rez.state.eventLog.slice(state.eventLog.length)),
  ).toMatchObject({ ok: true, actualFinalStateHash: hashState(rez.state) });
}

function withEmptyRunnerStack(
  state: ReturnType<typeof position>["state"],
  options: ReturnType<typeof position>["options"],
) {
  for (const id of state.runner.stack.splice(0)) {
    state.runner.heap.push(id);
    state.cardInstances[id] = {
      ...state.cardInstances[id]!,
      zone: { side: "runner", zone: "heap" },
      faceup: true,
      rezzed: true,
    };
  }
  expect(validateGameState(state).ok).toBe(true);
  const input = buildAiDecisionInput(state, "corp", options);
  expect(input.playerView.opponent.deckCount).toBe(0);
  return input;
}

it("uses the empty public Stack for a protected remote with a remaining agenda", () => {
  const { state, agenda, options } = position("positive");
  RealEngineFixtureBuilder.forState(state)
    .withRezzedCorpIceOnServer("r2", 450)
    .withRezzedCorpIceOnServer("r2", 18);
  const input = withEmptyRunnerStack(state, options);
  expect(
    currentScoredAgendaServerDefenseNeeds(input, agenda.instanceId, ["r2"]).get(
      "r2",
    )?.numerator,
  ).toBe(0);
});

it("uses the empty public Stack to compare HQ against a more expensive rival", () => {
  const { state, agenda, options } = position("higher");
  const input = withEmptyRunnerStack(state, options);
  expect(readCorpCentralDefenseAgendaLoss(input, "hq")?.numerator).toBe(0);
  expect(hasBoundScoredFreeRezUnquotedStackInstallLoss(input, "hq")).toBe(
    false,
  );
  const target = corpScoredAgendaFreeRezDefenseTarget(input, agenda.instanceId);
  expect(target?.card.definitionId).toBe(490);
  expectFreeRez({ state, agenda, options, input }, target!.card.instanceId);
});

it.each(["equal", "higher", "positive", "unknown"] as const)(
  "keeps the existing strict failure when rival=%s prevents a proved comparison",
  (rival) => {
    const { input, agenda } = position(rival);
    expect(hasBoundScoredFreeRezUnquotedStackInstallLoss(input, "hq")).toBe(
      true,
    );
    if (rival === "equal" || rival === "higher") {
      const r1 = input.playerView.servers.find((s) => s.id === "r1")!;
      expect(r1.ice[0]!.effectiveRezCostQuote).toMatchObject({
        complete: true,
        finalCredits: rival === "equal" ? 5 : 13,
      });
      expect(
        currentScoredAgendaServerDefenseNeeds(input, agenda.instanceId, [
          "r1",
        ]).get("r1")?.numerator,
      ).toBe(0);
    } else if (rival === "positive") {
      expect(
        currentScoredAgendaServerDefenseNeeds(input, agenda.instanceId, [
          "r2",
        ]).get("r2")?.numerator,
      ).toBeGreaterThan(0);
    } else
      expect(readCorpCentralDefenseAgendaLoss(input, "rd")).toBeUndefined();
    expect(() =>
      corpScoredAgendaFreeRezDefenseTarget(input, agenda.instanceId),
    ).toThrow(/missing_plan_module_coverage/);
  },
);

it("does not extend the proof to missing or stale facts, omitted or locked targets or an inactive in-run installer", () => {
  const { input, agenda } = position("zero", true);
  expect(
    corpScoredAgendaFreeRezDefenseTarget(input, agenda.instanceId)?.card
      .definitionId,
  ).toBe(12);
  for (const kind of [
    "stale-access",
    "missing-inventory",
    "stale-target",
    "locked-target",
    "rez-surcharge",
    "omitted-target",
    "empty-stack",
    "inactive-install-source",
    "missing-source",
  ] as const) {
    const i = structuredClone(input);
    const hq = i.playerView.servers.find((s) => s.id === "hq")!;
    const target = hq.ice.find((c) => c.definitionId === 12)!;
    switch (kind) {
      case "stale-access":
        i.playerView.corpCentralAccessQuotes!.find(
          (q) => q.serverId === "hq",
        )!.stateVersion += 1;
        break;
      case "missing-inventory":
        i.ownDeckSnapshot!.cards = [];
        break;
      case "stale-target":
        i.playerView.servers
          .find((s) => s.id === "r1")!
          .ice.find(
            (c) => c.definitionId === 491,
          )!.effectiveRezCostQuote!.expiresAtStateVersion += 1;
        break;
      case "locked-target":
        target.temporaryTurnRezLocked = true;
        break;
      case "rez-surcharge":
        if (target.effectiveRezCostQuote?.complete)
          target.effectiveRezCostQuote.finalCredits += 1;
        break;
      case "omitted-target":
        delete i.playerView.servers
          .find((s) => s.id === "r1")!
          .ice.find((c) => c.definitionId === 491)!.effectiveRezCostQuote;
        break;
      case "empty-stack":
        i.playerView.opponent.deckCount = 0;
        break;
      case "inactive-install-source":
        i.playerView.opponent.rig!.find(
          (c) => c.definitionId === 271,
        )!.maintenance = true;
        break;
      case "missing-source":
        i.playerView.opponent.rig = i.playerView.opponent.rig!.filter(
          (c) => c.definitionId !== 271,
        );
        break;
    }
    if (
      [
        "stale-access",
        "missing-inventory",
        "empty-stack",
        "inactive-install-source",
        "missing-source",
      ].includes(kind)
    ) {
      expect(hasBoundScoredFreeRezUnquotedStackInstallLoss(i, "hq"), kind).toBe(
        false,
      );
    }
    if (
      [
        "locked-target",
        "rez-surcharge",
        "stale-target",
        "omitted-target",
        "stale-access",
        "missing-inventory",
      ].includes(kind)
    ) {
      expect(
        () => corpScoredAgendaFreeRezDefenseTarget(i, agenda.instanceId),
        kind,
      ).toThrow(/missing_plan_module_coverage/);
    }
  }
});
