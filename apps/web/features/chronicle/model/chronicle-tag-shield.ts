import type { ChronicleDetail } from "./detail-types";
import type { EventDetailContext } from "./event-detail-context";

export function tagShieldAndConnectionPreventionDetail(
  f: EventDetailContext,
): ChronicleDetail | undefined {
  const { d, n, name, say, source, t } = f;
  const opened = d("tagShieldWindowDefinitionId");
  const shield = d("tagShieldDefinitionId");
  const tap = d("damagePreventionCostSourceDefinitionId");
  const integer = (key: string) => {
    const value = n(key);
    if (value === undefined || !Number.isSafeInteger(value) || value < 0)
      throw Error(`chronicle_tag_shield_invalid_number:${key}`);
    return value;
  };
  if (shield !== undefined)
    return say("tagShieldResolved", {
      source: name(shield) ?? source,
      paid: integer("tagShieldCreditsPaid"),
      passed: integer("tagShieldPassed"),
      avoided: integer("tagShieldAvoided"),
    });
  if (opened !== undefined)
    return say("tagShieldOpened", {
      source: name(opened) ?? source,
      incoming: integer("tagShieldIncoming"),
      price: integer("tagShieldCostPerTag"),
    });
  if (tap !== undefined) {
    const target = d("damagePreventionCostTargetDefinitionId");
    if (target === undefined)
      throw Error("chronicle_prevention_connection_receipt_unbound");
    return say("connectionDamagePreventionPaid", {
      source: name(tap) ?? source,
      target: name(target) ?? t("card.unknown"),
      position: integer("damagePreventionCostTargetPosition"),
      prevented: integer("damagePreventionCostPrevented"),
    });
  }
}
