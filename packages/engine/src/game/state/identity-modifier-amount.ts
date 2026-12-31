import type { CardDefinition, ModifierKind, Side } from "@netgrid/shared";

/** Sum matching identity modifiers only; owners select the printed or
 * format-resolved definition and retain their own setup/payment checks. */
export function sumIdentityModifiers(
  identity: CardDefinition,
  side: Side,
  kind: ModifierKind,
  duration: "setup" | "static",
): number {
  return (identity.modifiers ?? [])
    .filter(
      (modifier) =>
        modifier.side === side &&
        modifier.kind === kind &&
        modifier.duration === duration,
    )
    .reduce((sum, modifier) => {
      if (!Number.isInteger(modifier.amount))
        throw new Error("Identity-Modifier ist ungueltig.");
      return sum + modifier.amount;
    }, 0);
}
