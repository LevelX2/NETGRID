import { getLegalActions } from "../../../packages/engine/src/index";
import {
  addCorpCardToHqForTest,
  addInstalledRunnerProgramForTest,
} from "../../../packages/engine/src/test-fixtures/index-test-helpers";
import {
  onrV1Game, toRunnerTurn, toCorpTurnFromRunnerMain,
} from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import type { GameState } from "../../../packages/shared/src/index";
import { apply, assertReplay, choose, offer } from "../selective-power-spike/fixture";
export { apply, assertReplay, choose, offer };
export const SERVICE = 1056;
export const RD_TRASH = 1155;

export function servicePosition(nonEmpty = false, seed="native") {
  let state = toRunnerTurn(onrV1Game(`archives-service:${seed}:${nonEmpty}`));
  state.matchId = `archives-service:${seed}:${nonEmpty}`;
  const source = addInstalledRunnerProgramForTest(state,SERVICE,"storage");
  state.runner.rig.programs=state.runner.rig.programs.filter(id=>id!==source);
  state.runner.rig.resources.push(source);
  state.cardInstances[source]!.zone={side:"runner",zone:"rig"};
  if (nonEmpty) {
    const hidden=addCorpCardToHqForTest(state,491,"parcel");
    state.corp.hq=state.corp.hq.filter(id=>id!==hidden);
    state.corp.archives.push(hidden);
    state.cardInstances[hidden]!.zone={side:"corp",zone:"archives"};
  } else {
    for(const id of state.corp.archives) {
      state.corp.rd.push(id);
      state.cardInstances[id]!.zone={side:"corp",zone:"rd"};
    }
    state.corp.archives=[];
  }
  return {state,source};
}
export function archiveAbility(state:GameState,source:string) {
  return offer(state,"runner",a=>a.type==="activated_card_ability" && a.source===source && a.payload?.archiveServiceOnEmptyArchives===true);
}
export function makeServiceRun(state:GameState,source:string) {
  let next=apply(state,archiveAbility(state,source));
  for (let i=0;i<18 && next.run;i++) {
    const a = getLegalActions(next,"corp").find(a=>a.type==="decline_rez" || a.type==="continue_run") ??
      getLegalActions(next,"runner").find(a=>["continue_run","access_card","decline_trash","end_access"].includes(a.type));
    if (!a) break;
    next=apply(next,a);
  }
  return next;
}
export function corpFromRunner(state:GameState) {
  const turn=toCorpTurnFromRunnerMain(state);
  return turn.timingPoint==="corp_draw.mandatory_draw" ?
    apply(turn,offer(turn,"corp",a=>a.type==="mandatory_draw")) : turn;
}
export function removeOffer(state:GameState) {
  return getLegalActions(state,"corp").find(a=>a.payload?.corpAbility==="remove_archive_service_counter");
}
