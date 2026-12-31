import { DEMO_DECKS, createGameAfterSetup } from "../index";
import type { GameState, CardInstanceId } from "@netgrid/shared";
import { apply, applyChoice, toRunnerTurn, installRunnerProgramForTest, installRunnerHardwareForTest, moveCorpCardToHq, removeEverywhere, putCorpRootInRemote, putCorpIceOnServer, putCorpIceCopyOnServer } from "./mechanic-smoke-fixtures";
import { passRootRezWindowBeforeAccessIfOpen } from "./index-test-helpers";

export function hqBreachExposureFixture(seed="hq-breach-exposure", source=true, targets=true,shunt=false,hqRoot=true) {
  const state=toRunnerTurn(createGameAfterSetup({matchId:seed,seed,
    runnerDeck:{...DEMO_DECKS.demo_runner_004,id:seed+"_runner",cards:[
      {id:36,quantity:2},{id:341,quantity:1},{id:1306,quantity:1},...DEMO_DECKS.demo_runner_004.cards.filter(e=>e.id!==36 && e.id!==341 && e.id!==1306)]},
    corpDeck:{...DEMO_DECKS.demo_corp_004,id:seed+"_corp",cards:[
      {id:606,quantity:1},{id:594,quantity:1},{id:589,quantity:2},...DEMO_DECKS.demo_corp_004.cards.filter(e=>e.id!==606&&e.id!==594&&e.id!==589)]}
  }));
  const sourceIds=Object.values(state.cardInstances).filter(c=>c.owner==="runner"&&c.definitionId===36).map(c=>c.instanceId).sort();
  if (source) installRunnerProgramForTest(state,36);
  installRunnerHardwareForTest(state,341);
  if(shunt) installRunnerHardwareForTest(state,1306);
  const targetIds:CardInstanceId[]=[];
  if(targets) {
    if(hqRoot) {
    const id=moveCorpCardToHq(state,606),hq=state.corp.servers.find(s=>s.id==="hq")!;
    removeEverywhere(state,id); hq.root.push(id);
    state.cardInstances[id]={...state.cardInstances[id]!,zone:{side:"corp",zone:"serverRoot",serverId:"hq"},faceup:false,rezzed:false};
    targetIds.push(id);
    }
    targetIds.push(putCorpRootInRemote(state,594),putCorpIceOnServer(state,"r1",589),putCorpIceCopyOnServer(state,"r1",589));
  }
  state.runner.credits=20;
  return {state,sourceIds,targetIds};
}
export function enterHqBreachExposure(state:GameState,serverId:"hq"|"rd"="hq") {
  return passRootRezWindowBeforeAccessIfOpen(apply(state,"runner",a=>a.type==="start_run"&&a.payload?.serverId===serverId));
}
export function closeHqBreachExposure(state:GameState) {return applyChoice(state,"runner","done");}

import { applyHqAccessExposeInstalledCorpCards } from "../game/access/access-breach-lifecycle";
import type { AccessFlowHost } from "../game/access/access-flow-context";
import { cardDefinitionForInstance } from "../ability-engine/card-implementation-modifiers";
import { publicChoiceContext } from "../game/events/public-hosted-credit-withdrawal-context";
import { applyPublicHiddenZoneContext } from "../game/events/public-hidden-zone-context";
import type { LegalAction, PublicGameEvent } from "@netgrid/shared";

/** Controlled synthetic owner/projection probe, not a second legal breach:
 * an existing pending choice and a prior-only public rezzed observation. */
export function syntheticHqBreachMergeObservation() {
  const f=hqBreachExposureFixture("hq-merged-controlled");
  const started=enterHqBreachExposure(f.state);
  const state=structuredClone(started);
  const existing=state.pendingChoice!;
  const prior=f.targetIds[0]!;
  state.cardInstances[prior]!.rezzed=true;
  state.cardInstances[prior]!.faceup=true;
  const {hqBreachExposure:_origin,exposureChronicle:_cursor,...choice}=existing;
  state.pendingChoice={...choice,source:"discard_phase"};
  const before=structuredClone(state);
  const action={type:"pass_priority",side:"corp",payload:{serverId:"hq",breachId:state.run!.breach!.breachId,exposedCardInstanceIds:prior}} as unknown as LegalAction;
  const host={state,cards:{definitionFor:(id:CardInstanceId)=>cardDefinitionForInstance(state,id),
    cardInstanceFor:(id:CardInstanceId)=>state.cardInstances[id]!},
    servers:{mustServer:(id:string)=>state.corp.servers.find(s=>s.id===id)!}} as unknown as AccessFlowHost;
  applyHqAccessExposeInstalledCorpCards(host,"hq",action);
  state.stateVersion++;
  const payload:Record<string,unknown>={actor:"corp",actionType:action.type,serverId:"hq",sourceDefinitionId:action.payload?.sourceDefinitionId};
  applyPublicHiddenZoneContext(action,payload,state);
  const publicPayload={...payload,...publicChoiceContext(before,state,action)};
  const original=started.eventLog.find(e=>e.publicPayload.hiddenZoneAction==="schematics_search_engine_expose_installed_cards_review")!;
  const event={...original, publicPayload, type:action.type,stateVersionBefore:before.stateVersion,stateVersionAfter:state.stateVersion} as PublicGameEvent;
  return {event,action,before,state};
}
