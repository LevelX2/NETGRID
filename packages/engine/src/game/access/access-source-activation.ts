import type { CardInstance, CardDefinition } from "@netgrid/shared";
import type {
  CardAccessEffectImplementation,
  CardAccessZone,
} from "../../ability-engine/definition-types";

export function accessSourceActive(
  card: CardInstance,
  definition: CardDefinition,
  effect: CardAccessEffectImplementation,
  accessZone: CardAccessZone,
): boolean {
  if (card.maintenance) return false;
  if (accessZone !== "installed") return true;
  const rezzed = card.rezzed === true;
  // Agendas cannot be rezzed.  Their printed on-access effect is therefore
  // active while installed unless the CardSpec says otherwise.  Rezzable
  // sources remain fail-closed on the established rezzed default.
  const activation =
    effect.installedSourceActivation ??
    (definition.type === "agenda" ? "any_rez_state" : "requires_rezzed");
  switch (activation) {
    case "requires_rezzed":
      return rezzed;
    case "unrezzed_only":
      return !rezzed;
    case "any_rez_state":
      return true;
    default: {
      const unknown = activation as string;
      throw new Error(
        `Unsupported CardImplementation installed access activation: ${
          unknown
        }`,
      );
    }
  }
}
