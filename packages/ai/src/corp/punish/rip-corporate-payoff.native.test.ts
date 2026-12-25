import {
  applyAction,
  getLegalActions,
  hashState,
  replayEvents,
} from "@netgrid/engine";
import { DEMO_DECKS, type GameState, type Side } from "@netgrid/shared";
import { afterEach, expect, it } from "vitest";
import {
  bindCounterOccurrences,
  bindExchangeTargets,
  chooseExchangeValue,
  corporateBribery,
  hiddenInformation,
  insiderNegotiations,
  insiderNegotiationFixture,
  corporatePayoff,
  payoffFixture,
  playPayoff,
  playRunnerNegotiation,
  runnerNegotiationFixture,
  wnsLicense,
  retractionOffer,
  publicKnowledge,
} from "../../../../../tests/cards/negotiated-exchange/fixture";
import {
  apply,
  removeEverywhere,
  scoreCorpAgendaForTest,
  toCorpTurnFromRunnerMain,
} from "../../../../engine/src/test-fixtures/mechanic-smoke-fixtures";
import { trashCorpRdTopFacedown } from "../../../../engine/src/game/hidden-zone/corp-rd-trash";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import { resetResidentPlanPortfolioMemory } from "../../plans/resident-plan-portfolio-memory";
import { buildAiDecisionInput } from "../../runtime/ai-decision-input";

afterEach(resetResidentPlanPortfolioMemory);

function take(
  s: GameState,
  side: Side,
  moduleId: string | null,
  branch: string,
  sourceId = corporatePayoff,
) {
  const cards =
    side === "corp"
      ? [
          ...DEMO_DECKS.demo_corp_001.cards,
          ...(sourceId === hiddenInformation ||
          sourceId === retractionOffer ||
          sourceId === insiderNegotiations ||
          sourceId === wnsLicense
            ? []
            : [{ id: sourceId, quantity: 1 }]),
        ]
      : [
          ...DEMO_DECKS.demo_runner_001.cards,
          ...(sourceId === hiddenInformation ||
          sourceId === retractionOffer ||
          sourceId === insiderNegotiations ||
          sourceId === wnsLicense
            ? [{ id: sourceId, quantity: 1 }]
            : []),
        ];
  const input = buildAiDecisionInput(s, side, {
    difficulty: "hard",
    profileId: `payoff-${branch}-${side}`,
    ownDeckSnapshot: {
      side,
      deckSnapshotId: `payoff-${branch}-${side}`,
      cards: cards.map(({ id, quantity }) => ({ cardId: id, quantity })),
    },
  });
  const d = chooseAiAction(input);
  const a = getLegalActions(s, side).find((x) => x.actionId === d.actionId);
  expect(d).toMatchObject({ fallbackUsed: false, timeoutUsed: false });
  expect(a).toBeDefined();
  const plan = d.decisionDebug?.planFirstDecision;
  if (moduleId) expect(plan?.selectedPlan?.moduleId).toBe(moduleId);
  expect(plan?.route).toMatchObject({
    actionId: a!.actionId,
    stateVersion: s.stateVersion,
    planInstanceId: plan?.leafExecutorInstanceId,
  });
  expect(plan?.route?.stepId).toBe(plan?.selectedStep?.stepId);
  const applied = applyAction(s, {
    matchId: s.matchId,
    side,
    actionId: a!.actionId,
    clientKnownStateVersion: s.stateVersion,
    ...(d.selectedChoices ? { selectedChoices: d.selectedChoices } : {}),
  });
  if (!applied.ok) throw Error(applied.error.message);
  return { action: a!, d, state: applied.state };
}

const corp = "corp.punish_campaign";
const runner = "runner.defense_and_recovery";

