import { bindChoiceSource, CHRONICLE_START_SLOTS, isCanonicalCapabilityId, isCardDefinitionId, isChoiceSourceOf, readCompleteChoiceBindings, type CardInstanceId, type CardDefinition, type CardDefinitionId, type ChoiceRequest, type GameState, type LegalAction, type TemporaryProgramInstallOrigin, type TemporaryProgramInstallReceipt } from "@netgrid/shared";
import { onPlayAbilityBindingForDefinition } from "../../ability-engine/card-capability-binding";
import { onPlayCardImplementationClickCost } from "../../ability-engine/card-implementation-runtime-shared";
import { CARD_DEFINITIONS_BY_ID } from "../../card-definitions";
import { createChronicleFlowCursor, reportChronicleFlowCursor } from "../../mechanics/chronicle-flow-cursor";
import { parseRunnerProgramInstallMemoryContinuation } from "../install/runner-program-install-memory";
import { fixedPlayCostCredits } from "../payment/play-cost";
import { currentTemporaryProgramInstallTargets } from "./temporary-program-install-targets";
import { activeRunnerHeapTopPlayGrant } from "../play/runner-heap-top-play";
import { makeActionId } from "../turn/action-builders";

const sourceKind = "p3_38.stack_or_trash_program_install_source";
const programKind = "p3_38.stack_or_trash_program_install";
type Current = Pick<GameState,"runner"|"cardInstances"|"specialZones"|"stateVersion"|"turnSerial">;
const invalid = (): never => {throw Error("temporary_program_install_origin_invalid");};

/** Current CardSpec profile, reused for its later mechanically bound duty. */
export function temporaryProgramInstallProfile(definition:CardDefinition|undefined){
  if(!definition)return;
  const binding=onPlayAbilityBindingForDefinition(definition);
  if(binding?.ability.effects.some(e=>e.kind==="choose_stack_or_trash_program_install"&&e.installCost==="free"&&e.shuffleStackAfterwards&&e.returnInstalledCardToGripAtEndOfTurn))return binding;
}

function originMatches(state: Current, origin: TemporaryProgramInstallOrigin): boolean {
  if (!origin || !Number.isSafeInteger(origin.originStateVersion) || origin.originStateVersion < 1 ||
      !Number.isSafeInteger(origin.turnSerial) || state.turnSerial !== origin.turnSerial ||
      !isCanonicalCapabilityId(origin.sourceAbilityId)) return false;
  const source = state.cardInstances[origin.sourceCardId];
  const def = CARD_DEFINITIONS_BY_ID[origin.sourceDefinitionId];
  if (!source || !def || source.definitionId !== def.id || source.owner !== "runner" ||
      source.controller !== "runner" || !source.faceup || source.temporaryProgramInstallOriginVersion!==origin.originStateVersion) return false;
  const binding = temporaryProgramInstallProfile(def);
  if (!binding || binding.sourceAbilityId !== origin.sourceAbilityId ||
      origin.paidCredits !== fixedPlayCostCredits(def) || origin.paidClicks !== onPlayCardImplementationClickCost(binding.ability)) return false;
  if (origin.actionId !== makeActionId("play_event", "runner", {
    cardId:origin.sourceCardId,cardImplementationCapabilityBindingKind:"card_spec_capability_key",cardImplementationAbilityId:origin.sourceAbilityId,
  },origin.sourceCardId)) return false;
  if (origin.disposition?.kind === "played_grant") {
    const grant = activeRunnerHeapTopPlayGrant(state as GameState);
    return Object.keys(origin.disposition).length===3 && source.zone.side === "special" && source.zone.zone === "removed_from_game" && source.zone.visibility === "public" &&
      source.playedFromHeapTurnSerial === origin.turnSerial && state.specialZones?.removedFromGame.at(-1) === source.instanceId &&
      !!grant && grant.instanceId === origin.disposition.grantSourceId && grant.definitionId === origin.disposition.grantDefinitionId;
  }
  return origin.disposition?.kind === "played_heap" && Object.keys(origin.disposition).length === 1 &&
    source.zone.side === "runner" && source.zone.zone === "heap" && state.runner.heap.at(-1)===source.instanceId;
}

