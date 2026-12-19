import { mkdtempSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { expect, it } from "vitest";
import {
  performanceListHash,
  type PerformanceGame,
} from "@netgrid/ai/deck-performance";
import { recordPerformance } from "@netgrid/ai/deck-performance-local";
import { portableGame } from "@netgrid/ai/deck-performance-transfer";
import {
  AccountDeckService,
  InMemoryAccountDeckStorage,
} from "./account-decks";
import {
  readDeckPerformance,
  resolvePerformanceDeck,
} from "./deck-performance-reader";

const service = new AccountDeckService(new InMemoryAccountDeckStorage());
const runner = service.getStandard("standard_runner_umweg_uebers_archiv");
const corp = service.getStandard("standard_corp_zoll_oder_zunder");
const path = () =>
  join(mkdtempSync(join(tmpdir(), "deck-profiles-")), "measurements.sqlite");
const player = (d: typeof runner) => ({
  name: "Private name",
  deckId: d.standardDeckId,
  deckVersion: d.version,
  snapshot: "sensitive",
  hash: "hidden",
  listHash: performanceListHash(d),
  controller: "ai" as const,
  profile: null,
  difficulty: "normal",
});
function game(id: string): PerformanceGame {
  const money = { clicks: 2, net: 5, unassigned: 0, agendaCredits: 0 };
  return {
    version: 3,
    matchId: id,
    seed: id,
    format: "revised_constructed",
    rules: "1",
    traceRules: null,
    engine: "1",
    ai: "1",
    target: 7,
    players: { runner: player(runner), corp: player(corp) },
    turns: [
      {
        serial: 1,
        side: "runner",
        complete: true,
        plays: 2,
        installs: 2,
        accesses: 1,
        advances: 0,
        agenda: false,
        progress: true,
        economy: { runner: money, corp: money },
      },
    ],
    status: "finished",
    winner: "corp",
    reason: "points",
    points: { runner: 1, corp: 7 },
    finalHash: "end",
    replayOk: true,
  };
}
const origin = {
  source: "match",
  purpose: "play",
  revision: "a".repeat(40),
} as const;
it("counts a remeasurement once, separates controllers and ignores other lists, copies and aborted games", async () => {
  const file = path();
  const lookup = await resolvePerformanceDeck(
    {
      source: "standard",
      deckId: runner.standardDeckId,
      version: runner.version,
    },
    service,
    true,
  );
  expect(readDeckPerformance(file, lookup).profiles).toEqual([]);
  const add = (g: PerformanceGame) => recordPerformance(file, g, origin);
  const older = game("same");
  older.turns[0]!.economy.runner.net = 0;
  add({ ...older, version: 2 });
  add(game("same"));
  const changed = game("old");
  changed.players.runner.listHash = "other";
  add(changed);
  const copy = game("copy");
  copy.players.runner.deckId = "other";
  add(copy);
  const prior = game("prior");
  prior.players.runner.deckVersion = "0.1.0";
  add(prior);
  add({ ...game("abort"), status: "interrupted" });
  recordPerformance(file, game("test"), { ...origin, purpose: "diagnostic" });
  const manual = game("manual");
  manual.players.runner.controller = "human";
  manual.players.runner.difficulty = null;
  manual.turns[0]!.economy.runner.unassigned = 1;
  manual.turns[0]!.accesses = 0;
  add(manual);
  const result = readDeckPerformance(file, lookup);
  expect(result.profiles).toHaveLength(2);
  expect(result.profiles).toContainEqual(
    expect.objectContaining({
      games: 1,
      opponents: 1,
      controller: "ai",
      economy: 2.5,
      throughput: 2,
      tempo: 1,
      flow: 100,
      effectiveness: 10,
    }),
  );
  expect(result.profiles).toContainEqual(
    expect.objectContaining({
      games: 1,
      controller: "human",
      economy: null,
      missingEconomy: 1,
      tempo: null,
      neverStarted: 1,
    }),
  );
  expect(JSON.stringify(result)).not.toMatch(
    /sensitive|Private name|snapshot|matchId|listHash|hidden|seed|deckId|finalHash/,
  );
});
it("pools games across contexts and counts a repeated opponent list just once", () => {
  const file = path();
  const first = game("first");
  const second = game("second");
  second.players.corp.listHash = "another-list";
  recordPerformance(file, first, origin);
  recordPerformance(file, second, origin);

  // The same opponent list in a different format, build and difficulty.
  // Its five turns must count towards the points rate, but this is one game
  // for means and the start median.
  const longer = game("longer");
  longer.format = "unlimited";
  longer.players.runner.difficulty = "hard";
  longer.players.corp.controller = "human";
  longer.players.corp.difficulty = null;
  longer.turns = Array.from({ length: 5 }, (_, i) => ({
    ...longer.turns[0]!,
    serial: i + 1,
    plays: i === 4 ? 1 : 0,
    installs: 0,
    accesses: 0,
    agenda: i === 4,
    progress: i === 4,
    economy: {
      ...longer.turns[0]!.economy,
      runner: { clicks: 1, net: 1, unassigned: 0, agendaCredits: 0 },
    },
  }));
  recordPerformance(file, longer, { ...origin, revision: "b".repeat(40) });
  const result = readDeckPerformance(file, {
    id: runner.standardDeckId,
    list: runner,
    version: runner.version,
  });
  expect(result.profiles).toEqual([
    {
      controller: "ai",
      games: 3,
      opponents: 2,
      economy: 2,
      throughput: 1.4,
      flow: 73.333,
      tempo: 1,
      effectiveness: 4.286,
      missingEconomy: 0,
      missingFlow: 0,
      neverStarted: 0,
    },
  ]);
});

it("binds account and VPS measurements to the owner, and file decks to the actual list with every copy", async () => {
  const file = path();
  const record = await service.copyStandard(
    "owner",
    runner.standardDeckId,
    "My Deck",
  );
  const body = {
    source: "account",
    deckId: record.cloudDeckId,
    version: record.deck.deckVersion,
  };
  const mine = await resolvePerformanceDeck(body, service, false, "owner");
  await expect(
    resolvePerformanceDeck(body, service, false, "other"),
  ).rejects.toThrow();
  await expect(
    resolvePerformanceDeck(
      {
        ...body,
        source: "local",
        side: runner.side,
        cards: runner.cards,
        identityCardId: runner.identityCardId,
      },
      service,
      true,
    ),
  ).rejects.toThrow();
  const myGame = game("mine");
  myGame.players.runner.deckId = record.cloudDeckId;
  myGame.players.runner.deckVersion = record.deck.deckVersion;
  recordPerformance(file, portableGame(myGame), { ...origin, source: "vps" });
  expect(readDeckPerformance(file, mine).profiles[0]?.games).toBe(1);
  const guest = {
    ...runner,
    source: "local",
    deckId: "local_runner_demo",
    cards: [...runner.cards].reverse(),
  };
  await expect(resolvePerformanceDeck(guest, service, false)).rejects.toThrow();
  const local = await resolvePerformanceDeck(guest, service, true);
  const localGame = game("local");
  localGame.players.runner.deckId = guest.deckId;
  recordPerformance(file, localGame, origin);
  expect(readDeckPerformance(file, local).profiles[0]?.games).toBe(1);
  guest.cards[0] = {
    ...guest.cards[0]!,
    quantity: guest.cards[0]!.quantity + 1,
  };
  const edited = await resolvePerformanceDeck(guest, service, true);
  expect(readDeckPerformance(file, edited).profiles).toEqual([]);
});
