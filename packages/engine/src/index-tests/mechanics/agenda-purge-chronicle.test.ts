import {expect,it} from "vitest";
import {getLegalActions,getPlayerView,hashState,replayEvents,applyAction} from "../../index";
import {agendaPurgeFixture} from "../../test-fixtures/agenda-purge-chronicle-fixture";
import {agendaPoints} from "../../game/win-conditions";
import {toPublicEvent} from "../../game/view/public-event-view";
import {readAgendaPurgeReceipt,bindChoiceSource} from "@netgrid/shared";
import type {GameState} from "@netgrid/shared";
const cases=[
 {mode:"mixed",defs:[589,590,596],cost:1,phases:["reviewOpened","targetsOpened","resolved"]},
 {mode:"duplicate",defs:[589,589,596],cost:1,phases:["reviewOpened","targetsOpened","resolved"]},
 {mode:"variants",defs:[589,1019,596],cost:3,phases:["reviewOpened","targetsOpened","resolved"]},
 {mode:"agendaPoints",defs:[589,15,596],cost:1,phases:["reviewOpened","targetsOpened","resolved"]},
 {mode:"nonIce",defs:[596,596,596],cost:0,phases:["reviewOpened","resolved"]},
 {mode:"uninstallable",defs:[1019,596],cost:0,phases:["reviewOpened","resolved"]},
 {mode:"empty",defs:[],cost:0,phases:["resolved"]},
] as const;
it.each(cases)("native $mode public sequence",({mode,defs,cost,phases})=>{
 const f=agendaPurgeFixture(mode);const events=f.states.map(s=>s.eventLog.at(-1)!);
 const parts=events.map(e=>e.publicPayload.chronicleParts?.find(p=>p.receipt.kind==="agendaPurge")!);
 expect(parts.map(p=>p.receipt.kind==="agendaPurge"&&p.receipt.phase)).toEqual(phases);
 for(const [i,p] of parts.entries()) {expect(p).toMatchObject({owner:"corp",step:i,sourceDefinitionId:428,originStateVersion:f.scored.stateVersion,receipt:{revealedDefinitionIds:defs,scoreStateVersion:f.scored.stateVersion}});expect(readAgendaPurgeReceipt(toPublicEvent(events[i]!),p)).toBeDefined();}
 expect(f.final.corp.credits).toBe(f.initial.corp.credits-cost);
 expect(f.final.pendingChoice).toBeUndefined();
 expect(agendaPoints(f.final,"corp")).toBe(agendaPoints(f.initial,"corp")+(mode==="agendaPoints"?1:2));
 if(mode==="agendaPoints")expect(events.at(-1)?.publicPayload.agendaPurgePayment?.rezAgendaPointsPaid).toBe(1);
 const result=parts.at(-1)!.receipt;if(result.kind!=="agendaPurge"||result.phase!=="resolved")throw Error("missing actual terminal result");
 expect(result.results.map(r=>r.definitionId)).toEqual(defs);
 for(const [i,r] of result.results.entries()){const id=f.revealedIds[i]!;if(r.kind==="installed"){expect(f.final.cardInstances[id]).toMatchObject({zone:{side:"corp",zone:"serverIce",serverId:r.serverId},rezzed:true});expect(f.final.corp.servers.find(s=>s.id===r.serverId)?.ice[r.position]).toBe(id);}else if(r.kind==="trashed")expect(f.final.corp.archives).toContain(id);}
 const replay=replayEvents(f.initial,f.final.eventLog.slice(f.initial.eventLog.length));expect(replay.ok).toBe(true);expect(hashState(replay.state)).toBe(hashState(f.final));
 for(const side of ["runner","corp"] as const){const native=getPlayerView(f.final,side).publicEvents.filter(e=>e.stateVersionAfter>f.initial.stateVersion);const again=getPlayerView(replay.state,side).publicEvents.filter(e=>e.stateVersionAfter>f.initial.stateVersion);expect(again).toEqual(native);for(const id of f.revealedIds)expect(JSON.stringify(native)).not.toContain(`"${id}"`);}
});
it("unrevealed R&D twin remains public-identical",()=>{const a=agendaPurgeFixture("mixed"),b=agendaPurgeFixture("mixed",true);expect(a.initial.corp.rd).not.toEqual(b.initial.corp.rd);for(const side of ["runner","corp"] as const)expect(getPlayerView(a.final,side).publicEvents.filter(e=>e.stateVersionAfter>a.initial.stateVersion)).toEqual(getPlayerView(b.final,side).publicEvents.filter(e=>e.stateVersionAfter>b.initial.stateVersion));});
function rejected(s:GameState,side:"runner"|"corp",ids:string[],diagnostic?:string){const snapshot=structuredClone(s),action=getLegalActions(s,side).find(a=>a.type==="resolve_choice")!;const result=applyAction(s,{matchId:s.matchId,side,actionId:action.actionId,clientKnownStateVersion:s.stateVersion,idempotencyKey:"purge-bound-negative",selectedChoices:{choiceId:s.pendingChoice!.choiceId,selectedOptionIds:ids}});expect(result.ok).toBe(false);if(!result.ok){expect(result.error.code).toBe("ERR_INVALID_TARGET");if(diagnostic)expect(result.error.message).toBe(diagnostic);else expect(result.error.message).toMatch(/agenda_purge_/);}expect(hashState(result.state)).toBe(hashState(snapshot));expect(s).toEqual(snapshot);expect(result.state).toEqual(snapshot);for(const side of ["runner","corp"] as const)expect(getPlayerView(result.state,side)).toEqual(getPlayerView(snapshot,side));}
it("rejects current owner source/version/prefix and target quote atomically",()=>{const f=agendaPurgeFixture("mixed");for(const mutate of [(s:GameState)=>{s.pendingChoice!.agendaPurgeOrigin!.scoreStateVersion--},(s:GameState)=>{s.pendingChoice!.agendaPurgeOrigin!.sourceCardId=f.revealedIds[0]!},(s:GameState)=>{s.corp.rd.reverse()},(s:GameState)=>{s.pendingChoice!.agendaPurgeChronicle!.step++},(s:GameState)=>{s.pendingChoice!.options[0]!.value="wrong"}]){const s=structuredClone(f.scored);mutate(s);rejected(s,"runner",["done"]);}const t=structuredClone(f.states[1]!);const opts=t.pendingChoice!.options.filter(o=>o.selectable!==false);const first=opts.find(o=>String(o.value).startsWith(`${f.revealedIds[0]}|rd|`))!,second=opts.find(o=>String(o.value).startsWith(`${f.revealedIds[1]}|new_remote|`))!;first.metadata!.creditCost=99;rejected(t,"corp",[first.id,second.id]);const q=structuredClone(f.states[1]!);q.pendingChoice!.options.find(o=>o.id===first.id)!.agendaPurgeInstallQuote!.installCreditsPaid=99;rejected(q,"corp",[first.id,second.id]);});

