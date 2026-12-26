import {
  apply,
  mustAction,
} from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import { readFileSync } from "node:fs";
import { isDeepStrictEqual } from "node:util";
import type {
  DeckDefinition,
  GameState,
  LegalAction,
  PlayerAction,
  Side,
} from "../../../packages/shared/src";
import { expect, it } from "vitest";
import { createRuntimeCardsById } from "../../../packages/catalog/src";
import {
  applyAction,
  createGame,
  getLegalActions,
  getPlayerView,
  hashState,
  replayEvents,
} from "../../../packages/engine/src";
import { persistentFortCounterExposureActive } from "../../../packages/engine/src/game/mechanics/fort-counter-exposure";
import { isTurnDerezLocked } from "../../../packages/engine/src/mechanics/turn-ice-derez-state";
import {
  runnerRemembersInstalledExposure,
  runnerRemembersInstalledRootAccess,
} from "../../../packages/engine/src/game/view/installed-exposure-memory";
import {
  exchangeReferences,
  hiddenTwin,
  playerOutput,
} from "../../../packages/engine/src/test-fixtures/hidden-information-twin";

/**
 * Plays random but reproducible games, with the standard decks and with decks
 * mixed from all cards. The engine must always let a side act and must execute
 * what it offers. A face-down installation must look the same to the Runner
 * whichever card the Corp chose. For a wider search set NETGRID_RANDOM_PLAY_GAMES and, for
 * other games, NETGRID_RANDOM_PLAY_FIRST.
 */
const GAMES = Number(process.env.NETGRID_RANDOM_PLAY_GAMES ?? 20);
const FIRST_GAME = Number(process.env.NETGRID_RANDOM_PLAY_FIRST ?? 0);
const MAX_ACTIONS = 300;
const CHOICE_ATTEMPTS = 25;

type CatalogDeck = {
  standardDeckId: string;
  name: string;
  side: Side;
  identityCardId: number;
  cards: { cardId: number; quantity: number }[];
};

const catalog = JSON.parse(
  readFileSync(
    new URL(
      "../../../data/decks/standard-deck-catalog-1.0.0.json",
      import.meta.url,
    ),
    "utf8",
  ),
) as { decks: CatalogDeck[] };

const decksFor = (side: Side): DeckDefinition[] =>
  catalog.decks
    .filter((deck) => deck.side === side)
    .map((deck) => ({
      id: deck.standardDeckId,
      name: deck.name,
      side,
      identity: deck.identityCardId,
      cards: deck.cards.map(({ cardId, quantity }) => ({
        id: cardId,
        quantity,
      })),
    }));
const corpDecks = decksFor("corp");
const runnerDecks = decksFor("runner");

type Random = (limit: number) => number;

function seededRandom(seed: number): Random {
  let value = (seed * 2654435761 + 1) >>> 0;
  return (limit) => {
    value = (Math.imul(value, 1664525) + 1013904223) >>> 0;
    return Math.floor((value / 2 ** 32) * limit);
  };
}

const MIXED_DECK_SIZE = 46;
const standardCardIds = new Set(
  catalog.decks.flatMap((deck) => deck.cards.map(({ cardId }) => cardId)),
);
const playableCards = Object.values(createRuntimeCardsById()).filter(
  (card) => card.type !== "identity" && card.setId !== "testset",
);
const cardIdsFor = (side: Side): { all: number[]; unused: number[] } => {
  const all = playableCards
    .filter((card) => card.side === side)
    .map((card) => Number(card.catalogCardId));
  return { all, unused: all.filter((id) => !standardCardIds.has(id)) };
};
const mixPool = { corp: cardIdsFor("corp"), runner: cardIdsFor("runner") };

