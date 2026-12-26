import { expect, it } from "vitest";
import {
  applyAction,
  createGameAfterSetup,
  getLegalActions,
  getPlayerView,
} from "@netgrid/engine";
import {
  DEMO_DECKS,
  type AiDecisionInput,
  type DeckDefinition,
  type GameState,
  type LegalAction,
} from "@netgrid/shared";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import { buildAiDecisionInputDto } from "../../input-dto";
import { RealEngineFixtureBuilder } from "../real-engine-fixture-builder";
import {
  scoreRunnerAgendaForTest,
  removeEverywhere,
} from "../../../../engine/src/test-fixtures/mechanic-smoke-fixtures";
import {
  buildAiDecisionInput,
  type AiDecisionInputWithDeckCapabilities,
} from "../../runtime/ai-decision-input";
import { buildActionSemanticCandidates } from "../../action-semantic-candidate";
import {
  allocateCorpCentralDefenseFromAiFacts,
  readCorpPublicOffServerAccessThreat,
} from "../../corp/defense/corp-central-defense-facts-adapter";
import { corpGlobalDefenseInstallRouteAssessment } from "../../corp/defense/corp-defense-domain-signals";
import { CORP_DEFENSE_DOMAIN_SIGNAL_FACTS } from "../../corp/defense/defense-discovery-support";
// Recreate the existing native P751 trace control; no stored future quotes.
function nativeTraceScene() {
  const runnerDeck: DeckDefinition = {
    ...DEMO_DECKS.demo_runner_001,
    cards: [
      ...DEMO_DECKS.demo_runner_001.cards,
      { id: 274, quantity: 1 },
      { id: 251, quantity: 1 },
    ],
  };
  const corpDeck: DeckDefinition = {
    ...DEMO_DECKS.demo_corp_001,
    cards: [
      ...DEMO_DECKS.demo_corp_001.cards,
      { id: 440, quantity: 1 },
      { id: 408, quantity: 1 },
      { id: 432, quantity: 1 },
      { id: 403, quantity: 1 },
      { id: 473, quantity: 1 },
    ],
  };
  let state = createGameAfterSetup({
    seed: "p751-off-server-trace-control",
    traceRulesProfile: "modern_open",
    runnerDeck,
    corpDeck,
  });
  const mandatory = getLegalActions(state, "corp").find(
    (action) => action.type === "mandatory_draw",
  )!;
  const result = applyAction(state, {
    actionId: mandatory.actionId,
    matchId: state.matchId,
    side: "corp",
    clientKnownStateVersion: state.stateVersion,
  });
  if (!result.ok) throw new Error(result.error.message);
  state = result.state;
  RealEngineFixtureBuilder.forState(state)
    .withCorpHqSize(0)
    .withCorpCardInHq(440)
    .withCorpCardInHq(408)
    .withCorpIceOnServer("hq", 473)
    .withCorpCredits(19)
    .withRunnerCredits(1)
    .withRunnerProgramInstalled(274)
    .withRunnerProgramInstalled(251);
  state.runner.memoryUsed = 3;
  state.corp.clicks = 1;
  scoreRunnerAgendaForTest(state, 432);
  scoreRunnerAgendaForTest(state, 403);
  return { state, corpDeck };
}

function inputForDecision(
  mutate?: (state: GameState) => void,
): AiDecisionInputWithDeckCapabilities {
  const { state, corpDeck } = nativeTraceScene();
  mutate?.(state);
  const source = buildAiDecisionInput(state, "corp", {
    difficulty: "hard",
    ownDeckSnapshot: {
      deckSnapshotId: corpDeck.id,
      side: "corp",
      cards: corpDeck.cards.map((card) => ({
        cardId: card.id,
        quantity: card.quantity,
      })),
    },
  });
  return { ...source, ...buildAiDecisionInputDto(source) };
}

function archivesAction(input: AiDecisionInput): LegalAction {
  const source = input.playerView.own.gripOrHq.find(
    (card) => card.definitionId === 440,
  )!;
  return input.legalActions.find(
    (action) =>
      action.type === "install_card" &&
      action.source === source.instanceId &&
      action.payload?.serverId === "archives",
  )!;
}

function archivesAssessment(input: AiDecisionInput) {
  const action = archivesAction(input);
  const cinderella = action.source!;
  const [candidate] = buildActionSemanticCandidates({
    legalActions: [action],
    observerSide: "corp",
    stateVersion: input.playerView.stateVersion,
    visibleSourceDefinitionsByInstanceId: {
      [cinderella]: 440,
    },
  });
  return corpGlobalDefenseInstallRouteAssessment(
    input,
    candidate!,
    "archives",
    allocateCorpCentralDefenseFromAiFacts({ input }),
    CORP_DEFENSE_DOMAIN_SIGNAL_FACTS,
  );
}

