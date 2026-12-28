import { printedRez } from "../../test-fixtures/printed-card.test-support";
import {
  applyAction,
  buildMatchPlayerOffer,
  createGameAfterSetup,
  getLegalActions,
  getPlayerView,
  hashState,
  replayEvents,
} from "@netgrid/engine";
import type { GameState, LegalAction, PlayerView } from "@netgrid/shared";
import { removeFromAllZones } from "../../../../engine/src/game/state/zone-mutation";
import { expect, it } from "vitest";
import {
  breakCurrentSubroutine,
  ONR_V1_1_2K_CORP_DECK,
  ONR_V1_1_2K_RUNNER_DECK,
} from "../../../../engine/src/test-fixtures/mechanic-smoke-fixtures";
import { passCorpApproachRezWindowIfOpen } from "../../../../engine/src/test-fixtures/index-test-helpers";
import { advanceSmokeRunToAccess } from "../../../../engine/src/test-fixtures/until-it-smokes-fixture";
import { buildActionSemanticCandidates } from "../../action-semantic-candidate";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import { RealEngineFixtureBuilder } from "../../evaluation/real-engine-fixture-builder";
import { buildAiDecisionInputDto } from "../../input-dto";
import { buildAiDecisionInput } from "../../runtime/ai-decision-input";
import { assessCorpRemoteMaturityFromVisibleServer } from "../../runtime/corp-remote-maturity-assessment";
import { runnerRunPathCreditBudgetWithVisiblePools } from "../../visible-run-analysis";
import { allocateCorpCentralDefenseFromAiFacts } from "./corp-central-defense-facts-adapter";
import {
  corpCentralRezShortfall,
  corpGlobalDefenseInstallRouteAssessment,
  corpOrderedRemoteInstallPathAssessment,
  corpSpendConsumesKnownCentralRezReserve,
} from "./corp-defense-domain-signals";
import { assessCorpScoreProtection } from "../../runtime/corp-score-protection-assessment";
import { corpServerProtectionClaims } from "./corp-server-protection-reserve";
import {
  CORP_DEFENSE_DOMAIN_SIGNAL_FACTS,
  corpTerminalCentralRezReserveSignals,
} from "./defense-discovery-support";

function currentPosition(
  name: string,
  corpCardIds: readonly number[],
  runnerCardIds: readonly number[] = [],
) {
  const corpDeck = {
    ...ONR_V1_1_2K_CORP_DECK,
    id: `defense-review-corp-${name}`,
    cards: [
      ...corpCardIds.map((id) => ({ id, quantity: 1 })),
      ...ONR_V1_1_2K_CORP_DECK.cards.filter(
        (card) => !corpCardIds.includes(card.id),
      ),
    ],
  };
  const runnerDeck = {
    ...ONR_V1_1_2K_RUNNER_DECK,
    cards: [
      ...runnerCardIds.map((id) => ({ id, quantity: 1 })),
      ...ONR_V1_1_2K_RUNNER_DECK.cards.filter(
        (card) => !runnerCardIds.includes(card.id),
      ),
    ],
  };
  const start = createGameAfterSetup({ seed: name, corpDeck, runnerDeck });
  const mandatory = getLegalActions(start, "corp").find(
    (action) => action.type === "mandatory_draw",
  )!;
  const state = apply(start, mandatory);
  const readInput = (current = state) =>
    buildAiDecisionInput(current, "corp", {
      ownDeckSnapshot: {
        deckSnapshotId: corpDeck.id,
        side: "corp",
        cards: corpDeck.cards.map((card) => ({
          cardId: card.id,
          quantity: card.quantity,
        })),
      },
    });
  return { state, board: RealEngineFixtureBuilder.forState(state), readInput };
}

function apply(state: GameState, action: LegalAction): GameState {
  const result = applyAction(state, {
    matchId: state.matchId,
    side: action.side,
    actionId: action.actionId,
    clientKnownStateVersion: state.stateVersion,
  });
  if (!result.ok) throw new Error(result.error.message);
  return result.state;
}

