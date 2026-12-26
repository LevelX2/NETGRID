import { expectedPlanId } from "../../test-fixtures/expected-plan-id.test-support";
import { referencesDefaultDeckCard } from "./compact-card-reference.test-support";
import fixture from "../../../../../data/scenarios/ai-decision-checkpoints/cp-manual-20261108-corp-hq-allocation.json";
import firstRemoteFixture from "../../../../../data/scenarios/ai-decision-checkpoints/cp-manual-d09-hq-d30.json";
import secondRemoteLayerFixture from "../../../../../data/scenarios/ai-decision-checkpoints/cp-manual-d09-hq-d33.json";
import terminalAlternateEntryFixture from "../../../../../data/scenarios/ai-decision-checkpoints/cp-p742-g11-d277.json";
import { afterEach, expect, it } from "vitest";
import { applyAction } from "@netgrid/engine";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import { allocateCorpCentralDefenseFromAiFacts } from "../../corp/defense/corp-central-defense-facts-adapter";
import { resetResidentPlanPortfolioMemory } from "../../plans/resident-plan-portfolio-memory";
import type { AiDecisionInputWithDeckCapabilities } from "../../runtime/ai-decision-input";
import { corpVisibleBoardCompanion } from "./corp-visible-board-companion.test-support";
import {
  restoreAiRuntimeCheckpoint,
  type AiRuntimeCheckpointV1,
} from "./runtime-checkpoint";

afterEach(resetResidentPlanPortfolioMemory);

function capturedPosition(fixture: unknown) {
  const capture = structuredClone(fixture) as {
    input: AiDecisionInputWithDeckCapabilities;
    runtime: AiRuntimeCheckpointV1;
    validation: Record<string, boolean>;
  };
  expect(Object.values(capture.validation).every(Boolean)).toBe(true);
  expect(capture.input.playerView.opponent).not.toHaveProperty("gripOrHq");
  const position = corpVisibleBoardCompanion(capture.input, {
    missingVisibility: "standard_installation",
  });
  capture.input = position.input;
  restoreAiRuntimeCheckpoint(
    capture.input,
    capture.input.ownDeckSnapshot!.deckSnapshotId,
    capture.runtime,
  );
  return position;
}
const capturedInput = (fixture: unknown) => capturedPosition(fixture).input;

it("retains higher HQ agenda exposure in the concrete installation at D34", () => {
  const input = capturedInput(fixture);
  const decision = chooseAiAction(input);
  expect(input.legalActions.some((a) => a.actionId === decision.actionId)).toBe(
    true,
  );
  expect(decision.fallbackUsed).toBe(false);
  const selected = input.legalActions.find(
    (a) => a.actionId === decision.actionId,
  )!;
  expect(selected.payload?.serverId).toBe("hq");
  expect(selected.type).toBe("install_card");
  expect(
    decision.decisionDebug?.planFirstDecision?.selectedPlan?.moduleId,
  ).toBe("corp.defend_servers");
});

it.each([
  ["Filter", firstRemoteFixture, 456, 2],
  ["Data Wall", secondRemoteLayerFixture, 449, 3],
] as const)(
  "protects repeated HQ exposure with %s",
  (_label, fixture, ice, recentTurns) => {
    const { input, state } = capturedPosition(fixture);
    expect(allocateCorpCentralDefenseFromAiFacts({ input })).toMatchObject({
      selectedServerId: "hq",
      evidence: {
        hq: {
          threat: "acute",
          recentSuccessfulAccessRunnerTurns: recentTurns,
        },
      },
    });
    const decision = chooseAiAction(input);
    const action = input.legalActions.find(
      (entry) => entry.actionId === decision.actionId,
    );
    expect(decision.fallbackUsed).toBe(false);
    expect(input.playerView.own.gripOrHq.find(
      (card) => card.instanceId === action?.source,
    )?.definitionId).toBe(ice);
    expect(action?.payload?.serverId).toBe("hq");
    const creditCost = action!.costs.reduce((sum, cost) => sum + (cost.credits ?? 0), 0);
    const applied = applyAction(state, {
      matchId: state.matchId, side: "corp", actionId: action!.actionId,
      clientKnownStateVersion: state.stateVersion,
    });
    if (!applied.ok) throw Error(applied.error.message);
    expect(applied.state.corp.credits).toBe(state.corp.credits - creditCost);
    expect(applied.state.corp.servers.find(s => s.id === "hq")!.ice)
      .toContain(action!.source);
    expect(decision.evidence).toContain("plan_priority_class:P3");
    expect(decision.decisionDebug?.planFirstDecision).toMatchObject({
      rootPlanInstanceId: expectedPlanId("corp.defend_servers", "server-defense-portfolio"),
      route: {
        actionId: decision.actionId,
        stateVersion: input.playerView.stateVersion,
      },
    });
  },
);

