import {describe,it,expect} from "vitest";
import {getPlayerView,hashState,replayEvents,applyAction,getLegalActions} from "../../index";
import type {GameState,PublicGameEvent} from "@netgrid/shared";
import {projectChronicleSequences,readCorpArchivesRecoveryLocal,readCorpArchivesRecoveryReceipt,readCorpArchivesRecoveryIndependentFacts} from "@netgrid/shared";
import {corpArchivesRecoveryFixture,corpArchivesRecoveryPosition,recoveryApply,recoveryChoice,archiveRecoveryCard} from "../../test-fixtures/corp-archives-recovery";
describe("actual Archives recovery receipt",()=>{
  it.each([[508,false],[508,true],[22,false],[22,true],[1008,false],[1014,false]] as const)("%s hosted %s", (source,hosted)=>{
    const f=corpArchivesRecoveryFixture(source,hosted);
    const opened=f.opened.eventLog.at(-1)!,completed=f.completed.eventLog.at(-1)!;
    const a=opened.publicPayload.chronicleParts?.find(p=>p.receipt.kind==="corpArchivesRecovery")!;
    const b=completed.publicPayload.chronicleParts?.find(p=>p.receipt.kind==="corpArchivesRecovery")!;
    expect(readCorpArchivesRecoveryReceipt(opened,a)).toBeDefined();
    expect(readCorpArchivesRecoveryReceipt(completed,b)).toBeDefined();
    expect(f.completed.corp.hq.slice(0,f.selected.length)).toEqual(f.selected);
    expect(f.completed.corpArchivesRecoveryOrigin).toBeUndefined();
    expect(getPlayerView(f.opened,"runner").pendingChoice).toBeUndefined();
    expect(JSON.stringify(getPlayerView(f.opened,"runner"))).not.toContain("corpArchivesRecoveryOrigin");
    expect(f.opened.corp.credits).toBe(f.before.corp.credits-(source===1008||source===1014?1:0));
    expect(f.opened.corp.clicks).toBe(f.before.corp.clicks-(source===22?2:1));
    expect(f.completed.corp.credits).toBe(f.opened.corp.credits);
    expect(f.completed.randomDrawRecords).toEqual(f.initial.randomDrawRecords);
    const replay=replayEvents(f.initial,f.completed.eventLog.slice(f.initial.eventLog.length));
    expect(replay.ok).toBe(true);
    expect(hashState(replay.state)).toBe(hashState(f.completed));
    for(const side of ["corp","runner"] as const){
      const events=getPlayerView(f.completed,side).publicEvents.filter(e=>e.publicPayload.corpArchivesRecoveryPhase);
      expect(events).toHaveLength(2);
      expect(events.map(e=>readCorpArchivesRecoveryLocal(e)?.phase)).toEqual(["opened","completed"]);
      expect(JSON.stringify(events)).not.toContain(f.source);
      for(const id of f.targets)expect(JSON.stringify(events)).not.toContain(id);
      expect(events[1]!.publicPayload.archivesRevealDefinitionIds).toBe(source===508?undefined:f.selectedDefinitions.join(","));
    }
  });
  it("charges actual Gwen Pyro surcharge and preserves the actual hosted origin",()=>{
    const f=corpArchivesRecoveryFixture(22,true,[1,0],true);
    expect(f.before.corp.credits-f.opened.corp.credits).toBe(2);
    expect(f.before.corp.clicks-f.opened.corp.clicks).toBe(2);
    expect(readCorpArchivesRecoveryLocal(f.opened.eventLog.at(-1)!)).toMatchObject({phase:"opened",origin:{kind:"scored_agenda_hosted",hostDefinitionId:1003},paidCredits:2,paidClicks:2});
    expect(readCorpArchivesRecoveryIndependentFacts(f.opened.eventLog.at(-1)!)).toMatchObject({payment:{credits:2,clicks:2}});
    expect(readCorpArchivesRecoveryLocal(f.completed.eventLog.at(-1)!)).toMatchObject({phase:"completed",revealedDefinitionIds:[492,491]});
    expect(f.completed.corp.hq.slice(0,2)).toEqual(f.selected);
    expect(replayEvents(f.initial,f.completed.eventLog.slice(f.initial.eventLog.length)).actualFinalStateHash).toBe(hashState(f.completed));
  });
  it("native legal zero selection returns no cards, no extra costs, and no fabricated identities",()=>{
    const f=corpArchivesRecoveryFixture(22,false,[]);
    expect(f.completed.corp.hq).toEqual(f.opened.corp.hq);
    expect(f.completed.corp.archives).toEqual(f.opened.corp.archives);
    expect(readCorpArchivesRecoveryLocal(f.completed.eventLog.at(-1)!)).toMatchObject({phase:"completed",movedCount:0,revealedDefinitionIds:[],revealedTitles:[]});
    expect(f.completed.corp.clicks).toBe(f.opened.corp.clicks);
    expect(hashState(recoveryChoice(JSON.parse(JSON.stringify(f.opened)),[]))).toBe(hashState(f.completed));
    expect(f.completed.corp.credits).toBe(f.opened.corp.credits);
  });
  it.each([22,508,1008,1014] as const)("no eligible current source offer %s",definition=>{
    const f=corpArchivesRecoveryPosition(definition);
    for(const id of [...f.before.corp.archives]){f.before.corp.archives=f.before.corp.archives.filter(x=>x!==id);f.before.corp.hq.push(id);Object.assign(f.before.cardInstances[id]!,{zone:{side:"corp",zone:"hq"},faceup:false,rezzed:false});}
    expect(getLegalActions(f.before,"corp").some(a=>a.source===f.source&&(a.type==="play_operation"||a.type==="trigger_ability"))).toBe(false);
  });
  it.each([1008,1014] as const)("actual no-credit activation %s remains unavailable",definition=>{
    const f=corpArchivesRecoveryPosition(definition);f.before.corp.credits=0;
    expect(getLegalActions(f.before,"corp").some(a=>a.source===f.source&&a.payload?.installedArchivesRecovery===true)).toBe(false);
  });
  it("actual surcharge unaffordable operation unavailable",()=>{
    const f=corpArchivesRecoveryPosition(508,false,0,true);f.before.corp.credits=1;
    expect(getLegalActions(f.before,"corp").some(a=>a.source===f.source&&a.type==="play_operation")).toBe(false);
  });
  it("rejects stale/foreign/overbounds and altered paid binding unchanged",()=>{
    const f=corpArchivesRecoveryFixture(508,false,[0]),open=f.opened;
    const legal=getLegalActions(open,"corp").find(a=>a.type==="resolve_choice")!;
    const choice=open.pendingChoice!;
    const action={matchId:open.matchId,side:"corp" as const,actionId:legal.actionId,clientKnownStateVersion:open.stateVersion,selectedChoices:{choiceId:choice.choiceId,selectedOptionIds:[choice.options[0]!.id]}};
    const reject=(s:GameState,a:typeof action)=>{const previous=structuredClone(s),hash=hashState(s);const result=applyAction(s,a);expect(result.ok).toBe(false);expect(s).toEqual(previous);expect(result.state).toEqual(previous);expect(hashState(result.state)).toBe(hash);expect(hashState(s)).toBe(hash);for(const side of ["corp","runner"] as const)expect(getPlayerView(result.state,side)).toEqual(getPlayerView(previous,side));};
    reject(open,{...action,clientKnownStateVersion:open.stateVersion-1});
    reject(open,{...action,side:"runner" as "corp"});
    reject(open,{...action,selectedChoices:{...action.selectedChoices,choiceId:"stale-choice"}});
    for(const selection of [[],[choice.options[0]!.id,choice.options[1]!.id],[choice.options[0]!.id,choice.options[0]!.id],[`card_${f.source}`]])reject(open,{...action,selectedChoices:{...action.selectedChoices,selectedOptionIds:selection}});
    for(const mutate of [(s:GameState)=>{delete s.corpArchivesRecoveryOrigin;},(s:GameState)=>{delete s.pendingChoice!.corpArchivesRecoveryOrigin;},(s:GameState)=>{delete s.pendingChoice!.corpArchivesRecoveryChronicle;},(s:GameState)=>{s.pendingChoice!.minSelections=0;},(s:GameState)=>{s.pendingChoice!.options[0]!.value=f.source;},(s:GameState)=>{s.pendingChoice!.options.pop();},(s:GameState)=>{s.corpArchivesRecoveryOrigin!.originStateVersion--;},(s:GameState)=>{s.corpArchivesRecoveryOrigin!.sourceCardId=f.other;}]){
      const damaged=structuredClone(open);mutate(damaged);reject(damaged,action);
    }
  });
  it("rejects altered hosted origin/payment, current source zone and missing raw provenance",()=>{
    const f=corpArchivesRecoveryFixture(22,true),open=f.opened;
    const legal=getLegalActions(open,"corp").find(a=>a.type==="resolve_choice")!;
    const choice=open.pendingChoice!;
    const action={matchId:open.matchId,side:"corp" as const,actionId:legal.actionId,clientKnownStateVersion:open.stateVersion,selectedChoices:{choiceId:choice.choiceId,selectedOptionIds:[choice.options[0]!.id]}};
    const cases:{label:string;mutate:(state:GameState)=>void;malformedProjection?:true}[]=[
      {label:"missing origin",mutate:s=>{Reflect.deleteProperty(s.corpArchivesRecoveryOrigin!,"origin");}},
      {label:"hosted becomes HQ",mutate:s=>{s.corpArchivesRecoveryOrigin!.origin={kind:"hq"};}},
      {label:"payment credits",mutate:s=>{s.corpArchivesRecoveryOrigin!.paidCredits=8;}},
      {label:"payment clicks",mutate:s=>{s.corpArchivesRecoveryOrigin!.paidClicks=8;}},
      {label:"opening action",mutate:s=>{s.corpArchivesRecoveryOrigin!.openingActionId="wrong-action";}},
      {label:"source capability",mutate:s=>{s.corpArchivesRecoveryOrigin!.sourceCapability="wrong-capability";}},
      {label:"wrong phase",mutate:s=>{s.phase="runner_action_phase";}},
      {label:"missing agenda zone",mutate:s=>{Reflect.deleteProperty(s.cardInstances[f.agenda!]!,"zone");},malformedProjection:true},
      {label:"missing target instance",mutate:s=>{delete s.cardInstances[f.targets[0]!];},malformedProjection:true},
      {label:"target in wrong zone",mutate:s=>{s.cardInstances[f.targets[0]!]!.zone={side:"corp",zone:"hq"};}},
    ];
    for(const {label,mutate,malformedProjection} of cases){
      const damaged=structuredClone(open);mutate(damaged);const prior=structuredClone(damaged);
      const result=applyAction(damaged,action);expect(result.ok,label).toBe(false);expect(result.state,label).toEqual(prior);expect(damaged,label).toEqual(prior);expect(hashState(result.state),label).toBe(hashState(prior));
      for(const side of ["corp","runner"] as const){
        if(!malformedProjection){
          const expected=getPlayerView(prior,side);
          expect(getPlayerView(result.state,side),label).toEqual(expected);
          expect(getPlayerView(damaged,side),label).toEqual(expected);
        }else{
          // Malformed raw fixtures do not necessarily have representable views.
          // Compare a real projection if available; otherwise require the same
          // projection error before and after rejection, not an invented View.
          const observed=(state:GameState)=>{
            try{return {ok:true as const,view:getPlayerView(state,side)};}
            catch(error){return {ok:false as const,error:String(error)};}
          };
          const expected=observed(prior);
          expect(observed(result.state),label).toEqual(expected);
          expect(observed(damaged),label).toEqual(expected);
          if(!expected.ok)console.info(`Malformed fixture projection unavailable (${label}, ${side}): ${expected.error}`);
        }
      }
    }
  });
  it("private choice twins do not disclose the selected private archive identity",()=>{
    const a=corpArchivesRecoveryFixture(508,false,[0]),b=corpArchivesRecoveryFixture(508,false,[1]);
    const visible=(f:typeof a)=>getPlayerView(f.completed,"runner").publicEvents.at(-1)!.publicPayload;
    expect(visible(a)).toEqual(visible(b));
    expect(a.completed.corp.hq[0]).not.toBe(b.completed.corp.hq[0]);
  });
  it("new activation opens a fresh binding, never merges two paid uses",()=>{
    const f=corpArchivesRecoveryFixture(1008);
    const offer=getLegalActions(f.completed,"corp").find(a=>a.source===f.source&&a.payload?.installedArchivesRecovery)!;
    const open=recoveryApply(f.completed,offer.actionId);
    const second=recoveryChoice(open,[f.targets[1]!]);
    const a=f.opened.eventLog.at(-1)!.publicPayload.corpArchivesRecoveryLocal!,b=open.eventLog.at(-1)!.publicPayload.corpArchivesRecoveryLocal!;
    expect(b.originStateVersion).toBe(a.originStateVersion+2);
    expect(second.corp.hq.slice(0,2)).toEqual([f.targets[1],f.targets[0]]);
    expect(f.before.corp.credits-second.corp.credits).toBe(2);
  });
  it("a synthetic unrelated Runner Grip Return Local cannot veto actual Archives opening facts",()=>{
    const f=corpArchivesRecoveryFixture(1008),event=structuredClone(getPlayerView(f.opened,"corp").publicEvents.at(-1)!);
    Object.assign(event.publicPayload,{runnerGripReturnLocal:{receipt:{paidCredits:999,paidClicks:999}}});
    const expected={sourceDefinitionId:1008,paidCredits:1,paidClicks:1,actionUse:{clicks:1,start:1,end:1},payment:{credits:1,clicks:1}};
    expect(readCorpArchivesRecoveryIndependentFacts(event)).toEqual(expected);
    expect(readCorpArchivesRecoveryReceipt(event,event.publicPayload.chronicleParts![0]!)).toMatchObject({phase:"opened",paidCredits:1,paidClicks:1});
  });
  it("synthetic supplemental outcome on an actual paid opening never substitutes net balance for payment",()=>{
    const f=corpArchivesRecoveryFixture(1008),event=structuredClone(f.opened.eventLog.at(-1)!);
    expect(event.publicPayload.normalCreditsSpent).toBe(1);
    // Controlled synthetic counterproof: same action also has an independent +1 credit.
    Object.assign(event.publicPayload,{creditChanges:[]});
    expect(readCorpArchivesRecoveryIndependentFacts(event).payment).toEqual({credits:1,clicks:1});
    expect(readCorpArchivesRecoveryLocal(event)).toMatchObject({phase:"opened",paidCredits:1,paidClicks:1});
  });
  it("activation has no generic cardDefinitionId even if a forged alias equals its source",()=>{
    const f=corpArchivesRecoveryFixture(1008),event=structuredClone(f.opened.eventLog.at(-1)!);
    expect(event.publicPayload.cardDefinitionId).toBeUndefined();
    Object.assign(event.publicPayload,{cardDefinitionId:1008});
    expect(readCorpArchivesRecoveryLocal(event)).toBeUndefined();
    expect(readCorpArchivesRecoveryIndependentFacts(event).payment).toEqual({credits:1,clicks:1});
    for(const alias of [{choiceKind:"select_cards"},{eligibleCount:2}]){
      const mutated=structuredClone(f.opened.eventLog.at(-1)!);Object.assign(mutated.publicPayload,alias);
      expect(readCorpArchivesRecoveryLocal(mutated)).toBeUndefined();
      expect(readCorpArchivesRecoveryIndependentFacts(mutated).payment).toEqual({credits:1,clicks:1});
    }
  });
  it("real private recovery source co-mutation cannot publish a private candidate as source",()=>{
    const f=corpArchivesRecoveryFixture(508,false,[1]);
    const hiddenDefinition=f.selectedDefinitions[0]!;
    for(const state of [f.opened,f.completed]){
      const event=structuredClone(state.eventLog.at(-1)!);
      const p=event.publicPayload,originalPart=p.chronicleParts!.find(part=>part.receipt.kind==="corpArchivesRecovery")!;
      const actual=readCorpArchivesRecoveryIndependentFacts(event);
      expect(actual.sourceDefinitionId).toBe(508);
      const duplicate=structuredClone(event);Object.assign(duplicate.publicPayload,{chronicleParts:[originalPart,originalPart]});
      expect(readCorpArchivesRecoveryIndependentFacts(duplicate).sourceDefinitionId).toBe(508);
      const missing=structuredClone(event);Reflect.deleteProperty(missing.publicPayload,"chronicleParts");
      expect(readCorpArchivesRecoveryIndependentFacts(missing).sourceDefinitionId).toBe(508);
      Object.assign(p,{sourceDefinitionId:hiddenDefinition,targets:{...p.targets,sourceDefinitionId:hiddenDefinition}});
      Object.assign(p.corpArchivesRecoveryLocal!,{sourceDefinitionId:hiddenDefinition});
      if(state===f.opened)Object.assign(p,{cardDefinitionId:hiddenDefinition,targets:{...p.targets,...(p.targets?.cardDefinitionId!==undefined?{cardDefinitionId:hiddenDefinition}:{})}});
      expect(readCorpArchivesRecoveryLocal(event)).toBeUndefined();
      const rejected=readCorpArchivesRecoveryIndependentFacts(event);
      expect(rejected.sourceDefinitionId).toBeUndefined();
      expect(rejected.payment).toEqual(actual.payment);
      expect(rejected.actionUse).toEqual(actual.actionUse);
      expect(rejected.movement).toEqual(actual.movement);
    }
  });
  it("real paid opening separates actual credit, clicks and ordinal evidence under disputed aliases",()=>{
    const f=corpArchivesRecoveryFixture(1008),event=f.opened.eventLog.at(-1)!;
    const valid=readCorpArchivesRecoveryIndependentFacts(event);
    expect(valid).toMatchObject({paidCredits:1,paidClicks:1,payment:{credits:1,clicks:1},actionUse:{clicks:1,start:1,end:1}});
    const wrongCredits=structuredClone(event);
    Object.assign(wrongCredits.publicPayload,{normalCreditsSpent:9});
    expect(readCorpArchivesRecoveryLocal(wrongCredits)).toBeUndefined();
    expect(readCorpArchivesRecoveryIndependentFacts(wrongCredits)).toMatchObject({paidClicks:1,actionUse:{clicks:1,start:1,end:1}});
    expect(readCorpArchivesRecoveryIndependentFacts(wrongCredits).paidCredits).toBeUndefined();
    Object.assign(wrongCredits.publicPayload.corpArchivesRecoveryLocal!.receipt,{paidCredits:9});
    expect(readCorpArchivesRecoveryIndependentFacts(wrongCredits).paidCredits).toBeUndefined();
    const wrongClicks=structuredClone(event);
    Object.assign(wrongClicks.publicPayload,{actionCostClicks:9,turnActionOrdinalEnd:9});
    expect(readCorpArchivesRecoveryIndependentFacts(wrongClicks).paidClicks).toBeUndefined();
    Object.assign(wrongClicks.publicPayload.corpArchivesRecoveryLocal!.receipt,{paidClicks:9});
    const rejected=readCorpArchivesRecoveryIndependentFacts(wrongClicks);
    expect(readCorpArchivesRecoveryLocal(wrongClicks)).toBeUndefined();
    expect(rejected).toMatchObject({paidCredits:1});
    expect(rejected.paidClicks).toBeUndefined();expect(rejected.actionUse).toBeUndefined();expect(rejected.payment).toBeUndefined();
    for(const aliases of [{turnActionOrdinalEnd:9},{amounts:{...event.publicPayload.amounts,turnActionOrdinalStart:1}},{targets:{...event.publicPayload.targets,turnActionOrdinalEnd:1}}]){
      const damaged=structuredClone(event);Object.assign(damaged.publicPayload,aliases);
      expect(readCorpArchivesRecoveryLocal(damaged)).toBeUndefined();
      expect(readCorpArchivesRecoveryIndependentFacts(damaged).actionUse).toBeUndefined();
      expect(readCorpArchivesRecoveryIndependentFacts(damaged).payment).toEqual(valid.payment);
    }
    const completed=structuredClone(f.completed.eventLog.at(-1)!);
    Object.assign(completed.publicPayload,{turnActionOrdinalStart:1,turnActionOrdinalEnd:1});
    expect(readCorpArchivesRecoveryLocal(completed)).toBeUndefined();
    expect(readCorpArchivesRecoveryIndependentFacts(completed).movement?.movedCount).toBe(1);
  });
  it("rejects a raw private operation host alias even when matching the actual agenda",()=>{
    const f=corpArchivesRecoveryFixture(22,true),event=f.opened.eventLog.at(-1)!;
    expect(event.publicPayload.corpOperationHostId).toBeUndefined();
    for(const section of [undefined,"targets","amounts"] as const){
      const mutated=structuredClone(event),p=mutated.publicPayload;
      if(section)Object.assign(p,{[section]:{...p[section],corpOperationHostId:f.agenda}});
      else Object.assign(p,{corpOperationHostId:f.agenda});
      expect(readCorpArchivesRecoveryLocal(mutated)).toBeUndefined();
      expect(readCorpArchivesRecoveryIndependentFacts(mutated).payment).toEqual({credits:0,clicks:2});
    }
  });
  it("rejects equal but non-emitted nested receipt aliases, retains unrelated valid facts",()=>{
    const f=corpArchivesRecoveryFixture(22),event=f.completed.eventLog.at(-1)!;
    for(const [section,key] of [["amounts","movedCount"],["targets","archivesRevealDefinitionIds"]] as const){
      const damaged=structuredClone(event),p=damaged.publicPayload;
      Object.assign(p,{[section]:{...p[section],[key]:p[key]}});
      expect(readCorpArchivesRecoveryLocal(damaged)).toBeUndefined();
      if(key!=="movedCount")expect(readCorpArchivesRecoveryIndependentFacts(damaged).movement).toEqual({movedCount:2});
    }
  });
  it("corrupted phase aliases and parts do not substitute for independent payment or private movement",()=>{
    const f=corpArchivesRecoveryFixture(508,false,[0]);const a=f.opened.eventLog.at(-1)!,b=f.completed.eventLog.at(-1)!;
    const damage=structuredClone(a);Object.assign(damage.publicPayload,{corpArchivesRecoveryPhase:"completed"});
    expect(readCorpArchivesRecoveryLocal(damage)).toBeUndefined();
    expect(readCorpArchivesRecoveryIndependentFacts(damage).payment).toEqual({credits:0,clicks:1});
    const privateDamage=structuredClone(b),p=privateDamage.publicPayload;
    Object.assign(p.corpArchivesRecoveryLocal!.receipt,{revealedDefinitionIds:[596],revealedTitles:["secret"]});
    Object.assign(p,{archivesRevealCount:1,archivesRevealDefinitionIds:"596",archivesRevealTitles:"secret"});
    expect(readCorpArchivesRecoveryLocal(privateDamage)).toBeUndefined();
    expect(readCorpArchivesRecoveryIndependentFacts(privateDamage).movement).toEqual({movedCount:1});
    Object.assign(p.corpArchivesRecoveryLocal!.receipt,{profile:{mode:"operation",filter:"ice",selection:"any",revealToRunner:true}});
    Object.assign(p,{corpArchivesRecoveryReveal:true});
    expect(readCorpArchivesRecoveryLocal(privateDamage)).toBeUndefined();
    expect(readCorpArchivesRecoveryIndependentFacts(privateDamage).movement).toEqual({movedCount:1});

  });
});
