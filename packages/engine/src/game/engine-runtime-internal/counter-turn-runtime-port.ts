/** Declarative typed port implemented by counter-turn-runtime-services. */
import type {
  CardDefinitionId,
  CardInstanceId,
  GameState,
} from "@netgrid/shared";
import type { CardVirusCounterImplementation } from "../../ability-engine/definition-types";

export type IncubatorStartCounterRule =
  | { kind: "empty"; counterTotal: number }
  | {
      kind: "positive";
      counterTotal: number;
      sourceDefinitionId: CardDefinitionId;
    };

export type CounterTurnRuntimePort = {
  installedRunnerVirusSourceIds: (
    state: GameState,
    predicate?: (implementation: CardVirusCounterImplementation) => boolean,
  ) => CardInstanceId[];
  cockroachCounterTotal: (state: GameState) => number;
  incubatorCounterTotal: (state: GameState) => number;
  incubatorStartCounterRule: (state: GameState) => IncubatorStartCounterRule;
  cockroachRandomHqDiscardActive: (state: GameState) => boolean;
  isVisibleVirusCounterCardForRunner: (
    state: GameState,
    cardId: CardInstanceId,
  ) => boolean;
};
