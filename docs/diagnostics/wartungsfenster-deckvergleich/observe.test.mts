import { test } from "node:test";
import assert from "node:assert/strict";
import { observer } from "./observe.mts";
import type { AiSimulationAppliedActionCapture as Capture } from "../../../packages/ai/src/simulation/ai-simulation-config";
const cp=(n:number,activeSide:string,credits=5)=>({
 phase:"corp_action_phase",timingPoint:"corp_action.main",activeSide,turnSerial:n,
 cardInstances:{},eventLog:[],runner:{credits:5,grip:[],scoreArea:[]},
 corp:{credits,clicks:3,hq:[],scoreArea:[],archives:[],servers:[]},
});
function step(o:ReturnType<typeof observer>,b:ReturnType<typeof cp>,a:ReturnType<typeof cp>,side:string,type:string,clicks=0){
 o.capture({stateBefore:b,stateAfter:a,side,legalAction:{type,source:"basic_action",costs:[{clicks}]},
 input:{legalActions:[]},decision:{reasonCode:"test"}} as unknown as Capture);
}
test("priority handover does not close a turn; serial change closes it exactly once",()=>{
 const o=observer();
 step(o,cp(1,"corp"),cp(1,"runner",6),"corp","gain_credit",1);
 step(o,cp(1,"runner",6),cp(1,"corp",6),"runner","pass");
 step(o,cp(1,"corp",6),cp(2,"runner",6),"corp","end_turn");
 const {data}=o.finish();
 assert.equal(data.corp.turns,1);
 assert.equal(data.corp.completeTurns,1);
 assert.equal(data.corp.supplyOnly,1);
 assert.equal(data.corp.turnsWithoutProgress,1);
 assert.equal(data.corp.netCredits,1);
 assert.equal(data.corp.economicClicks,1);
 assert.equal(data.runner.turns,1);
 assert.equal(data.runner.completeTurns,0);
});
test("an end-turn action without a new serial does not close the turn",()=>{
 const o=observer();step(o,cp(1,"corp"),cp(1,"corp"),"corp","end_turn");
 assert.equal(o.finish().data.corp.completeTurns,0);
});
