import type { CardMechanicalSpec } from "@netgrid/cards/engine";
import type { CardImplementationDefinition } from "../card-implementations/types";

type Ability = NonNullable<CardMechanicalSpec["abilities"]>[number];
type Counts = {
  drawCount: number;
  discardCount: number;
  iceDiscardCreditBonus: number;
};

/** Former production mechanic as a synthetic implementation for protocol
 * regressions. Real current C19/C70 are tested separately, without this mock. */
export function legacyCorpDrawDiscardAbility(
  id: number,
  mika: Counts = { drawCount: 3, discardCount: 2, iceDiscardCreditBonus: 1 },
): Ability | undefined {
  if (id !== 674 && id !== 1245) return;
  const counts = id === 1245 ? mika : { drawCount: 2, discardCount: 1 };
  return {
    // Bind to identities still present in the registry instead of adding
    // obsolete capability IDs to the production ledger.
    capabilityKey: (id === 1245
      ? "abilities_activated_corp_main_discard_ice_gain_credits"
      : "successful_run_followups_corp_hq_bottom_then_draw") as Ability["capabilityKey"],
    addressability: ["plan", "action", "quote", "debug"],
    kind: "activated",
    timing: "corp_main",
    costs: [{ kind: "action", amount: 1 }],
    effects: [
      {
        kind: "corp_draw_then_discard",
        ...counts,
        visibility: "hidden_info_barrier",
      },
    ],
  };
}

export function legacyCorpDrawDiscardDefinition<
  T extends CardImplementationDefinition | undefined,
>(rule: T, id: number, mika?: Counts): T {
  const ability = legacyCorpDrawDiscardAbility(id, mika);
  if (!rule || !ability) return rule;
  return { ...rule, abilities: [ability] } as T;
}

export function legacyCorpDrawDiscardCard<
  T extends { readonly engine: object } | undefined,
>(card: T, id: number, mika?: Counts): T {
  const ability = legacyCorpDrawDiscardAbility(id, mika);
  if (!card || !ability) return card;
  return { ...card, engine: { ...card.engine, abilities: [ability] } } as T;
}
