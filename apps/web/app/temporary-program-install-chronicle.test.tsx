import {listPublicCardViews} from '@netgrid/cards/server';
import {getPlayerView,replayEvents,hashState} from '@netgrid/engine';
import {publicEventIdentity,type GameState,type PublicGameEvent} from '@netgrid/shared';
import {createTranslator} from 'use-intl/core';
import {IntlProvider} from 'use-intl/react';
import {renderToStaticMarkup} from 'react-dom/server';
import {parseFragment,type DefaultTreeAdapterTypes} from 'parse5';
import {expect,it} from 'vitest';
import {temporaryProgramInstall,installOnHost,endTemporaryTurn,temporaryProgramDeparture} from '../../../packages/engine/src/test-fixtures/temporary-program-install';
import {apply,applyChoice} from '../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures';
import {ChroniclePanel} from '../features/chronicle/ChroniclePanel';
import {chronicleDeliveries} from '../features/chronicle/model/chronicle-deliveries';
import {chronicleSequencePresentation} from '../features/chronicle/model/sequence-presentation';
import {formatChronicleResultList} from '../features/chronicle/model/result-list';
import {formatChronicleEvent} from '../features/chronicle/model/event';
import {formatChronicleEffectItems} from '../features/chronicle/model/effects';
import {publicChronicleCardDefinitionIds} from '../features/chronicle/chronicle-public-card-ids';
import type {ChronicleTranslate} from '../features/chronicle/model/types';
import {markupAttributes,markupElementTexts} from '../test-utils/markup';
import {projectEngineEventToPublicEvent} from '../../server/src/event-projection';
import {spectatorEvent} from '../../server/src/spectator-view';
import de from '../messages/de.json';import en from '../messages/en.json';import fr from '../messages/fr.json';
const messages={de,en,fr},sides=['runner','corp','observer'] as const,modes=['simple','medium','full'] as const;
type Locale=keyof typeof messages;type Side=typeof sides[number];type Row={key:string,text:string,cardDefinitionIds:number[],pending?:true};type D={event:PublicGameEvent,code:'invalid_part'|'invalid_receipt'|'duplicate_receipt'|'step_gap'|'missing_start'};type L={title:string,rows:Row[],ordinal?:number};
const row=(key:string,text:string,ids:number[]=[],pending=false):Row=>({key,text,cardDefinitionIds:ids,...(pending&&{pending:true})});
function badges(html:string):string[]{const walk=(nodes:DefaultTreeAdapterTypes.ChildNode[]):string[]=>nodes.flatMap(node=>{if(!('tagName' in node))return [];const attr=(name:string)=>node.attrs.find(a=>a.name===name)?.value;return [...(attr('role')==='img'&&attr('tabindex')==='0'?[attr('aria-label')??'<unlabelled>']:[]),...walk(node.childNodes)];});return walk(parseFragment(html).childNodes);}
function project(state:GameState,initial:GameState,side:Side){return (side==='observer'?state.eventLog.map(e=>spectatorEvent(projectEngineEventToPublicEvent(e))):getPlayerView(state,side).publicEvents).filter(e=>e.stateVersionAfter>initial.stateVersion);}
function replay(initial:GameState,state:GameState){const r=replayEvents(initial,state.eventLog.slice(initial.eventLog.length));expect(r.ok).toBe(true);expect(r.actualFinalStateHash).toBe(hashState(state));return r.state;}
function ui(locale:Locale){
 const t=createTranslator({locale,messages:messages[locale],namespace:'Chronicle',onError:error=>{throw error;}}) as unknown as ChronicleTranslate;
 const cards=Object.fromEntries(listPublicCardViews().map(card=>[card.cardDefinitionId,{title:card.localizations?.[locale]?.title??card.title}]));const card=(id:number)=>cards[id]!.title;
 const badge=(n:number)=>t('actionUse.single',{start:n});const action=(n:number)=>({label:String(n),title:badge(n),clicks:1,start:n,end:n});
 const head=t('resultList.played',{source:card(322)}),source=t('resultList.source',{source:card(322)}),returnHead=t('resultList.temporaryReturnTitle');
 const paid=row('temporary:paid',t('resultList.paid',{amount:3}));
 const progress=(phase:'source'|'selection'|'memory')=>row('temporary:progress',t(phase==='source'?'resultList.temporarySource':phase==='selection'?'resultList.temporarySelection':'resultList.directMemory'),[],true);
 const install=(zone:'stack'|'heap',id=213,mu:number[]=[])=>[...(mu.length?[row('temporary:muTrash',t('details.muTrashed',{count:mu.length,cards:mu.map(card).join(', ')}),mu)]:[]),...(zone==='stack'?[row('temporary:revealed',t('details.programStackReveal',{program:card(id)}),[id])]:[]),row('temporary:installed',t('resultList.temporaryInstalled',{program:card(id),origin:t(zone==='stack'?'details.temporaryInstallFromStack':'details.temporaryInstallFromHeap')}),[id]),row('temporary:shuffle',t('details.searchShuffled')),row('temporary:laterReturn',t('details.returnsAtTurnEnd'))];
 const returned=(id=213,guests:number[]=[],index=0)=>[row(`temporary:return:${index}`,t('resultList.temporaryReturned',{source:card(322),program:card(id)}),[322,id]),...(guests.length?[row(`temporary:hostTrash:${index}`,t('details.hostedProgramsTrashed',{count:guests.length,cards:guests.map(card).join(', ')}),guests)]:[])];
 const render=(events:PublicGameEvent[],side:Side,detailMode:typeof modes[number])=>renderToStaticMarkup(<IntlProvider locale={locale} messages={messages[locale]} timeZone='UTC'><ChroniclePanel events={events} side={side} cardDetailsById={{}} cardPresentationsById={cards} displayMode='text-card' detailMode={detailMode} cardLanguage={locale} onFocusCard={()=>{}} /></IntlProvider>);
 const diagText=(d:D)=>t(d.code==='step_gap'?'panel.sequenceGap':d.code==='missing_start'?'panel.sequenceStartMissing':'panel.sequenceInvalid',{eventId:d.event.eventId});
 function structured(events:PublicGameEvent[],expected:L[],diags:D[]=[]){const p=chronicleSequencePresentation(events,cards,locale);expect(p.diagnostics).toEqual(diags.map(d=>({...publicEventIdentity(d.event),code:d.code})));expect([...p.resultLists.listsByAnchor.values()].flat().map(g=>{const item=formatChronicleResultList(g,cards,t);return {title:item.title,rows:item.resultLines??[],actionUse:item.actionUse};})).toEqual(expected.map(l=>({title:l.title,rows:l.rows,actionUse:l.ordinal===undefined?undefined:action(l.ordinal)})));}
 function panel(events:PublicGameEvent[],side:Side,rows:Row[],heads:string[],ordinals:number[],diags:D[]=[],replayed?:PublicGameEvent[],history?:'conflicting_delivery'|'ambiguous_history'){for(const mode of modes){const html=render(events,side,mode);expect(markupElementTexts(html,'li',undefined,true)).toEqual(rows.map(r=>r.text));expect(markupElementTexts(html,'strong',undefined,true)).toEqual(heads);expect(badges(html)).toEqual(ordinals.map(badge));expect(markupAttributes(html,'p','data-chronicle-diagnostic')).toEqual(diags.map(d=>d.code));for(const d of diags)expect(markupElementTexts(html,'p',{name:'data-chronicle-diagnostic',value:d.code},true)).toEqual(diags.filter(x=>x.code===d.code).map(diagText));expect(markupAttributes(html,'article','data-chronicle-diagnostic')).toEqual([]);expect(markupAttributes(html,'li','data-chronicle-diagnostic')).toEqual([]);expect(markupAttributes(html,'p','data-chronicle-error')).toEqual(history?[history]:[]);if(history)expect(markupElementTexts(html,'p',{name:'data-chronicle-error',value:history},true)).toEqual([t('panel.historyConflict')]);if(replayed)expect(render(replayed,side,mode)).toBe(html);}}
 const direct=(e:PublicGameEvent,side:Side,expected:L,diagnostic?:string)=>{const item=formatChronicleEvent(e,side,{translate:t,cardPresentationsById:cards,actionUse:action(9)});expect(item.title).toBe(expected.title);expect(item.resultLines??[]).toEqual(expected.rows);expect(item.diagnostic).toBe(diagnostic);expect(item.actionUse).toEqual(expected.ordinal===undefined?undefined:action(expected.ordinal));};
 return {t,cards,card,head,source,returnHead,paid,progress,install,returned,structured,panel,direct,render};
}
it.each(['de','en','fr'] as const)('temporary program: real native phases, all localizations/sides/modes, full rows and replay (%s)',locale=>{
 const u=ui(locale);
 for(const [zone,grant,mu] of [['stack',false,false],['heap',false,false],['stack',true,true],['heap',true,true]] as const){
  const f=temporaryProgramInstall(zone,213,grant,mu);
  const stages:readonly (readonly ['source'|'selection'|'memory'|'installed',GameState])[]=[['source',f.played],['selection',f.chosen],...(mu?[['memory',f.selected] as const]:[]),['installed',f.installed]];
  expect(f.before.runner.credits-f.installed.runner.credits).toBe(3);expect(f.before.runner.clicks-f.installed.runner.clicks).toBe(1);
  const actualMu=mu?[597]:[];
  const grantText=grant?u.t('details.heapTopPrepPlayedAndRemoved',{source:u.card(1300)}):undefined;
  for(const [phase,state] of stages){const r=replay(f.before,state);const local=phase==='installed'?u.install(zone,213,actualMu):phase==='source'?[u.paid,u.progress('source')]:[u.progress(phase)];const all=phase==='source'?local:[u.paid,...local];
   for(const side of sides){const es=project(state,f.before,side),rs=project(r,f.before,side);expect(es).toEqual(rs);expect(es.map(e=>e.publicPayload.temporaryProgramInstallPhase)).toEqual(stages.slice(0,stages.findIndex(s=>s[0]===phase)+1).map(s=>s[0]));u.structured(es,[{title:u.head,rows:all,ordinal:1}]);u.panel(es,side,all,[...(grantText?[grantText]:[]),u.head],[1],[],rs);
    u.direct(es.at(-1)!,side,{title:phase==='source'?u.head:u.source,rows:[...local,...(phase==='source'&&grantText?[row('stackReveal:local',grantText,[322])]:[])],...(phase==='source'?{ordinal:1}:{})});
   }
  }
  const hosted=installOnHost(f.installed,f.guest,f.target);const end=endTemporaryTurn(hosted);const rr=replay(f.before,end);
  for(const side of sides){const es=project(end,hosted,side);const re=project(rr,hosted,side);expect(es).toEqual(re);expect(es.map(e=>e.publicPayload.temporaryProgramInstallPhase)).toEqual(['returned']);const rows=u.returned(213,[591]);u.structured(es,[{title:u.returnHead,rows}]);u.panel(es,side,rows,[u.returnHead],[],[],re);u.direct(es[0]!,side,{title:u.returnHead,rows});}
 }
 const f=temporaryProgramInstall('stack',213,false,false,true);const second=apply(f.installed,'runner',a=>a.type==='play_event'&&a.payload?.cardId===f.otherPreview);const chosen=applyChoice(second,'runner','source_stack');const target=chosen.pendingChoice!.options.find(o=>typeof o.value==='string'&&chosen.cardInstances[o.value]?.definitionId===597&&o.selectable!==false)!;const installed=applyChoice(chosen,'runner',target.id);const r=replay(f.before,installed);
 for(const side of sides){const es=project(installed,f.before,side),rs=project(r,f.before,side);const first=[u.paid,...u.install('stack')],secondRows=[u.paid,...u.install('stack',597)];u.structured(es,[{title:u.head,rows:first,ordinal:1},{title:u.head,rows:secondRows,ordinal:2}]);u.panel(es,side,[...secondRows,...first],[u.head,u.head],[2,1],[],rs);}
},60_000);
const mutate=(e:PublicGameEvent,changes:Partial<PublicGameEvent['publicPayload']>)=>({...e,publicPayload:{...e.publicPayload,...changes}});
const ownPart=(e:PublicGameEvent)=>e.publicPayload.chronicleParts!.find(p=>p.receipt.kind==='temporaryProgramInstall')!;
it.each(['de','en','fr'] as const)('temporary program: bad primary, independently proven facts, cuts and deliveries (%s)',locale=>{
 const u=ui(locale),f=temporaryProgramInstall('stack',213,false,true),hosted=installOnHost(f.installed,f.guest,f.target),end=endTemporaryTurn(hosted);
 for(const side of sides){const es=project(f.installed,f.before,side),[opening,selection,memory,final]=es as [PublicGameEvent,PublicGameEvent,PublicGameEvent,PublicGameEvent];const ret=project(end,hosted,side)[0]!;
  const local=u.install('stack',213,[597]),full=[u.paid,...local];const subject=u.t(side==='runner'?'actor.you':'actor.runner');const choiceHead=u.t('event.choiceResolved',{subject}),playedHead=u.t('event.cardPlayed',{subject,card:u.card(322)}),endedHead=u.t('event.turnEnded',{subject});
  function broken(e:PublicGameEvent,codes:D['code'][],rows:Row[],heads:string[],ordinal?:number){const diags=codes.map(code=>({event:e,code}));u.direct(e,side,{title:u.t('panel.sequenceInvalid',{eventId:e.eventId}),rows,...(ordinal!==undefined&&{ordinal})},'temporary-program-install-invalid');u.structured([e],[],diags);u.panel([e],side,rows,heads,ordinal===undefined?[]:[ordinal],diags);}
  broken(mutate(opening,{chronicleParts:[]}),['invalid_part'],[u.paid],[playedHead],1);
  const leaked=mutate(opening,{publicRevealDefinitionId:597});broken(leaked,['invalid_receipt'],[u.paid],[playedHead],1);for(const mode of modes)expect(u.render([leaked],side,mode)).not.toContain(u.card(597));
  const wrongSource=mutate(opening,{sourceDefinitionId:597});broken(wrongSource,['invalid_receipt'],[u.paid],[playedHead],1);expect(publicChronicleCardDefinitionIds(wrongSource)).toContain(322);expect(publicChronicleCardDefinitionIds(wrongSource)).not.toContain(597);for(const mode of modes)expect(u.render([wrongSource],side,mode)).not.toContain(u.card(597));
  for(const premature of [mutate(selection,{cardDefinitionId:597}),mutate(selection,{targets:{...selection.publicPayload.targets,publicRevealDefinitionId:597}}),mutate(selection,{targets:{...selection.publicPayload.targets,hiddenZoneAction:'p3_38_stack_or_trash_program_install'}})]){broken(premature,['invalid_receipt'],[],[]);expect(publicChronicleCardDefinitionIds(premature)).not.toContain(597);for(const mode of modes)expect(u.render([premature],side,mode)).not.toContain(u.card(597));}
  for(const [e,rows] of [[mutate(final,{chronicleParts:[]}),local],[mutate(final,{temporaryProgramInstallPhase:'memory'}),local],[mutate(final,{sourceDefinitionId:597}),local],[mutate(final,{installedProgramDefinitionId:597}),[local[0]!]], [mutate(final,{targets:{...final.publicPayload.targets,trashedCardDefinitionIds:'213'}}),u.install('stack')]] as const)broken(e,e.publicPayload.chronicleParts?.length?['invalid_receipt']:['invalid_part'],[...rows],[choiceHead]);
  const part=ownPart(final);if(part.receipt.kind!=='temporaryProgramInstall'||part.receipt.phase!=='installed')throw Error('real installed receipt required');
  broken(mutate(final,{chronicleParts:[{...part,receipt:{...part.receipt,definitionId:597}}]}),['invalid_receipt'],local,[choiceHead]);
  broken(mutate(final,{chronicleParts:[part,part]}),['duplicate_receipt','invalid_receipt'],local,[choiceHead]);
  const localReturn=row('temporary:return:local:0',u.t('resultList.temporaryReturnedLocal',{program:u.card(213)}),[213]);
  const localGuest=row('temporary:hostTrash:local',u.t('details.hostedProgramsTrashed',{count:1,cards:u.card(591)}),[591]);
  broken(mutate(ret,{chronicleParts:[]}),['invalid_part'],[localReturn,localGuest],[endedHead]);
  broken(mutate(ret,{returnedCardDefinitionIds:'597'}),['invalid_receipt'],[localGuest],[endedHead]);
  broken(mutate(ret,{trashedCardDefinitionIds:'597'}),['invalid_receipt'],[localReturn],[endedHead]);
  for(const [e,rows] of [[selection,[u.progress('selection')]],[memory,[u.progress('memory')]],[final,local]] as const){u.direct(e,side,{title:u.source,rows:[...rows]});const ds:D[]=[{event:e,code:'missing_start'}];u.structured([e],[{title:u.source,rows:[...rows]}],ds);u.panel([e],side,[...rows],[u.source],[],ds);}
  const ds:D[]=[{event:opening,code:'step_gap'}];u.structured([opening,final],[{title:u.head,rows:[u.paid,u.progress('source')],ordinal:1},{title:u.source,rows:local}],ds);u.panel([opening,final],side,[...local,u.paid,u.progress('source')],[u.source,u.head],[1],ds);
  u.structured(es,[{title:u.head,rows:full,ordinal:1}]);u.panel(es,side,full,[u.head],[1]);
  const repeated=chronicleDeliveries([...es,final]);expect('events' in repeated?repeated.events:undefined).toEqual(es);u.panel([...es,final],side,full,[u.head],[1]);
  const conflict=mutate(final,{temporaryProgramInstallPhase:'memory'});expect(chronicleDeliveries([...es,conflict]).diagnostic).toEqual({...publicEventIdentity(conflict),code:'conflicting_delivery'});u.panel([...es,conflict],side,[],[],[],[],undefined,'conflicting_delivery');
  const ambiguous={...final,historyRevision:(final.historyRevision??0)+1};expect(chronicleDeliveries([...es,ambiguous]).diagnostic).toEqual({...publicEventIdentity(ambiguous),code:'ambiguous_history'});u.panel([...es,ambiguous],side,[],[],[],[],undefined,'ambiguous_history');
  const revised=es.map((e,i)=>i===0?e:{...e,historyRevision:1});u.structured(revised,[{title:u.head,rows:full,ordinal:1}]);u.panel(revised,side,full,[u.head],[1]);
  // Synthetic independent public effects: each actual effect id remains a separate observation.
  const effects=[0,1].map(effectId=>({effectId,kind:'add_hosted_credits' as const,side:'runner' as const,visibility:'public' as const,sourceDefinitionId:223,amount:3,reason:'synthetic independent'}));const valid=mutate(final,{resolvedEffects:effects}),damaged=mutate(final,{chronicleParts:[],resolvedEffects:effects});const effectTitle=locale==='de'?'3 Credits auf '+u.card(223)+' gelegt.':locale==='en'?'Added 3 credits to '+u.card(223)+'.':'3 crédits placés sur '+u.card(223)+'.';
  for(const [input,event,suppressed] of [[[opening,selection,memory,valid],valid,true],[[damaged],damaged,false]] as const){const p=chronicleSequencePresentation(input,u.cards,locale).present(event);expect(p.publicPayload.resolvedEffects).toEqual(effects);expect(formatChronicleEffectItems(p,side,u.cards,u.t,{eventItemSuppressed:suppressed,omitTurnActorPrefix:true}).map(item=>({title:item.title,cardDefinitionId:item.cardDefinitionId}))).toEqual([0,1].map(()=>({title:effectTitle,cardDefinitionId:223})));}
  broken(damaged,['invalid_part'],local,[effectTitle,effectTitle,choiceHead]);u.structured([opening,selection,memory,valid],[{title:u.head,rows:full,ordinal:1}]);u.panel([opening,selection,memory,valid],side,full,[effectTitle,effectTitle,u.head],[1]);
  // Controlled damage to the real install's reveal mirrors. The independent
  // MU receipt and both equal effects survive; no unproved install remains.
  const mirrors=mutate(valid,{targets:{...valid.publicPayload.targets,publicRevealDefinitionId:1033},
    amounts:{...valid.publicPayload.amounts,publicRevealDefinitionId:596}});
  const untouched=structuredClone(mirrors);
  const presented=chronicleSequencePresentation([mirrors],u.cards,locale).present(mirrors);
  expect(presented.publicPayload).not.toHaveProperty('publicRevealDefinitionId');
  expect(presented.publicPayload.targets).not.toHaveProperty('publicRevealDefinitionId');
  expect(presented.publicPayload.amounts).not.toHaveProperty('publicRevealDefinitionId');
  expect(presented.publicPayload.resolvedEffects).toEqual(effects);
  expect(formatChronicleEffectItems(presented,side,u.cards,u.t,{eventItemSuppressed:false,omitTurnActorPrefix:true}).map(item=>({title:item.title,cardDefinitionId:item.cardDefinitionId}))).toEqual([0,1].map(()=>({title:effectTitle,cardDefinitionId:223})));
  broken(mirrors,['invalid_receipt'],[local[0]!],[effectTitle,effectTitle,choiceHead]);
  expect(publicChronicleCardDefinitionIds(mirrors)).not.toContain(1033);
  expect(publicChronicleCardDefinitionIds(mirrors)).not.toContain(596);
  expect(mirrors).toEqual(untouched);
 }
},60_000);

