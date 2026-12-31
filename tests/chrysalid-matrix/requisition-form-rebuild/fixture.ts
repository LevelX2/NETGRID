import {
  createGameAfterSetup,
  getLegalActions,
} from "../../../packages/engine/src/index";
import { DEMO_DECKS, type GameState } from "../../../packages/shared/src/index";
import {
  moveRunnerCardToGrip,
  putCorpIceOnServer,
  putCorpRootInRemote,
  toRunnerTurnFromCorpMain,
} from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import { apply, finishRun, offer } from "../lobe-yank/fixture";
import { prepareScopeHeapGrant } from "../what-you-dont-know/fixture";
export { apply, offer, assertReplay } from "../lobe-yank/fixture";

export const runnerDeck = {
  ...DEMO_DECKS.demo_runner_001,
  id: "cm-r035-runner",
  cards: [...DEMO_DECKS.demo_runner_001.cards, { id: 1072, quantity: 1 }],
};
export function scenario({prevent=false,knownAll=false,twin=false,heapGrant=false}:{prevent?:boolean;knownAll?:boolean;twin?:boolean;heapGrant?:boolean}={}) {
  let state = createGameAfterSetup({
    seed: "cm-r035",
    runnerDeck:heapGrant?{...runnerDeck,cards:[...runnerDeck.cards,{id:1300,quantity:1}]}:runnerDeck,
    corpDeck: {
      ...DEMO_DECKS.demo_corp_001,
      cards: [
        ...DEMO_DECKS.demo_corp_001.cards,
        ...[1001, 449, 435, 491, 462, 455, 450, 448, ...(prevent?[114]:[])].map((id) => ({
          id,
          quantity: 1,
        })),
      ],
    },
  });
  state = apply(
    state,
    offer(state, "corp", (a) => a.type === "mandatory_draw"),
  );
  const root = putCorpRootInRemote(state, 1001);
  for (const id of ["r2", "r3", "r4"] as const)
    state.corp.servers.push({
      id,
      kind: "remote",
      label: id,
      ice: [],
      root: [],
    });
  const ice = putCorpIceOnServer(state, "r1", 449);
  const other = putCorpIceOnServer(state, "rd", 435);
  const unselected=putCorpIceOnServer(state, "r2", 491);
  if (twin) state.cardInstances[unselected]!.definitionId=448;
  putCorpIceOnServer(state, "r3", 462);
  putCorpIceOnServer(state, "r4", 455);
  putCorpIceOnServer(state, "hq", 450);
  const preventer=prevent?putCorpRootInRemote(state,114):undefined;
  if (preventer) {state.cardInstances[preventer]!.rezzed=true;state.cardInstances[preventer]!.faceup=true;}
  if (knownAll) for(const server of state.corp.servers) for(const id of [...server.ice,...server.root]) {state.cardInstances[id]!.faceup=true;state.cardInstances[id]!.rezzed=true;}
  state = toRunnerTurnFromCorpMain(state);
  if(prevent)state.corp.credits=12;
  state.runner.credits = 12;
  const source = moveRunnerCardToGrip(state, 1072);
  const grant=heapGrant?prepareScopeHeapGrant(state,source):undefined;
  return { state, source, root, ice, other,preventer,unselected,grant };
}
export function archives(s: GameState) {
  return finishRun(
    apply(
      s,
      offer(
        s,
        "runner",
        (a) => a.type === "start_run" && a.payload?.serverId === "archives",
      ),
    ),
  );
}
export function play(s: GameState, source: string) {
  return apply(
    s,
    offer(s, "runner", (a) => a.type === "play_event" && a.source === source),
  );
}
export function opened() {
  const f = scenario();
  const success = archives(f.state);
  return { ...f, success, opened: play(success, f.source) };
}
export function choose(s: GameState, selectedOptionIds: string[]) {
  return apply(
    s,
    offer(s, "runner", (a) => a.type === "resolve_choice"),
    { choiceId: s.pendingChoice!.choiceId, selectedOptionIds },
  );
}
export function hasPlay(s: GameState, source: string) {
  return getLegalActions(s, "runner").some(
    (a) => a.type === "play_event" && a.source === source,
  );
}

/** Native successful Archives action, real chosen per-fort positions, and
 * actual prevention/zero/review closure. Only starting board is controlled. */
export function scopedDistinctMinimal(mode:"mixed"|"multiple"|"zero"|"none",twin=false,heapGrant=false) {
  const f=scenario({prevent:mode==="mixed",knownAll:mode==="none",twin,heapGrant});
  const success=archives(f.state),playOffer=offer(success,"runner",a=>a.type==="play_event"&&a.source===f.source);
  if(heapGrant && (playOffer.payload?.runnerHeapTopPlayGrantSourceId!==f.grant || playOffer.payload?.runnerHeapTopPlayGrantDefinitionId!==1300))throw Error("native_scope_heap_grant_offer_missing");
  const opened=apply(success,playOffer);const steps=[opened];let state=opened;
  if(mode!=="none") {
    const options=opened.pendingChoice!.options;
    const ids=mode==="zero"?[]:[options.find(o=>o.metadata?.targetServerId==="r1"&&o.metadata?.optionKind==="root")!.id,options.find(o=>o.metadata?.targetServerId==="rd")!.id];
    state=choose(state,ids);steps.push(state);
    if(mode==="mixed") {for(const id of [`department_${f.preventer}`,"pass"]) {state=apply(state,offer(state,"corp",a=>a.type==="resolve_choice"),{choiceId:state.pendingChoice!.choiceId,selectedOptionIds:[id]});steps.push(state);}}
    if(state.pendingChoice){state=choose(state,["done"]);steps.push(state);}
  }
  return {...f,success,opened,steps,done:state,playOffer};
}