/** Swaps about half of a deck, mostly for cards that no standard deck plays. */
function mixDeck(deck: DeckDefinition, random: Random): DeckDefinition {
  const cards = deck.cards.filter(() => random(100) < 45);
  let size = cards.reduce((total, { quantity }) => total + quantity, 0);
  while (size < MIXED_DECK_SIZE) {
    const pool = mixPool[deck.side][random(100) < 65 ? "unused" : "all"];
    const id = pool[random(pool.length)]!;
    if (cards.some((card) => card.id === id)) continue;
    cards.push({ id, quantity: 2 });
    size += 2;
  }
  return { ...deck, id: `${deck.id}-mixed`, cards };
}

/** Prefers board development, so games reach more than credits and passes. */
function pickOffer(offers: LegalAction[], random: Random): LegalAction {
  const weighted = offers.flatMap((offer) =>
    Array.from(
      {
        length:
          offer.type === "end_turn"
            ? 1
            : /^(gain_credit|draw_card|start_run)$/.test(offer.type)
              ? 3
              : 6,
      },
      () => offer,
    ),
  );
  return weighted[random(weighted.length)]!;
}

function selectionFor(
  state: GameState,
  random: Random,
): NonNullable<PlayerAction["selectedChoices"]> {
  const choice = state.pendingChoice!;
  const open = choice.options.filter((option) => option.selectable !== false);
  const maximum = Math.min(choice.maxSelections, open.length);
  const count =
    choice.minSelections +
    random(Math.max(0, maximum - choice.minSelections) + 1);
  const selected = Array.from(
    { length: Math.min(count, open.length) },
    () => open.splice(random(open.length), 1)[0]!,
  );
  return {
    choiceId: choice.choiceId,
    selectedOptionIds: selected.map((option) => option.id),
    ...(choice.corpIceRezPayment || choice.traceCorpPayment
      ? {
          selectedOptionAmounts: selected.map(({ metadata }) => {
            const available =
              metadata?.corpIceRezPaymentSource?.available ??
              metadata?.traceCorpPaymentSource?.maxAmount;
            if (!available) throw Error("payment_option_without_amount");
            return 1 + random(available);
          }),
        }
      : {}),
  };
}

/** A set of picks or amounts can break a rule that no single option shows. */
const hasCombinedSelection = (state: GameState) =>
  state.pendingChoice!.maxSelections > 1 ||
  state.pendingChoice!.corpIceRezPayment !== undefined ||
  state.pendingChoice!.traceCorpPayment !== undefined;

/** Native eligibility, independent of the projected VisibleCard. A normal
 * HQ installation starts a new public lifetime: old exposures, accesses and
 * turn-rez locks cannot grant knowledge of this new copy/placement. */
function installedSlot(state: GameState, id: string) {
  const card = state.cardInstances[id]!;
  const zone = card.zone;
  if (
    zone.side !== "corp" ||
    (zone.zone !== "serverIce" && zone.zone !== "serverRoot")
  )
    return undefined;
  const area = zone.zone === "serverIce" ? "ice" : "root";
  const server = state.corp.servers.find(({ id }) => id === zone.serverId)!;
  const index = server[area].indexOf(id);
  expect(index).toBeGreaterThanOrEqual(0);
  return { card, area, serverId: server.id, index } as const;
}

function installationKnowledge(
  before: GameState,
  after: GameState,
  id: string,
  slot: NonNullable<ReturnType<typeof installedSlot>>,
): boolean {
  // A fresh HQ installation cannot inherit a previous observation or lock.
  expect(before.cardInstances[id]!.publicInstallation).toBeUndefined();
  expect(slot.card.publicInstallation).toBeDefined();
  const freshEvents = {
    ...after,
    eventLog: after.eventLog.slice(before.eventLog.length),
  };
  return (
    slot.card.publiclyKnownInstallation === true ||
    persistentFortCounterExposureActive(after, slot.serverId) ||
    (slot.area === "ice" &&
      !isTurnDerezLocked(before, id) &&
      isTurnDerezLocked(after, id)) ||
    after.run?.accessedCardId === id ||
    after.run?.approachIceExposeViewingIceId === id ||
    runnerRemembersInstalledExposure(freshEvents, id, slot.area) ||
    (slot.area === "root" &&
      runnerRemembersInstalledRootAccess(freshEvents, id))
  );
}

