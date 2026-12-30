import { buildActionSemanticCandidates } from "../../action-semantic-candidate";
import { buildActionCardSemanticProfilesByDefinitionId } from "../../actions/action-card-semantic-profiles";
import { visibleSourceDefinitionsByInstanceId } from "../../runtime/visible-source-definitions";
import { corpContext } from "../../runtime/plan-first/corp";
import type { CorpPlanDomain } from "../../plans/corp-tactical-plan-contracts";
import { corpGlobalDefenseInstallRouteAssessment } from "./corp-defense-domain-signals";
import { CORP_DEFENSE_DOMAIN_SIGNAL_FACTS } from "./defense-discovery-support";
import {
  applyAction,
  createGameAfterSetup,
  getLegalActions,
  getPlayerView,
  hashState,
  replayEvents,
  validateGameState,
} from "@netgrid/engine";
import {
  DEMO_DECKS,
  type DeckDefinition,
  type GameState,
  type LegalAction,
  type Side,
} from "@netgrid/shared";
import { beforeEach, expect, it } from "vitest";
import { beginCorpDevelopmentTurn } from "../../../../engine/src/mechanics/corp-development";
import { RealEngineFixtureBuilder } from "../../evaluation/real-engine-fixture-builder";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import { buildAiDecisionInput } from "../../runtime/ai-decision-input";
import { resetResidentPlanPortfolioMemory } from "../../plans/resident-plan-portfolio-memory";
import { readPostInstallSourceRezBranches } from "./post-install-source-rez-branches";