/** Called only by the real on-play owner, after successful payment and movement. */
export function bindTemporaryProgramInstall(state:Current,action:LegalAction,sourceCardId:CardInstanceId,sourceDefinitionId:CardDefinitionId) {
  const p=action.payload, paid=action.temporaryProgramInstallPaid, ability=p?.cardImplementationAbilityId;
  if(action.side!=="runner"||action.type!=="play_event"||action.source!==sourceCardId||p?.cardId!==sourceCardId||!paid||!isCanonicalCapabilityId(ability)||!Number.isSafeInteger(state.turnSerial)) return invalid();
  const grantId=p.runnerHeapTopPlayGrantSourceId,grantDef=p.runnerHeapTopPlayGrantDefinitionId;
  const hasGrant=grantId!==undefined||grantDef!==undefined||p.runnerHeapTopPrepRemoved===true;
  if(hasGrant && (typeof grantId!=="string"||!isCardDefinitionId(grantDef)||p.runnerHeapTopPrepRemoved!==true||p.sourceRemoved!==true||p.removedCardDefinitionId!==sourceDefinitionId||p.specialZone!=="removed_from_game"||p.specialZoneVisibility!=="public")) return invalid();
  const origin:TemporaryProgramInstallOrigin={sourceCardId,sourceDefinitionId,sourceAbilityId:ability,actionId:action.actionId,turnSerial:state.turnSerial!,originStateVersion:state.stateVersion+1,paidCredits:paid.credits,paidClicks:paid.clicks,disposition:hasGrant?{kind:"played_grant",grantSourceId:grantId as CardInstanceId,grantDefinitionId:grantDef as CardDefinitionId}:{kind:"played_heap"}};
  if(!originMatches(state,origin)) return invalid();
  const cursor=createChronicleFlowCursor(state,CHRONICLE_START_SLOTS.temporaryProgramInstall);
  reportChronicleFlowCursor(state,cursor);
  return {origin,cursor};
}

type Phase="source"|"program"|"memory";
export type TemporaryProgramBinding=ReturnType<typeof bindTemporaryProgramInstall>;

export function temporaryProgramPhase(choice:ChoiceRequest):Phase|undefined {
  const memory=parseRunnerProgramInstallMemoryContinuation(choice.source);
  const source=memory?.originalChoiceSource??choice.source;
  if (isChoiceSourceOf(source,sourceKind) || choice.choiceId.startsWith("v1911_temporary_program_install_source_")) return "source";
  const stillBoundSource=choice.sourceCardInstanceId!==undefined && choice.sourceCardDefinitionId!==undefined && choice.choiceId.startsWith("v1911_temporary_program_install_");
  const memoryParentId=memory?.kind==="hidden_search" && memory.originalChoiceId.startsWith("v1911_temporary_program_install_");
  if (isChoiceSourceOf(source,programKind) || stillBoundSource || (memoryParentId && !isChoiceSourceOf(source,"v1911.temporary_program_install_stack_install","v1911.temporary_program_install_heap_install")) || choice.temporaryProgramInstallOrigin!==undefined || choice.temporaryProgramInstallChronicle!==undefined || choice.temporaryProgramInstallZone!==undefined || choice.temporaryProgramInstallSelection!==undefined) return memory?"memory":"program";
}

