import { readFileSync } from "node:fs";
import { afterEach, expect, it } from "vitest";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import { applyAction } from "@netgrid/engine";
import { restoreAiRuntimeCheckpoint } from "../../evaluation/decision-checkpoints/runtime-checkpoint";
import {
  resetResidentPlanPortfolioMemory,
  residentPlanPortfolioSnapshot,
} from "../../plans/resident-plan-portfolio-memory";
import { corpWinningScoreSiblingDominates } from "./score-terminal-route-dominance";
import { buildActionSemanticCandidates } from "../../action-semantic-candidate";
import { buildPlanningStateIdentity } from "../../plans/turn-planning-contracts";
import { corpVisibleBoardCompanion } from "../../evaluation/decision-checkpoints/corp-visible-board-companion.test-support";
import { removeFromAllZones } from "../../../../engine/src/game/state/zone-mutation";
import { CARD_DEFINITIONS_BY_ID } from "../../../../engine/src/card-definitions";
function state(agendaPointsToWin = 7) {
  const cp = JSON.parse(
    readFileSync(
      new URL(
        "../../runtime/test-fixtures/meta591-g40-d274-terminal-sibling.json",
        import.meta.url,
      ),
      "utf8",
    ),
  );
  const { input, state: position } = corpVisibleBoardCompanion(cp.input, {
    missingVisibility: "standard_installation",
    modify: (position) => {
      position.agendaPointsToWin = agendaPointsToWin;
      // Dominance requires a certified next-turn score horizon. Unrelated HQ
      // overflow introduced a discard information boundary instead. Preserve
      // both competing agendas while removing that independent obstruction.
      while (position.corp.hq.length > 5) {
        const id = position.corp.hq.find(id =>
          CARD_DEFINITIONS_BY_ID[position.cardInstances[id]!.definitionId]!.type !== "agenda",
        )!;
        if (!id) throw Error("No unrelated HQ card for the sibling control");
        removeFromAllZones(position, id);
        position.corp.rd.push(id);
        Object.assign(position.cardInstances[id]!, {
          zone: { side: "corp", zone: "rd" }, faceup: false, rezzed: false,
        });
      }
    },
  });
  input.planningStateIdentity = buildPlanningStateIdentity(input);
  return { cp, input, position };
}

function scoreSignals(input: ReturnType<typeof state>["input"]) {
  return residentPlanPortfolioSnapshot(input)!.instances
    .filter(x => x.moduleId === "corp.score_agenda")
    .map(x => (x.moduleState as any).signal);
}

function candidates(input: ReturnType<typeof state>["input"]) {
  return buildActionSemanticCandidates({
    legalActions: input.legalActions,
    visibleSourceDefinitionsByInstanceId: Object.fromEntries(
      input.playerView.own.gripOrHq.map(x => [x.instanceId, x.definitionId!]),
    ),
  });
}
afterEach(resetResidentPlanPortfolioMemory);
it("admits a funded protected winning HQ agenda before preserving a nonwinning prepared sibling", () => {
  const { cp, input, position } = state();
  expect(Object.values(cp.validation)).toEqual(Array(9).fill(true));
  restoreAiRuntimeCheckpoint(
    input,
    input.ownDeckSnapshot!.deckSnapshotId,
    cp.runtime,
  );
  const before = JSON.stringify(input),
    decision = chooseAiAction(input);
  expect(decision.fallbackUsed || decision.timeoutUsed).toBe(false);
  expect(JSON.stringify(input)).toBe(before);
  const projects = scoreSignals(input);
  const winning = projects.find(x => x.agendaInstanceId === "c1y" && x.serverId === "r1");
  const prepared = projects.find(x => x.agendaInstanceId === "c1h" && x.serverId === "r1");
  // Discovery has already disabled the dominated route. Test the dominance
  // predicate with its pre-admission viability, not the output it just pruned.
  expect(prepared.feasible).toBe(false);
  expect(corpWinningScoreSiblingDominates(input, candidates(input), winning, { ...prepared, feasible: true })).toBe(true);
  const installed = applyAction(position, {
    matchId: position.matchId, side: "corp", actionId: winning.actionIds[0],
    clientKnownStateVersion: position.stateVersion,
  });
  if (!installed.ok) throw Error(installed.error.message);
  expect(installed.state.corp.servers.find(s => s.id === "r1")!.root).toContain(winning.agendaInstanceId);
  expect(
    projects.find(
      (x) =>
        x.agendaInstanceId === "c1y" &&
        x.serverId === "r1",
    ),
  ).toMatchObject({ terminalScore: true, feasible: true });
  expect(
    projects.find(
      (x) =>
        x.agendaInstanceId === "c1y" &&
        x.serverId === "r2",
    )?.feasible,
  ).toBe(false);
});
it("does not displace a prepared agenda with winning-sibling dominance when both agendas win", () => {
  const { cp, input } = state(6);
  restoreAiRuntimeCheckpoint(
    input,
    input.ownDeckSnapshot!.deckSnapshotId,
    cp.runtime,
  );
  const decision = chooseAiAction(input);
  const projects = scoreSignals(input);
  const prepared = projects.find(x => x.agendaInstanceId === "c1h" && x.serverId === "r1");
  const sibling = projects.find(x => x.agendaInstanceId === "c1y" && x.serverId === "r1");
  expect(prepared).toMatchObject({ terminalScore: true, feasible: true });
  expect(corpWinningScoreSiblingDominates(input, candidates(input), sibling, prepared)).toBe(false);
  expect(decision.fallbackUsed || decision.timeoutUsed).toBe(false);
});

