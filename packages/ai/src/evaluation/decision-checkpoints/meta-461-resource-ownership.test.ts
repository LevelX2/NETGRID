import { readFileSync } from "node:fs";
import { afterEach, describe, expect, it } from "vitest";
import {
  applyAction,
  hashGameState,
  replayEvents,
  validateGameState,
} from "@netgrid/engine";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import { buildAiDecisionInputDto } from "../../input-dto";
import type { AiDecisionInputWithDeckCapabilities } from "../../runtime/ai-decision-input";
import {
  restoreAiRuntimeCheckpoint,
  type AiRuntimeCheckpointV1,
} from "./runtime-checkpoint";
import { resetResidentPlanPortfolioMemory } from "../../plans/resident-plan-portfolio-memory";
import { assessKnownRezzedIcePath } from "../../visible-run-analysis";
import { expectCurrentPlanBinding } from "../../test-fixtures/current-plan-binding.test-support";
import { corpVisibleBoardCompanion } from "./corp-visible-board-companion.test-support";
function fixture(name: string) {
  const cp = JSON.parse(
    readFileSync(
      new URL(
        `../../../../../data/scenarios/ai-decision-checkpoints/cp-meta-461-r6-${name}.json`,
        import.meta.url,
      ),
      "utf8",
    ),
  ) as {
    input: AiDecisionInputWithDeckCapabilities;
    runtime: AiRuntimeCheckpointV1;
  };
  const input = { ...cp.input, ...buildAiDecisionInputDto(cp.input) };
  restoreAiRuntimeCheckpoint(
    input,
    input.ownDeckSnapshot!.deckSnapshotId,
    cp.runtime,
  );
  return input;
}
afterEach(resetResidentPlanPortfolioMemory);
describe("meta461 round6 causal resource ownership", () => {
  it("requests the source breaker for a downstream no-break lock", () => {
    const input = fixture("g8-d193"),
      v = input.playerView,
      s = v.servers.find((s) => s.id === "r1")!;
    expect(
      assessKnownRezzedIcePath(
        s.ice,
        v.own.rig!,
        v.own.credits,
        s.root,
        v.opponent.credits,
      ),
    ).toMatchObject({
      missingCoverage: ["ap", "sentry"],
      unbreakableIceTitle: "Neural Blade",
    });
    const matador = v.own.gripOrHq.find((card) => card.definitionId === 32)!;
    const decision = chooseAiAction(input);
    expect(
      input.legalActions.find((a) => a.actionId === decision.actionId),
    ).toMatchObject({
      type: "install_card",
      source: matador.instanceId,
    });
    expect(decision.fallbackUsed).toBe(false);
  });
  it("builds Score's protected counter bank without cashing it out for ordinary funding", () => {
    const { state, input } = corpVisibleBoardCompanion(fixture("g40-d98"));
    const server = input.playerView.servers.find((s) => s.id === "r1")!;
    const bank = server.root.find((card) => card.definitionId === 559)!;
    expect(input.playerView.own).toMatchObject({ credits: 3, clicks: 3 });
    expect(bank).toMatchObject({
      rezzed: true,
      advancementCounters: 1,
      counterBankPreparationQuote: {
        sourceCardId: bank.instanceId,
        expiresAtStateVersion: input.playerView.stateVersion,
        location: { kind: "installed_root", serverId: server.id },
        advancementCounters: 1,
        cashout: { advancementCounterCost: 1, creditGain: 1, actionCost: 0 },
      },
    });
    expect(
      Math.min(
        ...input.playerView.own.gripOrHq
          .filter((card) => card.type === "agenda")
          .map((card) => card.advancementRequirement!),
      ),
    ).toBe(3);
    expect(
      assessKnownRezzedIcePath(
        server.ice,
        input.playerView.opponent.rig!,
        input.playerView.opponent.credits,
        server.root,
        input.playerView.own.credits,
      ),
    ).toMatchObject({ canReachAccess: false, missingCoverage: ["code_gate"] });
    const cashout = input.legalActions.find(
      (action) =>
        action.source === bank.instanceId &&
        action.payload?.cardImplementationAdvancementCounterCost === 1,
    );
    expect(cashout).toMatchObject({
      type: "activated_card_ability",
      expiresAtStateVersion: input.playerView.stateVersion,
      costs: [],
      payload: { cardId: bank.instanceId, gainCreditsAmount: 1 },
    });

    // The old Scheduler expectation chose a basic credit for Venice. The
    // current TurnPlanner preserves the same investment by building the bank
    // toward the known three-counter handoff; it must not liquidate and rebuild.
    const decision = chooseAiAction(input);
    const { root, executor, action, plan } = expectCurrentPlanBinding(
      input,
      decision,
      { root: "corp.score_agenda" },
    );
    expect(executor.instanceId).toBe(root.instanceId);
    expect(root).toMatchObject({
      phase: "advance_counter_bank",
      moduleState: {
        signal: {
          feasible: true,
          counterBank: {
            sourceCardInstanceId: bank.instanceId,
            sourceDefinitionId: bank.definitionId,
            serverId: server.id,
            advancementCounters: 1,
            counterTarget: 3,
            quoteStateVersion: input.playerView.stateVersion,
          },
        },
      },
    });
    expect(plan.route).toMatchObject({
      capabilityId: "advance_score_counter_bank",
    });
    expect(action).toMatchObject({
      type: "advance_card",
      source: bank.instanceId,
      costs: [{ clicks: 1, credits: 1 }],
      payload: { cardId: bank.instanceId },
    });
    expect(action.actionId).not.toBe(cashout!.actionId);
    const advanced = applyAction(state, {
      matchId: state.matchId,
      side: "corp",
      actionId: action.actionId,
      clientKnownStateVersion: state.stateVersion,
    });
    expect(advanced.ok).toBe(true);
    if (!advanced.ok) throw new Error(advanced.error.message);
    expect(advanced.state.cardInstances[bank.instanceId]).toMatchObject({
      advancementCounters: 2,
      zone: { side: "corp", zone: "serverRoot", serverId: server.id },
    });
    expect(advanced.state.corp).toMatchObject({ credits: 2, clicks: 2 });
    expect(validateGameState(advanced.state)).toMatchObject({ ok: true });
    const replay = replayEvents(
      state,
      advanced.state.eventLog.slice(state.eventLog.length),
    );
    expect(replay.ok).toBe(true);
    expect(hashGameState(replay.state)).toBe(hashGameState(advanced.state));
  });
  it("does not rebuild a publicly exposed non-threatening bluff after liquidation", () => {
    const input = fixture("g25-d251"),
      exposedBank = input.playerView.servers
        .find((server) => server.id === "r1")!.root
        .find((card) => card.definitionId === 559)!,
      decision = chooseAiAction(input),
      a = input.legalActions.find((a) => a.actionId === decision.actionId)!;
    expect(a).not.toMatchObject({
      type: "advance_card",
      source: exposedBank.instanceId,
    });
    expect(decision.fallbackUsed).toBe(false);
    expect(decision.decisionDebug?.planFirstDecision?.route).toMatchObject({
      actionId: a.actionId,
      stateVersion: input.playerView.stateVersion,
    });
  });
});

