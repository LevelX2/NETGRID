import {
  performanceFingerprint as hash,
  privateId,
} from "./deck-performance-summaries";
import type { DatabaseSync } from "node:sqlite";
import {
  isStandardDeckId,
  measurementVersion,
  sides,
  standardPerformanceDeck,
  type PerformanceGame,
  type PerformanceTurn,
} from "./deck-performance";
import {
  performanceBatch,
  readPerformanceTurns,
  registerPerformanceBuild,
  revisionPattern,
  type AppendPerformance,
  type PerformancePurpose,
} from "./deck-performance-local";

type Channel = "dot" | "vps";
type Entry = {
  revision: string;
  buildNumber?: string;
  purpose: PerformancePurpose;
  game: PerformanceGame;
};
const schema = "netgrid-deck-transfer-1";
const fingerprint = /^[0-9a-f]{64}$/;
const version = /^\d+(?:\.\d+){0,3}$/;
export { privateId } from "./deck-performance-summaries";
const allowedProfile = /^(?:runner|corp)-ai-v[0-9.]+-(?:easy|normal|hard)$/;
const playerKeys =
  "deckId controller difficulty profile snapshot deckVersion hash name listHash";

function check(valid: unknown, key: string): asserts valid {
  if (!valid) throw Error("performance_transfer_" + key);
}
function exact(v: unknown, keys: string) {
  check(
    v &&
      typeof v === "object" &&
      !Array.isArray(v) &&
      Object.keys(v).sort().join(" ") === keys.split(" ").sort().join(" "),
    "fields",
  );
}
function number(v: unknown, negative = false) {
  check(
    typeof v === "number" &&
      Number.isSafeInteger(v) &&
      (negative || v >= 0) &&
      Math.abs(v) <= 10000000,
    "number",
  );
}
function matches(s: unknown, regex: RegExp) {
  check(typeof s === "string" && regex.test(s), "identifier");
}

// The wire representation is closed. No human names, raw seeds, controller
// IDs, card lists or private snapshots are needed for a remote observation.
export function portableGame(g: PerformanceGame): PerformanceGame {
  const player = (s: (typeof sides)[number]) => {
    const p = g.players[s];
    const official =
      isStandardDeckId(p.deckId, s) && p.deckVersion !== "list-" + p.listHash;
    return {
      deckId: official ? p.deckId : privateId(p.deckId),
      deckVersion:
        p.deckVersion && version.test(p.deckVersion)
          ? p.deckVersion
          : "list-" + p.listHash,
      listHash: p.listHash,
      hash: hash(p.hash),
      snapshot: hash(p.snapshot),
      name: "deck-" + p.listHash.slice(0, 12),
      controller: p.controller,
      difficulty: p.difficulty,
      profile:
        p.profile === null || allowedProfile.test(p.profile)
          ? p.profile
          : privateId(p.profile),
    };
  };
  return {
    ...g,
    matchId: hash(g.matchId),
    seed: hash(g.seed),
    players: { runner: player("runner"), corp: player("corp") },
  };
}
function validateTurn(t: PerformanceTurn, version: number) {
  exact(
    t,
    "serial side complete plays installs accesses advances agenda progress economy",
  );
  check(
    sides.includes(t.side) &&
      [t.complete, t.agenda, t.progress].every((v) => typeof v === "boolean"),
    "turn",
  );
  for (const n of [t.serial, t.plays, t.installs, t.accesses, t.advances])
    number(n);
  exact(t.economy, "runner corp");
  for (const s of sides) {
    const e = t.economy[s];
    exact(
      e,
      version === 2
        ? "net clicks unassigned"
        : "net clicks unassigned agendaCredits",
    );
    if (version === measurementVersion) number(e.agendaCredits);
    number(e.net, true);
    number(e.clicks);
    number(e.unassigned);
  }
}
function validateEntry(entry: Entry, channel: Channel) {
  exact(
    entry,
    entry?.buildNumber === undefined
      ? "game revision purpose"
      : "game revision purpose buildNumber",
  );
  if (entry.buildNumber !== undefined) matches(entry.buildNumber, /^[1-9]\d*$/);
  matches(entry.revision, revisionPattern);
  check(
    channel === "vps"
      ? entry.purpose === "play"
      : ["selfplay", "reference", "diagnostic"].includes(entry.purpose),
    "purpose",
  );
  const g = entry.game;
  exact(
    g,
    "version matchId seed format rules traceRules engine ai target players turns status winner reason points finalHash replayOk",
  );
  check(g.version === 2 || g.version === measurementVersion, "version");
  matches(g.matchId, fingerprint);
  matches(g.seed, fingerprint);
  matches(g.finalHash, /^fnv1a:[0-9a-f]{8}$/);
  for (const id of [g.rules, g.engine, g.ai]) matches(id, version);
  check(
    ["unlimited", "revised_constructed", "one_fifteenth"].includes(g.format),
    "format",
  );
  check(
    g.traceRules === null ||
      ["modern_open", "classic_blind", "classic_blind_corp_ties"].includes(
        g.traceRules,
      ),
    "rules",
  );
  number(g.target);
  check(g.target > 0, "target");
  check(["finished", "interrupted", "invalid"].includes(g.status), "status");
  check(["runner", "corp", "draw", null].includes(g.winner), "winner");
  const finishedReasons = [
    "agenda_points",
    "bad_publicity_7",
    "flatline",
    "corp_deck_empty",
    "draw",
    "obligation_debt_unpaid",
    "nevinyrral_left_play",
    "card_effect",
    "unknown",
  ];
  check(
    [
      ...finishedReasons,
      "time_expired",
      "forfeit",
      "abandoned",
      "cancelled",
      "action_limit",
      "runtime_failure",
      "game_result",
    ].includes(g.reason),
    "reason",
  );
  check(
    g.replayOk === null ||
      (channel === "dot" && typeof g.replayOk === "boolean"),
    "replay",
  );
  if (g.status === "finished")
    check(
      g.winner !== null &&
        g.replayOk !== false &&
        finishedReasons.includes(g.reason),
      "result",
    );
  exact(g.points, "runner corp");
  exact(g.players, "runner corp");
  for (const s of sides) {
    number(g.points[s], true);
    const p = g.players[s];
    exact(p, playerKeys);
    for (const id of [p.listHash, p.hash, p.snapshot]) matches(id, fingerprint);
    if (!isStandardDeckId(p.deckId, s))
      matches(p.deckId, /^private-[a-f0-9]{64}$/);
    if (p.deckVersion !== "list-" + p.listHash) matches(p.deckVersion, version);
    check(p.name === "deck-" + p.listHash.slice(0, 12), "name");
    check(
      p.controller === "ai" ||
        p.controller === "random_legal_bot" ||
        (channel === "vps" && p.controller === "human"),
      "controller",
    );
    check(
      p.controller === "human"
        ? p.difficulty === null && p.profile === null
        : ["easy", "normal", "hard"].includes(p.difficulty ?? ""),
      "difficulty",
    );
    if (
      p.profile !== null &&
      !(typeof p.profile === "string" && allowedProfile.test(p.profile))
    )
      matches(p.profile, /^private-[a-f0-9]{64}$/);
  }
  check(Array.isArray(g.turns) && g.turns.length <= 10000, "turns");
  for (const [i, t] of g.turns.entries()) {
    validateTurn(t, g.version);
    if (i > 0)
      check(
        t.serial === g.turns[i - 1]!.serial + 1 && g.turns[i - 1]!.complete,
        "sequence",
      );
  }
}

