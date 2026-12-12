import type { CardInstanceId } from "./identifiers";
import type { ServerId } from "./server-ids";

export type RunnerAccessAgendaImpactQuote = {
  schemaVersion: "runner-access-agenda-impact-v1";
  stateVersion: number;
  runId: number;
  serverId: Exclude<ServerId, "new_remote">;
  trashActionId: string;
  sourceCardInstanceId: CardInstanceId;
  score?:
    | {
        status: "available";
        alternatives: {
          removedSourceIds: CardInstanceId[];
          runnerCreditCost: number;
          maxAdvancement: number;
        }[];
      }
    | { status: "unavailable"; reason: "search_bound" };
  steal: {
    futureRunCostReduction: number;
    currentRun: {
      target: "known_agenda" | "possible_agenda";
      before: number;
      after: number;
    } | null;
  };
};
