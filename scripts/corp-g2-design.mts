import assert from "node:assert/strict";
import {
  createCipheriv,
  createDecipheriv,
  createHash,
  randomBytes,
} from "node:crypto";
import { hash, prepare } from "./corp-paired-decks.mts";

type Side = "corp" | "runner";
type Duo<T> = Record<Side, readonly T[]>;
type PublicRoles = { strategyIds: readonly string[]; keyCardIds: readonly number[] };
type Family = PublicRoles & { family: string; deckId: string; guideHash: string };
export type FamilyPlan = {
  schema: "corp-g2-deck-families-v1";
  revision: string;
  dev: Duo<Family>;
  externalNew: Duo<Family>;
  historicallyKnown: Duo<string>;
  aliases?: readonly { id: string; family: string; side: Side; reason: string }[];
};
type CardRow = { cardId: number; quantity: number };
type DeckGroup = Family & {
  side: Side;
  cards: readonly CardRow[];
  contentHash: string;
  nativeDeckHash: string;
  version: string;
};
export type Scopes = { development: Duo<DeckGroup>; externalNew: Duo<DeckGroup> };
const sides = ["corp", "runner"] as const;
const domain = "netgrid-corp-g2-design-v1";
const frozenBase = "8ddc8722618300180bcd44b3a3499eef849d2aac";
const assertHex = (value: string, label: string) =>
  assert.match(value, /^[a-f0-9]{64}$/, label);
const parseKey = (key: string) => {
  assertHex(key, "external key must be 32 random bytes in hex");
  return Buffer.from(key, "hex");
};
const digest = (bytes: NodeJS.ArrayBufferView) =>
  createHash("sha256").update(bytes).digest("hex");

function copies(cards: readonly CardRow[]) {
  const sums = new Map<number, number>();
  for (const { cardId, quantity } of cards) {
    assert(Number.isSafeInteger(cardId) && cardId > 0);
    assert(Number.isSafeInteger(quantity) && quantity > 0);
    sums.set(cardId, (sums.get(cardId) ?? 0) + quantity);
  }
  assert(sums.size > 0);
  return sums;
}

export function familySimilarity(
  a: { cards: readonly CardRow[] } & Partial<PublicRoles>,
  b: { cards: readonly CardRow[] } & Partial<PublicRoles>,
) {
  const ac = copies(a.cards), bc = copies(b.cards);
  const aCount = [...ac.values()].reduce((s, n) => s + n, 0);
  const bCount = [...bc.values()].reduce((s, n) => s + n, 0);
  const shared = [...ac].reduce((s, [id, n]) => s + Math.min(n, bc.get(id) ?? 0), 0);
  const overlap = shared / Math.min(aCount, bCount);
  const sharedKeys = [...new Set(a.keyCardIds)].filter((id) => b.keyCardIds?.includes(id)).length;
  const sharedRoles = [...new Set(a.strategyIds)].filter((id) => b.strategyIds?.includes(id)).length;
  return { shared, aCount, bCount, overlap, sharedKeys, sharedRoles,
    near: overlap >= 0.70 || (overlap >= 0.55 && sharedKeys >= 2 && sharedRoles >= 1) };
}

/** Native setup validates each allowable set, AI-support status and Unlimited legality.
 * Keep actual family-member lists and their associations in the private input. */
export function designDecks(plan: FamilyPlan): Scopes {
  assert.equal(plan.schema, "corp-g2-deck-families-v1");
  assert.equal(plan.revision, frozenBase);
  const expectedDev: Record<Side, number> = { corp: 12, runner: 10 };
  const development = {} as Record<Side, DeckGroup[]>;
  const externalNew = {} as Record<Side, DeckGroup[]>;
  for (const side of sides) {
    const dev = plan.dev[side], ext = plan.externalNew[side], known = plan.historicallyKnown[side];
    assert.equal(dev.length, expectedDev[side], `development family count: ${side}`);
    const entire = [...dev, ...ext];
    assert.equal(new Set(entire.map((x) => x.family)).size, entire.length, "duplicate family identity");
    assert.equal(new Set(entire.map((x) => x.deckId)).size, entire.length, "duplicate deck across phases");
    const deck = (row: Family): DeckGroup => {
      assert.match(row.family, /^[a-z0-9-]+$/);
      assert.match(row.guideHash, /^deck-analysis:[a-f0-9]+$/);
      const built = prepare(row.deckId);
      assert.equal(built.side, side, row.deckId);
      for (const id of row.keyCardIds)
        assert(built.cards.some((c) => c.cardId === id), `unbound guide core card ${id} in ${row.deckId}`);
      return { ...row, side, cards: built.cards, contentHash: built.contentHash, version: built.version,
        nativeDeckHash: built.snapshot.deckHash };
    };
    development[side] = dev.map(deck);
    externalNew[side] = ext.map(deck);
    const entries = [...development[side], ...externalNew[side]];
    assert.equal(new Set(entries.map((x) => x.contentHash)).size, entries.length, "duplicate deck content");
    for (let i=0; i<entries.length; i++) for (let j=i+1; j<entries.length; j++)
      assert(!familySimilarity(entries[i]!, entries[j]!).near,
        `near families ${entries[i]!.deckId} and ${entries[j]!.deckId}`);
    const knownRows = known.map((deckId) => {
      const row = development[side].find((r) => r.deckId === deckId);
      const d = prepare(deckId);
      assert.equal(d.side, side, deckId);
      return row ?? d;
    });
    for (const row of externalNew[side]) {
      assert(!known.includes(row.deckId), `historical deck: ${row.deckId}`);
      assert(!plan.aliases?.some((x) => x.side === side && x.id === row.deckId), `known variant: ${row.deckId}`);
      for (const old of knownRows) assert(!familySimilarity(row, old).near, `near historical variant: ${row.deckId}`);
    }
  }
  return { development, externalNew };
}