it("keeps the score parent if HQ has no repeat access", () => {
  const input = capturedInput(firstRemoteFixture);
  const isEarlierAccess = (event: (typeof input.eventTail)[number]) =>
    event.type === "access_card" &&
    event.stateVersionBefore === 36 &&
    event.publicPayload.serverId === "hq";
  input.playerView.publicEvents = input.playerView.publicEvents.filter(
    (event) => !isEarlierAccess(event),
  );
  input.eventTail = input.eventTail.filter((event) => !isEarlierAccess(event));
  expect(allocateCorpCentralDefenseFromAiFacts({ input })).toMatchObject({
    evidence: { hq: { threat: "acute", recentSuccessfulAccessRunnerTurns: 1 } },
  });
  const decision = chooseAiAction(input);
  expect(decision.actionId).toContain(".new_remote.");
  expect(
    decision.decisionDebug?.planFirstDecision?.portfolio.find(
      (instance) =>
        instance.instanceId ===
        decision.decisionDebug?.planFirstDecision?.rootPlanInstanceId,
    )?.moduleId,
  ).toBe("corp.score_agenda");
});

it("keeps immediately effective remote protection in the same priority band", () => {
  const input = capturedInput(firstRemoteFixture);
  input.playerView.opponent.rig = input.playerView.opponent.rig!.filter(
    (card) => card.type !== "program",
  );
  const decision = chooseAiAction(input);
  const offer = input.legalActions.find(a => a.actionId === decision.actionId);
  expect(offer?.payload?.serverId).toBe("new_remote");
  expect(
    decision.decisionDebug?.planFirstDecision?.portfolio.find(
      (instance) =>
        instance.instanceId ===
        decision.decisionDebug?.planFirstDecision?.rootPlanInstanceId,
    )?.moduleId,
  ).toBe("corp.score_agenda");
  expect(
    decision.evidence?.some((code) =>
      code.includes("score_protection_satisfied"),
    ),
  ).toBe(true);
});

it.each([true, false])(
  "uses the funded entrance to the same terminal access when the diversion is visible (%s)",
  (diversionVisible) => {
    const input = capturedInput(terminalAlternateEntryFixture);
    expect(input.playerView.opponent.agendaPoints).toBe(6);
    if (!diversionVisible) {
      input.playerView.opponent.rig = input.playerView.opponent.rig!.filter(
        (card) => card.definitionId !== 274,
      );
    }
    const decision = chooseAiAction(input);
    const head = input.legalActions.find(
      (a) => a.actionId === decision.actionId,
    );
    expect(decision.fallbackUsed).toBe(false);
    const allocation = allocateCorpCentralDefenseFromAiFacts({ input });
    expect(allocation.status).toBe("known");
    if (allocation.status !== "known")
      throw new Error("Current central allocation missing");
    if (diversionVisible) expect(head?.payload?.serverId).toBe("archives");
    else {
      // With the fixed-fort diversion absent, retain an actual terminal
      // central defense rather than predicting the Runner's next entrance.
      expect(["hq", "rd"]).toContain(head?.payload?.serverId);
      expect(head?.payload?.serverId).not.toBe("archives");
    }
    if (diversionVisible) {
      expect(head?.actionId).toSatisfy((reference: string | undefined) =>
        referencesDefaultDeckCard(reference, 491),
      );
      expect(head?.payload?.postInstallRezQuoteFinalCredits).toBe(3);
    }
    expect(decision.decisionDebug?.planFirstDecision).toMatchObject({
      rootPlanInstanceId: expectedPlanId("corp.defend_servers", "server-defense-portfolio"),
      priority: { effectiveClass: "P2" },
      route: {
        actionId: decision.actionId,
        stateVersion: input.playerView.stateVersion,
      },
    });
  },
);
