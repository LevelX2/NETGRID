import type { DatabaseSync } from "node:sqlite";

export type Measurement = {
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

const round = (value: number) => Number(value.toFixed(3));
function mean(rows: Measurement[], key: "economy" | "throughput" | "flow") {
  const values = rows
    .map((r) => r[key])
    .filter((n): n is number => Number.isFinite(n));
  return values.length
    ? values.reduce((a, b) => a + b, 0) / values.length
    : null;
}

// As in the original comparison: runs which never start rank last.
function medianStart(rows: Measurement[]) {
  const t = rows.map((r) => r.tempo ?? Infinity).sort((a, b) => a - b);
  const mid =
    (t[Math.floor((t.length - 1) / 2)]! + t[Math.floor(t.length / 2)]!) / 2;
  return Number.isFinite(mid) ? mid : null;
}

export function summarize(rows: Measurement[], rounded = true) {
  const display = (value: number | null) =>
    rounded && value !== null ? round(value) : value;
  const total = (key: "points" | "turns") =>
    rows.reduce((n, r) => n + r[key], 0);
  return {
    games: rows.length,
    opponents: new Set(rows.map((r) => r.opponent_list_hash)).size,
    economy: display(mean(rows, "economy")),
    throughput: display(mean(rows, "throughput")),
    tempo: medianStart(rows),
    flow: display(mean(rows, "flow")),
    effectiveness: rounded
      ? round((10 * total("points")) / total("turns"))
      : (10 * total("points")) / total("turns"),
    missingEconomy: rows.filter((r) => r.economy === null).length,
    missingFlow: rows.filter((r) => r.flow === null).length,
    neverStarted: rows.filter((r) => r.tempo === null).length,
  };
}

export function deckProfiles(
  db: DatabaseSync,
  { opponents = false }: { opponents?: boolean } = {},
) {
  const groups = new Map<string, Sample[]>();
  const builds = new Map<
    string,
    { buildNumber: string | null; excluded: boolean }
  >();
  if (
    db
      .prepare(
        "SELECT 1 FROM sqlite_schema WHERE name='deck_performance_builds'",
      )
      .get()
  ) {
    for (const row of db
      .prepare("SELECT * FROM deck_performance_builds")
      .iterate()) {
      builds.set(String(row.revision), {
        buildNumber:
          row.build_number === null ? null : String(row.build_number),
        excluded: !!row.excluded,
      });
    }
  }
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
    if (builds.get(row.revision)?.excluded) continue;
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
      buildNumber: builds.get(first.revision)?.buildNumber ?? null,
      deck: first.deck,
      ...(opponents ? { opponent: first.opponent } : {}),
      ...summarize(rows),
      wins: rows.filter((r) => r.winner === r.side).length,
    };
  });
}