export const preferences = ["economy-defense", "score-economy-defense", "thin-credits",
  "last-score-window", "runner-5-or-6", "fort-hand-rare"] as const;
type Preference = (typeof preferences)[number];
export type Stratum = "known-known" | "new-known" | "known-new" | "new-new";
export const externalStrata = ["known-known", "new-known", "known-new", "new-new"] as const;
export type Origin = {
  id: string;
  phase: "pilot" | "training" | "independent";
  block: number;
  round?: number;
  corp: string;
  runner: string;
  corpFamily: string;
  runnerFamily: string;
  seed: string;
  simulationRngSeed: string;
  alternatives: 0 | 1 | 2;
  sampling: "seeded" | "prioritized";
  preference?: Preference;
  stratum?: Stratum;
  reservedPilot?: boolean;
  corpFold?: number;
  runnerFold?: number;
};

type Pair = { corp: DeckGroup; runner: DeckGroup };
const cross = (c: readonly DeckGroup[], r: readonly DeckGroup[]) => c.flatMap(corp => r.map(runner => ({corp, runner})));
const key = (p: Pair) => `${p.corp.family}/${p.runner.family}`;
function rank<T>(items: readonly T[], seed: string, encode: (item:T) => unknown) {
  return items.map(x => ({x, sort:hash([domain, seed, encode(x)])}))
    .sort((a,b) => a.sort.localeCompare(b.sort)).map(row => row.x);
}

/** Distinct pair coverage first, with side counts balanced as the list grows. */
function balancedPairs(pool: readonly Pair[], count: number, salt: string) {
  assert(pool.length > 0 && Number.isSafeInteger(count) && count >= 0);
  const order = rank(pool, salt, key);
  const choices: Pair[] = [];
  const countC = new Map<string,number>(), countR = new Map<string,number>(), pairUse = new Map<string,number>();
  for (let i=0; i<count; i++) {
    let pick: Pair | undefined;
    let value = Infinity;
    for (const p of order) {
      // Pair-use first guarantees all eligible pairings appear before repetitions.
      const cost = (pairUse.get(key(p)) ?? 0) * (count + 1) ** 2 +
        (countC.get(p.corp.family) ?? 0) + (countR.get(p.runner.family) ?? 0);
      if (cost < value) {pick=p; value=cost;}
    }
    const p = pick!;
    choices.push(p);
    for (const [m,k] of [[countC,p.corp.family],[countR,p.runner.family],[pairUse,key(p)]] as const)
      m.set(k,(m.get(k) ?? 0)+1);
  }
  return choices;
}

/** Preserve predeclared 20-origin blocks and alternate arms within each. Among
 * deterministic pre-outcome orders, minimize marginal family imbalance between
 * the two arms. Base pilot and optional reserve are balanced independently. */
