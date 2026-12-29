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
import { corpContext } from "../../runtime/plan-first/corp";
import { buildActionSemanticCandidates } from "../../action-semantic-candidate";
import { visibleSourceDefinitionsByInstanceId } from "../../runtime/visible-source-definitions";
import { buildActionCardSemanticProfilesByDefinitionId } from "../../actions/action-card-semantic-profiles";
import { corpPunishPreparationCustodyRejection } from "./punish-plan-support";
import type { CorpPlanDomain } from "../../plans/corp-tactical-plan-contracts";
import { corpCentralRezShortfall } from "../defense/corp-defense-domain-signals";

afterEach(resetResidentPlanPortfolioMemory);

const corpDeck: DeckDefinition = {
  id: "punish-central-reserve",
  name: "Punish central reserve",
  identity: ORIGINALSET_DEFAULT_DECKS.corp.identity,
  side: "corp",
  cards: [
    { id: 5, quantity: 5 },
    { id: 8, quantity: 1 },
    { id: 12, quantity: 1 },
    { id: 25, quantity: 1 },
    { id: 1007, quantity: 1 },
    { id: 20, quantity: 1 },
    { id: 404, quantity: 10 },
  ],
};

it.each([
  { credits: 6, terminal: true, blocked: true, sourceDef: 25, rezCost: 3 },
  { credits: 8, terminal: true, blocked: false, sourceDef: 25, rezCost: 3 },
  { credits: 6, terminal: false, blocked: false, sourceDef: 25, rezCost: 3 },
  { credits: 6, terminal: true, blocked: false, sourceDef: 1007, rezCost: 0 },
])(
  "preserves funded terminal central defense before optional tag-source rez ($credits/$terminal/$sourceDef)",
  ({ credits, terminal, blocked, sourceDef, rezCost }) => {
    const state = createGame({
      seed: "punish-central-reserve",
      setupMode: "completed",
      traceRulesProfile: "classic_blind",
      corpDeck,
      runnerDeck: {
        id: "runner-punish-central-reserve",
        name: "Runner",
        identity: ORIGINALSET_DEFAULT_DECKS.runner.identity,
        side: "runner",
        cards: [{ id: 251, quantity: 12 }],
      },
    });
    // Controlled, valid zero-click position. All offers and selected effects are
    // produced by the native Engine; score-area setup is not a played match.
    RealEngineFixtureBuilder.forState(state)
      .withCorpHqSize(0)
      .withCorpCardInHq(20)
      .withCorpRemoteRoot("r1", sourceDef)
      .withCorpIceOnServer("rd", 12)
      .withRunnerCredits(0)
      .withRunnerTags(sourceDef === 1007 ? 1 : 0)
      .withRunnerGripSize(3)
      .withCorpCredits(credits);
    if (terminal) {
      scoreRunnerAgendaForTest(state, 5);
      scoreRunnerAgendaForTest(state, 8);
    }
    state.phase = "corp_action_phase";
    state.timingPoint = "corp_action.main";
    state.corp.clicks = 0;
    expect(validateGameState(state).ok).toBe(true);
    const input = buildAiDecisionInput(state, "corp", {
      difficulty: "normal",
      ownDeckSnapshot: {
        side: "corp",
        deckSnapshotId: "punish-central-reserve",
        cards: corpDeck.cards.map(({ id, quantity }) => ({
          cardId: id,
          quantity,
        })),
      },
    });
    expect(input.playerView.opponent.agendaPoints).toBe(terminal ? 5 : 0);
    const rez = input.legalActions.find((a) => a.type === "rez_card")!;
    expect(rez).toBeDefined();
    expect(rez.costs.reduce((sum, c) => sum + (c.credits ?? 0), 0)).toBe(
      rezCost,
    );
    expect(input.legalActions.some((a) => a.type === "end_turn")).toBe(true);
    const loss = corpCentralRezShortfall(
      input,
      undefined,
      {
        credits: credits - rezCost,
        clicks: 0,
        corpCreditGainDebt: 0,
      },
      {
        kind: "discretionary_head",
        protectTax: false,
        paidIceInstanceId: rez.source,
      },
    );
    if (blocked)
      expect(loss).toMatchObject({ server: "rd", claimCredits: 5, gap: 2 });
    else expect(loss).toBeUndefined();
    const candidates = buildActionSemanticCandidates({
      legalActions: input.legalActions,
      observerSide: "corp",
      stateVersion: state.stateVersion,
      visibleSourceDefinitionsByInstanceId:
        visibleSourceDefinitionsByInstanceId(input.playerView),
      cardSemanticProfilesByDefinitionId:
        buildActionCardSemanticProfilesByDefinitionId(),
    });
    const candidate = candidates.find((c) => c.actionId === rez.actionId)!;
    const domain = corpContext(input, candidates, undefined, undefined)
      .domain as CorpPlanDomain;
    const signal = domain.punishCampaigns.find((s) =>
      s.actionIds?.includes(rez.actionId),
    );
    if (sourceDef === 25) expect(signal).toBeDefined();
    if (signal) {
      const reject = (c = candidate, i = input) =>
        corpPunishPreparationCustodyRejection(
          i,
          c,
          signal,
          domain.scoreProjects,
          domain,
        );
      expect(reject()).toBe(
        blocked
          ? "corp_punish_preparation_spends_terminal_central_reserve"
          : undefined,
      );
      // Invalid offer variants are synthetic guard controls, never executed.
      expect(
        reject({ ...candidate, stateVersion: state.stateVersion + 1 }),
      ).toBeUndefined();
      expect(
        reject({ ...candidate, sourceCardInstanceId: "foreign" }),
      ).toBeUndefined();
      expect(
        reject(candidate, {
          ...input,
          legalActions: input.legalActions.filter(
            (a) => a.actionId !== rez.actionId,
          ),
        }),
      ).toBeUndefined();
    }
    const decision = chooseAiAction(input);
    const debug = decision.decisionDebug?.planFirstDecision;
    expect(decision).toMatchObject({ fallbackUsed: false, timeoutUsed: false });
    expect(debug?.turnPlanning?.coverage).toMatchObject({
      status: "pass",
      missingActionCount: 0,
      conflictingActionCount: 0,
    });
    const action = input.legalActions.find(
      (a) => a.actionId === decision.actionId,
    )!;
    expect(action.type).toBe(blocked ? "end_turn" : "rez_card");
    if (sourceDef === 25)
      expect(debug?.selectedPlan?.moduleId).toBe(
        blocked ? "corp.complete_turn" : "corp.punish_campaign",
      );
    if (blocked)
      expect(debug?.dispositions).toContainEqual({
        actionId: rez.actionId,
        ownerModuleId: "corp.punish_campaign",
        disposition: "explicitly_nonproductive",
        evidenceCode: "corp_punish_preparation_spends_terminal_central_reserve",
      });
    const result = applyAction(state, {
      matchId: state.matchId,
      side: "corp",
      actionId: action.actionId,
      clientKnownStateVersion: state.stateVersion,
    });
    if (!result.ok) throw Error(result.error.message);
    expect(result.state.corp.credits).toBe(
      blocked ? credits : credits - rezCost,
    );
    expect(result.state.cardInstances[rez.source]!.rezzed).toBe(!blocked);
    const replay = replayEvents(
      state,
      result.state.eventLog.slice(state.eventLog.length),
    );
    expect(replay.ok).toBe(true);
    expect(replay.actualFinalStateHash).toBe(hashState(result.state));
  },
);
