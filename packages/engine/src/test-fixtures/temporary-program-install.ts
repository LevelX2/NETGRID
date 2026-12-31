import type { CardInstanceId, GameState } from "@netgrid/shared";
import { createGameAfterSetup } from "../index";
import {
  apply,
  applyChoice,
  applyChoices,
  findCard,
  MECHANIC_SMOKE_DECKS,
  installRunnerResourceForTest,
  installRunnerProgramCopyForTest,
  moveRunnerCardToGrip,
  removeEverywhere,
  putCorpRootInRemote,
  putCorpIceOnServer,
  putCorpCardOnTopOfRd,
  toRunnerTurn,
} from "./mechanic-smoke-fixtures";

export function temporaryProgramInstall(
  origin: "stack" | "heap",
  program: 213 | 597 = 213,
  grantPlay = false,
  fullMemory = false,
  dualUse = false,
  grantAvailable = grantPlay,
  hostedPayment = false,
  interruptedReturn = false,
  damageReturn = false,
  departure?: "guest" | "host" | "microtech",
) {
  const { runner, corp } = MECHANIC_SMOKE_DECKS.globalModifiers;
  let before = toRunnerTurn(createGameAfterSetup({
    seed: `temporary-install-${origin}-${program}`,
    runnerDeck: {
      ...runner,
      cards: [
        { id: 322, quantity: dualUse ? 2 : 1 },
        { id: 213, quantity: 2 },
        { id: 343, quantity: 1 },
        ...(grantAvailable ? [{id:1300,quantity:1}] : []),
        ...(fullMemory ? [{id:597,quantity:4}] : []),
        ...(dualUse ? [{id:315,quantity:1}] : []),
        ...(hostedPayment ? [{id:56,quantity:1}] : []),
        ...(interruptedReturn ? [{id:373,quantity:1}] : []),
        ...(damageReturn ? [{id:732,quantity:1}] : []),
        ...runner.cards,
      ],
    },
    corpDeck: interruptedReturn?{...corp,cards:[{id:545,quantity:1},...corp.cards]}:departure?{...corp,cards:[{id:445,quantity:1},...corp.cards]}:corp,
  }));
  before.runner.credits = 20;
  for (const id of before.runner.grip.splice(0)) {
    before.cardInstances[id]!.zone = { side: "runner", zone: "stack" };
    before.runner.stack.push(id);
  }
  const preview = moveRunnerCardToGrip(before, 322);
  const guest = moveRunnerCardToGrip(before, 591);
  if(dualUse)moveRunnerCardToGrip(before,315);
  const otherPreview=dualUse?before.runner.stack.find(id=>before.cardInstances[id]!.definitionId===322):undefined;
  if(otherPreview){removeEverywhere(before,otherPreview);before.runner.grip.push(otherPreview);before.cardInstances[otherPreview]!.zone={side:"runner",zone:"grip"};}
  const target = findCard(before, program);
  removeEverywhere(before, target);
  before.runner[origin].push(target);
  before.cardInstances[target]!.zone = { side: "runner", zone: origin };
  before.cardInstances[target]!.faceup = origin === "heap";
  const secondHost = before.runner.stack.find(
    (id) => id !== target && before.cardInstances[id]!.definitionId === 213,
  )!;
  removeEverywhere(before, secondHost);
  before.runner.grip.push(secondHost);
  before.cardInstances[secondHost]!.zone = { side: "runner", zone: "grip" };

  if(interruptedReturn){
    // Synthetic valid initial end-turn-tag position; actual return will occur
    // only after the real offered prevention/pass followup.
    const omni=putCorpRootInRemote(before,545);
    before.cardInstances[omni]!.faceup=true;before.cardInstances[omni]!.rezzed=true;
    installRunnerResourceForTest(before,373);
    before.runner.tags=1;
    before.runnerTurnFlags={...before.runnerTurnFlags,stoleAgendaThisTurn:false,stoleAgendaLastTurn:false,runnerReceivedTagThisTurn:true};
  }
  if(damageReturn){installRunnerResourceForTest(before,383);installRunnerResourceForTest(before,732);}
  if(grantAvailable)installRunnerResourceForTest(before,1300);
  if(grantPlay){
    removeEverywhere(before,preview);
    before.runner.heap.push(preview);
    before.cardInstances[preview]!.zone={side:"runner",zone:"heap"};
    before.cardInstances[preview]!.faceup=true;
  }
  if(hostedPayment){const port=moveRunnerCardToGrip(before,56);before=apply(before,"runner",a=>a.type==="install_card"&&a.payload?.cardId===port);}
  if(departure){
    // Prepared valid pre-Play position. Every subsequent lifecycle step is a
    // real offered action; no direct program/host departure or storage mutation.
    before.runner.clicks=10;
    before.corp.credits=20;
    putCorpIceOnServer(before,"rd",445);
    putCorpCardOnTopOfRd(before,596);
    if(departure==="microtech"){
      const drive=moveRunnerCardToGrip(before,343);
      before=apply(before,"runner",a=>a.type==="install_card"&&a.payload?.cardId===drive);
    }
  }
  const installedBefore = fullMemory ? Array.from({length:4},()=>installRunnerProgramCopyForTest(before,597)) : [];
  const played = apply(before, "runner", (a) =>
    a.type === "play_event" && a.payload?.cardId === preview,
  );
  const chosen = applyChoice(played, "runner", `source_${origin}`);
  const selected = applyChoice(chosen, "runner", `card_${target}`);
  const installed = fullMemory ? applyChoice(selected,"runner",`card_${installedBefore[0]}`) : selected;
  return { before, played, chosen, selected, preview, otherPreview, target, guest, secondHost, installed, installedBefore };
}

