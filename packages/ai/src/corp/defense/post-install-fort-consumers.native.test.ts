import {
  applyAction,
  createGameAfterSetup,
  getLegalActions,
  getPlayerView,
  hashState,
} from "@netgrid/engine";
import { afterEach, describe, expect, it } from "vitest";
import {
  ONR_V1_1_2K_CORP_DECK,
  ONR_V1_1_2K_RUNNER_DECK,
} from "../../../../engine/src/test-fixtures/mechanic-smoke-fixtures";
import { RealEngineFixtureBuilder } from "../../evaluation/real-engine-fixture-builder";
import { resetResidentPlanPortfolioMemory } from "../../plans/resident-plan-portfolio-memory";
import { buildAiDecisionInput } from "../../runtime/ai-decision-input";
import {
  assessBestFundedCorpScoreProtection,
  projectCorpFundedIceInstallRoute,
  type CorpFundedIceInstallRouteInput,
} from "../../runtime/corp-funded-score-protection";
import { corpOrderedRemoteInstallPathAssessment } from "./corp-defense-domain-signals";

const NO_RESERVE = { creditBreakdown: [], hardClickReserve: 0 } as const;
const STOP_ACCESS = { numerator: 0, denominator: 1 } as const;

function fixture(existing = 622, rezzed = true) {
  const corpDeck = {
    ...ONR_V1_1_2K_CORP_DECK,
    id: `native-after-fort-corp-${existing}`,
    cards: [
      { id: 622, quantity: 1 },
      { id: 450, quantity: 1 },
      ...(existing === 622 || existing === 450
        ? []
        : [{ id: existing, quantity: 1 }]),
      ...ONR_V1_1_2K_CORP_DECK.cards.filter(
        (card) => ![450, existing].includes(card.id),
      ),
    ],
  };
  const runnerDeck = {
    ...ONR_V1_1_2K_RUNNER_DECK,
    id: `native-after-fort-runner-${existing}`,
    cards: [
      { id: 248, quantity: 1 },
      ...ONR_V1_1_2K_RUNNER_DECK.cards.filter((card) => card.id !== 248),
    ],
  };
  let state = createGameAfterSetup({
    seed: `after-fort-${existing}`,
    corpDeck,
    runnerDeck,
  });
  const mandatory = getLegalActions(state, "corp").find(
    (action) => action.type === "mandatory_draw",
  )!;
  const applied = applyAction(state, {
    matchId: state.matchId,
    side: "corp",
    actionId: mandatory.actionId,
    clientKnownStateVersion: state.stateVersion,
  });
  if (!applied.ok) throw new Error(JSON.stringify(applied.error));
  state = applied.state;
  const builder = RealEngineFixtureBuilder.forState(state)
    .withCorpCredits(20)
    .withCorpCardInHq(491)
    .withRunnerCredits(3)
    .withRunnerProgramInstalled(248);
  if (rezzed) builder.withRezzedCorpIceOnServer("hq", existing);
  else builder.withCorpIceOnServer("hq", existing);
  state.runner.memoryUsed = 1;
  const input = buildAiDecisionInput(state, "corp", {
    ownDeckSnapshot: {
      deckSnapshotId: corpDeck.id,
      side: "corp",
      cards: corpDeck.cards.map((card) => ({
        cardId: card.id,
        quantity: card.quantity,
      })),
    },
  });
  const server = input.playerView.servers.find((server) => server.id === "hq")!;
  const source = input.playerView.own.gripOrHq.find(
    (card) => card.definitionId === 491,
  )!;
  const action = input.legalActions.find(
    (action) =>
      action.type === "install_card" &&
      action.source === source.instanceId &&
      action.payload?.placement === "ice" &&
      action.payload.serverId === "hq",
  )!;
  expect(action.payload?.postInstallFortRunQuoteJson).toBeTypeOf("string");
  const baseline = assessBestFundedCorpScoreProtection({
    serverIce: server.ice,
    runnerRig: input.playerView.opponent.rig!,
    runnerCredits: 3,
    targetServerId: "hq",
    observedAtStateVersion: state.stateVersion,
    availableCorpCredits: 20,
    availableCorpClicks: state.corp.clicks,
    availableCorpAgendaPoints: 0,
    scoreReserve: NO_RESERVE,
    maximumRunnerAccessSuccessProbability: STOP_ACCESS,
  });
  expect(baseline.knowledge).toBe("known");
  const fundedInput: CorpFundedIceInstallRouteInput = {
    need: {
      needId: "native_after_fort_need",
      parentProjectId: "native_defense_project",
      targetServerId: "hq",
      observedAtStateVersion: state.stateVersion,
      objective: {
        kind: "funded_remote_access_risk",
        maximumRunnerAccessSuccessProbability: STOP_ACCESS,
        policySource: "native_fixture",
      },
      scoreReserve: NO_RESERVE,
      baseline,
    },
    action,
    currentStateVersion: state.stateVersion,
    currentCorpCredits: 20,
    currentCorpClicks: state.corp.clicks,
    currentCorpAgendaPoints: 0,
    visibleCorpHand: input.playerView.own.gripOrHq,
    currentServer: { id: "hq", ice: server.ice, root: server.root },
    runnerRig: input.playerView.opponent.rig!,
    runnerCredits: 3,
    projectedInstallCredits: 1,
    projectedInstallClicks: 1,
  };
  return { state, input, server, source, action, fundedInput };
}