const excludedInstallComparisons = { lawfullyKnown: 0, unequalBefore: 0 };

/** Repeat only a genuinely concealed installation from indistinguishable
 * pre-states; compare the complete output, never a masked projection. */
function compareConcealedInstall(
  before: GameState,
  after: GameState,
  offer: LegalAction,
  where: string,
): number {
  const installed = offer.payload?.cardId;
  if (
    offer.side !== "corp" ||
    offer.type !== "install_card" ||
    typeof installed !== "string" ||
    !before.corp.hq.includes(installed) ||
    !faceDown(after, installed)
  )
    return 0;
  const actualSlot = installedSlot(after, installed);
  if (!actualSlot) return 0;
  if (installationKnowledge(before, after, installed, actualSlot)) {
    excludedInstallComparisons.lawfullyKnown++;
    return 0;
  }

  const originalBefore = playerOutput(before, "runner");
  const actual = playerOutput(after, "runner");
  expect(
    actual.view.servers.find(({ id }) => id === actualSlot.serverId)![
      actualSlot.area
    ][actualSlot.index]!.known,
    where,
  ).toBe(false);

  for (const other of before.corp.rd) {
    if (
      installKind(before, other) !== installKind(before, installed) ||
      before.cardInstances[other]!.definitionId ===
        before.cardInstances[installed]!.definitionId
    )
      continue;
    const twinBefore = hiddenTwin(before, installed, other);
    // Exchanging references can also change the already published chronicle.
    // Such a twin never represented the same knowledge before this install.
    if (
      !isDeepStrictEqual(playerOutput(twinBefore, "runner"), originalBefore)
    ) {
      excludedInstallComparisons.unequalBefore++;
      continue;
    }
    const twin = applyAction(twinBefore, {
      matchId: before.matchId,
      side: "corp",
      actionId: exchangeReferences(offer.actionId, installed, other),
      clientKnownStateVersion: before.stateVersion,
    });
    // A region is rezzed at once.
    if (!twin.ok || !faceDown(twin.state, other)) continue;
    const twinSlot = installedSlot(twin.state, other);
    if (!twinSlot) continue;
    if (installationKnowledge(twinBefore, twin.state, other, twinSlot)) {
      excludedInstallComparisons.lawfullyKnown++;
      continue;
    }
    const alternative = playerOutput(twin.state, "runner");
    expect(
      alternative.view.servers.find(({ id }) => id === twinSlot.serverId)![
        twinSlot.area
      ][twinSlot.index]!.known,
      where,
    ).toBe(false);
    expect(alternative, where).toEqual(actual);
    return 1;
  }
  return 0;
}

const faceDown = (state: GameState, id: string) =>
  !state.cardInstances[id]!.rezzed && !state.cardInstances[id]!.faceup;
const typeOfCard = new Map(
  playableCards.map((card) => [Number(card.catalogCardId), card.type]),
);
/** The rules place these kinds differently: ICE in front of a fort, agendas
 * and assets instead of each other, upgrades beside them. */
const installKind = (state: GameState, id: string) => {
  const type = typeOfCard.get(state.cardInstances[id]!.definitionId);
  return type === "agenda" ? "asset" : type;
};

let comparedInstalls = 0;

