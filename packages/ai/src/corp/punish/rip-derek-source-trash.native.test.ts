import { publicInstallationOf } from "../../../../engine/src/game/state/public-installation";
import { afterEach, expect, it, vi } from "vitest";
import {
  applyAction,
  hashState,
  replayEvents,
  validateGameState,
} from "@netgrid/engine";
import { DEMO_DECKS, type GameState } from "@netgrid/shared";
import {
  derekAction,
  derekFixture,
  installDerekSources,
} from "../../../../engine/src/test-fixtures/rip-derek";
import {
  applyChoices,
  toCorpTurnFromRunnerMain,
} from "../../../../engine/src/test-fixtures/mechanic-smoke-fixtures";
import { RealEngineFixtureBuilder } from "../../evaluation/real-engine-fixture-builder";
import { buildAiDecisionInput } from "../../runtime/ai-decision-input";
import { buildAiDecisionInputDto } from "../../input-dto";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import { resetResidentPlanPortfolioMemory } from "../../plans/resident-plan-portfolio-memory";
import * as engineCards from "@netgrid/cards/engine";
import * as planningCards from "@netgrid/cards/planning";
import * as registry from "../../../../engine/src/card-implementations/registry";
import { buildActionSemanticCandidates } from "../../action-semantic-candidate";
import { punishSignals } from "./punish-signals";

vi.mock("@netgrid/cards/engine", async (original) => {
  const actual = await original<typeof import("@netgrid/cards/engine")>();
  return {
    ...actual,
    engineCardByDefinitionId: vi.fn(actual.engineCardByDefinitionId),
  };
});
vi.mock("@netgrid/cards/planning", async (original) => {
  const actual = await original<typeof import("@netgrid/cards/planning")>();
  return {
    ...actual,
    planningCardByDefinitionId: vi.fn(actual.planningCardByDefinitionId),
  };
});
vi.mock(
  "../../../../engine/src/card-implementations/registry",
  async (original) => {
    const actual =
      await original<
        typeof import("../../../../engine/src/card-implementations/registry")
      >();
    return {
      ...actual,
      cardImplementationForDefinitionId: vi.fn(
        actual.cardImplementationForDefinitionId,
      ),
    };
  },
);
const originalEngineCard = vi
  .mocked(engineCards.engineCardByDefinitionId)
  .getMockImplementation()!;
const originalPlanningCard = vi
  .mocked(planningCards.planningCardByDefinitionId)
  .getMockImplementation()!;
const originalImplementation = vi
  .mocked(registry.cardImplementationForDefinitionId)
  .getMockImplementation()!;
function removalPrice(price: number) {
  vi.mocked(engineCards.engineCardByDefinitionId).mockImplementation((id) => {
    const card = originalEngineCard(id);
    return id !== 1258 || !card
      ? card
      : {
          ...card,
          engine: {
            ...card.engine,
            corpTrashInstalledRunnerSource: {
              ...card.engine.corpTrashInstalledRunnerSource!,
              cost: { clicks: 1, credits: price },
            },
          },
        };
  });
  vi.mocked(planningCards.planningCardByDefinitionId).mockImplementation(
    (id) => {
      const card = originalPlanningCard(id);
      return id !== 1258 || !card
        ? card
        : {
            ...card,
            engine: {
              ...card.engine,
              corpTrashInstalledRunnerSource: {
                ...card.engine.corpTrashInstalledRunnerSource!,
                cost: { clicks: 1, credits: price },
              },
            },
          };
    },
  );
  vi.mocked(registry.cardImplementationForDefinitionId).mockImplementation(
    (id) => {
      const card = originalImplementation(id);
      return id !== 1258 || !card
        ? card
        : {
            ...card,
            corpTrashInstalledRunnerSource: {
              ...card.corpTrashInstalledRunnerSource!,
              cost: { clicks: 1, credits: price },
            },
          };
    },
  );
}

