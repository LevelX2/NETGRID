import { mkdtempSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { expect, it } from "vitest";
import {
  performanceListHash,
  type PerformanceGame,
} from "@netgrid/ai/deck-performance";
import { DatabaseSync } from "node:sqlite";
import {
  deckSummaries,
  ensurePerformanceSchema,
  setBuildExcluded,
  initializePerformanceSummaries,
  performanceBatch,
  recordPerformance,
  storePerformance,
} from "@netgrid/ai/deck-performance-local";
import { portableGame } from "@netgrid/ai/deck-performance-transfer";
import {
  AccountDeckService,
  InMemoryAccountDeckStorage,
} from "./account-decks";
import {
  readDeckPerformance,
  readMatchDeckPerformance,
  type MatchDeckPerformanceBinding,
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
  recordPerformance(
    file,
    { ...myGame, matchId: "local-own", seed: "local-own" },
    origin,
  );
  expect(readDeckPerformance(file, mine).profiles).toMatchObject([
    { games: 2, opponents: 1 },
  ]);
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

it("materializes each touched deck once per batch, including a reference that replaces a repeat", () => {
  const file = path();
  const db = new DatabaseSync(file);
  const lookup = {
    id: runner.standardDeckId,
    list: runner,
    version: runner.version,
  };
  const source = {
    ...origin,
    source: "simulation",
    purpose: "selfplay",
  } as const;
  try {
    const untouched = game("unrelated");
    untouched.players.runner.deckId = "own";
    storePerformance(db, untouched, source);
    db.exec(`
      CREATE TEMP TABLE writes (deck_key TEXT);
      CREATE TEMP TRIGGER audit_insert AFTER INSERT ON deck_performance_summaries
        BEGIN INSERT INTO writes VALUES(new.deck_key); END;
      CREATE TEMP TRIGGER audit_update AFTER UPDATE ON deck_performance_summaries
        BEGIN INSERT INTO writes VALUES(new.deck_key); END;
    `);
    performanceBatch(db, (append) => {
      for (let i = 0; i < 8; i++) append(game("batch" + i), source);
    });
    const writes = () => db.prepare("SELECT count(*) n FROM writes").get()!.n;
    expect(writes()).toBe(1);
    expect(readDeckPerformance(file, lookup).profiles[0]).toMatchObject({
      games: 8,
      opponents: 1,
    });
    const repeated = game("batch0");
    expect(storePerformance(db, repeated, source)).toBe(false);
    expect(writes()).toBe(1);
    repeated.players.runner.deckId = "own";
    storePerformance(db, repeated, { ...source, purpose: "reference" });
    expect(writes()).toBe(3);
    expect(readDeckPerformance(file, lookup).profiles[0]?.games).toBe(7);
    expect(
      readDeckPerformance(file, { id: "own", list: runner }).profiles[0]?.games,
    ).toBe(2);

    db.exec(`CREATE TEMP TRIGGER test_fail BEFORE UPDATE ON deck_performance_summaries
      BEGIN SELECT RAISE(ABORT,'test_summary_failure'); END;`);
    expect(() => storePerformance(db, game("rollback"), source)).toThrow(
      "test_summary_failure",
    );
    expect(
      db.prepare("SELECT count(*) n FROM deck_performance_games").get()!.n,
    ).toBe(10);
    expect(readDeckPerformance(file, lookup).profiles[0]?.games).toBe(7);
  } finally {
    db.close();
  }
});

it("backfills existing games once, then serves the persisted values without reading game rows", () => {
  const file = path();
  const db = new DatabaseSync(file);
  const lookup = {
    id: runner.standardDeckId,
    list: runner,
    version: runner.version,
  };
  try {
    ensurePerformanceSchema(db);
    const legacy = new DatabaseSync(":memory:");
    try {
      storePerformance(legacy, game("historical"), origin);
      const row = legacy.prepare("SELECT * FROM deck_performance_games").get()!;
      db.prepare(
        "INSERT INTO deck_performance_games VALUES(?,?,?,?,?,?,?,?,?,?)",
      ).run(...Object.values(row));
    } finally {
      legacy.close();
    }
    expect(initializePerformanceSummaries(file)).toBe(1);
    expect(initializePerformanceSummaries(file)).toBe(0);
    expect(readDeckPerformance(file, lookup).profiles[0]?.games).toBe(1);
    // A previous process can stop after committing a page with a durable cursor.
    performanceBatch(db, (append) => append(game("next"), origin), true);
    expect(initializePerformanceSummaries(file)).toBe(1);
    const summary = readDeckPerformance(file, lookup);
    expect(summary.profiles[0]?.games).toBe(2);
    const onlySummaries = new DatabaseSync(":memory:");
    try {
      onlySummaries.exec(
        "CREATE TABLE deck_performance_summaries(deck_key TEXT PRIMARY KEY, profiles TEXT)",
      );
      const row = db
        .prepare("SELECT deck_key,profiles FROM deck_performance_summaries")
        .get()!;
      onlySummaries
        .prepare("INSERT INTO deck_performance_summaries VALUES(?,?)")
        .run(row.deck_key!, row.profiles!);
      expect(
        deckSummaries(onlySummaries, {
          id: lookup.id,
          version: lookup.version,
          side: runner.side,
          listHash: performanceListHash(runner),
        }),
      ).toEqual(summary.profiles);
    } finally {
      onlySummaries.close();
    }
  } finally {
    db.close();
  }
});

function matchBinding(g: PerformanceGame, side: "runner" | "corp") {
  const p = g.players[side];
  const controller = p.controller === "human" ? "human" : "ai";
  return {
    controller,
    game: {
      matchId: g.matchId,
      seed: g.seed,
      finalHash: g.finalHash,
      status: g.status === "finished" ? "finished" : "interrupted",
      side,
      id: p.deckId,
      listHash: p.listHash,
      version: p.deckVersion!,
      snapshot: p.snapshot,
      deckHash: p.hash,
    },
  } as const satisfies MatchDeckPerformanceBinding;
}

it("recomputes the same comparison before and after the current match is counted", () => {
  const file = path();
  const current = game("shown-match");
  current.players.runner.controller = "human";
  current.winner = "runner";
  current.reason = "corp_deck_empty";
  current.points.runner = 0;
  current.turns[0]!.economy.runner.clicks = 0;
  current.turns[0]!.accesses = 0;

  const short = game("older-short");
  short.players.runner.controller = "human";
  short.players.corp.listHash = "same-opponent-as-long";
  short.turns[0]!.economy.runner = {
    net: 7,
    clicks: 3,
    unassigned: 0,
    agendaCredits: 0,
  };
  const long = game("older-long");
  long.players.runner.controller = "human";
  long.players.corp.listHash = "same-opponent-as-long";
  long.winner = "runner";
  long.reason = "corp_deck_empty";
  long.turns = Array.from({ length: 5 }, (_, i) => ({
    ...long.turns[0]!,
    serial: i + 1,
    agenda: i === 3,
    accesses: 0,
    progress: i === 3,
    economy: {
      ...long.turns[0]!.economy,
      runner: { net: 0, clicks: 0, unassigned: 0, agendaCredits: 0 },
    },
  }));
  const ai = game("older-ai");
  recordPerformance(file, ai, origin);
  recordPerformance(file, short, origin);
  recordPerformance(file, long, origin);
  const mismatch = game("different-list");
  mismatch.players.runner.controller = "human";
  mismatch.players.runner.listHash = "different-list";
  recordPerformance(file, mismatch, origin);
  const version = game("different-version");
  version.players.runner.controller = "human";
  version.players.runner.deckVersion = "1.0.987";
  recordPerformance(file, version, origin);
  const excluded = game("excluded-build");
  excluded.players.runner.controller = "human";
  const revision = "f".repeat(40);
  recordPerformance(file, excluded, {
    ...origin,
    revision,
    buildNumber: "12311",
  });
  const database = new DatabaseSync(file);
  try {
    setBuildExcluded(database, revision, true);
  } finally {
    database.close();
  }
  const lookup = matchBinding(current, "runner");
  const read = () => readMatchDeckPerformance(file, lookup);
  const before = read();
  expect(before).toMatchObject({ measurement: "missing", current: null });
  expect(before.profiles.find((p) => p.controller === "human")).toMatchObject({
    games: 2,
    opponents: 1,
    economy: 7 / 3,
    tempo: 2.5,
    flow: 60,
    effectiveness: 80 / 6,
    missingEconomy: 1,
  });
  expect(before.profiles.find((p) => p.controller === "ai")?.games).toBe(1);

  recordPerformance(file, { ...current, version: 2 }, origin);
  expect(read().profiles).toEqual(before.profiles);
  recordPerformance(file, current, origin);
  expect(
    readDeckPerformance(file, {
      id: runner.standardDeckId,
      list: runner,
      version: runner.version,
    }).profiles.find((p) => p.controller === "human")!.games,
  ).toBe(3); // Two eligible older results and one native result, replacing v2.
  recordPerformance(file, portableGame(current), { ...origin, source: "vps" });
  const after = read();
  expect(after).toEqual(read());
  expect(after.profiles).toEqual(before.profiles);
  expect(after).toMatchObject({
    controller: "human",
    measurement: "ready",
    current: {
      economy: null,
      tempo: null,
      throughput: 2,
      flow: 100,
      effectiveness: 70,
    },
  });
  expect(JSON.stringify(after)).not.toMatch(
    /sensitive|Private name|snapshot|matchId|listHash|hidden|seed|deckId|finalHash/,
  );
  expect(
    readDeckPerformance(file, {
      id: runner.standardDeckId,
      list: runner,
      version: runner.version,
    }).profiles.find((p) => p.controller === "human")!.games,
  ).toBeGreaterThan(2);
});

it.each(["local-my-deck", "cloud_deck_demo"])(
  "binds the private deck %s to the saved side, snapshot and final result",
  (id) => {
    const file = path();
    const current = game("private-current");
    current.players.runner.deckId = id;
    current.players.runner.deckVersion = "file-v3";
    const history = game("private-history");
    history.players.runner.deckId = id;
    history.players.runner.deckVersion = "file-v1";
    recordPerformance(file, history, origin);
    const v2 = structuredClone(current);
    v2.version = 2;
    v2.turns[0]!.economy.runner.net = 0;
    recordPerformance(file, v2, origin);
    recordPerformance(file, portableGame(current), {
      ...origin,
      source: "vps",
    });
    const lookup = matchBinding(current, "runner");
    expect(readMatchDeckPerformance(file, lookup)).toMatchObject({
      measurement: "ready",
      current: { economy: 2.5 },
      profiles: [{ games: 1, opponents: 1 }],
    });
    for (const mismatch of [
      { seed: "different-seed" },
      { finalHash: "still-active" },
      { snapshot: "different-snapshot" },
      { deckHash: "different-hash" },
      { listHash: "different-cards" },
      { id: "another-deck" },
    ]) {
      expect(
        readMatchDeckPerformance(file, {
          ...lookup,
          game: { ...lookup.game, ...mismatch },
        }).measurement,
      ).toBe("missing");
    }
  },
);
