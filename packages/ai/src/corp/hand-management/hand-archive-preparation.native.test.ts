import { afterEach, expect, it, vi } from "vitest";
import type { DeckDefinition, GameState, LegalAction } from "@netgrid/shared";
import {
  applyAction,
  createGameAfterSetup,
  getLegalActions,
  hashState,
  replayEvents,
  validateGameState,
} from "@netgrid/engine";
import { RealEngineFixtureBuilder } from "../../evaluation/real-engine-fixture-builder";
import { buildAiDecisionInput } from "../../runtime/ai-decision-input";
import { buildAiDecisionInputDto } from "../../input-dto";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import type { AiDeckStrategyDeckSnapshot } from "../../deck-strategy-snapshot";
import { releaseAiMatchRuntime } from "../../runtime/match-runtime-memory";
import { moveCorpCardToArchives } from "../../../../engine/src/test-fixtures/mechanic-smoke-fixtures";
import fixture from "../../runner/hand-development/fixtures/wartungsfenster-test-decks.json";
import { currentCorpHandPreparationQuote } from "../../actions/corp-hand-preparation-quote";
import { corpHandArchiveNoNeedDisposition } from "./hand-archive-owner";
import { buildActionSemanticCandidates } from "../../action-semantic-candidate";
import { corpHandArchivePreparationSignals } from "./hand-archive-preparation";
import type { CorpScoreProjectSignal } from "../../plans/corp-score-contracts";

vi.mock("@netgrid/cards/engine", async (original) => {
  const actual = await original<typeof import("@netgrid/cards/engine")>();
  const { legacyCorpDrawDiscardCard, legacyCorpDrawDiscardDefinition } =
    await import("../../../../engine/src/test-fixtures/legacy-corp-draw-discard-implementation");
  return {
    ...actual,
    cardSpecImplementations: () =>
      actual
        .cardSpecImplementations()
        .map((rule) =>
          legacyCorpDrawDiscardDefinition(rule, rule.cardDefinitionId),
        ),
    cardSpecImplementationById: (id: number) =>
      legacyCorpDrawDiscardDefinition(
        actual.cardSpecImplementationById(id),
        id,
      ),
    engineCardByDefinitionId: (id: number) =>
      legacyCorpDrawDiscardCard(actual.engineCardByDefinitionId(id), id),
  };
});
vi.mock("@netgrid/cards/planning", async (original) => {
  const actual = await original<typeof import("@netgrid/cards/planning")>();
  const { legacyCorpDrawDiscardCard } =
    await import("../../../../engine/src/test-fixtures/legacy-corp-draw-discard-implementation");
  return {
    ...actual,
    planningCardByDefinitionId: (id: number) =>
      legacyCorpDrawDiscardCard(actual.planningCardByDefinitionId(id), id),
  };
});

