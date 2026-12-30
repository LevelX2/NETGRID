import type { GameState } from "@netgrid/shared";
import type { CardAccessEffectImplementation } from "../../ability-engine/definition-types";

function accessDamageTerms(effect: CardAccessEffectImplementation) {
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
  return { price: cost.amount, damage: damage.amount };
}

function damagePackage(
  terms: ReturnType<typeof accessDamageTerms>,
  count: number,
) {
  return {
    id: `pay_${count}`,
    value: count,
    creditCost: count * terms.price,
    amount: count * terms.damage,
  };
}

/** Every affordable positive amount is explicit; declining is the zero package. */
export function accessDamagePackageOptions(
  effect: CardAccessEffectImplementation,
  available: number,
) {
  const terms = accessDamageTerms(effect);
  return Array.from(
    { length: Math.floor(available / terms.price) },
    (_, index) => {
      const { id, value, creditCost, amount } = damagePackage(terms, index + 1);
      return {
        id,
        value,
        label: `${creditCost} Credits für ${amount} Schaden zahlen`,
        publicLabel: "Access-Ambush nutzen",
        metadata: {
          creditCost,
          amount,
          optionKind: "pay_credits",
          accessPaymentNoOpCertified: false,
        },
      };
    },
  );
}

/** Rebuild only the selected packet from the definition, never trust quoted totals. */
export function selectedAccessDamagePackage(
  effect: CardAccessEffectImplementation,
  choice: NonNullable<GameState["pendingChoice"]>,
  id: string,
) {
  const option = choice.options.find(
    (o) => o.id === id && o.selectable !== false,
  );
  const count = option?.value;
  if (typeof count !== "number" || !Number.isSafeInteger(count) || count <= 0)
    throw Error("access_damage_package_quote_stale");
  const packet = damagePackage(accessDamageTerms(effect), count);
  if (
    packet.id !== id ||
    packet.creditCost !== option?.metadata?.creditCost ||
    packet.amount !== option?.metadata?.amount
  )
    throw Error("access_damage_package_quote_stale");
  return packet;
}
