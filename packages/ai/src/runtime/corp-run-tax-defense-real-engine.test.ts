import { currentOffer } from "../test-fixtures/current-offer.test-support";
import { beforeEach, expect, it } from "vitest";
import {
  applyAction,
  createGameAfterSetup,
  getLegalActions,
  getPlayerView,
  hashState,
  replayEvents,
} from "@netgrid/engine";
import type { GameState, Side } from "@netgrid/shared";
import catalog from "../../../../data/decks/standard-deck-catalog-1.0.0.json";
import { RealEngineFixtureBuilder } from "../evaluation/real-engine-fixture-builder";
import { chooseCorpAction } from "../index";
import { resetResidentPlanPortfolioMemory } from "../plans/resident-plan-portfolio-memory";
import { buildAiDecisionInput } from "./ai-decision-input";
import { buildAiDecisionInputDto } from "../input-dto";
import { buildActionSemanticCandidates } from "../action-semantic-candidate";
import { projectExactCorpIceRezRoute } from "./corp-exact-ice-rez-route";

const RASMIN = 128;
const HOMING = 83;
const decks = Object.fromEntries(
  (["corp", "runner"] as const).map((side) => {
    const id =
      side === "corp"
        ? "standard_proteus_corp_hidden_node_control_2026_05_25"
        : "standard_proteus_runner_breaker_lab_2026_05_25";
    const d = catalog.decks.find((d) => d.standardDeckId === id)!;
    return [
      side,
      {
        id,
        name: d.name,
        side,
        identity: d.identityCardId,
        cards: d.cards.map((c) => ({ id: c.cardId, quantity: c.quantity })),
      },
    ];
  }),
);
beforeEach(() => resetResidentPlanPortfolioMemory());
const fixedTraceCorpDeck = {
  ...decks.corp!,
  id: `${decks.corp!.id}-fixed-trace`,
  cards: decks.corp!.cards.map((c) =>
    c.id === HOMING ? { ...c, id: 440 } : c,
  ),
};
function act(
  s: GameState,
  side: Side,
  id: string,
  selectedChoices?: Record<string, unknown>,
) {
  const result = applyAction(s, {
    matchId: s.matchId,
    side,
    actionId: id,
    clientKnownStateVersion: s.stateVersion,
    ...(selectedChoices ? { selectedChoices } : {}),
  });
  if (!result.ok) throw Error(result.error.message);
  return result.state;
}
function input(s: GameState, fixedTrace = false) {
  const corpDeck = fixedTrace ? fixedTraceCorpDeck : decks.corp!;
  return buildAiDecisionInput(s, "corp", {
    difficulty: "hard",
    ownDeckSnapshot: {
      deckSnapshotId: corpDeck.id,
      side: "corp",
      cards: corpDeck.cards.map((c) => ({
        cardId: c.id,
        quantity: c.quantity,
      })),
    },
  });
}
function fixture(
  kind: "pass_tax" | "trace" | "fixed_trace",
  runnerCredits: number,
) {
  let s = createGameAfterSetup({
    seed: `run-tax-${kind}`,
    corpDeck: kind === "fixed_trace" ? fixedTraceCorpDeck : decks.corp!,
    runnerDeck: decks.runner!,
    traceRulesProfile: "modern_open",
  });
  s = act(s, "corp", currentOffer(getLegalActions(s, "corp"), "mandatory_draw").actionId);
  const f = RealEngineFixtureBuilder.forState(s)
    .withCorpHqSize(0)
    .withCorpCredits(12)
    .withRunnerCredits(runnerCredits);
  if (kind === "pass_tax")
    f.withCorpRemoteRoot("hq", RASMIN)
      .withCorpIceOnServer("hq", 70)
      .withCorpIceOnServer("hq", 75)
      .withCorpIceOnServer("hq", 79);
  else
    f.withCorpIceOnServer(
      "hq",
      kind === "fixed_trace" ? 440 : HOMING,
    );
  s.corp.clicks = 0;
  s = act(s, "corp", currentOffer(getLegalActions(s, "corp"), "end_turn").actionId);
  const start = getLegalActions(s, "runner").find(
    (a) => a.type === "start_run" && a.payload?.serverId === "hq",
  )!;
  return act(s, "runner", start.actionId);
}