it("plays the 0-credit operation, binds three credits and the exposed Runner hardware, then the Runner decides natively", () => {
  const f = payoffFixture();
  // This is a pressure decision, not a race against a ready-to-score agenda.
  for (const server of f.start.corp.servers)
    server.root = server.root.filter((id) => id !== f.agenda);
  f.start.corp.rd.push(f.agenda);
  f.start.cardInstances[f.agenda]!.zone = { side: "corp", zone: "rd" };
  const other = f.start.corp.hq.filter((id) => id !== f.source);
  f.start.corp.hq = [f.source];
  for (const id of other) {
    f.start.corp.rd.push(id);
    f.start.cardInstances[id]!.zone = { side: "corp", zone: "rd" };
  }
  const launched = take(f.start, "corp", corp, "high");
  expect(launched.action).toMatchObject({
    type: "play_operation",
    source: f.source,
  });
  const priced = take(launched.state, "corp", corp, "high");
  expect(priced.state.pendingChoice?.negotiatedExchange?.amount).toBe(3);
  const addressed = take(priced.state, "corp", corp, "high");
  expect(
    addressed.state.pendingChoice?.negotiatedExchange?.targets,
  ).toMatchObject([{ instanceId: f.hardware, definitionId: 668 }]);
  const chosen = take(addressed.state, "runner", runner, "high");
  expect(chosen.state.specialZones?.removedFromGame.filter(
    id => !addressed.state.specialZones?.removedFromGame.includes(id),
  )).toEqual([f.hardware]);
  expect(chosen.state.runner.credits).toBe(5);
  expect(chosen.state.corp.credits).toBe(3);
  const noDeal = chooseExchangeValue(addressed.state, "decline");
  expect(noDeal.runner.rig.hardware).toContain(f.hardware);
  expect(noDeal.runner.credits).toBe(2);
  const earnInstead = apply(f.start, "corp", (a) => a.type === "gain_credit");
  expect(earnInstead.runner.rig.hardware).toContain(f.hardware);
  expect(earnInstead.corp.credits).toBe(7);
  for (const after of [chosen.state, noDeal, earnInstead])
    expect(
      replayEvents(f.start, after.eventLog.slice(f.start.eventLog.length))
        .actualFinalStateHash,
    ).toBe(hashState(after));
});

it("declines the same replacement at one credit and verifies the worse legal acceptance", () => {
  const f = payoffFixture();
  const binding = chooseExchangeValue(playPayoff(f), 1);
  const addressed = chooseExchangeValue(binding, f.hardware);
  const declined = take(addressed, "runner", runner, "low");
  const worse = chooseExchangeValue(addressed, "accept");
  expect(declined.state.runner.rig.hardware).toContain(f.hardware);
  expect(declined.state.runner.credits).toBe(2);
  expect(worse.runner.rig.hardware).not.toContain(f.hardware);
  expect(worse.runner.credits).toBe(3);
});

function setupBribery() {
  const f = payoffFixture(corporateBribery);
  scoreCorpAgendaForTest(f.start, 588);
  const duplicate = Object.values(f.start.cardInstances).find(
    (card) => card.definitionId === 668 && card.instanceId !== f.hardware,
  )!;
  removeEverywhere(f.start, duplicate.instanceId);
  f.start.runner.rig.hardware.push(duplicate.instanceId);
  Object.assign(duplicate, {
    zone: { side: "runner", zone: "rig" },
    faceup: true,
    rezzed: true,
  });
  for (const id of f.start.corp.hq.filter((id) => id !== f.source)) {
    f.start.corp.rd.push(id);
    f.start.cardInstances[id]!.zone = { side: "corp", zone: "rd" };
  }
  f.start.corp.hq = [f.source];
  return { ...f, duplicate: duplicate.instanceId };
}

it("plays Bribery to bind two separate Runner installations and decides the offered point natively", () => {
  const f = setupBribery();
  const start = take(f.start, "corp", corp, "bribery", corporateBribery);
  expect(start.action).toMatchObject({
    type: "play_operation",
    source: f.source,
  });
  const offer = take(start.state, "corp", corp, "bribery", corporateBribery);
  expect(
    offer.state.pendingChoice?.negotiatedExchange?.targets
      ?.map((t) => t.instanceId)
      .sort(),
  ).toEqual([f.hardware, f.duplicate].sort());
  const accepted = take(
    offer.state,
    "runner",
    runner,
    "bribery",
    corporateBribery,
  );
  expect(accepted.state.runnerBonusAgendaPoints).toBe(1);
  expect(accepted.state.specialZones?.removedFromGame.filter(
    id => !offer.state.specialZones?.removedFromGame.includes(id),
  ).sort()).toEqual([f.hardware, f.duplicate].sort());
  const declined = chooseExchangeValue(offer.state, "decline");
  expect(declined.runnerBonusAgendaPoints).toBeUndefined();
  expect([...declined.runner.rig.hardware].sort()).toEqual([...f.start.runner.rig.hardware].sort());
  const alternative = apply(
    f.start,
    "corp",
    (action) => action.type === "gain_credit",
  );
  expect(alternative.corp.credits).toBe(7);
  expect([...alternative.runner.rig.hardware].sort()).toEqual([...f.start.runner.rig.hardware].sort());
});