it("protects the terminal HQ access at the publicly reachable Archives entrance in P751 G19 D134", () => {
  const input = inputForDecision();
  const install = archivesAction(input);
  const archivesInstall = install.actionId;
  const cinderella = install.source!;
  expect(install.payload?.postInstallRezQuoteDomain).toBe("single_source_rez");
  expect(
    JSON.parse(install.payload!.postInstallSourceRezBranchesQuoteJson as string)
      .complete,
  ).toBe(true);
  expect(readCorpPublicOffServerAccessThreat(input, "archives")).toEqual({
    threat: "terminal",
    accessServerIds: ["hq"],
  });
  expect(archivesAssessment(input)).toMatchObject({
    knowledge: "known",
    disposition: "productive",
    progressKind: "engine_certified_access",
    rezFundingGap: 0,
    projection: {
      actionId: archivesInstall,
      certifiedZeroBidTraceStopId: "0",
      installCredits: 0,
      installClicks: 1,
      creditsAfterDefense: 11,
      selectedRezCosts: [{ iceInstanceId: cinderella, credits: 8 }],
      before: {
        protection: {
          runnerAccessSuccessProbability: { numerator: 1, denominator: 1 },
        },
      },
      after: {
        protection: {
          runnerAccessSuccessProbability: { numerator: 0, denominator: 1 },
        },
      },
    },
  });

  const choice = chooseAiAction(input);
  const decision = choice.decisionDebug?.planFirstDecision;
  expect(choice.fallbackUsed).toBe(false);
  expect(choice.timeoutUsed).toBe(false);
  expect(choice.actionId).toBe(archivesInstall);
  expect(decision?.selectedPlan?.moduleId).toBe("corp.defend_servers");
  expect(decision?.route).toMatchObject({
    actionId: archivesInstall,
    planInstanceId: decision?.selectedStep?.planInstanceId,
    stepId: decision?.selectedStep?.stepId,
    stateVersion: input.playerView.stateVersion,
  });
});

it("leaves the Archives candidate unproductive without the visible redirect", () => {
  const input = inputForDecision((state) => {
    const redirect = state.runner.rig.programs.find(
      (id) => state.cardInstances[id]!.definitionId === 274,
    )!;
    removeEverywhere(state, redirect);
    state.cardInstances[redirect]!.zone = { side: "runner", zone: "heap" };
    state.cardInstances[redirect]!.faceup = true;
    state.runner.heap.push(redirect);
    state.runner.memoryUsed = 1;
  });
  expect(archivesAssessment(input)).toEqual({
    knowledge: "known",
    disposition: "effect_missing",
    evidenceCode: "corp_archives_ice_install_has_no_visible_agenda_pressure",
  });
});

it.each([
  "nonterminal",
  "can-tie-trace",
  "cannot-rez",
  "central-rez-reserve",
  "missing-preparation-quote",
  "route-prohibited",
] as const)("withholds the scoped trace defense when %s", (condition) => {
  const input = inputForDecision((state) => {
    if (condition === "nonterminal") {
      for (const id of [...state.runner.scoreArea]) {
        removeEverywhere(state, id);
        state.cardInstances[id]!.zone = { side: "corp", zone: "rd" };
        state.cardInstances[id]!.faceup = false;
        state.cardInstances[id]!.rezzed = false;
        state.corp.rd.push(id);
      }
    }
    // Regenerate the receipt and its exact credit frame after every cash change.
    if (condition === "can-tie-trace") state.runner.credits = 3;
    if (condition === "cannot-rez") state.corp.credits = 7;
    if (condition === "central-rez-reserve") state.corp.credits = 8;
  });
  const { playerView } = input;
  switch (condition) {
    case "missing-preparation-quote":
      // Deliberately missing public proof; no state or future quote is rewritten.
      delete playerView.runnerNextTurnCreditClicks;
      break;
    case "route-prohibited":
      // Explicit negative status-consumer contract, separate from the native cash scenes.
      playerView.servers.find((server) => server.id === "archives")!.statuses =
        [
          {
            id: "blocked-archives",
            kind: "run_prohibited",
            scope: "target_server",
            reason: "required_corp_activity_during_latest_corp_turn_missing",
            targetServerId: "archives",
            sourceCardInstanceId: "control-root",
            sourceAbilityId: "control-run-limitation",
            sourceTitle: "Control",
            sourceSide: "corp",
          },
        ];
      break;
  }
  const future = JSON.parse(
    archivesAction(input).payload!
      .postInstallSourceRezBranchesQuoteJson as string,
  );
  expect(future.complete).toBe(true);
  if (condition === "cannot-rez")
    expect(future.branches[0].funding.requiredAdditionalCredits).toBe(1);
  const assessment = archivesAssessment(input);
  if (condition === "central-rez-reserve") {
    expect(assessment).toMatchObject({
      knowledge: "known",
      disposition: "effect_missing",
      evidenceCode: "corp_off_server_ice_install_consumes_central_rez_reserve",
    });
  } else {
    // The quote is current and complete, but without the scoped zero-bid proof
    // its later trace is outside the general access model. Do not certify the
    // no-rez subset as complete protection knowledge for this optional trace.
    expect(assessment).toEqual({
      knowledge: "unknown",
      evidenceCode:
        "corp_ice_install_assessment_unknown:after_assessment_unknown",
    });
  }
});

