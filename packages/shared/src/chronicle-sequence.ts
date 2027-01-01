import type { Side } from "./game-types";
import { isRemoteServerId, type ServerId } from "./server-ids";
import { isCardDefinitionId, type CardDefinitionId } from "./identifiers";

export const COMPLETION_DRAW_PREFIXES = {
  maintenance: "normalMaintenance", installation: "runnerInstallation", damage: "firstDamage",
} as const;
export type CompletionDrawProfile = keyof typeof COMPLETION_DRAW_PREFIXES;
export type CompletionDrawPhase = "opened" | "result";

/** Damage rewards may open before income suspends them for a second Choice. */
/** New multi-start producers share this reserved per-transition namespace. */
export const CHRONICLE_DYNAMIC_START_BASE = 32;

export const CHRONICLE_START_SLOTS = { choice: 0, drawInstall: 1, firstDamage: 2, expose: 3, freeMaintenance: 4, turnStartTagRoll: 5, discardPriceHq: 6, revealedSearchInstall: 7, agendaPurge: 8, directStackInstall: 9, temporaryProgramInstall: 10, corpArchivesRecovery: 11, runnerGripReturn: 12 } as const;

/** Private continuation provenance; its public part contains no report clock. */
export type ChronicleFlowCursor = {
  originStateVersion: number;
  startId: number;
  step: number;
  lastReportedStateVersion?: number;
};

export type ChronicleSequenceStatus =
  | "open"
  | "completed"
  | "declined"
  | "aborted";

export type ScalarExposureReceiptPhase = "prevention" | "revealed" | "closed" | "prevented";
export type ScopedExposureProfile = "all_ice_single_fort" | "one_card_each_of_distinct_forts";
export type ScopeExposurePhase = "scopeSelection" | "scopePrevention" | "scopeReview" | "scopeResolved" | "scopeClosed";
export type ScopeExposureReaction = { decision: "pass" } | { decision: "use" | "rez"; sourceDefinitionId: CardDefinitionId; paidCredits: number };
export type ExposureReceiptPhase = ScopeExposurePhase | ScalarExposureReceiptPhase | "selection" | "selected" | "fortSelection" | "fortSelected" | "fortDeclined" | "fortTargetsSelected" | "breachReview" | "breachObserved" | "breachClosed";
export type ExposureTarget = {
  definitionId: CardDefinitionId;
  serverId: Exclude<ServerId, "new_remote">;
  area: "ice" | "root";
  index: number;
};
export type ScopedExposureReceipt = ({ kind: "exposure"; scope: ScopedExposureProfile; measurementIndex?: never } & (
  | { phase: "scopeSelection"; paidCredits: number; targets?: never; reaction?: never }
  | { phase: "scopePrevention"; reaction?: ScopeExposureReaction; targets?: never; paidCredits?: never }
  | { phase: "scopeReview"; targets: ExposureTarget[]; reaction?: ScopeExposureReaction; paidCredits?: never }
  | { phase: "scopeResolved"; targets: []; reaction?: ScopeExposureReaction; paidCredits?: number }
  | { phase: "scopeClosed"; targets?: never; reaction?: never; paidCredits?: never }
));
export type ExposureReceipt = ScopedExposureReceipt
  | { kind: "exposure"; phase: ScalarExposureReceiptPhase; measurementIndex?: number; targets?: never; paidCredits?: never }
  | { kind: "exposure"; phase: "selection" | "fortSelection"; paidCredits: number; measurementIndex?: never; targets?: never }
  | { kind: "exposure"; phase: "selected" | "fortTargetsSelected"; targets: ExposureTarget[]; measurementIndex?: never; paidCredits?: never }
  | { kind: "exposure"; phase: "fortSelected" | "fortDeclined"; measurementIndex?: never; targets?: never; paidCredits?: never }
  | { kind: "exposure"; phase: "breachReview" | "breachObserved"; runId: number; breachId: string; targets: ExposureTarget[]; observations: ExposureTarget[]; measurementIndex?: never; paidCredits?: never }
  | { kind: "exposure"; phase: "breachClosed"; runId: number; breachId: string; measurementIndex?: never; targets?: never; paidCredits?: never };
export type DiscardPriceHqReceiptPhase = "choose" | "shown" | "done" | "empty";
export type RevealedSearchInstallReceiptPhase = "opened" | "found" | "offered" | "installing" | "installed" | "declined" | "unavailable" | "empty" | "searched";
export type RevealedSearchInstallReceipt =
  | { kind: "revealedSearchInstall"; phase: "opened"; searchOnly?: true; searchVisibility?: "private"; gripTrashedCount?: number; searchSourceZone?: never; shuffled?: never }
  | { kind: "revealedSearchInstall"; phase: Exclude<RevealedSearchInstallReceiptPhase, "opened">; foundDefinitionIds: CardDefinitionId[]; searchVisibility?: never; searchSourceZone?: never; shuffled?: never }
  | { kind: "revealedSearchInstall"; phase: "searched"; searchVisibility: "private"; foundCount: number; gripTrashedCount?: number; searchSourceZone?: never; shuffled?: never }
  | { kind: "revealedSearchInstall"; phase: "opened"; searchOnly: true; searchSourceZone: "heap"; shuffled: false; searchVisibility?: never }
  | { kind: "revealedSearchInstall"; phase: "searched"; searchSourceZone: "heap"; shuffled: false; foundDefinitionIds: CardDefinitionId[]; searchVisibility?: never };