/** Revalidate the actual private phase before any choice is consumed. */
type Zone="heap"|"stack";
export function requireTemporaryProgramInstall(state:Current,choice:ChoiceRequest,phase:Phase,targetsFor:(zone:Zone)=>readonly CardInstanceId[] = (zone)=>currentTemporaryProgramInstallTargets(state as GameState,zone)):TemporaryProgramBinding {
  const origin=choice.temporaryProgramInstallOrigin,cursor=choice.temporaryProgramInstallChronicle,zone=choice.temporaryProgramInstallZone;
  const step=phase==="source"?0:phase==="program"?1:2;
  if(!origin||!cursor||!originMatches(state,origin)||choice.side!=="runner"||choice.kind!=="select_cards"||choice.visibility!=="hidden_info_barrier"||choice.stateVersion!==state.stateVersion||cursor.startId!==CHRONICLE_START_SLOTS.temporaryProgramInstall||cursor.step!==step||cursor.originStateVersion!==origin.originStateVersion||cursor.lastReportedStateVersion!==state.stateVersion||cursor.originStateVersion+step!==state.stateVersion||Object.keys(cursor).length!==4||choice.minSelections!==1||choice.maxSelections!==(phase==="memory"?choice.options.length:1)) return invalid();
  const memory=phase==="memory"?parseRunnerProgramInstallMemoryContinuation(choice.source):undefined;
  const selected=choice.temporaryProgramInstallSelection;
  if(phase==="source") {
    const b=readCompleteChoiceBindings(choice.source,sourceKind);
    if (!b||choice.source!==bindChoiceSource(sourceKind,b)||b.sourceCardId!==origin.sourceCardId||b.sourceDefinitionId!==origin.sourceDefinitionId||b.stateVersion!==state.stateVersion||choice.choiceId!==`v1911_temporary_program_install_source_${state.stateVersion}`||zone!==undefined||selected!==undefined||choice.sourceCardInstanceId!==origin.sourceCardId||choice.sourceCardDefinitionId!==origin.sourceDefinitionId||choice.cardSearchPresentation!==undefined) return invalid();
    const zones=(["heap","stack"] as const).filter(z=>targetsFor(z).length>0);
    if(choice.options.length!==zones.length||new Set(choice.options.map(o=>o.id)).size!==zones.length||choice.options.some(o=>!zones.includes(o.value as Zone)||o.id!==`source_${o.value}`||o.selectable===false))return invalid();
  } else {
    if(zone!=="heap"&&zone!=="stack") return invalid();
    const source=memory?.originalChoiceSource??choice.source;
    const version=state.stateVersion-(phase==="memory"?1:0);
    const b=readCompleteChoiceBindings(source,programKind);
    if(!b||source!==bindChoiceSource(programKind,b)||b.sourceCardId!==origin.sourceCardId||b.sourceDefinitionId!==origin.sourceDefinitionId||b.sourceZone!==zone||b.stateVersion!==version) return invalid();
    const originalId=`v1911_temporary_program_install_${zone}_install_${version}`;
    if(phase==="program") {
      if(choice.choiceId!==originalId||selected!==undefined||choice.sourceCardInstanceId!==origin.sourceCardId||choice.sourceCardDefinitionId!==origin.sourceDefinitionId||choice.cardSearchPresentation?.sourceZone!==zone||choice.cardSearchPresentation.selectableFilter!=="program"||choice.cardSearchPresentation.destination!=="install_program"||choice.cardSearchPresentation.temporaryReturnAtEndOfTurn!==true||choice.cardSearchPresentation.reveal!==(zone==="stack"?"public":"hidden")||choice.cardSearchPresentation.publicRevealKind!==(zone==="stack"?"reveal":undefined)||choice.cardSearchPresentation.shuffleAfter!==(zone==="stack")||choice.cardSearchPresentation.showNonMatchingCards!==true||Object.keys(choice.cardSearchPresentation).length!==(zone==="stack"?8:7)) return invalid();
      const ids=state.runner[zone],targets=targetsFor(zone);
      if(choice.options.length!==ids.length||new Set(choice.options.map(o=>o.id)).size!==ids.length||choice.options.some(o=>typeof o.value!=="string"||!ids.includes(o.value as CardInstanceId)||o.id!==`card_${o.value}`||(o.selectable!==false)!==targets.includes(o.value as CardInstanceId))) return invalid();
    } else {
      const target=selected&&state.cardInstances[selected.programId];
      if(!memory||memory.kind!=="hidden_search"||memory.automaticFreedMemory!==0||memory.originalChoiceId!==originalId||choice.choiceId!==`runner_program_install_memory_${state.stateVersion}`||!selected||selected.programId!==memory.targetCardId||selected.definitionId!==target?.definitionId||selected.originalChoiceId!==memory.originalChoiceId||selected.originalChoiceSource!==memory.originalChoiceSource||!targetsFor(zone).includes(selected.programId)||choice.sourceCardInstanceId!==undefined||choice.sourceCardDefinitionId!==undefined||choice.cardSearchPresentation!==undefined||choice.options.length!==state.runner.rig.programs.length||new Set(choice.options.map(o=>o.id)).size!==choice.options.length||choice.options.some(o=>typeof o.value!=="string"||!state.runner.rig.programs.includes(o.value as CardInstanceId)||o.id!==`card_${o.value}`||o.selectable===false)) return invalid();
    }
  }
  return {origin,cursor};
}

export function temporaryProgramInstallBindingError(state:GameState):string|undefined {
  const choice=state.pendingChoice;
  if(!choice)return;
  const phase=temporaryProgramPhase(choice);
  if(!phase)return;
  try {requireTemporaryProgramInstall(state,choice,phase);}
  catch(e){return e instanceof Error?e.message:"temporary_program_install_origin_invalid";}
}

/** Only valid, bound presentation coordinates are redundant in the mechanical hash. */
export function canCanonicalizeTemporaryProgramInstallCursor(state:GameState):boolean {
  const c=state.pendingChoice;
  return !!c?.temporaryProgramInstallOrigin && !!c.temporaryProgramInstallChronicle && temporaryProgramInstallBindingError(state)===undefined;
}

/** Attach the current owner's actual public phase to the existing common event channel. */
export function reportTemporaryProgramInstall(state:Pick<GameState,"stateVersion">,action:LegalAction,binding:TemporaryProgramBinding,receipt:TemporaryProgramInstallReceipt):void {
  action.temporaryProgramInstallChronicle={sourceDefinitionId:binding.origin.sourceDefinitionId,cursor:reportChronicleFlowCursor(state,binding.cursor),receipt};
}
