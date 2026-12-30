import {
  applyAction,
  createGame,
  hashState,
  replayEvents,
  validateGameState,
} from "@netgrid/engine";
import {
  ORIGINALSET_DEFAULT_DECKS,
  type DeckDefinition,
} from "@netgrid/shared";
import { afterEach, expect, it } from "vitest";
import { scoreRunnerAgendaForTest } from "../../../../engine/src/test-fixtures/mechanic-smoke-fixtures";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import { RealEngineFixtureBuilder } from "../../evaluation/real-engine-fixture-builder";
import { resetResidentPlanPortfolioMemory } from "../../plans/resident-plan-portfolio-memory";
import { buildAiDecisionInput } from "../../runtime/ai-decision-input";
import { corpCentralRezShortfall } from "./corp-defense-domain-signals";
import { readCorpActionRiskProjection } from "./corp-action-risk-projection";
import {
  assessCorpAgendaWindowRisk,
  corpPersistentRezTerminalReserveAfterAction,
  type AgendaRiskNotes,
} from "./corp-agenda-window-risk";
import { corpServerProtectionClaims } from "./corp-server-protection-reserve";
import { agendaAccessEntries } from "./agenda-access-budget";
import { buildActionSemanticCandidates } from "../../action-semantic-candidate";
import { visibleSourceDefinitionsByInstanceId } from "../../runtime/visible-source-definitions";
import { buildActionCardSemanticProfilesByDefinitionId } from "../../actions/action-card-semantic-profiles";
import type { AiDecisionInput } from "@netgrid/shared";