function pilotArmOrder(rows: readonly Pair[], salt:string) {
  assert(rows.length % 20 === 0);
  const blocks=Array.from({length:rows.length/20},(_,i)=>rows.slice(i*20,i*20+20));
  const imbalance=(order:readonly Pair[])=>{
    const counts=new Map<string,number>();
    for(const [i,pair] of order.entries()) for(const label of ["C/"+pair.corp.family,"R/"+pair.runner.family])
      counts.set(label, (counts.get(label) ?? 0) + (i%2===0 ? 1 : -1));
    return [...counts.values()].reduce((s,n)=>s+n*n,0);
  };
  let best:Pair[]|undefined, value=Infinity;
  for(let restart=0;restart<16;restart++){
    const order=blocks.flatMap((rows,b)=>rank(rows,`${salt}/${restart}/${b}`,key));
    let before=imbalance(order);
    for(let n=0;n<40;n++){
      let iBest=-1,jBest=-1,trial=before;
      for(let b=0;b<blocks.length;b++){
        for(let i=b*20;i<b*20+20;i+=2) for(let j=b*20+1;j<b*20+20;j+=2){
          [order[i],order[j]]=[order[j]!,order[i]!];
          const points=imbalance(order);
          [order[i],order[j]]=[order[j]!,order[i]!];
          if(points<trial){iBest=i;jBest=j;trial=points;}
        }
      }
      if(iBest<0)break;
      [order[iBest],order[jBest]]=[order[jBest]!,order[iBest]!];
      before=trial;
    }
    if(before<value){best=order;value=before;}
  }
  return best!;
}

function folds(groups: readonly DeckGroup[], salt:string) {
  assert(groups.length >= 5);
  return new Map(rank(groups,salt,g=>g.family).map((g,i)=>[g.family,i%5]));
}
function origin(p:Pair, phase:Origin["phase"], id:string, designId:string, out: Pick<Origin,"block"|"alternatives"|"sampling"> & Partial<Origin>, secret?:string): Origin {
  const seedFor = (kind:string)=>hash([domain, designId, phase, id, key(p), kind, secret ?? "development"]);
  return { ...out, id, phase, corp:p.corp.deckId, runner:p.runner.deckId,
    corpFamily:p.corp.family, runnerFamily:p.runner.family,
    seed:seedFor("setup"), simulationRngSeed:seedFor("simulation") };
}

export function developmentStarts(groups: Scopes, designId:string) {
  assert.match(designId, /^[A-Za-z0-9._-]{8,100}$/);
  const c=groups.development.corp, r=groups.development.runner;
  const pool=cross(c,r);
  assert.equal(pool.length,120);
  const foldC=folds(c,designId+"/corp-fold");
  const foldR=folds(r,designId+"/runner-fold");
  const candidatePilot=balancedPairs(pool,120,designId+"/pilot-order");
  const pairPilot=[
    ...pilotArmOrder(candidatePilot.slice(0,80),designId+"/base-arms"),
    ...pilotArmOrder(candidatePilot.slice(80),designId+"/reserve-arms"),
  ];
  const pilot=pairPilot.map((p,i)=>{
    const cohort = i % 2;
    const armIndex=Math.floor(i/2);
    const seeded=armIndex%4===0;
    const preferenceIndex=(armIndex-Math.floor(armIndex/4)-1)%preferences.length;
    return origin(p,"pilot",`g2-pilot-${i+1}`,designId,{
      block:1+Math.floor(i/20), alternatives:cohort===0?1:2, sampling:seeded?"seeded":"prioritized",
      reservedPilot:i>=80,
      ...(!seeded?{preference:preferences[preferenceIndex]}:{}),
    });
  });
  const trainingRound = (round:number, alternatives:1|2) => {
    assert(Number.isSafeInteger(round)&&round>=1&&round<=6);
    assert(alternatives===1||alternatives===2);
    return balancedPairs(pool,120,designId+`/train-order/${round}`).map((p,i)=>{
      const seeded=i%4===(round-1)%4;
      return origin(p,"training",`g2-train-${round}-${i+1}`,designId,{
        round, block:(round-1)*6+1+Math.floor(i/20), alternatives, sampling:seeded?"seeded":"prioritized",
        ...(!seeded?{preference:preferences[(i+2*round)%preferences.length]}:{}),
        corpFold:foldC.get(p.corp.family)!, runnerFold:foldR.get(p.runner.family)!,
      });
    });
  };
  return { pilot, trainingRound };
}

