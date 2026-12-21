import { getLegalActions } from "../../../packages/engine/src/index";
import {
  addCorpCardToHqForTest, addRezzedCorpRootForTest,
} from "../../../packages/engine/src/test-fixtures/index-test-helpers";
import { onrV1Game } from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import { apply, offer, assertReplay } from "../../maintenance-window/repair-reactive-group/fixture";
import type { GameState } from "../../../packages/shared/src/index";

export { apply, offer, assertReplay };
export const VAULT = 1003;
export const DAY = 500;
export const NIGHT = 507;
export const WALL = 491;
export function vaultPosition(advancements = 6, suffix="native") {
  let state = onrV1Game(`vault:${advancements}:${suffix}`);
  state.matchId = `vault:${advancements}:${suffix}`;
  state = apply(state, offer(state,"corp",a=>a.type==="mandatory_draw"));
  const vault = addRezzedCorpRootForTest(state,VAULT,"r1","vault");
  const source = state.cardInstances[vault]!;
  source.advancementCounters = advancements;
  source.faceup=false;
  source.rezzed=false;
  state.corp.credits = 5;
  const hq = addCorpCardToHqForTest(state,DAY,"vault_day");
  const archives = addCorpCardToHqForTest(state,NIGHT,"vault_night");
  const nonOperation = addCorpCardToHqForTest(state,WALL,"vault_wall");
  for (const id of [archives,nonOperation]) {
    state.corp.hq = state.corp.hq.filter(x=>x!==id);
    state.corp.archives.push(id);
    state.cardInstances[id]!.zone = { side:"corp",zone:"archives" };
  }
  return {state,vault,hq,archives,nonOperation};
}
export function score(state:GameState,id:string) {
  return apply(state,offer(state,"corp",a=>a.type==="score_agenda" && a.source===id));
}
export function hostOperations(state: GameState,ids: string[]) {
  const choice = state.pendingChoice!;
  return apply(state,offer(state,"corp",a=>a.type==="resolve_choice"),{
    choiceId:choice.choiceId,selectedOptionIds:ids.map(id=>`host:${id}`),
  });
}
export function playOffers(state:GameState,id:string) {
  return getLegalActions(state,"corp").filter(a=>a.type==="play_operation" && a.source===id);
}
