import { choiceSourceKind, type ChoiceSourceKind } from "@netgrid/shared";

/** Resolvers by exact choice kind. A misspelled kind does not compile. */
export type ChoiceResolverTable<TResolver> = Partial<
  Record<ChoiceSourceKind, TResolver>
>;

export function choiceResolverFor<TResolver>(
  table: ChoiceResolverTable<TResolver>,
  source: string | undefined,
): TResolver | undefined {
  const kind = source === undefined ? undefined : choiceSourceKind(source);
  return kind && table[kind];
}

/** Registry entries that hand all kinds of a domain table to their owner. */
export function choiceEntriesOf<
  TTable extends ChoiceResolverTable<unknown>,
  TResolver,
>(table: TTable, resolver: TResolver): Record<keyof TTable, TResolver> {
  return Object.fromEntries(
    Object.keys(table).map((kind) => [kind, resolver]),
  ) as Record<keyof TTable, TResolver>;
}
