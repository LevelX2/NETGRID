import { getLegalActions, getPlayerView, hashGameState, replayEvents } from "@netgrid/engine";
import { apply, toRunnerTurnFromCorpMain, toCorpTurnFromRunnerMain } from "../../../../engine/src/test-fixtures/mechanic-smoke-fixtures";
import { isRemoteServerId } from "@netgrid/shared";
import { assertReplayFacts, restoreFixtureInput } from "../../test-fixtures/compact-input.test-support";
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
function readCapture() {
  return JSON.parse(
    readFileSync(
      new URL(
        "../../runtime/test-fixtures/meta591-g40-d274-terminal-sibling.json",
        import.meta.url,
      ),
      "utf8",
    ),
  );
}

const { input: storedInput, ...metadata } = readCapture();
function only<T>(matches: T[]): T {
  expect(matches).toHaveLength(1);
  return matches[0]!;
}

function state(agendaPointsToWin = 7) {
  const cp = structuredClone(metadata);
  const restored = restoreFixtureInput(storedInput);
  const { input, state: position } = corpVisibleBoardCompanion(restored, {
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
  const { own, servers } = input.playerView;
  const remotes = servers.filter((server) => isRemoteServerId(server.id));
  const protectedRemote = only(remotes.filter((s) => s.ice.some((ice) => ice.rezzed)));
  const alternative = only(remotes.filter((s) => s.id !== protectedRemote.id));
  const agenda = (points: number) =>
    only(own.gripOrHq.filter((c) => c.type === "agenda" && c.agendaPoints === points));
  const larger = agenda(3);
  const smaller = agenda(2);
  expect(own.agendaPoints + larger.agendaPoints!).toBeGreaterThanOrEqual(agendaPointsToWin);
  expect(own.agendaPoints + smaller.agendaPoints! >= agendaPointsToWin).toBe(agendaPointsToWin === 6);
  return {
    cp, input, position,
    siblingId: larger.instanceId, preparedId: smaller.instanceId,
    targetId: protectedRemote.id, otherId: alternative.id,
  };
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
  const { cp, input, position, siblingId, preparedId, targetId, otherId } = state();
  assertReplayFacts(cp.validation);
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
  const winning = projects.find(x => x.agendaInstanceId === siblingId && x.serverId === targetId);
  const prepared = projects.find(x => x.agendaInstanceId === preparedId && x.serverId === targetId);
  // Discovery has already disabled the dominated route. Test the dominance
  // predicate with its pre-admission viability, not the output it just pruned.
  expect(prepared.feasible).toBe(false);
  expect(corpWinningScoreSiblingDominates(input, candidates(input), winning, { ...prepared, feasible: true })).toBe(true);
  const installed = applyAction(position, {
    matchId: position.matchId, side: "corp", actionId: winning.actionIds[0],
    clientKnownStateVersion: position.stateVersion,
  });
  if (!installed.ok) throw Error(installed.error.message);
  expect(installed.state.corp.servers.find(s => s.id === targetId)!.root).toContain(winning.agendaInstanceId);
  expect(winning).toMatchObject({ terminalScore: true, feasible: true });
  // Theorem Proof needs five advancements. Its protected install is a
  // next-turn route, not a claim that the current turn already scores.
  expect(position.cardInstances[siblingId]!.definitionId).toBe(8);
  expect(installed.state.corp.hq).not.toContain(siblingId);
  let current = installed.state;
  const advance = (s: typeof current) => apply(s, "corp",
    (a) => a.type === "advance_card" && a.source === siblingId);
  current = advance(current);
  current = advance(current);
  expect(current.cardInstances[siblingId]!.advancementCounters).toBe(2);
  expect(current.corp.clicks).toBe(0);
  expect(current.corp.scoreArea).not.toContain(siblingId);
  expect(getLegalActions(current, "corp").some((a) =>
    a.source === siblingId && (a.type === "advance_card" || a.type === "score_agenda"),
  )).toBe(false);
  // Controlled native uninterrupted route with Runner passing the turn.
  // This proves feasibility at the stated horizon, not opponent behavior.
  current = toCorpTurnFromRunnerMain(toRunnerTurnFromCorpMain(current));
  current = advance(current);
  current = advance(current);
  expect(current.cardInstances[siblingId]!.advancementCounters).toBe(4);
  const short = structuredClone(current);
  short.corp.credits = 0;
  expect(getLegalActions(short, "corp").some((a) =>
    a.source === siblingId && (a.type === "advance_card" || a.type === "score_agenda"),
  )).toBe(false);
  current = advance(current);
  current = apply(current, "corp",
    (a) => a.type === "score_agenda" && a.source === siblingId);
  expect(current.corp.scoreArea).toContain(siblingId);
  expect(current.corp.hq).toContain(preparedId);
  expect(current.winner).toBe("corp");
  expect(getPlayerView(current, "corp").own.agendaPoints).toBe(7);
  if (typeof position.turnSerial !== "number") throw Error("Missing starting turn");
  expect(current.turnSerial).toBe(position.turnSerial + 2);
  const replay = replayEvents(position, current.eventLog.slice(position.eventLog.length));
  expect(replay.ok).toBe(true);
  expect(hashGameState(replay.state)).toBe(hashGameState(current));
  expect(
    projects.find(
      (x) =>
        x.agendaInstanceId === siblingId &&
        x.serverId === otherId,
    )?.feasible,
  ).toBe(false);
});
it("does not displace a prepared agenda with winning-sibling dominance when both agendas win", () => {
  const { cp, input, siblingId, preparedId, targetId } = state(6);
  restoreAiRuntimeCheckpoint(
    input,
    input.ownDeckSnapshot!.deckSnapshotId,
    cp.runtime,
  );
  const decision = chooseAiAction(input);
  const projects = scoreSignals(input);
  const prepared = projects.find(x => x.agendaInstanceId === preparedId && x.serverId === targetId);
  const sibling = projects.find(x => x.agendaInstanceId === siblingId && x.serverId === targetId);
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
  const { cp, input, siblingId, preparedId, targetId, otherId } = state();
  restoreAiRuntimeCheckpoint(
    input,
    input.ownDeckSnapshot!.deckSnapshotId,
    cp.runtime,
  );
  chooseAiAction(input);
  const signals = scoreSignals(input);
  const winning = structuredClone(
    signals.find(
      (x) =>
        x.agendaInstanceId === siblingId &&
        x.serverId === targetId,
    ),
  );
  const previous = structuredClone(
    signals.find(
      (x) =>
        x.agendaInstanceId === preparedId &&
        x.serverId === targetId,
    ),
  );
  previous.feasible = true;
  const available = candidates(input);
  expect(
    corpWinningScoreSiblingDominates(input, available, winning, previous),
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
  if (kind === "different_target") previous.serverId = otherId;
  if (kind === "empty_deck") input.playerView.own.stackOrRdCount = 0;
  if (kind === "winning_preparation") previous.terminalScore = true;
  expect(
    corpWinningScoreSiblingDominates(input, available, winning, previous),
  ).toBe(false);
});