it.each(['de','en','fr'] as const)('temporary program: grouped actual returns preserve identity only with matching primary (%s)',locale=>{
 const u=ui(locale),f=temporaryProgramInstall('stack',213,false,false,true);
 const second=apply(f.installed,'runner',a=>a.type==='play_event'&&a.payload?.cardId===f.otherPreview);
 const chosen=applyChoice(second,'runner','source_stack');
 const option=chosen.pendingChoice!.options.find(o=>typeof o.value==='string'&&chosen.cardInstances[o.value]?.definitionId===597&&o.selectable!==false)!;
 const installed=applyChoice(chosen,'runner',option.id),hosted=installOnHost(installed,f.guest,f.target),end=endTemporaryTurn(hosted),replayed=replay(f.before,end);
 for(const side of sides){
  const es=project(end,hosted,side),rs=project(replayed,hosted,side);expect(es).toEqual(rs);expect(es).toHaveLength(1);
  const event=es[0]!,local=event.publicPayload.temporaryProgramInstallLocal!;
  if(local.receipt.phase!=='returned')throw Error('real return required');
  const rows=[...u.returned(213,[591],0),...u.returned(597,[],1)];
  u.structured(es,[{title:u.returnHead,rows}]);u.panel(es,side,rows,[u.returnHead],[],[],rs);
  const returnFacts=[row('temporary:return:local:0',u.t('resultList.temporaryReturnedLocal',{program:u.card(213)}),[213]),row('temporary:return:local:1',u.t('resultList.temporaryReturnedLocal',{program:u.card(597)}),[597]),row('temporary:hostTrash:local',u.t('details.hostedProgramsTrashed',{count:1,cards:u.card(591)}),[591])];
  const changedSource=local.receipt.results.map((r,i)=>i===1?{...r,sourceDefinitionId:597}:r);
  const changedAssociation=local.receipt.results.map((r,i)=>({...r,trashedDefinitionIds:i===1?[591]:[]}));
  for(const results of [changedSource,changedAssociation]){
   const damaged=mutate(event,{temporaryProgramInstallLocal:{...local,receipt:{...local.receipt,results}}});
   const diagnostics:D[]=[{event:damaged,code:'invalid_receipt'}];
   u.structured([damaged],[],diagnostics);
   u.direct(damaged,side,{title:u.t('panel.sequenceInvalid',{eventId:damaged.eventId}),rows:returnFacts},'temporary-program-install-invalid');
   const subject=u.t(side==='runner'?'actor.you':'actor.runner');u.panel([damaged],side,returnFacts,[u.t('event.turnEnded',{subject})],[],diagnostics);
  }
 }
},60_000);

