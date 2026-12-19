import type { DatabaseSync } from "node:sqlite";

type Measurement = {
  controller: "human" | "ai";
  opponent_list_hash: string;
  points: number;
  turns: number;
  economy: number | null;
  throughput: number;
  tempo: number | null;
  flow: number | null;
};

type Sample = Measurement & {
  id: string;
  recorded_at: string;
  version: number;
  revision: string;
  format: string;
  rules: string;
  trace_rules: string | null;
  target: number;
  side: "runner" | "corp";
  list_hash: string;
  deck_version: string;
  difficulty: string | null;
  profile: string | null;
  opponent_controller: "human" | "ai";
  opponent_difficulty: string | null;
  opponent_profile: string | null;
  opponent_version: string;
  deck: string;
  opponent: string;
  winner: string | null;
};

type Selection = {
  side: string;
  id: string;
  portableId: string;
  listHash: string;
  version?: string;
};

const round = (value: number) => Number(value.toFixed(3));
function mean(rows: Measurement[], key: "economy" | "throughput" | "flow") {
  const values = rows
    .map((r) => r[key])
    .filter((n): n is number => Number.isFinite(n));
  return values.length
    ? round(values.reduce((a, b) => a + b, 0) / values.length)
    : null;
}

// As in the original comparison: runs which never start rank last.
function medianStart(rows: Measurement[]) {
  const t = rows.map((r) => r.tempo ?? Infinity).sort((a, b) => a - b);
  const mid =
    (t[Math.floor((t.length - 1) / 2)]! + t[Math.floor(t.length / 2)]!) / 2;
  return Number.isFinite(mid) ? mid : null;
}

function summarize(rows: Measurement[]) {
  const total = (key: "points" | "turns") =>
    rows.reduce((n, r) => n + r[key], 0);
  return {
    games: rows.length,
    opponents: new Set(rows.map((r) => r.opponent_list_hash)).size,
    economy: mean(rows, "economy"),
    throughput: mean(rows, "throughput"),
    tempo: medianStart(rows),
    flow: mean(rows, "flow"),
    effectiveness: round((10 * total("points")) / total("turns")),
    missingEconomy: rows.filter((r) => r.economy === null).length,
    missingFlow: rows.filter((r) => r.flow === null).length,
    neverStarted: rows.filter((r) => r.tempo === null).length,
  };
}

// The deck dialog pools individual games, including across rules, builds and
// difficulties. Grouping before aggregation would skew means and medians.
export function deckSummaries(db: DatabaseSync, selection: Selection) {
  const groups = new Map<Measurement["controller"], Measurement[]>();
  // A verified remeasurement retains the original seed, match, end hash and revision.
  // Keep different historical formats available in the CLI, but show one observation per game in the UI.
  const source = db
    .prepare(
      `
    SELECT s.controller, s.opponent_list_hash, s.points, s.turns,
           s.economy, s.throughput, s.tempo, s.flow
    FROM deck_performance_samples s
    JOIN deck_performance_games g ON g.id=s.id
    WHERE s.side=? AND s.deck_id IN (?,?) AND s.list_hash=?
      AND (? IS NULL OR s.deck_version=?)
      AND s.controller IN ('ai','human') AND s.opponent_controller IN ('ai','human')
      AND s.version IN (2,3) AND (s.version=3 OR NOT EXISTS (
        SELECT 1 FROM deck_performance_games n
        WHERE n.result->>'$.matchId'=g.result->>'$.matchId'
          AND n.result->>'$.finalHash'=g.result->>'$.finalHash'
          AND n.result->>'$.seed'=s.seed AND n.source=s.source AND n.revision=s.revision
          AND n.purpose=s.purpose AND n.result->>'$.status'='finished'
          AND n.result->>'$.version'=3
      ))
    ORDER BY s.version DESC,s.recorded_at DESC,s.id
  `,
    )
    .iterate(
      selection.side,
      selection.id,
      selection.portableId,
      selection.listHash,
      selection.version ?? null,
      selection.version ?? null,
    );
  for (const raw of source) {
    const row = raw as unknown as Measurement;
    if (!groups.has(row.controller)) groups.set(row.controller, []);
    groups.get(row.controller)!.push(row);
  }
  return [...groups].map(([controller, rows]) => ({
    controller,
    ...summarize(rows),
  }));
}

export function deckProfiles(
  db: DatabaseSync,
  { opponents = false }: { opponents?: boolean } = {},
) {
  const groups = new Map<string, Sample[]>();
  const columns = [
    "version",
    "revision",
    "format",
    "rules",
    "trace_rules",
    "target",
    "side",
    "list_hash",
    "deck_version",
    "controller",
    "difficulty",
    "profile",
    "opponent_controller",
    "opponent_difficulty",
    "opponent_profile",
    ...(opponents ? (["opponent_list_hash", "opponent_version"] as const) : []),
  ] as const satisfies readonly (keyof Sample)[];
  const source = db
    .prepare(
      "SELECT * FROM deck_performance_samples ORDER BY recorded_at,id,side",
    )
    .iterate();
  for (const raw of source) {
    const row = raw as unknown as Sample;
    const key = JSON.stringify(columns.map((c) => row[c]));
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key)!.push(row);
  }
  return [...groups.values()].map((rows) => {
    const first = rows[0]!;
    return {
      ...(Object.fromEntries(columns.map((k) => [k, first[k]])) as Pick<
        Sample,
        (typeof columns)[number]
      >),
      deck: first.deck,
      ...(opponents ? { opponent: first.opponent } : {}),
      ...summarize(rows),
      wins: rows.filter((r) => r.winner === r.side).length,
    };
  });
}
