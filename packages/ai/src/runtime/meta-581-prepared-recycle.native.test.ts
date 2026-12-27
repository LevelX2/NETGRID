import { assertReplayFacts, restoreFixtureInput } from "../test-fixtures/compact-input.test-support";
import { planInstanceIdForProposal } from "../plans/plan-instance";
import { isRemoteServerId } from "@netgrid/shared";
import { readFileSync } from "node:fs";
import { afterEach, expect, it } from "vitest";
import { applyAction, getLegalActions, getPlayerView, hashGameState } from "@netgrid/engine";
import type { GameState } from "@netgrid/shared";
import { chooseAiAction } from "../ai-runtime-public-entrypoints";
import { restoreAiRuntimeCheckpoint } from "../evaluation/decision-checkpoints/runtime-checkpoint";
import { resetResidentPlanPortfolioMemory, restoreResidentPlanPortfolioMemorySnapshot, residentPlanPortfolioSnapshot } from "../plans/resident-plan-portfolio-memory";
import { buildPlanningStateIdentity } from "../plans/turn-planning-contracts";
import type { CorpScoreProjectSignal } from "../plans/corp-score-contracts";
import type { AiDecisionInputWithDeckCapabilities } from "./ai-decision-input";
afterEach(resetResidentPlanPortfolioMemory);
const cases = [[6,382],[18,382],[31,380],[32,297]] as const;
function readCapture(g: number, d: number) {
  const url = new URL(`./test-fixtures/meta581-r2-g${g}-d${d}.json`, import.meta.url);
  return JSON.parse(readFileSync(url, "utf8"));
}
const captures = new Map(cases.map(([g, d]) => [`${g}:${d}`, readCapture(g, d)]));
function fixture(g: number, d: number) {
  const { checkpoint, ...position } = captures.get(`${g}:${d}`);
  const { input, ...metadata } = checkpoint;
  const f = {
    ...structuredClone(position),
    checkpoint: { ...structuredClone(metadata), input: restoreFixtureInput(input) },
  };
  assertReplayFacts(f.checkpoint.validation);
  expect(f.provenance.checkedStates).toBe(d);
  expect(hashGameState(f.state)).toBe(f.checkpoint.stateHash);
  return f;
}
function installedAgenda(input: AiDecisionInputWithDeckCapabilities) {
  const targets = input.playerView.servers
    .filter((server) => isRemoteServerId(server.id))
    .flatMap((server) => server.root.filter((card) => card.type === "agenda")
      .map((agenda) => ({ agenda, serverId: server.id })));
  expect(targets).toHaveLength(1);
  return targets[0]!;
}

function hqAgenda(input: AiDecisionInputWithDeckCapabilities, points: number) {
  const matches = input.playerView.own.gripOrHq.filter(
    (card) => card.type === "agenda" && card.agendaPoints === points,
  );
  expect(matches).toHaveLength(1);
  return matches[0]!;
}