export type FreeMaintenanceReceiptPhase = "pending" | "offered" | "repaired" | "declined" | "unavailable";

export type StackInspectionReceipt =
  | { kind: "stackInspection"; phase: "opened" | "empty"; effectId: number }
  | { kind: "stackInspection"; phase: "selected" | "ordered" };

export type RevealedStackInstallReceiptPhase = "opened" | "offered" | "trash_prevention" | "memory" | "installed" | "empty";

export type AgendaPurgePayment = { installCreditsPaid: number; rezAdditionalCreditsPaid: number; rezAgendaPointsPaid: number };
export type AgendaPurgeResult = { revealIndex: number; definitionId: CardDefinitionId } & (
  | { kind: "trashed" }
  | ({ kind: "installed"; serverId: Exclude<ServerId, "new_remote">; position: number } & AgendaPurgePayment)
  | ({ kind: "installInterrupted"; serverId: Exclude<ServerId, "new_remote"> } & AgendaPurgePayment)
);
export type AgendaPurgeReceipt = { kind: "agendaPurge"; scoreStateVersion: number; revealedDefinitionIds: CardDefinitionId[]; revealedIceCount: number } & (
  | { phase: "reviewOpened" }
  | { phase: "targetsOpened"; installableCount: number }
  | { phase: "resolved"; results: AgendaPurgeResult[] }
);

/** One native Stack-to-Rig flow. No selected program or private quote is published until installation succeeds. */
export type DirectStackInstallTarget = {kind:"ice";serverId:Exclude<ServerId,"new_remote">;position:number;definitionId?:CardDefinitionId} | {kind:"subtype";subtype:string};
export type DirectStackInstallPhaseReceipt = { kind: "directStackInstall" } & (
  | { phase: "prepare" }
  | { phase: "selection"; uninstalledDefinitionIds?: [CardDefinitionId,CardDefinitionId]; preShuffled?: true }
  | { phase: "memory" }
  | { phase: "target" }
  | { phase: "installed"; definitionId: CardDefinitionId; creditsPaid: number; reserveSpent?: number; reserveReturned?: number; target?:DirectStackInstallTarget }
  | { phase: "unavailable"; reserveSpent: number; reserveReturned: number }
);

type DirectStackInstallStackReceipt=DirectStackInstallPhaseReceipt & {installCost:"normal"|"two_reserved_credits"; paidCredits?:number;paidClicks?:number};
export type DirectStackInstallHost = {definitionId:CardDefinitionId;zone:"programs"|"hardware";position:number};
export type DirectHeapInstallPayment = {normal:number;hosted:number;recurring:number;temporary:number;sourceDefinitionIds:CardDefinitionId[]};
export type DirectHeapInstallReceipt = {
  kind:"directStackInstall";installCost:"heap_discount";phase:"installed";
  definitionId:CardDefinitionId;creditsPaid:number;paidCredits:number;paidClicks:number;sourceRemoved:true;
  payment:DirectHeapInstallPayment;target:DirectStackInstallTarget|null;host:DirectStackInstallHost|null;
  reserveSpent?:never;reserveReturned?:never;
};
export type DirectStackInstallReceipt=DirectStackInstallStackReceipt|DirectHeapInstallReceipt;

/** Local native action coordinates and actual payment, independent of accepting a sequence part.
 * No private selected program or quote is present. */
type DirectStackInstallStackLocalFacts = {
  sourceDefinitionId: CardDefinitionId;
  originStateVersion: number;
  turnSerial: number;
  step: number;
  installCost: DirectStackInstallStackReceipt["installCost"];
  phase: DirectStackInstallStackReceipt["phase"];
  paidCredits?: number;
  paidClicks?: number;
  uninstalledDefinitionIds?: [CardDefinitionId,CardDefinitionId];
  preShuffled?: true;
  installCredits?: number;
  reserveSpent?: number;
  reserveReturned?: number;
};
export type DirectHeapInstallLocalFacts={
  sourceDefinitionId:CardDefinitionId;originStateVersion:number;turnSerial:number;step:number;
  installCost:"heap_discount";phase:"installed";receipt:DirectHeapInstallReceipt;
};
export type DirectStackInstallLocalFacts=DirectStackInstallStackLocalFacts|DirectHeapInstallLocalFacts;


export type TemporaryProgramReturnResult = {
  sourceDefinitionId: CardDefinitionId;
  installationOriginStateVersion: number;
  definitionId: CardDefinitionId;
  trashedDefinitionIds: CardDefinitionId[];
};
export type TemporaryProgramInstallReceipt = {kind:"temporaryProgramInstall"} & (
  | {phase:"source"; paidCredits:number; paidClicks:number}
  | {phase:"selection" | "memory"}
  | {phase:"installed"; zone:"stack" | "heap"; definitionId:CardDefinitionId; creditsPaid:0; shuffled:true; muTrashedDefinitionIds:CardDefinitionId[]}
  | {phase:"returned"; boundary:{endingSide:"runner";endingTurnSerial:number;completionAction:"end_turn"|"resolve_choice";completionActor:Side};results:TemporaryProgramReturnResult[]}
);
export type TemporaryProgramInstallLocalFacts = {
  sourceDefinitionId:CardDefinitionId;
  originStateVersion:number;
  step:number;
  turnSerial:number;
  receipt:TemporaryProgramInstallReceipt;
};

