import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { createRequire } from "node:module";
import { classicFormatProfile, createDeckSnapshot, validateDeckSnapshot } from "../../../packages/decks/src/index";
import { RUNTIME_CARDS } from "../../../packages/ai/src/ai-hints";
const req = createRequire(new URL("../../../packages/ai/package.json", import.meta.url));
const { standardDeckCatalogData: catalog } = req("@netgrid/runtime-data/standard-decks");
export const product = "3c8970b2f5331ce51f7b590232f9f694796b2194";
const data = (name: string) => readFileSync(new URL(name,import.meta.url));
export const sha = (x: string | Buffer) => createHash("sha256").update(x).digest("hex");
export const plan = JSON.parse(data("spielplan.json").toString());
export const inputs = Object.fromEntries(["spielplan.json","referenz-a.csv"].map(n=>[n,sha(data(n))]));
export const reference = data("referenz-a.csv").toString().trim().split(/\r?\n/).slice(1).map(l=>{
 const [seed,deck,opponent,...values]=l.split(",");
 return {seed,deck,opponent,...Object.fromEntries(["win","turns","completeTurns","plays","turnsWithoutProgress","supplyOnly","longestGap","netCredits","economicClicks","secondInstall","firstAccessOrAdvance","firstAgenda","tempo"].map((k,i)=>[k,values[i]===""?null:Number(values[i])]))};
});
export const currentDecks = new Set(["UA","RE","NT","ZZ","GF","SW"]);
export const key = (x:any) => [x.group,x.pair,x.seed].join("/");
const groups = {B:100,C:100,D:80,X:40,Y:40,HB:30,HC:30};
export const games:any[] = Object.keys(groups).flatMap(group => plan.cells.filter((c:any)=>c.group===group).flatMap((c:any)=>c.seeds.map((seed:string)=>({...c,seeds:undefined,seed}))));
assert.equal(games.length,420);
assert.equal(new Set(games.map(key)).size,420);
for(const [g,n] of Object.entries(groups)) assert.equal(games.filter(x=>x.group===g).length,n);
for(const [g,h] of [["B","C"],["X","Y"],["HB","HC"],["X","B"]]) for(const x of games.filter(x=>x.group===g)) assert(games.some(y=>y.group===h&&y.pair===x.pair&&y.seed===x.seed&&y.runner===x.runner&&y.corp===x.corp), key(x));
export const control = {...games.find(x=>x.group==="B"&&x.pair===5),group:"control",seed:"fluss-1812-5-9"};
const profile=classicFormatProfile("revised_constructed");
const context={profile,cardsById:RUNTIME_CARDS,requireAiSupported:true};
const canonical=(cards:any[])=>JSON.stringify([...cards].sort((a,b)=>a.cardId-b.cardId).map(x=>[x.cardId,x.quantity]));
export function snapshots(){
 const result=new Map<string,ReturnType<typeof createDeckSnapshot>>();
 for(const d of plan.decks){
  const c=catalog.decks.find((c:any)=>c.standardDeckId===d.standardDeckId);
  assert(c);assert.equal(c.side,d.side);assert.equal(c.version,d.version);
  for(const list of ["old","current"] as const){
   if(!d[list]) continue;
   const cards=d[list].map(([cardId,quantity]:number[])=>({cardId,quantity}));
   if(list==="current") assert.equal(canonical(cards),canonical(c.cards),d.key);
   const v=list==="old"?d.oldVersion:d.version;
   const createdAt=`${catalog.curatedAt}T00:00:00.000Z`;
   const snap=createDeckSnapshot({deckId:c.standardDeckId,deckVersion:v,name:c.name,
    side:c.side,identityCardId:c.identityCardId,cardPoolSnapshotId:c.cardPoolSnapshotId,cardPoolVersion:c.cardPoolVersion,
    formatProfileId:profile.profileId,formatProfileVersion:profile.version,createdAt,updatedAt:createdAt,cards},
    context,{snapshotId:d.snapshotId,rulesBaselineId:profile.rulesBaselineIds[0]});
   const checked=validateDeckSnapshot(snap,context);
   assert(checked.ok,JSON.stringify(checked.issues));
   assert.equal(checked.totalCards,45);
   if(d.side==="corp" && currentDecks.has(d.key)) assert.equal(checked.agendaPoints,18);
   assert.equal(snap.deckHash,d[list+"Hash"],`${d.key}/${list}`);
   result.set(`${d.key}/${list}`,snap);
  }
 }
 assert.equal(result.size,13);
 for(const x of [...games,control]) for(const s of ["runner","corp"]) assert.equal(result.get(x[s]+"/"+x[s+"List"])?.side,s,key(x));
 return result;
}