// Current-rules controlled counterpart of P925 G8 D98/SP-552: a held
// deflector, an unaffordable inner sentry, five HQ cards and an empty landing.
const corp: DeckDefinition = {
  ...DEMO_DECKS.demo_corp_001,
  id: "held-ice-defense",
  cards: [
    ...DEMO_DECKS.demo_corp_001.cards,
    ...[9, 18, 25, 408, 411, 419, 444].map((id) => ({ id, quantity: 1 })),
  ],
};
const runner = DEMO_DECKS.demo_runner_001;
function play(s: GameState, a: LegalAction, choices?: Record<string, unknown>) {
  const r = applyAction(s, {
    matchId: s.matchId,
    side: a.side,
    actionId: a.actionId,
    clientKnownStateVersion: s.stateVersion,
    ...(choices ? { selectedChoices: choices } : {}),
  });
  if (!r.ok) throw Error(r.error.message);
  expect(validateGameState(r.state).ok).toBe(true);
  return r.state;
}
function offered(s: GameState, side: Side, p: (a: LegalAction) => boolean) {
  const a = getLegalActions(s, side).find(p);
  if (!a) throw Error(`Missing ${side} action at ${s.timingPoint}`);
  return a;
}
function input(s: GameState, side: Side = "corp") {
  const deck = side === "corp" ? corp : runner;
  return buildAiDecisionInput(s, side, {
    difficulty: "hard",
    ownDeckSnapshot: {
      deckSnapshotId: deck.id,
      side,
      cards: deck.cards.map((c) => ({ cardId: c.id, quantity: c.quantity })),
    },
  });
}
function fixture(credits = 4, clicks = 1, protectedHq = false) {
  let s = createGameAfterSetup({
    seed: "held-ice-defense",
    corpDeck: corp,
    runnerDeck: runner,
    agendaPointsToWin: 7,
  });
  s = play(
    s,
    offered(s, "corp", (a) => a.type === "mandatory_draw"),
  );
  const f = RealEngineFixtureBuilder.forState(s)
    .withCorpHqSize(0)
    .withCorpCredits(credits)
    .withRunnerCredits(5)
    .withCorpIceOnServer("hq", 9)
    .withRezzedCorpIceOnServer("rd", 444)
    .withCorpRemoteRoot("r1", 25);
  for (const id of [408, 411, 419, 18, 25]) f.withCorpCardInHq(id);
  f.withCorpRemoteRoot("r2", 25).withCorpCardInHq(25);
  if (protectedHq) {
    const id = s.corp.servers.find((x) => x.id === "hq")!.ice[0]!;
    s.cardInstances[id]!.rezzed = true;
    s.cardInstances[id]!.faceup = true;
  }
  s.corp.clicks = clicks;
  s.runnerBonusAgendaPoints = 2;
  s.turnSerial = 8;
  beginCorpDevelopmentTurn(s);
  return s;
}
function trap(s: GameState) {
  return offered(
    s,
    "corp",
    (a) =>
      a.type === "install_card" &&
      s.cardInstances[a.source]?.definitionId === 18 &&
      a.payload?.serverId === "hq",
  );
}
beforeEach(() => resetResidentPlanPortfolioMemory());
it("keeps the funded last-click HQ defense and pays its actual rez before the redirect", () => {
  const initial = fixture();
  let s = initial;
  const i = input(s),
    a = trap(s),
    d = chooseAiAction(i);
  expect(d.actionId).toBe(a.actionId);
  expect(d.decisionDebug?.planFirstDecision?.selectedPlan?.moduleId).toBe(
    "corp.defend_servers",
  );
  const q = JSON.parse(
    String(a.payload?.postInstallSourceRezBranchesQuoteJson),
  );
  expect(q).toMatchObject({
    complete: true,
    sourceOnlyScope: "preserve_unrezzed_siblings",
  });
  expect(
    q.branches[0].ice.find((x: any) => x.instanceId !== a.source).rezzed,
  ).toBe(false);
  s = play(s, a);
  expect(s.corp.credits).toBe(3);
  s = play(
    s,
    offered(s, "corp", (a) => a.type === "end_turn"),
  );
  s = play(
    s,
    offered(
      s,
      "runner",
      (a) => a.type === "start_run" && a.payload?.serverId === "hq",
    ),
  );
  const rez = chooseAiAction(input(s));
  const rezAction = offered(s, "corp", (a) => a.actionId === rez.actionId);
  expect(rezAction.type).toBe("rez_ice");
  expect(s.cardInstances[rezAction.source]?.definitionId).toBe(18);
  s = play(s, rezAction);
  expect(s.corp.credits).toBe(0);
  s = play(
    s,
    offered(s, "runner", (a) => a.type === "continue_run"),
  );
  for (let n = 0; n < 6 && s.run?.attackedServerId === "hq"; n++) {
    const actions = getLegalActions(s, "corp");
    const decision = chooseAiAction(input(s));
    const action = actions.find((a) => a.actionId === decision.actionId);
    if (!action) throw Error(`No Corp continuation at ${s.timingPoint}`);
    s = play(s, action, decision.selectedChoices);
  }
  expect(
    s.corp.servers.find((server) => server.id === s.run?.attackedServerId)
      ?.kind,
  ).toBe("remote");
  expect(getPlayerView(s, "runner").own.agendaPoints).toBe(2);
  expect(
    s.corp.servers
      .find((x) => x.id === "hq")!
      .ice.filter((id) => s.cardInstances[id]?.rezzed),
  ).toEqual([a.source]);
  expect(
    replayEvents(initial, s.eventLog.slice(initial.eventLog.length)),
  ).toMatchObject({ ok: true, actualFinalStateHash: hashState(s) });
});
it("funds both missing credits while retaining the same Defense parent and installation window", () => {
  let s = fixture(2, 3);
  let root: string | undefined;
  for (let n = 0; n < 3; n++) {
    const d = chooseAiAction(input(s));
    const p = d.decisionDebug!.planFirstDecision!;
    root ??= p.rootPlanInstanceId;
    expect(p.rootPlanInstanceId).toBe(root);
    const a = offered(s, "corp", (a) => a.actionId === d.actionId);
    if (n < 2) {
      expect(a.type).toBe("gain_credit");
      expect(p.selectedPlan?.moduleId).toBe("corp.economy");
    } else {
      expect(a.actionId).toBe(trap(s).actionId);
      expect(p.selectedPlan?.moduleId).toBe("corp.defend_servers");
    }
    s = play(s, a, d.selectedChoices);
  }
  expect(s.corp.credits).toBe(3);
  expect(s.corp.clicks).toBe(0);
});
it("does not displace scoring for a central that already has an effective stop", () => {
  const s = fixture(4, 1, true);
  const a = trap(s);
  expect(chooseAiAction(input(s)).actionId).not.toBe(a.actionId);
});
it("preserves source scope, sibling rez states, cost and version bindings", () => {
  const s = fixture(),
    i = input(s),
    a = trap(s);
  const source = i.playerView.own.gripOrHq.find(
    (c) => c.instanceId === a.source,
  )!;
  const params = {
    action: a,
    source,
    currentIce: i.playerView.servers.find((x) => x.id === "hq")!.ice,
    targetServerId: "hq",
    stateVersion: s.stateVersion,
    availableCreditsAfterInstall: 3,
  };
  expect(readPostInstallSourceRezBranches(params).status).toBe("known");
  for (const mutation of [
    (q: any) => {
      delete q.sourceOnlyScope;
    },
    (q: any) => {
      q.branches[0].ice.find((x: any) => x.instanceId !== a.source).rezzed =
        true;
    },
    (q: any) => {
      q.expiresAtStateVersion--;
    },
    (q: any) => {
      q.branches[0].sourceRez.credits++;
    },
  ]) {
    const bad = structuredClone(a),
      q = JSON.parse(
        String(bad.payload?.postInstallSourceRezBranchesQuoteJson),
      );
    mutation(q);
    bad.payload!.postInstallSourceRezBranchesQuoteJson = JSON.stringify(q);
    expect(
      readPostInstallSourceRezBranches({ ...params, action: bad }).status,
    ).toBe("unknown");
  }
  const poor = fixture(3, 1),
    p = trap(poor),
    q = JSON.parse(String(p.payload?.postInstallSourceRezBranchesQuoteJson));
  expect(q.branches[0].funding.requiredAdditionalCredits).toBe(1);
});

