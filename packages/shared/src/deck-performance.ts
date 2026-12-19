/** One compatible group of completed games. No player, deck or match identifiers. */
export type DeckPerformanceProfile = {
  version: number;
  revision: string;
  format: string;
  target: number;
  controller: "human" | "ai";
  difficulty: string | null;
  opponentController: "human" | "ai";
  opponentDifficulty: string | null;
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