it("does not offer an immediate Runner win, but the Runner accepts one if a Corp offers it", () => {
  const f = setupBribery();
  f.start.runnerBonusAgendaPoints = f.start.agendaPointsToWin - 1;
  const alternative = take(
    f.start,
    "corp",
    null,
    "bribery-avoid",
    corporateBribery,
  );
  expect(alternative.action.source).not.toBe(f.source);
  expect(alternative.state.winner ?? null).toBeNull();
  const realOffer = bindExchangeTargets(playPayoff(f), [
    f.hardware,
    f.duplicate,
  ]);
  const accepted = take(
    realOffer,
    "runner",
    runner,
    "bribery-win",
    corporateBribery,
  );
  expect(accepted.state.winner).toBe("runner");
});

it("plans Public Knowledge from hand, preserves agendas, and accepts useful unknown fort information", () => {
  const f = payoffFixture(publicKnowledge);
  for (const id of f.start.corp.hq.filter((id) => id !== f.source)) {
    f.start.corp.rd.push(id);
    f.start.cardInstances[id]!.zone = { side: "corp", zone: "rd" };
  }
  f.start.corp.hq = [f.source];
  const riskBoard = structuredClone(f);
  // A separate positive control keeps both hidden agendas in the actual choice.
  const riskGuard = take(
    playPayoff(riskBoard),
    "corp",
    corp,
    "knowledge-protect",
    publicKnowledge,
  );
  expect(
    riskGuard.state.pendingChoice?.negotiatedExchange?.targets?.map(
      (t) => t.definitionId,
    ),
  ).not.toContain(588);
  // Initial route comparison: no naked agenda in need of immediate fort defense.
  for (const id of f.installed.filter(
    (id) => f.start.cardInstances[id]?.definitionId === 588,
  )) {
    removeEverywhere(f.start, id);
    f.start.corp.rd.push(id);
    f.start.cardInstances[id]!.zone = { side: "corp", zone: "rd" };
  }
  const played = take(f.start, "corp", corp, "knowledge", publicKnowledge);
  expect(played.action).toMatchObject({
    type: "play_operation",
    source: f.source,
  });
  const choice = take(played.state, "corp", corp, "knowledge", publicKnowledge);
  const sealed = choice.state.pendingChoice?.negotiatedExchange;
  expect(sealed?.targets?.length).toBeGreaterThanOrEqual(2);
  expect(sealed?.targets?.map((t) => t.definitionId)).not.toContain(588);
  expect(sealed?.targets?.map((t) => t.definitionId)).toContain(1162);
  const accepted = take(
    choice.state,
    "runner",
    runner,
    "knowledge",
    publicKnowledge,
  );
  expect(accepted.state.corp.credits).toBe(
    6 + (sealed?.targets?.length ?? 0) * 2,
  );
  const decline = chooseExchangeValue(choice.state, "decline");
  expect(decline.corp.credits).toBe(6);
  const gainInstead = apply(
    f.start,
    "corp",
    (action) => action.type === "gain_credit",
  );
  expect(gainInstead.corp.credits).toBe(7);
  expect(
    gainInstead.eventLog.at(-1)?.publicPayload.publicRevealDefinitionIds,
  ).toBeUndefined();
});

it("declines an ICE-only Public Knowledge deal instead of paying the Corp for equally valuable public information", () => {
  const f = payoffFixture(publicKnowledge);
  const ice = f.installed.find(
    (id) => f.start.cardInstances[id]?.zone.zone === "serverIce",
  )!;
  const offer = bindExchangeTargets(playPayoff(f), [ice]);
  const declined = take(
    offer,
    "runner",
    runner,
    "knowledge-decline",
    publicKnowledge,
  );
  expect(declined.state.corp.credits).toBe(6);
  expect(
    declined.state.eventLog.at(-1)?.publicPayload.publicRevealDefinitionIds,
  ).toBeUndefined();
  const accepted = chooseExchangeValue(offer, "accept");
  expect(accepted.corp.credits).toBe(8);
  expect(
    accepted.eventLog.at(-1)?.publicPayload.publicRevealDefinitionIds,
  ).toBeTruthy();
});