it.each(['de','en','fr'] as const)('temporary program: concealed actual twins and nested hosted returns (%s)',locale=>{
 const u=ui(locale),f=temporaryProgramInstall('stack',213,false,true);
 const alternate=f.chosen.pendingChoice!.options.find(o=>o.selectable!==false&&f.chosen.cardInstances[o.value as string]?.definitionId===591)!;
 const twin=applyChoice(f.chosen,'runner',alternate.id),other=applyChoice(twin,'runner',`card_${f.installedBefore[0]}`),r=replay(f.before,other);
 for(const side of sides){
  const a=project(f.selected,f.before,side),b=project(twin,f.before,side);
  expect(a).toEqual(b);
  const progress=[u.paid,u.progress('memory')];u.structured(b,[{title:u.head,rows:progress,ordinal:1}]);u.panel(b,side,progress,[u.head],[1],[],a);
  const actual=project(other,f.before,side),rs=project(r,f.before,side),results=[u.paid,...u.install('stack',591,[597])];
  expect(actual).toEqual(rs);u.structured(actual,[{title:u.head,rows:results,ordinal:1}]);u.panel(actual,side,results,[u.head],[1],[],rs);
 }
 const nestedFixture=temporaryProgramInstall('stack'),host=installOnHost(nestedFixture.installed,nestedFixture.secondHost,nestedFixture.target),nested=installOnHost(host,nestedFixture.guest,nestedFixture.secondHost),end=endTemporaryTurn(nested),rr=replay(nestedFixture.before,end);
 for(const side of sides){const es=project(end,nested,side),rs=project(rr,nested,side),rows=u.returned(213,[591,213]);expect(es).toEqual(rs);u.structured(es,[{title:u.returnHead,rows}]);u.panel(es,side,rows,[u.returnHead],[],[],rs);}
},60_000);


