import { applyAction,getLegalActions } from "../index";
import type { GameState,CardInstanceId,PlayerAction } from "@netgrid/shared";
import { addCorpCardToHqForTest,addRezzedCorpRootForTest } from "./index-test-helpers";
import { onrV1Game } from "./mechanic-smoke-fixtures";
import { boltHole,prepareHiddenScore,scoreWithHidden } from "../../../../tests/cards/negotiated-exchange/score-interrupt-fixture";

export type RecoverySource=508|22|1008|1014;
export function recoveryApply(state:GameState,actionId:string,selection?:string[]){
  const action:PlayerAction={matchId:state.matchId,side:"corp",actionId,clientKnownStateVersion:state.stateVersion,...(selection!==undefined?{selectedChoices:{choiceId:state.pendingChoice!.choiceId,selectedOptionIds:selection}}:{})};
  const result=applyAction(state,action);
  if(!result.ok)throw Error(`${result.error.code}: ${result.error.message}`);
  return result.state;
}
export function archiveRecoveryCard(state:GameState,definitionId:number,key:string,faceup=false){
  const id=addCorpCardToHqForTest(state,definitionId,key);
  state.corp.hq=state.corp.hq.filter(x=>x!==id);
  state.corp.archives.push(id);
  Object.assign(state.cardInstances[id]!,{zone:{side:"corp",zone:"archives"},faceup,rezzed:faceup});
  return id;
}
export function recoveryChoice(state:GameState,selected:CardInstanceId[]){
  const a=getLegalActions(state,"corp").find(a=>a.type==="resolve_choice")!;
  return recoveryApply(state,a.actionId,selected.map(id=>state.pendingChoice!.options.find(o=>o.value===id)?.id??`card_${id}`));
}
/** Prepared cards, but actual native score/host, Play/activation and Choice. */
export function corpArchivesRecoveryPosition(definition:RecoverySource,hosted=false,variant=0,surcharge=false){
  let state:GameState,agenda:CardInstanceId|undefined;
  if(hosted){const f=prepareHiddenScore(boltHole,1003,5);state=f.state;agenda=f.agenda;state.cardInstances[agenda]!.advancementCounters=5;}
  else {state=onrV1Game(`archive-recovery-${definition}-${variant}`);state=recoveryApply(state,getLegalActions(state,"corp").find(a=>a.type==="mandatory_draw")!.actionId);}
  state.corp.credits=12;state.corp.clicks=10;state.corp.maxHandSize=100;
  const source=definition===1008||definition===1014?addRezzedCorpRootForTest(state,definition,"r1","archive-source"):addCorpCardToHqForTest(state,definition,"archive-source");
  const targetDefinitions=definition===1014?[564,1015]:definition===22||definition===1008?[491,492]:[596,588];
  const targets=targetDefinitions.map((d,i)=>archiveRecoveryCard(state,d,`archive-target-${i}`,i===0));
  const other=archiveRecoveryCard(state,508,"archive-other");
  if(surcharge){const id="gwen-recovery-surcharge";state.cardInstances[id]={instanceId:id,definitionId:1264,owner:"runner",controller:"runner",zone:{side:"runner",zone:"rig"},faceup:true,rezzed:true,advancementCounters:0,strengthModifier:0};state.runner.rig.resources.push(id);}
  const initial=structuredClone(state);
  if(agenda){state=scoreWithHidden(state,agenda);state=recoveryApply(state,getLegalActions(state,"corp").find(a=>a.type==="resolve_choice")!.actionId,[`host:${source}`]);}
  const before=state;
  const offered=getLegalActions(state,"corp").find(a=>a.source===source&&(a.type==="play_operation"||a.type==="trigger_ability"));
  return {initial,before,source,targets,other,offered,targetDefinitions,agenda};
}
export function corpArchivesRecoveryFixture(definition:RecoverySource,hosted=false,selection?:number[],surcharge=false){
  const f=corpArchivesRecoveryPosition(definition,hosted,0,surcharge);
  if(!f.offered)throw Error("Archives recovery offer absent");
  const opened=recoveryApply(f.before,f.offered.actionId);
  const selected=(selection??(definition===22?[0,1]:[0])).map(i=>f.targets[i]!);
  const completed=recoveryChoice(opened,selected);
  return {...f,opened,completed,selected,selectedDefinitions:selected.map(id=>completed.cardInstances[id]!.definitionId)};
}
