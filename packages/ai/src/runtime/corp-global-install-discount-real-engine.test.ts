import { beforeEach, expect, it } from "vitest";
import { applyAction, createGameAfterSetup } from "@netgrid/engine";
import {
  ORIGINALSET_DEFAULT_DECKS,
  type CorpRootRezIceInstallCostQuote,
  type GameState,
} from "@netgrid/shared";
import { planningCardFactsByDefinitionId } from "@netgrid/cards/planning";
import catalog from "../../../../data/decks/standard-deck-catalog-1.0.0.json";
import { RealEngineFixtureBuilder } from "../evaluation/real-engine-fixture-builder";
import { chooseCorpAction } from "../index";
import { chooseAiAction } from "../ai-runtime-public-entrypoints";
import { beginCorpObservation, observedCorpProbe } from "../plans/corp-decision-observation";
import { priorityCause } from "../simulation/corp-priority-explanation";
import { requireCorpDomain } from "../simulation/corp-ice-competition";
import { buildActionSemanticCandidates } from "../action-semantic-candidate";
import { buildActionCardSemanticProfilesByDefinitionId } from "../actions/action-card-semantic-profiles";
import { visibleSourceDefinitionsByInstanceId } from "./visible-source-definitions";
import { corpIceInstallCostSupportSignals } from "../corp/defense/corp-ice-install-cost-support";
import { resetResidentPlanPortfolioMemory } from "../plans/resident-plan-portfolio-memory";
import type { CorpGenericDefenseSignal } from "../plans/corp-defense-contracts";
import { buildPlanningStateIdentity } from "../plans/turn-planning-contracts";
import { buildAiDecisionInput } from "./ai-decision-input";
import { buildAiDecisionInputDto } from "../input-dto";

beforeEach(resetResidentPlanPortfolioMemory);
function fixture() {
  const d = catalog.decks.find(
    (d) => d.standardDeckId === "standard_corp_ivory_bastion",
  )!;
  const state = createGameAfterSetup({
    seed: "sp450-controlled-other-fort-discount",
    corpDeck: {
      id: d.standardDeckId,
      name: d.name,
      side: "corp",
      identity: d.identityCardId,
      cards: d.cards.map((c) => ({ id: c.cardId, quantity: c.quantity })),
    },
    runnerDeck: {
      ...ORIGINALSET_DEFAULT_DECKS.runner,
      cards: [
        ...ORIGINALSET_DEFAULT_DECKS.runner.cards.filter((c) => c.id !== 251),
        { id: 251, quantity: 1 },
      ],
    },
  });
  state.activeSide = "corp";
  state.phase = "corp_action_phase";
  state.timingPoint = "corp_action.main";
  state.corp.clicks = 3;
  const agenda = Object.values(state.cardInstances).find(
    (card) =>
      card.owner === "corp" &&
      planningCardFactsByDefinitionId(card.definitionId)?.type === "agenda",
  )!;
  RealEngineFixtureBuilder.forState(state)
    .withCorpHqSize(0)
    .withCorpCredits(12)
    .withCorpCardInHq(444)
    .withCorpCardInHq(agenda.definitionId)
    .withRezzedCorpIceOnServer("hq", 449)
    .withCorpRemoteRoot("rd", 536)
    .withRunnerProgramInstalled(251)
    .withRunnerCredits(4);
  const snapshot = {
    deckSnapshotId: d.standardDeckId,
    side: "corp" as const,
    cards: d.cards,
  };
  const inputFor = (current: GameState) =>
    buildAiDecisionInput(current, "corp", {
      difficulty: "hard",
      ownDeckSnapshot: snapshot,
    });
  const input = inputFor(state);
  const install = input.legalActions.find(
    (a) =>
      a.type === "install_card" &&
      a.payload?.placement === "ice" &&
      a.payload.serverId === "hq",
  )!;
  const rez = input.legalActions.find(
    (a) =>
      a.type === "rez_card" &&
      state.cardInstances[a.source]!.definitionId === 536,
  )!;
  const need: CorpGenericDefenseSignal = {
    kind: "generic",
    defenseId: "controlled-hq-install",
    serverId: "hq",
    phase: "install_ice",
    sourceDefinitionIds: [state.cardInstances[install.source]!.definitionId],
    actionIds: [install.actionId],
    value: 100,
    urgent: false,
    evidenceCode: "controlled_existing_hq_defense_need",
  };
  return { state, input, inputFor, install, rez, need };
}
function focus(
  input: ReturnType<typeof buildAiDecisionInput>,
  installSource: string,
  rezSource: string,
) {
  // Keep the full native view and facts; exclude unrelated installations and
  // operations from this exact Defense preparation control.
  input.legalActions = input.legalActions.filter(
    (a) =>
      a.type === "gain_credit" ||
      (a.type === "rez_card" && a.source === rezSource) ||
      (a.type === "install_card" &&
        a.source === installSource &&
        a.payload?.serverId === "hq"),
  );
  input.playerView.legalActions = input.legalActions;
  input.planningStateIdentity = buildPlanningStateIdentity(input);
}
function execute(state: GameState, actionId: string) {
  const result = applyAction(state, {
    matchId: state.matchId,
    side: "corp",
    actionId,
    clientKnownStateVersion: state.stateVersion,
  });
  if (!result.ok) throw Error(result.error.message);
  return result.state;
}