it("rezzes a pass toll before the first passage under Defense and forces pay or stop", () => {
  let s = fixture("pass_tax", 2);
  s.corp.credits = 4;
  const before = hashState(s);
  const decision = chooseCorpAction(input(s));
  const selected = getLegalActions(s, "corp").find(
    (a) => a.actionId === decision.actionId,
  )!;
  expect(selected.type).toBe("rez_card");
  expect(s.cardInstances[selected.source!]!.definitionId).toBe(RASMIN);
  expect(
    decision.decisionDebug?.planFirstDecision?.selectedPlan?.moduleId,
  ).toBe("corp.defend_servers");
  expect(hashState(s)).toBe(before);
  s = act(s, "corp", selected.actionId);
  let paid = 0;
  for (let steps = 0; s.run && steps < 30; steps++) {
    const side = s.activeSide;
    const actions = getLegalActions(s, side);
    const tax = actions.find(
      (a) =>
        a.payload?.fortRunWindowAbility ===
          "runner_pay_or_end_run_after_passing_ice_on_this_fort" &&
        a.payload?.decision === "pay",
    );
    const action =
      tax ??
      actions.find(
        (a) =>
          a.payload?.fortRunWindowAbility ===
            "runner_pay_or_end_run_after_passing_ice_on_this_fort" &&
          a.payload?.decision === "end_run",
      ) ??
      actions.find((a) => a.type === "decline_rez") ??
      actions.find((a) => a.type === "continue_run");
    if (!action) throw Error(`Unexpected fixture window ${s.timingPoint}`);
    if (tax) paid++;
    s = act(s, side, action.actionId);
  }
  expect(paid).toBe(2);
  expect(s.run).toBeUndefined();
  expect(s.runner.credits).toBe(0);
});

it("does not pay four credits for a weak current toll against a rich Runner", () => {
  const s = fixture("pass_tax", 20);
  s.corp.credits = 4;
  const decision = chooseCorpAction(input(s));
  expect(
    getLegalActions(s, "corp").find((a) => a.actionId === decision.actionId)
      ?.type,
  ).toBe("decline_rez");
  const runnerView = getPlayerView(s, "runner");
  expect(
    JSON.stringify(runnerView.servers.find((x) => x.id === "hq")!.root),
  ).not.toContain(RASMIN);
});

it.each([
  ["Fragmentation Storm", 458],
  ["Cinderella", 440],
  ["Homewrecker", 460],
])("quotes the certain run end of %s before it is rezzed", (_title, id) => {
  const s = fixture("fixed_trace", 0);
  const ice = s.corp.servers.find((server) => server.id === "hq")!.ice[0]!;
  s.cardInstances[ice]!.definitionId = id;
  s.corp.credits = 20;
  const source = getPlayerView(s, "corp").servers.find((x) => x.id === "hq")!
    .ice[0]!;
  expect(source.currentTraceIceRezQuotes).toEqual([
    expect.objectContaining({ runnerCanBreak: false, guaranteedRunEnd: true }),
  ]);
});

