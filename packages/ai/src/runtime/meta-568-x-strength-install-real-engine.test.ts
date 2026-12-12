import { expectedPlanId } from "../test-fixtures/expected-plan-id.test-support";
import catalog from "../../../../data/decks/standard-deck-catalog-1.0.0.json";
import {
  applyAction,
  createGameAfterSetup,
  getLegalActions,
  getPlayerView,
  hashState,
} from "@netgrid/engine";
import type {
  CardDefinitionId,
  DeckDefinition,
  GameState,
  LegalAction,
} from "@netgrid/shared";
import { afterEach, expect, it } from "vitest";
import { RealEngineFixtureBuilder } from "../evaluation/real-engine-fixture-builder";
import { chooseAiAction } from "../ai-runtime-public-entrypoints";
import { buildActionSemanticCandidates } from "../action-semantic-candidate";
import { allocateCorpCentralDefenseFromAiFacts } from "../corp/defense/corp-central-defense-facts-adapter";
import {
  corpGlobalDefenseInstallRouteAssessment,
  corpQualitativeIceStagingSignal,
} from "../corp/defense/corp-defense-domain-signals";
import { CORP_DEFENSE_DOMAIN_SIGNAL_FACTS } from "../corp/defense/defense-discovery-support";
import { buildAiDecisionInput } from "./ai-decision-input";
import { resetResidentPlanPortfolioMemory } from "../plans/resident-plan-portfolio-memory";
import { selectedPostInstallRezCreditsFromCurrentQuote } from "../corp/defense/defense-validation";