// N1: the eight exact independently collected nested actor/action mutations
// run at their actual native phases; the ninth is the actual Heap-only alias.
// Independent native payment/install/MU remain visible, never a forged title.
it.each(['de','en','fr'] as const)('temporary program: N1 exact actor/action and Heap alias mirrors, independent coordinates and payment (%s)',locale=>{
 const u=ui(locale),f=temporaryProgramInstall('heap',213,false,true);
 for(const side of sides){
  const [opening,selection,memory,installed]=project(f.installed,f.before,side) as [PublicGameEvent,PublicGameEvent,PublicGameEvent,PublicGameEvent];
  const subject=u.t(side==='runner'?'actor.you':'actor.runner'),played=u.t('event.cardPlayed',{subject,card:u.card(322)}),choice=u.t('event.choiceResolved',{subject});
  const facts=u.install('heap',213,[597]);
  const broken=(e:PublicGameEvent,rows:Row[],heads:string[],ordinal?:number)=>{
   const diags:D[]=[{event:e,code:'invalid_receipt'}];u.structured([e],[],diags);
   u.direct(e,side,{title:u.t('panel.sequenceInvalid',{eventId:e.eventId}),rows,...(ordinal!==undefined&&{ordinal})},'temporary-program-install-invalid');
   u.panel([e],side,rows,heads,ordinal===undefined?[]:[ordinal],diags);
  };
  for(const [e,rows,heads,ordinal] of [[opening,[u.paid],[played],1],[selection,[],[],undefined],[memory,[],[],undefined],[installed,facts,[choice],undefined]] as const){
   for(const [field,value] of [['actor','corp'],['actionType','end_turn']] as const)
    broken(mutate(e,{targets:{...e.publicPayload.targets,[field]:value}}),[...rows],[...heads],ordinal);
  }
  expect(installed.publicPayload).not.toHaveProperty('cardDefinitionId');
  for(const alias of [597,213]){
   const changed=mutate(installed,{cardDefinitionId:alias,targets:{...installed.publicPayload.targets,cardDefinitionId:alias}});
   broken(changed,facts,[choice]);if(alias!==213)for(const mode of modes)expect(u.render([changed],side,mode)).not.toContain(u.t('resultList.temporaryInstalled',{program:u.card(alias),origin:u.t('details.temporaryInstallFromHeap')}));
  }
  for(const e of [selection,memory,installed]){
   const local=e.publicPayload.temporaryProgramInstallLocal!;
   for(const damaged of [{...local,originStateVersion:local.originStateVersion+1},{...local,step:local.step+1},{...local,turnSerial:local.turnSerial+1}])
    broken(mutate(e,{temporaryProgramInstallLocal:damaged}),[],[]);
  }
  const pay=opening.publicPayload.temporaryProgramInstallLocal!;
  if(pay.receipt.phase!=='source')throw Error('real source payment required');
  const unknownPlayed=u.t('event.cardPlayed',{subject,card:u.t('card.unknown')});
  broken(mutate(opening,{temporaryProgramInstallLocal:{...pay,receipt:{...pay.receipt,paidCredits:4}}}),[],[unknownPlayed],1);
  broken(mutate(opening,{amounts:{...opening.publicPayload.amounts,normalCreditsSpent:4}}),[],[unknownPlayed],1);
 }
},60_000);