afterEach(resetResidentPlanPortfolioMemory);
afterEach(() => {
  vi.restoreAllMocks();
  vi.mocked(engineCards.engineCardByDefinitionId).mockImplementation(
    originalEngineCard,
  );
  vi.mocked(planningCards.planningCardByDefinitionId).mockImplementation(
    originalPlanningCard,
  );
  vi.mocked(registry.cardImplementationForDefinitionId).mockImplementation(
    originalImplementation,
  );
});
function inputFor(state: GameState) {
  const input = buildAiDecisionInput(state, "corp", {
    difficulty: "hard",
    eventTail: state.eventLog,
    ownDeckSnapshot: {
      deckSnapshotId: "rip-derek-corp-ai",
      side: "corp",
      cards: [
        ...DEMO_DECKS.demo_corp_001.cards,
        { id: 671, quantity: 1 },
        { id: 574, quantity: 1 },
      ].map(({ id, quantity }) => ({ cardId: id, quantity })),
    },
  });
  return Object.assign(input, buildAiDecisionInputDto(input));
}
it.each([
  { scoreLine: false, price: 0, protection: false },
  { scoreLine: false, price: 1, protection: false },
  { scoreLine: false, price: 2, protection: false },
  { scoreLine: true, price: 1, protection: false },
  { scoreLine: false, price: 1, protection: true },
])(
  "binds native source removal price $price, scoring=$scoreLine, prevention=$protection",
  ({ scoreLine, price, protection }) => {
    removalPrice(price);
    const f = derekFixture({ targetDefinitionId: 671, protection });
    let state = installDerekSources(f.state, f.sourceIds);
    if (protection)
      state = derekAction(
        state,
        "runner",
        (a) => a.type === "install_card" && a.source === f.protectionId,
      );
    state = toCorpTurnFromRunnerMain(state);
    Object.assign(state.cardInstances[f.targetId]!, {
      faceup: true,
      rezzed: true,
    });
    RealEngineFixtureBuilder.forState(state)
      .withCorpHqSize(0)
      .withCorpCredits(scoreLine ? 1 : 10);
    if (scoreLine)
      RealEngineFixtureBuilder.forState(state).withCorpRemoteAgenda("r2", 2, {
        faceup: true,
      });
    const initial = structuredClone(state),
      input = inputFor(state);
    const removal = input.legalActions.find(
      (a) => a.type === "trigger_ability" &&
      a.source === publicInstallationOf(state, f.sourceIds[0]!),
    )!;
    expect(input.playerView.opponent.tags).toBe(0);
    expect(removal).toBeDefined();
    expect(removal.costs).toMatchObject([{ clicks: 1, credits: price }]);
    expect(JSON.stringify(input.playerView)).not.toContain("Time to Collect");
    const candidates = buildActionSemanticCandidates({
      legalActions: input.legalActions,
      observerSide: "corp",
      stateVersion: state.stateVersion,
    });
    expect(
      punishSignals(input, candidates, undefined, undefined, []).find(
        (signal) => signal.actionIds?.includes(removal.actionId),
      ),
    ).toMatchObject({
      guarantee: "robust_but_reactive",
      visibleTerminalProjection: false,
    });
    const decision = chooseAiAction(input);
    const selected = input.legalActions.find(
      (a) => a.actionId === decision.actionId,
    )!;
    expect(decision).toMatchObject({ fallbackUsed: false, timeoutUsed: false });
    expect(decision.decisionDebug?.planFirstDecision).toMatchObject({
      selectedPlan: {
        moduleId: scoreLine ? "corp.score_agenda" : "corp.punish_campaign",
      },
      route: { actionId: selected.actionId, stateVersion: state.stateVersion },
    });
    if (scoreLine) expect(selected.type).toBe("advance_card");
    else expect(selected.actionId).toBe(removal.actionId);
    const result = applyAction(state, {
      matchId: state.matchId,
      side: "corp",
      actionId: selected.actionId,
      clientKnownStateVersion: state.stateVersion,
      ...(decision.selectedChoices
        ? { selectedChoices: decision.selectedChoices }
        : {}),
    });
    if (!result.ok) throw Error(result.error.message);
    state = result.state;
    expect(validateGameState(state).ok).toBe(true);
    expect(state.corp.credits).toBe(scoreLine ? 0 : 10 - price);
    if (protection) {
      expect(state.pendingChoice?.side).toBe("runner");
      expect(state.runner.rig.resources).toContain(f.sourceIds[0]);
      // Controlled opponent response: the Corp head cannot claim this unknown
      // hidden protection will decline. The actual Engine result keeps Derek.
      const response = state.eventModificationWindow!.candidates.find(
        (candidate) =>
          candidate.preventedTrashTargetIds?.includes(f.sourceIds[0]!),
      )!;
      state = applyChoices(state, "runner", [response.candidateId]);
      if (state.pendingChoice?.side === "runner")
        state = applyChoices(state, "runner", [f.sourceIds[0]!]);
      expect(state.pendingChoice).toBeUndefined();
    }
    if (scoreLine || protection)
      expect(state.runner.rig.resources).toContain(f.sourceIds[0]);
    else {
      expect(state.runner.rig.resources).not.toContain(f.sourceIds[0]);
      expect(state.runner.heap).toContain(f.sourceIds[0]);
    }
    const replay = replayEvents(
      initial,
      state.eventLog.slice(initial.eventLog.length),
    );
    expect(replay.ok).toBe(true);
    expect(hashState(replay.state)).toBe(hashState(state));
  },
);