export function exportPerformance(
  db: DatabaseSync,
  channel: Channel,
  after: string | null = null,
  limit = 100,
) {
  check(channel === "vps" || channel === "dot", "channel");
  check(Number.isSafeInteger(limit) && limit > 0 && limit <= 1000, "limit");
  const where =
    channel === "vps"
      ? "source='vps'"
      : `source IN ('simulation','match') AND purpose!='training'
    AND coalesce(turns->>'$.storage','')!='lab-summary-1'
    AND coalesce(turns->>'$.localOnly',0)=0
    AND players->>'$.runner.controller'!='human' AND players->>'$.corp.controller'!='human'`;
  const anchor =
    after === null
      ? { n: 0 }
      : db
          .prepare(
            "SELECT rowid AS n FROM deck_performance_games WHERE " +
              where +
              " AND id=?",
          )
          .get(after);
  check(anchor, "cursor");
  const rows = db
    .prepare(
      "SELECT id,revision,purpose,result,players,turns FROM deck_performance_games WHERE " +
        where +
        " AND rowid>? ORDER BY rowid LIMIT ?",
    )
    .all(anchor.n!, limit + 1);
  const builds = db
    .prepare("SELECT 1 FROM sqlite_schema WHERE name='deck_performance_builds'")
    .get()
    ? db.prepare(
        "SELECT build_number FROM deck_performance_builds WHERE revision=?",
      )
    : undefined;
  const items = rows.slice(0, limit).map((row) => {
    const buildNumber = builds?.get(row.revision!)?.build_number;
    const game: PerformanceGame = {
      ...JSON.parse(String(row.result)),
      players: JSON.parse(String(row.players)),
      turns: readPerformanceTurns(String(row.turns)),
    };
    const purpose =
      channel === "dot" && row.purpose === "play"
        ? "selfplay"
        : (row.purpose as PerformancePurpose);
    const entry = {
      revision: String(row.revision),
      ...(typeof buildNumber === "string" ? { buildNumber } : {}),
      purpose,
      game: channel === "dot" ? portableGame(game) : game,
    };
    validateEntry(entry, channel);
    return entry;
  });
  const packet = {
    schema,
    channel,
    after,
    next: items.length ? String(rows[items.length - 1]!.id) : after,
    more: rows.length > limit,
    count: items.length,
    items,
  };
  return { ...packet, digest: hash(packet) };
}