it("two actual equal-definition score uses stay distinct in one native replay",()=>{const f=agendaPurgeFixture("twoUses");expect(f.source).not.toBe(f.secondSource);expect(f.final.corp.scoreArea).toContain(f.source);expect(f.final.corp.scoreArea).toContain(f.secondSource);const parts=f.states.map(s=>s.eventLog.at(-1)!.publicPayload.chronicleParts?.find(p=>p.receipt.kind==="agendaPurge")!);expect(parts.map(p=>p.step)).toEqual([0,1,2,0]);expect(parts.map(p=>p.originStateVersion)).toEqual([f.scored.stateVersion,f.scored.stateVersion,f.scored.stateVersion,f.final.stateVersion]);expect(parts.every(p=>p.sourceDefinitionId===428)).toBe(true);expect(agendaPoints(f.final,"corp")).toBe(4);const replay=replayEvents(f.initial,f.final.eventLog.slice(f.initial.eventLog.length));expect(replay.ok).toBe(true);expect(hashState(replay.state)).toBe(hashState(f.final));});

it("older scored same-definition source cannot take over a real second review",()=>{const f=agendaPurgeFixture("twoReviews");const second=f.states[3]!;expect(second.pendingChoice?.agendaPurgeOrigin?.sourceCardId).toBe(f.secondSource);expect(second.corp.scoreArea).toContain(f.source);const mutant=structuredClone(second);const old=mutant.pendingChoice!.agendaPurgeOrigin!;mutant.pendingChoice!.source=bindChoiceSource("card_implementation.agenda_purge_runner_review",{sourceCardId:f.source,revealedCardIds:old.revealedIds,stateVersion:mutant.stateVersion});old.sourceCardId=f.source;old.scoreStateVersion=mutant.cardInstances[f.source]!.scoredAtStateVersion!;rejected(mutant,"runner",["done"]);expect(f.final.pendingChoice).toBeUndefined();});

it("encoded source version stale with genuine current action/choice rejects before mutation",()=>{const f=agendaPurgeFixture("mixed"),s=structuredClone(f.scored);s.pendingChoice!.source=bindChoiceSource("card_implementation.agenda_purge_runner_review",{sourceCardId:f.source,revealedCardIds:f.revealedIds,stateVersion:s.stateVersion-1});rejected(s,"runner",["done"],"agenda_purge_choice_version_invalid");expect(f.final.pendingChoice).toBeUndefined();});
it("shared rejects contradictory nested actual payment mirror",()=>{const f=agendaPurgeFixture("mixed"),event=toPublicEvent(f.final.eventLog.at(-1)!);const part=event.publicPayload.chronicleParts?.find(p=>p.receipt.kind==="agendaPurge")!;expect(readAgendaPurgeReceipt(event,part)).toBeDefined();const malformed={...event,publicPayload:{...event.publicPayload,amounts:{...event.publicPayload.amounts,effectDrivenAdditionalInstallCreditsPaid:999}}};expect(readAgendaPurgeReceipt(malformed,part)).toBeUndefined();});