afterEach(resetResidentPlanPortfolioMemory);
const corpDeck: DeckDefinition = {
  id: "structured-support-joint-budget",
  name: "Structured support joint budget",
  side: "corp",
  identity: ORIGINALSET_DEFAULT_DECKS.corp.identity,
  cards: [
    { id: 5, quantity: 5 },
    { id: 8, quantity: 2 },
    { id: 409, quantity: 2 },
    { id: 99, quantity: 1 },
    { id: 450, quantity: 1 },
    { id: 473, quantity: 1 },
    { id: 12, quantity: 1 },
    { id: 529, quantity: 1 },
    { id: 562, quantity: 1 },
    { id: 16, quantity: 1 },
    { id: 404, quantity: 10 },
  ],
};
function fixture(
  credits = 13,
  runnerCredits = 14,
  sourceDef = 529,
  extraIce = false,
) {
  const state = createGame({
    seed: `structured-support-joint-${credits}-${runnerCredits}-${sourceDef}-${extraIce}`,
    setupMode: "completed",
    traceRulesProfile: "classic_blind",
    corpDeck,
    runnerDeck: {
      id: "structured-support-joint-runner",
      name: "Runner",
      side: "runner",
      identity: ORIGINALSET_DEFAULT_DECKS.runner.identity,
      cards: [{ id: 251, quantity: 12 }],
    },
  });
  const builder = RealEngineFixtureBuilder.forState(state)
    .withCorpHqSize(0)
    .withCorpCardInHq(8)
    .withCorpIceOnServer("hq", 473)
    .withRezzedCorpIceOnServer("hq", 12)
    .withCorpIceOnServer("rd", 99)
    .withRezzedCorpIceOnServer("rd", 450)
    .withCorpRemoteRoot("r1", sourceDef)
    .withRunnerProgramInstalled(251)
    .withRunnerCredits(runnerCredits)
    .withRunnerGripSize(3)
    .withCorpCredits(credits);
  if (extraIce) builder.withCorpIceOnServer("hq", 16);
  if (sourceDef === 562) builder.withCorpIceOnServer("r1", 16);
  scoreRunnerAgendaForTest(state, 409);
  scoreRunnerAgendaForTest(state, 409);
  state.phase = "corp_action_phase";
  state.timingPoint = "corp_action.main";
  state.corp.clicks = 0;
  expect(validateGameState(state).ok).toBe(true);
  const input = buildAiDecisionInput(state, "corp", {
    difficulty: "normal",
    ownDeckSnapshot: {
      side: "corp",
      deckSnapshotId: corpDeck.id,
      cards: corpDeck.cards.map(({ id, quantity }) => ({
        cardId: id,
        quantity,
      })),
    },
  });
  const rez = input.legalActions.find((a) => a.type === "rez_card")!;
  expect({
    credits: rez.costs.reduce((sum, cost) => sum + (cost.credits ?? 0), 0),
    clicks: rez.costs.reduce((sum, cost) => sum + (cost.clicks ?? 0), 0),
    otherCosts: rez.costs.flatMap(({ credits, clicks, ...other }) =>
      Object.values(other).filter((value) => value !== undefined),
    ),
  }).toEqual({ credits: sourceDef === 529 ? 1 : 2, clicks: 0, otherCosts: [] });
  const wait = input.legalActions.find((a) => a.type === "end_turn")!;
  const q = readCorpActionRiskProjection(input, rez),
    w = readCorpActionRiskProjection(input, wait);
  if (
    !q.complete ||
    !q.runnerWindow.complete ||
    !w.complete ||
    !w.runnerWindow.complete
  )
    throw Error("expected native bound windows");
  const before = {
    ...input,
    legalActions: [],
    playerView: {
      ...w.runnerWindow.projectedView,
      legalActions: [],
      publicEvents: [],
    },
  };
  const after = {
    ...input,
    legalActions: [],
    playerView: {
      ...q.runnerWindow.projectedView,
      legalActions: [],
      publicEvents: [],
    },
  };
  const notes: AgendaRiskNotes = new WeakMap();
  const waitRisk = assessCorpAgendaWindowRisk(before, 0, undefined, notes);
  const rezRisk = assessCorpAgendaWindowRisk(after, 0, undefined, notes);
  const claim = (i: typeof before) =>
    corpServerProtectionClaims(i, undefined, {
      centralOnly: true,
      availableCorpCredits: i.playerView.own.credits,
      terminalOnly: true,
      includeMaterialTax: false,
    });
  return {
    state,
    input,
    rez,
    before,
    after,
    waitRisk,
    rezRisk,
    notes,
    claim,
    quote: q,
  };
}
it("reprices the same funded physical terminal stop while the two-source joint budget remains unknown", () => {
  const { state, input, rez, before, after, waitRisk, rezRisk, notes, claim } =
    fixture();
  const hash = hashState(state);
  const hq = before.playerView.servers
    .find((s) => s.id === "hq")!
    .ice.find((c) => !c.rezzed)!;
  const rd = before.playerView.servers
    .find((s) => s.id === "rd")!
    .ice.find((c) => !c.rezzed)!;
  // Entire relevant optional ICE universe, not merely the selected union.
  expect(
    agendaAccessEntries(before).entries?.map((e) => [
      e.server.id,
      e.server.ice.filter((c) => !c.rezzed).map((c) => c.instanceId),
    ]),
  ).toEqual([
    ["hq", [hq.instanceId]],
    ["rd", [rd.instanceId]],
  ]);
  expect(waitRisk).toMatchObject({
    knowledge: "unknown",
    reason: "joint_defense_and_score_budget_unfunded",
  });
  expect(rezRisk).toMatchObject({
    knowledge: "unknown",
    reason: "joint_defense_and_score_budget_unfunded",
  });
  expect(notes.get(waitRisk)).toMatchObject({
    kind: "joint_budget",
    available: 13,
    rez: 15,
    shortfall: 2,
  });
  expect(notes.get(rezRisk)).toMatchObject({
    kind: "joint_budget",
    available: 12,
    rez: 13,
    shortfall: 1,
  });
  expect(claim(before)).toMatchObject({
    unknownServerIds: [],
    claims: [
      { serverId: "rd", credits: 13, iceIds: [rd.instanceId], terminal: true },
    ],
  });
  expect(claim(after)).toMatchObject({
    unknownServerIds: [],
    claims: [
      { serverId: "rd", credits: 11, iceIds: [rd.instanceId], terminal: true },
    ],
  });
  expect(
    corpCentralRezShortfall(
      input,
      undefined,
      { credits: 12, clicks: 0, corpCreditGainDebt: 0 },
      {
        kind: "discretionary_head",
        protectTax: false,
        paidIceInstanceId: rez.source,
      },
    ),
  ).toMatchObject({ server: "rd", claimCredits: 13, gap: 1 });
  for (const scope of [[], [hq.instanceId], [rd.instanceId]]) {
    const a = assessCorpAgendaWindowRisk(before, 0, new Set(scope));
    const b = assessCorpAgendaWindowRisk(after, 0, new Set(scope));
    expect(a.knowledge).toBe("known");
    expect(b.knowledge).toBe("known");
    if (a.knowledge !== "known" || b.knowledge !== "known")
      throw Error("unknown native subset");
    expect(b.maximumAccessiblePoints).toBeLessThanOrEqual(
      a.maximumAccessiblePoints,
    );
    expect(b.conditionalPointExposure).toBeLessThanOrEqual(
      a.conditionalPointExposure,
    );
    expect(b.jointRezCredits).toBeLessThanOrEqual(a.jointRezCredits);
  }
  expect(
    corpPersistentRezTerminalReserveAfterAction(
      input,
      candidateFor(input, rez.actionId),
      0,
    ),
  ).toBe(11);
  const decision = chooseAiAction(input);
  expect(decision).toMatchObject({
    actionId: rez.actionId,
    fallbackUsed: false,
    timeoutUsed: false,
  });
  expect(
    decision.decisionDebug?.planFirstDecision?.selectedPlan?.moduleId,
  ).toBe("corp.defend_servers");
  expect(hashState(state)).toBe(hash);
  const result = applyAction(state, {
    matchId: state.matchId,
    side: "corp",
    actionId: rez.actionId,
    clientKnownStateVersion: state.stateVersion,
  });
  if (!result.ok) throw Error(result.error.code);
  expect(result.state.corp.credits).toBe(12);
  expect(result.state.cardInstances[rez.source]!.rezzed).toBe(true);
  const replay = replayEvents(
    state,
    result.state.eventLog.slice(state.eventLog.length),
  );
  expect(replay.ok).toBe(true);
  expect(replay.actualFinalStateHash).toBe(hashState(result.state));
});