describe("source-lock coverage contrasts", () => {
  it("keeps an independently uncovered inner ICE as the real barrier", () => {
    const v = fixture("g8-d193").playerView,
      s = v.servers.find((s) => s.id === "r1")!;
    const rig = v.own.rig!.filter((c) => c.definitionId !== 34);
    expect(assessKnownRezzedIcePath(s.ice, rig, 24, s.root, 0)).toMatchObject({
      missingCoverage: ["code_gate"],
      unbreakableIceTitle: "Filter",
    });
  });
  it("does not invent a downstream lock without a future ICE", () => {
    const v = fixture("g8-d193").playerView,
      s = v.servers.find((s) => s.id === "r1")!;
    const result = assessKnownRezzedIcePath(
      s.ice.slice(1),
      v.own.rig!,
      24,
      s.root,
      0,
    );
    expect(result.knownPathBlockedByEtr).not.toBe(true);
  });
  it("opens the path with the source breaker and keeps lack of credits a funding need", () => {
    const v = fixture("g8-d193").playerView,
      s = v.servers.find((s) => s.id === "r1")!,
      matador = v.own.gripOrHq.find((c) => c.definitionId === 32)!,
      rig = [...v.own.rig!, { ...matador, rezzed: true }];
    expect(assessKnownRezzedIcePath(s.ice, rig, 24, s.root, 0)).toMatchObject({
      canReachAccess: true,
      visibleBreakCost: 6,
    });
    const poor = assessKnownRezzedIcePath(s.ice, rig, 1, s.root, 0);
    expect(poor.knownPathBlockedByMissingCoverage).not.toBe(true);
    expect(poor.unpayableReason).toMatch(/unaffordable/);
  });
});
