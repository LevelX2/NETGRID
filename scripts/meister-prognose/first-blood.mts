import assert from "node:assert/strict";
import catalogue from "../../data/decks/standard-deck-catalog-1.0.0.json";
import {
  computeDeckHash,
  type DeckSnapshot,
} from "../../packages/decks/src/index";
import { DEFAULT_TRACE_RULES_PROFILE } from "../../packages/shared/src/index";
import { analyzeFirstBlood } from "../../packages/ai/src/first-blood";
import { copies } from "../../packages/ai/src/first-blood-paths";
import { hash } from "../corp-paired-decks.mts";
import { settings } from "./design.mts";

// The list is the Corp's pre-game snapshot. No opponent or live game data.
export function protection(snapshot: DeckSnapshot) {
  assert.equal(snapshot.side, "corp", "expected own Corp list");
  assert.equal(computeDeckHash(snapshot), snapshot.deckHash, "unbound list");
  const stamp = catalogue.curatedAt + "T00:00:00.000Z";
  const analysis = analyzeFirstBlood(
    {
      ...snapshot,
      deckId: snapshot.sourceDeckId,
      createdAt: stamp,
      updatedAt: stamp,
    },
    {
      format: settings.rulesFormatId,
      pool: "originalset_classic_proteus",
      traceRules: DEFAULT_TRACE_RULES_PROFILE,
      agendaPointsToWin: settings.agendaPointsToWin,
    },
  );
  if (analysis.status !== "ready")
    throw Error("First Blood unavailable: " + JSON.stringify(analysis.issues));
  const { profile } = analysis;
  const stops = copies(
    profile.cards.filter(
      (c) => c.side === "corp" && c.cardType === "ice" && c.mechanics.stopsRun,
    ),
  );
  return {
    revision: profile.revision,
    binding: hash(profile.binding),
    stops,
    total: profile.totalCards,
    share: stops / profile.totalCards,
  };
}