function act(state: GameState, random: Random, where: string): GameState {
  const offers = (["corp", "runner"] as const).flatMap((side) =>
    getLegalActions(state, side),
  );
  if (!offers.length)
    throw Error(`${where}: no side can act at ${state.timingPoint}`);
  const offer = pickOffer(offers, random);
  const isChoice = offer.type === "resolve_choice";
  const attempts =
    isChoice && hasCombinedSelection(state) ? CHOICE_ATTEMPTS : 1;
  let failure = "";
  for (let attempt = 0; attempt < attempts; attempt += 1) {
    const result = applyAction(
      state,
      {
        matchId: state.matchId,
        side: offer.side,
        actionId: offer.actionId,
        clientKnownStateVersion: state.stateVersion,
        ...(isChoice ? { selectedChoices: selectionFor(state, random) } : {}),
      },
      { publicEventsMode: "latest" },
    );
    if (result.ok) {
      comparedInstalls += compareConcealedInstall(
        state,
        result.state,
        offer,
        where,
      );
      return result.state;
    }
    failure = result.error.message;
  }
  throw Error(
    `${where}: offered ${offer.type} "${offer.label}" failed at ${state.timingPoint}` +
      `${isChoice ? ` (${state.pendingChoice!.source})` : ""}: ${failure}`,
  );
}

function playGame(
  game: number,
  seed: string,
  deckFor: (deck: DeckDefinition, random: Random) => DeckDefinition,
): void {
  const random = seededRandom(game + 1);
  const corpDeck = deckFor(corpDecks[random(corpDecks.length)]!, random);
  const runnerDeck = deckFor(runnerDecks[random(runnerDecks.length)]!, random);
  const initial = createGame({
    seed: `${seed}-${game}`,
    setupMode: "completed",
    corpDeck,
    runnerDeck,
  });
  let state = initial;
  for (let step = 0; step < MAX_ACTIONS && !state.winner; step += 1) {
    state = act(
      state,
      random,
      `game ${game}, ${corpDeck.id} vs ${runnerDeck.id}, version ${state.stateVersion}`,
    );
    if (step % 25 === 0)
      for (const side of ["corp", "runner"] as const)
        getPlayerView(state, side);
  }
  const replay = replayEvents(initial, state.eventLog);
  expect(replay.ok && replay.actualFinalStateHash).toBe(hashState(state));
}

const games = Array.from({ length: GAMES }, (_, index) => FIRST_GAME + index);

it.each(games)(
  "plays random game %i without a dead end or a failing offer",
  (game) => playGame(game, "random-play", (deck) => deck),
  60_000,
);

it.each(games)(
  "plays random game %i with mixed decks without a dead end or a failing offer",
  (game) => playGame(game, "mix-play", mixDeck),
  60_000,
);

it("compared face-down installations in these games", () => {
  expect(
    comparedInstalls,
    JSON.stringify(excludedInstallComparisons),
  ).toBeGreaterThan(GAMES);
});

// One installation, no random game. Only the Spy counter differs.
it("excludes a Spy fort and still detects a hidden receipt leak", () => {
  const initial = createGame({
    seed: "spy-install-control",
    setupMode: "completed",
    corpDeck: {
      ...corpDecks[0]!,
      cards: [449, 473, 456, 415].map((id) => ({ id, quantity: 4 })),
    },
    runnerDeck: runnerDecks[0]!,
  });
  const state = apply(initial, "corp", (a) => a.type === "mandatory_draw");
  const offer = mustAction(
    state,
    "corp",
    (a) =>
      a.type === "install_card" &&
      a.payload?.serverId === "hq" &&
      typeof a.payload.cardId === "string" &&
      installKind(state, a.payload.cardId) === "ice",
  );
  const install = (before: GameState) =>
    apply(before, "corp", (a) => a.actionId === offer.actionId);
  const hidden = install(state);
  expect(compareConcealedInstall(state, hidden, offer, "hidden")).toBe(1);
  const leaked = structuredClone(hidden);
  Object.assign(leaked.eventLog.at(-1)!.publicPayload, { title: "unexpected disclosure" });
  expect(() => compareConcealedInstall(state, leaked, offer, "leak")).toThrow();

  const watched = structuredClone(state);
  watched.spyCountersByServer = { hq: 1 };
  const exposed = install(watched);
  expect(
    playerOutput(exposed, "runner").view.servers.find((s) => s.id === "hq")!
      .ice[0]!.known,
  ).toBe(true);
  expect(compareConcealedInstall(watched, exposed, offer, "spy")).toBe(0);
});