const matches = new Set<string>();
afterEach(() => {
  for (const id of matches) releaseAiMatchRuntime(id);
  matches.clear();
});
function apply(
  state: GameState,
  action: LegalAction,
  choices?: Record<string, unknown>,
) {
  const result = applyAction(state, {
    matchId: state.matchId,
    side: action.side,
    actionId: action.actionId,
    clientKnownStateVersion: state.stateVersion,
    ...(choices ? { selectedChoices: choices } : {}),
  });
  expect(result.ok).toBe(true);
  if (!result.ok) throw Error(result.error.code);
  expect(validateGameState(result.state).ok).toBe(true);
  return result.state;
}
function initial(id: number, fromHq = false) {
  const matchId = `native-hand-rez-${id}`;
  matches.add(matchId);
  let state = createGameAfterSetup({
    matchId,
    seed: `hand-rez-${id}`,
    corpDeck: {
      ...fixture.decks.corp,
      cards: [
        ...fixture.decks.corp.cards,
        ...(fixture.decks.corp.cards.some((c) => c.id === id)
          ? []
          : [{ id, quantity: 1 }]),
      ],
    } as DeckDefinition,
    runnerDeck: fixture.decks.runner as DeckDefinition,
  });
  state = apply(
    state,
    getLegalActions(state, "corp").find((a) => a.type === "mandatory_draw")!,
  );
  RealEngineFixtureBuilder.forState(state)
    .withCorpCredits(10)
    .withRunnerCredits(0)
    .withCorpHqSize(0)
    .withRezzedCorpIceOnServer("hq", 622)
    .withRezzedCorpIceOnServer("rd", 654)
    .withRezzedCorpIceOnServer("archives", 635);
  if (fromHq) RealEngineFixtureBuilder.forState(state).withCorpCardInHq(id);
  else RealEngineFixtureBuilder.forState(state).withCorpRemoteRoot("r1", id);
  if (id === 675) {
    for (const card of state.corp.rd.splice(1)) {
      state.corp.archives.push(card);
      Object.assign(state.cardInstances[card]!, {
        zone: { side: "corp", zone: "archives" },
        faceup: true,
        rezzed: false,
      });
    }
  }
  expect(validateGameState(state).ok).toBe(true);
  return state;
}
function choose(state: GameState) {
  const input = buildAiDecisionInput(state, "corp", {
    difficulty: "hard",
    ownDeckSnapshot: {
      ...fixture.snapshots.corp,
      cards: [
        ...fixture.snapshots.corp.cards,
        ...(Object.values(state.cardInstances).some(
          (c) => c.definitionId === 1245,
        )
          ? [{ cardId: 1245, quantity: 1 }]
          : []),
      ],
    } as AiDeckStrategyDeckSnapshot,
  });
  Object.assign(input, buildAiDecisionInputDto(input));
  expect(input.playerView.opponent).not.toHaveProperty("gripOrHq");
  const decision = chooseAiAction(input),
    action = input.legalActions.find((a) => a.actionId === decision.actionId)!;
  expect(decision).toMatchObject({ fallbackUsed: false, timeoutUsed: false });
  return { input, decision, action };
}
it.each([674, 675, 683, 1245])(
  "prepares and really uses installed hand/archive function %s through its Hand owner",
  (id) => {
    let state = initial(id);
    const before = structuredClone(state),
      head = choose(state);
    expect(head.action.type).toBe("rez_card");
    expect(head.decision.decisionDebug?.planFirstDecision).toMatchObject({
      selectedPlan: { moduleId: "corp.hand_and_agenda_management" },
      route: {
        actionId: head.action.actionId,
        stateVersion: state.stateVersion,
      },
    });
    const source = head.action.source;
    expect(state.cardInstances[source]!.definitionId).toBe(id);
    expect(state.corp.servers.find((server) => server.id === "r1")!.root).toContain(source);
    state = apply(state, head.action);
    expect(state.cardInstances[source]!.rezzed).toBe(true);
    expect(state.corp.hq).toEqual(before.corp.hq);
    expect(state.corp.clicks).toBe(before.corp.clicks);
    const use = choose(state);
    expect(use.action).toMatchObject({
      type: "activated_card_ability",
      source,
    });
    expect(
      use.decision.decisionDebug?.planFirstDecision?.selectedPlan?.moduleId,
    ).toBe("corp.hand_and_agenda_management");
    state = apply(state, use.action, use.decision.selectedChoices);
    for (let n = 0; state.pendingChoice && n < 6; n++) {
      const selected = choose(state);
      state = apply(state, selected.action, selected.decision.selectedChoices);
    }
    expect(state.pendingChoice).toBeUndefined();
    if (id === 675) {
      expect(state.corp.rd.length).toBe(before.corp.rd.length + 1);
      const after = choose(state);
      const offered = after.input.legalActions.find(
        (a) => a.type === "activated_card_ability" && a.source === source,
      );
      expect(offered).toBeDefined();
      expect(
        corpHandArchiveNoNeedDisposition(after.input, offered!),
      ).toMatchObject({
        actionId: offered!.actionId,
        disposition: "explicitly_nonproductive",
        ownerModuleId: "corp.hand_and_agenda_management",
        evidenceCode:
          "corp_hand_archive_current_mandatory_draw_horizon_sufficient",
      });
      expect(after.decision.actionId).not.toBe(offered!.actionId);
    } else expect(state.corp.hq.length).toBe(1);
    const replay = replayEvents(
      before,
      state.eventLog.filter((e) => e.stateVersionAfter > before.stateVersion),
    );
    expect(replay.ok).toBe(true);
    expect(replay.actualFinalStateHash).toBe(hashState(state));
  },
);
it.each([674, 683])(
  "keeps an active hand function owned when HQ no longer needs refill: %s",
  (id) => {
    let state = initial(id);
    for (const card of [628, 663, 684])
      RealEngineFixtureBuilder.forState(state).withCorpCardInHq(card);
    const source = state.corp.servers
      .flatMap((s) => s.root)
      .find((card) => state.cardInstances[card]!.definitionId === id)!;
    state = apply(
      state,
      getLegalActions(state, "corp").find(
        (a) => a.type === "rez_card" && a.source === source,
      )!,
    );
    const before = structuredClone(state),
      beforeHash = hashState(state);
    const selected = choose(state);
    const offered = selected.input.legalActions.find(
      (a) => a.type === "activated_card_ability" && a.source === source,
    );
    expect(offered).toBeDefined();
    expect(
      corpHandArchiveNoNeedDisposition(selected.input, offered!),
    ).toMatchObject({
      actionId: offered!.actionId,
      disposition: "explicitly_nonproductive",
      ownerModuleId: "corp.hand_and_agenda_management",
      evidenceCode: "corp_hand_archive_current_hq_refill_not_needed",
    });
    expect(selected.decision.actionId).not.toBe(offered!.actionId);
    expect(hashState(state)).toBe(beforeHash);
    state = apply(state, selected.action, selected.decision.selectedChoices);
    const replay = replayEvents(
      before,
      state.eventLog.filter((e) => e.stateVersionAfter > before.stateVersion),
    );
    expect(replay.ok).toBe(true);
    expect(replay.actualFinalStateHash).toBe(hashState(state));
  },
);
it.each(["no_need", "no_function_click", "cannot_pay"])(
  "does not prepare a function without its complete current need: %s",
  (mode) => {
    const state = initial(mode === "cannot_pay" ? 674 : 683);
    if (mode === "no_need")
      for (const id of [628, 663, 684])
        RealEngineFixtureBuilder.forState(state).withCorpCardInHq(id);
    if (mode === "no_function_click") state.corp.clicks = 0;
    if (mode === "cannot_pay") state.corp.credits = 0;
    expect(choose(state).action.type).not.toBe("rez_card");
  },
);

