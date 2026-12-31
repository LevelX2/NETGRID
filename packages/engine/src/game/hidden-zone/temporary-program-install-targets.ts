import { definitionFor } from "../state/card-server-lookup";
import { runnerMemoryLimit } from "../../ability-engine/effective-values";
import { runnerProgramUsesMemory } from "../../mechanics/runner-program-memory-state";
import { canInstallHiddenZoneProgram } from "../install/hidden-zone-program-admission";
import type { CardInstanceId, CardDefinition, ChoiceRequest, GameState } from "@netgrid/shared";
type SearchInstallSourceZone = "heap" | "stack";
type TemporaryProgramTargetHost={state:Pick<GameState,"runner">;cards:{definitionFor:(cardId:CardInstanceId)=>CardDefinition};install:{canInstallRunnerProgramFromZone:(cardId:CardInstanceId,zone:SearchInstallSourceZone,installCost:"free")=>boolean}};

export function temporaryProgramInstallableProgramIds(
  host: TemporaryProgramTargetHost,
  zone: SearchInstallSourceZone,
): CardInstanceId[] {
  const source =
    zone === "heap" ? host.state.runner.heap : host.state.runner.stack;
  return source.filter((cardId) => {
    const definition = host.cards.definitionFor(cardId);
    return (
      definition.type === "program" &&
      host.install.canInstallRunnerProgramFromZone(cardId, zone, "free")
    );
  });
}

export function temporaryProgramInstallSourceOptions(
  host: TemporaryProgramTargetHost,
): ChoiceRequest["options"] {
  const options: ChoiceRequest["options"] = [];
  if (temporaryProgramInstallableProgramIds(host, "heap").length > 0)
    options.push({ id: "source_heap", label: "Heap", value: "heap" });
  if (temporaryProgramInstallableProgramIds(host, "stack").length > 0)
    options.push({ id: "source_stack", label: "Stack", value: "stack" });
  return options;
}

/** The same admission and target owner, independently of runtime composition. */
export function currentTemporaryProgramInstallTargets(state:GameState,zone:SearchInstallSourceZone):CardInstanceId[]{
  return temporaryProgramInstallableProgramIds({state,cards:{definitionFor:id=>definitionFor(state,id)},install:{canInstallRunnerProgramFromZone:(id,source,cost)=>canInstallHiddenZoneProgram({definitionFor,runnerMemoryLimit,runnerProgramUsesMemory},state,id,source,cost)}},zone);
}
