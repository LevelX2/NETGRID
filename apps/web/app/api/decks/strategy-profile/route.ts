import { NextResponse } from "next/server";
import { isDeckCardEntry } from "@netgrid/decks";
import { editorReading } from "./first-blood-data";
import {
  deckStrategyProfileViewerResponse,
  isEditableDeckLike,
} from "./strategy-profile-data";

export const runtime = "nodejs";

export async function POST(request: Request) {
  let body: {
    deck?: unknown;
    firstBlood?: boolean;
    previousKey?: unknown;
  } | null;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      {
        schemaVersion: "ai007-deck-strategy-viewer-response-v1",
        taskId: "AI007",
        status: "unavailable",
        reason: "Deckprofil konnte nicht berechnet werden",
      },
      { status: 200 },
    );
  }

  const deck = body?.deck;
  if (body?.firstBlood === true) {
    const input =
      isEditableDeckLike(deck) && deck.cards.every(isDeckCardEntry)
        ? deck
        : undefined;
    return NextResponse.json(
      {
        response: deckStrategyProfileViewerResponse(input),
        firstBlood: input
          ? editorReading(input, body.previousKey)
          : { status: "unavailable", problems: ["deck_invalid"] },
      },
      { headers: { "Cache-Control": "private, no-store" } },
    );
  }
  return NextResponse.json(deckStrategyProfileViewerResponse(deck), {
    status: 200,
  });
}
