import { CHRONICLE_DYNAMIC_START_BASE, type ChronicleFlowCursor, type GameState, type CardDefinitionId } from "@netgrid/shared";
import type { PublicStackInspectionFacts } from "@netgrid/shared";

export type NativeStackInspectionReport = {
  cursor: ChronicleFlowCursor;
  sourceDefinitionId: CardDefinitionId;
  facts: PublicStackInspectionFacts;
  openingEffectRef?: string;
};

export type ChronicleOutputContext = {
  readonly originStateVersion: number;
  reserveStart(): ChronicleFlowCursor;
  readonly stackInspectionReports: readonly NativeStackInspectionReport[];
  reportStackInspection(report: NativeStackInspectionReport): void;
};

/** One local object per native transition; never stored in GameState or actions. */
class TransitionChronicleOutput implements ChronicleOutputContext {
  #nextStartId = CHRONICLE_DYNAMIC_START_BASE;
  readonly stackInspectionReports: NativeStackInspectionReport[] = [];
  reportStackInspection(report: NativeStackInspectionReport): void {
    this.stackInspectionReports.push(report);
  }
  constructor(readonly originStateVersion: number) {}
  reserveStart(): ChronicleFlowCursor {
    return { originStateVersion: this.originStateVersion, startId: this.#nextStartId++, step: 0 };
  }
}

export function createChronicleOutputContext(state: Pick<GameState, "stateVersion">): ChronicleOutputContext {
  return new TransitionChronicleOutput(state.stateVersion + 1);
}
