import { applyAction, getLegalActions } from "../index";
import { onrV1Game, toRunnerTurn } from "./mechanic-smoke-fixtures";
import { placeProgramsOnMicrotechBackupDrive } from "../game/state/microtech-backup";
import type { CardInstanceId, GameState, PlayerAction } from "@netgrid/shared";

export type GripReturnSource = 377 | 343;
export const gripReturnZone = (source: GripReturnSource) => source === 377 ? "heap" : "hosted_on_source";
export function gripReturnAction(state: GameState, source: CardInstanceId) {
  return getLegalActions(state, "runner").find(a => a.type === "activated_card_ability" && a.source === source &&
    (a.payload?.cardImplementationEffectKind === "move_top_trash_to_grip" || a.payload?.cardImplementationEffectKind === "move_top_hosted_program_to_grip"));
}
export function gripReturnApply(state: GameState, actionId: string): GameState {
  const action: PlayerAction = {matchId: state.matchId, side: "runner", actionId, clientKnownStateVersion: state.stateVersion};
  const result = applyAction(state, action);
  if (!result.ok) throw Error(`${result.error.code}: ${result.error.message}`);
  return result.state;
}
/** Prepared native board position. Storage is provided by its real existing owner, not a played storage sequence; actual return uses offered actions. */
export function runnerGripReturnPosition(source: GripReturnSource, variant=0, sameDefinition=false) {
  const before=toRunnerTurn(onrV1Game(`runner-grip-return-${source}`));
  before.runner.credits=12;
  before.runner.clicks=4;
  const sourceCardId=`grip-return-source-${source}` as CardInstanceId;
  before.cardInstances[sourceCardId]={instanceId:sourceCardId,definitionId:source,owner:"runner",controller:"runner",zone:{side:"runner",zone:"rig"},faceup:true,rezzed:true,advancementCounters:0,strengthModifier:0};
  (source===377?before.runner.rig.resources:before.runner.rig.hardware).push(sourceCardId);
  const targetDefinitions = [248, sameDefinition ? 248 : 281];
  const targets=targetDefinitions.map((definitionId,i)=>{
    const id=`grip-return-${source}-target-${i}` as CardInstanceId;
    before.cardInstances[id]={instanceId:id,definitionId,owner:"runner",controller:"runner",zone:{side:"runner",zone: source===377?"heap":"rig"},faceup:true,rezzed:true,advancementCounters:0,strengthModifier:0};
    (source===377?before.runner.heap:before.runner.rig.programs).push(id);
    return id;
  });
  if(source===343)placeProgramsOnMicrotechBackupDrive(before,sourceCardId,targets);
  // Controlled hidden twins: existing unrelated Grip card differs only in private definition.
  const twinId=before.runner.grip[0]!;
  if(variant)before.cardInstances[twinId]!.definitionId=variant===1?596:588;
  const offered=gripReturnAction(before,sourceCardId);
  return {before,sourceCardId,targets,targetDefinitions,offered,twinId};
}
export function runnerGripReturnFixture(source: GripReturnSource, variant=0, sameDefinition=false) {
  const f=runnerGripReturnPosition(source,variant,sameDefinition);
  if(!f.offered)throw Error("Grip return offer absent");
  const after=gripReturnApply(f.before,f.offered.actionId);
  const second=gripReturnAction(after,f.sourceCardId);
  if(!second)throw Error("Second native Grip return offer absent");
  const completed=gripReturnApply(after,second.actionId);
  return {...f,after,completed,second};
}
