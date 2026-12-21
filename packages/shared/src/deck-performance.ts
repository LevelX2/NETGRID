/** One summary per controller for the selected deck list. No game or player identifiers. */
export type DeckPerformanceProfile = {
  controller: "human" | "ai";
  games: number;
  opponents: number;
  economy: number | null;
  throughput: number | null;
  tempo: number | null;
  flow: number | null;
  effectiveness: number;
  missingEconomy: number;
  missingFlow: number;
  neverStarted: number;
};
export type DeckPerformanceResponse = { profiles: DeckPerformanceProfile[] };

/** Match-scoped, side-safe values; null means that a metric is not determinable. */
export type DeckPerformanceValues = {
  economy: number | null;
  throughput: number | null;
  tempo: number | null;
  flow: number | null;
  effectiveness: number | null;
};

export type MatchDeckPerformanceResponse = {
  controller: DeckPerformanceProfile["controller"];
  profiles: DeckPerformanceProfile[];
} & (
  | { measurement: "ready"; current: DeckPerformanceValues }
  | { measurement: "missing"; current: null }
);
