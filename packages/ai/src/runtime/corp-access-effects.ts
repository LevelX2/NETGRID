import {
  planningCardByDefinitionId,
  type PlanningCardView,
} from "@netgrid/cards/planning";

type Effect = NonNullable<PlanningCardView["engine"]["accessEffects"]>[number];

export function accessEffectsInZone(
  definitionId: number,
  zone: "installed" | "hq",
) {
  return (
    planningCardByDefinitionId(definitionId)?.engine.accessEffects?.filter(
      (effect) =>
        effect.kind === "on_access" &&
        effect.sourceZones.includes(zone) &&
        !effect.ignoreIfAccessedFrom?.includes(zone),
    ) ?? []
  );
}

export function installedAccessActivation(effect: Effect, agenda: boolean) {
  return (
    effect.installedSourceActivation ??
    (agenda ? "any_rez_state" : "requires_rezzed")
  );
}

export function activeAccessEffects(
  effects: readonly Effect[],
  agenda: boolean,
  rezzed: boolean | undefined,
) {
  return effects.filter((effect) => {
    const mode = installedAccessActivation(effect, agenda);
    return (
      mode === "any_rez_state" ||
      (rezzed !== undefined &&
        mode === (rezzed ? "requires_rezzed" : "unrezzed_only"))
    );
  });
}