function candidateFor(input: AiDecisionInput, id: string) {
  return buildActionSemanticCandidates({
    legalActions: input.legalActions,
    observerSide: "corp",
    stateVersion: input.playerView.stateVersion,
    visibleSourceDefinitionsByInstanceId: visibleSourceDefinitionsByInstanceId(
      input.playerView,
    ),
    cardSemanticProfilesByDefinitionId:
      buildActionCardSemanticProfilesByDefinitionId(),
  }).find((c) => c.actionId === id)!;
}
it("does not reprice a native strength-only rez that loses the funded terminal stop", () => {
  const f = fixture(13, 14, 562);
  const original = hashState(f.state);
  expect(f.notes.get(f.waitRisk)).toMatchObject({
    kind: "joint_budget",
    shortfall: 2,
  });
  expect(f.after.playerView.own.credits).toBe(11);
  expect(f.rezRisk).toMatchObject({
    knowledge: "known",
    terminalAccessPossible: true,
    servers: expect.arrayContaining([
      expect.objectContaining({
        serverId: "rd",
        accessProbability: { numerator: 1, denominator: 1 },
      }),
    ]),
  });
  expect(
    corpPersistentRezTerminalReserveAfterAction(
      f.input,
      candidateFor(f.input, f.rez.actionId),
      0,
    ),
  ).toBeUndefined();
  expect(hashState(f.state)).toBe(original);
});
it("does not certify a third relevant optional ICE or a missing original full-stop claim", () => {
  const three = fixture(13, 14, 529, true);
  expect(
    agendaAccessEntries(three.before).entries?.flatMap((e) =>
      e.server.ice.filter((c) => !c.rezzed),
    ),
  ).toHaveLength(3);
  expect(
    corpPersistentRezTerminalReserveAfterAction(
      three.input,
      candidateFor(three.input, three.rez.actionId),
      0,
    ),
  ).toBeUndefined();
  const strong = fixture(13, 40);
  expect(
    strong
      .claim(strong.before)
      .claims.some((c) => c.serverId === "rd" && !c.effect),
  ).toBe(false);
  expect(
    corpPersistentRezTerminalReserveAfterAction(
      strong.input,
      candidateFor(strong.input, strong.rez.actionId),
      0,
    ),
  ).toBeUndefined();
});
it("retains independent reserves and cannot derive a route from an incomplete or altered scope quote", () => {
  const f = fixture();
  const c = candidateFor(f.input, f.rez.actionId);
  expect(
    corpPersistentRezTerminalReserveAfterAction(f.input, c, 1),
  ).toBeUndefined();
  const withQuote = (replacement: unknown) => ({
    ...f.input,
    legalActions: f.input.legalActions.map((a) =>
      a.actionId === f.rez.actionId
        ? {
            ...a,
            payload: {
              ...a.payload,
              corpActionRiskProjectionJson: JSON.stringify(replacement),
            },
          }
        : a,
    ),
  });
  expect(
    corpPersistentRezTerminalReserveAfterAction(
      withQuote({
        ...f.quote,
        runnerWindow: { complete: false, reason: "unsupported_effect" },
      }),
      c,
      0,
    ),
  ).toBeUndefined();
  const missing = structuredClone(f.quote);
  if (!missing.runnerWindow.complete) throw Error("expected complete");
  missing.runnerWindow.projectedView.servers =
    missing.runnerWindow.projectedView.servers.filter((s) => s.id !== "hq");
  expect(
    corpPersistentRezTerminalReserveAfterAction(withQuote(missing), c, 0),
  ).toBeUndefined();
});
