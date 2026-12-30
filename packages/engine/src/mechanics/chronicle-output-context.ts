import { CHRONICLE_DYNAMIC_START_BASE, type ChronicleFlowCursor, type GameState } from "@netgrid/shared";

export type ChronicleOutputContext = {
  readonly originStateVersion: number;
  reserveStart(): ChronicleFlowCursor;
};

/** One local object per native transition; never stored in GameState or actions. */
class TransitionChronicleOutput implements ChronicleOutputContext {
  #nextStartId = CHRONICLE_DYNAMIC_START_BASE;
  constructor(readonly originStateVersion: number) {}
  reserveStart(): ChronicleFlowCursor {
    return { originStateVersion: this.originStateVersion, startId: this.#nextStartId++, step: 0 };
  }
}

export function createChronicleOutputContext(state: Pick<GameState, "stateVersion">): ChronicleOutputContext {
  return new TransitionChronicleOutput(state.stateVersion + 1);
}
