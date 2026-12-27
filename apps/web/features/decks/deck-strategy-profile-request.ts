import type { DeckStrategyProfileViewerResponse } from "../../app/deck-strategy-profile-ui";
import type { EditableDeck } from "@netgrid/decks";

type EditorSummary = {
  plan: import("./DeckPlanRows").DeckPlan;
  revision: string;
  side: EditableDeck["side"];
  totalCards: number;
  agendaPoints: number | null;
  directPublicity: { printedPoints: number; threshold: number } | null;
  cards: {
    cardId: number;
    quantity: number;
    evidence: { roles: string[]; functionSignals: string[] } | null;
  }[];
};
type BoundReading = {
  status: "ready" | "draft";
  key: string;
  problems: string[];
};
export type EditorReading =
  | { status: "unavailable"; problems: string[] }
  | (BoundReading & { facts: EditorSummary });
export type EditorUpdate = EditorReading | (BoundReading & { unchanged: true });

export async function requestDeckProfile(
  deck: EditableDeck,
  signal: AbortSignal,
  previous?: EditorReading,
  fetcher: typeof fetch = fetch,
): Promise<{
  response: DeckStrategyProfileViewerResponse;
  firstBlood: EditorReading;
}> {
  const prior = previous?.status === "unavailable" ? undefined : previous;
  const result = await fetcher("/api/decks/strategy-profile", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ deck, firstBlood: true, previousKey: prior?.key }),
    signal,
  });
  const { response, firstBlood } = (await result.json()) as {
    response: DeckStrategyProfileViewerResponse;
    firstBlood: EditorUpdate;
  };
  if (!("unchanged" in firstBlood)) return { response, firstBlood };
  const { key, status, problems } = firstBlood;
  if (!prior || prior.key !== key)
    return {
      response,
      firstBlood: {
        status: "unavailable",
        problems: ["first_blood_binding_mismatch"],
      },
    };
  return {
    response,
    firstBlood: { key, status, problems, facts: prior.facts },
  };
}