function deck(id: string): DeckDefinition {
  const d = catalog.decks.find((d) => d.standardDeckId === id)!;
  return {
    id,
    name: d.name,
    side: d.side as "corp" | "runner",
    identity: d.identityCardId,
    cards: d.cards.map((c) => ({ id: c.cardId, quantity: c.quantity })),
  };
}
const corpDeck = deck("standard_proteus_corp_variable_ice_gauntlet_2026_05_25");
const runnerDeck = deck("standard_runner_bit_denial_lock");
function apply(state: GameState, action: LegalAction): GameState {
  expect(action).toBeDefined();
  const r = applyAction(state, {
    matchId: state.matchId,
    side: action.side,
    actionId: action.actionId,
    clientKnownStateVersion: state.stateVersion,
  });
  if (!r.ok) throw Error(JSON.stringify(r.error));
  return r.state;
}
function fixture(card: CardDefinitionId, credits: number) {
  let s = createGameAfterSetup({
    seed: "meta568-x-strength",
    corpDeck,
    runnerDeck,
  });
  s = apply(
    s,
    getLegalActions(s, "corp").find((a) => a.type === "mandatory_draw")!,
  );
  while (s.corp.clicks > 1)
    s = apply(
      s,
      getLegalActions(s, "corp").find((a) => a.type === "gain_credit")!,
    );
  RealEngineFixtureBuilder.forState(s)
    .withCorpHqSize(0)
    .withCorpCredits(credits)
    .withRunnerCredits(3)
    .withCorpCardInHq(63)
    .withCorpCardInHq(card);
  return s;
}
function input(s: GameState) {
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
afterEach(resetResidentPlanPortfolioMemory);

it.each([[78, 6]] as const)(
  "binds the minimum x-strength installation, Defense plan and actual rez of %s",
  (card, cost) => {
    let s = fixture(card, cost);
    const before = hashState(s),
      i = input(s),
      serialized = JSON.stringify(i);
    const decision = chooseAiAction(i),
      pf = decision.decisionDebug!.planFirstDecision!;
    const install = i.legalActions.find(
      (a) => a.actionId === decision.actionId,
    )!;
    expect(install.type).toBe("install_card");
    expect(s.cardInstances[install.source]?.definitionId).toBe(card);
    expect(["hq", "rd"]).toContain(install.payload?.serverId);
    const predicted = JSON.parse(
      install.payload!.postInstallEffectiveRunQuoteJson as string,
    );
    expect(predicted.subroutines).toContainEqual(
      expect.objectContaining({ type: "end_the_run" }),
    );
    expect(install.payload).toMatchObject({
      postInstallRezQuoteVariableRezKind: "x_strength",
      postInstallRezQuoteVariableMinValue: 0,
      postInstallRezQuoteVariableMinValueFinalCredits: cost,
    });
    expect(pf).toMatchObject({
      rootPlanInstanceId: expectedPlanId("corp.defend_servers", "server-defense-portfolio"),
      selectedPlan: { moduleId: "corp.defend_servers" },
      route: {
        actionId: install.actionId,
        stateVersion: i.playerView.stateVersion,
      },
    });
    expect(decision.fallbackUsed).toBe(false);
    expect(JSON.stringify(i)).toBe(serialized);
    expect(hashState(s)).toBe(before);
    s = apply(s, install);
    expect(s.corp.credits).toBe(cost);
    s = apply(
      s,
      getLegalActions(s, "corp").find((a) => a.type === "end_turn")!,
    );
    s = apply(
      s,
      getLegalActions(s, "runner").find(
        (a) =>
          a.type === "start_run" &&
          a.payload?.serverId === install.payload?.serverId,
      )!,
    );
    const rez = getLegalActions(s, "corp").find(
      (a) =>
        a.type === "rez_ice" &&
        a.source === install.source &&
        a.payload?.variableRezValue === 0,
    )!;
    expect(rez.payload?.effectiveStrengthAfterRez).toBe(0);
    s = apply(s, rez);
    expect(s.corp.credits).toBe(0);
    const actual = getPlayerView(s, "corp")
      .servers.flatMap((server) => server.ice)
      .find((ice) => ice.instanceId === install.source)!;
    expect(actual.strength).toBe(0);
    expect(actual.effectiveRunQuote).toEqual(predicted);
    expect(getPlayerView(s, "runner").opponent).not.toHaveProperty("gripOrHq");
  },
);

it.each([83])(
  "does not invent an unbound variable projection for %s",
  (card) => {
    const s = fixture(card, 20),
      before = hashState(s),
      i = input(s);
    const installs = i.legalActions.filter(
      (action) =>
        action.type === "install_card" &&
        s.cardInstances[action.source]?.definitionId === card,
    );
    expect(installs.length).toBeGreaterThan(0);
    for (const a of installs)
      expect(a.payload?.postInstallEffectiveRunQuoteJson).toBeUndefined();
    expect(hashState(s)).toBe(before);
  },
);

it.each([
  [82, 5],
  [94, 6],
] as const)(
  "binds the first paid stopping routine, Defense owner and actual rez of %s",
  (card, credits) => {
    let s = fixture(card, credits);
    const before = hashState(s),
      i = input(s),
      serialized = JSON.stringify(i);
    const r = chooseAiAction(i);
    const selected = i.legalActions.find((a) => a.actionId === r.actionId)!;
    expect(selected.type).toBe("install_card");
    expect(s.cardInstances[selected.source]?.definitionId).toBe(card);
    expect(["hq", "rd"]).toContain(selected.payload?.serverId);
    expect(r.decisionDebug?.planFirstDecision?.selectedPlan?.moduleId).toBe(
      "corp.defend_servers",
    );
    expect(r.decisionDebug?.planFirstDecision?.route).toMatchObject({
      actionId: selected.actionId,
      stateVersion: s.stateVersion,
    });
    expect(
      selectedPostInstallRezCreditsFromCurrentQuote(selected.payload!),
    ).toBe(credits);
    const predicted = JSON.parse(
      selected.payload!.postInstallEffectiveRunQuoteJson as string,
    );
    expect(predicted.subroutines).toHaveLength(1);
    expect(predicted.subroutines[0].type).toBe("end_the_run");
    expect(hashState(s)).toBe(before);
    expect(JSON.stringify(i)).toBe(serialized);
    expect(r.fallbackUsed).toBe(false);
    s = apply(s, selected);
    s = apply(
      s,
      getLegalActions(s, "corp").find((a) => a.type === "end_turn")!,
    );
    s = apply(
      s,
      getLegalActions(s, "runner").find(
        (a) =>
          a.type === "start_run" &&
          a.payload?.serverId === selected.payload?.serverId,
      )!,
    );
    const rez = getLegalActions(s, "corp").find(
      (a) =>
        a.type === "rez_ice" &&
        a.source === selected.source &&
        a.payload?.variableRezValue === 1,
    )!;
    expect(rez.payload?.effectiveSubroutineCountAfterRez).toBe(1);
    s = apply(s, rez);
    expect(s.corp.credits).toBe(0);
    expect(
      getPlayerView(s, "corp")
        .servers.flatMap((x) => x.ice)
        .find((x) => x.instanceId === selected.source)!.effectiveRunQuote,
    ).toEqual(predicted);
    expect(getPlayerView(s, "runner").opponent).not.toHaveProperty("gripOrHq");
  },
);

it("keeps the minimum-X effect quote separate from current installed rez choices", () => {
  let s = fixture(78, 6);
  const install = getLegalActions(s, "corp").find(
    (a) =>
      a.type === "install_card" &&
      s.cardInstances[a.source]?.definitionId === 78 &&
      a.payload?.serverId === "rd",
  )!;
  expect(
    JSON.parse(install.payload!.postInstallEffectiveRunQuoteJson as string),
  ).toMatchObject({ effectiveStrength: 0 });
  s = apply(s, install);
  expect(
    getPlayerView(s, "corp").servers.find((x) => x.id === "rd")!.ice[0]!
      .effectivePostRezRunQuote,
  ).toMatchObject({ complete: false, reason: "variable_rez_choice_required" });
});

it.each([82, 94])(
  "does not bind a current installed paid-routine rez choice from the installation quote for %s",
  (card) => {
    let s = fixture(card, 20);
    const install = getLegalActions(s, "corp").find(
      (a) =>
        a.type === "install_card" &&
        s.cardInstances[a.source]?.definitionId === card &&
        a.payload?.serverId === "rd",
    )!;
    expect(
      JSON.parse(install.payload!.postInstallEffectiveRunQuoteJson as string)
        .subroutines,
    ).toHaveLength(1);
    s = apply(s, install);
    expect(
      getPlayerView(s, "corp").servers.find((x) => x.id === "rd")!.ice[0]!
        .effectivePostRezRunQuote,
    ).toMatchObject({
      complete: false,
      reason: "variable_rez_choice_required",
    });
  },
);

it.each([
  [82, 5],
  [94, 6],
] as const)(
  "keeps the first-stop qualitative installation fail-closed without the Engine effect quote for %s",
  (card, credits) => {
    const s = fixture(card, credits);
    const i = input(s);
    const installs = i.legalActions.filter(
      (action) =>
        action.type === "install_card" &&
        s.cardInstances[action.source]?.definitionId === card,
    );
    expect(installs.length).toBeGreaterThan(0);
    for (const a of installs)
      delete a.payload!.postInstallEffectiveRunQuoteJson;
    const r = chooseAiAction(i);
    const selected = i.legalActions.find((a) => a.actionId === r.actionId)!;
    expect(s.cardInstances[selected.source]?.definitionId).not.toBe(card);
    expect(r.fallbackUsed).toBe(false);
  },
);

it("funds the exact minimum-X source before its fresh installation and rez", () => {
  let s = fixture(78, 5);
  const before = input(s);
  const source = before.playerView.own.gripOrHq.find(
    (card) => card.definitionId === 78,
  )!;
  const install = before.legalActions.find(
    (action) =>
      action.type === "install_card" &&
      action.source === source.instanceId &&
      action.payload?.serverId === "hq",
  )!;
  const candidateFor = (
    current: ReturnType<typeof input>,
    action: LegalAction,
  ) =>
    buildActionSemanticCandidates({
      legalActions: [action],
      observerSide: "corp",
      stateVersion: current.playerView.stateVersion,
      visibleSourceDefinitionsByInstanceId: { [source.instanceId]: 78 },
    })[0]!;
  const allocation = allocateCorpCentralDefenseFromAiFacts({ input: before });
  expect(allocation).toMatchObject({ status: "known", selectedServerId: "hq" });
  expect(
    corpGlobalDefenseInstallRouteAssessment(
      before,
      candidateFor(before, install),
      "hq",
      allocation,
      CORP_DEFENSE_DOMAIN_SIGNAL_FACTS,
    ),
  ).toMatchObject({
    knowledge: "known",
    disposition: "funding_only",
    rezFundingGap: 1,
    projection: {
      sourceCardInstanceId: source.instanceId,
      sourceDefinitionId: 78,
      targetServerId: "hq",
      funded: false,
      after: {
        minimumSatisfyingRezCost: 6,
        minimumAdditionalCreditsToSatisfy: 1,
        minimumSatisfyingRezCosts: [
          {
            iceInstanceId: source.instanceId,
            credits: 6,
            variableRezChoice: { kind: "x_strength", value: 0 },
          },
        ],
      },
    },
  });
  // Today's bounded qualitative offer remains available. Exact funding knowledge
  // owns selection ahead of the offer that was used when this route was unknown.
  expect(
    corpQualitativeIceStagingSignal(
      before,
      candidateFor(before, install),
      "hq",
      allocation,
      CORP_DEFENSE_DOMAIN_SIGNAL_FACTS,
    ),
  ).toMatchObject({
    kind: "generic",
    serverId: "hq",
    actionIds: [install.actionId],
    evidenceCode: expect.stringContaining("rez_gap_1"),
  });
  const funding = chooseAiAction(before);
  const plan = funding.decisionDebug!.planFirstDecision!;
  const parent = expectedPlanId("corp.defend_servers", "server-defense-portfolio");
  expect(plan).toMatchObject({
    rootPlanInstanceId: parent,
    selectedPlan: {
      moduleId: "corp.economy",
      parentInstanceId: parent,
      parentNeedId: `install:hq:${install.actionId}`,
    },
    selectedStep: {
      parentInstanceId: parent,
      needId: `install:hq:${install.actionId}`,
    },
    route: {
      actionId: funding.actionId,
      actionType: "gain_credit",
      stateVersion: before.playerView.stateVersion,
    },
  });
  const credit = before.legalActions.find(
    (action) => action.actionId === funding.actionId,
  )!;
  expect(credit).toMatchObject({
    type: "gain_credit",
    costs: [{ clicks: 1 }],
    payload: { gainCreditsAmount: 1 },
  });
  expect(funding.fallbackUsed).toBe(false);
  s = apply(s, credit);
  expect(s.corp.credits).toBe(6);
  expect(s.corp.clicks).toBe(0);

  // The last-click prefix cannot install immediately. Advance through actual
  // turn actions and obtain an entirely new install/receipt at the next Corp turn.
  s = apply(
    s,
    getLegalActions(s, "corp").find((action) => action.type === "end_turn")!,
  );
  s = apply(
    s,
    getLegalActions(s, "runner").find((action) => action.type === "end_turn")!,
  );
  s = apply(
    s,
    getLegalActions(s, "corp").find(
      (action) => action.type === "mandatory_draw",
    )!,
  );
  const afterFunding = input(s);
  const freshInstall = afterFunding.legalActions.find(
    (action) =>
      action.type === "install_card" &&
      action.source === source.instanceId &&
      action.payload?.serverId === "hq",
  )!;
  expect(freshInstall.expiresAtStateVersion).toBeGreaterThan(
    install.expiresAtStateVersion,
  );
  const freshBranch = JSON.parse(
    freshInstall.payload!.postInstallSourceRezBranchesQuoteJson as string,
  );
  expect(freshBranch).toMatchObject({
    complete: true,
    expiresAtStateVersion: s.stateVersion,
    branches: [
      {
        sourceRez: {
          cardId: source.instanceId,
          credits: 6,
          variableRezChoice: { kind: "x_strength", value: 0 },
        },
        funding: {
          availableCreditsAfterInstall: 6,
          requiredAdditionalCredits: 0,
          creditsAfterSourceRez: 0,
        },
      },
    ],
  });
  expect(
    corpGlobalDefenseInstallRouteAssessment(
      afterFunding,
      candidateFor(afterFunding, freshInstall),
      "hq",
      allocateCorpCentralDefenseFromAiFacts({ input: afterFunding }),
      CORP_DEFENSE_DOMAIN_SIGNAL_FACTS,
    ),
  ).toMatchObject({
    knowledge: "known",
    disposition: "productive",
    rezFundingGap: 0,
  });
  s = apply(s, freshInstall);
  s = apply(
    s,
    getLegalActions(s, "corp").find((action) => action.type === "end_turn")!,
  );
  s = apply(
    s,
    getLegalActions(s, "runner").find(
      (action) =>
        action.type === "start_run" && action.payload?.serverId === "hq",
    )!,
  );
  s = apply(
    s,
    getLegalActions(s, "corp").find(
      (action) =>
        action.type === "rez_ice" &&
        action.source === source.instanceId &&
        action.payload?.variableRezValue === 0,
    )!,
  );
  expect(s.corp.credits).toBe(0);
  const actual = getPlayerView(s, "corp")
    .servers.find((server) => server.id === "hq")!
    .ice.find((card) => card.instanceId === source.instanceId)!;
  expect(actual.effectiveRunQuote).toEqual(
    freshBranch.branches[0].ice[0].effectiveRunQuote,
  );
});

it.each([
  [
    "minimum cost drift",
    { postInstallRezQuoteVariableMinValueFinalCredits: 7 },
  ],
  [
    "maximum cost drift",
    { postInstallRezQuoteVariableMaxValueFinalCredits: 99 },
  ],
  [
    "strength not certified",
    { postInstallRezQuoteVariableEffectiveStrengthFromValue: false },
  ],
  [
    "trace-dependent strength",
    { postInstallRezQuoteVariableTraceLimitFromValue: true },
  ],
  ["family contamination", { postInstallRezQuoteVariableBaseSubtypes: "wall" }],
] as const)(
  "rejects %s rather than substituting a minimum price",
  (_name, patch) => {
    const s = fixture(78, 6);
    const install = getLegalActions(s, "corp").find(
      (action) =>
        action.type === "install_card" &&
        s.cardInstances[action.source]?.definitionId === 78,
    )!;
    expect(
      selectedPostInstallRezCreditsFromCurrentQuote(install.payload!),
    ).toBe(6);
    expect(
      selectedPostInstallRezCreditsFromCurrentQuote({
        ...install.payload,
        ...patch,
      }),
    ).toBeUndefined();
  },
);

it.each([
  "postInstallEffectiveRunQuoteJson",
  "postInstallRezQuoteExpiresAtStateVersion",
])("keeps the native owner fail-closed without %s", (key) => {
  const s = fixture(78, 6);
  const i = input(s);
  const installs = i.legalActions.filter(
    (action) =>
      action.type === "install_card" &&
      s.cardInstances[action.source]?.definitionId === 78,
  );
  expect(installs.length).toBeGreaterThan(0);
  for (const a of installs) delete a.payload![key];
  const r = chooseAiAction(i);
  const selected = i.legalActions.find((a) => a.actionId === r.actionId)!;
  expect(s.cardInstances[selected.source]?.definitionId).not.toBe(78);
  expect(r.fallbackUsed).toBe(false);
});