// N1: actual deferred end-turn action and its offered continuation, not a
// hand-written return receipt. Each checkpoint is replayed from pre-Play.
it.each(['de','en','fr'] as const)('temporary program: N1 actual interrupted tag and damage return, full viewer matrix (%s)',locale=>{
 const u=ui(locale);
 const tag=temporaryProgramInstall('stack',213,false,false,false,false,false,true);
 const tagPending=endTemporaryTurn(tag.installed),tagEnd=applyChoice(tagPending,'runner','pass');
 const damage=temporaryProgramInstall('stack',213,false,false,false,false,false,false,true);
 const scheduled=apply(damage.installed,'runner',a=>a.type==='trigger_ability'&&a.payload?.runnerUtilityAbility==='optional_extra_action_with_delayed_damage');
 const damagePending=endTemporaryTurn(scheduled),damageEnd=applyChoice(damagePending,'runner','draw');
 expect(tagPending.pendingAddTagContinuation?.kind).toBe('end_turn_tag');expect(damagePending.pendingFirstDamageRewards?.resumeTurn).toBe('runner_end');
 expect(tagPending.runner.rig.programs).toContain(tag.target);expect(damagePending.runner.rig.programs).toContain(damage.target);expect(tagEnd.runner.grip).toContain(tag.target);expect(damageEnd.runner.grip).toContain(damage.target);
 const tagPendingReplay=replay(tag.before,tagPending),tagReplay=replay(tag.before,tagEnd),damagePendingReplay=replay(damage.before,damagePending),damageReplay=replay(damage.before,damageEnd);
 for(const side of sides){
  const subject=u.t(side==='runner'?'actor.you':'actor.runner');
  const tagOpen=u.t('details.tagPreventionOpened',{source:u.card(545),amount:1});
  const tagGain=u.t('effect.tagsGained',{subject,amount:1,source:u.card(545)});
  const damageOpen=u.t('details.firstDamageDraw_opened',{source:u.card(732),amount:1});
  const damageDraw=u.t('details.firstDamageDraw_completed',{source:u.card(732),amount:1});
  const damageHit=u.t('effect.damageTyped',{subject,amount:1,damageType:u.t('damageType.core'),source:u.card(383)});
  // Expected heads are independently named actual mechanics; the return is
  // never available while the tag/damage continuation is still open.
  const pendingTag=project(tagPending,tag.installed,side),fullTag=project(tagEnd,tag.installed,side),pendingDamage=project(damagePending,scheduled,side),fullDamage=project(damageEnd,scheduled,side);
  const tagRows=u.returned(),damageRows=u.returned();
  for(const [events,replayed] of [[pendingTag,project(tagPendingReplay,tag.installed,side)],[pendingDamage,project(damagePendingReplay,scheduled,side)]] as const){expect(events).toEqual(replayed);expect(events.map(e=>e.publicPayload.temporaryProgramInstallPhase)).toEqual([undefined]);u.structured(events,[]);}
  expect(fullTag).toEqual(project(tagReplay,tag.installed,side));expect(fullDamage).toEqual(project(damageReplay,scheduled,side));
  expect(fullTag.map(e=>e.publicPayload.temporaryProgramInstallPhase)).toEqual([undefined,'returned']);expect(fullDamage.map(e=>e.publicPayload.temporaryProgramInstallPhase)).toEqual([undefined,'returned']);
  u.structured(fullTag,[{title:u.returnHead,rows:tagRows}]);u.structured(fullDamage,[{title:u.returnHead,rows:damageRows}]);
  u.panel(pendingTag,side,[],[tagOpen,u.t('event.turnEnded',{subject})],[],[],project(tagPendingReplay,tag.installed,side));
  u.panel(fullTag,side,tagRows,[tagGain,u.t('details.tagPreventionPassed',{subject}),u.returnHead,tagOpen,u.t('event.turnEnded',{subject})],[],[],project(tagReplay,tag.installed,side));
  u.panel(pendingDamage,side,[],[damageHit,damageOpen],[],[],project(damagePendingReplay,scheduled,side));
  u.panel(fullDamage,side,damageRows,[damageDraw,u.returnHead,damageHit,u.t('event.turnEnded',{subject})],[],[],project(damageReplay,scheduled,side));
 }
},60_000);

