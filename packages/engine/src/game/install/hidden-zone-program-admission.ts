import type { CardDefinition, CardInstanceId, GameState } from "@netgrid/shared";
import { programInstallTargets } from "./runner-program-install-targets";
import { runnerInstalledProgramMemoryCost, runnerProgramInstallMemoryReachable } from "./runner-program-install-memory";
import { runnerInstallCreditCost } from "../payment/runner-install-cost";

export type HiddenZoneProgramAdmission = {
  definitionFor:(state:GameState,cardId:CardInstanceId)=>CardDefinition;
  runnerProgramUsesMemory:(state:GameState,cardId:CardInstanceId)=>boolean;
  runnerMemoryLimit:(state:GameState)=>number;
  availableRunnerProgramInstallCredits?:(state:GameState)=>number;
};

/** Existing zone, target, payment and memory admission shared by offers and current bindings. */
export function canInstallHiddenZoneProgram(
  deps:HiddenZoneProgramAdmission,
  state:GameState,
  cardId:CardInstanceId,
  zone:"heap"|"stack",
  installCost:"normal"|"free"|"two_reserved_credits",
):boolean {
  if(!state.runner[zone].includes(cardId))return false;
  const definition=deps.definitionFor(state,cardId);
  if(definition.type!=="program"||programInstallTargets(state,definition).length===0)return false;
  if(installCost!=="free"){
    const available=deps.availableRunnerProgramInstallCredits?.(state);
    if(available===undefined)return false;
    if(available<(installCost==="two_reserved_credits"?Math.max(0,runnerInstallCreditCost(state,cardId,definition)-2):(definition.installCost??0)))return false;
  }
  return runnerProgramInstallMemoryReachable({
    memoryUsed:state.runner.memoryUsed,targetMemoryCost:definition.memoryCost??0,memoryLimit:deps.runnerMemoryLimit(state),
    trashableMemoryCosts:state.runner.rig.programs.map(id=>deps.runnerProgramUsesMemory(state,id)?runnerInstalledProgramMemoryCost(state.cardInstances[id],deps.definitionFor(state,id)):0),
  });
}