it.each([
  [674, false],
  [683, false],
  [674, true],
  [1245, false],
] as const)(
  "prepares hand function %s through rez and draw with an existing fort %s",
  (id, existingFort) => {
    let state = initial(id, true);
    if (existingFort)
      RealEngineFixtureBuilder.forState(state).withRezzedCorpIceOnServer(
        "r1",
        642,
      );
    const before = structuredClone(state);
    const source = state.corp.hq.find(
      (card) => state.cardInstances[card]!.definitionId === id,
    )!;
    for (const type of ["install_card", "rez_card", "activated_card_ability"]) {
      const head = choose(state);
      expect(head.action.type).toBe(type);
      expect(head.action.source).toBe(source);
      expect(
        head.decision.decisionDebug?.planFirstDecision?.selectedPlan?.moduleId,
      ).toBe("corp.hand_and_agenda_management");
      if (type === "install_card") {
        expect(
          head.input.legalActions
            .filter(
              (action) =>
                action.source === source &&
                action.corpHandPreparationQuote?.complete,
            )
            .map((action) => action.payload?.serverId)
            .sort(),
        ).toEqual(existingFort ? ["new_remote", "r1"] : ["new_remote"]);
        expect(head.action.corpHandPreparationQuote).toMatchObject({
          complete: true,
          handCountAfterPreparation: 0,
          draw: { sourceCardInstanceId: source },
        });
      }
      state = apply(state, head.action, head.decision.selectedChoices);
    }
    for (let n = 0; state.pendingChoice && n < 6; n++) {
      const head = choose(state);
      state = apply(state, head.action, head.decision.selectedChoices);
    }
    expect(state.corp.hq).toHaveLength(1);
    const replay = replayEvents(
      before,
      state.eventLog.slice(before.eventLog.length),
    );
    expect(replay.ok).toBe(true);
    expect(replay.actualFinalStateHash).toBe(hashState(state));
  },
);
it.each([
  "no_need",
  "no_function_click",
  "cannot_rez",
  "existing_function",
  "existing_function_after_hq_reduction",
])("declines HQ preparation without its complete witness: %s", (mode) => {
  const state = initial(674, true);
  const source = state.corp.hq[0]!;
  if (mode === "no_need")
    for (const id of [628, 663, 684])
      RealEngineFixtureBuilder.forState(state).withCorpCardInHq(id);
  if (mode === "no_function_click") state.corp.clicks = 1;
  if (mode === "cannot_rez") state.corp.credits = 1;
  if (
    mode === "existing_function" ||
    mode === "existing_function_after_hq_reduction"
  )
    RealEngineFixtureBuilder.forState(state).withCorpRemoteRoot("r2", 683, 0, {
      rezzed: true,
      faceup: true,
    });
  if (mode === "existing_function_after_hq_reduction")
    for (const id of [628, 663])
      RealEngineFixtureBuilder.forState(state).withCorpCardInHq(id);
  const head = choose(state);
  expect(
    head.action.type === "install_card" && head.action.source === source,
  ).toBe(false);
});