// N1: the common native departure fixture executes offered ICE trash,
// Microtech replacement/storage/recovery and reinstallation actions. Its
// before checkpoint is a deliberately prepared valid position, not a replay
// reconstruction. At the final real end-turn only a still-bound host returns.
it.each(['de','en','fr'] as const)('temporary program: N1 actual guest/host departure and Microtech reinstall, no stale return (%s)',locale=>{
 const u=ui(locale);
 for(const departure of ['guest','host','microtech'] as const){
  const f=temporaryProgramDeparture(departure),beforeEnd=f.reinstalled??f.runEnded,rr=replay(f.before,f.ended);
  expect(f.departed.runner.heap).toContain(f.guest);
  if(departure==='guest'){expect(f.ended.runner.grip).toContain(f.target);expect(f.ended.runner.heap).toContain(f.guest);}
  else if(departure==='host')expect(f.ended.runner.heap).toContain(f.target);
  else {expect(f.backup?.specialZones?.setAside).toContain(f.target);expect(f.recovered?.runner.grip).toContain(f.target);expect(f.reinstalled?.runner.rig.programs).toContain(f.target);expect(f.ended.runner.rig.programs).toContain(f.target);}
  const departedReplay=replay(f.before,f.departed);
  const recoveredReplay=f.recovered&&replay(f.before,f.recovered),reinstalledReplay=f.reinstalled&&replay(f.before,f.reinstalled);
  for(const side of sides){
   const subject=u.t(side==='runner'?'actor.you':'actor.runner');
   const subroutine=u.t('effect.numberedSubroutineChip',{number:1});
   const departed=project(f.departed,f.choice,side),departedRs=project(departedReplay,f.choice,side);
   expect(departed).toEqual(departedRs);expect(departed.map(e=>e.type)).toEqual(departure==='microtech'?['resolve_choice','resolve_choice','resolve_choice']:['resolve_choice']);
   expect(departed.every(e=>e.publicPayload.temporaryProgramInstallPhase===undefined)).toBe(true);
   const departureHeads=departure==='microtech'?[
    u.t('effect.subroutineNoProgramTrashed',{source:u.card(445),subroutine}),
    u.t('details.trashPreventionOpened',{cause:u.card(445),targets:[u.card(213),u.card(591)].join(', ')}),
   ]:[u.t('effect.subroutineProgramTrashed',{source:u.card(445),subroutine,card:u.card(departure==='guest'?591:213)})];
   u.structured(departed,[]);u.panel(departed,side,[],departureHeads,[],[],departedRs);
   if(departure==='microtech'){
    // Native Microtech recovery now owns a typed grip-return receipt, not
    // a temporary-program result. The reinstall and no-return states stay asserted.
    const recovered=project(f.recovered!,f.runEnded,side),recoveredRs=project(recoveredReplay!,f.runEnded,side);
    expect(recovered).toEqual(recoveredRs);expect(recovered.map(e=>e.type)).toEqual(['activated_card_ability']);
    expect(recovered.every(e=>e.publicPayload.temporaryProgramInstallPhase===undefined)).toBe(true);
    const recoveryRows=[
     row('gripReturn:paid',u.t('resultList.paid',{amount:0})),
     row('gripReturn:moved',u.t('resultList.runnerGripReturned',{card:u.card(213),zone:'hosted_on_source'}),[213]),
    ];
    const recoveryHead=u.t('resultList.activated',{source:u.card(343)}),ordinal=(f.runEnded.turnActionsSpent??0)+1;
    u.structured(recovered,[{title:recoveryHead,rows:recoveryRows,ordinal}]);u.panel(recovered,side,recoveryRows,[recoveryHead],[ordinal],[],recoveredRs);
    const reinstalled=project(f.reinstalled!,f.recovered!,side),reinstalledRs=project(reinstalledReplay!,f.recovered!,side);
    expect(reinstalled).toEqual(reinstalledRs);expect(reinstalled.map(e=>e.type)).toEqual(['install_card']);
    expect(reinstalled.every(e=>e.publicPayload.temporaryProgramInstallPhase===undefined)).toBe(true);
    u.structured(reinstalled,[]);u.panel(reinstalled,side,[],[u.t('event.cardInstalled',{subject,card:u.card(213)})+' '+u.t('details.installCost',{total:2})],[(f.recovered!.turnActionsSpent??0)+1],[],reinstalledRs);
   }
  }
  for(const side of sides){
   const es=project(f.ended,beforeEnd,side),rs=project(rr,beforeEnd,side);expect(es).toEqual(rs);expect(es).toHaveLength(1);
   const rows=departure==='guest'?u.returned():[],heads=departure==='guest'?[u.returnHead]:[u.t('event.turnEnded',{subject:u.t(side==='runner'?'actor.you':'actor.runner')})];
   expect(es.map(e=>e.publicPayload.temporaryProgramInstallPhase)).toEqual([departure==='guest'?'returned':undefined]);
   u.structured(es,departure==='guest'?[{title:u.returnHead,rows}]:[]);u.panel(es,side,rows,heads,[],[],rs);
  }
 }
},60_000);