export type CorpArchivesRecoveryProfile = {mode:"operation"|"activation";filter:"all"|"ice"|"upgrade";selection:"one"|"any";revealToRunner:boolean};
export type CorpArchivesRecoveryOrigin = {kind:"hq"}|{kind:"scored_agenda_hosted";hostDefinitionId:CardDefinitionId}|{kind:"installed"};
export type CorpArchivesRecoveryReceipt = {kind:"corpArchivesRecovery";profile:CorpArchivesRecoveryProfile} & (
 | {phase:"opened";origin:CorpArchivesRecoveryOrigin;paidCredits:number;paidClicks:number}
 | {phase:"completed";movedCount:number;revealedDefinitionIds?:CardDefinitionId[];revealedTitles?:string[]}
);
export type CorpArchivesRecoveryLocalFacts = {sourceDefinitionId:CardDefinitionId;originStateVersion:number;step:number;turnSerial:number;receipt:CorpArchivesRecoveryReceipt};

export type RunnerGripReturnMovement =
  | {sourceZone:"heap";returnedDefinitionId:CardDefinitionId;hostedProgramCountAfter?:never}
  | {sourceZone:"hosted_on_source";returnedDefinitionId:CardDefinitionId;hostedProgramCountAfter:number};
export type RunnerGripReturnReceipt = {kind:"runnerGripReturn";paidCredits:number;paidClicks:number} & RunnerGripReturnMovement;
export type RunnerGripReturnLocalFacts = {sourceDefinitionId:CardDefinitionId;originStateVersion:number;step:0;turnSerial:number;receipt:RunnerGripReturnReceipt};

export function readRunnerGripReturnShape(value:unknown):RunnerGripReturnReceipt|undefined {
  if(!record(value)||value.kind!=="runnerGripReturn"||!isCardDefinitionId(value.returnedDefinitionId)||!integer(value.paidCredits)||!integer(value.paidClicks)||value.paidClicks===0)return;
  const base={kind:value.kind,returnedDefinitionId:value.returnedDefinitionId,paidCredits:value.paidCredits,paidClicks:value.paidClicks} as const;
  const common=["kind","sourceZone","returnedDefinitionId","paidCredits","paidClicks"];
  if(value.sourceZone==="heap"&&fields(value,common))return {...base,sourceZone:"heap"};
  if(value.sourceZone==="hosted_on_source"&&integer(value.hostedProgramCountAfter)&&fields(value,[...common,"hostedProgramCountAfter"]))return {...base,sourceZone:"hosted_on_source",hostedProgramCountAfter:value.hostedProgramCountAfter};
}

export type ChronicleReceipt =
  | AgendaPurgeReceipt
  | DirectStackInstallReceipt
  | TemporaryProgramInstallReceipt
  | CorpArchivesRecoveryReceipt
  | RunnerGripReturnReceipt
  | { kind: "revealedStackInstall"; phase: RevealedStackInstallReceiptPhase }
  | StackInspectionReceipt
  | RevealedSearchInstallReceipt
  | { kind: "discardPriceHq"; phase: DiscardPriceHqReceiptPhase }
  | ExposureReceipt
  | { kind: "freeMaintenance"; phase: FreeMaintenanceReceiptPhase; effectIds: number[] }
  | { kind: "effect"; effectId: number }
  | { kind: "turnStartTagRoll"; phase: "opened" | "pending" | "declined" }
  | { kind: "turnStartTagRoll"; phase: "result"; effectId: number }
  | { kind: "creditGainOpened" }
  | { kind: "creditGainResolved" }
  | { kind: "withdrawalOpened" }
  | { kind: "withdrawalResolved" }
  | { kind: "drawReplacementOpened" }
  | { kind: "drawReplacementResolved" }
  | { kind: "drawInstall" }
  | { kind: "completionDraw"; profile: CompletionDrawProfile; phase: CompletionDrawPhase };

export type PublicChroniclePart = {
  originStateVersion: number;
  startId: number;
  step: number;
  status: ChronicleSequenceStatus;
  owner: Side;
  sourceDefinitionId?: CardDefinitionId;
  receipt: ChronicleReceipt;
};

