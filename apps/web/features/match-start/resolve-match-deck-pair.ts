import type { DeckFormatReport } from "@netgrid/decks";
import type { RulesFormatId, Side } from "@netgrid/shared";
import type { DeckSnapshot } from "../decks/deck-api-types";
import {
  randomStandardSnapshotForSlot,
  resolveDeckSlotSelection,
  type DeckSlotSelection,
} from "../decks/deck-slot-selection";
import { deckFingerprint, type EditableDeck } from "../decks/deck-table-model";

type DeckFormatAvailability = {
  formatReports?: readonly Pick<
    DeckFormatReport,
    "rulesFormatId" | "playable" | "aiPlayable"
  >[];
};

type MatchDeckCatalog = {
  snapshots: Record<
    Side,
    (Pick<DeckSnapshot, "deckSnapshotId"> & DeckFormatAvailability)[]
  >;
  localDecks: (EditableDeck & DeckFormatAvailability)[];
  rulesFormatId: RulesFormatId | undefined;
};

function playableInFormat(
  deck: DeckFormatAvailability,
  format: RulesFormatId | undefined,
  needsAi: boolean,
) {
  const report = deck.formatReports?.find(
    (entry) => entry.rulesFormatId === format,
  );
  return Boolean(report?.playable && (!needsAi || report.aiPlayable));
}

export function matchDeckSlotIsEligible(
  catalog: MatchDeckCatalog,
  side: Side,
  slot: DeckSlotSelection,
  needsAi: boolean,
) {
  const snapshots = catalog.snapshots[side];
  if (slot.source === "random_standard") {
    return snapshots.some((entry) =>
      playableInFormat(entry, catalog.rulesFormatId, needsAi),
    );
  }
  const deck =
    slot.source === "local"
      ? catalog.localDecks.find(
          (entry) =>
            entry.side === side && entry.deckId === slot.selectedLocalDeckId,
        )
      : snapshots.find(
          (entry) => entry.deckSnapshotId === slot.selectedSnapshotId,
        );
  return Boolean(
    deck && playableInFormat(deck, catalog.rulesFormatId, needsAi),
  );
}

type MatchDeckPairInput = MatchDeckCatalog & {
  participant: "participant_a" | "participant_b";
  seed: string | undefined;
  slots: Record<Side, DeckSlotSelection>;
  savedFingerprints: Readonly<Record<string, string>>;
  needsAi: (side: Side) => boolean;
  validateLocalDeck: (deck: EditableDeck) => Promise<DeckSnapshot>;
};

async function resolveSide(
  input: MatchDeckPairInput,
  side: Side,
): Promise<{ id: string } | { snapshot: DeckSnapshot }> {
  const snapshots = input.snapshots[side];
  const localDecks = input.localDecks.filter((deck) => deck.side === side);
  const selection = resolveDeckSlotSelection({
    ...input.slots[side],
    snapshots,
    localDecks,
  });
  if (!selection) throw new Error(`match_start_deck_selection_missing:${side}`);

  if (selection.source === "local") {
    const deck = localDecks.find(
      (entry) => entry.deckId === selection.localDeckId,
    )!;
    if (input.savedFingerprints[deck.deckId] !== deckFingerprint(deck)) {
      throw new Error(`match_start_local_deck_unsaved:${side}`);
    }
    return { snapshot: await input.validateLocalDeck(deck) };
  }
  if (selection.source === "random_standard") {
    if (input.seed === undefined) return { id: "random_standard" };
    const eligible = snapshots.filter((snapshot) =>
      playableInFormat(snapshot, input.rulesFormatId, input.needsAi(side)),
    );
    const selected = randomStandardSnapshotForSlot({
      snapshots: eligible,
      seed: input.seed,
      slotKey: `${input.participant}:${side}`,
    });
    if (!selected) throw new Error(`match_start_deck_unavailable:${side}`);
    return { id: selected.deckSnapshotId };
  }
  const selected = snapshots.find(
    (entry) => entry.deckSnapshotId === selection.snapshotId,
  );
  if (
    !selected?.formatReports?.some(
      (report) =>
        report.rulesFormatId === input.rulesFormatId && report.playable,
    )
  ) {
    throw new Error(`match_start_deck_unavailable:${side}`);
  }
  return { id: selected.deckSnapshotId };
}

export async function resolveMatchDeckPair(input: MatchDeckPairInput) {
  const runner = await resolveSide(input, "runner");
  const corp = await resolveSide(input, "corp");
  return {
    ...("id" in runner
      ? { runnerDeckSnapshotId: runner.id }
      : { runnerDeckSnapshot: runner.snapshot }),
    ...("id" in corp
      ? { corpDeckSnapshotId: corp.id }
      : { corpDeckSnapshot: corp.snapshot }),
  };
}
