import { coverageSupportActionIds } from "../rig-coverage/coverage-support";
import { afterEach, describe, expect, it } from "vitest";
import {
  applyAction,
  getLegalActions,
  hashState,
  replayEvents,
  validateGameState,
} from "@netgrid/engine";
import type { GameState } from "@netgrid/shared";
import {
  stillWorthSomethingFixture,
  stillWorthSomethingDeck,
  sellHardware,
} from "../../../../engine/src/test-fixtures/still-worth-something";
import {
  installRunnerProgramCopyForTest,
  removeEverywhere,
} from "../../../../engine/src/test-fixtures/mechanic-smoke-fixtures";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import { buildAiDecisionInput } from "../../runtime/ai-decision-input";
import { buildActionSemanticCandidates } from "../../action-semantic-candidate";
import { buildActionCardSemanticProfilesByDefinitionId } from "../../actions/action-card-semantic-profiles";
import { visibleSourceDefinitionsByInstanceId } from "../../runtime/visible-source-definitions";
import { runnerInstalledCardCostExclusion } from "./installed-card-cost-assessment";
import { validateRunnerInstalledCardCostQuote } from "../../actions/runner-installed-card-cost-quote";
import { releaseAiMatchRuntime } from "../../runtime/match-runtime-memory";

const matches = new Set<string>();
afterEach(() => {
  for (const id of matches) releaseAiMatchRuntime(id);
  matches.clear();
});
function input(state: GameState) {
  matches.add(state.matchId);
  const ownDeckSnapshot = {
    deckSnapshotId: "still-worth-something-native",
    side: "runner" as const,
    immutable: true as const,
    cards: stillWorthSomethingDeck.cards.map((c) => ({
      cardId: c.id,
      quantity: c.quantity,
    })),
  };
  return buildAiDecisionInput(state, "runner", {
    difficulty: "hard",
    ownDeckSnapshot,
  });
}
function decide(state: GameState) {
  const i = input(state);
  const candidates = buildActionSemanticCandidates({
    legalActions: i.legalActions,
    observerSide: "runner",
    stateVersion: state.stateVersion,
    visibleSourceDefinitionsByInstanceId: visibleSourceDefinitionsByInstanceId(
      i.playerView,
    ),
    cardSemanticProfilesByDefinitionId:
      buildActionCardSemanticProfilesByDefinitionId(),
  });
  const exclusions = candidates
    .filter(
      (c) =>
        i.legalActions.find((a) => a.actionId === c.actionId)?.type ===
        "play_event",
    )
    .map((c) => ({
      id: c.actionId,
      exclusion: runnerInstalledCardCostExclusion(i, c),
    }));
  const d = chooseAiAction(i);

  expect(d.fallbackUsed).toBe(false);
  expect(d.timeoutUsed).toBe(false);
  const action = i.legalActions.find((a) => a.actionId === d.actionId)!;
  expect(action).toBeDefined();
  const result = applyAction(state, {
    matchId: state.matchId,
    side: "runner",
    actionId: d.actionId!,
    clientKnownStateVersion: state.stateVersion,
    ...(d.selectedChoices ? { selectedChoices: d.selectedChoices } : {}),
  });
  expect(result.ok).toBe(true);
  if (!result.ok) throw Error(result.error.message);
  expect(validateGameState(result.state).errors).toEqual([]);
  const replay = replayEvents(
    state,
    result.state.eventLog.slice(state.eventLog.length),
  );
  expect(replay.ok).toBe(true);
  expect(replay.actualFinalStateHash).toBe(hashState(result.state));
  return {
    input: i,
    decision: d,
    action,
    after: result.state,
    exclusions,
    candidates,
    candidate: candidates.find((c) => c.actionId === d.actionId)!,
  };
}
function secondHardware(state: GameState) {
  const card = Object.values(state.cardInstances).find(
    (c) => c.definitionId === 668 && c.zone.zone !== "rig",
  )!;
  removeEverywhere(state, card.instanceId);
  state.runner.rig.hardware.push(card.instanceId);
  card.zone = { side: "runner", zone: "rig" };
  card.faceup = true;
  card.rezzed = true;
  card.counters = { bit: 3 };
  return card.instanceId;
}
describe("Economy owns an installed-hardware play cost", () => {
  it.each([0, 3])(
    "checks installed hardware stock before a real Coverage draw: %i",
    (stock) => {
      const f = stillWorthSomethingFixture();
      f.state.cardInstances[f.target]!.counters = { bit: stock };
      const retained = secondHardware(f.state);
      // Closed centrals and a full hand give immediate liquidity a concrete purpose.
      for (const server of f.state.corp.servers) {
        const ice = Object.values(f.state.cardInstances).find(
          (c) => c.definitionId === 491 && c.zone.zone !== "serverIce",
        )!;
        removeEverywhere(f.state, ice.instanceId);
        server.ice.push(ice.instanceId);
        ice.zone = { side: "corp", zone: "serverIce", serverId: server.id };
        ice.faceup = ice.rezzed = true;
      }
      while (f.state.runner.grip.length < 5) {
        const id = f.state.runner.stack.find(
          (id) => f.state.cardInstances[id]!.definitionId === 731,
        )!;
        removeEverywhere(f.state, id);
        f.state.runner.grip.push(id);
        f.state.cardInstances[id]!.zone = { side: "runner", zone: "grip" };
      }
      const d = decide(f.state);
      const sales = new Set(
        d.input.legalActions
          .filter((a) => a.type === "play_event" && a.source === f.source)
          .map((a) => a.actionId),
      );
      expect(sales.size).toBe(2);
      const coverage = coverageSupportActionIds(
        d.input,
        d.candidates,
        d.input.ownDeckCapabilities!,
        "breaker_code_gate",
        { deckHasStackAnswerOverride: true },
      );
      const offeredSales = coverage.drawForAnswerActionIds.filter((id) =>
        sales.has(id),
      );
      if (stock > 0) {
        expect(offeredSales).toEqual([]);
        expect(
          d.exclusions
            .filter((e) => sales.has(e.id))
            .every(
              (e) =>
                e.exclusion === "runner_liquidation_retains_useful_hardware",
            ),
        ).toBe(true);
        expect(d.action.source).not.toBe(f.source);
        expect(d.after.runner.rig.hardware).toEqual(
          expect.arrayContaining([retained, f.target]),
        );
        return;
      }
      expect(offeredSales).toEqual([d.action.actionId]);
      expect(d.action, JSON.stringify(d.exclusions)).toMatchObject({
        type: "play_event",
        source: f.source,
        payload: { onPlayTrashCardId: f.target },
      });
      expect(d.candidate.costProfile.additionalCosts).toContain(
        "trashInstalledCardId",
      );
      expect(d.candidate.functionalEffects).toContainEqual(
        expect.objectContaining({
          kind: "hardware_trash",
          scope: "hardware",
          target: "installed_card_trash_cost",
          amount: 1,
        }),
      );
      const plan = d.decision.decisionDebug?.planFirstDecision;
      expect(plan?.selectedPlan?.moduleId).toBe("runner.rig_and_coverage");
      expect(
        d.exclusions.find((e) => e.id === d.action.actionId)?.exclusion,
      ).toBeUndefined();
      expect(
        plan?.turnPlanning?.heads.some(
          (h) =>
            h.actionId === d.action.actionId &&
            h.witnessValid &&
            h.selectedInLine,
        ),
      ).toBe(true);
      expect(plan?.route?.actionId).toBe(d.action.actionId);
      expect(plan?.route?.stateVersion).toBe(f.state.stateVersion);
      expect(d.after.runner.credits).toBe(4);
      expect(d.after.runner.clicks).toBe(3);
      expect(d.after.runner.rig.hardware).toEqual([retained]);
      expect(d.after.runner.heap).toEqual(
        expect.arrayContaining([f.source, f.target]),
      );
    },
  );
  it.each(["credit-stock", "needed-memory"] as const)(
    "declines the legal sale when hardware retains %s value",
    (kind) => {
      const f = stillWorthSomethingFixture();
      f.state.runner.credits = 6;
      if (kind === "credit-stock") {
        secondHardware(f.state);
        f.state.cardInstances[f.target]!.counters = { bit: 3 };
      } else {
        for (let n = 0; n < 5; n++)
          installRunnerProgramCopyForTest(f.state, 251);
      }
      expect(
        getLegalActions(f.state, "runner").some(
          (a) => a.type === "play_event" && a.source === f.source,
        ),
      ).toBe(true);
      const d = decide(f.state);
      expect(d.action.type).not.toBe("play_event");
      expect(d.exclusions).not.toHaveLength(0);
      expect(
        d.exclusions.every(
          (e) => e.exclusion === "runner_liquidation_retains_useful_hardware",
        ),
      ).toBe(true);
      expect(d.after.runner.rig.hardware).toContain(f.target);
    },
  );
  it("rejects drifted source, target or version bindings and extra private quote fields", () => {
    const f = stillWorthSomethingFixture();
    const action = input(f.state).legalActions.find(
      (a) => a.source === f.source && a.type === "play_event",
    )!;
    expect(() => validateRunnerInstalledCardCostQuote(action)).not.toThrow();
    for (const patch of [
      { stateVersion: f.state.stateVersion + 1 },
      { targetCardInstanceId: "foreign" },
      { sourceCardInstanceId: "foreign" },
      { privateCards: ["hidden"] },
    ]) {
      const changed = structuredClone(action);
      Object.assign(changed.runnerInstalledCardCostQuote!, patch);
      expect(() => validateRunnerInstalledCardCostQuote(changed)).toThrow();
    }
  });
  it("natively resolves and applies the memory cleanup caused by a human's sale", () => {
    const f = stillWorthSomethingFixture();
    for (let n = 0; n < 5; n++) installRunnerProgramCopyForTest(f.state, 251);
    const sold = sellHardware(f.state, f.source, f.target);
    expect(sold.pendingChoice?.source).toContain(
      "runner.checkpoint_memory_cleanup",
    );
    const d = decide(sold);
    expect(d.action.type).toBe("resolve_choice");
    expect(d.after.pendingChoice).toBeUndefined();
    expect(d.after.runner.memoryUsed).toBe(4);
    expect(d.after.runner.credits).toBe(4);
  });
});
