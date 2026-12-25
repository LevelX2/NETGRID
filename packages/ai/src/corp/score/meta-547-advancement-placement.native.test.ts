import { printedPlay } from "../../test-fixtures/printed-card.test-support";
import { currentOffer } from "../../test-fixtures/current-offer.test-support";
import { readFileSync } from "node:fs";
import { afterEach, describe, expect, it } from "vitest";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import { buildAiDecisionInputDto } from "../../input-dto";
import type { AiDecisionInputWithDeckCapabilities } from "../../runtime/ai-decision-input";
import {
  restoreAiRuntimeCheckpoint,
  type AiRuntimeCheckpointV1,
} from "../../evaluation/decision-checkpoints/runtime-checkpoint";
import {
  resetResidentPlanPortfolioMemory,
  residentPlanPortfolioSnapshot,
} from "../../plans/resident-plan-portfolio-memory";
import {
  createGameAfterSetup,
  applyAction,
  replayEvents,
  hashGameState,
  getLegalActions,
  getPlayerView,
} from "@netgrid/engine";
import { buildAiDecisionInput } from "../../runtime/ai-decision-input";
import { RealEngineFixtureBuilder } from "../../evaluation/real-engine-fixture-builder";
function fixture(decision: number) {
  const saved = JSON.parse(
    readFileSync(
      new URL(
        "../../../../../data/scenarios/ai-decision-checkpoints/cp-meta-547-r1-g12-d" +
          decision +
          ".json",
        import.meta.url,
      ),
      "utf8",
    ),
  ) as {
    input: AiDecisionInputWithDeckCapabilities;
    runtime: AiRuntimeCheckpointV1;
    validation: Record<string, boolean>;
  };
  expect(Object.values(saved.validation).every(Boolean)).toBe(true);
  return {
    input: { ...saved.input, ...buildAiDecisionInputDto(saved.input) },
    runtime: saved.runtime,
  };
}
afterEach(resetResidentPlanPortfolioMemory);
describe("exact advancement placement from the chosen score parent", () => {
  it("finishes the cheaper installed Babylon before spending the operation on its sibling", () => {
    const before = fixture(175);
    restoreAiRuntimeCheckpoint(
      before.input,
      before.input.ownDeckSnapshot!.deckSnapshotId,
      before.runtime,
    );
    const first = chooseAiAction(before.input);
    const projects = before.input.playerView.servers
      .flatMap((server) => server.root)
      .filter((card) => card.definitionId === 426);
    expect(projects.map((card) => card.advancementCounters)).toEqual(
      expect.arrayContaining([0, 2]),
    );
    const cheaper = projects.filter((card) => card.advancementCounters === 2);
    expect(cheaper).toHaveLength(1);
    expect(first.fallbackUsed).toBe(false);
    expect(before.input.legalActions.find((a) => a.actionId === first.actionId)).toMatchObject({
      type: "advance_card",
      source: cheaper[0]!.instanceId,
      costs: [{ clicks: 1, credits: 1 }],
      expiresAtStateVersion: before.input.playerView.stateVersion,
    });
  });
  it("binds both counters to the exact current Engine target and replays the distribution", () => {
    const saved = fixture(175),
      snapshot = saved.input.ownDeckSnapshot!;
    const initial = createGameAfterSetup({
      seed: "current-advancement-binding",
      matchId: "current-advancement-binding",
      corpDeck: {
        id: snapshot.deckSnapshotId,
        name: "Current advancement binding",
        side: "corp",
        identity: 3,
        cards: snapshot.cards.map((card) => ({
          id: card.cardId,
          quantity: card.quantity,
        })),
      },
    });
    initial.activeSide = "corp";
    initial.phase = "corp_action_phase";
    initial.timingPoint = "corp_action.main";
    initial.corp.clicks = 2;
    RealEngineFixtureBuilder.forState(initial)
      .withCorpHqSize(0)
      .withCorpCredits(7)
      .withCorpCardInHq(516)
      .withCorpRemoteRoot("r1", 426)
      .withRezzedCorpIceOnServer("r1", 449);
    const agendaId = initial.corp.servers.find(
      (server) => server.id === "r1",
    )!.root[0]!;
    const input = buildAiDecisionInput(initial, "corp", {
      difficulty: "hard",
      ownDeckSnapshot: snapshot,
    });
    const first = chooseAiAction(input);
    expect(
      initial.cardInstances[
        input.legalActions.find((action) => action.actionId === first.actionId)!
          .source!
      ]!.definitionId,
    ).toBe(516);
    const portfolio = residentPlanPortfolioSnapshot(input)!;
    const executor = portfolio.instances.find(
      (i) => i.instanceId === portfolio.executorInstanceId,
    )!;
    expect(executor.moduleState).toMatchObject({
      choiceContinuation: {
        targetCardId: agendaId,
        placements: [{ targetCardId: agendaId, amount: 2 }],
      },
    });
    const played = applyAction(initial, {
      matchId: initial.matchId,
      side: "corp",
      actionId: first.actionId!,
      clientKnownStateVersion: initial.stateVersion,
      ...(first.selectedChoices
        ? { selectedChoices: first.selectedChoices }
        : {}),
    });
    if (!played.ok) throw Error(played.error.message);
    const choice = buildAiDecisionInput(played.state, "corp", {
      difficulty: "hard",
      ownDeckSnapshot: snapshot,
    });
    const result = chooseAiAction(choice);
    const pending = choice.playerView.pendingChoice!;
    const placements = pending.options.filter((option) => option.value === `${agendaId}:2`);
    expect(placements).toHaveLength(1);
    expect(result).toMatchObject({
      actionId: currentOffer(choice, "resolve_choice").actionId,
      fallbackUsed: false,
      timeoutUsed: false,
      selectedChoices: { choiceId: pending.choiceId, selectedOptionIds: [placements[0]!.id] },
    });
    const resolved = applyAction(played.state, {
      matchId: initial.matchId,
      side: "corp",
      actionId: result.actionId!,
      clientKnownStateVersion: played.state.stateVersion,
      ...(result.selectedChoices
        ? { selectedChoices: result.selectedChoices }
        : {}),
    });
    if (!resolved.ok) throw Error(resolved.error.message);
    expect(resolved.state.cardInstances[agendaId]!.advancementCounters).toBe(2);
    expect(resolved.state.corp.credits).toBe(initial.corp.credits - printedPlay(516));
    expect(resolved.state.corp.clicks).toBe(initial.corp.clicks - 1);
    expect(resolved.state.corp.scoreArea).not.toContain(agendaId);
    // Two placements are preparation: Babylon needs a third advancement.
    // On the same native state with the last Credit missing, neither advance
    // nor score is legal. No hidden information or strategic ranking changed.
    const short = structuredClone(resolved.state);
    short.corp.credits = 0;
    expect(getLegalActions(short, "corp").some(
      (a) => a.source === agendaId && (a.type === "advance_card" || a.type === "score_agenda"),
    )).toBe(false);
    const advance = getLegalActions(resolved.state, "corp").find(
      (a) => a.type === "advance_card" && a.source === agendaId,
    )!;
    const advanced = applyAction(resolved.state, {
      matchId: resolved.state.matchId, side: "corp",
      actionId: advance.actionId, clientKnownStateVersion: resolved.state.stateVersion,
    });
    if (!advanced.ok) throw Error(advanced.error.message);
    expect(advanced.state.corp.credits).toBe(resolved.state.corp.credits - 1);
    expect(advanced.state.corp.clicks).toBe(0);
    expect(advanced.state.cardInstances[agendaId]!.advancementCounters).toBe(3);
    const score = getLegalActions(advanced.state, "corp").find(
      (a) => a.type === "score_agenda" && a.source === agendaId,
    )!;
    const scored = applyAction(advanced.state, {
      matchId: advanced.state.matchId, side: "corp",
      actionId: score.actionId, clientKnownStateVersion: advanced.state.stateVersion,
    });
    if (!scored.ok) throw Error(scored.error.message);
    expect(scored.state.corp.scoreArea).toContain(agendaId);
    expect(getPlayerView(scored.state, "corp").own.agendaPoints).toBe(
      getPlayerView(initial, "corp").own.agendaPoints + 1,
    );
    expect(scored.state.turnSerial).toBe(initial.turnSerial);
    const replay = replayEvents(
      initial,
      scored.state.eventLog.slice(initial.eventLog.length),
    );
    expect(replay.ok).toBe(true);
    expect(hashGameState(replay.state)).toBe(hashGameState(scored.state));
  });
  it("fails closed when an otherwise exact choice origin omits its allocation", () => {
    const saved = fixture(176);
    restoreAiRuntimeCheckpoint(
      saved.input,
      saved.input.ownDeckSnapshot!.deckSnapshotId,
      saved.runtime,
    );
    expect(() => chooseAiAction(saved.input)).toThrow(/window_origin_missing/);
  });
});
