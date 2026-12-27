import { FIRST_BLOOD_REVISION } from "@netgrid/ai/first-blood";
import { firstBloodCatalog } from "@netgrid/runtime-data/first-blood";
import type { EditorUpdate } from "../../../../features/decks/deck-strategy-profile-request";
import { availableCardsById } from "../deck-data";
import { bindEditorFacts, type EditorFacts } from "./first-blood-editor";
import { guidePlan } from "./first-blood-plan";
import type { EditableDeck } from "@netgrid/decks";

// Generated and compared in full by check:first-blood. Only this build's
// standard lists live here. Client data never enters the catalogue.
const profiles = firstBloodCatalog.profiles as unknown as Readonly<
  Record<string, EditorFacts>
>;

export function editorReading(
  deck: EditableDeck,
  previousKey: unknown,
): EditorUpdate {
  const input = bindEditorFacts(deck, availableCardsById());
  const problems = input.issues.map((issue) => issue.code);
  if (input.status === "unavailable") return { status: input.status, problems };
  const { key, status } = input;
  if (previousKey === key) return { key, status, problems, unchanged: true };
  const prepared = profiles[key];
  if (
    prepared &&
    (firstBloodCatalog.revision !== FIRST_BLOOD_REVISION ||
      prepared.revision !== FIRST_BLOOD_REVISION)
  )
    return { status: "unavailable", problems: ["first_blood_catalog_stale"] };
  const facts = prepared ?? input.calculate();
  const { revision, side, totalCards, agendaPoints, directPublicity, cards } = facts;
  return {
    key,
    status,
    problems,
    facts: {
      plan: guidePlan(facts),
      revision,
      side,
      totalCards,
      agendaPoints,
      directPublicity,
      cards: cards.map(({ cardId, quantity, evidence }) => ({
        cardId,
        quantity,
        evidence,
      })),
    },
  };
}