it.each([
  { runnerCredits: 6, runnerPoints: 4, stealCredits: 0, mustRez: false },
  { runnerCredits: 0, runnerPoints: 4, stealCredits: 0, mustRez: true },
  { runnerCredits: 6, runnerPoints: 3, stealCredits: 0, mustRez: true },
  { runnerCredits: 5, runnerPoints: 4, stealCredits: 5, mustRez: true },
])(
  "weighs a paid ICE rez with $runnerCredits runner credits, $runnerPoints points and $stealCredits steal credits",
  ({ runnerCredits, runnerPoints, stealCredits, mustRez }) => {
    const scoredDefinition = runnerPoints === 4 ? 432 : 408;
    const model = currentPosition(
      `terminal-rez-${runnerCredits}-${runnerPoints}-${stealCredits}`,
      [417, 491, scoredDefinition, ...(stealCredits > 0 ? [578] : [])],
      [233],
    );
    model.board
      .withCorpHqSize(0)
      .withCorpCredits(3)
      .withCorpRemoteRoot("r1", 417)
      .withCorpIceOnServer("r1", 491)
      .withRunnerProgramInstalled(233);
    if (stealCredits > 0) {
      model.board.withCorpRemoteRoot("r1", 578, 0, {
        faceup: true,
        rezzed: true,
      });
    }
    const scored = Object.values(model.state.cardInstances).find(
      (card) => card.definitionId === scoredDefinition,
    )!;
    removeFromAllZones(model.state, scored.instanceId);
    model.state.runner.scoreArea.push(scored.instanceId);
    Object.assign(scored, {
      controller: "runner",
      zone: { side: "runner", zone: "scoreArea" },
      faceup: true,
      rezzed: false,
    });
    model.state.runner.memoryUsed = 1;
    model.state.corp.clicks = 0;
    const runnerTurn = apply(
      model.state,
      getLegalActions(model.state, "corp").find(
        (action) => action.type === "end_turn",
      )!,
    );
    const runner = RealEngineFixtureBuilder.forState(runnerTurn)
      .withRunnerClicks(1)
      .withRunnerCredits(runnerCredits + 6);
    const start = getLegalActions(runnerTurn, "runner").find(
      (action) =>
        action.type === "start_run" && action.payload?.serverId === "r1",
    )!;
    const startCredits = start.costs.reduce(
      (total, cost) => total + (cost.credits ?? 0),
      0,
    );
    runner.withRunnerCredits(runnerCredits + startCredits);
    const running = apply(runnerTurn, start);
    expect(running.runner.credits).toBe(runnerCredits);
    const nativeInput = model.readInput(running);
    const input = buildAiDecisionInputDto(nativeInput);
    expect(input.playerView.run?.corpKnownAgendaStealCreditCeiling).toEqual({
      runId: running.run?.runId,
      stateVersion: running.stateVersion,
      serverId: "r1",
      credits: stealCredits,
    });
    expect(
      getPlayerView(running, "runner", { includeCorpRemotePlanning: true }).run,
    ).not.toHaveProperty("corpKnownAgendaStealCreditCeiling");
    expect(buildMatchPlayerOffer(nativeInput.playerView as PlayerView).run).not.toHaveProperty(
      "corpKnownAgendaStealCreditCeiling",
    );
    const rez = input.legalActions.find((action) => action.type === "rez_ice");
    const decline = input.legalActions.find(
      (action) => action.type === "decline_rez",
    );
    expect(rez).toBeDefined();
    expect(decline).toBeDefined();
    const ice = input.playerView.servers.find((server) => server.id === "r1")!
      .ice[0]!;
    expect(running.cardInstances[ice.instanceId]!.definitionId).toBe(491);
    expect(rez!.source).toBe(ice.instanceId);
    expect(rez!.expiresAtStateVersion).toBe(running.stateVersion);
    expect(rez!.costs).toEqual([{ credits: printedRez(491) }]);
    expect(ice.effectiveRezResourceExchangeQuote).toMatchObject({
      complete: true,
      runnerBreak: {
        requiredCredits: 1,
        canPayFromCurrentCredits: runnerCredits > 0,
      },
    });

    expect(input.playerView.opponent.agendaPoints).toBe(runnerPoints);
    const decision = chooseAiAction(nativeInput);
    const plan = decision.decisionDebug!.planFirstDecision!;
    expect(plan.portfolio.find((entry) => entry.instanceId === plan.leafExecutorInstanceId)?.moduleId).toBe("corp.defend_servers");
    expect(plan.route).toMatchObject({
      actionId: decision.actionId,
      stateVersion: running.stateVersion,
      stepId: plan.selectedStep.stepId,
    });
    const chosen = mustRez ? rez! : decline!;
    expect(decision.actionId).toBe(chosen.actionId);
    const applied = apply(running, chosen);
    expect(applied.corp.credits).toBe(running.corp.credits - (mustRez ? printedRez(491) : 0));
    expect(applied.cardInstances[ice.instanceId]?.rezzed).toBe(mustRez);

    if (runnerCredits === 0) {
      const stopped = advanceSmokeRunToAccess(applied);
      expect(stopped.run).toBeUndefined();
      expect(stopped.runner.scoreArea).toEqual(running.runner.scoreArea);
    }
    if (!mustRez) {
      // Continue the alternative from the same native rez offer.
      const encounter = passCorpApproachRezWindowIfOpen(apply(running, rez!));
      const broken = breakCurrentSubroutine(encounter, 233, 0);
      expect(broken.runner.credits).toBe(runnerCredits - 1);
      const access = advanceSmokeRunToAccess(broken);
      const accessCard = getLegalActions(access, "runner").find(
        (action) => action.type === "access_card",
      );
      const accessed = accessCard ? apply(access, accessCard) : access;
      const steal = getLegalActions(accessed, "runner").find(
        (action) => action.type === "steal_agenda",
      );
      expect(steal).toBeDefined();
      expect(apply(accessed, steal!).winner).toBe("runner");
    }
  },
);