it("plans Hidden Information as Runner, requests a price, binds separate counters and lets the Corp choose natively", () => {
  const f = runnerNegotiationFixture();
  for (const id of f.start.runner.grip.filter((id) => id !== f.source)) {
    f.start.runner.stack.push(id);
    f.start.cardInstances[id]!.zone = { side: "runner", zone: "stack" };
  }
  f.start.runner.grip = [f.source];
  const played = take(f.start, "runner", runner, "hidden", hiddenInformation);
  expect(played.action).toMatchObject({ type: "play_event", source: f.source });
  const price = take(
    played.state,
    "runner",
    runner,
    "hidden",
    hiddenInformation,
  );
  expect(price.state.pendingChoice?.negotiatedExchange?.amount).toBe(2);
  const bound = take(
    price.state,
    "runner",
    runner,
    "hidden",
    hiddenInformation,
  );
  expect(
    bound.state.pendingChoice?.negotiatedExchange?.virusCounters,
  ).toHaveLength(2);
  const accept = take(bound.state, "corp", corp, "hidden", hiddenInformation);
  expect(accept.state.corp.credits).toBe(4);
  expect(accept.state.runner.credits).toBe(4);
  const decline = chooseExchangeValue(bound.state, "decline");
  expect(decline.corp.credits).toBe(6);
  expect(decline.runner.credits).toBe(2);
  const alternative = apply(f.start, "runner", (a) => a.type === "gain_credit");
  expect(alternative.runner.credits).toBe(3);
  expect(alternative.corp.credits).toBe(6);
});

it("declines overpaying for one public virus counter although acceptance could remove it", () => {
  const f = runnerNegotiationFixture();
  const offer = bindCounterOccurrences(
    chooseExchangeValue(playRunnerNegotiation(f), 4),
    [`ice:${f.ownUnrezzed}:bug`],
  );
  const decision = take(
    offer,
    "corp",
    corp,
    "hidden-expensive",
    hiddenInformation,
  );
  expect(decision.state.corp.credits).toBe(6);
  expect(decision.state.cardInstances[f.ownUnrezzed]?.counters?.bug).toBe(2);
  const accepted = chooseExchangeValue(offer, "accept");
  expect(accepted.corp.credits).toBe(2);
  expect(accepted.cardInstances[f.ownUnrezzed]?.counters?.bug).toBe(1);
});

it("plans Retraction Offer from the grip and buys exactly one point if the price is tolerable", () => {
  const f = runnerNegotiationFixture(retractionOffer);
  f.start.corp.badPublicity = 3;
  for (const id of f.start.runner.grip.filter((id) => id !== f.source)) {
    f.start.runner.stack.push(id);
    f.start.cardInstances[id]!.zone = { side: "runner", zone: "stack" };
  }
  f.start.runner.grip = [f.source];
  const played = take(f.start, "runner", runner, "retraction", retractionOffer);
  expect(played.action).toMatchObject({ type: "play_event", source: f.source });
  const price = take(
    played.state,
    "runner",
    runner,
    "retraction",
    retractionOffer,
  );
  expect(price.state.pendingChoice?.negotiatedExchange).toMatchObject({
    stage: "response",
    amount: 2,
    badPublicityBefore: 3,
  });
  const accepted = take(
    price.state,
    "corp",
    corp,
    "retraction",
    retractionOffer,
  );
  expect(accepted.state).toMatchObject({
    corp: { credits: 4, badPublicity: 2 },
    runner: { credits: 4 },
  });
  const decline = chooseExchangeValue(price.state, "decline");
  expect(decline).toMatchObject({
    corp: { credits: 6, badPublicity: 3 },
    runner: { credits: 2 },
  });
  const alternative = apply(f.start, "runner", (a) => a.type === "gain_credit");
  expect(alternative.runner.credits).toBe(3);
  expect(alternative.corp.badPublicity).toBe(3);
});

it("declines the expensive one-point retraction rather than exhausting the Corp pool", () => {
  const f = runnerNegotiationFixture(retractionOffer);
  f.start.corp.badPublicity = 1;
  const offer = chooseExchangeValue(playRunnerNegotiation(f), 5);
  const choice = take(
    offer,
    "corp",
    corp,
    "retraction-decline",
    retractionOffer,
  );
  expect(choice.state).toMatchObject({
    corp: { credits: 6, badPublicity: 1 },
    runner: { credits: 2 },
  });
  const costlier = chooseExchangeValue(offer, "accept");
  expect(costlier).toMatchObject({
    corp: { credits: 1, badPublicity: 0 },
    runner: { credits: 7 },
  });
});