type Packet = ReturnType<typeof exportPerformance>;
function validatePacket(input: unknown, expected: Channel) {
  exact(input, "schema channel after next more count items digest");
  const { digest, ...packet } = input as Packet;
  check(
    packet.schema === schema &&
      packet.channel === expected &&
      hash(packet) === digest,
    "digest",
  );
  check(
    Array.isArray(packet.items) &&
      packet.items.length <= 1000 &&
      packet.count === packet.items.length &&
      typeof packet.more === "boolean",
    "count",
  );
  for (const id of [packet.after, packet.next])
    if (id !== null) matches(id, fingerprint);
  check(
    packet.count
      ? packet.next !== null && packet.next !== packet.after
      : !packet.more && packet.next === packet.after,
    "cursor",
  );
  const seen = new Set<string>();
  for (const e of packet.items) {
    validateEntry(e, expected);
    const key = hash([
      e.revision,
      e.purpose,
      e.game.matchId,
      e.game.finalHash,
      e.game.seed,
    ]);
    check(!seen.has(key), "duplicate");
    seen.add(key);
  }
  return input as Packet;
}

function appendItems(
  append: AppendPerformance,
  items: Entry[],
  expected: Channel,
) {
  let added = 0;
  for (const e of items) {
    const game = structuredClone(e.game);
    for (const s of sides) {
      const p = game.players[s];
      const official = standardPerformanceDeck(p.deckId, s, p.listHash);
      if (official) p.name = official.name;
    }
    if (
      append(game, {
        source: expected,
        purpose: e.purpose,
        revision: e.revision,
        ...(e.buildNumber === undefined ? {} : { buildNumber: e.buildNumber }),
      })
    )
      added++;
  }
  return added;
}

// Release data comes only from explicitly reviewed, complete Dot packets.
// A digest alone establishes neither standard-deck membership nor eligibility.
export function checkedReferences(input: unknown) {
  check(Array.isArray(input), "references");
  const seen = new Set<string>();
  return input.map((value) => {
    const packet = validatePacket(value, "dot");
    check(
      packet.count > 0 &&
        packet.after === null &&
        !packet.more &&
        !seen.has(packet.digest),
      "reference_packet",
    );
    seen.add(packet.digest);
    for (const entry of packet.items) {
      const g = entry.game;
      check(
        entry.purpose === "reference" &&
          !!entry.buildNumber &&
          entry.revision.length === 40 &&
          g.status === "finished" &&
          g.replayOk === true &&
          g.version === measurementVersion,
        "reference_result",
      );
      for (const s of sides) {
        const p = g.players[s];
        const official = standardPerformanceDeck(p.deckId, s, p.listHash);
        check(
          p.controller === "ai" &&
            (p.profile === null || allowedProfile.test(p.profile)) &&
            official &&
            official.version === p.deckVersion &&
            g.turns.some((t) => t.side === s),
          "reference_deck",
        );
      }
    }
    return packet;
  });
}

export function installDeckReferences(
  db: DatabaseSync,
  input: unknown,
  build: { revision: string; buildNumber: string },
) {
  const packets = checkedReferences(input);
  return performanceBatch(db, (append) => {
    registerPerformanceBuild(db, build.revision, build.buildNumber);
    db.exec(
      "CREATE TABLE IF NOT EXISTS deck_performance_references(digest TEXT PRIMARY KEY) STRICT",
    );
    const mark = db.prepare(
      "INSERT INTO deck_performance_references VALUES(?) ON CONFLICT DO NOTHING",
    );
    let inserted = 0;
    for (const packet of packets) {
      if (mark.run(packet.digest).changes)
        inserted += appendItems(append, packet.items, "dot");
    }
    return inserted;
  });
}

export function importPerformance(
  db: DatabaseSync,
  input: unknown,
  expected: Channel,
  stream?: string,
  deferSummaries = false,
) {
  const packet = validatePacket(input, expected);
  const { digest } = packet;
  db.exec("BEGIN IMMEDIATE");
  try {
    if (stream) {
      check(
        expected === "vps" && performanceCursor(db, stream) === packet.after,
        "cursor",
      );
    }
    const inserted = performanceBatch(
      db,
      (append) => appendItems(append, packet.items, expected),
      deferSummaries && packet.more,
    );
    if (stream && packet.count) {
      db.prepare(
        "INSERT INTO deck_performance_cursors(stream,anchor) VALUES(?,?) ON CONFLICT(stream) DO UPDATE SET anchor=excluded.anchor",
      ).run(stream, packet.next);
    }
    db.exec("COMMIT");
    return {
      digest,
      count: packet.count,
      inserted,
      alreadyPresent: packet.count - inserted,
      next: packet.next,
      more: packet.more,
    };
  } catch (error) {
    db.exec("ROLLBACK");
    throw error;
  }
}
export function performanceCursor(
  db: DatabaseSync,
  stream: string,
): string | null {
  db.exec(
    "CREATE TABLE IF NOT EXISTS deck_performance_cursors(stream TEXT PRIMARY KEY,anchor TEXT NOT NULL) STRICT",
  );
  const row = db
    .prepare("SELECT anchor FROM deck_performance_cursors WHERE stream=?")
    .get(stream);
  return row ? String(row.anchor) : null;
}
