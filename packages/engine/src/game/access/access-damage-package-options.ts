import type { CardAccessEffectImplementation } from "../../ability-engine/definition-types";

/** Every affordable positive amount is explicit; declining is the zero package. */
export function accessDamagePackageOptions(
  effect: CardAccessEffectImplementation,
  available: number,
) {
  const cost = effect.cost;
  const [damage] = effect.effects;
  if (
    cost?.kind !== "corp_may_pay_credits" ||
    cost.repeat !== "per_damage_increment" ||
    !Number.isSafeInteger(cost.amount) ||
    cost.amount <= 0 ||
    effect.effects.length !== 1 ||
    damage?.kind !== "damage" ||
    typeof damage.amount !== "number" ||
    !Number.isSafeInteger(damage.amount) ||
    damage.amount <= 0
  )
    throw Error("access_damage_package_definition_invalid");
  const unitDamage = damage.amount;
  return Array.from(
    { length: Math.floor(available / cost.amount) },
    (_, index) => {
      const count = index + 1;
      const amount = count * unitDamage;
      const credits = count * cost.amount;
      return {
        id: `pay_${count}`,
        value: count,
        label: `${credits} Credits für ${amount} Schaden zahlen`,
        publicLabel: "Access-Ambush nutzen",
        metadata: {
          creditCost: credits,
          amount,
          optionKind: "pay_credits",
          accessPaymentNoOpCertified: false,
        },
      };
    },
  );
}