it("keeps the existing native post-rez geometry in a funded installation comparison", () => {
  const model = currentPosition("bound-post-rez", [449, 491, 408], [713]);
  model.board
    .withCorpCredits(20)
    .withRunnerCredits(0)
    .withRunnerProgramInstalled(713)
    .withCorpIceOnServer("hq", 449)
    .withCorpCardInHq(491)
    .withCorpCardInHq(408);
  model.state.runner.memoryUsed = 1;
  const before = hashState(model.state);
  const input = model.readInput();
  const hq = input.playerView.servers.find((server) => server.id === "hq")!;
  expect(hq.ice[0]?.effectivePostRezRunQuote).toMatchObject({
    complete: true,
    targetServerId: "hq",
    expiresAtStateVersion: input.playerView.stateVersion,
  });
  const source = input.playerView.own.gripOrHq.find(
    (card) => card.definitionId === 491,
  )!;
  const install = input.legalActions.find(
    (action) =>
      action.type === "install_card" &&
      action.source === source.instanceId &&
      action.payload?.serverId === "hq",
  )!;
  const candidate = buildActionSemanticCandidates(input).find(
    (entry) => entry.actionId === install.actionId,
  )!;
  const assessment = corpGlobalDefenseInstallRouteAssessment(
    input,
    candidate,
    "hq",
    allocateCorpCentralDefenseFromAiFacts({ input }),
    CORP_DEFENSE_DOMAIN_SIGNAL_FACTS,
  );
  expect(assessment).toMatchObject({
    knowledge: "known",
    disposition: "effect_missing",
    evidenceCode:
      "corp_ice_install_cannot_reduce_engine_certified_zero_access_probability",
  });
  expect(hashState(model.state)).toBe(before);
});

it("treats a new reachable path as weaker even when the new layer adds tax", () => {
  const model = currentPosition("lost-block", [622, 449, 408], [248]);
  model.board
    .withCorpCredits(20)
    .withRunnerCredits(2)
    .withRunnerProgramInstalled(248)
    .withCorpRemoteRoot("r1", 408)
    .withRezzedCorpIceOnServer("r1", 622)
    .withCorpCardInHq(449);
  model.state.runner.memoryUsed = 1;
  const input = model.readInput();
  const remote = input.playerView.servers.find((server) => server.id === "r1")!;
  const wall = input.playerView.own.gripOrHq.find(
    (card) => card.definitionId === 449,
  )!;
  const install = input.legalActions.find(
    (action) =>
      action.type === "install_card" &&
      action.source === wall.instanceId &&
      action.payload?.serverId === "r1",
  )!;
  expect(
    corpOrderedRemoteInstallPathAssessment(input, remote.ice, wall, install),
  ).toMatchObject({
    knowledge: "known",
    improves: false,
    before: { accessStatus: "blocked", generalCreditTax: 0 },
    after: { accessStatus: "reachable", generalCreditTax: 1 },
  });
});

