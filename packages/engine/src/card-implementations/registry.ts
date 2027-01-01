import {
  cardSpecImplementationDefinitionIds,
  cardSpecImplementations,
} from "@netgrid/cards/engine";
import type { CardDefinitionId } from "@netgrid/shared";
import type { CardRemainingReplacementLongtailImplementation } from "../ability-engine/definition-types";
import type { CardImplementationDefinition } from "./types";

const implementations: readonly CardImplementationDefinition[] =
  cardSpecImplementations();
const expectedIds = cardSpecImplementationDefinitionIds();
const implementationIds = implementations.map(
  (implementation) => implementation.cardDefinitionId,
);

if (
  implementations.length !== expectedIds.length ||
  new Set(implementationIds).size !== implementationIds.length ||
  implementationIds.some(
    (definitionId, index) => definitionId !== expectedIds[index],
  )
)
  throw new Error("card_spec_implementation_authority_mismatch");

export const CARD_IMPLEMENTATIONS: readonly CardImplementationDefinition[] =
  Object.freeze([...implementations]);

export const CARD_IMPLEMENTATIONS_BY_DEFINITION_ID: Readonly<
  Partial<Record<CardDefinitionId, CardImplementationDefinition>>
> = Object.freeze(
  Object.fromEntries(
    CARD_IMPLEMENTATIONS.map((implementation) => [
      implementation.cardDefinitionId,
      implementation,
    ]),
  ),
);

export function cardImplementationForDefinitionId(
  definitionId: CardDefinitionId,
): CardImplementationDefinition | undefined {
  return CARD_IMPLEMENTATIONS_BY_DEFINITION_ID[definitionId];
}

const REPLACEMENT_OWNERS = new Map<
  CardRemainingReplacementLongtailImplementation["kind"],
  CardImplementationDefinition[]
>();
for (const card of CARD_IMPLEMENTATIONS) {
  const kind = card.remainingReplacementLongtail?.kind;
  if (!kind) continue;
  const owners = REPLACEMENT_OWNERS.get(kind);
  if (owners) owners.push(card);
  else REPLACEMENT_OWNERS.set(kind, [card]);
}

type ReplacementKind = CardRemainingReplacementLongtailImplementation["kind"];
type ReplacementRule<Kind extends ReplacementKind> = Extract<
  CardRemainingReplacementLongtailImplementation,
  { kind: Kind }
>;

/** For effects that outlive their source card, so the state names no source. */
export function uniqueReplacementRule<Kind extends ReplacementKind>(
  kind: Kind,
): { sourceDefinitionId: CardDefinitionId; rule: ReplacementRule<Kind> } {
  const owners = REPLACEMENT_OWNERS.get(kind) ?? [];
  const owner = owners[0];
  const rule = owner?.remainingReplacementLongtail;
  if (owners.length !== 1 || !owner || rule?.kind !== kind)
    throw new Error(
      `card_implementation_replacement_rule_not_unique:${kind}:${owners.length}`,
    );
  return {
    sourceDefinitionId: owner.cardDefinitionId,
    rule: rule as ReplacementRule<Kind>,
  };
}

export function cardImplementationCounterOwnerDefinitionId(
  counterType: string,
): CardDefinitionId {
  return resolveUniqueCardImplementationCounterOwner(
    CARD_IMPLEMENTATIONS,
    counterType,
  );
}

export function resolveUniqueCardImplementationCounterOwner(
  candidates: readonly CardImplementationDefinition[],
  counterType: string,
): CardDefinitionId {
  const owners = candidates
    .filter((implementation) => {
      if (implementation.virusCounter?.counterKind === counterType) return true;
      return implementation.successfulRunFollowups?.some(
        (followup) =>
          followup.kind ===
            "skip_rd_access_add_purgeable_runner_virus_counter" &&
          followup.counterType === counterType,
      );
    })
    .map((implementation) => implementation.cardDefinitionId);
  if (owners.length !== 1)
    throw new Error(
      `card_implementation_counter_owner_not_unique:${counterType}:${owners.length}`,
    );
  return owners[0]!;
}
