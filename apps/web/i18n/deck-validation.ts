import {
  assertDeckValidationIssues,
  type DeckValidationIssueCode,
  type DeckValidationResult,
} from "@netgrid/decks";

export type DeckValidationTranslator = (
  code: DeckValidationIssueCode,
  values: Record<string, string | number>,
) => string;

export function localizedDeckValidationIssues(
  validation: DeckValidationResult,
  translate: DeckValidationTranslator,
  cardTitle?: (id: number) => string | undefined,
): string[] {
  assertDeckValidationIssues(validation);
  return validation.issues.map((issue) => {
    const id = issue.params.cardId;
    const title = typeof id === "number" ? cardTitle?.(id) : undefined;
    return translate(
      issue.code,
      title ? { ...issue.params, cardId: `${title} (${id})` } : issue.params,
    );
  });
}