function giveRunnerFourPoints(model: ReturnType<typeof currentPosition>) {
  const scored = Object.values(model.state.cardInstances).find(
    (c) => c.definitionId === 432,
  )!;
  removeFromAllZones(model.state, scored.instanceId);
  model.state.runner.scoreArea.push(scored.instanceId);
  Object.assign(scored, {
    controller: "runner",
    zone: { side: "runner", zone: "scoreArea" },
    faceup: true,
    rezzed: false,
  });
}

it.each([false, true])(
  "prices a paid encounter separately from rez (already active %s)",
  (active) => {
    const model = currentPosition(
      "paid-encounter-" + active,
      [92, 408, 490],
      [31, 33],
    );
    model.board
      .withCorpHqSize(0)
      .withCorpCardInHq(408)
      .withCorpCredits(13)
      .withRunnerCredits(2)
      .withRunnerProgramInstalled(31)
      .withRunnerProgramInstalled(33);
    if (active) model.board.withRezzedCorpIceOnServer("hq", 92);
    else model.board.withCorpIceOnServer("hq", 92);
    model.board.withCorpIceOnServer("hq", 490);
    const input = model.readInput();
    const hq = input.playerView.servers.find((s) => s.id === "hq")!;
    const source = hq.ice.find((c) => c.definitionId === 92)!;
    const price = (active ? 0 : printedRez(92)) + 2;
    const claim = corpServerProtectionClaims(input).claims.find(
      (c) => c.serverId === "hq",
    );
    expect(claim).toMatchObject({
      credits: price,
      iceIds: active ? [] : [source.instanceId],
      encounterPayment: { iceId: source.instanceId, credits: 2 },
    });
    const loss = (credits: number) =>
      corpCentralRezShortfall(input, undefined, {
        credits,
        clicks: 0,
        corpCreditGainDebt: 0,
      });
    expect(loss(price)).toBeUndefined();
    expect(loss(price - 1)).toMatchObject({ server: "hq", gap: 1 });
  },
);

it("does not grant a paid stop against a funded matching breaker", () => {
  const model = currentPosition("break-paid-encounter", [92, 408], [226]);
  model.board
    .withCorpHqSize(0)
    .withCorpCardInHq(408)
    .withCorpCredits(4)
    .withRunnerCredits(20)
    .withRunnerProgramInstalled(226)
    .withCorpIceOnServer("hq", 92);
  const input = model.readInput();
  const { claims } = corpServerProtectionClaims(input);
  expect(claims.some((c) => c.serverId === "hq")).toBe(false);
  const view = input.playerView;
  const ice = view.servers.find((s) => s.id === "hq")!.ice[0]!;
  const post = ice.effectivePostRezRunQuote;
  if (!post?.complete) throw Error("missing post-rez quote");
  const path = (reservedEncounterCredits: number) =>
    assessCorpScoreProtection({
      serverIce: [{
        ...ice,
        rezzed: true,
        effectiveRunQuote: post.effectiveRunQuote,
        reservedEncounterCredits,
      }],
      runnerRig: view.opponent.rig!,
      runnerCredits: view.opponent.credits,
      maximumRunnerAccessSuccessProbability: { numerator: 0, denominator: 1 },
    });
  expect(path(2)).toMatchObject({ knowledge: "known", protectsScore: false });
  expect(path(1)).toMatchObject({
    knowledge: "unknown",
    unknownReason: "invalid_effective_run_quote",
  });
});

