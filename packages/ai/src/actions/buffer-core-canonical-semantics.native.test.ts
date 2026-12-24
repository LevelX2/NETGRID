import {
  applyAction,
  createGameAfterSetup,
  hashState,
  replayEvents,
  getLegalActions,
  getPlayerView,
} from "@netgrid/engine";
import {
  moveRunnerCardCopyToGrip,
  toRunnerTurn,
} from "../../../engine/src/test-fixtures/mechanic-smoke-fixtures";
import { DEMO_DECKS } from "@netgrid/shared";
import { describe, expect, it } from "vitest";
import { buildActionSemanticCandidates } from "../action-semantic-candidate";
import { buildActionCardSemanticProfilesByDefinitionId } from "./action-card-semantic-profiles";
import { AI_HINTS_BY_CARD } from "../ai-hints";
import { runnerStrategicExchangeKinds } from "../runtime/runner-strategic-exchange";

// SP-969: consume the real CardSpec and Engine offer, without injected roles.
describe("finite memory-bank semantic metadata", () => {
  it("keeps Aster B-3 on its actual memory and restricted-credit contract", () => {
    const state = toRunnerTurn(
      createGameAfterSetup({
        seed: "SP-969-canonical-buffer-core",
        runnerDeck: {
          ...DEMO_DECKS.demo_runner_001,
          cards: [
            ...DEMO_DECKS.demo_runner_001.cards.filter(
              (card) => card.id !== 668,
            ),
            { id: 668, quantity: 1 },
          ],
        },
        corpDeck: DEMO_DECKS.demo_corp_001,
      }),
    );
    state.runner.credits = 10;
    state.runner.clicks = 4;
    const source = moveRunnerCardCopyToGrip(state, 668);
    const view = getPlayerView(state, "runner");
    const offers = getLegalActions(state, "runner");
    const candidates = buildActionSemanticCandidates({
      legalActions: offers,
      observerSide: "runner",
      stateVersion: state.stateVersion,
      visibleSourceDefinitionsByInstanceId: Object.fromEntries(
        view.own.gripOrHq
          .filter((card) => card.definitionId)
          .map((card) => [card.instanceId, card.definitionId!]),
      ),
      cardSemanticProfilesByDefinitionId:
        buildActionCardSemanticProfilesByDefinitionId(),
    });
    const install = candidates.find(
      (candidate) =>
        candidate.actionType === "install_card" &&
        candidate.sourceCardInstanceId === source,
    );
    expect(install).toBeDefined();
    expect(runnerStrategicExchangeKinds(install!)).toEqual([]);
    expect(install!.risks.map((risk) => risk.kind)).not.toContain(
      "future_agenda_point_forfeit",
    );
    expect(install!.risks.map((risk) => risk.kind)).not.toContain(
      "deck_replacement_conflict",
    );
    expect(install!.costProfile).toMatchObject({
      clickCost: 1,
      creditCost: 2,
      costKnownStatus: "known",
    });
    const offer = offers.find((action) => action.actionId === install!.actionId);
    expect(offer?.source).toBe(source);
    expect(offer?.expiresAtStateVersion).toBe(state.stateVersion);
    expect(view.own.memoryLimit).toBeDefined();
    const before = structuredClone(state);
    const result = applyAction(state, {
      matchId: state.matchId,
      side: "runner",
      actionId: offer!.actionId,
      clientKnownStateVersion: state.stateVersion,
    });
    expect(result.ok).toBe(true);
    if (!result.ok) throw new Error("Bound install must be legal");
    const after = result.state;
    expect(after.runner.rig.hardware).toContain(source);
    expect(after.runner.grip).not.toContain(source);
    expect(after.runner.credits).toBe(before.runner.credits - 2);
    expect(after.runner.clicks).toBe(before.runner.clicks - 1);
    expect(after.cardInstances[source]?.counters?.bit).toBe(3);
    expect(getPlayerView(after, "runner").own.memoryLimit)
      .toBe(view.own.memoryLimit! + 1);
    const replay = replayEvents(before, after.eventLog.slice(before.eventLog.length));
    expect(replay.ok).toBe(true);
    if (replay.ok) expect(hashState(replay.state)).toBe(hashState(after));
    const hint = AI_HINTS_BY_CARD.get(668)!;
    expect(hint.planRoles).toEqual(
      expect.arrayContaining(["memory_support", "icebreaker_credit_support"]),
    );
    expect(hint.functionSignals).toEqual(
      expect.arrayContaining(["setup.memory", "economy.finite_pool"]),
    );
  });

  it("preserves real card drawbacks in the same canonical hint path", () => {
    expect(AI_HINTS_BY_CARD.get(355)?.riskTags).toContain(
      "deck_replacement_conflict",
    );
    expect(AI_HINTS_BY_CARD.get(290)?.riskTags).toContain(
      "future_agenda_point_forfeit",
    );
  });
});
