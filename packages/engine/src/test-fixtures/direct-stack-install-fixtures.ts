import {createGameAfterSetup,getLegalActions,applyAction} from "../index";
import {DEMO_DECKS,type GameState,type LegalAction} from "@netgrid/shared";
import {removeFromAllZones} from "../game/state/zone-mutation";
import {installRunnerProgramForTest,installRunnerResourceForTest,putRunnerCardOnTopOfStack,toRunnerTurnFromCorpMain} from "./mechanic-smoke-fixtures";
function execute(s:GameState,action:LegalAction,option?:string){
 const result=applyAction(s,{matchId:s.matchId,side:action.side,actionId:action.actionId,clientKnownStateVersion:s.stateVersion,...(option&&{selectedChoices:{choiceId:s.pendingChoice!.choiceId,selectedOptionIds:[option]}})});
 if(!result.ok)throw Error(result.error.message);return result.state;
}
function pick(s:GameState,side:"runner"|"corp",pred:(a:LegalAction)=>boolean){const action=getLegalActions(s,side).find(pred);if(!action)throw Error("direct_native_offer_missing");return action;}
/** Controlled original board; every transition after the fixture is a real offered action. */
export function directNormalInstallFixture(sourceDefinitionId:186|271,repeat=false,fullMemory=false){
 let state=createGameAfterSetup({seed:`direct-stack-${sourceDefinitionId}`,runnerDeck:{...DEMO_DECKS.demo_runner_001,cards:[...DEMO_DECKS.demo_runner_001.cards,{id:sourceDefinitionId,quantity:repeat?2:1},{id:226,quantity:1},...(repeat?[{id:266,quantity:1}]:[]),...(fullMemory?[{id:267,quantity:1}]:[])]},corpDeck:DEMO_DECKS.demo_corp_001});
 state=execute(state,pick(state,"corp",a=>a.type==="mandatory_draw"));state=toRunnerTurnFromCorpMain(state);
 state.runner.credits=30;state.runner.memoryLimit=8;
 const source=sourceDefinitionId===186?installRunnerResourceForTest(state,sourceDefinitionId):installRunnerProgramForTest(state,sourceDefinitionId);
 if(sourceDefinitionId===186){state.cardInstances[source]!.faceup=false;state.cardInstances[source]!.rezzed=false;}
 else state.runner.memoryUsed=2;
 const target=putRunnerCardOnTopOfStack(state,226);state.cardInstances[target]!.faceup=false;state.cardInstances[target]!.rezzed=false;
 if(sourceDefinitionId===271)state=execute(state,pick(state,"runner",a=>a.type==="start_run"&&a.payload?.serverId==="rd"));
 const source2=repeat?Object.values(state.cardInstances).find(c=>c.definitionId===sourceDefinitionId&&c.instanceId!==source)!.instanceId:undefined;
 const target2=repeat?putRunnerCardOnTopOfStack(state,266):undefined;
 if(source2&&target2){removeFromAllZones(state,source2);state.runner.rig.resources.push(source2);Object.assign(state.cardInstances[source2]!,{zone:{side:"runner",zone:"rig"},faceup:false,rezzed:false});Object.assign(state.cardInstances[target2]!,{faceup:false,rezzed:false});}
 const memoryProgram=fullMemory?installRunnerProgramForTest(state,267):undefined;
 if(memoryProgram)state.runner.memoryLimit=state.runner.memoryUsed;
 const initial=structuredClone(state);
 const opened=execute(state,pick(state,"runner",a=>a.type==="activated_card_ability"&&a.source===source));
 const option=opened.pendingChoice!.options.find(o=>o.value===target)!;
 const selected=execute(opened,pick(opened,"runner",a=>a.type==="resolve_choice"),option.id);
 const memoryOpened=fullMemory?selected:undefined;
 const after=memoryOpened?execute(memoryOpened,pick(memoryOpened,"runner",a=>a.type==="resolve_choice"),memoryOpened.pendingChoice!.options.find(o=>o.value===memoryProgram)!.id):selected;
 if(source2&&target2){const opened2=execute(after,pick(after,"runner",a=>a.type==="activated_card_ability"&&a.source===source2));const option2=opened2.pendingChoice!.options.find(o=>o.value===target2)!;return {s:initial,opened,after:execute(opened2,pick(opened2,"runner",a=>a.type==="resolve_choice"),option2.id),source,target,sourceDefinitionId};}
 return {s:initial,opened,after,source,target,sourceDefinitionId,memoryOpened,memoryProgram};
}
