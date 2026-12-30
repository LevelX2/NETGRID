import { expect, it } from "vitest";
import { CHRONICLE_DYNAMIC_START_BASE, CHRONICLE_START_SLOTS } from "@netgrid/shared";
import type { ChronicleFlowCursor, LegalAction, PlayerAction } from "@netgrid/shared";
import { getLegalActions } from "../index";
import { createGame } from "./create-game";
import { buildApplyAction, configureApplyActionCoreHost, type ApplyActionCoreHost } from "./apply-action";
import { projectCurrentCorpRepairOperationForQuote } from "./corp-repair-operation-quote-projection";
import { projectLegalActionTransitionForQuote } from "./action-quote-projection";
import { ensureRunnerTurnFlags } from "./state/turn-flags-counters";
import { createChronicleOutputContext, type ChronicleOutputContext } from "../mechanics/chronicle-output-context";

function fixture() {
  const state=createGame({seed:"chronicle-output-root",setupMode:"completed"});
  const action=getLegalActions(state,"corp").find(a=>a.type==="mandatory_draw")!;
  expect(action).toBeDefined();
  const command:PlayerAction={matchId:state.matchId,side:"corp",actionId:action.actionId,clientKnownStateVersion:state.stateVersion};
  return {state,action,command};
}
function retains(value:unknown,target:unknown):boolean {
  return value===target || !!value && typeof value==="object" && Object.values(value).some(v=>retains(v,target));
}

it("reserves distinct public starts within one transition and keeps fixed slots separate",()=>{
  const state={stateVersion:10};
  const output=createChronicleOutputContext(state);
  const a=output.reserveStart(),child=()=>output.reserveStart();
  state.stateVersion=99;
  const b=child(),c=child();
  expect([a,b,c]).toEqual([0,1,2].map(n=>({originStateVersion:11,startId:CHRONICLE_DYNAMIC_START_BASE+n,step:0})));
  expect(Math.max(...Object.values(CHRONICLE_START_SLOTS))).toBeLessThan(CHRONICLE_DYNAMIC_START_BASE);
  expect(createChronicleOutputContext({stateVersion:10}).reserveStart()).toEqual(a);
});

// Controlled root hooks exercise transport and lifetime, not a played run mechanic.
it("shares one actual transition output through action and every root checkpoint without retaining it",()=>{
  const f=fixture(),before=structuredClone(f.state);
  const frames:ChronicleOutputContext[]=[],starts:ChronicleFlowCursor[]=[],labels:string[]=[];
  const child=(output:ChronicleOutputContext)=>[output.reserveStart()];
  const record=(label:string,output:ChronicleOutputContext)=>{labels.push(label);frames.push(output);starts.push(output.reserveStart());};
  const host:ApplyActionCoreHost={actions:{
    performAction:(_state,_action,_command,output)=>{record("action",output);starts.push(...child(output));},
    afterPerformAction:(_state,_action,output)=>{record("after",output);starts.push(...child(output));},
    afterRunnerDepartureReactions:(state,_action,output)=>{
      record("departures",output);
      const source=state.runner.grip[0]!;
      ensureRunnerTurnFlags(state).runnerEndRunPair={sourceCardId:source,sourceDefinitionId:state.cardInstances[source]!.definitionId,
        sourceAbilityId:0 as never,turnSerial:0,outcomes:[]};
    },
    afterRunEndCheckpoints:(state,_action,output)=>{record("run-end",output);delete state.runnerTurnFlags!.runnerEndRunPair;return false;},
  }};
  const one=buildApplyAction(host,f.state,f.command);
  expect(one.ok).toBe(true);
  if(!one.ok)throw Error(one.error.message);
  expect(labels).toEqual(["action","after","departures","run-end"]);
  expect(frames.every(frame=>frame===frames[0])).toBe(true);
  expect(starts.map(c=>c.startId)).toEqual([0,1,2,3,4,5].map(n=>CHRONICLE_DYNAMIC_START_BASE+n));
  expect(starts.every(c=>c.originStateVersion===f.state.stateVersion+1)).toBe(true);
  expect(retains(one.state,frames[0])).toBe(false);
  expect(retains(one.event,frames[0])).toBe(false);
  expect(f.state).toEqual(before);
  const firstFrame=frames[0],firstStarts=structuredClone(starts);
  frames.length=starts.length=labels.length=0;
  const two=buildApplyAction(host,f.state,f.command);
  expect(two.ok).toBe(true);
  if(!two.ok)throw Error(two.error.message);
  expect(frames[0]).not.toBe(firstFrame);
  expect(starts).toEqual(firstStarts);
  expect(two.stateHash).toBe(one.stateHash);
});

it("starts quote-only projections with their own context and keeps it out of projected actions and states",()=>{
  const f=fixture(),before=structuredClone(f.state),frames:ChronicleOutputContext[]=[],starts:ChronicleFlowCursor[]=[];
  const host:ApplyActionCoreHost={actions:{performAction:(_state,_action,_command,output)=>{
    frames.push(output);starts.push(output.reserveStart());
  }}};
  const previous=configureApplyActionCoreHost(host);
  try{
    const first=projectLegalActionTransitionForQuote(f.state,f.action);
    const second=projectLegalActionTransitionForQuote(f.state,f.action);
    expect(frames).toHaveLength(2);
    expect(frames[0]).not.toBe(frames[1]);
    expect(starts[0]).toEqual(starts[1]);
    expect(retains(first,frames[0])).toBe(false);
    expect(retains(second,frames[1])).toBe(false);
    expect(f.state).toEqual(before);
  }finally{configureApplyActionCoreHost(previous);}
});

it("does not reuse reservations from a rejected transition",()=>{
  const f=fixture(),frames:ChronicleOutputContext[]=[],starts:ChronicleFlowCursor[]=[];
  let reject=true;
  const host:ApplyActionCoreHost={actions:{performAction:(_state,_action,_command,output)=>{
    frames.push(output);starts.push(output.reserveStart());if(reject)throw Error("controlled output failure");
  }}};
  const failed=buildApplyAction(host,f.state,f.command);
  expect(failed.ok).toBe(false);
  expect(failed.state).toBe(f.state);
  reject=false;
  expect(buildApplyAction(host,f.state,f.command).ok).toBe(true);
  expect(frames[0]).not.toBe(frames[1]);
  expect(starts[0]).toEqual(starts[1]);
});

it("gives the standalone repair projection adapter its own fresh context (controlled quote input)",()=>{
  const f=fixture(),before=structuredClone(f.state),frames:ChronicleOutputContext[]=[],starts:ChronicleFlowCursor[]=[];
  // This layer receives an already bound operation; capability/rule tests live at its callers.
  const action:LegalAction={...f.action,type:"play_operation",payload:{...f.action.payload,cardImplementationEffectKind:"repair_maintained_cards"}};
  const host:ApplyActionCoreHost={actions:{performAction:(_state,_action,_command,output)=>{
    frames.push(output);starts.push(output.reserveStart());
  }}};
  const previous=configureApplyActionCoreHost(host);
  try{
    const first=projectCurrentCorpRepairOperationForQuote(f.state,action);
    const second=projectCurrentCorpRepairOperationForQuote(f.state,action);
    expect(frames).toHaveLength(2);
    expect(frames[0]).not.toBe(frames[1]);
    expect(starts[0]).toEqual(starts[1]);
    expect(retains(first,frames[0])).toBe(false);
    expect(retains(second,frames[1])).toBe(false);
    expect(f.state).toEqual(before);
  }finally{configureApplyActionCoreHost(previous);}
});