it("distinguishes a funded access tax from a stop on the prepared path", () => {
  const model = currentPosition("central-tax", [490, 408, 432], [141]);
  giveRunnerFourPoints(model);
  model.board
    .withCorpHqSize(0)
    .withCorpCardInHq(408)
    .withCorpCredits(13)
    .withRunnerCredits(7)
    .withRunnerProgramInstalled(141)
    .withCorpIceOnServer("hq", 490);
  const input = model.readInput();
  const { claims } = corpServerProtectionClaims(input, undefined, {
    includeMaterialTax: true,
  });
  expect(claims.find((c) => c.serverId === "hq")).toMatchObject({
    credits: printedRez(490),
    effect: "tax",
  });
  expect(
    corpCentralRezShortfall(input, undefined, {
      credits: 11,
      clicks: 0,
      corpCreditGainDebt: 0,
    }),
  ).toMatchObject({ server: "hq", gap: 2, window: "current" });
  const after = { credits: 11, clicks: 0, corpCreditGainDebt: 0 };
  const free = { kind: "discretionary_head" } as const;
  expect(
    corpCentralRezShortfall(input, undefined, after, free),
  ).toBeUndefined();
  expect(
    corpCentralRezShortfall(input, undefined, after, {
      ...free,
      protectTax: true,
    }),
  ).toMatchObject({ server: "hq", gap: 2 });
  expect(
    corpCentralRezShortfall(
      input,
      undefined,
      { ...after, clicks: 2 },
      {
        ...free,
        protectTax: true,
      },
    ),
  ).toBeUndefined();
});

it("needs neither extra savings nor a second activation behind an active stop", () => {
  const model = currentPosition("already-protected", [444, 491, 408, 432, 92]);
  giveRunnerFourPoints(model);
  model.board
    .withCorpHqSize(0)
    .withCorpCardInHq(408)
    .withCorpCredits(3)
    .withRunnerCredits(6)
    .withRezzedCorpIceOnServer("hq", 491)
    .withCorpIceOnServer("hq", 444);
  const input = model.readInput();
  expect(
    corpServerProtectionClaims(input).claims.some((c) => c.serverId === "hq"),
  ).toBe(false);
  expect(corpSpendConsumesKnownCentralRezReserve(input, undefined, 2, 0)).toBe(
    false,
  );
  const allocation = allocateCorpCentralDefenseFromAiFacts({ input });
  expect(allocation).toMatchObject({
    status: "known",
    evidence: { hq: { threat: "terminal" } },
  });
  expect(
    corpTerminalCentralRezReserveSignals(input, allocation, [], []).some(
      (s) => s.serverId === "hq",
    ),
  ).toBe(false);
  model.board.withRezzedCorpIceOnServer("hq", 92);
  const active = corpServerProtectionClaims(model.readInput());
  expect(active.unknownServerIds).not.toContain("hq");
  expect(active.claims.some((c) => c.serverId === "hq")).toBe(false);
});

it("replaces a temporary spend only with real remaining basic income after debt", () => {
  const model = currentPosition("restore-advance", [444, 408, 406, 432]);
  giveRunnerFourPoints(model);
  model.board
    .withCorpHqSize(0)
    .withCorpCardInHq(408)
    .withCorpCredits(4)
    .withRunnerCredits(6)
    .withCorpIceOnServer("hq", 444)
    .withCorpRemoteRoot("r1", 406);
  model.state.corp.clicks = 2;
  const input = model.readInput();
  const after = apply(
    model.state,
    input.legalActions.find((a) => a.type === "advance_card")!,
  );
  expect(after.corp.credits).toBe(3);
  const budget = {
    credits: after.corp.credits,
    clicks: after.corp.clicks,
    corpCreditGainDebt: 0,
  };
  const free = { kind: "discretionary_head" } as const;
  expect(
    corpCentralRezShortfall(input, undefined, budget, free),
  ).toBeUndefined();
  // A separately quoted route already owns its remaining click.
  expect(corpCentralRezShortfall(input, undefined, budget)).toMatchObject({
    gap: 1,
  });
  expect(
    corpCentralRezShortfall(input, undefined, { ...budget, clicks: 0 }, free),
  ).toMatchObject({ gap: 1 });
  expect(
    corpCentralRezShortfall(
      input,
      undefined,
      { ...budget, corpCreditGainDebt: 1 },
      free,
    ),
  ).toMatchObject({ gap: 1 });
  const funded = apply(
    after,
    getLegalActions(after, "corp").find((a) => a.type === "gain_credit")!,
  );
  expect(funded.corp.credits).toBe(printedRez(444));
  const replay = replayEvents(
    model.state,
    funded.eventLog.slice(model.state.eventLog.length),
  );
  expect(replay.ok && replay.actualFinalStateHash).toBe(hashState(funded));
});