afterEach(resetResidentPlanPortfolioMemory);

describe("Defense consumes fresh complete install-fort projections", () => {
  it("distinguishes lost Boreas protection from a funded improvement", () => {
    const setup = fixture();
    const hash = hashState(setup.state);
    const ordered = corpOrderedRemoteInstallPathAssessment(
      setup.input,
      setup.server.ice,
      setup.source,
      setup.action,
    );
    expect(ordered).toMatchObject({
      knowledge: "known", improves: false,
      before: { accessStatus: "blocked" },
      after: { accessStatus: "reachable" },
    });
    const boreas = setup.server.ice[0]!;
    expect(boreas.definitionId).toBe(622);
    expect(boreas.effectiveRunQuote?.effectiveStrength).toBe(4);
    // Physically putting another ICE outside Boreas removes its positional
    // bonus even before the new ICE is rezzed. Do not equate tax with a stop.
    const transition = applyAction(setup.state, {
      matchId: setup.state.matchId, side: "corp",
      actionId: setup.action.actionId, clientKnownStateVersion: setup.state.stateVersion,
    });
    if (!transition.ok) throw Error(transition.error.message);
    const actualHq = transition.state.corp.servers.find((fort) => fort.id === "hq")!.ice;
    expect(actualHq).toEqual([boreas.instanceId, setup.source.instanceId]);
    expect(transition.state.corp.credits).toBe(setup.state.corp.credits - setup.server.ice.length);
    expect(transition.state.cardInstances[setup.source.instanceId]!.rezzed).toBe(false);
    const actualBoreas = getPlayerView(transition.state, "corp").servers.find(
      (fort) => fort.id === "hq",
    )!.ice.find((ice) => ice.instanceId === boreas.instanceId)!;
    expect(actualBoreas.effectiveRunQuote?.effectiveStrength).toBe(1);
    const funded = projectCorpFundedIceInstallRoute(setup.fundedInput);
    expect(funded).toMatchObject({
      knowledge: "known",
      effect: "no_progress",
      before: { protection: { protectsScore: true } },
      after: { protection: { protectsScore: false, runnerCreditsRemainingOnBestAccessPath: 0 } },
      funded: false,
    });
    if (funded.knowledge !== "known") throw new Error(JSON.stringify(funded));
    expect(funded.after.protection.runnerAccessSuccessProbability).toEqual({
      numerator: 1,
      denominator: 1,
    });
    expect(hashState(setup.state)).toBe(hash);
  });

  it("keeps the ordinary fixed ICE control's additional tax", () => {
    const setup = fixture(450);
    expect(
      corpOrderedRemoteInstallPathAssessment(
        setup.input,
        setup.server.ice,
        setup.source,
        setup.action,
      ),
    ).toMatchObject({ knowledge: "known", improves: true });
    expect(projectCorpFundedIceInstallRoute(setup.fundedInput)).toMatchObject({
      knowledge: "known",
      effect: "progress",
    });
  });

  it("uses the exact single-source proof despite a non-composable relative receiver", () => {
    const setup = fixture(79);
    const installed = JSON.parse(
      setup.action.payload!.postInstallFortRunQuoteJson as string,
    );
    expect(installed.rezComposition).toMatchObject({
      status: "not_certified",
      reason: "relative_ice_dependency",
    });
    const branches = JSON.parse(
      setup.action.payload!.postInstallSourceRezBranchesQuoteJson as string,
    );
    expect(branches.installedIce[0].effectiveRunQuote.effectiveStrength).toBe(
      0,
    );
    expect(
      branches.branches[0].ice[0].effectiveRunQuote.effectiveStrength,
    ).toBe(1);
    expect(
      corpOrderedRemoteInstallPathAssessment(
        setup.input,
        setup.server.ice,
        setup.source,
        setup.action,
      ),
    ).toMatchObject({ knowledge: "known" });
    expect(projectCorpFundedIceInstallRoute(setup.fundedInput)).toMatchObject({
      knowledge: "known",
    });
  });

  it("retains certified joint rez planning when an existing layer is unrezzed", () => {
    const setup = fixture(450, false);
    expect(setup.action.payload!.postInstallRezQuoteDomain).toBe(
      "joint_rez_composition",
    );
    expect(
      corpOrderedRemoteInstallPathAssessment(
        setup.input,
        setup.server.ice,
        setup.source,
        setup.action,
      ),
    ).toMatchObject({ knowledge: "known", improves: true });
    expect(projectCorpFundedIceInstallRoute(setup.fundedInput)).toMatchObject({
      knowledge: "known",
      effect: "progress",
    });
    const action = { ...setup.action, payload: { ...setup.action.payload } };
    delete action.payload.postInstallFortRunQuoteJson;
    expect(
      projectCorpFundedIceInstallRoute({ ...setup.fundedInput, action }),
    ).toMatchObject({
      knowledge: "unknown",
      unknownReason: "post_install_fort_quote_missing",
    });
  });

  it.each([
    "missing",
    "incomplete",
    "state_drift",
    "missing_domain",
    "wrong_domain",
  ])("fails closed in both consumers for %s facts", (fault) => {
    const setup = fixture();
    const action = { ...setup.action, payload: { ...setup.action.payload } };
    const quote = JSON.parse(
      action.payload.postInstallSourceRezBranchesQuoteJson as string,
    );
    expect(action.payload.postInstallFortRunQuoteJson).toBeTypeOf("string");
    if (fault === "missing")
      delete action.payload.postInstallSourceRezBranchesQuoteJson;
    else {
      if (fault === "incomplete") {
        quote.complete = false;
        quote.reason = "on_rez_lifecycle_projection_required";
        quote.unavailableIceId = setup.source.instanceId;
        delete quote.installedIce;
        delete quote.branches;
      }
      if (fault === "missing_domain")
        delete action.payload.postInstallRezQuoteDomain;
      if (fault === "wrong_domain")
        action.payload.postInstallRezQuoteDomain = "joint_rez_composition";
      if (fault === "state_drift") quote.expiresAtStateVersion++;
      action.payload.postInstallSourceRezBranchesQuoteJson =
        JSON.stringify(quote);
    }
    expect(
      corpOrderedRemoteInstallPathAssessment(
        setup.input,
        setup.server.ice,
        setup.source,
        action,
      ),
    ).toMatchObject({ knowledge: "unknown" });
    expect(
      projectCorpFundedIceInstallRoute({ ...setup.fundedInput, action }),
    ).toMatchObject({ knowledge: "unknown" });
  });
});