// N2: synthetic aliases on otherwise native installed receipts. The actual
// target and sacrificed program must remain recognizable independently, even
// when the forbidden alias coincides with the true installed definition.
it.each(['de','en','fr'] as const)('temporary program: N2 absent installed-card alias in all mirrors, exact rows and delivery (%s)',locale=>{
 const u=ui(locale);
 const wire=(events:PublicGameEvent[]):PublicGameEvent[]=>JSON.parse(JSON.stringify(events));
 for(const zone of ['stack','heap'] as const){
  const f=temporaryProgramInstall(zone,213,false,true),r=replay(f.before,f.installed);
  expect(f.before.runner.credits-f.installed.runner.credits).toBe(3);
  expect(f.before.runner.clicks-f.installed.runner.clicks).toBe(1);
  const localRows=u.install(zone,213,[597]),sourceRows=[u.paid,u.progress('source')],selectionRows=[u.progress('selection')],memoryRows=[u.progress('memory')],fullRows=[u.paid,...localRows];
  for(const side of sides){
   const es=wire(project(f.installed,f.before,side)),rs=wire(project(r,f.before,side));
   expect(es).toEqual(rs);expect(es.map(e=>e.publicPayload.temporaryProgramInstallPhase)).toEqual(['source','selection','memory','installed']);
   const [opening,selection,memory,installed]=es as [PublicGameEvent,PublicGameEvent,PublicGameEvent,PublicGameEvent];
   const p=installed.publicPayload;
   expect(p.installedProgramDefinitionId).toBe(213);
   for(const own of [p,p.targets,p.amounts]) expect(own??{}).not.toHaveProperty('installedCardDefinitionId');
   const choice=u.t('event.choiceResolved',{subject:u.t(side==='runner'?'actor.you':'actor.runner')});
   u.structured(es,[{title:u.head,rows:fullRows,ordinal:1}]);u.panel(es,side,fullRows,[u.head],[1],[],rs);
   const positiveCut:D[]=[{event:installed,code:'missing_start'}];
   u.structured([installed],[{title:u.source,rows:localRows}],positiveCut);
   u.panel([installed],side,localRows,[u.source],[],positiveCut);
   for(const location of ['flat','targets','amounts'] as const)for(const alias of [213,597]){
    const damaged=wire([mutate(installed,location==='flat'?{installedCardDefinitionId:alias}:location==='targets'?{targets:{...p.targets,installedCardDefinitionId:alias}}:{amounts:{...p.amounts,installedCardDefinitionId:alias}})])[0]!;
    const diagnostics:D[]=[{event:damaged,code:'invalid_receipt'}];
    u.direct(damaged,side,{title:u.t('panel.sequenceInvalid',{eventId:damaged.eventId}),rows:localRows},'temporary-program-install-invalid');
    u.structured([damaged],[],diagnostics);u.panel([damaged],side,localRows,[choice],[],diagnostics);
    const complete=[opening,selection,memory,damaged];
    const earlierLists=[{title:u.head,rows:sourceRows,ordinal:1},{title:u.source,rows:selectionRows},{title:u.source,rows:memoryRows}];
    const renderedRows=[...localRows,...memoryRows,...selectionRows,...sourceRows],heads=[choice,u.source,u.source,u.head];
    u.structured(complete,earlierLists,diagnostics);u.panel(complete,side,renderedRows,heads,[1],diagnostics);
    u.structured([memory,damaged],[{title:u.source,rows:memoryRows}],diagnostics);
    u.panel([memory,damaged],side,[...localRows,...memoryRows],[choice,u.source],[],diagnostics);
    const duplicate=wire([...complete,damaged]);const accepted=chronicleDeliveries(duplicate);
    expect('events' in accepted?accepted.events:undefined).toEqual(complete);
    u.panel(duplicate,side,renderedRows,heads,[1],diagnostics);
    const conflicting=wire([...complete,installed]);
    expect(chronicleDeliveries(conflicting).diagnostic).toEqual({...publicEventIdentity(installed),code:'conflicting_delivery'});
    u.panel(conflicting,side,[],[],[],[],undefined,'conflicting_delivery');
    const revised=wire(complete.map((e,i)=>i===0?e:{...e,historyRevision:1}));
    const revisedDiagnostics:D[]=[{event:revised[3]!,code:'invalid_receipt'}];
    u.structured(revised,earlierLists,revisedDiagnostics);u.panel(revised,side,renderedRows,heads,[1],revisedDiagnostics);
    const ambiguous={...damaged,historyRevision:(damaged.historyRevision??0)+1};
    expect(chronicleDeliveries([...complete,ambiguous]).diagnostic).toEqual({...publicEventIdentity(ambiguous),code:'ambiguous_history'});
    u.panel([...complete,ambiguous],side,[],[],[],[],undefined,'ambiguous_history');
   }
  }
 }
},60_000);