it("preserves the cheapest proven HQ stop after a funded advance", () => {
  const model = currentPosition("central-reserve", [449, 491, 408, 406]);
  model.board
    .withCorpCredits(3)
    .withRunnerCredits(0)
    .withCorpCardInHq(408)
    .withCorpIceOnServer("hq", 449)
    .withCorpIceOnServer("hq", 491)
    .withCorpRemoteRoot("r1", 406);
  const input = model.readInput();
  const advance = input.legalActions.find(
    (action) => action.type === "advance_card",
  )!;
  const after = apply(model.state, advance);
  expect(after.corp.credits).toBe(2);
  const hqClaim = (current: GameState) =>
    corpServerProtectionClaims(model.readInput(current)).claims.find(
      (claim) => claim.serverId === "hq",
    );
  const cheap = model.state.corp.servers.find((s) => s.id === "hq")!.ice.find(
    (id) => model.state.cardInstances[id]!.definitionId === 449,
  )!;
  expect(hqClaim(model.state)).toMatchObject({ credits: printedRez(449), iceIds: [cheap] });
  expect(hqClaim(after)).toMatchObject({
    credits: printedRez(449),
    iceIds: [cheap],
  });
  expect(
    corpSpendConsumesKnownCentralRezReserve(
      input,
      allocateCorpCentralDefenseFromAiFacts({ input }),
      after.corp.credits,
      after.corp.clicks,
    ),
  ).toBe(false);
});

it("preserves simultaneous central stops and credits only the exact prepaid ICE", () => {
  const model = currentPosition("joint-central-reserve", [449, 450, 408, 406]);
  model.board
    .withCorpCredits(3)
    .withRunnerCredits(0)
    .withCorpCardInHq(408)
    .withCorpIceOnServer("hq", 449)
    .withCorpIceOnServer("rd", 450)
    .withCorpRemoteRoot("r1", 406);
  model.state.corp.clicks = 1;
  const input = model.readInput();
  const allocation = allocateCorpCentralDefenseFromAiFacts({ input });
  const claims = corpServerProtectionClaims(input).claims;
  expect(claims).toEqual(
    expect.arrayContaining([
      expect.objectContaining({ serverId: "hq", credits: 1 }),
      expect.objectContaining({ serverId: "rd", credits: 2 }),
    ]),
  );
  const advance = input.legalActions.find(
    (action) => action.type === "advance_card",
  )!;
  const after = apply(model.state, advance);
  expect(after.corp.clicks).toBe(0);
  expect(
    corpSpendConsumesKnownCentralRezReserve(
      input,
      allocation,
      after.corp.credits,
      after.corp.clicks,
    ),
  ).toBe(true);

  const paidIceInstanceId = model.state.corp.servers.find((s) => s.id === "hq")!.ice[0]!;
  const otherIceInstanceId = model.state.corp.servers.find((s) => s.id === "rd")!.ice[0]!;
  expect(claims.find((claim) => claim.serverId === "hq")!.iceIds).toEqual([paidIceInstanceId]);
  expect(claims.find((claim) => claim.serverId === "rd")!.iceIds).toEqual([otherIceInstanceId]);
  const comparePaidProfile = (iceId: string, paid: number) =>
    corpSpendConsumesKnownCentralRezReserve(
      input, allocation, model.state.corp.credits - paid, 0, {
        kind: "bound_fixed_rez_profile",
        paidIceInstanceId: iceId,
      },
    );
  // Either actually prepaid source leaves just enough for the other.
  expect(comparePaidProfile(paidIceInstanceId, printedRez(449))).toBe(false);
  expect(comparePaidProfile(otherIceInstanceId, printedRez(450))).toBe(false);
  // A foreign, non-claimed source never releases these central reserves.
  expect(comparePaidProfile("different-ice", printedRez(449))).toBe(true);
});