it("carries the native other-fort install discount through both DTO action lists", () => {
  const { input, install, rez } = fixture();
  const dto = buildAiDecisionInputDto(input);
  for (const actions of [dto.legalActions, dto.playerView.legalActions]) {
    const action = actions.find((a) => a.actionId === rez.actionId)!;
    const quote = JSON.parse(
      action.payload!.rootRezIceInstallCostQuoteJson as string,
    ) as CorpRootRezIceInstallCostQuote;
    expect(quote.sourceServerId).toBe("rd");
    expect(quote.installs).toContainEqual({
      cardInstanceId: install.source,
      targetServerId: "hq",
      beforeCredits: 1,
      afterCredits: 0,
    });
  }
});

it("executes the free preparation through the current Defense owner, preserving its exact installation step", () => {
  const { state, input, inputFor, install, rez } = fixture();
  focus(input, install.source, rez.source);
  const prepared = chooseCorpAction(input);
  expect(prepared).toMatchObject({
    actionId: rez.actionId,
    fallbackUsed: false,
    timeoutUsed: false,
  });
  const plan = prepared.decisionDebug!.planFirstDecision!;
  expect(plan.selectedPlan?.moduleId).toBe("corp.defend_servers");
  expect(plan.route).toMatchObject({
    actionId: rez.actionId,
    stateVersion: state.stateVersion,
    stepId: plan.selectedStep!.stepId,
    planInstanceId: plan.leafExecutorInstanceId,
  });
  const rezzed = execute(state, prepared.actionId!);
  const next = inputFor(rezzed);
  focus(next, install.source, rez.source);
  const nativeInstall = next.legalActions.find(
    (a) =>
      a.type === "install_card" &&
      a.source === install.source &&
      a.payload?.serverId === "hq",
  )!;
  const installed = chooseCorpAction(next);
  const nextPlan = installed.decisionDebug!.planFirstDecision!;
  expect(installed).toMatchObject({
    actionId: nativeInstall.actionId,
    fallbackUsed: false,
    timeoutUsed: false,
  });
  expect(nextPlan.selectedPlan?.moduleId).toBe("corp.defend_servers");
  expect(nextPlan.rootPlanInstanceId).toBe(plan.rootPlanInstanceId);
  expect(nextPlan.selectedStep).toEqual(plan.selectedStep);
  expect(nextPlan.route).toMatchObject({
    actionId: nativeInstall.actionId,
    stateVersion: rezzed.stateVersion,
    stepId: nextPlan.selectedStep!.stepId,
    planInstanceId: nextPlan.leafExecutorInstanceId,
  });
  const currentInstall = next.legalActions.find(
    (a) => a.actionId === installed.actionId,
  )!;
  expect(currentInstall.payload?.iceInstallTotalCost).toBe(0);
  const final = execute(rezzed, installed.actionId!);
  expect(final.corp.servers.find((s) => s.id === "hq")!.ice).toContain(
    install.source,
  );
  expect(final.corp.credits).toBe(state.corp.credits);
});

it.each(["missing_quote", "stale_quote", "different_fort"] as const)(
  "rejects an unbound discount preparation: %s",
  (change) => {
    const { input, install, rez, need } = fixture();
    const candidates = buildActionSemanticCandidates({
      legalActions: input.legalActions,
      observerSide: "corp",
      stateVersion: input.playerView.stateVersion,
      visibleSourceDefinitionsByInstanceId:
        visibleSourceDefinitionsByInstanceId(input.playerView),
      cardSemanticProfilesByDefinitionId:
        buildActionCardSemanticProfilesByDefinitionId(),
    });
    expect(
      corpIceInstallCostSupportSignals(input, candidates, [need]),
    ).toContainEqual(
      expect.objectContaining({
        actionIds: [rez.actionId],
        iceInstallCostSupportActionId: install.actionId,
        followupIceInstanceId: install.source,
        serverId: "hq",
      }),
    );
    const payload = rez.payload!;
    if (change === "missing_quote")
      delete payload.rootRezIceInstallCostQuoteJson;
    else if (change === "stale_quote") {
      const quote = JSON.parse(
        payload.rootRezIceInstallCostQuoteJson as string,
      );
      quote.stateVersion--;
      payload.rootRezIceInstallCostQuoteJson = JSON.stringify(quote);
    }
    const currentNeed =
      change === "different_fort" ? { ...need, serverId: "rd" as const } : need;
    expect(
      corpIceInstallCostSupportSignals(input, candidates, [currentNeed]),
    ).toEqual([]);
    expect(input.legalActions).toContain(install);
  },
);

it("follows a free rez to the selected terminal HQ installation", () => {
  const { state, inputFor, install, rez } = fixture();
  state.agendaPointsToWin = 1;
  const input = inputFor(state);
  focus(input, install.source, rez.source);
  const strategy = observedCorpProbe(beginCorpObservation(input));
  const choice = chooseAiAction(input, { corpAgendaProbe: { strategy } });
  const d = requireCorpDomain(strategy);
  const h = d.search.heads.find((s) => s.candidate === d.search.selected)!;
  expect(choice.actionId).toBe(rez.actionId);
  expect(h.priority).toBe("P2");
  const read = () => priorityCause(d, h, state.stateVersion);
  expect(read()).toMatchObject({
    category: "loss",
    fort: "hq",
    install: install.actionId,
  });
  const s = d.resources.services.find((s) => s.actions.includes(rez.actionId))!;
  expect(s.urgency!.priority).toBe("P3");
  s.urgency!.preparation!.ice = "other";
  expect(read()).toMatchObject({ category: "unproven" });
  expect(
    execute(state, choice.actionId!).cardInstances[rez.source]!.rezzed,
  ).toBe(true);
});
