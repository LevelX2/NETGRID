import { CHRONICLE_START_SLOTS, bindChoiceSource, isChoiceSourceOf, readCorpArchivesRecoveryShape, type CardInstanceId, type GameState, type LegalAction, type CorpArchivesRecoveryProfile } from "@netgrid/shared";
import { canonicalCapabilityId, engineCardByDefinitionId } from "@netgrid/cards/engine";
import type { CardCorpUtilityImplementation } from "../../ability-engine/definition-types";
import { scoredAgendaOperationHost, type CorpOperationOrigin } from "../../mechanics/corp-operation-origin";
import { createChronicleFlowCursor, reportChronicleFlowCursor } from "../../mechanics/chronicle-flow-cursor";

type Utility=Extract<CardCorpUtilityImplementation,{kind:"corp_archives_to_hq"}>;
type State=Pick<GameState,"stateVersion"|"turnSerial"|"corp"|"cardInstances"|"pendingChoice"|"phase"|"timingPoint"|"run"|"activeSide"|"corpArchivesRecoveryOrigin">;
export function recoveryProfile(utility:Utility):CorpArchivesRecoveryProfile {
  return {mode:utility.activatedRecovery?"activation":"operation",filter:utility.filter?.cardType??"all",selection:utility.maxSelections==="all"?"any":"one",revealToRunner:utility.revealToRunner===true};
}
function sourceCapability(definitionId:number,utility:Utility){
  const canonical=engineCardByDefinitionId(definitionId)?.engine.corpUtility;
  return canonical?.kind==="corp_archives_to_hq"?String(canonicalCapabilityId(definitionId,canonical.capabilityKey)):utility.kind;
}
export function bindActualArchivesRecovery(state:State,sourceCardId:CardInstanceId,utility:Utility,origin:CorpOperationOrigin|{kind:"installed"},paidCredits:number,paidClicks:number,action:LegalAction){
  const source=state.cardInstances[sourceCardId];
  if(!source || state.corpArchivesRecoveryOrigin || state.pendingChoice || typeof action.actionId!=="string"||!action.actionId||state.activeSide!=="corp"||state.phase!=="corp_action_phase"||state.timingPoint!=="corp_action.main"||state.run)throw Error("archives_recovery_source_unbound");
  const profile=recoveryProfile(utility);
  if(origin.kind==="installed"&&source.zone.side==="corp"&&source.zone.zone==="serverRoot"){
    state.corpArchivesRecoveryOrigin={sourceCardId,sourceDefinitionId:source.definitionId,sourceCapability:sourceCapability(source.definitionId,utility),openingActionId:action.actionId,originStateVersion:state.stateVersion+1,turnSerial:state.turnSerial??0,profile,origin:{kind:"installed"},installedServerId:source.zone.serverId,paidCredits,paidClicks};
  }else if(origin.kind!=="installed"){
    state.corpArchivesRecoveryOrigin={sourceCardId,sourceDefinitionId:source.definitionId,sourceCapability:sourceCapability(source.definitionId,utility),openingActionId:action.actionId,originStateVersion:state.stateVersion+1,turnSerial:state.turnSerial??0,profile,origin:origin.kind==="hq"?{kind:"hq"}:{kind:"scored_agenda_hosted",hostDefinitionId:origin.agendaDefinitionId},...(origin.kind==="scored_agenda_hosted"?{hostCardId:origin.agendaId}:{}),paidCredits,paidClicks};
  }else throw Error("archives_recovery_source_unbound");
}
export function currentRecoveryCandidates(state:State,sourceCardId:CardInstanceId,profile:CorpArchivesRecoveryProfile,cardType:(id:CardInstanceId)=>string|undefined){
  return state.corp.archives.filter(id=>{
    const card=state.cardInstances[id];
    return id!==sourceCardId&&card?.owner==="corp"&&card.controller==="corp"&&card.zone?.side==="corp"&&card.zone.zone==="archives"&&(profile.filter==="all"||cardType(id)===profile.filter);
  });
}
export function recoveryBindingError(state:State,utilityFor:(id:CardInstanceId)=>Utility|undefined,cardType:(id:CardInstanceId)=>string|undefined):string|undefined {
  const choice=state.pendingChoice,o=state.corpArchivesRecoveryOrigin;
  const recoveryChoice=!!choice&&(typeof choice.source==="string"&&isChoiceSourceOf(choice.source,"v1922.corp_archives_to_hq","corp.installed_archives_recovery")||typeof choice.choiceId==="string"&&choice.choiceId.startsWith("v1922_corp_archives_to_hq_")||!!choice.corpArchivesRecoveryOrigin||!!choice.corpArchivesRecoveryChronicle);
  if(!recoveryChoice&&!o)return;
  const bad="archives_recovery_binding_invalid";
  if(!o||!choice||typeof o.sourceCardId!=="string"||!Array.isArray(choice.options)||choice.options.some(x=>!x||typeof x.id!=="string")||o.originStateVersion!==state.stateVersion||o.turnSerial!==(state.turnSerial??0)||state.activeSide!=="corp"||state.phase!=="corp_action_phase"||state.timingPoint!=="corp_action.main"||state.run||
    !readCorpArchivesRecoveryShape({kind:"corpArchivesRecovery",phase:"opened",profile:o.profile,origin:o.origin,paidCredits:o.paidCredits,paidClicks:o.paidClicks}))return bad;
  const source=state.cardInstances[o.sourceCardId],utility=utilityFor(o.sourceCardId);
  if(!source||source.definitionId!==o.sourceDefinitionId||source.owner!=="corp"||source.controller!=="corp"||!source.faceup||!source.rezzed||!utility||o.sourceCapability!==sourceCapability(source.definitionId,utility)||typeof o.openingActionId!=="string"||!o.openingActionId||!sameProfile(recoveryProfile(utility),o.profile))return bad;
  if(o.profile.mode==="activation"){
    if(o.origin.kind!=="installed"||o.hostCardId!==undefined||source.maintenance||source.zone?.side!=="corp"||source.zone.zone!=="serverRoot"||source.zone.serverId!==o.installedServerId||!state.corp.servers.some(s=>s.id===o.installedServerId&&s.root.includes(o.sourceCardId)))return bad;
  }else if(o.installedServerId!==undefined||(o.origin.kind!=="hq"&&o.origin.kind!=="scored_agenda_hosted")||source.zone?.side!=="corp"||source.zone.zone!=="archives"||!state.corp.archives.includes(o.sourceCardId))return bad;
  if(o.origin.kind==="scored_agenda_hosted"){
    const stored=o.hostCardId?state.cardInstances[o.hostCardId]:undefined;
    const host=o.hostCardId&&stored?.zone&&scoredAgendaOperationHost(state,o.hostCardId);
    if(!host||host.agenda.definitionId!==o.origin.hostDefinitionId)return bad;
  }else if(o.hostCardId!==undefined)return bad;
  const cursor=choice.corpArchivesRecoveryChronicle,ref=choice.corpArchivesRecoveryOrigin;
  const candidates=currentRecoveryCandidates(state,o.sourceCardId,o.profile,cardType);
  if(!candidates.length||new Set(candidates).size!==candidates.length||!ref||ref.sourceCardId!==o.sourceCardId||ref.sourceCapability!==o.sourceCapability||ref.openingActionId!==o.openingActionId||ref.originStateVersion!==o.originStateVersion||
    !sameOrigin(o.origin,ref.origin)||ref.hostCardId!==o.hostCardId||ref.installedServerId!==o.installedServerId||ref.paidCredits!==o.paidCredits||ref.paidClicks!==o.paidClicks||!cursor||cursor.startId!==CHRONICLE_START_SLOTS.corpArchivesRecovery||cursor.originStateVersion!==o.originStateVersion||cursor.lastReportedStateVersion!==o.originStateVersion||cursor.step!==0||
    choice.choiceId!==`v1922_corp_archives_to_hq_${state.stateVersion}`||choice.source!==bindChoiceSource(o.profile.mode==="activation"?"corp.installed_archives_recovery":"v1922.corp_archives_to_hq",{sourceCardId:o.sourceCardId,stateVersion:state.stateVersion})||choice.stateVersion!==state.stateVersion||choice.side!=="corp"||choice.kind!=="select_cards"||choice.visibility!=="hidden_info_barrier"||
    choice.minSelections!==(o.profile.selection==="any"?0:1)||choice.maxSelections!==(o.profile.selection==="any"?candidates.length:1)||choice.options.length!==candidates.length||new Set(choice.options.map(x=>x.id)).size!==candidates.length||
    candidates.some(id=>!choice.options.some(x=>x.id===`card_${id}`&&x.value===id)))return bad;
}
function sameProfile(a:CorpArchivesRecoveryProfile,b:CorpArchivesRecoveryProfile){
  return a.mode===b.mode&&a.filter===b.filter&&a.selection===b.selection&&a.revealToRunner===b.revealToRunner;
}
function sameOrigin(a:NonNullable<GameState["corpArchivesRecoveryOrigin"]>["origin"],b:NonNullable<GameState["corpArchivesRecoveryOrigin"]>["origin"]|undefined){
  return !!b&&a.kind===b.kind&&(a.kind!=="scored_agenda_hosted"||b.kind==="scored_agenda_hosted"&&a.hostDefinitionId===b.hostDefinitionId);
}
export function corpArchivesRecoveryBindingError(state:GameState){
 const card=(id:CardInstanceId)=>{const instance=state.cardInstances[id];return instance?engineCardByDefinitionId(instance.definitionId):undefined;};
 return recoveryBindingError(state,id=>{const u=card(id)?.engine.corpUtility;return u?.kind==="corp_archives_to_hq"?u:undefined;},id=>card(id)?.cardType);
}
export function reportRecoveryOpening(state:State,action:LegalAction){
  const origin=state.corpArchivesRecoveryOrigin!,choice=state.pendingChoice!;
  const cursor=createChronicleFlowCursor(state,CHRONICLE_START_SLOTS.corpArchivesRecovery);
  choice.corpArchivesRecoveryOrigin={sourceCardId:origin.sourceCardId,sourceCapability:origin.sourceCapability,openingActionId:origin.openingActionId,originStateVersion:origin.originStateVersion,origin:{...origin.origin},paidCredits:origin.paidCredits,paidClicks:origin.paidClicks,...(origin.hostCardId!==undefined?{hostCardId:origin.hostCardId}:{}),...(origin.installedServerId!==undefined?{installedServerId:origin.installedServerId}:{})};
  choice.corpArchivesRecoveryChronicle=cursor;
  action.payload={...action.payload,normalCreditsSpent:origin.paidCredits};
  action.corpArchivesRecoveryChronicle={cursor:reportChronicleFlowCursor(state,cursor),sourceDefinitionId:origin.sourceDefinitionId,receipt:{kind:"corpArchivesRecovery",phase:"opened",profile:origin.profile,origin:origin.origin,paidCredits:origin.paidCredits,paidClicks:origin.paidClicks}};
}
export function reportRecoveryCompletion(state:State,action:LegalAction,selectedIds:CardInstanceId[],title:(id:CardInstanceId)=>string){
  const origin=state.corpArchivesRecoveryOrigin!,cursor=state.pendingChoice!.corpArchivesRecoveryChronicle!;
  action.corpArchivesRecoveryChronicle={cursor:reportChronicleFlowCursor(state,cursor),sourceDefinitionId:origin.sourceDefinitionId,receipt:{kind:"corpArchivesRecovery",phase:"completed",profile:origin.profile,movedCount:selectedIds.length,...(origin.profile.revealToRunner?{revealedDefinitionIds:selectedIds.map(id=>state.cardInstances[id]!.definitionId),revealedTitles:selectedIds.map(title)}:{})}};
  delete state.corpArchivesRecoveryOrigin;
}