it("quotes the dependent inner stop before rezzing the outer ICE", () => {
  const model = currentPosition("dependent-fort-rez", [89, 449, 408], [248]);
  model.board
    .withCorpCredits(10)
    .withRunnerCredits(5)
    .withRunnerProgramInstalled(248)
    .withCorpRemoteRoot("r1", 408)
    .withRezzedCorpIceOnServer("r1", 89)
    .withCorpIceOnServer("r1", 449)
    .withCorpHqSize(5);
  model.state.runner.memoryUsed = 1;
  const hash = hashState(model.state);
  const input = model.readInput();
  const { playerView: view } = input;
  const fort = view.servers.find((server) => server.id === "r1")!;
  const [inner, outer] = fort.ice;
  expect(inner!.effectiveRunQuote?.subroutines).toEqual([]);
  expect(fort.corpRemoteRezPlanning).toMatchObject({
    kind: "projected",
    complete: true,
    stateVersion: view.stateVersion,
    iceOrder: [inner!.instanceId, outer!.instanceId],
  });
  const rig = view.opponent.rig!;
  const assess = (rezPlanning: typeof fort.corpRemoteRezPlanning) =>
    assessCorpRemoteMaturityFromVisibleServer({
      observedAtStateVersion: view.stateVersion,
      targetServerId: "r1",
      targetBand: "score_window",
      serverIce: fort.ice,
      serverRoot: fort.root,
      ...(rezPlanning ? { rezPlanning } : {}),
      runnerRig: rig,
      runnerCreditBudget: runnerRunPathCreditBudgetWithVisiblePools(
        view.opponent.credits,
        rig,
      ),
      availableCorpRezCredits: view.own.credits,
      ...(view.traceRulesProfile
        ? { traceRulesProfile: view.traceRulesProfile }
        : {}),
    });
  expect(assess(fort.corpRemoteRezPlanning)).toMatchObject({
    knowledge: "known",
    fundedTargetReached: true,
    fundedPath: { accessStatus: "blocked" },
  });
  expect(assess(undefined)).toMatchObject({
    knowledge: "known",
    fundedTargetReached: false,
    rezSearchIncomplete: true,
  });
  expect(assess(undefined)).not.toHaveProperty("minimumRezFundingGap");
  expect(assess(undefined)).not.toHaveProperty("minimumSatisfyingStagedIceIds");
  expect(
    buildAiDecisionInputDto(input).playerView.servers.find(
      (server) => server.id === "r1",
    )?.corpRemoteRezPlanning,
  ).toEqual(fort.corpRemoteRezPlanning);
  const plan = fort.corpRemoteRezPlanning!;
  const stale = { ...plan, stateVersion: view.stateVersion - 1 };
  expect(assess(stale)).toEqual(assess(undefined));
  expect(
    buildAiDecisionInputDto({
      ...input,
      playerView: {
        ...view,
        servers: view.servers.map((server) =>
          server === fort ? { ...fort, corpRemoteRezPlanning: stale } : server,
        ),
      },
    }).playerView.servers.find((server) => server.id === "r1")
      ?.corpRemoteRezPlanning,
  ).toBeUndefined();
  expect(
    getPlayerView(model.state, "runner", {
      includeCorpRemotePlanning: true,
    }).servers.find((server) => server.id === "r1")?.corpRemoteRezPlanning,
  ).toBeUndefined();
  expect(hashState(model.state)).toBe(hash);

  const ended = apply(
    model.state,
    getLegalActions(model.state, "corp").find(
      (action) => action.type === "end_turn",
    )!,
  );
  const running = apply(
    ended,
    getLegalActions(ended, "runner").find(
      (action) =>
        action.type === "start_run" && action.payload?.serverId === "r1",
    )!,
  );
  const rezzed = apply(
    running,
    getLegalActions(running, "corp").find(
      (action) =>
        action.type === "rez_ice" && action.source === outer!.instanceId,
    )!,
  );
  expect(rezzed.corp.credits).toBe(running.corp.credits - 1);
  expect(
    getPlayerView(rezzed, "corp")
      .servers.find((server) => server.id === "r1")!
      .ice[0]!.effectiveRunQuote?.subroutines.map(
        (subroutine) => subroutine.type,
      ),
  ).toEqual(["end_the_run"]);
  const replay = replayEvents(
    model.state,
    rezzed.eventLog.slice(model.state.eventLog.length),
  );
  expect(replay.ok && hashState(replay.state)).toBe(hashState(rezzed));
});

