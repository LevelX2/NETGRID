import { removeFromAllZones } from "../../../packages/engine/src/game/state/zone-mutation";
import { addInstalledRunnerProgramForTest } from "../../../packages/engine/src/test-fixtures/index-test-helpers";
import { apply } from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import { gladiatorEncounter } from "../gladiator-2-0/fixture";
import { decoder, labyrinth } from "../labyrinth/fixture";

export const thorns = 1130;
export function thornsRoute({
  shield = false,
  emptyGrip = false,
  credits = 6,
} = {}) {
  const f = gladiatorEncounter({
    contest: true,
    credits,
    definitionId: labyrinth,
    rezCost: 8,
    breakerDefinitionId: decoder,
    outer: { definitionId: thorns, rezCost: 4 },
    caseId: `thorns-${shield}-${emptyGrip}`,
    configure(state) {
      if (shield) addInstalledRunnerProgramForTest(state, 240, "force-shield");
      if (emptyGrip)
        for (const id of state.runner.grip.slice()) {
          removeFromAllZones(state, id);
          state.runner.heap.push(id);
          state.cardInstances[id]!.zone = { side: "runner", zone: "heap" };
          state.cardInstances[id]!.faceup = true;
        }
    },
  });
  const outerPassed = apply(
    f.encounter,
    "runner",
    (a) => a.type === "continue_run",
  );
  const innerApproach = apply(
    outerPassed,
    "runner",
    (a) => a.type === "continue_run",
  );
  const inner = apply(
    innerApproach,
    "corp",
    (a) => a.type === "rez_ice" && a.source === f.ice,
  );
  return { ...f, inner, outerPassed, innerApproach };
}

export const thornsViaDreff = () =>
  gladiatorEncounter({
    definitionId: thorns,
    rezCost: 4,
    temporary: true,
    contest: true,
  });
