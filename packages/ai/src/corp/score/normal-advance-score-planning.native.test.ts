import { afterEach, expect, it } from "vitest";
import { chooseAiAction } from "../../index";
import { corpSameTurnScoreConversionPaths } from "../../plans/tactical-plan-corp-score-conversion";
import { resetResidentPlanPortfolioMemory, residentPlanPortfolioSnapshot } from "../../plans/resident-plan-portfolio-memory";
import { getLegalActions, getPlayerView } from "@netgrid/engine";
import { moveCorpCardCopyToHq } from "../../../../engine/src/test-fixtures/mechanic-smoke-fixtures";
import { fixture, advance, apply, offered, nativeInput } from "../../../../../tests/maintenance-window/prefabrication-line/fixture";

afterEach(resetResidentPlanPortfolioMemory);
function prepared(copies: number, credits = 3, rezzed = true) {
  const f = fixture(copies, 426, rezzed);
  let state = f.state;
  state.corp.credits = 40;
  const agendas = Array.from({length:3}, () => moveCorpCardCopyToHq(state,588));
  expect(new Set(agendas).size).toBe(3);
  for (const id of agendas) {
    state.corp.clicks = 4;
    state = apply(state, offered(state,"corp", a => a.type === "install_card" && a.source === id && a.payload?.serverId === "new_remote"));
    for (let n=0;n<3;n++) state = advance(state,id);
    state = apply(state,offered(state,"corp",a => a.type === "score_agenda" && a.source === id));
  }
  const fort = state.corp.servers.find(s => s.root.includes(f.target))!;
  fort.root = fort.root.filter(id => id !== f.target);
  state.cardInstances[f.target]!.zone = {side:"corp",zone:"hq"};
  state.corp.hq.push(f.target);
  state.corp.credits = credits; state.corp.clicks = 3;
  expect(getPlayerView(state,"corp").own.agendaPoints).toBe(6);
  return {...f,state,serverId:fort.id};
}

it.each([[1,3,true,3,0,3],[2,3,true,3,1,3],[1,6,false,3,0,6],[2,9,false,2,0,9],[2,9,false,3,0,6]] as const)(
  "wins from HQ with %i quoted sources, %i credits, rezzed=%s and %i actions", (copies,credits,rezzed,startClicks,clicksLeft,spent) => {
    const f = prepared(copies,credits,rezzed);
    let state = f.state;
    state.corp.clicks = startClicks;
    const paths = corpSameTurnScoreConversionPaths(nativeInput(state,"corp"));
    expect(paths[0]).toMatchObject({agendaCardId:f.target,targetServerId:f.serverId,
      clicksRequired:startClicks-clicksLeft,creditsRequired:spent,sameTurnGuaranteed:true});
    for (let n=0;n<9 && !state.winner;n++) {
      const input = nativeInput(state,"corp"), decision = chooseAiAction(input);
      expect(decision).toMatchObject({fallbackUsed:false,timeoutUsed:false});
      const action = getLegalActions(state,"corp").find(a => a.actionId === decision.actionId)!;
      const portfolio = residentPlanPortfolioSnapshot(input)!;
      expect(portfolio.instances.find(i => i.instanceId === portfolio.executorInstanceId)?.moduleId).toBe("corp.score_agenda");
      expect(["install_card","rez_card","advance_card","resolve_choice","score_agenda"]).toContain(action.type);
      state = apply(state,action,decision.selectedChoices);
    }
    expect(state.winner).toBe("corp");
    expect(getPlayerView(state,"corp").own.agendaPoints).toBe(7);
    expect(state.corp.credits).toBe(credits-spent); expect(state.corp.clicks).toBe(clicksLeft);
  },30000);

it("does not claim an unfunded or already consumed reward", () => {
  const unfunded = prepared(2,2);
  expect(corpSameTurnScoreConversionPaths(nativeInput(unfunded.state,"corp"))).toEqual([]);
  const consumed = prepared(2);
  consumed.state.normalRootAdvanceThisTurn = {turnSerial:consumed.state.turnSerial!,serverIds:[consumed.serverId]};
  expect(corpSameTurnScoreConversionPaths(nativeInput(consumed.state,"corp"))).toEqual([]);
});

it("keeps the quote Corp-private and rejects a stale quote", () => {
  const f = prepared(2);
  expect(getPlayerView(f.state,"runner").servers.every(s => !s.corpAdvancePlanQuote)).toBe(true);
  const input = nativeInput(f.state,"corp");
  const quote = input.playerView.servers.find(s => s.id === f.serverId)!.corpAdvancePlanQuote!;
  expect(quote.rewards).toHaveLength(2);
  quote.stateVersion--;
  expect(() => corpSameTurnScoreConversionPaths(input)).toThrow("corp_normal_advance_completion_quote_stale");
});
