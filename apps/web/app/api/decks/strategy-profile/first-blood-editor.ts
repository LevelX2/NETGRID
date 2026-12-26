import { createHash } from "node:crypto";
import {
  prepareFirstBlood,
  type FirstBloodProfile,
} from "@netgrid/ai/first-blood";
import type { DeckValidationContext, EditableDeck } from "@netgrid/decks";
import { isRulesFormatId } from "@netgrid/shared";

export type EditorFacts = Omit<FirstBloodProfile, "binding">;

/** Shared by offline catalogue maintenance and the private editor request. */
export function bindEditorFacts(
  deck: EditableDeck,
  cardsById?: DeckValidationContext["cardsById"],
) {
  const format = deck.formatProfileId;
  if (!isRulesFormatId(format))
    return {
      status: "unavailable",
      issues: [{ code: "format_profile_unsupported" }],
    } as const;
  // Like the editor's format comparison, no match pool has been selected.
  // Persisted pool labels are not restrictions on the current list.
  const input = prepareFirstBlood(
    deck,
    { format, pool: null, agendaPointsToWin: 7, traceRules: null },
    cardsById,
  );
  if (input.status === "unavailable") return input;
  const key = createHash("sha256").update(input.binding).digest("hex");
  return {
    status: input.status,
    issues: input.issues,
    key,
    calculate(): EditorFacts {
      const { binding, ...facts } = input.calculate();
      return facts;
    },
  };
}