it("does not promise a two-credit installation prefix when the first gain is forfeited", () => {
  const state = fixture(2, 3);
  state.actionEconomy = {
    ...state.actionEconomy,
    corpCreditForfeitDebt: { remaining: 1 },
  };
  const decision = chooseAiAction(input(state));
  expect(
    decision.decisionDebug?.planFirstDecision?.selectedStep?.needId ?? "",
  ).not.toMatch(/^defense-reserve:/);
});

it("does not claim the global cheapest rez combination from a source-only witness", () => {
  const s = fixture(),
    i = input(s),
    a = trap(s);
  const candidates = buildActionSemanticCandidates({
    legalActions: i.legalActions,
    observerSide: "corp",
    stateVersion: s.stateVersion,
    visibleSourceDefinitionsByInstanceId: visibleSourceDefinitionsByInstanceId(
      i.playerView,
    ),
    cardSemanticProfilesByDefinitionId:
      buildActionCardSemanticProfilesByDefinitionId(),
  });
  const context = corpContext(i, candidates, undefined, undefined),
    domain = context.domain as CorpPlanDomain;
  const route = corpGlobalDefenseInstallRouteAssessment(
    i,
    candidates.find((c) => c.actionId === a.actionId)!,
    "hq",
    domain.centralDefenseAllocation,
    CORP_DEFENSE_DOMAIN_SIGNAL_FACTS,
  );
  if (route.knowledge !== "known" || route.disposition !== "productive")
    throw Error("Expected a known current source route");
  expect(route.projection.after.rezSearchIncomplete).toBe(true);
  expect(route.projection.after.minimumSatisfyingRezCost).toBeUndefined();
  expect(
    route.projection.after.minimumAdditionalCreditsToSatisfy,
  ).toBeUndefined();
  expect(route.projection.after.evidence).toContain(
    "sourceOnlySubset:joint_rez_minimum_unproven",
  );
});