it.each([
  { ice: 450, rez: 2, stealTax: false, veto: false },
  { ice: 450, rez: 2, stealTax: true, veto: true },
  { ice: 474, rez: 6, stealTax: false, veto: true },
])(
  "only releases a pure break surcharge on HQ (ICE $ice, steal tax $stealTax)",
  ({ ice, rez, stealTax, veto }) => {
    const { state, board, readInput } = currentPosition(
      "hq-score-access",
      [418, 432, ice, 578],
      [141],
    );
    state.agendaPointsToWin = 3;
    board
      .withCorpHqSize(0)
      .withCorpCredits(rez + 1)
      .withCorpCardInHq(432)
      .withCorpRemoteRoot("r1", 418)
      .withCorpIceOnServer("hq", ice)
      .withRunnerProgramInstalled(141)
      .withRunnerCredits(12);
    state.runner.memoryUsed = 1;
    if (stealTax)
      board.withCorpRemoteRoot("hq", 578, 0, { faceup: true, rezzed: true });
    const input = readInput();
    const agenda = state.corp.servers.find((s) => s.id === "r1")!.root[0]!;
    const claim = {
      kind: "funded_terminal_score_admission" as const,
      leavingHqCardId: agenda,
    };
    expect(
      corpServerProtectionClaims(input, agenda, {
        centralOnly: true,
        terminalOnly: true,
        includeMaterialTax: true,
      }).claims,
    ).toMatchObject([{ serverId: "hq", credits: rez }]);
    expect(
      corpSpendConsumesKnownCentralRezReserve(
        input,
        undefined,
        rez - 1,
        0,
        claim,
      ),
    ).toBe(true);
    expect(
      corpSpendConsumesKnownCentralRezReserve(input, undefined, rez - 1, 0, {
        ...claim,
        securedAgendaPoints: 2,
      }),
    ).toBe(veto);
  },
);

it.each([3, 2])("carries debt through payout of %i, installation and the last funding click", (stored) => {
  const model = currentPosition("bank-reserve", [530, 449, 450, 691]);
  model.board
    .withCorpHqSize(0)
    .withCorpCredits(2)
    .withRunnerCredits(0)
    .withCorpIceOnServer("rd", 691)
    .withCorpRemoteRoot("r1", 530, 0, { rezzed: true, faceup: true })
    .withRezzedCorpIceOnServer("r1", 449)
    .withCorpCardInHq(450);
  const state = model.state;
  const bank = state.corp.servers.find((s) => s.id === "r1")!.root[0]!;
  state.cardInstances[bank]!.counters = { bit: stored };
  state.corp.clicks = 3;
  state.actionEconomy = { ...state.actionEconomy, corpCreditForfeitDebt: { remaining: 1 } };
  const input = model.readInput();
  const reserve = input.playerView.servers.find((s) => s.id === "rd")!.ice[0]!;
  expect(reserve.effectiveRezCostQuote).toMatchObject({ complete: true, finalCredits: 4 });
  const payout = input.legalActions.find((a) =>
    a.source === bank && a.payload?.hostedCreditTakeAmount === stored
  )!;
  const place = (a: LegalAction) =>
    a.type === "install_card" && a.payload?.placement === "ice" && a.payload.serverId === "r1";
  const install = input.legalActions.find(place)!;
  const candidate = buildActionSemanticCandidates(input).find(
    (entry) => entry.actionId === install.actionId,
  )!;
  const paid = apply(structuredClone(state), payout);
  const own = model.readInput(paid).playerView.own;
  expect(own.credits).toBe(2 + stored - 1);
  expect(own.corpCreditGainDebt ?? 0).toBe(0);
  const placed = apply(paid, getLegalActions(paid, "corp").find(place)!);
  const funded = apply(placed, getLegalActions(placed, "corp").find((a) => a.type === "gain_credit")!);
  expect(funded.corp.credits).toBe(stored + 1);
  const replay = replayEvents(state, funded.eventLog.slice(state.eventLog.length));
  expect(replay.ok && hashState(replay.state)).toBe(hashState(funded));
  const result = corpGlobalDefenseInstallRouteAssessment(
    input, candidate, "r1", allocateCorpCentralDefenseFromAiFacts({ input }),
    CORP_DEFENSE_DOMAIN_SIGNAL_FACTS,
    { credits: own.credits, clicks: own.clicks, corpCreditGainDebt: own.corpCreditGainDebt ?? 0 },
  );
  expect(result).toMatchObject({
    knowledge: "known",
    evidenceCode: stored === 3
      ? "corp_ice_install_cannot_reduce_engine_certified_zero_access_probability"
      : "corp_additional_ice_install_consumes_known_central_rez_reserve:rd",
  });
});