function independent(groups:Scopes, designId:string, seedSecret:string, starts:120|180|240) {
  assert([120,180,240].includes(starts));
  const known=groups.development, novel=groups.externalNew;
  assert(novel.corp.length>=4&&novel.runner.length>=4,"not enough independent families");
  const grid=[cross(known.corp,known.runner),cross(novel.corp,known.runner),
    cross(known.corp,novel.runner),cross(novel.corp,novel.runner)];
  const counts=[starts/5,starts/5,starts/5,starts*2/5];
  // Issue blocks of 15, with 3/3/3/6 per stratum. A prefix never changes the
  // composition just because a particular matchup is faster or wins more.
  const pools=grid.map((x,i)=>balancedPairs(x,counts[i]!,designId+"/independent/"+externalStrata[i]));
  const output:Origin[]=[];
  for(let block=1;block<=starts/15;block++){
    let list:{p:Pair;s:Stratum;n:number}[]=[];
    for (let i=0;i<4;i++){
      const n = i===3?6:3;
      for(let j=0;j<n;j++){
        const idx=(block-1)*n+j;
        list.push({p:pools[i]![idx]!,s:externalStrata[i]!,n:idx+1});
      }
    }
    for(const {p,s,n} of rank(list,designId+"/block/"+block,x=>[x.s,x.n]))
      output.push(origin(p,"independent",`g2-independent-${s}-${n}`,designId,{
        block,stratum:s,alternatives:0,sampling:"seeded",
      },seedSecret));
  }
  return output;
}

const sealSchema="corp-g2-independent-seal-v1";
export type ExternalSeal = {schema:typeof sealSchema; designId:string; sealSha256:string; nonce:string; tag:string; ciphertext:string};
type ExternalBundle = {groups:Scopes; seedSecret:string; planned: Record<120|180|240, Origin[]>};
export type FrozenSelection = {
  schema: "corp-g2-frozen-evaluation-v1";
  designId: string;
  sealSha256: string;
  modelSha256: string;
  starts: 120|180|240;
  informativeOrigins:number;
  corpGains:number;
  corpLosses:number;
};

/** Store ciphertext and keys separately outside Git. Pilot reads only the
 * commitment; training code must never access the independent decryption key. */
export function sealExternalStarts(groups: Scopes, designId: string, keyHex: string,
  seedSecret = randomBytes(32).toString("hex")): ExternalSeal {
  assertHex(seedSecret,"independent RNG secret");
  const planned={
    120:independent(groups,designId,seedSecret,120),
    180:independent(groups,designId,seedSecret,180),
    240:independent(groups,designId,seedSecret,240),
  };
  const payload=Buffer.from(JSON.stringify({groups,seedSecret,planned} satisfies ExternalBundle));
  const nonce=randomBytes(12);
  const cipher=createCipheriv("aes-256-gcm",parseKey(keyHex),nonce);
  cipher.setAAD(Buffer.from(JSON.stringify([sealSchema,designId])));
  const ciphertext=Buffer.concat([cipher.update(payload),cipher.final()]);
  const tag=cipher.getAuthTag();
  return {schema:sealSchema,designId,sealSha256:digest(payload),nonce:nonce.toString("hex"),
    tag:tag.toString("hex"),ciphertext:ciphertext.toString("base64")};
}

/** Binds the release gate to the exact frozen candidate's bytes and privately
 * sealed corpus. Persist the one chosen evaluation size before opening. */
export function openExternalStarts(seal:ExternalSeal,frozen:FrozenSelection,
  modelBytes:Uint8Array,keyHex:string):Origin[] {
  assert.equal(seal.schema,sealSchema);
  assert.equal(frozen.schema,"corp-g2-frozen-evaluation-v1");
  assert.equal(frozen.designId,seal.designId);
  assert.equal(frozen.sealSha256,seal.sealSha256);
  assert.equal(frozen.modelSha256,digest(modelBytes),"frozen model mismatch");
  assert([frozen.informativeOrigins,frozen.corpGains,frozen.corpLosses]
    .every(Number.isSafeInteger),"training evidence must be integer origin counts");
  assert(frozen.informativeOrigins>=40&&frozen.corpGains>=10&&frozen.corpLosses>=10,"external gate not met");
  assert(frozen.corpGains<=frozen.informativeOrigins&&frozen.corpLosses<=frozen.informativeOrigins);
  assert([120,180,240].includes(frozen.starts));
  const dec=createDecipheriv("aes-256-gcm",parseKey(keyHex),Buffer.from(seal.nonce,"hex"));
  dec.setAAD(Buffer.from(JSON.stringify([seal.schema,seal.designId])));
  dec.setAuthTag(Buffer.from(seal.tag,"hex"));
  const bytes=Buffer.concat([dec.update(Buffer.from(seal.ciphertext,"base64")),dec.final()]);
  assert.equal(digest(bytes),seal.sealSha256,"independent design digest mismatch");
  const data=JSON.parse(bytes.toString("utf8")) as ExternalBundle;
  assertHex(data.seedSecret,"sealed seed secret");
  const planned = independent(data.groups, seal.designId, data.seedSecret, frozen.starts);
  assert.deepEqual(planned, data.planned[frozen.starts], "sealed origins differ from frozen algorithm");
  return planned;
}