it("quotes and rezzes a fixed trace that the public Runner cannot beat", () => {
  let s = fixture("fixed_trace", 5);
  const initial = structuredClone(s);
  const before = hashState(s);
  const source = getPlayerView(s, "corp").servers.find((x) => x.id === "hq")!
    .ice[0]!;
  expect(source.currentTraceIceRezQuotes).toEqual([
    expect.objectContaining({
      rezCredits: 8,
      corpBid: 0,
      corpTraceStrength: 6,
      maximumRunnerTraceStrength: 5,
      runnerCanBreak: false,
      guaranteedRunEnd: true,
    }),
  ]);
  const dto = buildAiDecisionInputDto(input(s, true));
  expect(
    dto.playerView.servers.find((server) => server.id === "hq")!.ice[0]!
      .currentTraceIceRezQuotes![0],
  ).not.toHaveProperty("variableValue");
  const decision = chooseCorpAction(input(s, true));
  const action = getLegalActions(s, "corp").find(
    (a) => a.actionId === decision.actionId,
  )!;
  expect(action.type).toBe("rez_ice");
  expect(action.payload?.variableRezValue).toBeUndefined();
  expect(
    decision.decisionDebug?.planFirstDecision?.selectedPlan?.moduleId,
  ).toBe("corp.defend_servers");
  expect(decision.fallbackUsed).toBe(false);
  expect(hashState(s)).toBe(before);
  expect(JSON.stringify(getPlayerView(s, "runner"))).not.toContain(
    "currentTraceIceRezQuotes",
  );
  s = act(s, "corp", action.actionId);
  s = act(
    s,
    "runner",
    getLegalActions(s, "runner").find((a) => a.type === "continue_run")!
      .actionId,
  );
  const bid = chooseCorpAction(input(s, true));
  s = act(s, "corp", bid.actionId!, bid.selectedChoices);
  expect(s.corp.credits).toBe(4);
  const runnerBid = getLegalActions(s, "runner").find(
    (a) => a.type === "resolve_choice",
  )!;
  s = act(s, "runner", runnerBid.actionId, {
    choiceId: getPlayerView(s, "runner").pendingChoice!.choiceId,
    selectedOptionIds: ["bid_5"],
  });
  expect(s.run).toBeUndefined();
  expect(s.runner.credits).toBe(0);
  const replay = replayEvents(
    initial,
    s.eventLog.slice(initial.eventLog.length),
  );
  expect(replay.ok).toBe(true);
  expect(hashState(replay.state)).toBe(hashState(s));
});

it("values repeatable fixed trace pressure without certifying a stop at a tie or in the blind profile", () => {
  const s = fixture("fixed_trace", 6);
  expect(
    getPlayerView(s, "corp").servers.find((x) => x.id === "hq")!.ice[0]!
      .currentTraceIceRezQuotes?.[0]?.guaranteedRunEnd,
  ).toBe(false);
  expect(
    getLegalActions(s, "corp").find(
      (a) => a.actionId === chooseCorpAction(input(s, true)).actionId,
    )?.type,
  ).toBe("rez_ice");
  s.traceRulesProfile = "classic_blind";
  expect(
    getPlayerView(s, "corp").servers.find((x) => x.id === "hq")!.ice[0]!
      .currentTraceIceRezQuotes,
  ).toBeUndefined();
});

it("rezzes a priced variable trace ICE that stops a broke Runner without a breaker", () => {
  let s = fixture("trace", 0);
  const initial = structuredClone(s);
  const before = hashState(s);
  const decision = chooseCorpAction(input(s));
  const action = getLegalActions(s, "corp").find(
    (a) => a.actionId === decision.actionId,
  )!;
  expect(action.type).toBe("rez_ice");
  expect(action.payload?.variableRezValue).toBe(1);
  expect(
    decision.decisionDebug?.planFirstDecision?.selectedPlan?.moduleId,
  ).toBe("corp.defend_servers");
  expect(hashState(s)).toBe(before);
  expect(JSON.stringify(getPlayerView(s, "runner"))).not.toContain(
    "currentTraceIceRezQuotes",
  );
  s = act(s, "corp", action.actionId);
  s = act(
    s,
    "runner",
    getLegalActions(s, "runner").find((a) => a.type === "continue_run")!
      .actionId,
  );
  const bid = chooseCorpAction(input(s));
  s = act(s, "corp", bid.actionId!, bid.selectedChoices);
  expect(s.corp.credits).toBe(7);
  const runnerBid = getLegalActions(s, "runner").find(
    (a) => a.type === "resolve_choice",
  )!;
  s = act(s, "runner", runnerBid.actionId, {
    choiceId: getPlayerView(s, "runner").pendingChoice!.choiceId,
    selectedOptionIds: ["bid_0"],
  });
  expect(s.run).toBeUndefined();
  expect(s.runnerTurnFlags?.runnerRunLockCreditCost).toBe(2);
  const replay = replayEvents(
    initial,
    s.eventLog.slice(initial.eventLog.length),
  );
  expect(replay.ok).toBe(true);
  expect(hashState(replay.state)).toBe(hashState(s));
});

