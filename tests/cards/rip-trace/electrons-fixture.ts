import { observedDoorwayFixture } from "../observed-doorway/fixture";
import { apply } from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";

export function electronsFixture(total: number) {
  const f = observedDoorwayFixture(false, 1144, 248, {
    first: Math.max(0, total - 1),
    second: { definitionId: 226, counters: total > 0 ? 1 : 0 },
  });
  const result = apply(f.encounter, "runner", (a) => a.type === "continue_run");
  const receipt = result.eventLog
    .at(-1)
    ?.publicPayload.resolvedEffects?.find(
      (effect) =>
        effect.sourceDefinitionId === 1144 &&
        effect.kind === "resolve_subroutine",
    );
  if (typeof receipt?.dieRoll !== "number")
    throw Error("Wall of Electrons die receipt missing");
  return { ...f, result, receipt, dieRoll: receipt.dieRoll };
}