export function installOnHost(
  state: GameState,
  card: CardInstanceId,
  host: CardInstanceId,
) {
  return apply(state, "runner", (a) =>
    a.type === "install_card" && a.payload?.cardId === card &&
    a.payload.hostOnCardId === host,
  );
}

export function endTemporaryTurn(state: GameState) {
  return apply(state, "runner", (a) => a.type === "end_turn");
}

/** A prepared ordinary ICE encounter followed exclusively by native offers. */
export function temporaryProgramDeparture(departure:"guest"|"host"|"microtech"){
  const f=temporaryProgramInstall("stack",213,false,false,false,false,false,false,false,departure);
  const hosted=installOnHost(f.installed,f.guest,f.target);
  const run=apply(hosted,"runner",a=>a.type==="start_run"&&a.payload?.serverId==="rd");
  const rezzed=apply(run,"corp",a=>a.type==="rez_ice"&&rezzedDefinition(run,a.source)===445);
  const choice=apply(rezzed,"runner",a=>a.type==="continue_run");
  const discarded=applyChoice(choice,"corp",`card_${departure==="guest"?f.guest:f.target}`);
  let departed=discarded;
  let backupChoice:GameState|undefined;
  let backup:GameState|undefined;
  if(departure==="microtech"){
    const replacement=discarded.pendingChoice?.options.find(o=>o.id.startsWith("microtech_backup_drive_"));
    if(!replacement)throw Error("Missing actual Microtech replacement offer");
    backupChoice=applyChoice(discarded,"runner",replacement.id);
    // The chosen physical host is stored; the guest follows its actual trash.
    backup=applyChoices(backupChoice,"runner",[f.target]);
    departed=backup;
  }
  const runEnded=apply(departed,"runner",a=>a.type==="continue_run");
  let recovered:GameState|undefined;
  let reinstalled:GameState|undefined;
  if(departure==="microtech"){
    const drive=runEnded.runner.rig.hardware.find(id=>runEnded.cardInstances[id]?.definitionId===343)!;
    recovered=apply(runEnded,"runner",a=>a.type==="activated_card_ability"&&a.payload?.cardId===drive);
    reinstalled=apply(recovered,"runner",a=>a.type==="install_card"&&a.payload?.cardId===f.target);
  }
  const ended=endTemporaryTurn(reinstalled??runEnded);
  return {...f,hosted,run,rezzed,choice,discarded,backupChoice,backup,departed,runEnded,recovered,reinstalled,ended};
}

function rezzedDefinition(state:GameState,id:CardInstanceId){return state.cardInstances[id]?.definitionId;}
