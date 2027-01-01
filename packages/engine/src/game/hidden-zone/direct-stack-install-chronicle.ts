import { CHRONICLE_START_SLOTS, isCardDefinitionId, isCanonicalCapabilityId, readCompleteChoiceBindings, bindChoiceSource, isChoiceSourceOf, type CardDefinition, type CardDefinitionId, type CardInstanceId, type ChoiceRequest, type DirectStackInstallPhaseReceipt, type DirectHeapInstallReceipt, type GameState, type LegalAction } from "@netgrid/shared";
import { activatedAbilityBindingsForDefinition, onPlayAbilityBindingForDefinition } from "../../ability-engine/card-capability-binding";
import { ownUninstallablePrograms } from "../../mechanics/own-uninstallable-programs";
import { activeRunnerHeapTopPlayGrant } from "../play/runner-heap-top-play";
import { makeActionId } from "../turn/action-builders";
import { createChronicleFlowCursor, reportChronicleFlowCursor } from "../../mechanics/chronicle-flow-cursor";
import { parseRunnerProgramInstallMemoryContinuation } from "../install/runner-program-install-memory";
import { CARD_DEFINITIONS_BY_ID } from "../../card-definitions";

type Origin=NonNullable<ChoiceRequest["directStackInstallOrigin"]>;
type Current=Pick<GameState,"runner"|"cardInstances"|"specialZones"|"stateVersion"|"turnSerial">;
const invalid=()=>{throw Error("direct_stack_install_origin_invalid");};
function profile(def:CardDefinition, origin:Origin) {
  const binding=origin.installCost==="normal" ? activatedAbilityBindingsForDefinition(def).find(b=>b.sourceAbilityId===origin.sourceAbilityId) : onPlayAbilityBindingForDefinition(def);
  if (!binding || binding.sourceAbilityId!==origin.sourceAbilityId) return false;
  return origin.installCost==="normal" ? origin.reserve===0 && origin.sourceDisposition==="activation_trash" && binding.ability.effects.some(e=>e.kind==="search_stack_install" && e.filter==="program" && e.installCost==="normal" && e.shuffleAfterwards===true) :
    origin.sourceDisposition!=="activation_trash" && binding.ability.effects.some(e=>e.kind==="uninstall_programs_search_stack_install" && e.uninstallCount===2 && e.installCreditsRestrictedToSelectedProgram===origin.reserve);
}
function sourceMatches(state:Current, origin:Origin) {
  if(![origin.paidCredits,origin.paidClicks,origin.reserve,origin.turnSerial,origin.originStateVersion].every(n=>Number.isSafeInteger(n)&&n>=0)||origin.originStateVersion<1||!isCanonicalCapabilityId(origin.sourceAbilityId)||!(["normal","two_reserved_credits"] as const).includes(origin.installCost)||!(["activation_trash","played_heap","played_grant"] as const).includes(origin.sourceDisposition))return false;
  const source=state.cardInstances[origin.sourceCardId], def=CARD_DEFINITIONS_BY_ID[origin.sourceDefinitionId];
  if (!source || !def || source.definitionId!==origin.sourceDefinitionId || source.owner!=="runner" || source.controller!=="runner" || !source.faceup || state.turnSerial!==origin.turnSerial || !profile(def,origin)) return false;
  const type=origin.installCost==="normal"?"activated_card_ability":"play_event";
  if (origin.actionId!==makeActionId(type,"runner",{cardId:origin.sourceCardId,...(type==="activated_card_ability"&&{cardImplementationAbility:"activated"}),cardImplementationCapabilityBindingKind:"card_spec_capability_key",cardImplementationAbilityId:origin.sourceAbilityId},origin.sourceCardId)) return false;
  if (origin.sourceDisposition==="played_grant") {
    const grant=activeRunnerHeapTopPlayGrant(state as GameState);
    return source.zone.side==="special" && source.zone.zone==="removed_from_game" && source.zone.visibility==="public" && source.playedFromHeapTurnSerial===origin.turnSerial && state.specialZones?.removedFromGame.includes(source.instanceId) && !!grant && grant.instanceId===origin.heapPlayGrantSourceId && grant.definitionId===origin.heapPlayGrantDefinitionId;
  }
  return origin.heapPlayGrantSourceId===undefined && origin.heapPlayGrantDefinitionId===undefined && source.zone.side==="runner" && source.zone.zone==="heap" && state.runner.heap.includes(source.instanceId);
}
export function bindDirectStackInstall(state:Current, action:LegalAction, sourceCardId:CardInstanceId, sourceDefinitionId:CardDefinitionId, installCost:Origin["installCost"]):Origin {
  const p=action.payload, ability=p?.cardImplementationAbilityId;
  const paid=p?.directStackInstallPaidCredits, clicks=p?.directStackInstallPaidClicks;
  const grantId=p?.runnerHeapTopPlayGrantSourceId, grantDef=p?.runnerHeapTopPlayGrantDefinitionId;
  const grant=grantId!==undefined || grantDef!==undefined || p?.runnerHeapTopPrepRemoved===true;
  if (action.side!=="runner" || action.source!==sourceCardId || !isCanonicalCapabilityId(ability) || typeof paid!=="number" || !Number.isSafeInteger(paid) || paid<0 || typeof clicks!=="number" || !Number.isSafeInteger(clicks)||clicks<0 || !Number.isSafeInteger(state.turnSerial)) return invalid();
  if (installCost==="normal" ? action.type!=="activated_card_ability" || p?.sourceTrashed!==true || grant : action.type!=="play_event") return invalid();
  if (grant && (typeof grantId!=="string" || !isCardDefinitionId(grantDef) || p?.runnerHeapTopPrepRemoved!==true || p.sourceRemoved!==true || p.removedCardDefinitionId!==sourceDefinitionId || p.specialZone!=="removed_from_game" || p.specialZoneVisibility!=="public")) return invalid();
  const origin:Origin={sourceCardId,sourceDefinitionId,sourceAbilityId:ability as Origin["sourceAbilityId"],actionId:action.actionId,turnSerial:state.turnSerial!,originStateVersion:state.stateVersion+1,sourceDisposition:installCost==="normal"?"activation_trash":grant?"played_grant":"played_heap",installCost,reserve:installCost==="normal"?0:2,paidCredits:paid,paidClicks:clicks,...(grant&&{heapPlayGrantSourceId:grantId as CardInstanceId,heapPlayGrantDefinitionId:grantDef as CardDefinitionId})};
  if (!sourceMatches(state,origin)) return invalid();
  return origin;
}
export function requireDirectStackInstall(state:Current,choice:ChoiceRequest, phase:"prepare"|"selection"|"memory"|"target") {
  const origin=choice.directStackInstallOrigin, cursor=choice.directStackInstallChronicle;
  const cursorKeys=["originStateVersion","startId","step","lastReportedStateVersion"] as const;
  if (!origin || !cursor || Object.keys(cursor).length!==cursorKeys.length || !cursorKeys.every(k=>{const value=cursor[k];return Object.hasOwn(cursor,k)&&typeof value==="number"&&Number.isSafeInteger(value)&&value>=0;})||!sourceMatches(state,origin) || choice.side!=="runner" || choice.stateVersion!==state.stateVersion || cursor.startId!==CHRONICLE_START_SLOTS.directStackInstall || cursor.originStateVersion!==origin.originStateVersion || cursor.lastReportedStateVersion!==state.stateVersion || cursor.originStateVersion+cursor.step!==state.stateVersion) return invalid();
  const baseStep=origin.installCost==="normal"?0:1;
  if(phase==="selection"?cursor.step!==baseStep:phase==="memory"?cursor.step!==baseStep+1:phase==="target"?cursor.step!==baseStep+1&&cursor.step!==baseStep+2:false)return invalid();
  const sameCards=(ids:readonly CardInstanceId[])=>{const allowed=new Set(ids);return choice.options.length===ids.length&&new Set(choice.options.map(o=>o.id)).size===ids.length&&choice.options.every(o=>typeof o.value==="string"&&allowed.has(o.value)&&o.id===`card_${o.value}`);};
  if (phase==="prepare") {
    if (origin.installCost!=="two_reserved_credits" || choice.source!=="runner_effect.uninstall_two_programs_for_stack_install" || choice.sourceCardInstanceId!==origin.sourceCardId || choice.sourceCardDefinitionId!==origin.sourceDefinitionId || cursor.step!==0 || choice.kind!=="select_cards" || choice.visibility!=="public" || choice.minSelections!==2 || choice.maxSelections!==2 || choice.options.some(o=>o.selectable===false) || !sameCards(ownUninstallablePrograms(state as GameState)) || choice.choiceId!==`runner_effect.uninstall_two_programs_for_stack_install:${origin.sourceCardId}:${state.stateVersion}`) return invalid();
  } else if (phase==="memory") {
    const memory=parseRunnerProgramInstallMemoryContinuation(choice.source),selection=choice.directStackInstallSelection;
    const b=readCompleteChoiceBindings(memory?.kind==="hidden_search"?memory.originalChoiceSource:undefined,"p3_38.search_stack_install");
    if(!memory||memory.kind!=="hidden_search"||!b||memory.originalChoiceSource!==bindChoiceSource("p3_38.search_stack_install",b)||b.sourceCardId!==origin.sourceCardId||b.sourceDefinitionId!==origin.sourceDefinitionId||b.installCost!==origin.installCost||b.filter!=="program"||b.shuffle!=="shuffle"||b.stateVersion!==state.stateVersion-1||memory.automaticFreedMemory!==0||!selection||memory.targetCardId!==selection.programId||memory.originalChoiceId!==selection.originalChoiceId||memory.originalChoiceId!==`p3_38_search_stack_install_${state.stateVersion-1}`||memory.originalChoiceSource!==selection.originalChoiceSource||choice.choiceId!==`runner_program_install_memory_${state.stateVersion}`||choice.kind!=="select_cards"||choice.visibility!=="hidden_info_barrier"||choice.minSelections!==1||choice.maxSelections!==choice.options.length||choice.options.some(o=>o.selectable===false)||!sameCards(state.runner.rig.programs))return invalid();
  } else {
    const b=readCompleteChoiceBindings(choice.source,"p3_38.search_stack_install");
    if (!b || choice.source!==bindChoiceSource("p3_38.search_stack_install",b) || b.stateVersion!==state.stateVersion || choice.choiceId!==`p3_38_search_stack_install_${state.stateVersion}` || b.sourceCardId!==origin.sourceCardId || b.sourceDefinitionId!==origin.sourceDefinitionId || b.installCost!==origin.installCost || b.filter!=="program" || b.shuffle!=="shuffle" || choice.sourceCardInstanceId!==origin.sourceCardId || choice.sourceCardDefinitionId!==origin.sourceDefinitionId || choice.visibility!=="hidden_info_barrier" || choice.minSelections!==1 || choice.maxSelections!==1 || (phase==="target" ? choice.kind!=="select_option" || choice.installProgramId!==choice.directStackInstallSelection?.programId : choice.kind!=="select_cards" || choice.installProgramId!==undefined || !sameCards(state.runner.stack))) return invalid();
  }
  return {origin,cursor};
}
export function reportDirectStackInstall(state:Pick<GameState,"stateVersion">,action:LegalAction,origin:Origin,cursor:NonNullable<ChoiceRequest["directStackInstallChronicle"]>,receipt:DirectStackInstallPhaseReceipt) {
  action.directStackInstallChronicle={sourceDefinitionId:origin.sourceDefinitionId,cursor:reportChronicleFlowCursor(state,cursor),receipt:{...receipt,installCost:origin.installCost,...(cursor.step===0&&{paidCredits:origin.paidCredits,paidClicks:origin.paidClicks})}};
}
/** The atom has no choice origin. Its public source is a current installed
 * card, never a hidden or already departed instance. */