function decide(f: ReturnType<typeof fixture>) {
  const input = f.checkpoint.input as AiDecisionInputWithDeckCapabilities;
  const drawQuote = getPlayerView(f.state as GameState, "corp").corpMandatoryBaseDrawQuote;
  if (!drawQuote) throw new Error("Expected a current Corp mandatory-draw quote");
  input.playerView.corpMandatoryBaseDrawQuote = drawQuote;
  resetResidentPlanPortfolioMemory();
  input.planningStateIdentity = buildPlanningStateIdentity(input);
  restoreAiRuntimeCheckpoint(input,input.ownDeckSnapshot!.deckSnapshotId,f.checkpoint.runtime);
  restoreResidentPlanPortfolioMemorySnapshot(input,f.checkpoint.runtime.residentPlanPortfolio);
  const before: unknown = JSON.parse(JSON.stringify([input.playerView,input.legalActions]));
  const result = chooseAiAction(input);
  expect(result.fallbackUsed || result.timeoutUsed).toBe(false);
  expect(input.legalActions.some(a=>a.actionId===result.actionId)).toBe(true);
  expect(JSON.parse(JSON.stringify([input.playerView,input.legalActions]))).toEqual(before);
  return { input, result, projects: residentPlanPortfolioSnapshot(input)!.instances.map(p=>(p.moduleState as {signal?:CorpScoreProjectSignal}).signal).filter((p):p is CorpScoreProjectSignal=>!!p?.projectId) };
}
it.each(cases)("G%i D%i progresses the native certified recycling agenda before a nonwinning sibling",(g,d)=>{
  const f=fixture(g,d), {input,result,projects}=decide(f);
  const { agenda: target, serverId } = installedAgenda(input);
  const action=input.legalActions.find(a=>a.actionId===result.actionId)!;
  expect(action.type).toBe("advance_card");
  expect(action.source).toBe(target.instanceId);
  expect(result.decisionDebug?.planFirstDecision?.selectedPlan?.moduleId).toBe("corp.score_agenda");
  expect(result.decisionDebug?.planFirstDecision?.rootPlanInstanceId).toBe(planInstanceIdForProposal({ moduleId: "corp.score_agenda", dedupeKey: `agenda:${target.instanceId}:${serverId}` }));
  expect(projects.some(p=>p.routeAssessment==="corp_resident_score_parent_dominates_sibling_route" && !p.feasible)).toBe(true);
  expect(getLegalActions(f.state,"corp").map(a=>a.actionId).sort()).toEqual(input.legalActions.map(a=>a.actionId).sort());
  if(!result.actionId)throw Error("concrete native action required");
  const next=applyAction(f.state as GameState,{matchId:f.state.matchId,side:"corp",actionId:result.actionId,clientKnownStateVersion:f.state.stateVersion});
  if(!next.ok)throw Error(next.error.message);
  const view=getPlayerView(next.state,"corp");
  expect(view.own.clicks).toBe(input.playerView.own.clicks-1);
  expect(view.own.credits).toBe(input.playerView.own.credits-1);
  expect(view.servers.find(s=>s.id===serverId)!.root.find(c=>c.instanceId===target.instanceId)!.advancementCounters).toBe(1);
  expect(view.servers.filter(s=>isRemoteServerId(s.id)).length).toBe(input.playerView.servers.filter(s=>isRemoteServerId(s.id)).length);
});
it.each(["stale","incomplete","unfundable","no_recycling_agenda","healthy_deck"] as const)("does not claim prepared recycling dominance with %s evidence", variant=>{
  const f=fixture(6,382),input=f.checkpoint.input as AiDecisionInputWithDeckCapabilities;
  const { agenda } = installedAgenda(input);
  const sibling = hqAgenda(input, 2);
  expect(sibling.definitionId).toBe(agenda.definitionId);
  expect(sibling.instanceId).not.toBe(agenda.instanceId);
  const quote=agenda.scoreContinuationQuote!;
  if(!quote.complete)throw Error("native complete quote required");
  if(variant==="stale")quote.expiresAtStateVersion--;
  if(variant==="incomplete")agenda.scoreContinuationQuote={context:quote.context,agendaCardId:quote.agendaCardId,serverId:quote.serverId,expiresAtStateVersion:quote.expiresAtStateVersion,complete:false,reason:"not_completable_next_corp_turn"};
  if(variant==="unfundable")quote.creditsRequiredBeforeNextCorpTurn=input.playerView.own.credits+input.playerView.own.clicks+1;
  if(variant==="no_recycling_agenda")agenda.definitionId=hqAgenda(input, 1).definitionId!;
  if(variant==="healthy_deck")input.playerView.own.stackOrRdCount=7;
  const {projects}=decide(f);
  const current=projects.filter(p=>p.agendaInstanceId===sibling.instanceId && p.phase==="install_agenda");
  expect(current.length).toBeGreaterThan(0);
  expect(current.some(p=>p.routeAssessment==="corp_resident_score_parent_dominates_sibling_route")).toBe(false);
});
it("keeps a separately admitted winning new agenda available over a nonterminal recycling continuation",()=>{
  const f=fixture(6,382),input=f.checkpoint.input as AiDecisionInputWithDeckCapabilities;
  const winning = hqAgenda(input, 3);
  input.playerView.own.agendaPoints = input.playerView.agendaPointsToWin - winning.agendaPoints!;
  const {projects}=decide(f);
  const war=projects.filter(p=>p.agendaInstanceId===winning.instanceId&&p.phase==="install_agenda");
  expect(war.some(p=>p.terminalScore&&p.feasible)).toBe(true);
  expect(war.some(p=>p.routeAssessment==="corp_resident_score_parent_dominates_sibling_route")).toBe(false);
});
