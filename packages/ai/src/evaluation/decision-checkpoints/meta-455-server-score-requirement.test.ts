import { expectedPlanId } from "../../test-fixtures/expected-plan-id.test-support";
import { expect, it } from "vitest";
import checkpoint from "../../../../../data/scenarios/ai-decision-checkpoints/cp-meta-455-r11-g13-d500.json";
import type { AiDecisionInputWithDeckCapabilities } from "../../runtime/ai-decision-input";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import {
  resetResidentPlanPortfolioMemory,
  restoreResidentPlanPortfolioMemorySnapshot,
} from "../../plans/resident-plan-portfolio-memory";
import {
  restoreAiRuntimeCheckpoint,
  type AiRuntimeCheckpointV1,
} from "./runtime-checkpoint";
import { corpSameTurnScoreConversionPaths } from "../../plans/tactical-plan-corp-score-conversion";
import { corpAgendaInstallRequirement } from "../../plans/corp-agenda-install-requirement";
import { corpScorelineFeasibilityForDecisionInput } from "../../runtime/corp-scoreline-feasibility";

function babylonId(input: AiDecisionInputWithDeckCapabilities) {
  return input.playerView.own.gripOrHq.find(c => c.definitionId === 426)!.instanceId;
}
it("quotes Babylon without Overtime and selects the newly reachable terminal Tycho route", () => {
  const input = structuredClone(
    checkpoint.input,
  ) as unknown as AiDecisionInputWithDeckCapabilities;
  const runtime = structuredClone(
    checkpoint.runtime,
  ) as unknown as AiRuntimeCheckpointV1;
  resetResidentPlanPortfolioMemory();
  restoreAiRuntimeCheckpoint(
    input,
    input.ownDeckSnapshot!.deckSnapshotId,
    runtime,
  );
  restoreResidentPlanPortfolioMemorySnapshot(
    input,
    runtime.residentPlanPortfolio!,
  );
  const agenda = babylonId(input);
  const paths = corpSameTurnScoreConversionPaths(input).filter(
    (p) => p.agendaCardId === agenda,
  );
  expect(paths.find((p) => p.targetServerId === "r1")).toMatchObject({
    advancementRequirement: 2,
    creditsRequired: 2,
    clicksRequired: 3,
    clicksGenerated: 0,
    steps: [
      { kind: "install_score_target" },
      { kind: "basic_advance" },
      { kind: "basic_advance" },
      { kind: "score_ready" },
    ],
  });
  expect(paths.find((p) => p.targetServerId === "new_remote")).toMatchObject({
    advancementRequirement: 3,
    creditsRequired: 7,
    clicksRequired: 5,
    clicksGenerated: 2,
  });
  const result = chooseAiAction(input);
  const action = input.legalActions.find(
    (a) => a.actionId === result.actionId,
  )!;
  expect(action).toMatchObject({
    type: "play_operation",
    source: input.playerView.own.gripOrHq.find(c => c.definitionId === 509)!.instanceId,
  });
  const tychoParents = input.playerView.own.gripOrHq
    .filter(c => c.definitionId === 432 && input.legalActions.some(a =>
      a.type === "install_card" && a.source === c.instanceId && a.payload?.serverId === "r1"))
    .map(c => expectedPlanId("corp.score_agenda", `agenda:${c.instanceId}:r1`));
  const plan = result.decisionDebug?.planFirstDecision;
  const parent = plan?.rootPlanInstanceId;
  expect(tychoParents).toContain(parent);
  expect(plan?.leafExecutorInstanceId).toBe(parent);
  expect(plan?.route).toMatchObject({
    actionId: action.actionId,
    stateVersion: input.playerView.stateVersion,
  });
  expect(plan?.route?.stepId).toContain(parent!);
  expect(result.fallbackUsed).toBe(false);
  const direct = input.legalActions.find(
    (a) =>
      a.type === "install_card" &&
      a.source === agenda &&
      a.payload?.serverId === "r1",
  )!;
  expect(
    corpScorelineFeasibilityForDecisionInput(input)
      ?.currentTurnClosableActionIds,
  ).toContain(direct.actionId);
});

it.each([
  "missing",
  "schema",
  "card",
  "server",
  "version",
  "action-version",
  "action-timing",
  "negative",
  "fraction",
  "nonfinite",
])("fails closed for an invalid destination requirement: %s", (kind) => {
  const input = structuredClone(
    checkpoint.input,
  ) as unknown as AiDecisionInputWithDeckCapabilities;
  const action = input.legalActions.find(
    (a) =>
      a.type === "install_card" &&
      a.source === babylonId(input) &&
      a.payload?.serverId === "r1",
  )!;
  const p = action.payload!;
  if (kind === "missing")
    delete p.agendaInstallScoreHorizonQuoteAdvancementRequirement;
  if (kind === "schema")
    p.agendaInstallScoreHorizonQuoteSchemaVersion = "invalid";
  if (kind === "card") p.agendaInstallScoreHorizonQuoteCardId = "other";
  if (kind === "server")
    p.agendaInstallScoreHorizonQuoteTargetServerId = "r2";
  if (kind === "version")
    p.agendaInstallScoreHorizonQuoteExpiresAtStateVersion = input.playerView.stateVersion - 1;
  if (kind === "action-version") action.expiresAtStateVersion = input.playerView.stateVersion - 1;
  if (kind === "action-timing")
    action.timingPoint = "corp_discard.select_cards";
  if (kind === "negative")
    p.agendaInstallScoreHorizonQuoteAdvancementRequirement = -1;
  if (kind === "fraction")
    p.agendaInstallScoreHorizonQuoteAdvancementRequirement = 1.5;
  if (kind === "nonfinite")
    p.agendaInstallScoreHorizonQuoteAdvancementRequirement = Infinity;
  expect(() =>
    corpAgendaInstallRequirement(
      input.playerView,
      action,
      action.source,
      "r1",
    ),
  ).toThrow(/invalid_player_view_card_projection/);
});

it("keeps the quoted difficulty even when the next-turn horizon is incomplete", () => {
  const input = structuredClone(
    checkpoint.input,
  ) as unknown as AiDecisionInputWithDeckCapabilities;
  const action = input.legalActions.find(
    (a) =>
      a.type === "install_card" &&
      a.source === babylonId(input) &&
      a.payload?.serverId === "r1",
  )!;
  action.payload!.agendaInstallScoreHorizonQuoteComplete = false;
  expect(
    corpAgendaInstallRequirement(
      input.playerView,
      action,
      action.source,
      "r1",
    ),
  ).toBe(2);
});
