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