export function isPublicHeapInstallCard(state:GameState,id:CardInstanceId):boolean {
  const card=state.cardInstances[id];
  return !!card&&card.owner==="runner"&&card.controller==="runner"&&card.faceup&&card.rezzed&&card.zone.side==="runner"&&card.zone.zone==="rig"&&
    (state.runner.rig.programs.includes(id)||state.runner.rig.hardware.includes(id)||state.runner.rig.resources.includes(id));
}
export function reportDirectHeapInstall(
  state:Pick<GameState,"stateVersion">,
  action:LegalAction,
  sourceDefinitionId:CardDefinitionId,
  result:import("../../ability-engine/card-implementation-runtime-extended-deps").HeapProgramInstallResult,
  paid:Record<string,string|number|boolean>,
):void {
  const {directStackInstallPaidCredits:credits,directStackInstallPaidClicks:clicks}=paid;
  if(paid.sourceRemoved!==true||paid.removedCardDefinitionId!==sourceDefinitionId||paid.specialZone!=="removed_from_game"||paid.specialZoneVisibility!=="public"||
     typeof credits!=="number"||typeof clicks!=="number")throw Error("heap_install_actual_activation_missing");
  const receipt:DirectHeapInstallReceipt={
    kind:"directStackInstall",installCost:"heap_discount",phase:"installed",definitionId:result.definitionId,creditsPaid:result.creditsPaid,paidCredits:credits,paidClicks:clicks,sourceRemoved:true,
    payment:result.payment,
    target:result.target??null,host:result.host??null,
  };
  action.directStackInstallChronicle={sourceDefinitionId,cursor:reportChronicleFlowCursor(state,startDirectStackInstallCursor(state)),receipt};
}
export function startDirectStackInstallCursor(state:Pick<GameState,"stateVersion">) {return createChronicleFlowCursor(state,CHRONICLE_START_SLOTS.directStackInstall);}