it("rezzes the installed layer and stops a real Shredder run after three credit clicks", () => {
  const { state: initialState, corpDeck } = nativeTraceScene();
  let state = initialState;
  const act = (
    select: (action: LegalAction) => boolean,
    selectedChoices?: Record<string, unknown>,
  ) => {
    const side = state.activeSide;
    const action = getLegalActions(state, side).find(select);
    if (!action) throw new Error("Missing action at " + state.timingPoint);
    const result = applyAction(state, {
      actionId: action.actionId,
      matchId: state.matchId,
      clientKnownStateVersion: state.stateVersion,
      side,
      ...(selectedChoices ? { selectedChoices } : {}),
    });
    if (!result.ok) throw new Error(result.error.message);
    state = result.state;
  };
  expect(getPlayerView(state, "runner").own.agendaPoints).toBe(6);
  const cinderellaId = state.corp.hq.find((id) => state.cardInstances[id]?.definitionId === 440)!;
  act((a) => a.type === "install_card" && a.source === cinderellaId && a.payload?.serverId === "archives");
  act((a) => a.type === "end_turn");
  for (let click = 0; click < 3; click++) act((a) => a.type === "gain_credit");
  const runEventStart = state.eventLog.length;
  act(
    (a) =>
      a.type === "activated_card_ability" && a.payload?.accessServerId === "hq",
  );
  expect(state.run?.attackedServerId).toBe("archives");
  expect(state.run?.accessServerOverride).toBe("hq");
  expect(
    getPlayerView(state, "corp").servers.find((s) => s.id === "archives")!
      .ice[0]!.currentTraceIceRezQuotes,
  ).toEqual([
    expect.objectContaining({
      rezCredits: 8,
      corpBid: 0,
      corpTraceStrength: 6,
      maximumRunnerTraceStrength: 4,
      runnerCanBreak: false,
      guaranteedRunEnd: true,
    }),
  ]);
  const chooseCorp = (s: GameState) =>
    chooseAiAction(
      buildAiDecisionInput(s, "corp", {
        difficulty: "hard",
        ownDeckSnapshot: {
          deckSnapshotId: corpDeck.id,
          side: "corp",
          cards: corpDeck.cards.map((card) => ({
            cardId: card.id,
            quantity: card.quantity,
          })),
        },
      }),
    );
  const rez = chooseCorp(state);
  expect(rez.decisionDebug?.planFirstDecision?.selectedPlan?.moduleId).toBe(
    "corp.defend_servers",
  );
  act((a) => a.type === "rez_ice" && a.actionId === rez.actionId);
  act((a) => a.type === "continue_run");
  const bid = chooseCorp(state);
  act((a) => a.actionId === bid.actionId, bid.selectedChoices);
  act((a) => a.type === "resolve_choice", {
    choiceId: getPlayerView(state, "runner").pendingChoice!.choiceId,
    selectedOptionIds: ["bid_4"],
  });
  expect(state.run).toBeUndefined();
  const runEvents = state.eventLog.slice(runEventStart);
  expect(runEvents).toContainEqual(expect.objectContaining({
    publicPayload: expect.objectContaining({ sourceDefinitionId: 440, traceSuccessful: true }),
  }));
  expect(runEvents.some((event) => event.type === "access_card" && event.publicPayload.serverId === "hq")).toBe(false);
  expect(state.corp.credits).toBe(11);
});