it.each(["missing", "version", "source", "mandatory_horizon"])(
  "rejects broken current HQ preparation bindings: %s",
  (mode) => {
    const state = initial(674, true),
      head = choose(state),
      action = structuredClone(head.action),
      q = action.corpHandPreparationQuote!;
    expect(q.complete).toBe(true);
    if (!q.complete) throw Error("Expected complete quote");
    if (mode === "missing") delete action.corpHandPreparationQuote;
    if (mode === "version") q.stateVersion++;
    if (mode === "source") q.sourceCardInstanceId = "foreign";
    if (mode === "mandatory_horizon") q.draw.requiredRdCount++;
    expect(() => currentCorpHandPreparationQuote(head.input, action)).toThrow(
      /engine_quote_contract_failed/,
    );
  },
);

it.each([8, 9])(
  "preserves the published score floor %s after installation and conditional rez",
  (floor) => {
    const state = initial(674, true),
      { input, action } = choose(state),
      candidates = buildActionSemanticCandidates({
        legalActions: input.legalActions,
        observerSide: "corp",
        stateVersion: state.stateVersion,
      });
    // The actual Engine offers are native; this test publishes a controlled Score-owner reserve.
    const projects = [
      {
        projectId: "published-score-reserve",
        serverId: "r1",
        fundingMilestone: {
          kind: "score_credit_milestone",
          basis: { kind: "score_continuation_floor" },
          targetCredits: floor,
          observedCredits: 10,
          remainingGap: 0,
          priorityClass: "P3",
          hardness: "hard",
          deadline: "next_corp_turn",
          releaseCondition: "parent_invalidated_or_higher_priority_preemption",
        },
      },
    ] as CorpScoreProjectSignal[];
    const signals = corpHandArchivePreparationSignals(
      input,
      candidates,
      projects,
      undefined,
    );
    expect(signals.some((s) => s.actionIds?.includes(action.actionId))).toBe(
      floor === 8,
    );
  },
);

it.each([true, false])(
  "prepares a real HQ draw source when another draw card is in Archives (faceup=%s)",
  (faceup) => {
    const state = initial(683, true);
    const archived = moveCorpCardToArchives(state, 674, faceup);
    expect(state.cardInstances[archived]!.zone.zone).toBe("archives");
    const head = choose(state);
    expect(
      head.input.playerView.own.heapOrArchives.find(
        (c) => c.instanceId === archived,
      )?.definitionId,
    ).toBe(674);
    expect(
      head.input.playerView.corpInstalledDrawQuotes!.some(
        (q) => q.sourceCardInstanceId === archived,
      ),
    ).toBe(false);
    expect(head.action.type).toBe("install_card");
    expect(state.cardInstances[head.action.source]!.definitionId).toBe(683);
    expect(
      head.decision.decisionDebug?.planFirstDecision?.selectedPlan?.moduleId,
    ).toBe("corp.hand_and_agenda_management");
    const after = apply(state, head.action, head.decision.selectedChoices);
    expect(after.cardInstances[head.action.source]!.zone.zone).toBe(
      "serverRoot",
    );
    expect(after.cardInstances[archived]!.zone.zone).toBe("archives");
  },
);
