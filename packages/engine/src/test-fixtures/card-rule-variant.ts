import { vi } from "vitest";
import type { CardDefinitionId } from "@netgrid/shared";
import * as registry from "../card-implementations/registry";
import type { CardImplementationDefinition } from "../card-implementations/types";

/** Reads one card with other printed values. Restore the mocks after the test. */
export function varyCardRule<
  Family extends
    | "remainingReplacementLongtail"
    | "runnerEventLongtail"
    | "scoredAgenda",
>(
  definitionId: CardDefinitionId,
  family: Family,
  values: Partial<Record<string, number>>,
): void {
  const read = registry.cardImplementationForDefinitionId;
  const readUnique = registry.uniqueReplacementRule;
  const vary = (card: CardImplementationDefinition) => {
    const rule = card[family];
    for (const key of Object.keys(values))
      if (!rule || !(key in rule))
        throw Error(`card_rule_value_missing:${key}`);
    return { ...card, [family]: { ...rule, ...values } };
  };
  vi.spyOn(registry, "cardImplementationForDefinitionId").mockImplementation(
    (id) => {
      const card = read(id);
      return card && id === definitionId ? vary(card) : card;
    },
  );
  vi.spyOn(registry, "uniqueReplacementRule").mockImplementation((kind) => {
    const owner = readUnique(kind);
    return owner.sourceDefinitionId === definitionId
      ? { ...owner, rule: { ...owner.rule, ...values } }
      : owner;
  });
}