export function directStackInstallBindingError(state:GameState):string|undefined {
  const c=state.pendingChoice;
  if(!c)return;
  const memory=parseRunnerProgramInstallMemoryContinuation(c.source);
  const parent=memory?.originalChoiceSource??c.source;
  const prepare=c.source==="runner_effect.uninstall_two_programs_for_stack_install" || c.choiceId===`runner_effect.uninstall_two_programs_for_stack_install:${c.sourceCardInstanceId}:${state.stateVersion}`;
  const direct=prepare||c.directStackInstallOrigin!==undefined||c.directStackInstallChronicle!==undefined||c.directStackInstallSelection!==undefined||isChoiceSourceOf(parent,"p3_38.search_stack_install") || c.choiceId.startsWith("p3_38_search_stack_install_") || (memory?.kind==="hidden_search"&&memory.originalChoiceId.startsWith("p3_38_search_stack_install_"));
  if(!direct)return;
  try {requireDirectStackInstall(state,c,prepare?"prepare":memory?"memory":c.installProgramId!==undefined?"target":"selection");}
  catch(e){return e instanceof Error?e.message:"direct_stack_install_origin_invalid";}
}

/** Only this live, mechanically bound presentation cursor is redundant in a state hash. */
export function canCanonicalizeDirectStackInstallCursor(state:GameState):boolean {
  const c=state.pendingChoice;
  return !!c?.directStackInstallChronicle && !!c.directStackInstallOrigin && directStackInstallBindingError(state)===undefined;
}