it.each([
  "blocked_route",
  "stale_protection",
  "stale_install_projection",
  "unfunded_protection",
  "defense_point_cost",
  "unknown_protection",
  "stale_horizon",
  "different_target",
  "empty_deck",
  "winning_preparation",
] as const)("keeps winning-sibling dominance fail-closed for %s", (kind) => {
  const { cp, input } = state();
  restoreAiRuntimeCheckpoint(
    input,
    input.ownDeckSnapshot!.deckSnapshotId,
    cp.runtime,
  );
  chooseAiAction(input);
  const signals = residentPlanPortfolioSnapshot(input)!
    .instances.filter((x) => x.moduleId === "corp.score_agenda")
    .map((x) => (x.moduleState as any).signal);
  const winning = structuredClone(
    signals.find(
      (x) =>
        x.agendaInstanceId === "c1y" &&
        x.serverId === "r1",
    ),
  );
  const previous = structuredClone(
    signals.find(
      (x) =>
        x.agendaInstanceId === "c1h" &&
        x.serverId === "r1",
    ),
  );
  previous.feasible = true;
  const candidates = buildActionSemanticCandidates({
    legalActions: input.legalActions,
    visibleSourceDefinitionsByInstanceId: Object.fromEntries(
      input.playerView.own.gripOrHq.map((x) => [x.instanceId, x.definitionId!]),
    ),
  });
  expect(
    corpWinningScoreSiblingDominates(input, candidates, winning, previous),
  ).toBe(true);
  if (kind === "blocked_route") winning.feasible = false;
  if (kind === "stale_protection")
    winning.protectionNeed.observedAtStateVersion--;
  const projection = winning.protectionNeed.agendaInstallProtection;
  if (kind === "stale_install_projection") projection.observedAtStateVersion--;
  if (kind === "unfunded_protection")
    projection.assessment.fundedProtection = false;
  if (kind === "defense_point_cost")
    projection.assessment.agendaPointsAfterDefense = 3;
  if (kind === "unknown_protection")
    projection.assessment.knowledge = "unknown";
  if (kind === "stale_horizon")
    input.legalActions.find(
      (x) => x.actionId === winning.actionIds[0],
    )!.payload!.agendaInstallScoreHorizonQuoteExpiresAtStateVersion = 0;
  if (kind === "different_target") previous.serverId = "r2";
  if (kind === "empty_deck") input.playerView.own.stackOrRdCount = 0;
  if (kind === "winning_preparation") previous.terminalScore = true;
  expect(
    corpWinningScoreSiblingDominates(input, candidates, winning, previous),
  ).toBe(false);
});
