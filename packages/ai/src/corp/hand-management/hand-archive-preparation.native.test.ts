import { afterEach, expect, it } from "vitest";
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
import fixture from "../../runner/hand-development/fixtures/wartungsfenster-test-decks.json";
import { corpHandArchiveNoNeedDisposition } from "./hand-archive-owner";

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
function initial(id: number) {
  const matchId = `native-hand-rez-${id}`;
  matches.add(matchId);
  let state = createGameAfterSetup({
    matchId,
    seed: `hand-rez-${id}`,
    corpDeck: fixture.decks.corp as DeckDefinition,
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
    .withCorpRemoteRoot("r1", id)
    .withRezzedCorpIceOnServer("hq", 622)
    .withRezzedCorpIceOnServer("rd", 654)
    .withRezzedCorpIceOnServer("archives", 635);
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
    ownDeckSnapshot: fixture.snapshots.corp as AiDeckStrategyDeckSnapshot,
  });
  Object.assign(input, buildAiDecisionInputDto(input));
  expect(input.playerView.opponent).not.toHaveProperty("gripOrHq");
  const decision = chooseAiAction(input),
    action = input.legalActions.find((a) => a.actionId === decision.actionId)!;
  expect(decision).toMatchObject({ fallbackUsed: false, timeoutUsed: false });
  return { input, decision, action };
}
it.each([674, 675, 683])(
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
    const state = initial(683);
    if (mode === "no_need")
      for (const id of [628, 663, 684])
        RealEngineFixtureBuilder.forState(state).withCorpCardInHq(id);
    if (mode === "no_function_click") state.corp.clicks = 0;
    if (mode === "cannot_pay") state.corp.credits = 0;
    expect(choose(state).action.type).not.toBe("rez_card");
  },
);
