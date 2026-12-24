import assert from 'node:assert/strict';
import {createHash,randomUUID} from 'node:crypto';
import {mkdirSync,mkdtempSync,writeFileSync,readFileSync,existsSync,rmSync} from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {test} from 'node:test';
import {Codex} from '@openai/codex-sdk';
import {CodexAdapter} from '../src/adapter.ts';

const raw=JSON.stringify({summary:'Vollständig gelieferte Antwort.',verdict:'pass',findings:[],proposal:null,nextStep:'Unabhängige Prüfung.',reviewDecisions:[],localizations:null});
function input(){
 const value={inspirationCards:null,referenceCardIndex:null,referenceCardFacts:null,referenceCardSelection:{status:'not_configured',reason:'Isolierte Gegenprobe.'},execution:{model:'requested-model',reasoningEffort:'high',source:'gebundene Testrolle'},reviewEvidence:null,setBrief:{title:'Maintenance Window',body:'Gemeinsame Setlinie.',hash:'brief',sourcePath:'docs/brief.md'},setOverview:[],sourceContexts:[],task:{id:'task-fixture',objective:'Begrenzte Fachprüfung',attempt:1,inputHash:'',reviewOf:[]},feedback:null,role:'designer-systems',instructions:'Prüfe den gelieferten Stand.',card:null,framework:'Testvertrag',titles:null,dependencies:[],environment:null};
 value.task.inputHash=createHash('sha256').update(JSON.stringify(value)).digest('hex');return value;
}
for(const phase of ['turn.completed','agent_message','uninterrupted'])test('already delivered '+phase+' retains confirmed provenance across the new yield',async t=>{
 const temporary=mkdtempSync(path.join(os.tmpdir(),'netgrid-peer-yield-provenance-'));
 const home=path.join(temporary,'codex-home'),repository=path.join(temporary,'repository');
 mkdirSync(path.join(repository,'.git'),{recursive:true});
 const id=randomUUID(),file=path.join(home,'sessions/2026/11/28',`rollout-2026-11-28T09-00-00-${id}.jsonl`);
 mkdirSync(path.dirname(file),{recursive:true});
 writeFileSync(file,JSON.stringify({timestamp:'2026-11-28T09:00:00Z',type:'turn_context',payload:{model:'requested-model',effort:'high'}})+'\n');
 const previous=process.env.CODEX_HOME;process.env.CODEX_HOME=home;
 const abort=new AbortController(),reason=new Error('Deadline arrives after SDK event delivery');
 let abortHandle=null;
 t.after(()=>{if(abortHandle)clearImmediate(abortHandle);if(previous===undefined)delete process.env.CODEX_HOME;else process.env.CODEX_HOME=previous;assert.equal(path.dirname(path.resolve(temporary)),path.resolve(os.tmpdir()));rmSync(temporary,{recursive:true});});
 const emitted=[];
 t.mock.method(Codex.prototype,'startThread',()=>({async runStreamed(){return {events:(async function*(){
   emitted.push('thread.started');yield {type:'thread.started',thread_id:id};
   emitted.push('turn.started');yield {type:'turn.started'};
   if(phase==='agent_message')abortHandle=setImmediate(()=>abort.abort(reason));
   emitted.push('agent_message');yield {type:'item.completed',item:{id:'answer',type:'agent_message',text:raw}};
   if(phase==='turn.completed')abortHandle=setImmediate(()=>abort.abort(reason));
   emitted.push('turn.completed');yield {type:'turn.completed',usage:{input_tokens:5,cached_input_tokens:0,output_tokens:3,cache_write_input_tokens:0,reasoning_output_tokens:0}};
 })()};}}));
 let success=null,failure=null;
 try{success=await new CodexAdapter(repository).execute(input(),null,{session(){},activity(){}},abort.signal);}catch(error){failure=error;}
 const observed={phase,emitted,signalAborted:abort.signal.aborted,success:success?{usage:success.usage,rawResponse:success.rawResponse}:null,failure:failure?{code:failure.code,cause:failure.cause?.name,usage:failure.observedUsage,usageDiagnostic:failure.usageDiagnostic,submission:failure.submission}:null};
 const target=process.env.NETGRID_PEER_PROVENANCE_OUTPUT;
 if(target){const rows=existsSync(target)?JSON.parse(readFileSync(target,'utf8')):[];rows.push(observed);writeFileSync(target,JSON.stringify(rows,null,2)+'\n');}
 assert.ok(emitted.includes(phase==='uninterrupted'?'turn.completed':phase),'The SDK iterator has actually supplied the target event.');
 if(phase==='uninterrupted'){
   assert.equal(abort.signal.aborted,false);
   assert.equal(failure,null);
   assert.ok(success);
   assert.deepEqual(success.usage,{input:5,cached:0,output:3});
   assert.equal(success.rawResponse,raw);
   assert.deepEqual(success.execution,{model:'requested-model',reasoningEffort:'high',source:'codex-session-turn-context'});
 }else{
   assert.equal(abort.signal.aborted,true);
   assert.equal(success,null,'a cancelled attempt must not be accepted as completed');
   assert.equal(failure?.cause?.name,'AbortError');
   assert.equal(failure?.cause?.cause,reason);
   assert.equal(failure?.submission?.response,raw,'Already delivered agent_message bytes must remain available even if abort is honored.');
   if(phase==='turn.completed'){
     assert.deepEqual(failure?.observedUsage,{usage:{input:5,cached:0,output:3},source:'sdk_turn',complete:true});
     assert.equal(failure?.usageDiagnostic,null);
   }else{
     assert.ok(!emitted.includes('turn.completed'));
     assert.equal(failure?.observedUsage,null,'No final usage was delivered yet');
     assert.ok(failure?.usageDiagnostic);
   }
 }
});