it("plans Insider Negotiations from hand to shorten R&D and offers a physical scored point", () => {
  const f = insiderNegotiationFixture();
  f.start.runnerBonusAgendaPoints = 1;
  trashCorpRdTopFacedown(f.start, f.start.corp.rd.length - 10, "system");
  for (const id of f.start.runner.grip.filter((id) => id !== f.source)) {
    f.start.runner.stack.push(id);
    f.start.cardInstances[id]!.zone = { side: "runner", zone: "stack" };
  }
  f.start.runner.grip = [f.source];
  const played = take(
    f.start,
    "runner",
    runner,
    "insider",
    insiderNegotiations,
  );
  expect(played.action).toMatchObject({ type: "play_event", source: f.source });
  const price = take(
    played.state,
    "runner",
    runner,
    "insider",
    insiderNegotiations,
  );
  expect(price.state.pendingChoice?.negotiatedExchange).toMatchObject({
    stage: "response",
    amount: 1,
  });
  const accepted = take(
    price.state,
    "corp",
    corp,
    "insider",
    insiderNegotiations,
  );
  expect(accepted.state.corp.rd).toHaveLength(4);
  expect(accepted.state.corpBonusAgendaPoints).toBe(1);
  expect(accepted.state.runnerBonusAgendaPoints).toBe(1);
  const decline = chooseExchangeValue(price.state, "decline");
  expect(decline.corp.rd).toHaveLength(10);
  const alternative = apply(f.start, "runner", (a) => a.type === "gain_credit");
  expect(alternative.runner.credits).toBe(3);
  expect(alternative.corp.rd).toHaveLength(10);
});

it("declines the same scored point at a deckout threat except when it wins on resolution", () => {
  const f = insiderNegotiationFixture();
  trashCorpRdTopFacedown(f.start, f.start.corp.rd.length - 4, "system");
  const offer = chooseExchangeValue(playRunnerNegotiation(f), 1);
  const denied = take(offer, "corp", corp, "insider-deny", insiderNegotiations);
  expect(denied.state.corp.rd).toHaveLength(4);
  const lossRisk = chooseExchangeValue(offer, "accept");
  expect(lossRisk.corp.rd).toHaveLength(0);
  expect(lossRisk.winner ?? null).toBeNull();
  f.start.corpBonusAgendaPoints = f.start.agendaPointsToWin - 1;
  const terminal = chooseExchangeValue(playRunnerNegotiation(f), 1);
  const accepted = take(
    terminal,
    "corp",
    corp,
    "insider-win",
    insiderNegotiations,
  );
  expect(accepted.state.winner).toBe("corp");
  expect(accepted.state.corp.rd).toHaveLength(0);
});

it("natively chooses WNS in a bad-publicity race but not instead of a near agenda win", () => {
  const f = runnerNegotiationFixture(wnsLicense);
  f.start.runner.credits = 12;
  f.start.corp.badPublicity = 5;
  for (const id of f.start.runner.grip.filter((id) => id !== f.source)) {
    f.start.runner.stack.push(id);
    f.start.cardInstances[id]!.zone = { side: "runner", zone: "stack" };
  }
  f.start.runner.grip = [f.source];
  const installed = take(
    f.start,
    "runner",
    runner,
    "wns-publicity-race",
    wnsLicense,
  );
  expect(installed.action).toMatchObject({
    type: "install_card",
    source: f.source,
  });
  expect(installed.state.runner.rig.resources).toContain(f.source);
  expect(installed.state.runner.credits).toBe(7);
  const alternative = apply(f.start, "runner", (a) => a.type === "gain_credit");
  expect(alternative.runner.credits).toBe(13);
  f.start.runnerBonusAgendaPoints = f.start.agendaPointsToWin - 1;
  const keepAgendaWin = take(
    f.start,
    "runner",
    null,
    "wns-agenda-race",
    wnsLicense,
  );
  expect(keepAgendaWin.state.runner.rig.resources).not.toContain(f.source);
  const excludedAlternative = apply(
    f.start,
    "runner",
    (a) => a.type === "install_card" && a.source === f.source,
  );
  expect(excludedAlternative.runner.rig.resources).toContain(f.source);
});

it("the Corp does not take a legal WNS trash that immediately hands the Runner the agenda win", () => {
  const f = runnerNegotiationFixture(wnsLicense);
  f.start.runner.credits = 12;
  const installed = apply(
    f.start,
    "runner",
    (a) => a.type === "install_card" && a.source === f.source,
  );
  installed.runner.tags = 1;
  installed.runnerBonusAgendaPoints = installed.agendaPointsToWin;
  const next = toCorpTurnFromRunnerMain(installed);
  const main = getLegalActions(next, "corp").some(
    (a) => a.type === "mandatory_draw",
  )
    ? apply(next, "corp", (a) => a.type === "mandatory_draw")
    : next;
  const choice = take(main, "corp", null, "wns-avoid-gift", wnsLicense);
  expect(choice.state.runner.rig.resources).toContain(f.source);
  expect(choice.state.winner ?? null).toBeNull();
  const losing = apply(
    main,
    "corp",
    (a) => a.type === "trash_resource" && a.payload?.cardId === f.source,
  );
  expect(losing.winner).toBe("runner");
  expect(losing.gameEndReason).toBe("agenda_points");
});