it("prices trace ties correctly and rezzes positive repeatable trace pressure against a rich Runner", () => {
  const s = fixture("trace", 1);
  const ice = getPlayerView(s, "corp").servers.find((x) => x.id === "hq")!
    .ice[0]!;
  expect(
    ice.currentTraceIceRezQuotes?.find((q) => q.variableValue === 1)
      ?.guaranteedRunEnd,
  ).toBe(false);
  expect(
    ice.currentTraceIceRezQuotes?.find((q) => q.variableValue === 2)
      ?.guaranteedRunEnd,
  ).toBe(true);
  s.runner.credits = 20;
  const action = getLegalActions(s, "corp").find(
    (a) => a.actionId === chooseCorpAction(input(s)).actionId,
  )!;
  expect(action.type).toBe("rez_ice");
  expect(action.payload?.variableRezValue).toBeGreaterThan(0);
});

it("includes an affordable visible breaker and does not certify a blind trace", () => {
  const s = fixture("trace", 20);
  RealEngineFixtureBuilder.forState(s).withRunnerProgramInstalled(
    137,
  );
  const quote = getPlayerView(s, "corp").servers.find((x) => x.id === "hq")!
    .ice[0]!.currentTraceIceRezQuotes;
  expect(quote?.find((q) => q.variableValue === 1)?.runnerCanBreak).toBe(true);
  expect(quote?.every((q) => !q.guaranteedRunEnd)).toBe(true);
  s.traceRulesProfile = "classic_blind";
  expect(
    getPlayerView(s, "corp").servers.find((x) => x.id === "hq")!.ice[0]!
      .currentTraceIceRezQuotes,
  ).toBeUndefined();
});

it("does not certify a stop from a stale trace receipt and counts bad-publicity credits for pass tolls", () => {
  const trace = input(fixture("trace", 0));
  for (const q of trace.playerView.servers.find((x) => x.id === "hq")!.ice[0]!
    .currentTraceIceRezQuotes!)
    q.stateVersion--;
  const decision = chooseCorpAction(trace);
  const selected = trace.legalActions.find((a) => a.actionId === decision.actionId)!;
  expect(selected.type).toBe("rez_ice");
  const sourceCard = trace.playerView.servers.find((s) => s.id === "hq")!.ice.find(
    (ice) => ice.instanceId === selected.source,
  )!;
  const candidate = buildActionSemanticCandidates({
    legalActions: trace.legalActions,
    observerSide: "corp",
    stateVersion: trace.playerView.stateVersion,
    visibleSourceDefinitionsByInstanceId: {
      [sourceCard.instanceId]: sourceCard.definitionId!,
    },
  }).find((entry) => entry.actionId === selected.actionId)!;
  expect(projectExactCorpIceRezRoute({
    input: trace,
    candidate,
    sourceCard,
    targetServerId: "hq",
  })?.routeKind).not.toBe("trace_access_block");
  const s = fixture("pass_tax", 2);
  s.corp.credits = 4;
  s.run!.badPublicityCredits = 2;
  const quote = getPlayerView(s, "corp").servers.find((x) => x.id === "hq")!
    .root[0]!.currentPassTaxRezQuote;
  expect(quote?.runnerSpendableCredits).toBe(4);
  expect(
    getLegalActions(s, "corp").find(
      (a) => a.actionId === chooseCorpAction(input(s)).actionId,
    )?.type,
  ).toBe("decline_rez");
});