export function record(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function readExposureTargets(value: unknown): ExposureTarget[] | undefined {
  if (!Array.isArray(value)) return;
  const targets: ExposureTarget[] = [];
  for (const target of value) {
    if (!record(target) || !fields(target, ["definitionId", "serverId", "area", "index"]) ||
      !isCardDefinitionId(target.definitionId) ||
      !(target.serverId === "hq" || target.serverId === "rd" || target.serverId === "archives" || isRemoteServerId(target.serverId)) ||
      !(target.area === "root" || target.area === "ice") || !integer(target.index)) return;
    targets.push({ definitionId: target.definitionId, serverId: target.serverId, area: target.area, index: target.index });
  }
  if (new Set(targets.map(({serverId,area,index}) => `${serverId}:${area}:${index}`)).size !== targets.length) return;
  return targets;
}

function fields(value: Record<string, unknown>, expected: readonly string[]) {
  return (
    Object.keys(value).length === expected.length &&
    expected.every((key) => Object.hasOwn(value, key))
  );
}

export function integer(value: unknown): value is number {
  return typeof value === "number" && Number.isSafeInteger(value) && value >= 0;
}

export function readScopeExposureReaction(value: unknown): ScopeExposureReaction | undefined {
  if (!record(value)) return;
  if (value.decision === "pass" && fields(value,["decision"])) return {decision:"pass"};
  if ((value.decision === "use" || value.decision === "rez") && fields(value,["decision","sourceDefinitionId","paidCredits"]) &&
      isCardDefinitionId(value.sourceDefinitionId) && integer(value.paidCredits))
    return {decision:value.decision,sourceDefinitionId:value.sourceDefinitionId,paidCredits:value.paidCredits};
}
function readScopedExposure(value: Record<string,unknown>): ScopedExposureReceipt | undefined {
  const {phase,scope}=value;
  if (scope!=="all_ice_single_fort" && scope!=="one_card_each_of_distinct_forts") return;
  const base={kind:"exposure",scope} as const;
  const keys=["kind","phase","scope"];
  const reaction=value.reaction===undefined ? undefined : readScopeExposureReaction(value.reaction);
  if (value.reaction!==undefined && !reaction) return;
  const extra=reaction?{reaction}:{};
  if (reaction) keys.push("reaction");
  if (phase==="scopeSelection" && !reaction && integer(value.paidCredits) && fields(value,[...keys,"paidCredits"]))
    return {...base,phase,paidCredits:value.paidCredits};
  if (phase==="scopePrevention" && fields(value,keys)) return {...base,phase,...extra};
  if (phase==="scopeClosed" && !reaction && fields(value,keys)) return {...base,phase};
  if (phase==="scopeReview" || phase==="scopeResolved") {
    const targets=readExposureTargets(value.targets);
    if (!targets) return;
    if (scope==="all_ice_single_fort" ? targets.some((t,i)=>t.area!=="ice" || t.serverId!==targets[0]?.serverId || (i>0 && targets[i-1]!.index>=t.index)) :
        targets.length>5 || new Set(targets.map(t=>t.serverId)).size!==targets.length) return;
    if (phase==="scopeReview" && targets.length && fields(value,[...keys,"targets"])) return {...base,phase,targets,...extra};
    if (phase==="scopeResolved" && !targets.length) {
      if (value.paidCredits!==undefined && !reaction && integer(value.paidCredits) && fields(value,[...keys,"targets","paidCredits"]))
        return {...base,phase,targets:[],paidCredits:value.paidCredits};
      if (fields(value,[...keys,"targets"])) return {...base,phase,targets:[],...extra};
    }
  }
}

export function readAgendaPurgePayment(value: unknown): AgendaPurgePayment | undefined {
  if (!record(value) || !fields(value,["installCreditsPaid","rezAdditionalCreditsPaid","rezAgendaPointsPaid"]) ||
    !integer(value.installCreditsPaid) || !integer(value.rezAdditionalCreditsPaid) || !integer(value.rezAgendaPointsPaid)) return;
  return {installCreditsPaid:value.installCreditsPaid,rezAdditionalCreditsPaid:value.rezAdditionalCreditsPaid,rezAgendaPointsPaid:value.rezAgendaPointsPaid};
}
function readAgendaPurge(value: Record<string,unknown>): AgendaPurgeReceipt | undefined {
  const {phase,scoreStateVersion,revealedDefinitionIds,revealedIceCount}=value;
  if (!integer(scoreStateVersion) || scoreStateVersion===0 || !Array.isArray(revealedDefinitionIds) || !revealedDefinitionIds.every(isCardDefinitionId) || !integer(revealedIceCount) || revealedIceCount>revealedDefinitionIds.length) return;
  const keys=["kind","phase","scoreStateVersion","revealedDefinitionIds","revealedIceCount"];
  const base={kind:"agendaPurge" as const,scoreStateVersion,revealedDefinitionIds:[...revealedDefinitionIds],revealedIceCount};
  if (phase==="reviewOpened" && revealedDefinitionIds.length && fields(value,keys)) return {...base,phase};
  if (phase==="targetsOpened" && integer(value.installableCount) && value.installableCount>0 && value.installableCount<=revealedIceCount && fields(value,[...keys,"installableCount"])) return {...base,phase,installableCount:value.installableCount};
  if (phase!=="resolved" || !fields(value,[...keys,"results"]) || !Array.isArray(value.results) || value.results.length!==revealedDefinitionIds.length) return;
  const results:AgendaPurgeResult[]=[];
  for (const [i,r] of value.results.entries()) {
    if (!record(r) || r.revealIndex!==i || r.definitionId!==revealedDefinitionIds[i]) return;
    const common={revealIndex:i,definitionId:revealedDefinitionIds[i]!};
    if (r.kind==="trashed" && fields(r,["kind","revealIndex","definitionId"])) {results.push({...common,kind:r.kind});continue;}
    if (!(r.serverId==="hq" || r.serverId==="rd" || r.serverId==="archives" || isRemoteServerId(r.serverId))) return;
    const payment=readAgendaPurgePayment({installCreditsPaid:r.installCreditsPaid,rezAdditionalCreditsPaid:r.rezAdditionalCreditsPaid,rezAgendaPointsPaid:r.rezAgendaPointsPaid});
    const resultKeys=["kind","revealIndex","definitionId","serverId","installCreditsPaid","rezAdditionalCreditsPaid","rezAgendaPointsPaid"];
    if (!payment) return;
    if (r.kind==="installed" && integer(r.position) && fields(r,[...resultKeys,"position"])) results.push({...common,...payment,kind:r.kind,serverId:r.serverId,position:r.position});
    else if (r.kind==="installInterrupted" && fields(r,resultKeys)) results.push({...common,...payment,kind:r.kind,serverId:r.serverId});
    else return;
  }
  if (results.filter(r=>r.kind!=="trashed").length>revealedIceCount || new Set(results.filter(r=>r.kind==="installed").map(r=>`${r.serverId}:${r.position}`)).size!==results.filter(r=>r.kind==="installed").length) return;
  return {...base,phase,results};
}

/** Closed receipt. Private choices never name a candidate or selected zone. */
export function readTemporaryProgramInstallShape(value:unknown):TemporaryProgramInstallReceipt|undefined {
  if(!record(value)||value.kind!=="temporaryProgramInstall")return;
  const {kind,phase}=value;
  if(phase==="source"&&integer(value.paidCredits)&&integer(value.paidClicks)&&fields(value,["kind","phase","paidCredits","paidClicks"]))return {kind,phase,paidCredits:value.paidCredits,paidClicks:value.paidClicks};
  if((phase==="selection"||phase==="memory")&&fields(value,["kind","phase"]))return {kind,phase};
  if(phase==="installed"&&(value.zone==="stack"||value.zone==="heap")&&isCardDefinitionId(value.definitionId)&&value.creditsPaid===0&&value.shuffled===true&&Array.isArray(value.muTrashedDefinitionIds)&&value.muTrashedDefinitionIds.every(isCardDefinitionId)&&fields(value,["kind","phase","zone","definitionId","creditsPaid","shuffled","muTrashedDefinitionIds"]))return {kind,phase,zone:value.zone,definitionId:value.definitionId,creditsPaid:0,shuffled:true,muTrashedDefinitionIds:value.muTrashedDefinitionIds};
  if(phase==="returned"&&Array.isArray(value.results)&&value.results.length&&fields(value,["kind","phase","boundary","results"])){
    const boundary=value.boundary;
    if(!record(boundary)||!fields(boundary,["endingSide","endingTurnSerial","completionAction","completionActor"])||boundary.endingSide!=="runner"||!integer(boundary.endingTurnSerial)||(boundary.completionAction!=="end_turn"&&boundary.completionAction!=="resolve_choice")||(boundary.completionActor!=="runner"&&boundary.completionActor!=="corp")||(boundary.completionAction==="end_turn"&&boundary.completionActor!=="runner"))return;
    const results:TemporaryProgramReturnResult[]=[];
    for(const result of value.results){
      if(!record(result)||!fields(result,["sourceDefinitionId","installationOriginStateVersion","definitionId","trashedDefinitionIds"])||!isCardDefinitionId(result.sourceDefinitionId)||!integer(result.installationOriginStateVersion)||result.installationOriginStateVersion===0||!isCardDefinitionId(result.definitionId)||!Array.isArray(result.trashedDefinitionIds)||!result.trashedDefinitionIds.every(isCardDefinitionId))return;
      results.push({sourceDefinitionId:result.sourceDefinitionId,installationOriginStateVersion:result.installationOriginStateVersion,definitionId:result.definitionId,trashedDefinitionIds:result.trashedDefinitionIds});
    }
    if(new Set(results.map(r=>r.installationOriginStateVersion)).size!==results.length)return;
    return {kind,phase,boundary:{endingSide:boundary.endingSide,endingTurnSerial:boundary.endingTurnSerial,completionAction:boundary.completionAction,completionActor:boundary.completionActor},results};
  }
}

export function readCorpArchivesRecoveryShape(value:unknown):CorpArchivesRecoveryReceipt|undefined {
  if(!record(value)||value.kind!=="corpArchivesRecovery"||!record(value.profile))return;
  const {kind,phase}=value,p=value.profile;
  if(!fields(p,["mode","filter","selection","revealToRunner"]))return;
  if(!(p.mode==="operation"&&(p.filter==="all"&&p.selection==="one"&&p.revealToRunner===false||p.filter==="ice"&&p.selection==="any"&&p.revealToRunner===true)||p.mode==="activation"&&(p.filter==="ice"||p.filter==="upgrade")&&p.selection==="one"&&p.revealToRunner===true))return;
  const profile:CorpArchivesRecoveryProfile={mode:p.mode,filter:p.filter,selection:p.selection,revealToRunner:p.revealToRunner};
  if(phase==="opened"&&integer(value.paidCredits)&&integer(value.paidClicks)&&record(value.origin)&&fields(value,["kind","phase","profile","origin","paidCredits","paidClicks"])){
    const o=value.origin;
    if(!(profile.mode==="activation"&&o.kind==="installed"&&fields(o,["kind"])||profile.mode==="operation"&&(o.kind==="hq"&&fields(o,["kind"])||o.kind==="scored_agenda_hosted"&&isCardDefinitionId(o.hostDefinitionId)&&fields(o,["kind","hostDefinitionId"]))))return;
    return {kind,phase,profile,origin:o.kind==="scored_agenda_hosted"?{kind:o.kind,hostDefinitionId:o.hostDefinitionId as CardDefinitionId}:{kind:o.kind as "hq"|"installed"},paidCredits:value.paidCredits,paidClicks:value.paidClicks};
  }
  if(phase!=="completed"||!integer(value.movedCount)||profile.selection==="one"&&value.movedCount!==1)return;
  const movedCount=value.movedCount;
  if(!profile.revealToRunner&&fields(value,["kind","phase","profile","movedCount"]))return {kind,phase,profile,movedCount};
  if(profile.revealToRunner&&Array.isArray(value.revealedDefinitionIds)&&value.revealedDefinitionIds.length===movedCount&&value.revealedDefinitionIds.every(isCardDefinitionId)&&Array.isArray(value.revealedTitles)&&value.revealedTitles.length===movedCount&&value.revealedTitles.every(t=>typeof t==="string"&&t.length>0)&&fields(value,["kind","phase","profile","movedCount","revealedDefinitionIds","revealedTitles"]))return {kind,phase,profile,movedCount,revealedDefinitionIds:value.revealedDefinitionIds,revealedTitles:value.revealedTitles};
}

/** Shared public install selection: only a public ICE position (identity when known) or chosen subtype. */
export function readDirectStackInstallTarget(value:unknown):DirectStackInstallTarget|undefined {
  if(!record(value))return;
  if(value.kind==="subtype"&&typeof value.subtype==="string"&&value.subtype.length&&fields(value,["kind","subtype"]))return {kind:"subtype",subtype:value.subtype};
  if(value.kind==="ice"&&(value.serverId==="hq"||value.serverId==="rd"||value.serverId==="archives"||isRemoteServerId(value.serverId))&&integer(value.position)&&value.position>0&&(value.definitionId===undefined||isCardDefinitionId(value.definitionId))&&fields(value,["kind","serverId","position",...(value.definitionId===undefined?[]:["definitionId"])]))return {kind:"ice",serverId:value.serverId,position:value.position,...(value.definitionId!==undefined&&{definitionId:value.definitionId})};
}
export function readDirectStackInstallHost(value:unknown):DirectStackInstallHost|undefined{
  if(record(value)&&fields(value,["definitionId","zone","position"])&&isCardDefinitionId(value.definitionId)&&(value.zone==="programs"||value.zone==="hardware")&&integer(value.position)&&value.position>0)return {definitionId:value.definitionId,zone:value.zone,position:value.position};
}
export function readDirectHeapInstallPayment(value:unknown):DirectHeapInstallPayment|undefined{
  if(!record(value)||!fields(value,["normal","hosted","recurring","temporary","sourceDefinitionIds"])||!integer(value.normal)||!integer(value.hosted)||!integer(value.recurring)||!integer(value.temporary)||value.recurring>value.hosted||!Array.isArray(value.sourceDefinitionIds)||!value.sourceDefinitionIds.every(isCardDefinitionId)||new Set(value.sourceDefinitionIds).size!==value.sourceDefinitionIds.length||(value.hosted>0)!==(value.sourceDefinitionIds.length>0)||value.sourceDefinitionIds.length>value.hosted)return;
  return {normal:value.normal,hosted:value.hosted,recurring:value.recurring,temporary:value.temporary,sourceDefinitionIds:value.sourceDefinitionIds};
}
export function readDirectHeapInstallShape(value:unknown):DirectHeapInstallReceipt|undefined{
  if(!record(value)||value.kind!=="directStackInstall"||value.installCost!=="heap_discount"||value.phase!=="installed"||!isCardDefinitionId(value.definitionId)||!integer(value.creditsPaid)||!integer(value.paidCredits)||!integer(value.paidClicks)||value.paidClicks<1||value.sourceRemoved!==true)return;
  const payment=readDirectHeapInstallPayment(value.payment),target=value.target===null?null:readDirectStackInstallTarget(value.target),host=value.host===null?null:readDirectStackInstallHost(value.host);
  if(!payment||payment.normal+payment.hosted+payment.temporary!==value.creditsPaid||target===undefined||host===undefined||!fields(value,["kind","installCost","phase","definitionId","creditsPaid","paidCredits","paidClicks","sourceRemoved","payment","target","host"]))return;
  return {kind:"directStackInstall",installCost:"heap_discount",phase:"installed",definitionId:value.definitionId,creditsPaid:value.creditsPaid,paidCredits:value.paidCredits,paidClicks:value.paidClicks,sourceRemoved:true,payment,target,host};
}

function readReceipt(value: unknown): ChronicleReceipt | undefined {
  if (!record(value)) return;
  const { kind, effectId } = value;
  if (kind === "agendaPurge") return readAgendaPurge(value);
  if (kind === "runnerGripReturn") return readRunnerGripReturnShape(value);
  if (kind === "corpArchivesRecovery") return readCorpArchivesRecoveryShape(value);
  if (kind === "temporaryProgramInstall") return readTemporaryProgramInstallShape(value);
  if (kind === "directStackInstall") {
    const {phase, definitionId, creditsPaid, reserveSpent, reserveReturned,installCost}=value;
    if(installCost==="heap_discount")return readDirectHeapInstallShape(value);
    if(installCost!=="normal"&&installCost!=="two_reserved_credits")return;
    if (phase === "prepare" || phase === "selection" || phase === "memory" || phase === "target") {
      const opening=phase==="prepare"||phase==="selection"&&installCost==="normal";
      if(opening&&integer(value.paidCredits)&&integer(value.paidClicks)&&fields(value,["kind","phase","installCost","paidCredits","paidClicks"]))return {kind,phase,installCost,paidCredits:value.paidCredits,paidClicks:value.paidClicks};
      if(phase==="selection"&&installCost==="two_reserved_credits"){
        const ids=value.uninstalledDefinitionIds;
        if(!Array.isArray(ids)||ids.length!==2||!ids.every(isCardDefinitionId)||value.preShuffled!==true||!fields(value,["kind","phase","installCost","uninstalledDefinitionIds","preShuffled"]))return;
        return {kind,phase,installCost,uninstalledDefinitionIds:[ids[0]!,ids[1]!],preShuffled:true};
      }
      if(!opening&&fields(value,["kind","phase","installCost"]))return {kind,phase,installCost};
      return;
    }
    const reserves = integer(reserveSpent) && integer(reserveReturned);
    if (phase === "unavailable" && installCost==="two_reserved_credits" && reserves && reserveSpent === 0 && fields(value,["kind","phase","installCost","reserveSpent","reserveReturned"]))
      return {kind,phase,installCost,reserveSpent,reserveReturned};
    if (phase === "installed" && isCardDefinitionId(definitionId) && integer(creditsPaid)) {
      const target=value.target;
      const bound=readDirectStackInstallTarget(target);
      if(target!==undefined&&!bound)return;
      const keys=["kind","phase","installCost","definitionId","creditsPaid",...(bound?["target"]:[])];
      const base={kind,phase,installCost,definitionId,creditsPaid,...(bound&&{target:bound})} as const;
      if (installCost==="normal"&&fields(value,keys)) return base;
      if (installCost==="two_reserved_credits"&&reserves && reserveSpent+reserveReturned===2 && fields(value,[...keys,"reserveSpent","reserveReturned"])) return {...base,reserveSpent,reserveReturned};
    }
    return;
  }
  if (kind === "revealedStackInstall") {
    const { phase } = value;
    if (fields(value, ["kind", "phase"]) &&
      (phase === "opened" || phase === "offered" || phase === "trash_prevention" ||
       phase === "memory" || phase === "installed" || phase === "empty")) return { kind, phase };
    return;
  }
  if (kind === "stackInspection") {
    const { phase } = value;
    if ((phase === "opened" || phase === "empty") && fields(value, ["kind", "phase", "effectId"]) && integer(effectId))
      return { kind, phase, effectId };
    if ((phase === "selected" || phase === "ordered") && fields(value, ["kind", "phase"]))
      return { kind, phase };
    return;
  }
  if (kind === "exposure" && typeof value.phase === "string" && value.phase.startsWith("scope")) return readScopedExposure(value);
  if (kind === "exposure" && (value.phase === "selection" || value.phase === "fortSelection") &&
      fields(value, ["kind", "phase", "paidCredits"]) && integer(value.paidCredits))
    return { kind, phase: value.phase, paidCredits: value.paidCredits };
  if (kind === "exposure" && (value.phase === "selected" || value.phase === "fortTargetsSelected") &&
      fields(value, ["kind", "phase", "targets"])) {
    const targets = readExposureTargets(value.targets);
    if (targets) return {kind, phase:value.phase, targets};
  }
  if (kind === "exposure" && (value.phase === "breachReview" || value.phase === "breachObserved" || value.phase === "breachClosed") &&
      integer(value.runId) && value.breachId === `${value.runId}.breach`) {
    const {phase,runId,breachId}=value;
    if (phase === "breachClosed" && fields(value, ["kind","phase","runId","breachId"]))
      return {kind,phase,runId,breachId};
    if ((phase === "breachReview" || phase === "breachObserved") &&
        fields(value,["kind","phase","runId","breachId","targets","observations"])) {
      const targets=readExposureTargets(value.targets), observations=readExposureTargets(value.observations);
      if (targets?.length && observations?.length && targets.every(target=>observations.some(observation=>
        target.definitionId===observation.definitionId && target.serverId===observation.serverId && target.area===observation.area && target.index===observation.index)))
        return {kind,phase,runId,breachId,targets,observations};
    }
    return;
  }
  if (kind === "exposure" && (value.phase === "fortSelected" || value.phase === "fortDeclined") && fields(value, ["kind", "phase"]))
    return { kind, phase: value.phase };
  if (kind === "exposure" && fields(value, value.measurementIndex === undefined ? ["kind", "phase"] : ["kind", "phase", "measurementIndex"]) &&
      (value.measurementIndex === undefined || integer(value.measurementIndex)) &&
      (value.phase === "prevention" || value.phase === "revealed" || value.phase === "closed" || value.phase === "prevented"))
    return { kind, phase: value.phase, ...(value.measurementIndex !== undefined && { measurementIndex: value.measurementIndex }) };
  if (kind === "freeMaintenance" && fields(value, ["kind", "phase", "effectIds"]) &&
      (value.phase === "pending" || value.phase === "offered" || value.phase === "repaired" || value.phase === "declined" || value.phase === "unavailable") &&
      Array.isArray(value.effectIds) && value.effectIds.every(integer) &&
      new Set(value.effectIds).size === value.effectIds.length)
    return { kind, phase: value.phase, effectIds: value.effectIds };
  if (kind === "revealedSearchInstall") {
    const { phase, foundDefinitionIds } = value;
    if (value.searchSourceZone === "heap" && value.shuffled === false) {
      if (phase === "opened" && value.searchOnly === true &&
          fields(value, ["kind", "phase", "searchOnly", "searchSourceZone", "shuffled"]))
        return { kind, phase, searchOnly: true, searchSourceZone: "heap", shuffled: false };
      if (phase === "searched" && fields(value, ["kind", "phase", "searchSourceZone", "shuffled", "foundDefinitionIds"]) &&
          Array.isArray(foundDefinitionIds) && foundDefinitionIds.length === 1 && foundDefinitionIds.every(isCardDefinitionId))
        return { kind, phase, searchSourceZone: "heap", shuffled: false, foundDefinitionIds: [...foundDefinitionIds] };
      return;
    }
    if (value.gripTrashedCount !== undefined) {
      if (!integer(value.gripTrashedCount) || value.searchVisibility !== "private") return;
      if (phase === "opened" && value.searchOnly === true &&
          fields(value, ["kind", "phase", "searchOnly", "searchVisibility", "gripTrashedCount"]))
        return { kind, phase, searchOnly: true, searchVisibility: "private", gripTrashedCount: value.gripTrashedCount };
      if (phase === "searched" && value.foundCount === 0 &&
          fields(value, ["kind", "phase", "searchVisibility", "foundCount", "gripTrashedCount"]))
        return { kind, phase, searchVisibility: "private", foundCount: 0, gripTrashedCount: value.gripTrashedCount };
      return;
    }
    if (phase === "opened" && fields(value, ["kind", "phase"])) return { kind, phase };
    if (phase === "opened" && value.searchOnly === true && value.searchVisibility === "private" &&
        fields(value, ["kind", "phase", "searchOnly", "searchVisibility"]))
      return { kind, phase, searchOnly: true, searchVisibility: "private" };
    if (phase === "searched" && value.searchVisibility === "private" &&
        fields(value, ["kind", "phase", "searchVisibility", "foundCount"]) && integer(value.foundCount))
      return { kind, phase, searchVisibility: "private", foundCount: value.foundCount };
    if (phase === "opened" && value.searchOnly === true && fields(value, ["kind", "phase", "searchOnly"]))
      return { kind, phase, searchOnly: true };
    if ((phase === "found" || phase === "offered" || phase === "installing" || phase === "installed" ||
        phase === "declined" || phase === "unavailable" || phase === "empty" || phase === "searched") &&
        fields(value, ["kind", "phase", "foundDefinitionIds"]) && Array.isArray(foundDefinitionIds) &&
        foundDefinitionIds.every(isCardDefinitionId) && (phase === "searched" || (phase === "empty" ? foundDefinitionIds.length === 0 : foundDefinitionIds.length > 0)))
      return { kind, phase, foundDefinitionIds: [...foundDefinitionIds] };
    return;
  }
  if (kind === "discardPriceHq" && fields(value, ["kind", "phase"]) &&
      (value.phase === "choose" || value.phase === "shown" || value.phase === "done" || value.phase === "empty"))
    return { kind, phase: value.phase };
  if (kind === "turnStartTagRoll") {
    const { phase } = value;
    if (phase === "result" && fields(value, ["kind", "phase", "effectId"]) && integer(effectId))
      return { kind, phase, effectId };
    if ((phase === "opened" || phase === "pending" || phase === "declined") &&
      fields(value, ["kind", "phase"])) return { kind, phase };
    return;
  }
  if (kind === "completionDraw" && fields(value, ["kind", "profile", "phase"]) &&
      (value.profile === "maintenance" || value.profile === "installation" || value.profile === "damage") &&
      (value.phase === "opened" || value.phase === "result"))
    return { kind, profile: value.profile, phase: value.phase };
  if (
    kind === "effect" &&
    fields(value, ["kind", "effectId"]) &&
    integer(effectId)
  )
    return { kind, effectId };
  if (
    (kind === "creditGainOpened" ||
      kind === "creditGainResolved" ||
      kind === "withdrawalOpened" ||
      kind === "withdrawalResolved" ||
      kind === "drawReplacementOpened" ||
      kind === "drawReplacementResolved" ||
      kind === "drawInstall") &&
    fields(value, ["kind"])
  )
    return { kind };
  return;
}

/** A malformed part can still identify a sequence to quarantine. */
export function chronicleSequenceKey(value: unknown): string | undefined {
  if (
    !record(value) ||
    !integer(value.originStateVersion) ||
    !integer(value.startId)
  )
    return;
  return `${value.originStateVersion}:${value.startId}`;
}

/** Closed shape at the public boundary. Never copy unrecognised keys. */
export function readPublicChroniclePart(
  value: unknown,
): PublicChroniclePart | undefined {
  if (!record(value)) return;
  const {
    originStateVersion,
    startId,
    step,
    status,
    owner,
    sourceDefinitionId,
  } = value;
  const keys = [
    "originStateVersion",
    "startId",
    "step",
    "status",
    "owner",
    "receipt",
  ];
  if (sourceDefinitionId !== undefined) keys.push("sourceDefinitionId");
  const receipt = readReceipt(value.receipt);
  if (
    !fields(value, keys) ||
    !receipt ||
    (receipt.kind==="directStackInstall"&&receipt.installCost==="heap_discount"&&(step!==0||status!=="completed"||owner!=="runner"||startId!==CHRONICLE_START_SLOTS.directStackInstall||!isCardDefinitionId(sourceDefinitionId)))||
    !integer(originStateVersion) ||
    originStateVersion === 0 ||
    !integer(startId) ||
    !integer(step) ||
    (sourceDefinitionId !== undefined &&
      !isCardDefinitionId(sourceDefinitionId)) ||
    (owner !== "corp" && owner !== "runner") ||
    (status !== "open" &&
      status !== "completed" &&
      status !== "declined" &&
      status !== "aborted")
  )
    return;
  return {
    originStateVersion,
    startId,
    step,
    status,
    owner,
    receipt,
    ...(sourceDefinitionId !== undefined ? { sourceDefinitionId } : {}),
  };
}
