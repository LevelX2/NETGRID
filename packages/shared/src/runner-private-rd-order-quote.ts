import type { RunId } from "./identifiers";
import type { Winner } from "./game-types";

export type RunnerKnownAccessOutcome = {
  kind: "outcome";
  agendaPointsAfter: number;
  creditsAfter: number;
  gripCountAfter: number;
  winner: Winner | null;
  accessesResolved: number;
  trashedCards: number;
  pointsByAccess: number[];
};
export type RunnerKnownAccessTree =
  | RunnerKnownAccessOutcome
  | {
      kind: "unknown";
      reason: "new_information" | "response_window" | "unknown_access";
    }
  | { kind: "runner_choice" | "chance"; children: RunnerKnownAccessTree[] };
export type RunnerPrivateRdOrderOutcome = {
  order: string[];
  result: RunnerKnownAccessTree;
};
/** Conditional native accesses to legitimately known roots/prefix only. No future offers. */
export type RunnerPrivateRdOrderQuote = {
  schemaVersion: "runner-private-rd-order-v1";
  visibility: "runner_private";
  condition: "ordinary_known_accesses_until_new_information_or_response";
  actionId: string;
  choiceId: string;
  stateVersion: number;
  runId: RunId;
  sourceCardInstanceId: string;
  sourceDefinitionId: number;
  optionIds: string[];
  creditsBefore: number;
  gripCountBefore: number;
  agendaPointsBefore: number;
} & (
  | {
      complete: false;
      reason:
        | "projection_budget"
        | "response_before_known_access"
        | "not_required_single_order";
    }
  | {
      complete: true;
      knownAccessCount: number;
      outcomes: RunnerPrivateRdOrderOutcome[];
    }
);
