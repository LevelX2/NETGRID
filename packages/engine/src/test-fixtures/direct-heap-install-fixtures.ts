import {getLegalActions} from "../index";
import type {GameState,LegalAction,CardInstanceId} from "@netgrid/shared";
import {fixture,install,putInHeap,submit,runnerDeck} from "../../../../tests/cards/acquisition-removal/fixture";
import {apply,moveRunnerCardCopyToGrip,putCorpIceOnServer} from "./mechanic-smoke-fixtures";

function extendedPosition(){
  return fixture("runner",{...runnerDeck,cards:[...runnerDeck.cards,{id:138,quantity:3},{id:150,quantity:3},{id:287,quantity:3},{id:1178,quantity:3}]});
}
export function heapActivationOffers(state:GameState,source:CardInstanceId,target?:CardInstanceId){
  return getLegalActions(state,"runner").filter(a=>a.type==="activated_card_ability"&&a.source===source&&(target===undefined||a.payload?.targetCardId===target));
}
export function heapActivationApply(state:GameState,action:LegalAction){
  const result=submit(state,action);
  if(!result.ok)throw Error(result.error.message);
  return result.state;
}
function pick(state:GameState,source:CardInstanceId,target:CardInstanceId,predicate:(a:LegalAction)=>boolean=()=>true){
  const action=heapActivationOffers(state,source,target).find(predicate);
  if(!action)throw Error("heap_install_fixture_offer_missing");
  return action;
}
/** Controlled setup; every actual install and activation is an offered action. */
export function directHeapInstallFixture(){
  const first=install(extendedPosition(),662),second=install(first.state,662);
  const target=putInHeap(second.state,223),target2=putInHeap(second.state,662),hidden=putInHeap(second.state,35,false);
  second.state.cardInstances[hidden]!.rezzed=false;
  second.state.runner.clicks=4;
  const before=structuredClone(second.state),a=pick(before,first.id,target),after=heapActivationApply(before,a);
  const b=pick(after,second.id,target2),completed=heapActivationApply(after,b);
  return {before,after,completed,a,b,source:first.id,source2:second.id,target,target2,hidden};
}
/** Both actual placement dimensions, two separate daemon hosts and two visible ICE positions. */
export function directHeapHostTargetPosition(){
  const host=install(extendedPosition(),245),host2=install(host.state,245);
  const source=moveRunnerCardCopyToGrip(host2.state,662);
  const state=apply(host2.state,"runner",a=>a.type==="install_card"&&a.source===source&&a.payload?.hostOnCardId===host.id);
  const target=putInHeap(state,138),ice=putCorpIceOnServer(state,"rd",465),hiddenIce=putCorpIceOnServer(state,"hq",469);
  state.cardInstances[ice]!.faceup=true;state.cardInstances[ice]!.rezzed=true;
  state.runner.clicks=4;
  // A prepared cap leaves no rig room, but both legal Daemon hosts remain.
  state.runner.memoryLimit=state.runner.memoryUsed;
  return {before:state,source,target,host:host.id,host2:host2.id,ice,hiddenIce};
}
/** Actual independent subtype, host and optional card-credit payment variants. */
export function directHeapSubtypePaymentPosition(){
  const host=install(extendedPosition(),245),source=install(host.state,662),payer=install(source.state,287);
  const target=putInHeap(payer.state,150);
  payer.state.runner.clicks=4;
  payer.state.runner.memoryLimit=8;
  return {before:payer.state,source:source.id,target,host:host.id,payer:payer.id};
}
/** The inner action ID is the existing selected native placement/payment binding. */
export function heapOfferMatches(action:LegalAction,parts:{host?:CardInstanceId;ice?:CardInstanceId;subtype?:string;payment?:number}){
  const id=String(action.payload?.heapInstallActionId??"");
  // Native IDs delimit each actual binding independently. Avoid label inference.
  const tokens=id.split(".");
  return (parts.host===undefined||action.targetRequirements.some(r=>r.id==="hostProgram"&&r.targetCardRef===parts.host))&&(parts.ice===undefined||action.targetRequirements.some(r=>r.id==="targetIce"&&r.targetCardRef===parts.ice))&&
    (parts.subtype===undefined||tokens.includes(parts.subtype))&&(parts.payment===undefined||tokens.includes(String(parts.payment)));
}
/** Actual OnInstall mandatory Run remains separate from completed installation. */
export function directHeapRequiredRunFixture(){
  const f=install(extendedPosition(),662),target=putInHeap(f.state,1178);
  f.state.runner.clicks=4;
  const before=f.state,action=pick(before,f.id,target),after=heapActivationApply(before,action);
  return {before,after,source:f.id,target,action};
}
